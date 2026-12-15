import { expect, test, Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import {
  Api,
  HQ_DEPT_ID,
  createAccount,
  createDept,
  login,
  mintBootstrapToken,
  randomSuffix,
  selectionId,
} from '../support/api';
import { apiAs, credentials, field } from '../support/ui';
import { VideoEntry, writeManifest } from '../support/video';
import {
  Actor,
  builtInBranchRole,
  dbQuery,
  flowPage,
  forgetFlowLogin,
  gradeName,
  recordFlow,
  recordSegment,
  row,
  say,
} from '../support/scenario';

/**
 * E 文件情境三「學年轉換流程」（E2E-S3）：一支多視窗影片，依步驟表逐列執行（每列一段）。
 * - 視窗：總部、分部 A、分部 B（多視窗 recordFlow，結束後以 video-tool.mjs stage 合成 2×2 影片）。
 * - 步驟 1～7：後端 ch3 模式（學年轉換排程關閉），全新資料庫（本年度尚未執行），手動執行。
 * - 步驟 8 替代流程：同一支影片中把後端切換到另一份本年度尚未轉換的資料庫（ch2 模式，排程開啟），
 *   總部設定自動轉換時間 → 系統排程自動執行 → 分部 A 核對學生年級 → 總部確認重複要求被拒。
 * - 前置（API）：兩分部、兩個內建「分部行政人員」帳號、分部 A 國一學生、分部 B 國二學生；步驟 8 的資料庫另建。
 *
 * 執行：XP_E2E_DB_STEP4=<第二個資料庫> XP_E2E_SWITCH_BACKEND=<切換腳本> \
 *   npx playwright test -c playwright.video.config.ts e2e/specs/e2e-s3.e2e.ts --workers=1
 */
const DIR = 'ch3-scenarios';
const log: VideoEntry[] = [];
test.afterAll(() => writeManifest('docs/quality/test-results/raw/videos-ch3-scenarios.json', log));

type Branch = {
  deptId: string;
  deptName: string;
  api: Api;
  actor: Actor;
  student: string;
  studentId: string;
};

const s = randomSuffix();

async function studentWithGrade(hq: Api, name: string, deptId: string, grade: string) {
  const schools = await hq.ok<{ key: string }[]>('GET', '/api/schools/selections');
  return (
    await hq.ok<{ id: string }>('POST', '/api/students', {
      name,
      birthDate: '2012-04-01',
      schoolId: schools[0].key,
      gradeId: await selectionId(hq, '/api/grades/selections', grade),
      deptId,
      phoneNumber: '0912345678',
      contactPersonInfos: [{ name: '測試家長', relationship: '母', phoneNumber: '0912000000' }],
    })
  ).id;
}

async function makeBranch(hq: Api, k: 'A' | 'B', grade: string, tag: string): Promise<Branch> {
  const role = await builtInBranchRole(hq);
  const deptName = `測試-S3${tag}分部${k}-${s}`;
  const deptId = await createDept(hq, deptName);
  const acc = await createAccount(hq, role.id, deptId, `e2e-s3${k.toLowerCase()}`);
  const student = `測試-S3${tag}${k}生${s}`;
  const studentId = await studentWithGrade(hq, student, deptId, grade);
  return {
    deptId,
    deptName,
    api: new Api(await login(acc.account, acc.password)),
    actor: { role: `分部 ${k}`, ...acc },
    student,
    studentId,
  };
}

test.describe.serial('情境三 學年轉換流程（E2E-S3）', () => {
  let hq: Api;
  let hqActor: Actor;
  const br = {} as Record<'A' | 'B', Branch>;

  const deptOf = (id: string) =>
    dbQuery(
      `select d.name from student s join dept d on d.id = s.dept_id where s.id = '${id.replace(/[^0-9a-f-]/g, '')}'`,
    );
  const countByGrade = (g: string) =>
    Number(
      dbQuery(
        `select count(*) from student s join grade g on g.id = s.grade_id where g.name = '${g}' and not s.is_deleted`,
      ),
    );

  test.beforeAll(async () => {
    hq = await apiAs('hq');
    hqActor = { role: '總部', ...credentials('hq') };
    br.A = await makeBranch(hq, 'A', '國一', '');
    br.B = await makeBranch(hq, 'B', '國二', '');
  });

  /** 分部查詢自己的學生：列表看得到（屬本分部）→ 開啟資料頁 → 年級；後端與資料庫確認所屬分部。 */
  async function checkStudent(page: Page, b: Branch, grade: string) {
    await page.goto('/students');
    await expect(row(page, b.student)).toHaveCount(1);
    await row(page, b.student).getByRole('button', { name: '查看' }).click();
    await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(b.student);
    await expect(field(page, '年級')).toContainText(grade);
    expect(await gradeName(b.api, b.studentId)).toBe(grade);
    const st = await b.api.ok<{ deptId: string }>('GET', `/api/students/${b.studentId}`);
    expect(st.deptId).toBe(b.deptId);
    expect(deptOf(b.studentId)).toBe(b.deptName);
    return { grade, deptId: st.deptId, deptName: b.deptName };
  }

  test('E2E-S3 學年轉換流程', async ({ browser }) => {
    test.setTimeout(1_200_000);
    const S3 = (n: string) => `E2E-S3-${n}`;
    await recordFlow(
      browser,
      log,
      {
        file: `${DIR}/E2E-S3-學年轉換流程.webm`,
        title: 'E2E-S3　學年轉換流程',
        windows: [
          { key: '總部', label: '總部管理者' },
          { key: '分部 A', label: '分部 A 行政人員' },
          { key: '分部 B', label: '分部 B 行政人員' },
        ],
      },
      async () => {
        // 01 轉換前（分部 A、分部 B）
        for (const k of ['A', 'B'] as const) {
          await recordSegment(
            browser,
            log,
            {
              file: S3(`01${k}`),
              title: `S3-01　轉換前｜分部 ${k} 查詢所屬學生的原年級及分部`,
              actor: br[k].actor,
            },
            async (page, notes) => {
              await say(page, '步驟：學生查詢 → 本分部學生 → 查看');
              const r = await checkStudent(page, br[k], k === 'A' ? '國一' : '國二');
              await say(
                page,
                `轉換前：${br[k].student} 年級＝${r.grade}，所屬分部＝分部 ${k}（列於本分部學生列表；後端與資料庫相同）`,
                2500,
              );
              Object.assign(notes, r);
            },
          );
        }

        // 02 預覽（總部）
        await recordSegment(
          browser,
          log,
          { file: S3('02'), title: 'S3-02　預覽｜總部登入並查看學年轉換預覽', actor: hqActor },
          async (page, notes) => {
            await say(page, '步驟：學年轉換設定 → 升級規則預覽');
            await page.goto('/semester-transfer');
            await expect(page.getByRole('region', { name: '學年轉換狀態' })).toContainText(
              '尚未執行',
            );
            const rule = (from: string) =>
              page.locator('.rules-panel tbody tr').filter({
                has: page.locator('td:first-child', {
                  hasText: new RegExp(`^\\s*${from}\\s*$`),
                }),
              });
            const dash = await hq.ok<{
              affectedStudentCount: number;
              gradeTransferRules: {
                currentGradeName: string;
                nextGradeName: string | null;
                affectedStudentCount: number;
              }[];
            }>('GET', '/api/semester-transfer');
            for (const r of dash.gradeTransferRules) {
              await expect(rule(r.currentGradeName).getByRole('cell').nth(2)).toHaveText(
                r.nextGradeName ?? '不轉換',
              );
              await expect(rule(r.currentGradeName).getByRole('cell').nth(3)).toHaveText(
                String(r.affectedStudentCount),
              );
              if (r.nextGradeName)
                expect(r.affectedStudentCount).toBe(countByGrade(r.currentGradeName));
            }
            const pick = (g: string) =>
              dash.gradeTransferRules.find((r) => r.currentGradeName === g)!;
            expect(pick('國一').nextGradeName).toBe('國二');
            expect(pick('國二').nextGradeName).toBe('國三');
            expect(pick('高三').nextGradeName ?? null).toBeNull();
            await expect(page.locator('.count-badge')).toHaveText(
              `共 ${dash.affectedStudentCount} 人`,
            );
            await expect(page.locator('.manual-summary strong')).toHaveText(
              `${dash.affectedStudentCount} 位學生`,
            );
            await say(
              page,
              `預覽：國一 → 國二（${pick('國一').affectedStudentCount} 人）、國二 → 國三（${pick('國二').affectedStudentCount} 人）、高三 → 不轉換；共 ${dash.affectedStudentCount} 人（＝資料庫學生數）`,
              3000,
            );
            Object.assign(notes, {
              total: dash.affectedStudentCount,
              g7: pick('國一').affectedStudentCount,
              g8: pick('國二').affectedStudentCount,
            });
          },
        );

        // 03 執行（總部）
        await recordSegment(
          browser,
          log,
          { file: S3('03'), title: 'S3-03　執行｜確認手動執行學年轉換並查看結果', actor: hqActor },
          async (page, notes) => {
            await page.goto('/semester-transfer');
            const total = (
              await hq.ok<{ affectedStudentCount: number }>('GET', '/api/semester-transfer')
            ).affectedStudentCount;
            await say(page, '步驟：「立即執行轉換」→ 確認視窗 →「確認執行」');
            await page.getByRole('button', { name: '立即執行轉換' }).click();
            const dialog = page.getByRole('dialog');
            await expect(dialog).toContainText(`預計更新 ${total} 位學生`);
            const triggered = page.waitForResponse((r) =>
              r.url().endsWith('/api/semester-transfer/trigger'),
            );
            await dialog.getByRole('button', { name: '確認執行' }).click();
            expect((await triggered).status()).toBe(200);
            await expect(page.getByRole('region', { name: '學年轉換狀態' })).toContainText(
              '已完成',
            );
            await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
            const history = (
              await page.locator('.history-panel tbody tr').first().innerText()
            ).replace(/\s+/g, ' ');
            expect(history).toContain(`${total} 人`);
            await say(
              page,
              `結果：狀態「已完成」、按鈕「本年度已執行」停用；執行紀錄：${history}`,
              2500,
            );
            Object.assign(notes, { total, history });
          },
        );

        // 04、05 結果（分部 A、分部 B）
        for (const [k, n] of [
          ['A', '04'],
          ['B', '05'],
        ] as const) {
          await recordSegment(
            browser,
            log,
            {
              file: S3(n),
              title: `S3-${n}　結果｜分部 ${k} 開啟學生資料核對年級與分部`,
              actor: br[k].actor,
            },
            async (page, notes) => {
              await say(page, '步驟：學生查詢 → 本分部學生 → 查看');
              const expected = k === 'A' ? '國二' : '國三';
              const r = await checkStudent(page, br[k], expected);
              await say(
                page,
                `結果：${br[k].student} 由 ${k === 'A' ? '國一' : '國二'} 升為 ${expected}；所屬分部仍為分部 ${k}（後端與轉換前相同）`,
                2500,
              );
              Object.assign(notes, r);
            },
          );
        }

        // 06 重複執行（總部）
        await recordSegment(
          browser,
          log,
          {
            file: S3('06'),
            title: 'S3-06　重複執行｜檢查再次執行的狀態與拒絕結果',
            actor: hqActor,
          },
          async (page, notes) => {
            await page.goto('/semester-transfer');
            await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
            await expect(
              page.getByText('本年度已完成轉換，為避免重複升級，系統已停用手動執行。'),
            ).toBeVisible();
            await say(page, '手動按鈕「本年度已執行」停用，並說明本年度已完成轉換', 2000);
            const again = await hq.post('/api/semester-transfer/trigger', {});
            expect(again.status).toBe(400);
            expect(again.body.message).toContain('本年度已執行過學生升級轉換');
            expect(await gradeName(hq, br.A.studentId)).toBe('國二');
            await say(
              page,
              `直接呼叫執行 API：HTTP ${again.status}「${again.body.message}」；學生年級不變`,
              2500,
            );
            Object.assign(notes, { status: again.status, message: again.body.message });
          },
        );

        // 07 權限例外（分部 A）
        await recordSegment(
          browser,
          log,
          {
            file: S3('07'),
            title: 'S3-07　權限例外｜分部 A 直接進入學年轉換頁',
            actor: br.A.actor,
          },
          async (page, notes) => {
            await say(page, '步驟：直接輸入 /semester-transfer');
            await page.goto('/semester-transfer');
            await expect(page).toHaveURL(/\/$/);
            await expect(page.getByRole('button', { name: '立即執行轉換' })).toHaveCount(0);
            const view = (await br.A.api.get('/api/semester-transfer')).status;
            const trigger = (await br.A.api.post('/api/semester-transfer/trigger', {})).status;
            expect(view).toBe(403);
            expect(trigger).toBe(403);
            await say(page, `結果：被導回首頁；查詢 API 回 ${view}、執行 API 回 ${trigger}`, 2500);
            Object.assign(notes, { view, trigger });
          },
        );

        // 08 替代流程：換到另一份本年度尚未轉換之資料（後端排程開啟）
        const db = process.env.XP_E2E_DB_STEP4 ?? '';
        const script = process.env.XP_E2E_SWITCH_BACKEND ?? '';
        expect(
          /^app_sup_\w+$/.test(db) && script,
          '需要 XP_E2E_DB_STEP4 與 XP_E2E_SWITCH_BACKEND',
        ).toBeTruthy();
        const current = flowPage();
        if (current) {
          await say(
            current,
            'S3-08　替代流程：改用另一份本年度尚未轉換的測試資料（學年轉換排程開啟）；切換後端資料庫中…',
            1500,
          );
        }
        execFileSync(script, [db], { stdio: 'ignore', timeout: 300_000 });
        process.env.XP_E2E_DB = db;
        // 新資料庫沒有本次執行的帳號：以種子管理員身分另建總部帳號（密碼只在記憶體）；舊連線第一次使用可能被重置，失敗時重試
        const admin = new Api(mintBootstrapToken());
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
        hqActor = { role: '總部', ...acc };
        forgetFlowLogin();
        expect(
          (await hq.ok<{ executedThisYear: boolean }>('GET', '/api/semester-transfer'))
            .executedThisYear,
        ).toBe(false);
        const alt = await makeBranch(hq, 'A', '國一', '替代');

        await recordSegment(
          browser,
          log,
          { file: S3('08a'), title: 'S3-08　替代流程｜總部設定自動轉換時間', actor: hqActor },
          async (page, notes) => {
            await page.goto('/semester-transfer');
            await expect(page.getByRole('region', { name: '學年轉換狀態' })).toContainText(
              '尚未執行',
            );
            // 目標時間：至少 45 秒後的下一個整分（排程每分鐘第 0 秒檢查）
            const target = new Date(Math.ceil((Date.now() + 45_000) / 60_000) * 60_000);
            const pad = (n: number) => String(n).padStart(2, '0');
            const md = `${pad(target.getMonth() + 1)}/${pad(target.getDate())}`;
            const hm = `${pad(target.getHours())}:${pad(target.getMinutes())}`;
            await say(
              page,
              `步驟：自動轉換設定：執行日期＝今天（${md}）、執行時間＝${hm} → 儲存設定`,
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
                r.url().endsWith('/api/semester-transfer/settings') &&
                r.request().method() === 'PUT',
            );
            await page.getByRole('button', { name: '儲存設定' }).click();
            expect((await saved).status()).toBe(200);
            await expect(page.getByText('自動轉換設定已儲存')).toBeVisible();
            const settings = await hq.ok<{ autoTriggerValue: string }>(
              'GET',
              '/api/semester-transfer',
            );
            expect(settings.autoTriggerValue.startsWith(`${md.replace('/', '-')}T${hm}`)).toBe(
              true,
            );
            await say(
              page,
              `結果：設定已儲存（autoTriggerValue＝${settings.autoTriggerValue}）`,
              2000,
            );
            Object.assign(notes, { autoTriggerValue: settings.autoTriggerValue });
          },
        );

        await recordSegment(
          browser,
          log,
          {
            file: S3('08b'),
            title: 'S3-08　替代流程｜系統排程於設定時間自動執行',
            actor: hqActor,
            roleLabel: '系統排程（以總部畫面觀察）',
          },
          async (page, notes) => {
            const status = page.getByRole('region', { name: '學年轉換狀態' });
            const started = Date.now();
            while (
              !(await status.textContent())?.includes('已完成') &&
              Date.now() - started < 150_000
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
            await expect(page.getByRole('row').filter({ hasText: '系統自動' })).toHaveCount(1);
            const dash = await hq.ok<{
              executedThisYear: boolean;
              histories: { triggerType: string; transferredStudentCount: number }[];
            }>('GET', '/api/semester-transfer');
            expect(dash.executedThisYear).toBe(true);
            expect(dash.histories).toHaveLength(1);
            expect(dash.histories[0].triggerType).toBe('AUTOMATIC');
            await say(
              page,
              `結果：約 ${waited} 秒後狀態「已完成」，執行紀錄為「系統自動」（${dash.histories[0].transferredStudentCount} 人）`,
              2000,
            );
            Object.assign(notes, {
              waitedSeconds: waited,
              transferred: dash.histories[0].transferredStudentCount,
            });
          },
        );

        await recordSegment(
          browser,
          log,
          { file: S3('08c'), title: 'S3-08　替代流程｜分部 A 核對學生年級', actor: alt.actor },
          async (page, notes) => {
            await say(page, '步驟：學生查詢 → 本分部學生 → 查看');
            const r = await checkStudent(page, alt, '國二');
            await say(page, `結果：${alt.student} 由國一升為國二；所屬分部不變`, 2000);
            Object.assign(notes, r);
          },
        );

        await recordSegment(
          browser,
          log,
          {
            file: S3('08d'),
            title: 'S3-08　替代流程｜下一次排程不再執行，重複要求被拒',
            actor: hqActor,
          },
          async (page, notes) => {
            // 等過下一個整分（排程再檢查一次）
            const next = Math.ceil((Date.now() + 1_000) / 60_000) * 60_000 + 5_000;
            await say(
              page,
              `等待下一次排程檢查（約 ${Math.round((next - Date.now()) / 1000)} 秒）`,
              Math.max(0, next - Date.now()),
            );
            await page.goto('/semester-transfer');
            await expect(page.getByRole('row').filter({ hasText: '系統自動' })).toHaveCount(1);
            await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
            const dash = await hq.ok<{ histories: unknown[] }>('GET', '/api/semester-transfer');
            expect(dash.histories).toHaveLength(1);
            const again = await hq.post('/api/semester-transfer/trigger', {});
            expect(again.status).toBe(400);
            expect(again.body.message).toContain('本年度已執行過');
            expect(await gradeName(hq, alt.studentId)).toBe('國二');
            await say(
              page,
              `結果：下一次排程後仍只有 1 筆「系統自動」紀錄；手動執行 API 回 HTTP ${again.status}「${again.body.message}」；學生仍為國二`,
              2500,
            );
            Object.assign(notes, {
              histories: dash.histories.length,
              status: again.status,
              message: again.body.message,
            });
          },
        );
      },
    );
  });
});
