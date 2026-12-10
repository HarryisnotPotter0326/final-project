import { Browser, Page, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import {
  Api,
  HQ_DEPT_ID,
  createAccount,
  createBill,
  createDept,
  createStudent,
  createTeacher,
  login,
  mintBootstrapToken,
  randomPassword,
  randomSuffix,
  selectionId,
} from '../support/api';
import { apiAs, choose, credentials, field } from '../support/ui';
import { VideoEntry, writeManifest } from '../support/video';
import {
  Actor,
  addTemplateCourseViaUi,
  attendViaCalendar,
  billRow,
  br01,
  builtInBranchRole,
  cellByHeader,
  createAssistantViaUi,
  createBillViaUi,
  createCourseViaUi,
  createDeptViaUi,
  createRaiseRuleViaUi,
  createSchoolViaUi,
  createStudentViaUi,
  createTemplateViaUi,
  createTuitionVersionViaUi,
  dbQuery,
  expectBranchHome,
  flowPage,
  forgetFlowLogin,
  expectStudentNotSchedulable,
  expectWeekGenerated,
  fakeNationalId,
  filterList,
  feeRow,
  fmt,
  generateFromTemplateViaUi,
  gradeName,
  recordFlow,
  recordSegment,
  remainingCell,
  row,
  saveAndExpect200,
  saveBill,
  say,
  scheduleRow,
  setUnitPriceViaUi,
  studentCourseTimes,
  templateWeek,
  todayIso,
  verifyAssistant,
} from '../support/scenario';

/**
 * F 文件第 2.2 節整合測試個案 IT-SW-01～IT-SW-07；每個個案錄成一支完整流程影片（換角色時在畫面上重新登入）。
 * - 測試步驟與預期結果以 docF.js 的 ITSW 表格為準，逐步在畫面上操作；API 只用於前置資料與驗證。
 * - 課程額度與額度流水帳沒有畫面，以唯讀 SQL 查詢 student_course_balance 與 student_class_balance_ledger。
 * - 行政人員一律使用系統內建「分部行政人員」角色的帳號；帳密只在記憶體。
 * - 後端以 ch3 模式啟動（學年轉換排程關閉），資料庫由 XP_E2E_DB 指定。
 * - IT-SW-06 步驟 4 需要另一份本年度尚未轉換之資料：錄影中呼叫 XP_E2E_SWITCH_BACKEND <資料庫>，
 *   把後端換到 XP_E2E_DB_STEP4 指定的新資料庫並開啟排程（ch2 模式）。IT-SW-06 要單獨執行（--grep IT-SW-06），
 *   其他個案用 --grep-invert IT-SW-06 在另一份資料庫執行。
 *
 * 執行：npx playwright test -c playwright.video.config.ts e2e/specs/it-sw-cases.e2e.ts --workers=1
 */
const MANIFEST = 'docs/quality/test-results/raw/videos-ch2-itsw.json';
const DIR = 'ch2-itsw';
const log: VideoEntry[] = [];
test.afterAll(() => writeManifest(MANIFEST, log));

const uuid = (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('不合法的 ID');
  return id;
};

/** 課程額度（國文、一對一）：沒有資料列時為 0。 */
function balance(studentId: string) {
  const out = dbQuery(
    `select b.purchased_hours, b.consumed_hours, b.remaining_hours from student_course_balance b
     join subject s on s.id = b.subject_id join teaching_method t on t.id = b.teaching_method_id
     where b.student_id = '${uuid(studentId)}' and not b.is_deleted and s.name = '國文' and t.name = '一對一'`,
  );
  const [p, c, r] = out ? out.split('|').map(Number) : [0, 0, 0];
  return { purchased: p, consumed: c, remaining: r };
}

/** 已預約未點名時數（同後端 availableSchedulingMinutes：課程時長 − 已登記時數）。 */
function reservedUnattended(studentId: string): number {
  return Number(
    dbQuery(
      `select coalesce(sum(greatest(extract(epoch from (c.end_time - c.start_time)) / 3600 - coalesce(a.registered_hours, 0), 0)), 0)
       from course_attend a join course c on c.id = a.course_id
       join subject s on s.id = c.subject_id join teaching_method t on t.id = c.teaching_method_id
       where a.person_id = '${uuid(studentId)}' and a.role = 'Student' and not a.is_deleted and not c.is_deleted
       and s.name = '國文' and t.name = '一對一'`,
    ),
  );
}

/** 可排時數＝已購 − 已消耗 − 已預約未點名。 */
function schedulable(studentId: string): number {
  const b = balance(studentId);
  return Math.round((b.purchased - b.consumed - reservedUnattended(studentId)) * 100) / 100;
}

/** 額度流水帳（依建立時間）。 */
function ledger(studentId: string): { source: string; delta: number }[] {
  const out = dbQuery(
    `select source_type, delta_hours from student_class_balance_ledger where student_id = '${uuid(studentId)}' and not is_deleted order by created_at`,
  );
  return out
    ? out.split('\n').map((l) => ({ source: l.split('|')[0], delta: Number(l.split('|')[1]) }))
    : [];
}

/** 繳費儀表板：查詢學生 → 勾選指定狀態的繳費單 →「批次列印」→「列印收據」，回傳下載檔名。 */
async function printReceipt(page: Page, student: string, status: string): Promise<string> {
  await page.goto('/payment-dashboard');
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await page.getByPlaceholder('輸入學生姓名').fill(student);
  await page.getByRole('button', { name: '搜尋' }).click();
  const target = billRow(page, student, status);
  await expect(target).toHaveCount(1);
  await target.getByRole('checkbox').check();
  await page.getByRole('button', { name: '批次列印' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '列印收據' }).click();
  return (await download).suggestedFilename();
}

/** 學生的學費版本所對應之「國一／一對一／個別指導」師資別 ID 與單價。 */
async function levelOf(hq: Api, studentId: string) {
  const s = await hq.ok<{ tuitionFeeVersionId: string }>('GET', `/api/students/${studentId}`);
  return { versionId: s.tuitionFeeVersionId, ...(await feeRow(hq, s.tuitionFeeVersionId, '國一')) };
}

async function bill(api: Api, id: string) {
  return api.ok<{
    status: string;
    paymentTime: string | null;
    paymentDeadline: string;
    branchNotified: boolean;
    parentNotified: boolean;
    totalFee: number;
    totalNumberOfClasses: number;
  }>('GET', `/api/bills/${id}`);
}

async function studentWithGrade(
  hq: Api,
  name: string,
  deptId: string,
  grade: string,
): Promise<string> {
  const gradeId = await selectionId(hq, '/api/grades/selections', grade);
  const schools = await hq.ok<{ key: string }[]>('GET', '/api/schools/selections');
  const s = await hq.ok<{ id: string }>('POST', '/api/students', {
    name,
    birthDate: '2010-04-01',
    schoolId: schools[0].key,
    gradeId,
    deptId,
    phoneNumber: '0912345678',
    contactPersonInfos: [{ name: '測試家長', relationship: '母', phoneNumber: '0912000000' }],
  });
  return s.id;
}

/** 年級查詢 → 以名稱查詢 →「查看」→ 升級排序欄位。 */
async function expectGradeOrder(page: Page, grade: string, order: string): Promise<void> {
  await page.goto('/grades');
  await filterList(page, '輸入年級名稱', grade);
  await row(page, grade)
    .filter({ has: page.getByRole('cell', { name: grade, exact: true }) })
    .getByRole('button', { name: '查看' })
    .click();
  await expect(page.getByRole('spinbutton', { name: '升級排序' })).toHaveValue(order);
  await say(page, `${grade}：升級排序 ${order}`, 800);
}

test.describe.serial('F 第 2.2 節 整合測試個案 IT-SW-01～07', () => {
  const s = randomSuffix();
  let hq: Api;
  let hqActor: Actor;
  let role: { id: string; name: string };

  /** 前置：建立一個分部與一個內建「分部行政人員」帳號。 */
  async function branch(label: string) {
    const deptName = `測試-${label}-${s}`;
    const deptId = await createDept(hq, deptName);
    const acc = await createAccount(hq, role.id, deptId, 'itsw');
    const api = new Api(await login(acc.account, acc.password));
    return { deptId, deptName, api, actor: { role: `${label} 行政人員`, ...acc } as Actor };
  }

  /** IT-SW-06 步驟 4：換到另一份本年度尚未轉換之資料 → 自動轉換設定 → 等排程以「系統自動」執行一次。 */
  async function itsw06Step4(browser: Browser): Promise<void> {
    const db = process.env.XP_E2E_DB_STEP4 ?? '';
    const script = process.env.XP_E2E_SWITCH_BACKEND ?? '';
    expect(
      /^app_sup_\w+$/.test(db) && script,
      '需要 XP_E2E_DB_STEP4 與 XP_E2E_SWITCH_BACKEND',
    ).toBeTruthy();
    const page = flowPage();
    if (page) {
      await say(
        page,
        `IT-SW-06　步驟 4：另以一份本年度尚未轉換之測試資料（與步驟 1～3 分開）；切換後端資料庫中…`,
        1500,
      );
    }
    execFileSync(script, [db], { stdio: 'ignore', timeout: 300_000 });
    process.env.XP_E2E_DB = db;
    // 新資料庫沒有本次執行的總部測試帳號：以種子管理員身分另建一個（密碼只在記憶體）
    const admin = new Api(mintBootstrapToken());
    // 舊後端已關閉，連線池中的舊連線第一次使用會被重置：失敗時重試
    let acc: { account: string; password: string } | undefined;
    for (let attempt = 1; !acc; attempt++) {
      try {
        acc = await createAccount(
          admin,
          process.env.XP_E2E_ADMIN_ROLE_ID ?? '',
          HQ_DEPT_ID,
          'e2e-hq',
        );
      } catch (e) {
        if (attempt >= 3) throw e;
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
    hq = new Api(await login(acc.account, acc.password));
    hqActor = { role: '總部管理者', ...acc };
    forgetFlowLogin();
    expect(
      (await hq.ok<{ executedThisYear: boolean }>('GET', '/api/semester-transfer'))
        .executedThisYear,
    ).toBe(false);
    const A = await createDept(hq, `測試-06自動A-${s}`);
    const B = await createDept(hq, `測試-06自動B-${s}`);
    const names = { a: `測試-甲2-${s}`, b: `測試-乙2-${s}`, c: `測試-丙2-${s}` };
    const ids = {
      a: await studentWithGrade(hq, names.a, A, '國一'),
      b: await studentWithGrade(hq, names.b, B, '國二'),
      c: await studentWithGrade(hq, names.c, B, '高三'),
    };
    const snapshot = () =>
      dbQuery(
        `select s.name || '|' || s.dept_id from student s where s.id in ('${ids.a}','${ids.b}','${ids.c}') order by s.name`,
      );
    const before = snapshot();

    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-06-步驟4`,
        title: 'IT-SW-06　總部　步驟 4：自動轉換設定 → 系統排程自動執行',
        actor: hqActor,
      },
      async (page, notes) => {
        await page.goto('/semester-transfer');
        const status = page.getByRole('region', { name: '學年轉換狀態' });
        await expect(status).toContainText('尚未執行');
        const total = (
          await hq.ok<{ affectedStudentCount: number }>('GET', '/api/semester-transfer')
        ).affectedStudentCount;
        const target = new Date(Math.ceil((Date.now() + 75_000) / 60_000) * 60_000);
        const pad = (n: number) => String(n).padStart(2, '0');
        const md = `${pad(target.getMonth() + 1)}/${pad(target.getDate())}`;
        const hm = `${pad(target.getHours())}:${pad(target.getMinutes())}`;
        await say(
          page,
          `步驟 4：本年度尚未執行（預計轉換 ${total} 人）；自動轉換設定：執行日期＝${md}、執行時間＝${hm}（數分鐘內）→ 儲存設定`,
        );
        for (const [placeholder, value] of [
          ['選擇月、日', md],
          ['選擇時間', hm],
        ] as const) {
          const input = page.locator(`input[placeholder="${placeholder}"]`);
          await input.click();
          await input.fill('');
          await input.pressSequentially(value, { delay: 80 });
          await page.keyboard.press('Escape');
          await expect(input).toHaveValue(value);
        }
        const saved = page.waitForResponse(
          (r) =>
            r.url().endsWith('/api/semester-transfer/settings') && r.request().method() === 'PUT',
        );
        await page.getByRole('button', { name: '儲存設定' }).click();
        expect((await saved).status()).toBe(200);
        await expect(page.getByText('自動轉換設定已儲存')).toBeVisible();
        await say(page, `已儲存；等待到達 ${hm}`, 2000);
        const started = Date.now();
        while (
          !(await status.textContent())?.includes('已完成') &&
          Date.now() - started < 200_000
        ) {
          await say(
            page,
            `等待排程：每 15 秒重新整理（已等 ${Math.round((Date.now() - started) / 1000)} 秒）`,
            15_000,
          );
          await page.reload();
          await expect(status).toBeVisible();
        }
        const waited = Math.round((Date.now() - started) / 1000);
        await expect(status).toContainText('已完成');
        const history = page.locator('.history-panel tbody tr');
        await expect(history).toHaveCount(1);
        await expect(history.first()).toContainText('系統自動');
        await expect(history.first()).toContainText(`${total} 人`);
        const historyText = (await history.first().innerText()).replace(/\s+/g, ' ');
        await say(page, `到達設定時間後以「系統自動」執行：${historyText}`, 2500);

        const expected: Record<string, string> = { a: '國二', b: '國三', c: '高三' };
        for (const k of ['a', 'b', 'c'] as const) {
          await page.goto(`/students/${ids[k]}`);
          await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(names[k]);
          await expect(field(page, '年級')).toContainText(expected[k]);
          expect(await gradeName(hq, ids[k])).toBe(expected[k]);
        }
        expect(snapshot()).toBe(before);
        await say(
          page,
          '學生升級結果與手動執行相同：甲 國二、乙 國三、丙 仍為高三；姓名、分部不變',
          2500,
        );

        // 之後不再執行：等過下一次排程檢查（每分鐘第 0 秒）再確認紀錄仍只有 1 筆
        const nextCheck = Math.ceil((Date.now() + 5_000) / 60_000) * 60_000 + 10_000;
        await page.goto('/semester-transfer');
        await say(
          page,
          '等待下一次排程檢查後再確認執行紀錄',
          Math.max(1000, nextCheck - Date.now()),
        );
        await page.reload();
        await expect(page.locator('.history-panel tbody tr')).toHaveCount(1);
        const dash = await hq.ok<{ histories: { triggerType: string }[] }>(
          'GET',
          '/api/semester-transfer',
        );
        expect(dash.histories.map((h) => h.triggerType)).toEqual(['AUTOMATIC']);
        expect(await gradeName(hq, ids.a)).toBe('國二');
        await say(page, '下一次排程檢查後執行紀錄仍只有 1 筆（AUTOMATIC），學生不再升級', 2000);
        Object.assign(notes, {
          target: `${md} ${hm}`,
          total,
          history: historyText,
          waitedSeconds: waited,
        });
      },
    );
  }

  test.beforeEach(() => test.setTimeout(600_000));

  test.beforeAll(async () => {
    hq = await apiAs('hq');
    hqActor = { role: '總部管理者', ...credentials('hq') };
    role = await builtInBranchRole(hq);
  });

  // ───────────── IT-SW-06（先執行：學年轉換為全系統一次） ─────────────
  test('IT-SW-06 年級管理 × 學年轉換 × 學生管理', async ({ browser }) => {
    const A = await createDept(hq, `測試-06分部A-${s}`);
    const B = await createDept(hq, `測試-06分部B-${s}`);
    const names = { a: `測試-甲${s}`, b: `測試-乙${s}`, c: `測試-丙${s}` };
    const ids = {
      a: await studentWithGrade(hq, names.a, A, '國一'),
      b: await studentWithGrade(hq, names.b, B, '國二'),
      c: await studentWithGrade(hq, names.c, B, '高三'),
    };
    const snapshot = () =>
      dbQuery(
        `select s.name, s.dept_id, g.name from student s join grade g on g.id = s.grade_id
         where s.id in ('${ids.a}','${ids.b}','${ids.c}') order by s.name`,
      );
    const before = snapshot();
    const countByGrade = (g: string) =>
      Number(
        dbQuery(
          `select count(*) from student s join grade g on g.id = s.grade_id where g.name = '${g}' and not s.is_deleted`,
        ),
      );

    await recordFlow(
      browser,
      log,
      { file: `${DIR}/IT-SW-06-學年轉換.webm`, title: 'IT-SW-06　年級管理 × 學年轉換 × 學生管理' },
      async () => {
        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-06-1-總部手動學年轉換.webm`,
            title: 'IT-SW-06　總部　年級升級排序 → 預覽 → 手動執行學年轉換',
            actor: hqActor,
          },
          async (page, notes) => {
            await say(page, '步驟 1：年級查詢 → 逐一查看國一～高三之升級排序');
            const orders = dbQuery(
              `select name || ':' || "order" from grade where name in ('國一','國二','國三','高一','高二','高三') and not is_deleted order by "order"`,
            ).split('\n');
            expect(orders).toEqual(['國一:7', '國二:8', '國三:9', '高一:10', '高二:11', '高三:12']);
            expect(
              dbQuery(`select count(*) from grade where "order" = 13 and not is_deleted`),
            ).toBe('0');
            for (const [g, o] of orders.map((x) => x.split(':')))
              await expectGradeOrder(page, g, o);
            await say(
              page,
              `升級排序：${orders.join('、')}；高三之後沒有排序 13 的年級（最後一個年級）`,
              2500,
            );

            await say(page, '步驟 2：學年轉換設定 → 本年度尚未執行 → 查看升級規則預覽');
            await page.goto('/semester-transfer');
            const status = page.getByRole('region', { name: '學年轉換狀態' });
            await expect(status).toContainText('尚未執行');
            const rule = (from: string) =>
              page.locator('.rules-panel tbody tr').filter({
                has: page.locator('td:first-child', { hasText: new RegExp(`^\\s*${from}\\s*$`) }),
              });
            const n1 = countByGrade('國一');
            const n2 = countByGrade('國二');
            const n12 = countByGrade('高三');
            await expect(rule('國一').getByRole('cell').nth(2)).toHaveText('國二');
            await expect(rule('國一').getByRole('cell').nth(3)).toHaveText(String(n1));
            await expect(rule('國二').getByRole('cell').nth(2)).toHaveText('國三');
            await expect(rule('國二').getByRole('cell').nth(3)).toHaveText(String(n2));
            await expect(rule('高三').getByRole('cell').nth(2)).toHaveText('不轉換');
            await expect(rule('高三').getByRole('cell').nth(3)).toHaveText('0');
            const dashboard = await hq.ok<{ affectedStudentCount: number }>(
              'GET',
              '/api/semester-transfer',
            );
            const total = dashboard.affectedStudentCount;
            await expect(page.locator('.count-badge')).toHaveText(`共 ${total} 人`);
            await expect(page.locator('.manual-summary strong')).toHaveText(`${total} 位學生`);
            await say(
              page,
              `預覽：國一 → 國二（${n1} 人）、國二 → 國三（${n2} 人）、高三 → 不轉換（高三 ${n12} 人不計入）；共 ${total} 人`,
              3000,
            );
            await page.getByRole('button', { name: '立即執行轉換' }).click();
            const dialog = page.getByRole('dialog');
            await expect(dialog).toContainText(`預計更新 ${total} 位學生`);
            await say(page, `確認視窗：預計更新 ${total} 位學生（與預覽一致）→ 確認執行`, 2500);
            const triggered = page.waitForResponse((r) =>
              r.url().endsWith('/api/semester-transfer/trigger'),
            );
            await dialog.getByRole('button', { name: '確認執行' }).click();
            expect((await triggered).status()).toBe(200);
            await expect(status).toContainText('已完成');
            await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
            const history = page.locator('.history-panel tbody tr').first();
            const year = new Date().getFullYear();
            await expect(history).toContainText(`${year} 年`);
            await expect(history).toContainText('手動');
            await expect(history).toContainText(`${total} 人`);
            const historyText = (await history.innerText()).replace(/\s+/g, ' ');
            await say(
              page,
              `結果：本年度狀態「已完成」，手動按鈕停用；執行紀錄新增一筆：${historyText}`,
              2500,
            );
            Object.assign(notes, {
              orders,
              preview: { n1, n2, highThree: n12, total },
              history: historyText,
            });
          },
        );

        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-06-2-轉換結果與再次執行.webm`,
            title: 'IT-SW-06　總部　學生甲乙丙轉換結果 → 再執行一次被拒',
            actor: hqActor,
          },
          async (page, notes) => {
            await say(page, '步驟 3：查詢學生甲、乙、丙之資料');
            const expected: Record<string, string> = { a: '國二', b: '國三', c: '高三' };
            for (const k of ['a', 'b', 'c'] as const) {
              await page.goto(`/students/${ids[k]}`);
              await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(names[k]);
              await expect(field(page, '年級')).toContainText(expected[k]);
              expect(await gradeName(hq, ids[k])).toBe(expected[k]);
              await say(page, `${names[k]}：年級＝${expected[k]}`, 1500);
            }
            const after = snapshot();
            const strip = (x: string) =>
              x.split('\n').map((l) => l.split('|').slice(0, 2).join('|'));
            expect(strip(after)).toEqual(strip(before));
            await say(
              page,
              '甲 國一 → 國二、乙 國二 → 國三、丙 仍為高三；三人姓名與所屬分部與轉換前相同（資料庫比對）',
              2500,
            );
            await say(page, '步驟 3：學年轉換設定 → 執行紀錄；總部再執行一次');
            await page.goto('/semester-transfer');
            await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
            await expect(page.locator('.history-panel tbody tr')).toHaveCount(1);
            const again = await hq.post('/api/semester-transfer/trigger', {});
            expect(again.status).toBe(400);
            expect(again.body.message).toContain('本年度已執行過學生升級轉換');
            expect(await gradeName(hq, ids.a)).toBe('國二');
            expect(await gradeName(hq, ids.b)).toBe('國三');
            await say(
              page,
              `手動按鈕為「本年度已執行」且停用；直接呼叫執行 API 回 HTTP ${again.status}「本年度已執行過學生升級轉換」，年級不再改變`,
              3000,
            );
            Object.assign(notes, {
              before,
              after,
              againStatus: again.status,
              againMessage: again.body.message,
            });
          },
        );

        // 步驟 4：另一份本年度尚未轉換之測試資料（與步驟 1～3 分開），同一支影片內切換
        await itsw06Step4(browser);
      },
    );
  });

  // ───────────── IT-SW-01 ─────────────
  test('IT-SW-01 分部管理 × 帳號與權限管理', async ({ browser }) => {
    const deptA = `測試-01分部A-${s}`;
    const deptB = await createDept(hq, `測試-01分部B-${s}`);
    const studentB = `測試-01B生${s}`;
    const studentBId = await createStudent(hq, studentB, deptB);
    const studentA = `測試-01A生${s}`;
    const account = `itsw01-${s}`;
    const password = randomPassword();
    let deptAId = '';

    await recordFlow(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-01-分部與帳號權限.webm`,
        title: 'IT-SW-01　分部管理 × 帳號與權限管理',
        windows: [{ key: '總部管理者' }, { key: '分部 A 助理' }],
      },
      async () => {
        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-01-1-總部建分部與助理.webm`,
            title: 'IT-SW-01　總部　新增分部 A → 新增助理帳號',
            actor: hqActor,
          },
          async (page, notes, rec) => {
            await say(page, '步驟 1：分部查詢 → 新增分部 A，上層分部＝總部');
            deptAId = await createDeptViaUi(page, hq, deptA);
            await say(page, '分部 A 建立於總部之下（資料庫 dept_closure 直屬上層＝總部）', 2000);
            await say(page, '步驟 2：助理查詢 → 新增助理：分部選單選分部 A、角色＝分部行政人員');
            const masked = await createAssistantViaUi(
              page,
              { name: `測試-01助理${s}`, account, password, dept: deptA, role: role.name },
              rec.started,
            );
            const v = await verifyAssistant(hq, account, password, deptAId, role.id);
            expect(v.roleName).toBe('分部行政人員');
            expect(v.deptName).toBe(deptA);
            await say(
              page,
              `結果：分部 A 出現在助理表單之分部選單；帳號角色＝${v.roleName}、所屬分部＝${v.deptName}`,
              2000,
            );
            Object.assign(notes, {
              deptAId,
              account,
              roleName: v.roleName,
              deptName: v.deptName,
              passwordField: masked,
            });
          },
        );
        // 前置：分部 A 的一位學生（測試資料）
        const studentAId = await createStudent(hq, studentA, deptAId);
        const assistant = new Api(await login(account, password));

        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-01-2-助理登入與存取範圍.webm`,
            title: 'IT-SW-01　分部 A 助理　登入 → 學生查詢與開單 → 越權存取',
            actor: { role: '分部 A 助理', account, password },
          },
          async (page, notes) => {
            await say(page, '步驟 3：以新助理帳號登入 → 首頁與側邊選單');
            const home = await expectBranchHome(page, assistant, deptAId);
            await say(page, '學生查詢：只列出分部 A 之學生');
            await page.goto('/students');
            await expect(row(page, studentA)).toHaveCount(1);
            await expect(row(page, studentB)).toHaveCount(0);
            const list = await assistant.ok<{ content: { id: string }[] }>(
              'GET',
              '/api/students?page=0&size=500',
            );
            expect(list.content.map((x) => x.id)).toEqual([studentAId]);
            await say(page, `列表只有 ${studentA}（後端清單亦只有 1 位）`, 2000);
            await say(page, '為分部 A 學生開立繳費單：國文、一對一、週一回、個別指導 × 1、4 堂');
            const { levelId } = await levelOf(hq, studentAId);
            await createBillViaUi(page, studentAId, 4, levelId);
            const billId = await saveBill(page, studentAId);
            expect((await bill(assistant, billId)).status).toBe('未繳費');
            await expect(page.getByRole('row').filter({ hasText: '未繳費' })).toHaveCount(1);
            await say(page, '繳費單狀態為「未繳費」', 1500);
            await say(page, '步驟 4：以網址開啟分部 B 學生之資料頁');
            const viewed = page.waitForResponse((r) =>
              r.url().endsWith(`/api/students/${studentBId}`),
            );
            await page.goto(`/students/${studentBId}`);
            const denied = (await viewed).status();
            expect(denied).toBe(403);
            await expect(page.getByPlaceholder('輸入姓名')).toHaveValue('');
            await say(page, `分部 B 學生：HTTP ${denied}，畫面不顯示資料`, 2000);
            await say(page, '以網址開啟「學年轉換設定」頁（/semester-transfer）');
            await page.goto('/semester-transfer');
            await expect(page).toHaveURL(/\/$/);
            await expect(page.getByRole('button', { name: '立即執行轉換' })).toHaveCount(0);
            const api403 = (await assistant.get('/api/semester-transfer')).status;
            expect(api403).toBe(403);
            await say(
              page,
              `學年轉換設定：被導回首頁；後端 /api/semester-transfer 回 ${api403}`,
              2000,
            );
            Object.assign(notes, {
              menus: home.menus,
              studentList: list.content.length,
              billId,
              studentBStatus: denied,
              semesterApi: api403,
            });
          },
        );
      },
    );
  });

  // ───────────── IT-SW-02 ─────────────
  test('IT-SW-02 主檔維護 × 學生管理 × 學費試算', async ({ browser }) => {
    const br = await branch('02分部');
    const school = `測試學校甲${s}`;
    const v2 = `測試-學費版本V2-${s}`;
    const v1Id = dbQuery(
      `select id from tuition_fee_version where not is_deleted order by effective_date desc, created_at desc limit 1`,
    );
    const v1Name = dbQuery(`select name from tuition_fee_version where id = '${uuid(v1Id)}'`);
    const v1Date = dbQuery(
      `select to_char(effective_date, 'YYYY-MM-DD') from tuition_fee_version where id = '${uuid(v1Id)}'`,
    );
    let v2Id = '';
    let unitV1 = 0;
    let unitV2 = 0;

    await recordFlow(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-02-主檔學生與學費試算.webm`,
        title: 'IT-SW-02　主檔維護 × 學生管理 × 學費試算',
        windows: [{ key: '總部管理者' }, { key: br.actor.role }],
      },
      async () => {
        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-02-1-總部學校與學費版本.webm`,
            title: 'IT-SW-02　總部　新增學校甲 → 學費版本 V2 與單價',
            actor: hqActor,
          },
          async (page, notes) => {
            await say(page, '步驟 1：學校查詢 → 新增學校甲；年級查詢確認「國一」已設定升級排序');
            await createSchoolViaUi(page, school);
            await expectGradeOrder(page, '國一', '7');
            expect(
              dbQuery(`select "order" from grade where name = '國一' and not is_deleted`),
            ).toBe('7');
            await say(page, '國一 升級排序＝7', 1500);
            await say(
              page,
              `步驟 2：學費工作底稿 → 新增 V2（生效日＝今天）；目前最新版本 V1＝${v1Name}`,
            );
            v2Id = await createTuitionVersionViaUi(page, hq, v2);
            const copied = (await feeRow(hq, v2Id, '國一')).fee;
            unitV1 = (await feeRow(hq, v1Id, '國一')).fee;
            expect(copied).toBe(unitV1);
            const target = unitV1 + 300;
            await say(page, `修改 V2 國一、一對一、個別指導週一回單價 ${copied} → ${target}`);
            unitV2 = await setUnitPriceViaUi(page, hq, v2, v2Id, target);
            expect(unitV2).toBe(target);
            const diff = dbQuery(
              `select count(*) from tuition_fee a join tuition_fee b on b.grade_id = a.grade_id and b.teaching_method_id = a.teaching_method_id
           and b.teacher_level_id = a.teacher_level_id and not b.is_deleted
           where a.version_id = '${uuid(v1Id)}' and b.version_id = '${uuid(v2Id)}' and not a.is_deleted and a.fee <> b.fee`,
            );
            const sizes = dbQuery(
              `select count(*) filter (where version_id = '${uuid(v1Id)}') || '|' || count(*) filter (where version_id = '${uuid(v2Id)}') from tuition_fee where not is_deleted`,
            );
            const [n1, n2] = sizes.split('|').map(Number);
            expect(n2).toBe(n1);
            expect(diff).toBe('1');
            await say(
              page,
              `結果：V2 複製 V1 之 ${n1} 筆單價；只有國一、一對一、個別指導這 1 筆不同（${unitV1} → ${unitV2}）`,
              2500,
            );
            Object.assign(notes, {
              v1Id,
              v1Name,
              v2Id,
              unitV1,
              unitV2,
              rows: n1,
              changedRows: Number(diff),
            });
          },
        );

        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-02-2-行政建檔與試算.webm`,
            title: 'IT-SW-02　行政人員　新增 S1、S2 → 相同條件開單試算',
            actor: br.actor,
          },
          async (page, notes) => {
            const s1 = `測試-S1-${s}`;
            const s2 = `測試-S2-${s}`;
            await say(page, '步驟 3：新增學生 S1：學校甲、國一，學費版本不選（使用系統預設）');
            const s1Id = await createStudentViaUi(page, br.api, {
              name: s1,
              grade: '國一',
              school,
            });
            await say(page, `新增學生 S2：學校甲、國一，學費版本指定 V1（${v1Name}）`);
            await page.goto('/students');
            await page.getByRole('button', { name: '新增學生' }).click();
            await page.getByPlaceholder('輸入姓名').fill(s2);
            await field(page, '生日').fill('2013-04-01');
            await choose(page, field(page, '年級'), '國一');
            await choose(page, field(page, '學校'), school);
            await choose(page, field(page, '學費版本'), `${v1Name}（${v1Date}）`);
            await page.getByPlaceholder('例如：0912345678').fill('0912345678');
            await page.getByPlaceholder('聯絡人姓名').fill('測試家長');
            await page.getByPlaceholder('電話', { exact: true }).fill('0912000000');
            const created = await saveAndExpect200(
              page,
              '/api/students',
              page.getByRole('button', { name: '儲存' }).first(),
            );
            const s2Id = String(created?.id);
            const v = async (id: string) =>
              (await br.api.ok<{ tuitionFeeVersionId: string }>('GET', `/api/students/${id}`))
                .tuitionFeeVersionId;
            expect(await v(s1Id)).toBe(v2Id);
            expect(await v(s2Id)).toBe(v1Id);
            await say(page, '結果：S1 綁定 V2（今日生效之最新版本），S2 綁定 V1', 2000);

            await say(page, '步驟 4：S1 開單：國文、一對一、週一回、個別指導 × 1、4 堂');
            const r1 = await feeRow(hq, v2Id, '國一');
            await createBillViaUi(page, s1Id, 4, r1.levelId);
            const e1 = br01(unitV2, 4);
            await expect(page.getByPlaceholder('待計算').first()).toHaveValue(
              new RegExp(`^${fmt(e1.tuition)}$`),
            );
            await say(
              page,
              `S1 試算學費 ${e1.tuition}（V2 單價 ${unitV2} × ${e1.months} 月）`,
              2000,
            );
            const b1 = await saveBill(page, s1Id);
            await say(page, 'S2 開單：相同條件');
            const r2 = await feeRow(hq, v1Id, '國一');
            await createBillViaUi(page, s2Id, 4, r2.levelId);
            const e2 = br01(unitV1, 4);
            await expect(page.getByPlaceholder('待計算').first()).toHaveValue(
              new RegExp(`^${fmt(e2.tuition)}$`),
            );
            await say(
              page,
              `S2 試算學費 ${e2.tuition}（V1 單價 ${unitV1} × ${e2.months} 月）`,
              2000,
            );
            const b2 = await saveBill(page, s2Id);
            expect(e1.tuition).not.toBe(e2.tuition);
            const deadlines: string[] = [];
            for (const id of [b1, b2]) {
              const x = await bill(br.api, id);
              expect(x.status).toBe('未繳費');
              const days = Number(
                dbQuery(
                  `select extract(epoch from (payment_deadline - created_at)) / 86400 from bill where id = '${uuid(id)}'`,
                ),
              );
              expect(Math.round(days * 100) / 100).toBe(7);
              deadlines.push(x.paymentDeadline);
            }
            await expect(await cellByHeader(page, '未繳費', '繳費期限')).not.toHaveText('');
            await say(
              page,
              `結果：兩張皆「未繳費」，試算金額不同（${e1.tuition} ≠ ${e2.tuition}）；繳費期限＝建立後 7 天`,
              2500,
            );
            Object.assign(notes, {
              s1Version: v2Id,
              s2Version: v1Id,
              tuitionS1: e1.tuition,
              tuitionS2: e2.tuition,
              deadlines,
            });
          },
        );
      },
    );
  });

  // ───────────── IT-SW-03 ─────────────
  test('IT-SW-03 老師管理 × 加薪規則 × 時薪試算', async ({ browser }) => {
    const br = await branch('03分部');
    const student = `測試-03生${s}`;
    await createStudent(hq, student, br.deptId);
    const teacher = `測試-老師甲${s}`;
    // 「個別指導」有兩個同名級別：取有正式／一對一／國一基本費的那一個
    const gradeId = await selectionId(hq, '/api/grades/selections', '國一');
    const methodId = await selectionId(hq, '/api/teaching-methods/selections', '一對一');
    const feeWhere = `formal = '正式' and teaching_method_id = '${uuid(methodId)}'
       and grades @> '["${uuid(gradeId)}"]' and grades <@ '["${uuid(gradeId)}"]' and not is_deleted`;
    const levelId = dbQuery(
      `select teacher_level_id from basic_guidance_fee where ${feeWhere}
       and teacher_level_id in (select id from teacher_level where name = '個別指導' and not is_deleted) limit 1`,
    );
    const baseExpected = Number(
      dbQuery(
        `select fee from basic_guidance_fee where teacher_level_id = '${uuid(levelId)}' and ${feeWhere} limit 1`,
      ),
    );
    let teacherId = '';

    const calc = async (page: Page) => {
      await page.goto(`/teachers/${teacherId}/wage`);
      await page.locator('#wage-formal').click();
      await page.getByRole('option', { name: '正式', exact: true }).click();
      await choose(page, page.getByRole('combobox', { name: '選擇科目' }), '國文');
      await choose(page, page.getByRole('combobox', { name: '選擇學生' }), student);
      const done = page.waitForResponse((r) =>
        r.url().endsWith('/api/hourly-wages/calculate/detail'),
      );
      await page.getByRole('button', { name: '計算時薪' }).click();
      const res = await done;
      expect(res.status()).toBe(200);
      const d = (await res.json()).data as {
        baseFee: number;
        appliedRaises: { amount: number }[];
        total: number;
      };
      const result = page.getByRole('region', { name: '時薪計算結果' });
      await expect(result).toBeVisible();
      return { d, result };
    };

    await recordFlow(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-03-老師加薪與時薪試算.webm`,
        title: 'IT-SW-03　老師管理 × 加薪規則 × 時薪試算',
        windows: [{ key: br.actor.role }, { key: '總部管理者' }],
      },
      async () => {
        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-03-1-行政新增老師.webm`,
            title: 'IT-SW-03　行政人員　新增老師甲並選擇老師級別',
            actor: br.actor,
          },
          async (page, notes) => {
            await say(page, '步驟 1：老師查詢 → 新增老師甲，老師級別＝個別指導');
            const levels = await br.api.ok<{ key: string; value: string }[]>(
              'GET',
              '/api/teacher-levels/selections',
            );
            const index = levels.findIndex((l) => l.key === levelId);
            expect(index).toBeGreaterThanOrEqual(0);
            await page.goto('/teachers');
            await page.getByRole('button', { name: /新增/ }).first().click();
            await page.getByPlaceholder('輸入姓名').fill(teacher);
            await field(page, '老師級別').click();
            const option = page.getByRole('option').nth(index);
            await expect(option).toHaveText('個別指導');
            await option.click();
            await page.getByPlaceholder('輸入身分證字號').fill(fakeNationalId());
            await page.getByPlaceholder('例如：0912345678').fill('0912345678');
            await field(page, '到職日').fill(todayIso());
            await page.getByPlaceholder('例如：822').fill('700');
            await page.getByPlaceholder('輸入銀行帳號').fill('000123456789');
            await saveAndExpect200(
              page,
              '/api/teachers',
              page.getByRole('button', { name: '儲存' }).last(),
            );
            teacherId = dbQuery(
              `select id from teacher where name = '${teacher}' and not is_deleted`,
            );
            expect(
              dbQuery(`select teacher_level_id from teacher where id = '${uuid(teacherId)}'`),
            ).toBe(levelId);
            await say(page, '結果：老師甲建立，級別＝個別指導', 1500);
            Object.assign(notes, { teacherId, levelId });
          },
        );

        let rule1Id = '';
        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-03-2-總部新增加薪規則.webm`,
            title: 'IT-SW-03　總部　新增規則一（國文 +50）與規則二（數學 +30）',
            actor: hqActor,
          },
          async (page, notes) => {
            await say(
              page,
              '步驟 2：加薪規則 → 新增規則一：老師甲、科目國文、加薪 50 元（其餘不限）',
            );
            await createRaiseRuleViaUi(page, { teacher, subject: '國文', amount: 50 });
            await say(page, '新增規則二：老師甲、科目數學、加薪 30 元（其餘不限）');
            await createRaiseRuleViaUi(page, { teacher, subject: '數學', amount: 30 });
            const rules = dbQuery(
              `select r.id || '|' || s.name || '|' || r.amount || '|' || (r.student_id is null) || '|' || (r.formal is null) || '|' || (r.teacher_level_id is null)
           from raise_rule r join subject s on s.id = r.subject_id
           where r.teacher_id = '${uuid(teacherId)}' and not r.is_deleted order by r.amount desc`,
            ).split('\n');
            expect(rules.map((r) => r.split('|').slice(1).join('|'))).toEqual([
              '國文|50.00|true|true|true',
              '數學|30.00|true|true|true',
            ]);
            rule1Id = rules[0].split('|')[0];
            await say(
              page,
              '結果：老師甲有兩筆規則：國文 +50、數學 +30（學生、儲備/正式、老師等級皆不限）',
              1500,
            );
            Object.assign(notes, { rules: rules.map((r) => r.split('|').slice(1).join('|')) });
          },
        );

        let base = 0;
        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-03-3-行政時薪試算.webm`,
            title: 'IT-SW-03　行政人員　老師甲時薪試算（正式、國文）',
            actor: br.actor,
          },
          async (page, notes) => {
            await say(
              page,
              '步驟 3：老師甲「時薪試算」→ 課程類別＝正式、科目＝國文、學生一位 → 計算時薪',
            );
            const { d, result } = await calc(page);
            base = Number(d.baseFee);
            expect(base).toBe(baseExpected);
            expect(d.appliedRaises.map((r) => Number(r.amount))).toEqual([50]);
            expect(Number(d.total)).toBe(base + 50);
            await expect(result).toContainText(/\+\$50/);
            await say(
              page,
              `結果：基本費 ${base}（個別指導／正式／一對一／國一）＋規則一 50；數學規則不計入；合計 ${base + 50}`,
              3000,
            );
            Object.assign(notes, {
              base,
              raises: d.appliedRaises.map((r) => Number(r.amount)),
              total: Number(d.total),
            });
          },
        );

        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-03-4-總部修改規則.webm`,
            title: 'IT-SW-03　總部　規則一加薪金額改為 80 元',
            actor: hqActor,
          },
          async (page, notes) => {
            await say(page, '步驟 4：加薪規則 → 規則一「修改」→ 加薪金額 80 → 儲存');
            await page.goto(`/raise-rules/${rule1Id}/edit`);
            await page.getByRole('spinbutton', { name: '輸入加薪金額' }).fill('80');
            const saved = page.waitForResponse(
              (r) =>
                r.url().endsWith(`/api/raise-rules/${rule1Id}`) && r.request().method() === 'PUT',
            );
            await page.getByRole('button', { name: '儲存' }).last().click();
            expect((await saved).status()).toBe(200);
            expect(dbQuery(`select amount from raise_rule where id = '${uuid(rule1Id)}'`)).toBe(
              '80.00',
            );
            await say(page, '結果：規則一加薪金額＝80', 1500);
            Object.assign(notes, { rule1Amount: 80 });
          },
        );

        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-03-5-行政重新試算.webm`,
            title: 'IT-SW-03　行政人員　相同條件再次試算',
            actor: br.actor,
          },
          async (page, notes) => {
            await say(page, '步驟 4：以相同條件再次試算');
            const { d, result } = await calc(page);
            expect(Number(d.baseFee)).toBe(base);
            expect(d.appliedRaises.map((r) => Number(r.amount))).toEqual([80]);
            expect(Number(d.total)).toBe(base + 80);
            await expect(result).toContainText(/\+\$80/);
            await say(page, `結果：適用加薪 80；合計 ${base} ＋ 80 ＝ ${base + 80}`, 2500);
            Object.assign(notes, { base, raises: [80], total: Number(d.total) });
          },
        );
      },
    );
  });

  // ───────────── IT-SW-04 ─────────────
  test('IT-SW-04 繳費單管理 × 收款 × 課程額度', async ({ browser }) => {
    const br = await branch('04分部');
    const student = `測試-04生${s}`;
    const studentId = await createStudent(hq, student, br.deptId);
    expect(dbQuery(`select value from master_data where name = 'CLASS_HOURS'`)).toBe('1.5');

    await recordFlow(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-04-繳費單收款與課程額度.webm`,
        title: 'IT-SW-04　繳費單管理 × 收款 × 課程額度',
      },
      async () => {
        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-04-1-開單收款與回沖.webm`,
            title: 'IT-SW-04　行政人員　開單 → 列印收據 → 再列印 → 改回未繳費',
            actor: br.actor,
          },
          async (page, notes) => {
            await say(
              page,
              '測試資料：CLASS_HOURS＝1.5。步驟 1：開立國文、一對一、週一回、4 堂之繳費單',
            );
            const { levelId } = await levelOf(hq, studentId);
            await createBillViaUi(page, studentId, 4, levelId);
            const billId = await saveBill(page, studentId);
            expect((await bill(br.api, billId)).status).toBe('未繳費');
            await say(page, '步驟 2：學生列表「剩餘課堂」與國文、一對一之課程額度、流水帳');
            await expect(await remainingCell(page, student)).toHaveText('0');
            expect(balance(studentId).purchased).toBe(0);
            expect(ledger(studentId)).toEqual([]);
            await say(page, '開單後：未繳費；剩餘課堂 0、已購 0 小時、流水帳 0 筆', 2000);

            await say(page, '步驟 3：繳費儀表板 → 勾選 →「批次列印」→「列印收據」');
            const file1 = await printReceipt(page, student, '未繳費');
            await expect.poll(async () => (await bill(br.api, billId)).status).toBe('已繳費');
            const paid = await bill(br.api, billId);
            expect(paid.paymentTime).toBeTruthy();
            await page.getByRole('button', { name: '搜尋' }).click();
            await expect(await cellByHeader(page, student, '狀態')).toHaveText('已繳費');
            expect(balance(studentId).purchased).toBe(6);
            expect(ledger(studentId)).toEqual([{ source: 'BILL', delta: 6 }]);
            await expect(await remainingCell(page, student)).toHaveText('6');
            await say(
              page,
              `列印收據後：已繳費、繳費時間 ${paid.paymentTime}；已購 6 小時；剩餘課堂欄 0 → 6（以時數顯示＝4 堂 × 1.5）；流水帳 +6`,
              3000,
            );

            await say(page, '步驟 4：同一張繳費單再列印一次收據');
            const file2 = await printReceipt(page, student, '已繳費');
            const again = await bill(br.api, billId);
            expect(again.paymentTime).toBe(paid.paymentTime);
            expect(balance(studentId).purchased).toBe(6);
            expect(ledger(studentId)).toEqual([{ source: 'BILL', delta: 6 }]);
            await say(page, '再次列印：繳費時間不變、已購仍 6 小時、流水帳仍 1 筆', 2000);

            await say(page, '步驟 5：修改繳費單 → 繳費狀態改回「未繳費」→ 儲存');
            await page.goto(`/students/${studentId}/bills/${billId}/edit`);
            await choose(page, field(page, '繳費狀態'), '未繳費');
            const put = page.waitForResponse(
              (r) => r.url().endsWith(`/api/bills/${billId}`) && r.request().method() === 'PUT',
            );
            await page.getByRole('button', { name: '儲存' }).last().click();
            expect((await put).status()).toBe(200);
            const reverted = await bill(br.api, billId);
            expect(reverted.status).toBe('未繳費');
            expect(reverted.paymentTime).toBeNull();
            expect(balance(studentId).purchased).toBe(0);
            const entries = ledger(studentId);
            expect(entries).toEqual([
              { source: 'BILL', delta: 6 },
              { source: 'BILL', delta: -6 },
            ]);
            await expect(await remainingCell(page, student)).toHaveText('0');
            await say(
              page,
              '改回未繳費：繳費時間清除、已購回沖為 0、剩餘課堂回到 0；流水帳記錄 −6',
              2500,
            );
            Object.assign(notes, {
              billId,
              paymentTime: paid.paymentTime,
              receipts: [file1, file2],
              ledger: entries,
            });
          },
        );
      },
    );
  });

  // ───────────── IT-SW-05 ─────────────
  test('IT-SW-05 課程額度 × 排課 × 課表 × 點名', async ({ browser }) => {
    const br = await branch('05分部');
    const student = `測試-05生${s}`;
    const studentId = await createStudent(hq, student, br.deptId);
    const teacher = await createTeacher(hq);
    await createBill(br.api, studentId, 2, true);
    expect(balance(studentId).purchased).toBe(3);
    const template = `測試-05模板${s}`;
    const today = todayIso();
    const start = new Date();
    const week = templateWeek(start);
    const period = week >= 6 ? '13:30' : '15:10';
    const periodCell = week >= 6 ? '1330-1500' : '1510-1640';

    await recordFlow(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-05-排課課表與點名.webm`,
        title: 'IT-SW-05　課程額度 × 排課 × 課表 × 點名',
      },
      async () => {
        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-05-1-手動與模板排課.webm`,
            title: 'IT-SW-05　行政人員　手動排課 → 模板排課',
            actor: br.actor,
          },
          async (page, notes) => {
            await say(
              page,
              '測試資料：已收款 2 堂（已購 3 小時）。步驟 1：課程查詢 → 新增今天 08:00～09:30 之國文課',
            );
            const ok = page.waitForResponse(
              (r) => r.url().endsWith('/api/course') && r.request().method() === 'POST',
            );
            await createCourseViaUi(page, {
              student,
              teacher: teacher.name,
              date: today,
              start: '08:00',
              end: '09:30',
            });
            expect((await ok).status()).toBe(200);
            expect(reservedUnattended(studentId)).toBe(1.5);
            expect(schedulable(studentId)).toBe(1.5);
            await say(page, '結果：建立成功；已預約未點名 1.5 小時、可排 1.5 小時', 2000);
            await say(
              page,
              `步驟 2：新增課表模板 → 安排每週一堂 ${period} 國文 → 建立課程（第 1 週）`,
            );
            await createTemplateViaUi(
              page,
              template,
              start,
              new Date(start.getTime() + 6 * 86_400_000),
            );
            await addTemplateCourseViaUi(page, {
              template,
              week,
              periodStart: period,
              teacher: teacher.name,
              student,
            });
            await generateFromTemplateViaUi(page, template, 1);
            await expectWeekGenerated(page, template, 1);
            await page.keyboard.press('Escape');
            expect(schedulable(studentId)).toBe(0);
            await say(page, '結果：第 1 週建立 1 堂；可排時數 0 小時', 2000);
            Object.assign(notes, { afterStep1: 1.5, afterStep2: 0, period });
          },
        );

        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-05-2-課表點名與額度不足.webm`,
            title: 'IT-SW-05　行政人員　學生課表 → 點名 → 額度不足 → 開單收款再排課',
            actor: br.actor,
          },
          async (page, notes) => {
            await say(page, '步驟 3：學生課表（列表）');
            await page.goto(`/students/${studentId}/schedules`);
            await page.getByRole('button', { name: '列表', exact: true }).click();
            for (const t of ['08:00', period]) {
              await expect(scheduleRow(page, today, teacher.name, t)).toHaveCount(1);
              await expect(scheduleRow(page, today, teacher.name, t)).toContainText('國文');
            }
            const courses = dbQuery(
              `select to_char(c.start_time,'HH24:MI') || '-' || to_char(c.end_time,'HH24:MI') from course c join course_attend a on a.course_id = c.id
           where a.person_id = '${uuid(studentId)}' and c.date = '${today}' and not c.is_deleted order by 1`,
            ).split('\n');
            expect(await studentCourseTimes(br.api, studentId, student, today)).toEqual(courses);
            await say(
              page,
              `課表兩堂（${courses.join('、')}），日期、時段、科目、老師與課程資料一致`,
              2500,
            );
            await say(page, '點名：08:00 之課程，出席、學生時數 1.5 小時');
            await attendViaCalendar(page, student, '0800-0930', '1.5');
            const b = balance(studentId);
            expect(b.consumed).toBe(1.5);
            expect(b.remaining).toBe(1.5);
            expect(schedulable(studentId)).toBe(0);
            await say(page, '結果：已消耗 1.5、剩餘 1.5；可排仍 0（3 − 1.5 − 1.5）', 2000);

            await say(page, '步驟 4：再新增一堂 1.5 小時之國文課（10:00～11:30）');
            await expectStudentNotSchedulable(page, student);
            const rejected = await br.api.post('/api/course', {
              type: '正式',
              subjectId: await selectionId(hq, '/api/subjects/selections', '國文'),
              teachingMethodId: await selectionId(hq, '/api/teaching-methods/selections', '一對一'),
              date: today,
              startTime: '10:00',
              endTime: '11:30',
              teacherId: teacher.id,
              studentIdList: [studentId],
            });
            expect(rejected.status).toBe(400);
            expect(rejected.body.message).toBe(
              '已付款課程額度不足：可排 0.00 小時，需 1.50 小時。',
            );
            await say(
              page,
              `畫面：新增課程的學生選單不列出該生；後端 POST /api/course 回 ${rejected.status}「${rejected.body.message}」，未建立課程`,
              3500,
            );

            await say(page, '步驟 5：開立 2 堂國文、一對一繳費單 → 列印收據');
            const { levelId } = await levelOf(hq, studentId);
            await createBillViaUi(page, studentId, 2, levelId);
            await saveBill(page, studentId);
            await printReceipt(page, student, '未繳費');
            await expect.poll(() => balance(studentId).purchased).toBe(6);
            expect(schedulable(studentId)).toBe(3);
            await say(page, '收款後：已購 6 小時、可排 3 小時 → 新增步驟 4 之課程');
            const ok = page.waitForResponse(
              (r) => r.url().endsWith('/api/course') && r.request().method() === 'POST',
            );
            await createCourseViaUi(page, {
              student,
              teacher: teacher.name,
              date: today,
              start: '10:00',
              end: '11:30',
            });
            expect((await ok).status()).toBe(200);
            await say(page, '結果：步驟 4 之課程建立成功', 1500);
            Object.assign(notes, {
              courses,
              periodCell,
              rejectedStatus: rejected.status,
              rejectedMessage: rejected.body.message,
              purchasedAfter: 6,
              schedulableAfter: 3,
            });
          },
        );
      },
    );
  });

  // ───────────── IT-SW-07 ─────────────
  test('IT-SW-07 繳費單管理 × 分部通知 × 家長通知', async ({ browser }) => {
    const A = await branch('07分部A');
    const B = await branch('07分部B');
    const student = `測試-07生${s}`;
    const studentId = await createStudent(hq, student, A.deptId);
    let billId = '';

    const dashboard = async (page: Page) => {
      await page.goto('/payment-dashboard');
      await page.getByRole('button', { name: '展開', exact: true }).click();
      await page.getByPlaceholder('輸入學生姓名').fill(student);
      await page.getByRole('button', { name: '搜尋' }).click();
      await expect(row(page, student)).toHaveCount(1);
      return row(page, student);
    };

    await recordFlow(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-07-繳費單分部與家長通知.webm`,
        title: 'IT-SW-07　繳費單管理 × 分部通知 × 家長通知',
        windows: [{ key: A.actor.role }, { key: '總部管理者' }, { key: B.actor.role }],
      },
      async () => {
        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-07-1-分部A開單與通知前置.webm`,
            title: 'IT-SW-07　分部 A　開單 → 總部通知前不能通知家長',
            actor: A.actor,
          },
          async (page, notes) => {
            await say(page, '步驟 1：開立 4 堂之繳費單');
            const { levelId } = await levelOf(hq, studentId);
            await createBillViaUi(page, studentId, 4, levelId);
            billId = await saveBill(page, studentId);
            await say(page, '繳費儀表板查看「通知家長」');
            const r = await dashboard(page);
            const parent = r.getByRole('button', { name: '通知家長' });
            await expect(parent).toBeDisabled();
            await expect(parent).toHaveAttribute('title', '總部尚未通知分部');
            await parent.hover({ force: true });
            await say(page, '「通知家長」停用，提示「總部尚未通知分部」', 2000);
            await say(page, '修改繳費單：家長通知改為「已通知」→ 儲存');
            await page.goto(`/students/${studentId}/bills/${billId}/edit`);
            await choose(page, field(page, '家長通知'), '已通知');
            const put = page.waitForResponse(
              (x) => x.url().endsWith(`/api/bills/${billId}`) && x.request().method() === 'PUT',
            );
            await page.getByRole('button', { name: '儲存' }).last().click();
            const res = await put;
            expect(res.status()).toBe(400);
            const message = String((await res.json()).message ?? '');
            expect((await bill(A.api, billId)).parentNotified).toBe(false);
            await say(
              page,
              `結果：被拒絕（HTTP ${res.status()}「${message}」）；家長通知仍為「未通知」`,
              3000,
            );
            Object.assign(notes, { billId, rejectStatus: res.status(), rejectMessage: message });
          },
        );

        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-07-2-總部通知分部.webm`,
            title: 'IT-SW-07　總部　通知分部',
            actor: hqActor,
          },
          async (page, notes) => {
            await say(page, '步驟 2：繳費儀表板 → 該繳費單「通知分部」→ 確認通知');
            const r = await dashboard(page);
            await r.getByRole('button', { name: '通知分部' }).click();
            await expect(page.getByRole('dialog', { name: '通知分部' })).toBeVisible();
            const delivered = page.waitForResponse((x) =>
              x.url().endsWith('/api/bills/message/department'),
            );
            await page.getByRole('button', { name: '確認通知' }).click();
            expect((await delivered).status()).toBe(200);
            await expect(r.getByRole('button', { name: '通知分部' })).toBeDisabled();
            await page.getByRole('button', { name: '搜尋' }).click();
            await expect(await cellByHeader(page, student, '分部通知')).toContainText('已通知');
            expect((await bill(hq, billId)).branchNotified).toBe(true);
            await say(page, '結果：分部通知＝已通知，「通知分部」停用', 2000);
            Object.assign(notes, { branchNotified: true });
          },
        );

        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-07-3-分部A收件匣與家長通知.webm`,
            title: 'IT-SW-07　分部 A　收件匣 → 查看繳費單 → 通知家長 → 複製',
            actor: A.actor,
            permissions: ['clipboard-read', 'clipboard-write'],
          },
          async (page, notes) => {
            await say(page, '步驟 3：分部繳費通知收件匣');
            await page.goto('/department-notifications');
            const n = row(page, student);
            await expect(n).toHaveCount(1);
            for (const h of ['投遞時間', '狀態', '操作者'])
              await expect(await cellByHeader(page, student, h)).not.toHaveText('');
            const operator = (
              await (await cellByHeader(page, student, '操作者')).innerText()
            ).trim();
            await say(
              page,
              `收件匣有該通知（通知內容、投遞時間、狀態、操作者 ${operator}）→ 查看繳費單`,
              2500,
            );
            await n.getByRole('button', { name: '查看繳費單' }).click();
            await expect(page).toHaveURL(new RegExp(`/bills/${billId}`));
            await say(page, '已開啟對應之繳費單', 1500);
            await say(page, '步驟 4：繳費儀表板 →「通知家長」→「複製」');
            const r = await dashboard(page);
            await r.getByRole('button', { name: '通知家長' }).click();
            const dialog = page.getByRole('dialog', { name: '家長通知' });
            const b = await bill(A.api, billId);
            const d = new Date(b.paymentDeadline);
            await expect(dialog.getByRole('textbox')).not.toHaveValue('');
            const text = await dialog.getByRole('textbox').inputValue();
            expect(text).toContain(`${d.getMonth() + 1}月${d.getDate()}日`);
            expect(text).toContain(`${b.totalNumberOfClasses} 堂`);
            expect(text).toContain(`${Number(b.totalFee)}`);
            await say(
              page,
              `家長通知文字含繳費期限、堂數 ${b.totalNumberOfClasses}、金額 ${Number(b.totalFee)}`,
              2500,
            );
            const marked = page.waitForResponse((x) =>
              x.url().endsWith('/api/bills/message/parents'),
            );
            await dialog.getByRole('button', { name: '複製' }).click();
            expect((await marked).status()).toBe(200);
            expect((await bill(A.api, billId)).parentNotified).toBe(true);
            await page.keyboard.press('Escape');
            await page.getByRole('button', { name: '搜尋' }).click();
            await expect(await cellByHeader(page, student, '家長通知')).toContainText('已通知');
            await say(
              page,
              '結果：複製後標記為「已通知家長」；系統只產生文字，由行政人員自行傳送給家長',
              2500,
            );
            Object.assign(notes, { operator, message: text, parentNotified: true });
          },
        );

        await recordSegment(
          browser,
          log,
          {
            file: `${DIR}/IT-SW-07-4-分部B收件匣.webm`,
            title: 'IT-SW-07　分部 B　收件匣沒有分部 A 的通知',
            actor: B.actor,
          },
          async (page, notes) => {
            await say(page, '步驟 5：分部 B 開啟分部繳費通知收件匣');
            const listed = page.waitForResponse(
              (r) => new URL(r.url()).pathname === '/api/bills/message/department/inbox',
            );
            await page.goto('/department-notifications');
            const res = await listed;
            expect(res.status()).toBe(200);
            await expect(row(page, student)).toHaveCount(0);
            await say(page, '結果：分部 B 收件匣沒有該通知', 2000);
            Object.assign(notes, { visibleToB: false, inboxApi: new URL(res.url()).pathname });
          },
        );
      },
    );
  });
});
