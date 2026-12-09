import { expect, test } from '@playwright/test';
import { Api, HQ_DEPT_ID, createStudent, login, randomPassword, randomSuffix, selectionId } from '../support/api';
import { apiAs, choose, credentials, field } from '../support/ui';
import { VideoEntry, loginMasked, writeManifest } from '../support/video';
import {
  Actor,
  addTemplateCourseViaUi,
  attendViaCalendar,
  billRow,
  br01,
  createAssistantViaUi,
  createBillViaUi,
  builtInBranchRole,
  expectBranchHome,
  createCourseViaUi,
  createDeptViaUi,
  parentDeptId,
  createGradeViaUi,
  createRaiseRuleViaUi,
  createSchoolViaUi,
  createStudentViaUi,
  createSubjectViaUi,
  createTeacherViaUi,
  createTemplateViaUi,
  createTuitionVersionViaUi,
  duplicateGradeRejected,
  expectListed,
  expectStudentNotSchedulable,
  filterList,
  fmt,
  generateFromTemplateViaUi,
  expectWeekGenerated,
  gradeName,
  hasStoredToken,
  recordSegment,
  remainingCell,
  remainingHours,
  row,
  saveBill,
  say,
  scheduleRow,
  plusMinutes,
  logoutAndVerify,
  studentCourseTimes,
  setUnitPriceViaUi,
  templateWeek,
  todayIso,
  unitPrice,
  feeRow,
  sameLevels,
  verifyAssistant,
} from '../support/scenario';

/**
 * 《補充測試任務書》任務 C：第 3 章兩個 E2E 情境（取代 12/8 的 e2e-01～10 共 21 個 test 的展示用途；舊 spec 保留不改）。
 * - 情境一：系統後台流程（單一角色：總部管理者）。
 * - 情境二：完整系統交互（多角色：總部、分部 A、分部 B），沿用情境一在畫面上建立的帳號與主檔（只放在記憶體變數）。
 * - 每個 test 只開這一步需要的角色（一個 browser context），各錄一支影片到 docs/quality/test-results/videos/ch3-scenarios/。
 * - 斷言沿用舊 test，不放寬；舊 test 與新步驟的對照寫在結果檔。
 * - 分部帳號使用系統內建的「分部行政人員」角色；S2-03 的 12 位查詢用學生以 API 預先建立（查詢的前置資料）；其餘都在畫面上操作，API 只用來驗證。
 * - 後端以 12/8 的參數啟動（學年轉換排程關閉，S2-16 手動執行）；需要本年度尚未執行學年轉換的全新資料庫。
 *
 * 執行：npx playwright test -c playwright.video.config.ts e2e/specs/e2e-scenarios.e2e.ts --workers=1
 */
const MANIFEST = 'docs/quality/test-results/raw/videos-ch3-scenarios.json';
const DIR = 'ch3-scenarios';
const log: VideoEntry[] = [];

test.afterAll(() => writeManifest(MANIFEST, log));

// 情境一 → 情境二 的交接資料（只在記憶體）
const s = randomSuffix();
const N = {
  deptA: `E2E-分部A-${s}`,
  deptB: `E2E-分部B-${s}`,
  version: `E2E-學費版本-${s}`,
  school: `測試學校${s}`,
  subject: `E2E科目${s}`,
  grade: `E2E年級${s}`,
  teacher: `E2E老師${s}`,
  accountA: `e2e-branch-a-${s}`,
  accountB: `e2e-branch-b-${s}`,
  lockout: `e2e-lockout-${s}`,
  student: `測試-情境學生${s}`,
  template: `E2E模板${s}`,
};
const PW = { a: randomPassword(), b: randomPassword(), lockout: randomPassword() };
const gradeOrder = 1000 + Math.floor(Math.random() * 8000);
const RAISE = 137;
const CLASSES = 2; // 2 堂 × 1.5 小時 = 3 小時：S2-06 排 1.5 小時，S2-07 由模板排 1.5 小時用完
const D: {
  role?: { id: string; name: string };
  deptAId?: string;
  deptBId?: string;
  versionId?: string;
  unit?: number;
  teacherId?: string;
  studentId?: string;
  levelId?: string;
  secondBillId?: string;
} = {};
/** 情境一全部通過才設為 true；Playwright 在失敗後會換新的 worker（記憶體歸零），因此預設 false。 */
let scenario1Passed = false;

let hq: Api;
const hqActor = (): Actor => ({ role: '總部', ...credentials('hq') });
const actorA = (): Actor => ({ role: '分部 A', account: N.accountA, password: PW.a });
const actorB = (): Actor => ({ role: '分部 B', account: N.accountB, password: PW.b });

test.describe.serial('情境一 系統後台流程（總部管理者）', () => {
  test.beforeAll(async () => {
    hq = await apiAs('hq');
  });

  test('S1-01～03 登入：空白不送出、密碼錯誤 401、正確登入', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S1-01-03.webm`, title: 'S1-01～03　總部　登入（UC-06）', roleLabel: '總部' },
      async (page, notes) => {
        const { account, password } = credentials('hq');
        // S1-01 例外 2a：未輸入帳號密碼時不送出
        await say(page, 'S1-01：帳號、密碼都空白就按「登入」');
        let sent = false;
        page.on('request', (r) => {
          if (r.url().endsWith('/api/auth/login')) sent = true;
        });
        await page.getByRole('button', { name: '登入' }).click();
        await expect(page.getByText('請輸入帳號與密碼')).toBeVisible();
        expect(sent).toBe(false);
        await expect(page).toHaveURL(/\/login/);
        await say(page, 'S1-01 結果：顯示「請輸入帳號與密碼」，沒有送出登入請求', 2000);

        // S1-02 例外 3b：密碼錯誤 → 401 → 提示並留在登入頁
        await say(page, 'S1-02：輸入總部帳號與錯誤密碼');
        await page.getByLabel('帳號').fill(account);
        await expect(page.getByLabel('密碼')).toHaveAttribute('type', 'password');
        await page.getByLabel('密碼').fill('E2E-wrong-password');
        const response = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
        await page.getByRole('button', { name: '登入' }).click();
        const wrong = await response;
        expect(wrong.status()).toBe(401);
        await expect(page.getByText('登入失敗，請確認帳號或密碼是否正確')).toBeVisible();
        await expect(page).toHaveURL(/\/login/);
        await say(page, 'S1-02 結果：API 回 401，畫面提示登入失敗，留在登入頁', 2000);

        // S1-03 主要流程：正確登入 → 首頁；密碼欄是 type=password
        await say(page, 'S1-03：輸入正確密碼登入（密碼欄為 type=password）');
        await loginMasked(page, account, password);
        await expect(page.getByRole('heading', { name: '首頁', level: 1 })).toBeVisible();
        await expect(page.getByRole('region', { name: '本月統計' })).toBeVisible();
        await expect(page.locator('aside.side-menu').getByText('系統設定')).toBeVisible();
        await say(page, 'S1-03 結果：進入總部首頁，選單有「系統設定」', 500);
        Object.assign(notes, { wrongPasswordStatus: wrong.status() });
      },
    );
  });

  test('S1-04 首頁營運統計＝/api/statistic', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S1-04.webm`, title: 'S1-04　總部　查看首頁營運統計（UC-18）', actor: hqActor() },
      async (page, notes) => {
        await page.goto('/');
        const stats = page.getByRole('region', { name: '本月統計' });
        await expect(stats).toBeVisible();
        const stat = await hq.ok<{
          summary: { monthlyRevenue: number; monthlyNewStudentCount: number; monthlyPaidBillCount: number; monthlyUnpaidBillCount: number };
          monthlyStudentCounts: { label: string; count: number }[];
          monthlyRevenues: { label: string; revenue: number }[];
        }>('GET', '/api/statistic');
        const { summary } = stat;
        const count = (n: number) => Math.round(n).toLocaleString('zh-TW');
        const wan = (n: number) => (Number(n) / 10000).toLocaleString('zh-TW', { maximumFractionDigits: 1 });
        await expect(stats.getByRole('article').filter({ hasText: '本月學生新增人數' })).toContainText(count(summary.monthlyNewStudentCount));
        await expect(stats.getByRole('article').filter({ hasText: '本月收益' })).toContainText(wan(summary.monthlyRevenue));
        await expect(stats.getByRole('article').filter({ hasText: '本月已繳費數量' })).toContainText(count(summary.monthlyPaidBillCount));
        await expect(stats.getByRole('article').filter({ hasText: '本月尚未繳費數量' })).toContainText(count(summary.monthlyUnpaidBillCount));
        expect(summary.monthlyNewStudentCount).toBeGreaterThan(0);
        await say(page, `本月統計＝/api/statistic：新增學生 ${summary.monthlyNewStudentCount}、收益 ${wan(summary.monthlyRevenue)} 萬、已繳費 ${summary.monthlyPaidBillCount}、未繳費 ${summary.monthlyUnpaidBillCount}`, 2500);

        // 近 12 個月趨勢：滑到最右（本月）資料點，提示框的月份與數值＝API 最後一筆
        expect(stat.monthlyStudentCounts).toHaveLength(12);
        expect(stat.monthlyRevenues).toHaveLength(12);
        const label = (v: number, unit = '') =>
          `${v.toLocaleString('zh-TW', { maximumFractionDigits: Math.abs(v) >= 10 ? 0 : 1, minimumFractionDigits: 0 })}${unit}`;
        const trend = page.getByRole('region', { name: '近 12 個月趨勢' });
        await expect(trend).toBeVisible();
        const lastStudent = stat.monthlyStudentCounts[11];
        const lastRevenue = stat.monthlyRevenues[11];
        for (const [chart, tooltip, text, month] of [
          ['每月學生人數', '.chart-tooltip--student', `當月學生 ${label(Number(lastStudent.count), '人')}`, lastStudent.label],
          ['每月收益', '.chart-tooltip--revenue', `當月收益 ${label(Number(lastRevenue.revenue) / 10000)} 萬`, lastRevenue.label],
        ] as const) {
          const svg = trend.getByRole('img', { name: chart });
          const box = (await svg.boundingBox())!;
          await svg.hover({ position: { x: box.width * 0.92 - 1, y: box.height / 2 } });
          await expect(trend.locator(tooltip)).toContainText(month);
          await expect(trend.locator(tooltip)).toContainText(text);
          await page.waitForTimeout(1500);
        }
        await say(page, `結果：12 個月趨勢的本月資料點（${lastStudent.label}）＝API：學生 ${lastStudent.count}、收益 ${lastRevenue.revenue}`, 500);
        Object.assign(notes, { summary, lastStudent, lastRevenue });
      },
    );
  });

  test('S1-05 新增分部 A、分部 B（上層＝總部）', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S1-05.webm`, title: 'S1-05　總部　新增分部 A、分部 B（UC-09）', actor: hqActor() },
      async (page, notes) => {
        await say(page, 'S1-05 步驟 1：分部管理 → 新增分部 A（上層分部＝總部）');
        D.deptAId = await createDeptViaUi(page, hq, N.deptA);
        await say(page, 'S1-05 步驟 2：新增分部 B（上層分部＝總部）');
        D.deptBId = await createDeptViaUi(page, hq, N.deptB);
        await filterList(page, '輸入分部名稱', `E2E-分部`);
        await expect(row(page, N.deptA)).toHaveCount(1);
        await expect(row(page, N.deptB)).toHaveCount(1);
        for (const id of [D.deptAId!, D.deptBId!]) {
          expect(parentDeptId(id)).toBe(HQ_DEPT_ID);
        }
        await say(page, '結果：分部列表出現分部 A、分部 B；資料庫 dept_closure 查得兩者的直屬上層都是總部', 500);
        Object.assign(notes, { deptAId: D.deptAId, deptBId: D.deptBId });
      },
    );
  });

  test('S1-06 新增學費版本（生效日＝今天）並設定單價', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S1-06.webm`, title: 'S1-06　總部　新增學費版本並設定單價（UC-09）', actor: hqActor() },
      async (page, notes) => {
        await say(page, 'S1-06 步驟 1：學費設定 → 新增學費版本，生效日＝今天');
        D.versionId = await createTuitionVersionViaUi(page, hq, N.version);
        const copied = await unitPrice(hq, D.versionId, '國一');
        const target = copied === 2600 ? 2700 : 2600;
        await say(page, `S1-06 步驟 2：查看工作底稿 → 國中 → PS1（一對一）國一「個別指導」週一回 ${copied} → ${target}`);
        D.unit = await setUnitPriceViaUi(page, hq, N.version, D.versionId, target);
        expect(D.unit).toBe(target);
        await say(page, `結果：版本（生效日 ${todayIso()}）與單價 ${D.unit} 已儲存（後端查得相同單價）`, 500);
        Object.assign(notes, { versionId: D.versionId, unitBefore: copied, unit: D.unit });
      },
    );
  });

  test('S1-07 新增學校、科目、年級；升級排序重複被拒', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S1-07.webm`, title: 'S1-07　總部　新增學校、科目、年級（UC-08）', actor: hqActor() },
      async (page, notes) => {
        await say(page, 'S1-07 步驟 1：新增學校');
        await createSchoolViaUi(page, N.school);
        await expectListed(page, '/schools', '輸入學校名稱', N.school);
        await say(page, 'S1-07 步驟 2：新增科目');
        await createSubjectViaUi(page, N.subject);
        await expectListed(page, '/subjects', '輸入科目名稱', N.subject);
        const subjects = await hq.ok<{ value: string }[]>('GET', '/api/subjects/selections');
        expect(subjects.map((x) => x.value)).toContain(N.subject);
        await say(page, `S1-07 步驟 3：新增年級（升級排序 ${gradeOrder}）`);
        await createGradeViaUi(page, N.grade, gradeOrder);
        await expectListed(page, '/grades', '輸入年級名稱', N.grade);
        await say(page, `S1-07 步驟 4：再新增一個升級排序也是 ${gradeOrder} 的年級`);
        const status = await duplicateGradeRejected(page, gradeOrder);
        await say(page, `結果：前三筆成功；排序重複被拒（HTTP ${status}「升級排序 ${gradeOrder} 已被其他年級使用」）`, 500);
        Object.assign(notes, { gradeOrder, duplicateStatus: status });
      },
    );
  });

  test('S1-08 新增老師', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S1-08.webm`, title: 'S1-08　總部　新增老師（UC-10）', actor: hqActor() },
      async (page, notes) => {
        await say(page, 'S1-08 步驟：老師管理 → 新增老師（到職日＝今天）');
        D.teacherId = await createTeacherViaUi(page, hq, N.teacher);
        await filterList(page, '輸入姓名', N.teacher);
        await expect(row(page, N.teacher)).toHaveCount(1);
        await say(page, '結果：老師列表出現新老師；後端查得同一位老師', 500);
        Object.assign(notes, { teacherId: D.teacherId });
      },
    );
  });

  test('S1-09 為這位老師新增加薪規則', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S1-09.webm`, title: 'S1-09　總部　新增加薪規則（UC-11）', actor: hqActor() },
      async (page, notes) => {
        await say(page, `S1-09 步驟：加薪規則 → 新增：老師＝S1-08 的老師、科目＝國文、加薪 ${RAISE}`);
        await createRaiseRuleViaUi(page, { teacher: N.teacher, subject: '國文', amount: RAISE });
        await expect(page).toHaveURL(/\/raise-rules(\?|$)/);
        const listed = page.waitForResponse((r) => r.url().includes('/api/raise-rules?') && r.url().includes('direction=DESC'));
        await page.getByRole('combobox', { name: '建立時間（舊→新）' }).click();
        await page.getByRole('option', { name: '建立時間（新→舊）' }).click();
        await listed;
        await expect(row(page, N.teacher).filter({ hasText: String(RAISE) })).toHaveCount(1);
        const rules = await hq.ok<{ content: { amount: number; teacherId?: string; subjectName?: string }[] }>(
          'GET',
          '/api/raise-rules?page=0&size=200&sortBy=createdAt&direction=DESC',
        );
        expect(rules.content.some((r) => r.teacherId === D.teacherId && Number(r.amount) === RAISE && r.subjectName === '國文')).toBe(true);
        await say(page, '結果：規則列表出現這位老師「國文 +137」；後端查得同一筆規則', 500);
      },
    );
  });

  test('S1-10 時薪試算：明細有加薪、合計＝基本費＋加薪；formal 只接受儲備或正式', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S1-10.webm`, title: 'S1-10　總部　老師時薪試算（UC-10、BR-15）', actor: hqActor() },
      async (page, notes) => {
        // 試算需要選一位學生；情境一只有總部一個角色、還沒有學生，使用 global setup 建立的他分部學生（結果檔有說明）
        const other = await hq.ok<{ name: string }>('GET', `/api/students/${process.env.XP_E2E_OTHER_STUDENT_ID}`);
        await say(page, 'S1-10 步驟：老師列表 → 這位老師的「時薪試算」→ 科目＝國文、選一位學生 → 計算時薪');
        await page.goto('/teachers');
        await filterList(page, '輸入姓名', N.teacher);
        await row(page, N.teacher).getByRole('button', { name: '時薪試算' }).click();
        await expect(page).toHaveURL(new RegExp(`/teachers/${D.teacherId}/wage`));
        await choose(page, page.getByRole('combobox', { name: '選擇科目' }), '國文');
        await choose(page, page.getByRole('combobox', { name: '選擇學生' }), other.name);
        const calculated = page.waitForResponse((r) => r.url().endsWith('/api/hourly-wages/calculate/detail'));
        await page.getByRole('button', { name: '計算時薪' }).click();
        const calc = await calculated;
        expect(calc.status()).toBe(200);
        const detail = (await calc.json()).data as { baseFee: number; appliedRaises: { amount: number }[]; total: number };
        const result = page.getByRole('region', { name: '時薪計算結果' });
        await expect(result).toBeVisible();
        await expect(result).toContainText(/\+(NT)?\$137(\.00)?/);
        const text = await result.innerText();
        const money = (x: string) => Number(x.replace(/[^\d.]/g, ''));
        const base = money(text.match(/基本費\s*((?:NT)?\$[\d,.]+)/)![1]);
        const raises = [...text.matchAll(/\+((?:NT)?\$[\d,.]+)/g)].map((m) => money(m[1]));
        const total = money(text.match(/合計\s*((?:NT)?\$[\d,.]+)/)![1]);
        expect(raises).toContain(RAISE);
        expect(total).toBe(base + raises.reduce((a, b) => a + b, 0));
        // 後端：試算 API 的回傳與畫面一致（基本費、加薪、合計）
        expect(Number(detail.baseFee)).toBe(base);
        expect(detail.appliedRaises.map((r) => Number(r.amount)).sort()).toEqual([...raises].sort());
        expect(Number(detail.total)).toBe(total);
        await say(page, `試算結果：基本費 ${base} ＋ 加薪 ${raises.join(' + ')} ＝ 合計 ${total}`, 2500);
        const invalid = await hq.post('/api/hourly-wages/calculate', { formal: '兼職' });
        expect(invalid.status).toBe(400);
        await say(page, `BR-15：API 的 formal 傳「兼職」→ HTTP ${invalid.status}（只接受「儲備」或「正式」）`, 500);
        Object.assign(notes, { base, raises, total, formalInvalidStatus: invalid.status, student: 'global setup 他分部學生' });
      },
    );
  });

  test('S1-11 新增分部 A、分部 B 與鎖定測試用的助理帳號', async ({ browser }) => {
    D.role = await builtInBranchRole(hq); // 系統內建角色（只查 id）
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S1-11.webm`, title: 'S1-11　總部　建立分部 A、分部 B 與鎖定測試的助理帳號（UC-07）', actor: hqActor() },
      async (page, notes, rec) => {
        const fields: unknown[] = [];
        for (const [label, account, password, dept, deptId] of [
          ['分部 A', N.accountA, PW.a, N.deptA, D.deptAId!],
          ['分部 B', N.accountB, PW.b, N.deptB, D.deptBId!],
          ['鎖定測試', N.lockout, PW.lockout, N.deptA, D.deptAId!],
        ] as const) {
          await say(page, `S1-11：新增「${label}」助理帳號（角色＝分部行政人員；密碼欄為遮蔽輸入）`);
          fields.push(
            await createAssistantViaUi(page, { name: `測試-${label}行政-${s}`, account, password, dept, role: D.role!.name }, rec.started),
          );
          const verified = await verifyAssistant(hq, account, password, deptId, D.role!.id);
          expect(verified.deptName).toBe(dept);
          expect(verified.roleName).toBe(D.role!.name);
        }
        for (const account of [N.accountA, N.accountB, N.lockout]) {
          await expect(row(page, account)).toHaveCount(1);
        }
        await say(page, '結果：三個帳號都出現在助理列表；後端確認分部與角色正確，且都能用設定的密碼登入', 500);
        Object.assign(notes, { passwordFields: fields, roleName: D.role!.name });
      },
    );
  });

  test('S1-12 登出 → 鎖定測試帳號連續輸錯 5 次 → 正確密碼也被拒', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S1-12.webm`, title: 'S1-12　總部 → 鎖定測試帳號　連續登入失敗 5 次後鎖定（BR-10）', actor: hqActor() },
      async (page, notes) => {
        await say(page, 'S1-12 步驟 1：使用者選單 → 登出');
        await page.getByRole('button', { name: '使用者選單' }).click();
        await page.getByRole('menuitem', { name: '登出' }).click();
        await expect(page).toHaveURL(/\/login/);
        await page.getByLabel('帳號').fill(N.lockout);
        await expect(page.getByLabel('密碼')).toHaveAttribute('type', 'password');
        const statuses: number[] = [];
        for (let attempt = 1; attempt <= 5; attempt++) {
          await say(page, `S1-12 步驟 2：鎖定測試帳號輸入錯誤密碼（第 ${attempt} 次）`, 600);
          await page.getByLabel('密碼').fill(`E2E-wrong-${attempt}`);
          const response = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
          await page.getByRole('button', { name: '登入' }).click();
          const r = await response;
          statuses.push(r.status());
          expect(r.status()).toBe(401);
        }
        await say(page, 'S1-12 步驟 3：第 6 次輸入正確密碼');
        await page.getByLabel('密碼').fill(PW.lockout);
        await expect(page.getByLabel('密碼')).toHaveAttribute('type', 'password');
        const locked = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
        await page.getByRole('button', { name: '登入' }).click();
        const response = await locked;
        expect(response.status()).toBe(401);
        const message = String((await response.json()).message ?? '');
        expect(message).toContain('次數過多');
        await expect(page).toHaveURL(/\/login/);
        await expect(page.getByText('登入失敗，請確認帳號或密碼是否正確')).toBeVisible();
        await say(page, `結果：正確密碼也被拒（HTTP 401，後端訊息「${message}」）；畫面只顯示一般的登入失敗提示`, 500);
        Object.assign(notes, { wrongStatuses: statuses, lockedStatus: response.status(), lockedMessage: message });
      },
    );
  });

  test('S1-13 總部重新登入 → 登出，Token 已清除', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S1-13.webm`, title: 'S1-13　總部　重新登入 → 登出（UC-06）', actor: hqActor() },
      async (page, notes) => {
        await expect(page.getByRole('heading', { name: '首頁', level: 1 })).toBeVisible();
        expect(await hasStoredToken(page)).toBe(true);
        await say(page, 'S1-13 步驟：已重新登入（瀏覽器存有 Token）→ 使用者選單 → 登出');
        const backend = await logoutAndVerify(page);
        expect(await hasStoredToken(page)).toBe(false);
        await page.goto('/students');
        await expect(page).toHaveURL(/\/login/);
        await say(
          page,
          `結果：回到登入頁，Token 已清除；再進入 /students 被導回登入（後端：登出 API ${backend.logoutStatus}、舊 refresh token 換發被拒 ${backend.refreshAfterLogoutStatus}）`,
          500,
        );
        Object.assign(notes, { tokenAfterLogout: false, ...backend });
      },
    );
    scenario1Passed = true;
  });
});

test.describe.serial('情境二 完整系統交互（總部、分部 A、分部 B）', () => {
  const start = new Date();
  const end = new Date(start.getTime() + 6 * 86_400_000);
  const week = templateWeek(start);
  const period = week >= 6 ? '13:30' : '18:30';
  const periodCell = week >= 6 ? '1330-1500' : '1830-2000';
  let branchA: Api;

  test.beforeAll(async () => {
    test.skip(!scenario1Passed, '情境一沒有全部通過：依任務書第 5 節，情境二跳過');
    hq = await apiAs('hq');
    branchA = new Api(await login(N.accountA, PW.a));
  });

  test('S2-01 分部 A 用情境一建立的帳號登入', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-01-分部A.webm`, title: 'S2-01　分部 A　用情境一建立的帳號登入（UC-06、UC-18）', actor: actorA() },
      async (page, notes) => {
        await say(page, 'S2-01：用 S1-11 建立的分部 A 帳號登入 → 分部版首頁');
        const home = await expectBranchHome(page, branchA, D.deptAId!);
        await say(page, '結果：登入成功，進入分部版首頁（分部待辦統計＝API）；選單只有分部業務頁面，沒有總部功能', 500);
        Object.assign(notes, { ...home.todo, roleName: home.roleName, routeAccessRule: home.ruleId });
      },
    );
  });

  test('S2-02 分部 A 新增學生', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-02-分部A.webm`, title: 'S2-02　分部 A　新增學生（UC-12）', actor: actorA() },
      async (page, notes) => {
        await say(page, 'S2-02 步驟：學生管理 → 新增學生（姓名、生日、年級＝國一、學校、電話、聯絡人）');
        D.studentId = await createStudentViaUi(page, branchA, { name: N.student, grade: '國一', school: N.school });
        const detail = await branchA.ok<{ deptId: string; tuitionFeeVersionId: string }>('GET', `/api/students/${D.studentId}`);
        expect(detail.deptId).toBe(D.deptAId);
        expect(detail.tuitionFeeVersionId).toBe(D.versionId);
        await page.goto(`/students/${D.studentId}`);
        await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(N.student);
        await expect(field(page, '學費版本')).toContainText(N.version);
        await say(page, '結果：學生屬於分部 A；學費版本＝S1-06 建立的版本', 500);
        Object.assign(notes, { studentId: D.studentId });
      },
    );
  });

  test('S2-03 依姓名搜尋不在第 1 頁的學生（UC-12、DEF-06）', async ({ browser }) => {
    // 前置資料（API）：11 位填充學生，再建立要搜尋的學生；學生列表預設依建立時間舊→新、每頁 10 筆，最新的學生不在第 1 頁
    for (let i = 0; i < 11; i++) {
      await createStudent(hq, `E2E填充${randomSuffix()}`);
    }
    const name = `E2E搜尋${randomSuffix()}`;
    await createStudent(hq, name);
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-03-總部.webm`, title: 'S2-03　總部　依姓名搜尋不在第 1 頁的學生（UC-12）', actor: hqActor() },
      async (page, notes) => {
        await say(page, 'S2-03 步驟 1：學生管理 → 學生列表第 1 頁（依建立時間舊→新，每頁 10 筆）');
        const listed = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/students' && r.request().method() === 'GET');
        await page.goto('/students');
        const first = (await (await listed).json()).data as { totalElements: number };
        expect(first.totalElements).toBeGreaterThan(10);
        await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(0);
        await say(page, `第 1 頁沒有「${name}」（共 ${first.totalElements} 位學生）`, 2000);
        await say(page, `S2-03 步驟 2：展開查詢條件 → 姓名＝${name} → 搜尋`);
        await page.getByRole('button', { name: '展開', exact: true }).click();
        await page.getByPlaceholder('輸入姓名').fill(name);
        const searched = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/students' && r.url().includes('name='));
        await page.getByRole('button', { name: '搜尋' }).click();
        const response = await searched;
        expect(response.status()).toBe(200);
        await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(1);
        await expect(page.getByText(/共 1 筆/)).toBeVisible();
        await say(page, '結果：姓名條件送到後端查詢，找到 1 筆（不在第 1 頁的學生也找得到）', 500);
        Object.assign(notes, { totalBefore: first.totalElements, found: 1 });
      },
    );
  });

  test('S2-04 開立繳費單 → 系統試算 → 存成未繳費', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-04-分部A.webm`, title: 'S2-04　分部 A　開立繳費單（UC-01）', actor: actorA() },
      async (page, notes) => {
        await say(page, `S2-04 步驟：繳費單 → 新增：國文、一對一、週一回、個別指導 × 1、${CLASSES} 堂`);
        const detail = await branchA.ok<{ tuitionFeeVersionId: string }>('GET', `/api/students/${D.studentId}`);
        const { fee: unit, levelId } = await feeRow(branchA, detail.tuitionFeeVersionId, '國一');
        D.levelId = levelId;
        const { request } = await createBillViaUi(page, D.studentId!, CLASSES, levelId);
        expect(sameLevels(request.teacherLevel, { [levelId]: 1 }), '試算請求的師資別＝個別指導 × 1').toBe(true);
        expect(unit).toBe(D.unit);
        const expected = br01(unit, CLASSES);
        await expect(page.getByPlaceholder('待計算').first()).toHaveValue(new RegExp(`^${fmt(expected.tuition)}$`));
        await expect(page.getByPlaceholder('待計算').nth(1)).toHaveValue(new RegExp(`^${fmt(expected.supplement)}$`));
        await say(page, `試算：月數 ${expected.months}、折扣 ${expected.rate} → 學費 ${expected.tuition}（S1-06 單價 ${unit}）、補充費 ${expected.supplement}`, 3000);
        const billId = await saveBill(page, D.studentId!);
        await expect(page.getByRole('row').filter({ hasText: '未繳費' })).toHaveCount(1);
        expect(await remainingHours(branchA, D.studentId!)).toBe(0);
        await expect(await remainingCell(page, N.student)).toHaveText('0');
        await say(page, '結果：存成「未繳費」；已購時數不變（剩餘課堂 0）', 500);
        Object.assign(notes, { billId, ...expected, unit });
      },
    );
  });

  test('S2-05 改為已繳費 → 剩餘課堂增加', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-05-分部A.webm`, title: 'S2-05　分部 A　確認收款（UC-02）', actor: actorA() },
      async (page, notes) => {
        await say(page, 'S2-05 步驟：修改繳費單，狀態改為「已繳費」→ 儲存');
        await page.goto(`/students/${D.studentId}/bills`);
        await page.getByRole('row').filter({ hasText: '未繳費' }).getByRole('button', { name: '修改' }).click();
        await choose(page, page.getByRole('combobox', { name: '未繳費' }), '已繳費');
        await page.getByRole('button', { name: '儲存' }).last().click();
        await expect(page.getByRole('row').filter({ hasText: '已繳費' })).toHaveCount(1);
        const hours = CLASSES * 1.5;
        expect(await remainingHours(branchA, D.studentId!)).toBe(hours);
        await expect(await remainingCell(page, N.student)).toHaveText(String(hours));
        await say(page, `結果：學生列表剩餘課堂 0 → ${hours}（${CLASSES} 堂 × 1.5 小時；後端相同）`, 500);
        Object.assign(notes, { remaining: hours });
      },
    );
  });

  test('S2-06 新增課程：額度內成功，超過額度被拒', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-06-分部A.webm`, title: 'S2-06　分部 A　新增課程（UC-03）', actor: actorA() },
      async (page, notes) => {
        const today = todayIso();
        await say(page, 'S2-06 步驟 1：新增 1.5 小時課程（08:00～09:30），可排 3 小時');
        await createCourseViaUi(page, { student: N.student, teacher: N.teacher, date: today, start: '08:00', end: '09:30' });
        await expect(page).toHaveURL(/\/courses(\?|$)/);
        await say(page, 'S2-06 步驟 2：再新增 2 小時課程（10:00～12:00），只剩 1.5 小時可排');
        const rejected = page.waitForResponse((r) => r.url().endsWith('/api/course') && r.request().method() === 'POST');
        await createCourseViaUi(page, { student: N.student, teacher: N.teacher, date: today, start: '10:00', end: '12:00' });
        const response = await rejected;
        expect(response.status()).toBe(400);
        const message = String((await response.json()).message ?? '');
        expect(message).toContain('已付款課程額度不足');
        await expect(page.getByText(/額度不足/)).toBeVisible();
        await expect(page).toHaveURL(/\/courses\/new/);
        await say(page, '結果：第一筆成功；第二筆顯示「已付款課程額度不足」（HTTP 400），不建立', 500);
        Object.assign(notes, { rejectedStatus: response.status(), rejectedMessage: message });
      },
    );
  });

  test('S2-07 建立課表模板 → 由模板產生課程，用完剩餘額度', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-07-分部A.webm`, title: 'S2-07　分部 A　課表模板產生課程（UC-14、UC-03）', actor: actorA() },
      async (page, notes) => {
        await say(page, 'S2-07 步驟 1：新增課表模板（今天起 7 天）');
        await createTemplateViaUi(page, N.template, start, end);
        await say(page, `S2-07 步驟 2：查看課表 → 今天的星期 ${period} 時段排一堂國文（1.5 小時）`);
        await addTemplateCourseViaUi(page, { template: N.template, week, periodStart: period, teacher: N.teacher, student: N.student });
        await say(page, 'S2-07 步驟 3：建立課程 → 勾選第 1 週（預計建立 1 堂）→ 建立');
        await generateFromTemplateViaUi(page, N.template, 1);
        // 產品成功時沒有提示訊息；重新開啟確認第 1 週「已建立 1 堂」且不可再選（後端 generation-preview＝COMPLETED）
        Object.assign(notes, await expectWeekGenerated(page, N.template, 1));
        await say(page, '產生結果：第 1 週顯示「已建立 1 堂」且不能再選', 1500);
        await page.keyboard.press('Escape');
        await say(page, 'S2-07 步驟 4：額度已用完 → 新增課程的學生選單');
        await expectStudentNotSchedulable(page, N.student);
        await say(page, '結果：產生成功；額度用完後，新增課程的學生選單不再列出這位學生', 500);
      },
    );
  });

  test('S2-08 學生課表看得到 S2-06、S2-07 的課', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-08-分部A.webm`, title: 'S2-08　分部 A　查看學生課表（UC-13）', actor: actorA() },
      async (page, notes) => {
        await page.goto(`/students/${D.studentId}/schedules`);
        await page.getByRole('button', { name: '列表', exact: true }).click();
        const today = todayIso();
        for (const t of ['08:00', period]) {
          const course = scheduleRow(page, today, N.teacher, t);
          await expect(course).toHaveCount(1);
          await expect(course).toContainText('國文');
        }
        await expect(scheduleRow(page, today, N.teacher, period)).toContainText(
          period === '18:30' ? '20:00' : '15:00',
        );
        const backend = await studentCourseTimes(branchA, D.studentId!, N.student, today);
        expect(backend).toEqual(['08:00', period].map((p) => `${p}-${plusMinutes(p, 90)}`).sort());
        await say(page, `結果：課表列表有今天 08:00（S2-06）與 ${period}（S2-07 由模板產生）兩堂國文；後端課表 API 相同`, 500);
        Object.assign(notes, { backendCourses: backend });
      },
    );
  });

  test('S2-09 在行事曆點選課程並點名 → 剩餘時數扣除', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-09-分部A.webm`, title: 'S2-09　分部 A　點名（UC-04）', actor: actorA() },
      async (page, notes) => {
        await say(page, 'S2-09 步驟：課程查詢行事曆 → 點選 08:00～09:30 的課 → 點名：出席、1.5 小時 → 儲存');
        await attendViaCalendar(page, N.student, '0800-0930', '1.5');
        expect(await remainingHours(branchA, D.studentId!)).toBe(1.5);
        await expect(await remainingCell(page, N.student)).toHaveText('1.5');
        await say(page, '結果：剩餘時數 3 → 1.5（依上課時數扣除）', 500);
        Object.assign(notes, { remaining: 1.5 });
      },
    );
  });

  test('S2-10 再開一張未繳費單 →「通知家長」停用並提示總部尚未通知', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-10-分部A.webm`, title: 'S2-10　分部 A　新繳費單：總部尚未通知前不能通知家長（UC-15、BR-08）', actor: actorA() },
      async (page, notes) => {
        await say(page, 'S2-10 步驟 1：為學生再開一張 4 堂的繳費單（未繳費）');
        await createBillViaUi(page, D.studentId!, 4, D.levelId!);
        D.secondBillId = await saveBill(page, D.studentId!);
        await expect(page.getByRole('row').filter({ hasText: '未繳費' })).toHaveCount(1);
        await say(page, 'S2-10 步驟 2：繳費儀表板 → 這張未繳費的單');
        await page.goto('/payment-dashboard');
        await page.getByRole('button', { name: '展開', exact: true }).click();
        await page.getByPlaceholder('輸入學生姓名').fill(N.student);
        await choose(page, field(page, '繳費狀態'), '未繳費');
        await page.getByRole('button', { name: '搜尋' }).click();
        const parent = billRow(page, N.student, '未繳費').getByRole('button', { name: '通知家長' });
        await expect(parent).toBeDisabled();
        await expect(parent).toHaveAttribute('title', '總部尚未通知分部');
        await parent.hover({ force: true });
        const bill = await branchA.ok<{ branchNotified: boolean }>('GET', `/api/bills/${D.secondBillId}`);
        expect(bill.branchNotified).toBe(false);
        await say(page, '結果：「通知家長」停用，提示「總部尚未通知分部」（後端 branchNotified＝false）', 2000);
        Object.assign(notes, { secondBillId: D.secondBillId });
      },
    );
  });

  test('S2-11 總部：首頁統計 → 繳費儀表板找到分部 A 的單 → 通知分部', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-11-總部.webm`, title: 'S2-11　總部　查詢未繳費 → 通知分部（UC-15、UC-16）', actor: hqActor() },
      async (page, notes) => {
        // E2E-09 的「數字大於 0」需要已有繳費單：在此（已有已繳費與未繳費單）再核對一次首頁統計
        const stats = page.getByRole('region', { name: '本月統計' });
        await expect(stats).toBeVisible();
        const { summary } = await hq.ok<{
          summary: { monthlyRevenue: number; monthlyNewStudentCount: number; monthlyPaidBillCount: number; monthlyUnpaidBillCount: number };
        }>('GET', '/api/statistic');
        const count = (n: number) => Math.round(n).toLocaleString('zh-TW');
        const wan = (n: number) => (Number(n) / 10000).toLocaleString('zh-TW', { maximumFractionDigits: 1 });
        await expect(stats.getByRole('article').filter({ hasText: '本月學生新增人數' })).toContainText(count(summary.monthlyNewStudentCount));
        await expect(stats.getByRole('article').filter({ hasText: '本月收益' })).toContainText(wan(summary.monthlyRevenue));
        await expect(stats.getByRole('article').filter({ hasText: '本月已繳費數量' })).toContainText(count(summary.monthlyPaidBillCount));
        await expect(stats.getByRole('article').filter({ hasText: '本月尚未繳費數量' })).toContainText(count(summary.monthlyUnpaidBillCount));
        expect(summary.monthlyNewStudentCount).toBeGreaterThan(0);
        expect(summary.monthlyPaidBillCount + summary.monthlyUnpaidBillCount).toBeGreaterThan(0);
        await say(page, `首頁本月統計＝/api/statistic（已繳費 ${summary.monthlyPaidBillCount}、未繳費 ${summary.monthlyUnpaidBillCount}）`, 2000);

        await say(page, 'S2-11 步驟：繳費儀表板 → 學生＝這位學生、繳費狀態＝未繳費 → 通知分部 → 確認通知');
        await page.goto('/payment-dashboard');
        await page.getByRole('button', { name: '展開', exact: true }).click();
        await page.getByPlaceholder('輸入學生姓名').fill(N.student);
        await choose(page, field(page, '繳費狀態'), '未繳費');
        await page.getByRole('button', { name: '搜尋' }).click();
        const target = billRow(page, N.student, '未繳費');
        await expect(target).toHaveCount(1);
        await target.getByRole('button', { name: '通知分部' }).click();
        await expect(page.getByRole('dialog', { name: '通知分部' })).toBeVisible();
        const delivered = page.waitForResponse((r) => r.url().endsWith('/api/bills/message/department'));
        await page.getByRole('button', { name: '確認通知' }).click();
        expect((await delivered).status()).toBe(200);
        await expect(target.getByRole('button', { name: '通知分部' })).toBeDisabled();
        expect((await hq.ok<{ branchNotified: boolean }>('GET', `/api/bills/${D.secondBillId}`)).branchNotified).toBe(true);
        await say(page, '結果：總部看得到分部 A 的單；通知後「通知分部」停用（後端 branchNotified＝true）', 500);
        Object.assign(notes, { summary });
      },
    );
  });

  test('S2-12 分部 A：收件匣 → 通知家長 → 複製 → 已通知', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/E2E-S2-12-分部A.webm`,
        title: 'S2-12　分部 A　查看分部繳費通知 → 通知家長（UC-17、UC-15）',
        actor: actorA(),
        permissions: ['clipboard-read', 'clipboard-write'],
      },
      async (page, notes) => {
        await page.goto('/department-notifications');
        await expect(page.getByText(new RegExp(`學生 ${N.student}`))).toBeVisible();
        await say(page, 'S2-12 步驟 1：分部繳費通知收件匣出現這筆通知', 2000);
        await say(page, 'S2-12 步驟 2：繳費儀表板 →「通知家長」→ 複製訊息');
        await page.goto('/payment-dashboard');
        await page.getByRole('button', { name: '展開', exact: true }).click();
        await page.getByPlaceholder('輸入學生姓名').fill(N.student);
        await choose(page, field(page, '繳費狀態'), '未繳費');
        await page.getByRole('button', { name: '搜尋' }).click();
        const target = billRow(page, N.student, '未繳費');
        await expect(target.getByRole('button', { name: '通知家長' })).toBeEnabled();
        await target.getByRole('button', { name: '通知家長' }).click();
        const dialog = page.getByRole('dialog', { name: '家長通知' });
        await expect(dialog.getByRole('textbox')).toHaveValue(/4/);
        const marked = page.waitForResponse((r) => r.url().endsWith('/api/bills/message/parents'));
        await dialog.getByRole('button', { name: '複製' }).click();
        expect((await marked).status()).toBe(200);
        const bill = await branchA.ok<{ branchNotified: boolean; parentNotified: boolean }>('GET', `/api/bills/${D.secondBillId}`);
        expect(bill.branchNotified).toBe(true);
        expect(bill.parentNotified).toBe(true);
        await say(page, '結果：訊息已複製；家長通知狀態為已通知（後端 parentNotified＝true）', 500);
        Object.assign(notes, { parentNotified: bill.parentNotified });
      },
    );
  });

  test('S2-13 分部 A 直接輸入總部功能網址', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-13-分部A.webm`, title: 'S2-13　分部 A　直接輸入總部功能網址（BR-12）', actor: actorA() },
      async (page, notes) => {
        const results: Record<string, number> = {};
        for (const { url, api } of [
          { url: '/semester-transfer', api: '/api/semester-transfer' },
          { url: '/assistants', api: '/api/users' },
          { url: '/departments', api: '/api/depts' },
        ]) {
          await say(page, `S2-13 步驟：直接輸入 ${url}`);
          const requested: string[] = [];
          const watch = (r: { url(): string }) => {
            if (new URL(r.url()).pathname.startsWith(api)) requested.push(r.url());
          };
          page.on('request', watch);
          await page.goto(url);
          await expect(page).toHaveURL(/\/$/);
          await expect(page.getByRole('heading', { name: '首頁', level: 1 })).toBeVisible();
          await expect(page.getByRole('button', { name: '立即執行轉換' })).toHaveCount(0);
          page.off('request', watch);
          expect(requested, `${url} 不送出資料請求`).toEqual([]);
          // 後端：分部直接呼叫該頁的資料 API 也被拒（只讀）
          const status = (await branchA.get(api)).status;
          expect(status).toBe(403);
          results[url] = status;
          await say(page, `${url}：被前端守衛導回首頁，不送出資料請求；直接呼叫 ${api} 回 HTTP ${status}`, 2000);
        }
        Object.assign(notes, { results });
      },
    );
  });

  test('S2-14 分部 B 看不到也打不開分部 A 的學生', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-14-分部B.webm`, title: 'S2-14　分部 B　資料隔離：看不到分部 A 的學生（BR-12）', actor: actorB() },
      async (page, notes) => {
        const branchB = new Api(await login(N.accountB, PW.b));
        await say(page, 'S2-14 步驟 1：學生列表（分部 B）');
        await page.goto('/students');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(row(page, N.student)).toHaveCount(0);
        const list = await branchB.ok<{ content: { id: string }[]; totalElements?: number }>('GET', '/api/students?page=0&size=500');
        expect(list.content.some((x) => x.id === D.studentId)).toBe(false);
        await say(page, '列表沒有分部 A 的學生（後端分部 B 的學生清單也沒有）', 2000);
        await say(page, 'S2-14 步驟 2：直接輸入分部 A 學生的 /students/:id');
        const viewed = page.waitForResponse((r) => r.url().endsWith(`/api/students/${D.studentId}`));
        await page.goto(`/students/${D.studentId}`);
        expect((await viewed).status()).toBe(403);
        await expect(page.getByPlaceholder('輸入姓名')).toHaveValue('');
        const direct = await branchB.get(`/api/students/${D.studentId}`);
        expect(direct.status).toBe(403);
        expect(direct.body.code).toBe(403001);
        await say(page, `結果：HTTP 403（code ${direct.body.code}），畫面不顯示這位學生的資料`, 500);
        Object.assign(notes, { status: direct.status, code: direct.body.code });
      },
    );
  });

  test('S2-15 總部讀取同一位學生：200（對照組）', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-15-總部.webm`, title: 'S2-15　總部　讀取同一位學生（對照組）', actor: hqActor() },
      async (page, notes) => {
        const viewed = page.waitForResponse((r) => r.url().endsWith(`/api/students/${D.studentId}`));
        await page.goto(`/students/${D.studentId}`);
        expect((await viewed).status()).toBe(200);
        await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(N.student);
        const response = await hq.get(`/api/students/${D.studentId}`);
        expect(response.status).toBe(200);
        await say(page, '結果：總部讀取同一位學生 HTTP 200，畫面顯示學生資料', 500);
        Object.assign(notes, { status: response.status });
      },
    );
  });

  test('S2-16 總部手動執行學年轉換', async ({ browser }) => {
    const dashboard = await hq.ok<{ executedThisYear: boolean }>('GET', '/api/semester-transfer');
    expect(dashboard.executedThisYear, '需要本年度尚未執行學年轉換的資料庫').toBe(false);
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-16-總部.webm`, title: 'S2-16　總部　手動執行學年轉換（UC-05）', actor: hqActor() },
      async (page, notes) => {
        await page.goto('/semester-transfer');
        await expect(page.getByRole('region', { name: '學年轉換狀態' })).toContainText('尚未執行');
        await say(page, 'S2-16 步驟：本年度尚未執行 →「立即執行轉換」→「確認執行」');
        await page.getByRole('button', { name: '立即執行轉換' }).click();
        const triggered = page.waitForResponse((r) => r.url().endsWith('/api/semester-transfer/trigger'));
        await page.getByRole('button', { name: '確認執行' }).click();
        expect((await triggered).status()).toBe(200);
        await expect(page.getByText(/轉換完成，共更新 \d+ 位學生的年級/)).toBeVisible();
        await expect(page.getByRole('region', { name: '學年轉換狀態' })).not.toContainText('尚未執行');
        await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
        await expect(page.getByText('本年度已完成轉換，為避免重複升級，系統已停用手動執行。')).toBeVisible();
        const after = await hq.ok<{ executedThisYear: boolean }>('GET', '/api/semester-transfer');
        expect(after.executedThisYear).toBe(true);
        await say(page, '結果：轉換完成；本年度狀態改為已完成，手動執行按鈕停用', 500);
      },
    );
  });

  test('S2-17 分部 A：學生年級升到下一級', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-17-分部A.webm`, title: 'S2-17　分部 A　確認學生升級（UC-05）', actor: actorA() },
      async (page, notes) => {
        await page.goto(`/students/${D.studentId}`);
        await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(N.student);
        await expect(field(page, '年級')).toContainText('國二');
        const grade7 = await selectionId(branchA, '/api/grades/selections', '國一');
        const grade8 = await selectionId(branchA, '/api/grades/selections', '國二');
        const student = await branchA.ok<{ gradeId: string }>('GET', `/api/students/${D.studentId}`);
        expect(student.gradeId).not.toBe(grade7);
        expect(student.gradeId).toBe(grade8);
        await say(page, '結果：學生由「國一」升為「國二」（後端 gradeId＝國二）', 500);
        Object.assign(notes, { grade: await gradeName(branchA, D.studentId!) });
      },
    );
  });

  test('S2-18 總部再呼叫一次學年轉換 API → 400', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      { file: `${DIR}/E2E-S2-18-總部.webm`, title: 'S2-18　總部　再執行一次學年轉換（UC-05 例外 5b）', actor: hqActor() },
      async (page, notes) => {
        await page.goto('/semester-transfer');
        await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
        const again = await hq.post('/api/semester-transfer/trigger', {});
        expect(again.status).toBe(400);
        expect(again.body.message).toContain('本年度已執行過');
        await say(page, `結果：畫面按鈕已停用；直接呼叫執行 API 回 HTTP ${again.status}「${again.body.message}」`, 500);
        Object.assign(notes, { status: again.status, message: again.body.message });
      },
    );
  });
});

