import { Page, expect, test } from '@playwright/test';
import {
  Api,
  HQ_DEPT_ID,
  createStudent,
  login,
  randomPassword,
  randomSuffix,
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
  createGradeViaUi,
  createRaiseRuleViaUi,
  createSchoolViaUi,
  createStudentViaUi,
  createSubjectViaUi,
  createTeacherViaUi,
  createTemplateViaUi,
  createTuitionVersionViaUi,
  duplicateGradeRejected,
  expectBranchHome,
  expectListed,
  expectWeekGenerated,
  feeRow,
  filterList,
  fmt,
  forgetFlowLogin,
  generateFromTemplateViaUi,
  hasStoredToken,
  logoutAndVerify,
  parentDeptId,
  plusMinutes,
  recordFlow,
  recordSegment,
  remainingCell,
  remainingHours,
  row,
  sameLevels,
  saveBill,
  say,
  scheduleRow,
  setUnitPriceViaUi,
  studentCourseTimes,
  templateWeek,
  todayIso,
  unitPrice,
  verifyAssistant,
} from '../support/scenario';

/**
 * E 文件第 3 章端對端情境 E2E-S1、E2E-S2：一個情境一支影片，依 E 的步驟表逐列執行（每列一段）。
 * - 多角色：每個角色一個瀏覽器視窗，同時錄影；結束後以 `node scripts/video/video-tool.mjs stage <stage.json>`
 *   合成 2×2 格狀影片（e2e/support/scenario.ts 的多視窗 recordFlow）。
 * - S1 視窗：總部、分部 A（新助理帳號交接）、鎖定測試帳號（global setup 建立的獨立帳號）。
 * - S2 視窗：分部 A、總部、分部 B；沿用 S1 在畫面上建立的分部、學費版本、老師與助理帳號（只在記憶體）。
 * - 步驟表上的動作都在畫面上操作；API 只用來驗證與前置資料（S2 啟用 AUTO_ADD_BILL、S2-13 的查詢用學生）。
 * - 後端：ch2 模式（自動開單每分鐘、學年轉換時間預設 12-31 23:59），全新資料庫。
 *
 * 執行：npx playwright test -c playwright.video.config.ts e2e/specs/e2e-scenarios.e2e.ts --workers=1
 */
const MANIFEST = 'docs/quality/test-results/raw/videos-ch3-scenarios.json';
const DIR = 'ch3-scenarios';
const log: VideoEntry[] = [];

test.afterAll(() => writeManifest(MANIFEST, log));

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
  student: `測試-情境學生${s}`,
  template: `E2E模板${s}`,
};
const PW = { a: randomPassword(), b: randomPassword() };
const gradeOrder = 1000 + Math.floor(Math.random() * 8000);
const RAISE = 137;
const CLASSES = 4; // 4 堂 × 1.5 小時 = 6 小時
const D: {
  role?: { id: string; name: string };
  deptAId?: string;
  deptBId?: string;
  versionId?: string;
  unit?: number;
  teacherId?: string;
} = {};
let scenario1Passed = false;

const hqActor = (): Actor => ({ role: '總部', ...credentials('hq') });
const actorA = (): Actor => ({ role: '分部 A', account: N.accountA, password: PW.a });
const actorB = (): Actor => ({ role: '分部 B', account: N.accountB, password: PW.b });

/** 繳費儀表板：學生姓名（＋可選的繳費狀態）查詢。 */
async function searchBills(page: Page, student: string, status?: string) {
  await page.goto('/payment-dashboard');
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await page.getByPlaceholder('輸入學生姓名').fill(student);
  if (status) await choose(page, field(page, '繳費狀態'), status);
  await page.getByRole('button', { name: '搜尋' }).click();
}

test.describe.serial('E 第 3 章 端對端情境（一個情境一支多視窗影片）', () => {
  let hq: Api;

  test.beforeAll(async () => {
    hq = await apiAs('hq');
  });

  test('E2E-S1 系統後台管理流程', async ({ browser }) => {
    test.setTimeout(900_000);
    const S1 = (n: string) => `E2E-S1-${n}`;
    await recordFlow(
      browser,
      log,
      {
        file: `${DIR}/E2E-S1-系統後台管理流程.webm`,
        title: 'E2E-S1　系統後台管理流程',
        windows: [
          { key: '總部', label: '總部管理者' },
          { key: '分部 A', label: '分部 A 行政人員（新帳號）' },
          { key: '鎖定測試帳號', label: '鎖定測試帳號' },
        ],
      },
      async () => {
        // 01 登入（總部）
        await recordSegment(
          browser,
          log,
          { file: S1('01'), title: 'S1-01　登入｜總部輸入正確帳密登入', actor: hqActor() },
          async (page) => {
            await expect(page.getByRole('heading', { name: '首頁', level: 1 })).toBeVisible();
            await expect(page.locator('aside.side-menu').getByText('系統設定')).toBeVisible();
            await say(page, '結果：以總部帳號進入總部首頁（選單有「系統設定」）', 1500);
          },
        );

        // 02 首頁（總部）
        await recordSegment(
          browser,
          log,
          { file: S1('02'), title: 'S1-02　首頁｜本月統計與近 12 個月趨勢', actor: hqActor() },
          async (page, notes) => {
            await page.goto('/');
            const stats = page.getByRole('region', { name: '本月統計' });
            await expect(stats).toBeVisible();
            const stat = await hq.ok<{
              summary: {
                monthlyRevenue: number;
                monthlyNewStudentCount: number;
                monthlyPaidBillCount: number;
                monthlyUnpaidBillCount: number;
              };
              monthlyStudentCounts: { label: string; count: number }[];
              monthlyRevenues: { label: string; revenue: number }[];
            }>('GET', '/api/statistic');
            const { summary } = stat;
            const count = (n: number) => Math.round(n).toLocaleString('zh-TW');
            const wan = (n: number) =>
              (Number(n) / 10000).toLocaleString('zh-TW', { maximumFractionDigits: 1 });
            const card = (t: string) => stats.getByRole('article').filter({ hasText: t });
            await expect(card('本月學生新增人數')).toContainText(
              count(summary.monthlyNewStudentCount),
            );
            await expect(card('本月收益')).toContainText(wan(summary.monthlyRevenue));
            await expect(card('本月已繳費數量')).toContainText(count(summary.monthlyPaidBillCount));
            await expect(card('本月尚未繳費數量')).toContainText(
              count(summary.monthlyUnpaidBillCount),
            );
            await say(
              page,
              `本月統計＝/api/statistic：新增學生 ${summary.monthlyNewStudentCount}、收益 ${wan(summary.monthlyRevenue)} 萬、已繳費 ${summary.monthlyPaidBillCount}、未繳費 ${summary.monthlyUnpaidBillCount}`,
              2500,
            );
            expect(stat.monthlyStudentCounts).toHaveLength(12);
            expect(stat.monthlyRevenues).toHaveLength(12);
            const label = (v: number, unit = '') =>
              `${v.toLocaleString('zh-TW', { maximumFractionDigits: Math.abs(v) >= 10 ? 0 : 1, minimumFractionDigits: 0 })}${unit}`;
            const trend = page.getByRole('region', { name: '近 12 個月趨勢' });
            await expect(trend).toBeVisible();
            const lastStudent = stat.monthlyStudentCounts[11];
            const lastRevenue = stat.monthlyRevenues[11];
            for (const [chart, tooltip, text, month] of [
              [
                '每月學生人數',
                '.chart-tooltip--student',
                `當月學生 ${label(Number(lastStudent.count), '人')}`,
                lastStudent.label,
              ],
              [
                '每月收益',
                '.chart-tooltip--revenue',
                `當月收益 ${label(Number(lastRevenue.revenue) / 10000)} 萬`,
                lastRevenue.label,
              ],
            ] as const) {
              const svg = trend.getByRole('img', { name: chart });
              const box = (await svg.boundingBox())!;
              await svg.hover({ position: { x: box.width * 0.92 - 1, y: box.height / 2 } });
              await expect(trend.locator(tooltip)).toContainText(month);
              await expect(trend.locator(tooltip)).toContainText(text);
              await page.waitForTimeout(1500);
            }
            await say(
              page,
              `結果：卡片＝統計 API；12 個月趨勢的本月資料點（${lastStudent.label}）＝API：學生 ${lastStudent.count}、收益 ${lastRevenue.revenue}`,
              1500,
            );
            Object.assign(notes, { summary, lastStudent, lastRevenue });
          },
        );

        // 03 分部（總部）
        await recordSegment(
          browser,
          log,
          { file: S1('03'), title: 'S1-03　分部｜新增分部 A 與分部 B', actor: hqActor() },
          async (page, notes) => {
            await say(page, '步驟 1：分部管理 → 新增分部 A（上層分部＝總部）');
            D.deptAId = await createDeptViaUi(page, hq, N.deptA);
            await say(page, '步驟 2：新增分部 B（上層分部＝總部）');
            D.deptBId = await createDeptViaUi(page, hq, N.deptB);
            await filterList(page, '輸入分部名稱', 'E2E-分部');
            await expect(row(page, N.deptA)).toHaveCount(1);
            await expect(row(page, N.deptB)).toHaveCount(1);
            for (const id of [D.deptAId!, D.deptBId!]) expect(parentDeptId(id)).toBe(HQ_DEPT_ID);
            await say(page, '結果：兩分部可查得；資料庫查得兩者的直屬上層都是總部', 1500);
            Object.assign(notes, { deptAId: D.deptAId, deptBId: D.deptBId });
          },
        );

        // 04 學費（總部）
        await recordSegment(
          browser,
          log,
          {
            file: S1('04'),
            title: 'S1-04　學費｜新增生效版本並更新國一個別指導單價',
            actor: hqActor(),
          },
          async (page, notes) => {
            await say(page, '步驟 1：學費設定 → 新增學費版本，生效日＝今天');
            D.versionId = await createTuitionVersionViaUi(page, hq, N.version);
            const copied = await unitPrice(hq, D.versionId, '國一');
            const target = copied === 2600 ? 2700 : 2600;
            await say(
              page,
              `步驟 2：工作底稿 → 國中 → PS1（一對一）國一「個別指導」週一回 ${copied} → ${target}`,
            );
            D.unit = await setUnitPriceViaUi(page, hq, N.version, D.versionId, target);
            expect(D.unit).toBe(target);
            await say(
              page,
              `結果：版本（生效日 ${todayIso()}）與單價 ${D.unit} 已儲存（後端相同）`,
              1500,
            );
            Object.assign(notes, { versionId: D.versionId, unitBefore: copied, unit: D.unit });
          },
        );

        // 05 主檔（總部）
        await recordSegment(
          browser,
          log,
          {
            file: S1('05'),
            title: 'S1-05　主檔｜新增學校、科目、年級；重複升級排序',
            actor: hqActor(),
          },
          async (page, notes) => {
            await say(page, '步驟 1：新增學校');
            await createSchoolViaUi(page, N.school);
            await expectListed(page, '/schools', '輸入學校名稱', N.school);
            await say(page, '步驟 2：新增科目');
            await createSubjectViaUi(page, N.subject);
            await expectListed(page, '/subjects', '輸入科目名稱', N.subject);
            await say(page, `步驟 3：新增年級（升級排序 ${gradeOrder}）`);
            await createGradeViaUi(page, N.grade, gradeOrder);
            await expectListed(page, '/grades', '輸入年級名稱', N.grade);
            await say(page, `步驟 4：再新增一個升級排序也是 ${gradeOrder} 的年級`);
            const status = await duplicateGradeRejected(page, gradeOrder);
            await say(
              page,
              `結果：三項主檔均可查得；排序重複被拒（HTTP ${status}「升級排序 ${gradeOrder} 已被其他年級使用」）`,
              1500,
            );
            Object.assign(notes, { gradeOrder, duplicateStatus: status });
          },
        );

        // 06 師資：新增老師（總部）
        await recordSegment(
          browser,
          log,
          { file: S1('06'), title: 'S1-06　師資｜新增老師', actor: hqActor() },
          async (page, notes) => {
            await say(page, '步驟：老師管理 → 新增老師（到職日＝今天）');
            D.teacherId = await createTeacherViaUi(page, hq, N.teacher);
            await filterList(page, '輸入姓名', N.teacher);
            await expect(row(page, N.teacher)).toHaveCount(1);
            await say(page, '結果：老師列表出現新老師；後端查得同一位老師', 1500);
            Object.assign(notes, { teacherId: D.teacherId });
          },
        );

        // 07 師資：加薪規則（總部）
        await recordSegment(
          browser,
          log,
          {
            file: S1('07'),
            title: `S1-07　師資｜為該老師建立國文加薪規則（${RAISE} 元）`,
            actor: hqActor(),
          },
          async (page) => {
            await say(page, `步驟：加薪規則 → 新增：老師＝S1-06 的老師、科目＝國文、加薪 ${RAISE}`);
            await createRaiseRuleViaUi(page, {
              teacher: N.teacher,
              subject: '國文',
              amount: RAISE,
            });
            await expect(page).toHaveURL(/\/raise-rules(\?|$)/);
            const listed = page.waitForResponse(
              (r) => r.url().includes('/api/raise-rules?') && r.url().includes('direction=DESC'),
            );
            await page.getByRole('combobox', { name: '建立時間（舊→新）' }).click();
            await page.getByRole('option', { name: '建立時間（新→舊）' }).click();
            await listed;
            await expect(row(page, N.teacher).filter({ hasText: String(RAISE) })).toHaveCount(1);
            const rules = await hq.ok<{
              content: { amount: number; teacherId?: string; subjectName?: string }[];
            }>('GET', '/api/raise-rules?page=0&size=200&sortBy=createdAt&direction=DESC');
            expect(
              rules.content.some(
                (r) =>
                  r.teacherId === D.teacherId &&
                  Number(r.amount) === RAISE &&
                  r.subjectName === '國文',
              ),
            ).toBe(true);
            await say(
              page,
              `結果：規則列表出現這位老師「國文 +${RAISE}」；後端查得同一筆規則`,
              1500,
            );
          },
        );

        // 08 薪資：時薪試算（總部）
        await recordSegment(
          browser,
          log,
          {
            file: S1('08'),
            title: 'S1-08　薪資｜選擇老師、國文與學生進行時薪試算',
            actor: hqActor(),
          },
          async (page, notes) => {
            const other = await hq.ok<{ name: string }>(
              'GET',
              `/api/students/${process.env.XP_E2E_OTHER_STUDENT_ID}`,
            );
            await say(
              page,
              '步驟：老師列表 → 這位老師的「時薪試算」→ 科目＝國文、選一位學生 → 計算時薪',
            );
            await page.goto('/teachers');
            await filterList(page, '輸入姓名', N.teacher);
            await row(page, N.teacher).getByRole('button', { name: '時薪試算' }).click();
            await expect(page).toHaveURL(new RegExp(`/teachers/${D.teacherId}/wage`));
            await choose(page, page.getByRole('combobox', { name: '選擇科目' }), '國文');
            await choose(page, page.getByRole('combobox', { name: '選擇學生' }), other.name);
            const calculated = page.waitForResponse((r) =>
              r.url().endsWith('/api/hourly-wages/calculate/detail'),
            );
            await page.getByRole('button', { name: '計算時薪' }).click();
            const calc = await calculated;
            expect(calc.status()).toBe(200);
            const detail = (await calc.json()).data as {
              baseFee: number;
              appliedRaises: { amount: number }[];
              total: number;
            };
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
            expect(Number(detail.baseFee)).toBe(base);
            expect(detail.appliedRaises.map((r) => Number(r.amount)).sort()).toEqual(
              [...raises].sort(),
            );
            expect(Number(detail.total)).toBe(total);
            await say(
              page,
              `結果：基本費 ${base} ＋ 加薪 ${raises.join(' + ')} ＝ 合計 ${total}（與試算 API 相同）`,
              2500,
            );
            Object.assign(notes, { base, raises, total });
          },
        );

        // 09 帳號（總部）
        D.role = await builtInBranchRole(hq);
        await recordSegment(
          browser,
          log,
          { file: S1('09'), title: 'S1-09　帳號｜新增分部 A、B 的助理帳號', actor: hqActor() },
          async (page, notes, rec) => {
            const fields: unknown[] = [];
            for (const [label, account, password, dept, deptId] of [
              ['分部 A', N.accountA, PW.a, N.deptA, D.deptAId!],
              ['分部 B', N.accountB, PW.b, N.deptB, D.deptBId!],
            ] as const) {
              await say(
                page,
                `步驟：新增「${label}」助理帳號（角色＝分部行政人員；密碼欄為遮蔽輸入）`,
              );
              fields.push(
                await createAssistantViaUi(
                  page,
                  { name: `測試-${label}行政-${s}`, account, password, dept, role: D.role!.name },
                  rec.started,
                ),
              );
              const verified = await verifyAssistant(hq, account, password, deptId, D.role!.id);
              expect(verified.deptName).toBe(dept);
              expect(verified.roleName).toBe(D.role!.name);
            }
            for (const account of [N.accountA, N.accountB]) {
              await expect(row(page, account)).toHaveCount(1);
            }
            await say(
              page,
              '結果：兩個帳號出現在助理列表；後端確認分部與角色（分部行政人員）正確，且都能用設定的密碼登入',
              1500,
            );
            Object.assign(notes, { passwordFields: fields, roleName: D.role!.name });
          },
        );

        // 10 登出（總部）
        await recordSegment(
          browser,
          log,
          {
            file: S1('10'),
            title: 'S1-10　登出｜登出後重新進入受保護的學生頁面',
            actor: hqActor(),
          },
          async (page, notes) => {
            expect(await hasStoredToken(page)).toBe(true);
            await say(page, '步驟 1：使用者選單 → 登出');
            const backend = await logoutAndVerify(page);
            expect(await hasStoredToken(page)).toBe(false);
            forgetFlowLogin('總部');
            await say(page, '步驟 2：直接輸入 /students');
            await page.goto('/students');
            await expect(page).toHaveURL(/\/login/);
            await say(
              page,
              `結果：被導回登入頁；Token 已清除（登出 API ${backend.logoutStatus}、舊 refresh token 換發被拒 ${backend.refreshAfterLogoutStatus}）`,
              1500,
            );
            Object.assign(notes, backend);
          },
        );

        // 11 資料交接（分部 A）
        const branchA = new Api(await login(N.accountA, PW.a));
        await recordSegment(
          browser,
          log,
          {
            file: S1('11'),
            title: 'S1-11　資料交接｜分部 A 以總部剛建立的助理帳號登入',
            actor: actorA(),
          },
          async (page, notes) => {
            const home = await expectBranchHome(page, branchA, D.deptAId!);
            await say(
              page,
              '結果：顯示分部首頁與分部待辦統計（＝API）；選單只有分部業務功能，沒有總部功能',
              2000,
            );
            Object.assign(notes, { ...home.todo, roleName: home.roleName });
          },
        );

        // 12 登入例外（總部視窗，已登出）
        await recordSegment(
          browser,
          log,
          {
            file: S1('12'),
            title: 'S1-12　登入例外｜空白憑證及錯誤密碼',
            window: '總部',
            roleLabel: '總部',
          },
          async (page, notes) => {
            const { account } = credentials('hq');
            await page.goto('/login');
            await say(page, '步驟 1：帳號、密碼都空白就按「登入」');
            let sent = false;
            const watch = (r: { url(): string }) => {
              if (r.url().endsWith('/api/auth/login')) sent = true;
            };
            page.on('request', watch);
            await page.getByRole('button', { name: '登入' }).click();
            await expect(page.getByText('請輸入帳號與密碼')).toBeVisible();
            page.off('request', watch);
            expect(sent).toBe(false);
            await expect(page).toHaveURL(/\/login/);
            await say(page, '空白：顯示「請輸入帳號與密碼」，沒有送出登入請求', 2000);
            await say(page, '步驟 2：輸入總部帳號與錯誤密碼');
            await page.getByLabel('帳號').fill(account);
            await expect(page.getByLabel('密碼')).toHaveAttribute('type', 'password');
            await page.getByLabel('密碼').fill('E2E-wrong-password');
            const response = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
            await page.getByRole('button', { name: '登入' }).click();
            const wrong = await response;
            expect(wrong.status()).toBe(401);
            await expect(page.getByText('登入失敗，請確認帳號或密碼是否正確')).toBeVisible();
            await expect(page).toHaveURL(/\/login/);
            await say(page, '結果：錯誤密碼 API 回 401，畫面提示登入失敗，留在登入頁', 1500);
            Object.assign(notes, { blankSent: sent, wrongPasswordStatus: wrong.status() });
          },
        );

        // 13 鎖定例外（鎖定測試帳號）
        await recordSegment(
          browser,
          log,
          {
            file: S1('13'),
            title: 'S1-13　鎖定例外｜連續輸錯五次，再輸入正確密碼',
            window: '鎖定測試帳號',
            roleLabel: '鎖定測試帳號',
          },
          async (page, notes) => {
            const account = process.env.XP_E2E_LOCKOUT_ACCOUNT!;
            const password = process.env.XP_E2E_LOCKOUT_PASSWORD!;
            await page.goto('/login');
            await page.getByLabel('帳號').fill(account);
            await expect(page.getByLabel('密碼')).toHaveAttribute('type', 'password');
            const statuses: number[] = [];
            for (let attempt = 1; attempt <= 5; attempt++) {
              await say(page, `步驟 1：輸入錯誤密碼（第 ${attempt} 次）`, 600);
              await page.getByLabel('密碼').fill(`E2E-wrong-${attempt}`);
              const response = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
              await page.getByRole('button', { name: '登入' }).click();
              const r = await response;
              statuses.push(r.status());
              expect(r.status()).toBe(401);
            }
            await say(page, '步驟 2：第 6 次輸入正確密碼');
            await page.getByLabel('密碼').fill(password);
            await expect(page.getByLabel('密碼')).toHaveAttribute('type', 'password');
            const locked = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
            await page.getByRole('button', { name: '登入' }).click();
            const response = await locked;
            expect(response.status()).toBe(401);
            const message = String((await response.json()).message ?? '');
            expect(message).toContain('次數過多');
            await expect(page).toHaveURL(/\/login/);
            await say(
              page,
              `結果：正確密碼也被拒（HTTP 401，後端訊息「${message}」），維持在登入頁`,
              1500,
            );
            Object.assign(notes, {
              wrongStatuses: statuses,
              lockedStatus: response.status(),
              lockedMessage: message,
            });
          },
        );
      },
    );
    scenario1Passed = true;
  });

  test('E2E-S2 完整補習班營運循環', async ({ browser }) => {
    test.skip(!scenario1Passed, '情境一沒有全部通過，情境二跳過');
    test.setTimeout(1_500_000);
    const S2 = (n: string) => `E2E-S2-${n}`;
    const branchA = new Api(await login(N.accountA, PW.a));
    const start = new Date();
    const end = new Date(start.getTime() + 6 * 86_400_000);
    const week = templateWeek(start);
    const weekend = week >= 6;
    const periods = weekend ? ['13:30', '15:10'] : ['15:10', '18:30'];
    const periodCells = weekend ? ['1330-1500', '1510-1640'] : ['1510-1640', '1830-2000'];
    let studentId = '';
    let levelId = '';
    let autoBillId = '';
    let autoClasses = 0;

    await recordFlow(
      browser,
      log,
      {
        file: `${DIR}/E2E-S2-完整補習班營運循環.webm`,
        title: 'E2E-S2　完整補習班營運循環',
        windows: [
          { key: '分部 A', label: '分部 A 行政人員' },
          { key: '總部', label: '總部管理者' },
          { key: '分部 B', label: '分部 B 行政人員' },
        ],
      },
      async () => {
        // 01 登入（分部 A）
        await recordSegment(
          browser,
          log,
          { file: S2('01'), title: 'S2-01　登入｜分部 A 使用新助理帳號登入', actor: actorA() },
          async (page, notes) => {
            const home = await expectBranchHome(page, branchA, D.deptAId!);
            await say(page, '結果：顯示分部首頁、分部待辦統計（＝API）及分部可操作的功能', 2000);
            Object.assign(notes, { ...home.todo, roleName: home.roleName });
          },
        );

        // 02 建檔（分部 A）
        await recordSegment(
          browser,
          log,
          { file: S2('02'), title: 'S2-02　建檔｜新增國一學生', actor: actorA() },
          async (page, notes) => {
            await say(page, '步驟：學生管理 → 新增學生（國一、S1 新增的學校；學費版本留系統預設）');
            studentId = await createStudentViaUi(page, branchA, {
              name: N.student,
              grade: '國一',
              school: N.school,
            });
            const detail = await branchA.ok<{ deptId: string; tuitionFeeVersionId: string }>(
              'GET',
              `/api/students/${studentId}`,
            );
            expect(detail.deptId).toBe(D.deptAId);
            expect(detail.tuitionFeeVersionId).toBe(D.versionId);
            await page.goto(`/students/${studentId}`);
            await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(N.student);
            await expect(field(page, '學費版本')).toContainText(N.version);
            await say(page, '結果：學生屬於分部 A；學費版本＝S1-04 建立的版本（後端相同）', 1500);
            Object.assign(notes, { studentId });
          },
        );

        // 03 開單（分部 A）
        await recordSegment(
          browser,
          log,
          {
            file: S2('03'),
            title: `S2-03　開單｜試算學費，開立 ${CLASSES} 堂的繳費單`,
            actor: actorA(),
          },
          async (page, notes) => {
            await say(
              page,
              `步驟：學生的繳費單 → 新增：國文、一對一、週一回、個別指導 × 1、${CLASSES} 堂`,
            );
            const fee = await feeRow(branchA, D.versionId!, '國一');
            levelId = fee.levelId;
            expect(fee.fee).toBe(D.unit);
            const { request } = await createBillViaUi(page, studentId, CLASSES, levelId);
            expect(sameLevels(request.teacherLevel, { [levelId]: 1 })).toBe(true);
            const expected = br01(fee.fee, CLASSES);
            await expect(page.getByPlaceholder('待計算').first()).toHaveValue(
              new RegExp(`^${fmt(expected.tuition)}$`),
            );
            await expect(page.getByPlaceholder('待計算').nth(1)).toHaveValue(
              new RegExp(`^${fmt(expected.supplement)}$`),
            );
            await say(
              page,
              `試算：月數 ${expected.months}、折扣 ${expected.rate} → 學費 ${expected.tuition}（單價 ${fee.fee}）、補充費 ${expected.supplement}`,
              3000,
            );
            const billId = await saveBill(page, studentId);
            await expect(page.getByRole('row').filter({ hasText: '未繳費' })).toHaveCount(1);
            expect(await remainingHours(branchA, studentId)).toBe(0);
            await expect(await remainingCell(page, N.student)).toHaveText('0');
            await say(page, '結果：存成「未繳費」；開單時額度維持原值（剩餘課堂 0，後端 0）', 1500);
            Object.assign(notes, { billId, ...expected, unit: fee.fee });
          },
        );

        // 04 收款（分部 A）
        await recordSegment(
          browser,
          log,
          { file: S2('04'), title: 'S2-04　收款｜確認初次收款（列印收據）', actor: actorA() },
          async (page, notes) => {
            await say(
              page,
              '步驟：繳費儀表板 → 查詢這位學生 → 勾選繳費單 →「批次列印」→「列印收據」',
            );
            await searchBills(page, N.student);
            await expect(row(page, N.student)).toHaveCount(1);
            await row(page, N.student).getByRole('checkbox').check();
            await page.getByRole('button', { name: '批次列印' }).click();
            const download = page.waitForEvent('download');
            await page.getByRole('button', { name: '列印收據' }).click();
            const file = (await download).suggestedFilename();
            await expect
              .poll(async () =>
                (
                  await branchA.ok<{ content: { status: string }[] }>(
                    'GET',
                    `/api/bills?studentId=${studentId}&size=50`,
                  )
                ).content.map((b) => b.status),
              )
              .toEqual(['已繳費']);
            await page.getByRole('button', { name: '搜尋' }).click();
            await expect(await cellByHeader(page, N.student, '狀態')).toHaveText('已繳費');
            const hours = CLASSES * 1.5;
            expect(await remainingHours(branchA, studentId)).toBe(hours);
            await expect(await remainingCell(page, N.student)).toHaveText(String(hours));
            await say(
              page,
              `結果：收據已下載，繳費單轉為「已繳費」；可用額度 0 → ${hours} 小時（${CLASSES} 堂 × 1.5）`,
              1500,
            );
            Object.assign(notes, { download: file, remaining: hours });
          },
        );

        // 05 排課（分部 A）
        await recordSegment(
          browser,
          log,
          {
            file: S2('05'),
            title: 'S2-05　排課｜額度內排課、超額被拒，另由模板建課',
            actor: actorA(),
          },
          async (page, notes) => {
            const today = todayIso();
            await say(page, '步驟 1：新增 1.5 小時的課程（今天 08:00～09:30），可排 6 小時');
            const ok = page.waitForResponse(
              (r) => r.url().endsWith('/api/course') && r.request().method() === 'POST',
            );
            await createCourseViaUi(page, {
              student: N.student,
              teacher: N.teacher,
              date: today,
              start: '08:00',
              end: '09:30',
            });
            expect((await ok).status()).toBe(200);
            await expect(page).toHaveURL(/\/courses(\?|$)/);
            await say(page, '額度內：課程建立成功', 1500);
            await say(page, '步驟 2：再新增 5 小時的課程（10:00～15:00），只剩 4.5 小時可排');
            const rejected = page.waitForResponse(
              (r) => r.url().endsWith('/api/course') && r.request().method() === 'POST',
            );
            await createCourseViaUi(page, {
              student: N.student,
              teacher: N.teacher,
              date: today,
              start: '10:00',
              end: '15:00',
            });
            const response = await rejected;
            expect(response.status()).toBe(400);
            const message = String((await response.json()).message ?? '');
            expect(message).toContain('已付款課程額度不足');
            await expect(page.getByText(/已付款課程額度不足/)).toBeVisible();
            await say(page, '超額：顯示「已付款課程額度不足」（HTTP 400），不建立', 2000);
            await say(page, `步驟 3：課表模板 → 新增模板（${todayIso()} 起 7 天）`);
            await createTemplateViaUi(page, N.template, start, end);
            await say(
              page,
              `步驟 4：模板課表 → 今天的星期（星期${'一二三四五六日'[week - 1]}）${periods.join('、')} 各排一堂國文`,
            );
            for (const period of periods) {
              await addTemplateCourseViaUi(page, {
                template: N.template,
                week,
                periodStart: period,
                teacher: N.teacher,
                student: N.student,
              });
            }
            await say(page, '步驟 5：「建立課程」→ 勾選第 1 週（預計建立 2 堂）→ 建立');
            await generateFromTemplateViaUi(page, N.template, 2);
            const generated = await expectWeekGenerated(page, N.template, 2);
            await say(
              page,
              '結果：第 1 週顯示「已建立 2 堂」且不能再選（後端 COMPLETED、2 堂）',
              2000,
            );
            await page.keyboard.press('Escape');
            Object.assign(notes, {
              rejectedStatus: response.status(),
              rejectedMessage: message,
              ...generated,
            });
          },
        );

        // 06 課表（分部 A）
        await recordSegment(
          browser,
          log,
          { file: S2('06'), title: 'S2-06　課表｜到學生課表核對已建立課程', actor: actorA() },
          async (page, notes) => {
            await say(page, '步驟：學生管理 → 這位學生的課表 → 列表檢視');
            await page.goto(`/students/${studentId}/schedules`);
            await page.getByRole('button', { name: '列表', exact: true }).click();
            const today = todayIso();
            for (const t of ['08:00', ...periods]) {
              const course = scheduleRow(page, today, N.teacher, t);
              await expect(course).toHaveCount(1);
              await expect(course).toContainText('國文');
            }
            const expected = ['08:00', ...periods].map((p) => `${p}-${plusMinutes(p, 90)}`).sort();
            const backend = await studentCourseTimes(branchA, studentId, N.student, today);
            expect(backend).toEqual(expected);
            await say(
              page,
              `結果：今天 3 堂國文（老師 ${N.teacher}）：08:00（手動）與 ${periods.join('、')}（模板）；後端課表 API 相同`,
              2000,
            );
            Object.assign(notes, { backendCourses: backend });
          },
        );

        // 07 點名（分部 A）
        await recordSegment(
          browser,
          log,
          { file: S2('07'), title: 'S2-07　點名｜完成 3 堂點名，查詢剩餘時數', actor: actorA() },
          async (page, notes) => {
            let remaining = CLASSES * 1.5;
            for (const cell of ['0800-0930', ...periodCells]) {
              await say(page, `步驟：課程行事曆 → 點選 ${cell} 的課 → 點名：出席、1.5 小時 → 儲存`);
              await attendViaCalendar(page, N.student, cell, '1.5');
              remaining -= 1.5;
              expect(await remainingHours(branchA, studentId)).toBe(remaining);
            }
            await expect(await remainingCell(page, N.student)).toHaveText(String(remaining));
            await say(
              page,
              `結果：消耗 4.5 小時，剩餘 ${remaining} 小時（＝已購 6 小時的 25%）`,
              2000,
            );
            Object.assign(notes, { remaining });
          },
        );

        // 08 自動續費（系統排程，以分部 A 畫面觀察）
        // 前置（步驟表「啟用自動開單」）：AUTO_ADD_BILL＝true（前端沒有主檔參數頁面，以 API 設定）
        const masters = await hq.ok<{
          content: { id: string; name: string; value: string; description?: string }[];
        }>('GET', '/api/master-data?page=0&size=200');
        const flag = masters.content.find((m) => m.name === 'AUTO_ADD_BILL')!;
        await hq.ok('PUT', `/api/master-data/${flag.id}`, {
          name: flag.name,
          value: 'true',
          description: flag.description ?? null,
        });
        await recordSegment(
          browser,
          log,
          {
            file: S2('08'),
            title: 'S2-08　自動續費｜系統排程依續費資格自動開單，分部查看結果',
            actor: actorA(),
            roleLabel: '系統排程（以分部 A 畫面觀察）',
          },
          async (page, notes) => {
            await say(
              page,
              '說明：正式環境每天 22:00 執行；本測試以啟動參數改為每分鐘執行，AUTO_ADD_BILL 已啟用',
              3000,
            );
            await page.goto(`/students/${studentId}/bills`);
            const unpaid = page.getByRole('row').filter({ hasText: '未繳費' });
            const started = Date.now();
            while ((await unpaid.count()) === 0 && Date.now() - started < 150_000) {
              await say(
                page,
                `等待排程：每 10 秒重新整理繳費單列表（已等 ${Math.round((Date.now() - started) / 1000)} 秒）`,
                10_000,
              );
              await page.reload();
              await expect(page.getByRole('row').filter({ hasText: '已繳費' })).toHaveCount(1);
            }
            const waited = Math.round((Date.now() - started) / 1000);
            await expect(unpaid).toHaveCount(1);
            const bills = (
              await branchA.ok<{ content: { id: string; status: string }[] }>(
                'GET',
                `/api/bills?studentId=${studentId}&size=50`,
              )
            ).content.filter((b) => b.status === '未繳費');
            expect(bills).toHaveLength(1);
            autoBillId = bills[0].id;
            const auto = await branchA.ok<{
              comment: string | null;
              totalNumberOfClasses: number;
            }>('GET', `/api/bills/${autoBillId}`);
            expect(auto.comment).toBe('AUTO_ADD_BILL');
            autoClasses = auto.totalNumberOfClasses;
            await say(
              page,
              `結果：約 ${waited} 秒後出現一張「未繳費」續費單（備註 AUTO_ADD_BILL、${autoClasses} 堂）`,
              2000,
            );
            Object.assign(notes, { waitedSeconds: waited, autoBillId, classes: autoClasses });
          },
        );

        // 09 分部通知（總部）
        await recordSegment(
          browser,
          log,
          {
            file: S2('09'),
            title: 'S2-09　分部通知｜總部查找自動續費單並通知分部',
            actor: hqActor(),
          },
          async (page, notes) => {
            await say(page, '步驟 1：繳費儀表板 → 學生＝這位學生、繳費狀態＝未繳費 → 搜尋');
            await searchBills(page, N.student, '未繳費');
            const target = billRow(page, N.student, '未繳費');
            await expect(target).toHaveCount(1);
            await say(page, '找到系統自動開立的續費單（未繳費、尚未通知分部）', 2000);
            await say(page, '步驟 2：「通知分部」→「確認通知」');
            await target.getByRole('button', { name: '通知分部' }).click();
            await expect(page.getByRole('dialog', { name: '通知分部' })).toBeVisible();
            const delivered = page.waitForResponse((r) =>
              r.url().endsWith('/api/bills/message/department'),
            );
            await page.getByRole('button', { name: '確認通知' }).click();
            expect((await delivered).status()).toBe(200);
            await expect(target.getByRole('button', { name: '通知分部' })).toBeDisabled();
            const bill = await hq.ok<{ branchNotified: boolean }>(
              'GET',
              `/api/bills/${autoBillId}`,
            );
            expect(bill.branchNotified).toBe(true);
            await say(
              page,
              '結果：同一張續費單已通知分部，「通知分部」停用（後端 branchNotified＝true）',
              1500,
            );
            Object.assign(notes, { branchNotified: bill.branchNotified });
          },
        );

        // 10 家長通知（分部 A）
        await recordSegment(
          browser,
          log,
          {
            file: S2('10'),
            title: 'S2-10　家長通知｜收件匣 → 取得並複製家長訊息',
            actor: actorA(),
          },
          async (page, notes) => {
            await say(page, '步驟 1：分部繳費通知收件匣');
            await page.goto('/department-notifications');
            await expect(page.getByText(new RegExp(`學生 ${N.student}`))).toBeVisible();
            await say(page, '收件匣出現總部對這張續費單的通知', 2000);
            await say(page, '步驟 2：繳費儀表板 → 這張單的「通知家長」→「複製」');
            await searchBills(page, N.student, '未繳費');
            const target = billRow(page, N.student, '未繳費');
            await expect(target).toHaveCount(1);
            await expect(target.getByRole('button', { name: '通知家長' })).toBeEnabled();
            await target.getByRole('button', { name: '通知家長' }).click();
            const dialog = page.getByRole('dialog', { name: '家長通知' });
            await expect(dialog.getByRole('textbox')).toHaveValue(new RegExp(String(autoClasses)));
            const marked = page.waitForResponse((r) =>
              r.url().endsWith('/api/bills/message/parents'),
            );
            await dialog.getByRole('button', { name: '複製' }).click();
            expect((await marked).status()).toBe(200);
            const bill = await branchA.ok<{ branchNotified: boolean; parentNotified: boolean }>(
              'GET',
              `/api/bills/${autoBillId}`,
            );
            expect(bill.parentNotified).toBe(true);
            await page.keyboard.press('Escape');
            await page.getByRole('button', { name: '搜尋' }).click();
            await expect(await cellByHeader(page, N.student, '家長通知')).toContainText('已通知');
            await say(
              page,
              '結果：訊息已複製；家長通知顯示「已通知」（後端 parentNotified＝true）',
              1500,
            );
            Object.assign(notes, { parentNotified: bill.parentNotified });
          },
        );

        // 11 續費收款（分部 A）
        await recordSegment(
          browser,
          log,
          {
            file: S2('11'),
            title: 'S2-11　續費收款｜同一張自動續費單確認收款，查看額度',
            actor: actorA(),
          },
          async (page, notes) => {
            await say(page, '收款前：學生列表「剩餘課堂」');
            await page.goto('/students');
            await expect(await remainingCell(page, N.student)).toHaveText('1.5');
            await say(page, '剩餘 1.5 小時（已購 6、已消耗 4.5）', 1500);
            await say(page, '步驟：繳費儀表板 → 自動續費單 → 勾選 →「批次列印」→「列印收據」');
            await searchBills(page, N.student);
            const target = billRow(page, N.student, '未繳費');
            await expect(target).toHaveCount(1);
            await target.getByRole('checkbox').check();
            await page.getByRole('button', { name: '批次列印' }).click();
            const download = page.waitForEvent('download');
            await page.getByRole('button', { name: '列印收據' }).click();
            const file = (await download).suggestedFilename();
            await expect
              .poll(
                async () =>
                  (await branchA.ok<{ status: string }>('GET', `/api/bills/${autoBillId}`)).status,
              )
              .toBe('已繳費');
            await page.getByRole('button', { name: '搜尋' }).click();
            await expect(billRow(page, N.student, '未繳費')).toHaveCount(0);
            const add = autoClasses * 1.5;
            const purchased = CLASSES * 1.5 + add;
            const remaining = 1.5 + add;
            expect(await remainingHours(branchA, studentId)).toBe(remaining);
            await expect(await remainingCell(page, N.student)).toHaveText(String(remaining));
            await say(
              page,
              `結果：同一張續費單轉為已繳費；國文、一對一 已購 6 → ${purchased}、剩餘 1.5 → ${remaining} 小時`,
              2500,
            );
            Object.assign(notes, { download: file, purchased, remaining });
          },
        );

        // 12 資料隔離（分部 B、總部）
        const branchB = new Api(await login(N.accountB, PW.b));
        await recordSegment(
          browser,
          log,
          { file: S2('12'), title: 'S2-12　資料隔離｜分部 B 查詢分部 A 的學生', actor: actorB() },
          async (page, notes) => {
            await say(page, '步驟 1：學生列表（分部 B）');
            await page.goto('/students');
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
            await expect(row(page, N.student)).toHaveCount(0);
            const list = await branchB.ok<{ content: { id: string }[] }>(
              'GET',
              '/api/students?page=0&size=500',
            );
            expect(list.content.some((x) => x.id === studentId)).toBe(false);
            await say(page, '列表沒有分部 A 的學生（後端分部 B 的學生清單也沒有）', 2000);
            await say(page, '步驟 2：直接輸入分部 A 學生的 /students/:id');
            const viewed = page.waitForResponse((r) =>
              r.url().endsWith(`/api/students/${studentId}`),
            );
            await page.goto(`/students/${studentId}`);
            expect((await viewed).status()).toBe(403);
            await expect(page.getByPlaceholder('輸入姓名')).toHaveValue('');
            const direct = await branchB.get(`/api/students/${studentId}`);
            expect(direct.status).toBe(403);
            await say(
              page,
              `結果：分部 B 被拒（HTTP 403，code ${direct.body.code}），畫面不顯示學生資料`,
              1500,
            );
            Object.assign(notes, { status: direct.status, code: direct.body.code });
          },
        );
        await recordSegment(
          browser,
          log,
          { file: S2('12b'), title: 'S2-12　資料隔離｜總部查詢同一學生', actor: hqActor() },
          async (page, notes) => {
            const viewed = page.waitForResponse((r) =>
              r.url().endsWith(`/api/students/${studentId}`),
            );
            await page.goto(`/students/${studentId}`);
            expect((await viewed).status()).toBe(200);
            await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(N.student);
            await say(page, `結果：總部可讀取（HTTP 200），畫面顯示學生姓名「${N.student}」`, 2000);
            Object.assign(notes, { status: 200 });
          },
        );

        // 13 查詢例外（總部）；前置（API）：11 位填充學生＋1 位要搜尋的學生，最新建立的學生不在第 1 頁
        for (let i = 0; i < 11; i++) await createStudent(hq, `E2E填充${randomSuffix()}`);
        const target = `E2E搜尋${randomSuffix()}`;
        await createStudent(hq, target);
        await recordSegment(
          browser,
          log,
          {
            file: S2('13'),
            title: 'S2-13　查詢例外｜依姓名搜尋不在第 1 頁的學生',
            actor: hqActor(),
          },
          async (page, notes) => {
            await say(page, '步驟 1：學生管理 → 學生列表第 1 頁（依建立時間舊→新，每頁 10 筆）');
            const listed = page.waitForResponse(
              (r) =>
                new URL(r.url()).pathname === '/api/students' && r.request().method() === 'GET',
            );
            await page.goto('/students');
            const first = (await (await listed).json()).data as { totalElements: number };
            expect(first.totalElements).toBeGreaterThan(10);
            await expect(page.getByRole('row').filter({ hasText: target })).toHaveCount(0);
            await say(page, `第 1 頁沒有「${target}」（學生共 ${first.totalElements} 筆）`, 2000);
            await say(page, `步驟 2：展開查詢條件 → 姓名＝${target} → 搜尋`);
            await page.getByRole('button', { name: '展開', exact: true }).click();
            await page.getByPlaceholder('輸入姓名').fill(target);
            const searched = page.waitForResponse(
              (r) => new URL(r.url()).pathname === '/api/students' && r.url().includes('name='),
            );
            await page.getByRole('button', { name: '搜尋' }).click();
            expect((await searched).status()).toBe(200);
            await expect(page.getByRole('row').filter({ hasText: target })).toHaveCount(1);
            await expect(page.getByText(/共 1 筆/)).toBeVisible();
            await say(page, '結果：以姓名查詢找到該學生，只列出 1 筆', 1500);
            Object.assign(notes, { total: first.totalElements, found: 1 });
          },
        );

        // 14 通知前置（分部 A）
        await recordSegment(
          browser,
          log,
          {
            file: S2('14'),
            title: 'S2-14　通知前置｜總部尚未通知分部時查看未繳費單',
            actor: actorA(),
          },
          async (page, notes) => {
            await say(page, `步驟 1：為學生開立一張 ${CLASSES} 堂的繳費單（未繳費，總部尚未通知）`);
            await createBillViaUi(page, studentId, CLASSES, levelId);
            const billId = await saveBill(page, studentId);
            await say(page, '步驟 2：繳費儀表板 → 這張未繳費單');
            await searchBills(page, N.student, '未繳費');
            const parent = billRow(page, N.student, '未繳費').getByRole('button', {
              name: '通知家長',
            });
            await expect(parent).toBeDisabled();
            await expect(parent).toHaveAttribute('title', '總部尚未通知分部');
            await parent.hover({ force: true });
            const bill = await branchA.ok<{ branchNotified: boolean }>(
              'GET',
              `/api/bills/${billId}`,
            );
            expect(bill.branchNotified).toBe(false);
            await say(
              page,
              '結果：「通知家長」停用並提示「總部尚未通知分部」（後端 branchNotified＝false）',
              2000,
            );
            Object.assign(notes, { billId, branchNotified: bill.branchNotified });
          },
        );

        // 15 頁面權限（分部 A）
        await recordSegment(
          browser,
          log,
          {
            file: S2('15'),
            title: 'S2-15　頁面權限｜分部 A 進入限總部的助理、分部管理頁',
            actor: actorA(),
          },
          async (page, notes) => {
            const results: Record<string, number> = {};
            for (const { url, api, name } of [
              { url: '/assistants', api: '/api/users', name: '助理管理' },
              { url: '/departments', api: '/api/depts', name: '分部管理' },
            ]) {
              await say(page, `步驟：直接輸入${name}網址 ${url}`);
              const requested: string[] = [];
              const watch = (r: { url(): string }) => {
                if (new URL(r.url()).pathname.startsWith(api)) requested.push(r.url());
              };
              page.on('request', watch);
              await page.goto(url);
              await expect(page).toHaveURL(/\/$/);
              await expect(page.getByRole('heading', { name: '首頁', level: 1 })).toBeVisible();
              page.off('request', watch);
              expect(requested, `${url} 不送出資料請求`).toEqual([]);
              const status = (await branchA.get(api)).status;
              expect(status).toBe(403);
              results[url] = status;
              await say(
                page,
                `${url}：被導回首頁，不送出資料請求；直接呼叫 ${api} 回 HTTP ${status}`,
                2000,
              );
            }
            Object.assign(notes, { results });
          },
        );
      },
    );
  });
});
