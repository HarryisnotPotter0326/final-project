import { Browser, Locator, Page, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  Api,
  HQ_DEPT_ID,
  createAccount,
  createBill,
  createDept,
  createRole,
  createStudent,
  createTeacher,
  login,
  randomSuffix,
  selectionId,
} from '../support/api';
import { BRANCH_PERMISSIONS } from '../support/permissions';
import { choose, credentials, field, newestStudentsFirst, type Role } from '../support/ui';
import { caption, installCaption, isoDate, loginMasked } from '../support/video';

/**
 * 《重跑測試任務書》任務 A：F 文件功能測試個案（TC_m.0-n）的「結果畫面」截圖，一次拍完、可重拍。
 * - 每張截圖都要看得出測試結果：先以 API 建好資料，等目標元素出現（expect）才截圖，不用固定秒數等待；
 *   截圖前確認畫面上沒有「載入中…」。
 * - 1440×900、chromium、只截視窗範圍（不截整頁）。畫面上方的深色字幕是測試加上的說明（【TC 編號】＋截圖內容），不是系統畫面。
 * - 密碼欄確認是 type=password；測試帳號、密碼皆為本次隨機產生，只在記憶體。
 * - TC_6.0-1 需要「即將到期／已到期」的繳費單：系統沒有修改繳費期限的 API，若設定 XP_E2E_PG_DB，
 *   以 docker exec 在本機測試資料庫（XP_E2E_PG_CONTAINER，預設 xp-test-postgres）調整 2 張測試繳費單的期限。
 * - TC_7.0-2 學年轉換每年只能成功一次：需要本年度尚未執行的資料庫，否則該案略過。
 * - 既有手動截圖檢查不合格者（M-03、M-04、M-13、M-16 為載入中或淡出中的畫面；M-17 誤存成 M-16b 的畫面），
 *   以對應的 TC 重拍：TC_4.0-6（M-04、M-03）、TC_4.0-8（M-13）、TC_6.0-3（M-17）、TC_6.0-5（M-16）。
 *
 * 執行：npx playwright test e2e/specs/tc-screenshots.e2e.ts --project=chromium
 * 輸出：docs/quality/test-results/screenshots/tc/<TC>-<序號>.png；清單 docs/quality/test-results/raw/tc-screenshots.json
 */
const OUT = 'docs/quality/test-results/screenshots/tc';
const RESULT = 'docs/quality/test-results/raw/tc-screenshots.json';
type Shot = { tc: string; file: string; content: string; replaces?: string; note?: string; takenAt: string };
const shots: Shot[] = [];

test.skip(({ browserName }) => browserName !== 'chromium', '截圖只在 chromium 執行');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await installCaption(page.context());
});

test.afterAll(() => {
  const existing: Shot[] = existsSync(RESULT) ? JSON.parse(readFileSync(RESULT, 'utf8')) : [];
  const merged = new Map(existing.map((s) => [s.file, s]));
  for (const s of shots) merged.set(s.file, s);
  mkdirSync('docs/quality/test-results/raw', { recursive: true });
  writeFileSync(RESULT, JSON.stringify([...merged.values()].sort((a, b) => a.file.localeCompare(b.file)), null, 2));
});

/** 加上說明字幕、確認沒有「載入中…」後截圖。 */
async function shot(page: Page, tc: string, n: number, content: string, extra: Partial<Shot> = {}): Promise<void> {
  const text = `【${tc}】${content}`;
  await caption(page, text);
  await expect(page.locator('#__xp_caption')).toHaveText(text);
  // 字幕掛在 <html> 底下、不在 <body> 內：只檢查系統畫面（頁面的「載入中…」與全域遮罩的「載入中...」）
  await expect(page.locator('body').getByText(/載入中(…|\.\.\.)/)).toHaveCount(0);
  // 等下拉選單、對話框的淡出動畫結束（無限循環的動畫不算），避免截到半透明殘影
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().endTime === Infinity),
  );
  mkdirSync(OUT, { recursive: true });
  const file = `${OUT}/${tc}-${n}.png`;
  await page.screenshot({ path: file });
  shots.push({ tc, file, content, ...extra, takenAt: new Date().toISOString() });
}

async function as(page: Page, role: Role): Promise<void> {
  const { account, password } = credentials(role);
  await loginMasked(page, account, password);
}

let hqCache: { api: Api; roleId: string } | null = null;
async function hq(): Promise<{ api: Api; roleId: string }> {
  if (!hqCache) {
    const { account, password } = credentials('hq');
    const token = await login(account, password);
    hqCache = {
      api: new Api(token),
      roleId: String(JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).role),
    };
  }
  return hqCache;
}

function row(page: Page, text: string) {
  return page.getByRole('row').filter({ hasText: text });
}

/** 查詢後收合查詢條件，讓列表有足夠高度顯示結果列。 */
async function collapseFilter(page: Page): Promise<void> {
  await page.getByRole('button', { name: '收合', exact: true }).click();
  await expect(page.getByRole('button', { name: '展開', exact: true })).toBeVisible();
}

/** 繳費儀表板以學生姓名查詢，確認列數後收合查詢條件。 */
async function searchDashboard(page: Page, text: string, count: number): Promise<void> {
  await page.goto('/payment-dashboard');
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await page.getByPlaceholder('輸入學生姓名').fill(text);
  await page.getByRole('button', { name: '搜尋' }).click();
  await expect(row(page, text)).toHaveCount(count);
  await collapseFilter(page);
}

/** 把元素捲到可見範圍（表格較寬時，狀態欄位可能被固定的操作欄蓋住）。 */
async function reveal(target: Locator, block: ScrollLogicalPosition = 'nearest'): Promise<void> {
  await target.evaluate((el, b) => el.scrollIntoView({ block: b, inline: 'center' }), block);
}

test('TC_1.0-1 登入與登出', async ({ page }) => {
  await as(page, 'hq');
  await expect(page.getByRole('heading', { name: '首頁', level: 1 })).toBeVisible();
  await expect(page.getByRole('region', { name: '本月統計' })).toBeVisible();
  await page.getByRole('button', { name: '使用者選單' }).click();
  await expect(page.getByRole('menuitem', { name: '登出' })).toBeVisible();
  await shot(page, 'TC_1.0-1', 1, '總部帳號登入後進入首頁：右上角顯示使用者名稱，使用者選單有「登出」', { replaces: 'login-1440.png' });

  await page.getByRole('menuitem', { name: '登出' }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/students');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('button', { name: '登入' })).toBeVisible();
  await shot(page, 'TC_1.0-1', 2, '登出後回到登入畫面；再直接輸入學生頁網址（/students）仍被導回登入', { replaces: 'login-1440.png' });
});

test('TC_1.0-2 登入失敗鎖定', async ({ page }) => {
  const { api, roleId } = await hq();
  const victim = await createAccount(api, roleId, HQ_DEPT_ID, 'e2e-tclock');
  await page.goto('/login');
  await page.getByLabel('帳號').fill(victim.account);
  const secret = page.getByLabel('密碼');
  await expect(secret).toHaveAttribute('type', 'password');

  for (let attempt = 1; attempt <= 5; attempt++) {
    await secret.fill(`E2E-wrong-${attempt}`);
    const res = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
    await page.getByRole('button', { name: '登入' }).click();
    expect((await res).status()).toBe(401);
    await expect(page.getByText('登入失敗，請確認帳號或密碼是否正確').first()).toBeVisible();
    if (attempt === 1) {
      await shot(page, 'TC_1.0-2', 1, '輸入錯誤密碼：顯示「登入失敗，請確認帳號或密碼是否正確」，留在登入畫面');
    }
  }

  await secret.fill(victim.password);
  await expect(secret).toHaveAttribute('type', 'password');
  const locked = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
  await page.getByRole('button', { name: '登入' }).click();
  const response = await locked;
  const message = String((await response.json()).message ?? '');
  expect(response.status()).toBe(401);
  expect(message).toContain('次數過多');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText('登入失敗，請確認帳號或密碼是否正確').first()).toBeVisible();
  await shot(page, 'TC_1.0-2', 2, `連續錯誤 5 次後輸入正確密碼仍被拒（後端 401「${message}」）`, {
    note: `畫面只顯示一般的登入失敗訊息，沒有顯示後端的鎖定原因「${message}」`,
  });
});

test('TC_1.0-7 頁面存取控管', async ({ page }) => {
  await as(page, 'branch');
  await page.goto('/semester-transfer');
  await expect(page).not.toHaveURL(/\/semester-transfer$/);
  await expect(page.getByRole('button', { name: '立即執行轉換' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: '分部待辦統計' })).toBeVisible();
  const landed = new URL(page.url()).pathname;
  await shot(page, 'TC_1.0-7', 1, `分部帳號直接輸入 /semester-transfer，被導回首頁（目前網址 ${landed}），看不到學年轉換`);
});

test('TC_2.0-2 年級升級排序重複', async ({ page }) => {
  await as(page, 'hq');
  const order = 1000 + Math.floor(Math.random() * 8000);
  await page.goto('/grades/new');
  await page.getByPlaceholder('輸入年級名稱').fill(`測試-年級${randomSuffix()}`);
  await page.getByRole('spinbutton', { name: '升級排序' }).fill(String(order));
  const first = page.waitForResponse((r) => r.url().endsWith('/api/grades') && r.request().method() === 'POST');
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await first).status()).toBe(200);

  await page.goto('/grades/new');
  await page.getByPlaceholder('輸入年級名稱').fill(`測試-年級${randomSuffix()}`);
  await page.getByRole('spinbutton', { name: '升級排序' }).fill(String(order));
  const duplicate = page.waitForResponse((r) => r.url().endsWith('/api/grades') && r.request().method() === 'POST');
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await duplicate).status()).toBe(400);
  await expect(page.getByText(new RegExp(`升級排序 ${order} 已被其他年級使用`))).toBeVisible();
  await shot(page, 'TC_2.0-2', 1, `新增年級時升級排序 ${order} 與既有年級重複：被拒並顯示錯誤訊息`);
});

test('TC_2.0-3 新增分部', async ({ page }) => {
  await as(page, 'hq');
  const dept = `測試-新分部${randomSuffix()}`;
  await page.goto('/departments/new');
  await page.getByPlaceholder('輸入分部名稱').fill(dept);
  await choose(page, page.getByRole('combobox', { name: '請選擇可管理的上層分部' }), '總部');
  const saved = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/depts' && r.request().method() === 'POST');
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await saved).status()).toBe(200);
  await expect(page).toHaveURL(/\/departments(\?|$)/);
  await expect(row(page, dept)).toHaveCount(1);
  await shot(page, 'TC_2.0-3', 1, `新增分部「${dept}」（上層＝總部）成功，分部列表出現這個分部`);
});

test('TC_3.0-2 單堂時薪試算', async ({ page }) => {
  const { api } = await hq();
  const teacher = await createTeacher(api);
  const student = `測試-時薪${randomSuffix()}`;
  await createStudent(api, student);
  await as(page, 'hq');

  await page.goto('/raise-rules/new');
  await choose(page, field(page, '老師'), teacher.name);
  await choose(page, field(page, '科目'), '國文');
  await page.getByRole('spinbutton', { name: '輸入加薪金額' }).fill('137');
  const created = page.waitForResponse((r) => r.url().endsWith('/api/raise-rules') && r.request().method() === 'POST');
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await created).status()).toBe(200);

  await page.goto(`/teachers/${teacher.id}/wage`);
  await choose(page, page.getByRole('combobox', { name: '選擇科目' }), '國文');
  await choose(page, page.getByRole('combobox', { name: '選擇學生' }), student);
  await page.getByRole('button', { name: '計算時薪' }).click();
  const result = page.getByRole('region', { name: '時薪計算結果' });
  await expect(result).toBeVisible();
  await expect(result).toContainText(/\+(NT)?\$137(\.00)?/);
  await result.scrollIntoViewIfNeeded();
  await shot(page, 'TC_3.0-2', 1, '時薪試算結果：基本費＋加薪（含本次設定的國文加薪 137 元）＝合計');
});

test('TC_4.0-1 新增、檢視與修改學生', async ({ page }) => {
  const { api } = await hq();
  const name = `測試-學生${randomSuffix()}`;
  await as(page, 'hq');
  await page.goto('/students');
  await page.getByRole('button', { name: '新增學生' }).click();
  await page.getByPlaceholder('輸入姓名').fill(name);
  await field(page, '生日').fill('2013-04-01');
  await choose(page, field(page, '年級'), '國一');
  await choose(page, field(page, '學校'), '預設學校');
  await page.getByPlaceholder('例如：0912345678').fill('0912345678');
  await page.getByPlaceholder('聯絡人姓名').fill('測試家長');
  await page.getByPlaceholder('關係').fill('母');
  await page.getByPlaceholder('電話', { exact: true }).fill('0912000000');
  await shot(page, 'TC_4.0-1', 1, '新增學生：已填好姓名、生日、年級、學校、電話與聯絡人，準備儲存', { replaces: 'student-new-1440.png' });

  await page.getByRole('button', { name: '儲存' }).first().click();
  await expect(page).toHaveURL(/\/students(\?|$)/);
  const list = await api.ok<{ content: { id: string; name: string }[] }>(
    'GET',
    '/api/students?page=0&size=200&sortBy=createdAt&direction=DESC',
  );
  const id = list.content.find((s) => s.name === name)?.id;
  expect(id, '畫面新增的學生要存在於後端').toBeTruthy();
  await page.goto(`/students/${id}`);
  await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(name);
  await expect(page.getByPlaceholder('例如：0912345678')).toHaveValue('0912345678');
  await shot(page, 'TC_4.0-1', 2, '儲存成功後以檢視模式開啟：剛才輸入的資料都已存入', { replaces: 'student-new-1440.png' });
});

test('TC_4.0-2 學生查詢', async ({ page }) => {
  const { api } = await hq();
  const prefix = `測試-查詢示範${randomSuffix()}`;
  for (let i = 1; i <= 3; i++) {
    await createStudent(api, `${prefix}-${i}`);
  }
  await as(page, 'hq');
  await newestStudentsFirst(page);
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await page.getByPlaceholder('輸入姓名').fill(prefix);
  await page.getByRole('button', { name: '搜尋' }).click();
  await expect(row(page, prefix)).toHaveCount(3);
  await collapseFilter(page);
  await shot(page, 'TC_4.0-2', 1, `學生查詢：以姓名「${prefix}」搜尋，列出 3 位學生（下方總筆數未隨姓名過濾，見 DEF-06）`, {
    replaces: 'students-1440.png',
    note: '依建立時間（新→舊）排序後搜尋；姓名搜尋只過濾目前這一頁（DEF-06），因此目標學生需在第 1 頁',
  });
});

test('TC_4.0-3 開立繳費單與學費試算', async ({ page }) => {
  const { api } = await hq();
  const studentId = await createStudent(api, `測試-開單${randomSuffix()}`);
  await as(page, 'hq');
  await page.goto(`/students/${studentId}/bills`);
  await page.getByRole('button', { name: '新增繳費單' }).click();
  await choose(page, page.getByRole('combobox', { name: '請選擇科目' }), '國文');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學方式' }), '一對一');
  await choose(page, page.getByRole('combobox', { name: '請選擇周回數' }), '週一回');
  await page.getByRole('combobox', { name: '請選擇師資別' }).click();
  await page.getByRole('option').filter({ hasText: /x\s*1/ }).first().click();
  const calc = page.waitForResponse((r) => r.url().endsWith('/api/bills/fee/tuition'));
  await page.getByPlaceholder('輸入堂數').fill('12');
  await page.getByPlaceholder('輸入堂數').blur();
  expect((await calc).status()).toBe(200);
  await expect(page.getByPlaceholder('待計算').first()).toHaveValue(/\d/);
  await expect(page.getByPlaceholder('待計算').nth(1)).toHaveValue(/^600(\.00?)?$/);
  await shot(page, 'TC_4.0-3', 1, '國文、一對一、週一回、× 1、12 堂：系統試算學費與雜費（12 堂 ÷ 4 ＝ 3 個月，雜費 3 × 200 ＝ 600）');

  await page.getByRole('button', { name: '儲存' }).last().click();
  await expect(row(page, '未繳費')).toHaveCount(1);
  const status = await cellByHeader(page, '未繳費', '狀態');
  await expect(status).toHaveText('未繳費');
  await expect(await cellByHeader(page, '未繳費', '繳費期限')).toHaveText(/\d{4}\/\d{2}\/\d{2}/);
  await reveal(status);
  await shot(page, 'TC_4.0-3', 2, '儲存後繳費單列表出現一張「未繳費」的繳費單（含繳費期限）');
});

test('TC_4.0-7 修改繳費狀態與已購時數', async ({ page }) => {
  const { api } = await hq();
  const name = `測試-收款${randomSuffix()}`;
  const studentId = await createStudent(api, name);
  await createBill(api, studentId, 12, false);
  await as(page, 'hq');
  await page.goto(`/students/${studentId}/bills`);
  await row(page, '未繳費').getByRole('button', { name: '修改' }).click();
  await choose(page, page.getByRole('combobox', { name: '未繳費' }), '已繳費');
  await page.getByRole('button', { name: '儲存' }).last().click();
  await expect(row(page, '已繳費')).toHaveCount(1);
  const status = await cellByHeader(page, '已繳費', '狀態');
  await expect(status).toHaveText('已繳費');
  await reveal(status);
  await shot(page, 'TC_4.0-7', 1, '12 堂的繳費單由「未繳費」改為「已繳費」');

  await newestStudentsFirst(page);
  await expect(await remainingCell(page, name)).toHaveText('18');
  await shot(page, 'TC_4.0-7', 2, `收款後學生「${name}」的剩餘課堂由 0 增為 18（12 堂 × 1.5 小時）`);
});

test('TC_4.0-6 批次列印收據與列印繳費單', async ({ page }) => {
  const { api } = await hq();
  const prefix = `測試-列印${randomSuffix()}`;
  const [a, b] = [`${prefix}-甲`, `${prefix}-乙`];
  const billA = await createBill(api, await createStudent(api, a), 4, false);
  const billB = await createBill(api, await createStudent(api, b), 4, false);
  await as(page, 'hq');

  await searchDashboard(page, prefix, 2);
  await expect(page.getByRole('button', { name: '批次列印' })).toHaveCount(0);
  // 表格較寬：捲到「狀態」欄時學生姓名欄會捲出畫面，因此在字幕註明列的順序
  const order = async () => {
    const first = (await row(page, prefix).first().innerText()).includes(a) ? '甲' : '乙';
    return `第 1 列${first}生、第 2 列${first === '甲' ? '乙' : '甲'}生`;
  };
  await reveal(await cellByHeader(page, a, '狀態'));
  await shot(page, 'TC_4.0-6', 1, `繳費儀表板：未勾選任何繳費單時不顯示「批次列印」按鈕（UC-02 例外 4a 以此方式防止；${await order()}）`, {
    replaces: 'manual/M-04.png',
  });

  await row(page, a).getByRole('checkbox').check();
  await page.getByRole('button', { name: '批次列印' }).click();
  const receipt = page.waitForEvent('download');
  await page.getByRole('button', { name: '列印收據' }).click();
  const receiptFile = (await receipt).suggestedFilename();
  await expect
    .poll(async () => (await api.ok<{ status: string }>('GET', `/api/bills/${billA}`)).status)
    .toBe('已繳費');

  await searchDashboard(page, prefix, 2);
  await row(page, b).getByRole('button', { name: '列印', exact: true }).click();
  const fee = page.waitForEvent('download');
  await page.getByRole('button', { name: '列印繳費單' }).click();
  const feeFile = (await fee).suggestedFilename();
  expect((await api.ok<{ status: string }>('GET', `/api/bills/${billB}`)).status).toBe('未繳費');

  await searchDashboard(page, prefix, 2);
  await expect(await cellByHeader(page, a, '狀態')).toHaveText('已繳費');
  const statusB = await cellByHeader(page, b, '狀態');
  await expect(statusB).toHaveText('未繳費');
  await reveal(statusB);
  await shot(
    page,
    'TC_4.0-6',
    2,
    `甲生勾選後「批次列印→列印收據」改為已繳費；乙生「列印→列印繳費單」仍為未繳費（${await order()}；下載：${receiptFile}、${feeFile}）`,
    { replaces: 'manual/M-03.png' },
  );
});

test('TC_4.0-8 學生課表（沒有課程）', async ({ page }) => {
  const { api } = await hq();
  const name = `測試-無課${randomSuffix()}`;
  const studentId = await createStudent(api, name);
  await as(page, 'hq');
  await page.goto(`/students/${studentId}/schedules`);
  await page.getByRole('button', { name: '列表', exact: true }).click();
  await expect(page.getByText('目前尚無課表資料').filter({ visible: true }).first()).toBeVisible();
  await shot(page, 'TC_4.0-8', 1, `學生「${name}」沒有任何課程：課表列表檢視顯示「目前尚無課表資料」（UC-13 例外 2a）`, {
    replaces: 'manual/M-13.png',
  });
});

test('TC_5.0-1 新增課程與排課額度檢查', async ({ page }) => {
  const { api } = await hq();
  const name = `測試-排課${randomSuffix()}`;
  const studentId = await createStudent(api, name);
  await createBill(api, studentId, 2, true); // 可排 3 小時
  const teacher = await createTeacher(api);
  const today = isoDate(new Date());
  await as(page, 'hq');

  await createCourse(page, name, teacher.name, today, '08:00', '09:30');
  await expect(page).toHaveURL(/\/courses(\?|$)/);
  await page.getByRole('button', { name: '列表' }).click();
  await expect(row(page, teacher.name)).toHaveCount(1);
  await expect(row(page, teacher.name)).toContainText('08:00');
  await shot(page, 'TC_5.0-1', 1, `課程查詢（列表檢視）：剛排的 ${today} 08:00～09:30 國文課（老師 ${teacher.name}）`, { replaces: 'courses-1440.png' });

  const rejected = page.waitForResponse((r) => r.url().endsWith('/api/course') && r.request().method() === 'POST');
  await createCourse(page, name, teacher.name, today, '10:00', '12:00');
  expect((await rejected).status()).toBe(400);
  await expect(page.getByText(/額度不足/)).toBeVisible();
  await reveal(page.getByText(/額度不足/), 'center');
  await shot(page, 'TC_5.0-1', 2, '再排 2 小時的課（只剩 1.5 小時可排）：被拒並顯示「已付款課程額度不足」', { replaces: 'courses-1440.png' });
});

test('TC_5.0-4 課程點名', async ({ page }) => {
  const { api } = await hq();
  const name = `測試-點名${randomSuffix()}`;
  const studentId = await createStudent(api, name);
  await createBill(api, studentId, 2, true);
  const teacher = await createTeacher(api);
  await as(page, 'hq');
  await createCourse(page, name, teacher.name, isoDate(new Date()), '08:00', '09:30');
  await expect(page).toHaveURL(/\/courses(\?|$)/);

  await page
    .getByRole('button')
    .filter({ has: page.getByRole('cell', { name, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: '0800-0930' }) })
    .click();
  await page.getByRole('button', { name: '點名' }).click();
  for (const status of await page.getByLabel('出席狀況').all()) {
    await status.selectOption('出席');
  }
  for (const hours of await page.getByLabel('時數').all()) {
    await hours.fill('1.5');
  }
  await shot(page, 'TC_5.0-4', 1, '點名：出席狀況選「出席」、時數 1.5，準備儲存');
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/course/attendance'));
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await saved).status()).toBe(200);

  await newestStudentsFirst(page);
  await expect(await remainingCell(page, name)).toHaveText('1.5');
  await shot(page, 'TC_5.0-4', 2, `點名儲存後，學生「${name}」的剩餘課堂由 3 扣為 1.5`);
});

test('TC_5.0-6 由課表模板產生課程', async ({ page }) => {
  const { api } = await hq();
  const dept = await createDept(api, `E2E模板分部-${randomSuffix()}`);
  const account = await createAccount(api, await createRole(api, BRANCH_PERMISSIONS), dept, 'e2e-tctpl');
  const branch = new Api(await login(account.account, account.password));
  const student = `測試-模板${randomSuffix()}`;
  const studentId = await createStudent(api, student, dept);
  await createBill(api, studentId, 2, true);
  const teacher = await createTeacher(api);
  const today = new Date();
  const end = new Date(today.getTime() + 6 * 86_400_000);
  const template = `測試-模板${randomSuffix()}`;

  await loginMasked(page, account.account, account.password);
  await page.goto('/course-templates/new');
  await page.getByPlaceholder('請輸入模板名稱').fill(template);
  await pickDate(page, '請選擇開始日期', today);
  await pickDate(page, '請選擇結束日期', end);
  const saved = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/template' && r.request().method() === 'POST');
  await page.getByRole('button', { name: '儲存' }).click();
  expect((await saved).status()).toBe(200);

  const templates = await branch.ok<{ content: { id: string; name: string }[] }>(
    'GET',
    `/api/template?name=${encodeURIComponent(template)}&page=0&size=10`,
  );
  const templateId = templates.content.find((t) => t.name === template)!.id;
  await branch.ok('POST', '/api/template/curriculum', {
    templateId,
    subjectId: await selectionId(branch, '/api/subjects/selections', '國文'),
    teachingMethodId: await selectionId(branch, '/api/teaching-methods/selections', '一對一'),
    week: ((today.getDay() + 6) % 7) + 1,
    startTime: '18:00',
    endTime: '19:30',
    teacherId: teacher.id,
    studentIdList: [studentId],
  });

  await page.goto('/course-templates');
  await row(page, template).getByRole('button', { name: '建立課程' }).click();
  const weeks = page.getByRole('list', { name: '可建立課程的週次' });
  await weeks.getByRole('button').filter({ hasText: '預計建立 1 堂' }).first().click();
  const generated = page.waitForResponse((r) => r.url().endsWith(`/api/template/${templateId}/generate`));
  await page.getByRole('button', { name: /建立選取的 1 週/ }).click();
  expect((await generated).status()).toBe(200);

  await page.goto(`/students/${studentId}/schedules`);
  const iso = isoDate(today);
  const course = page
    .getByRole('row')
    .filter({ has: page.getByRole('cell', { name: iso, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: teacher.name, exact: true }) });
  await expect(course).toHaveCount(1);
  await expect(course).toContainText('18:00');
  await shot(page, 'TC_5.0-6', 1, `由課表模板「${template}」建立第 1 週後，學生課表出現 ${iso} 18:00～19:30 的國文課`);
});

test('TC_6.0-1 繳費狀況查詢與到期統計', async ({ page }) => {
  const { api } = await hq();
  const prefix = `測試-儀表板${randomSuffix()}`;
  const ids: string[] = [];
  for (const [i, paid] of [false, false, false, true].entries()) {
    const studentId = await createStudent(api, `${prefix}-${i + 1}`);
    ids.push(await createBill(api, studentId, 4, paid));
  }
  // 系統沒有修改繳費期限的 API：以本機測試資料庫調整第 2 張為「2 天後到期」、第 3 張為「已過期 1 天」
  const adjusted = adjustDeadlines([
    [ids[1], 2],
    [ids[2], -1],
  ]);
  await as(page, 'hq');
  await page.goto('/payment-dashboard');
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await page.getByPlaceholder('輸入學生姓名').fill(prefix);
  await page.getByRole('button', { name: '搜尋' }).click();
  await expect(row(page, prefix)).toHaveCount(4);
  await collapseFilter(page);
  const soon = page.locator('.metric-card--soon .metric-card__value');
  const overdue = page.locator('.metric-card--overdue .metric-card__value');
  if (adjusted) {
    await expect(soon).not.toHaveText('0');
    await expect(overdue).not.toHaveText('0');
  }
  await shot(
    page,
    'TC_6.0-1',
    1,
    `繳費儀表板：上方為尚未繳費／即將到期／已到期／已繳費統計，下方以學生「${prefix}」查詢列出 4 張繳費單`,
    {
      replaces: 'payment-dashboard-1440.png',
      note: adjusted
        ? '第 2 張的繳費期限以 SQL 調整為 2 天後、第 3 張為 1 天前（系統沒有修改期限的 API），其餘為預設 7 天後與已繳費'
        : '未設定 XP_E2E_PG_DB，沒有調整繳費期限：到期統計可能為 0',
    },
  );
});

test('TC_6.0-4 通知家長', async ({ browser }) => {
  const { api } = await hq();
  const student = `測試-家長通知${randomSuffix()}`;
  const studentId = await createStudent(api, student, process.env.XP_E2E_BRANCH_DEPT_ID);
  const billId = await createBill(api, studentId, 4, false);
  await api.ok('POST', '/api/bills/message/department', { idList: [billId] }); // 總部已通知分部（BR-08 前提）

  const page = await branchPage(browser);
  await page.goto('/payment-dashboard');
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await page.getByPlaceholder('輸入學生姓名').fill(student);
  await page.getByRole('button', { name: '搜尋' }).click();
  await expect(row(page, student)).toHaveCount(1);
  await collapseFilter(page);
  await row(page, student).getByRole('button', { name: '通知家長' }).click();
  const dialog = page.getByRole('dialog', { name: '家長通知' });
  await expect(dialog.getByRole('textbox')).toHaveValue(/4/);
  await shot(page, 'TC_6.0-4', 1, '總部已通知分部後，分部按「通知家長」：顯示含堂數、學費與期限的家長訊息');

  const marked = page.waitForResponse((r) => r.url().endsWith('/api/bills/message/parents'));
  await dialog.getByRole('button', { name: '複製' }).click();
  expect((await marked).status()).toBe(200);
  await expect(dialog).toBeHidden();
  await expect(row(page, student)).toContainText('已通知');
  const notified = await cellByHeader(page, student, '家長通知');
  await expect(notified).toHaveText('已通知');
  await reveal(notified);
  const bill = await api.ok<{ parentNotified: boolean }>('GET', `/api/bills/${billId}`);
  expect(bill.parentNotified).toBe(true);
  await shot(page, 'TC_6.0-4', 2, '按「複製」後訊息已複製，該列「家長通知」改為「已通知」');
  await page.context().close();
});

test('TC_6.0-3 分部繳費通知（沒有任何通知）', async ({ page }) => {
  const { api } = await hq();
  const dept = await createDept(api, `E2E-空分部-${randomSuffix()}`);
  const account = await createAccount(api, await createRole(api, BRANCH_PERMISSIONS), dept, 'e2e-tcempty');
  await loginMasked(page, account.account, account.password);
  await page.goto('/department-notifications');
  await expect(page.getByText('目前沒有分部繳費通知')).toBeVisible();
  await shot(page, 'TC_6.0-3', 1, '全新分部帳號開啟「分部繳費通知」：顯示「目前沒有分部繳費通知」（UC-17 例外 2b）', {
    replaces: 'manual/M-17.png',
  });
});

test('TC_6.0-5 總部帳號只能通知分部', async ({ page }) => {
  const { api } = await hq();
  const student = `測試-總部檢視${randomSuffix()}`;
  const studentId = await createStudent(api, student, process.env.XP_E2E_BRANCH_DEPT_ID);
  const billId = await createBill(api, studentId, 4, false);
  await api.ok('POST', '/api/bills/message/department', { idList: [billId] });
  await as(page, 'hq');
  await searchDashboard(page, student, 1);
  await expect(row(page, student).getByRole('button', { name: '通知分部' })).toBeVisible();
  await expect(row(page, student).getByRole('button', { name: '通知家長' })).toHaveCount(0);
  const notified = await cellByHeader(page, student, '分部通知');
  await expect(notified).toHaveText('已通知');
  await reveal(notified);
  await shot(
    page,
    'TC_6.0-5',
    1,
    '總部帳號查看已通知分部的繳費單：該列只有「通知分部」、沒有「通知家長」（家長通知由分部操作；複製失敗見 M-16b）',
    { replaces: 'manual/M-16.png' },
  );
});

test('TC_7.0-1 首頁營運統計（總部）', async ({ page }) => {
  await as(page, 'hq');
  const stats = page.getByRole('region', { name: '本月統計' });
  await expect(stats).toBeVisible();
  await expect(stats.getByRole('article').first()).toBeVisible();
  await expect(page.getByRole('region', { name: '近 12 個月趨勢' })).toBeVisible();
  await shot(page, 'TC_7.0-1', 1, '總部首頁：本月統計（學生新增、收益、已繳費、尚未繳費）與近 12 個月趨勢已載入');
});

test('TC_7.0-1 首頁待辦統計（分部）', async ({ browser }) => {
  const page = await branchPage(browser);
  await expect(page.getByRole('region', { name: '分部待辦統計' })).toBeVisible();
  await expect(page.getByRole('region', { name: '常用功能' })).toBeVisible();
  await shot(page, 'TC_7.0-1', 2, '分部首頁：待辦統計與常用功能已載入（沒有「載入中…」）', { replaces: 'manual/M-18.png' });
  await page.context().close();
});

test('TC_7.0-2 學年轉換手動執行', async ({ page }) => {
  const { api } = await hq();
  const dashboard = await api.ok<{ executedThisYear: boolean }>('GET', '/api/semester-transfer');
  test.skip(dashboard.executedThisYear, '本年度已執行過學年轉換：需要本年度尚未執行的資料庫');
  await createStudent(api, `測試-升級${randomSuffix()}`);

  await as(page, 'hq');
  await page.goto('/semester-transfer');
  await expect(page.getByRole('region', { name: '學年轉換狀態' })).toContainText('尚未執行');
  await page.getByRole('button', { name: '立即執行轉換' }).click();
  const triggered = page.waitForResponse((r) => r.url().endsWith('/api/semester-transfer/trigger'));
  await page.getByRole('button', { name: '確認執行' }).click();
  expect((await triggered).status()).toBe(200);
  await expect(page.getByText(/轉換完成，共更新 \d+ 位學生的年級/)).toBeVisible();
  await shot(page, 'TC_7.0-2', 1, '總部按「立即執行轉換」→「確認執行」：顯示轉換完成與更新的學生人數', { replaces: 'semester-transfer-1440.png' });

  await page.reload();
  await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
  await expect(page.getByText('本年度已完成轉換，為避免重複升級，系統已停用手動執行。')).toBeVisible();
  const again = await api.post('/api/semester-transfer/trigger', {});
  expect(again.status).toBe(400);
  expect(again.body.message).toContain('本年度已執行過');
  await shot(page, 'TC_7.0-2', 2, `再執行一次：按鈕停用並提示已完成；直接呼叫 API 也被拒（HTTP 400「${again.body.message}」）`, {
    replaces: 'semester-transfer-1440.png',
  });
});

/** 分部帳號用另一個 context（各自的登入狀態），同樣加上字幕。 */
async function branchPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await installCaption(context);
  const page = await context.newPage();
  await as(page, 'branch');
  return page;
}

/** 某一列在指定欄位的儲存格（依欄位標題找欄位位置）。 */
async function cellByHeader(page: Page, rowText: string, header: string) {
  await expect(row(page, rowText)).toHaveCount(1);
  const headers = (await page.getByRole('columnheader').allInnerTexts()).map((h) => h.trim());
  const index = headers.indexOf(header);
  expect(index, `列表要有「${header}」欄`).toBeGreaterThanOrEqual(0);
  return row(page, rowText).getByRole('cell').nth(index);
}

/** 學生列表中該生的「剩餘課堂」儲存格。 */
function remainingCell(page: Page, name: string) {
  return cellByHeader(page, name, '剩餘課堂');
}

async function createCourse(page: Page, student: string, teacher: string, date: string, start: string, end: string) {
  await page.goto('/courses/new');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學科目' }), '國文');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學方式' }), '一對一');
  await page.getByRole('combobox', { name: '請選擇學生' }).click();
  await page.getByRole('option', { name: student, exact: true }).click();
  await page.keyboard.press('Escape');
  await field(page, '日期').fill(date);
  await field(page, '開始時間').fill(start);
  await field(page, '結束時間').fill(end);
  await choose(page, page.getByRole('combobox', { name: '請選擇老師' }), teacher);
  await page.getByRole('button', { name: '儲存' }).click();
}

/** 唯讀的 PrimeNG 日期選擇器：開啟後切換到目標月份並點選日期（同 E2E-04）。 */
async function pickDate(page: Page, placeholder: string, date: Date): Promise<void> {
  const months = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
  const month = months[date.getMonth()];
  await page.getByRole('combobox', { name: placeholder }).click();
  const picker = page.getByRole('dialog', { name: '選擇日期' }).last();
  await expect(picker.getByRole('button', { name: String(date.getFullYear()) })).toBeVisible();
  const cell = picker.getByRole('gridcell', { name: new RegExp(`, ${month} ${date.getDate()}, ${date.getFullYear()}$`) });
  for (let i = 0; i < 2 && (await picker.getByRole('button', { name: month, exact: true }).count()) === 0; i++) {
    await picker.getByRole('button', { name: '下一個月' }).click();
  }
  await cell.click();
}

/**
 * 以本機測試資料庫調整繳費期限（天數相對於現在，本機時間）。只在設定 XP_E2E_PG_DB 時執行；
 * 容器名稱必須以 xp-test 開頭。回傳是否有調整。
 */
function adjustDeadlines(changes: [string, number][]): boolean {
  const db = process.env.XP_E2E_PG_DB;
  const container = process.env.XP_E2E_PG_CONTAINER ?? 'xp-test-postgres';
  const user = process.env.XP_E2E_PG_USER ?? 'xp_test';
  if (!db || !container.startsWith('xp-test')) return false;
  const local = (days: number) => {
    const d = new Date(Date.now() + days * 86_400_000);
    return `${isoDate(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`;
  };
  for (const [id, days] of changes) {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('不合法的繳費單 ID');
    execFileSync('docker', ['exec', container, 'psql', '-U', user, '-d', db, '-Atc',
      `update bill set payment_deadline = '${local(days)}' where id = '${id}'`]);
  }
  return true;
}

