import { Browser, BrowserContext, Locator, Page, expect, test } from '@playwright/test';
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
  randomPassword,
  randomSuffix,
  selectionId,
} from '../support/api';
import { BRANCH_PERMISSIONS } from '../support/permissions';
import { choose, credentials, field, type Role } from '../support/ui';
import { caption, installCaption, isoDate, loginMasked } from '../support/video';

/**
 * F 文件第 1.1 節功能測試個案（TC_m.0-n）之「步驟畫面」截圖：每個測試步驟至少一張，一次拍完、可重拍。
 * - 每張截圖對應個案之一個步驟（檔名 <TC>-s<步驟>[b].png），F 依 raw/tc-screenshots.json 把圖放在該步驟下。
 * - 先以 API 建好前置資料，等目標元素出現（expect）才截圖，不用固定秒數等待；截圖前確認畫面上沒有「載入中…」。
 * - 1440×900、chromium、只截視窗範圍。畫面上方之深色字幕是測試加上的說明（【TC 編號 步驟 n】＋畫面內容），不是系統畫面。
 * - 測試帳號、密碼皆為本次隨機產生，只在記憶體；助理表單之密碼欄截圖前另以遮罩蓋住。
 * - TC_6.0-1、TC_7.0-2 需要調整繳費期限：系統沒有修改期限之 API，設定 XP_E2E_PG_DB 時以 docker exec 在本機測試資料庫調整。
 * - TC_7.0-3、TC_7.0-4 學年轉換每年只能成功一次：需要本年度尚未執行之資料庫，否則該案略過。
 *
 * 執行：npx playwright test e2e/specs/tc-screenshots.e2e.ts --project=chromium --workers=1
 * 輸出：docs/quality/test-results/screenshots/tc/<TC>-s<步驟>.png；清單 docs/quality/test-results/raw/tc-screenshots.json
 */
const OUT = 'docs/quality/test-results/screenshots/tc';
const RESULT = 'docs/quality/test-results/raw/tc-screenshots.json';
type Shot = {
  tc: string;
  step: number;
  file: string;
  content: string;
  note?: string;
  takenAt: string;
};
const shots: Shot[] = [];

test.skip(({ browserName }) => browserName !== 'chromium', '截圖只在 chromium 執行');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await installCaption(page.context());
});

test.afterAll(() => {
  const existing: Shot[] = existsSync(RESULT) ? JSON.parse(readFileSync(RESULT, 'utf8')) : [];
  const merged = new Map(
    existing.filter((s) => existsSync(s.file) && 'step' in s).map((s) => [s.file, s]),
  );
  for (const s of shots) merged.set(s.file, s);
  mkdirSync('docs/quality/test-results/raw', { recursive: true });
  const sorted = [...merged.values()].sort((a, b) =>
    a.file.localeCompare(b.file, 'en', { numeric: true }),
  );
  writeFileSync(RESULT, JSON.stringify(sorted, null, 2));
});

/** 加上說明字幕、確認沒有「載入中…」後截圖。step 為個案之步驟編號；同一步驟第二張以 part='b' 區分。 */
async function shot(
  page: Page,
  tc: string,
  step: number,
  content: string,
  extra: { part?: string; note?: string } = {},
) {
  const text = `【${tc} 步驟 ${step}】${content}`;
  await caption(page, text);
  await expect(page.locator('#__xp_caption')).toHaveText(text);
  await expect(page.locator('body').getByText(/載入中(…|\.\.\.)/)).toHaveCount(0);
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) => a.playState !== 'running' || a.effect?.getComputedTiming().endTime === Infinity,
      ),
  );
  mkdirSync(OUT, { recursive: true });
  const file = `${OUT}/${tc}-s${step}${extra.part ?? ''}.png`;
  await page.screenshot({ path: file });
  shots.push({
    tc,
    step,
    file,
    content,
    ...(extra.note ? { note: extra.note } : {}),
    takenAt: new Date().toISOString(),
  });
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
      roleId: String(
        JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).role,
      ),
    };
  }
  return hqCache;
}

function row(page: Page, text: string) {
  return page.getByRole('row').filter({ hasText: text });
}

async function collapseFilter(page: Page): Promise<void> {
  await page.getByRole('button', { name: '收合', exact: true }).click();
  await expect(page.getByRole('button', { name: '展開', exact: true })).toBeVisible();
}

async function searchDashboard(page: Page, text: string, count: number): Promise<void> {
  await page.goto('/payment-dashboard');
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await page.getByPlaceholder('輸入學生姓名').fill(text);
  await page.getByRole('button', { name: '搜尋' }).click();
  await expect(row(page, text)).toHaveCount(count);
  await collapseFilter(page);
}

async function reveal(target: Locator, block: ScrollLogicalPosition = 'nearest'): Promise<void> {
  await target.evaluate((el, b) => el.scrollIntoView({ block: b, inline: 'center' }), block);
}

/** 查詢頁改為依建立時間新到舊排序，讓剛建立的資料出現在第 1 頁。 */
async function newestFirst(page: Page, url: string, api: string): Promise<void> {
  await page.goto(url);
  const listed = page.waitForResponse((r) => r.url().includes(api) && r.url().includes('DESC'));
  await page.getByRole('combobox', { name: '建立時間（舊→新）' }).click();
  await page.getByRole('option', { name: '建立時間（新→舊）' }).click();
  await listed;
}

async function newestStudentsFirst(page: Page): Promise<void> {
  await newestFirst(page, '/students', '/api/students?');
}

/** 點「儲存」並等待指定 API 回應被拒，回傳後端訊息，並確認畫面顯示該訊息。 */
async function saveRejected(
  page: Page,
  path: RegExp,
  method: string,
  status = 400,
): Promise<string> {
  const res = page.waitForResponse(
    (r) => path.test(new URL(r.url()).pathname) && r.request().method() === method,
  );
  await page.getByRole('button', { name: '儲存' }).last().click();
  const response = await res;
  expect(response.status()).toBe(status);
  const message = String((await response.json()).message ?? '');
  expect(message).not.toBe('');
  const shown = page.getByText(message, { exact: false }).first();
  await expect(shown).toBeVisible();
  await reveal(shown, 'center');
  return message;
}

/** 點「儲存」後確認沒有送出 POST，且畫面顯示指定之提示。 */
async function saveBlocked(page: Page, path: string, hint: string | RegExp): Promise<void> {
  const posted: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === path && r.method() === 'POST') posted.push(r.url());
  });
  await page.getByRole('button', { name: '儲存' }).last().click();
  const shown = page.getByText(hint).first();
  await expect(shown).toBeVisible();
  await reveal(shown, 'center');
  expect(posted).toHaveLength(0);
}

/** 截圖前以遮罩蓋住助理表單之密碼欄（密碼欄已為遮蔽輸入，此遮罩再避免切換顯示時露出）。 */
async function maskPassword(page: Page): Promise<void> {
  await page.getByPlaceholder('輸入密碼').evaluate((el) => {
    const r = el.getBoundingClientRect();
    const mask = document.createElement('div');
    mask.textContent = '密碼已遮蔽';
    mask.style.cssText =
      `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:2147483646;` +
      'background:#374151;color:#fff;display:flex;align-items:center;justify-content:center;border-radius:6px;font:600 14px sans-serif';
    document.body.appendChild(mask);
  });
}

/** 另開一個 context 以指定帳號登入（分部或測試自建帳號），同樣加上字幕。 */
async function pageFor(
  browser: Browser,
  who: Role | { account: string; password: string },
  init?: () => void,
): Promise<Page> {
  const context: BrowserContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await installCaption(context);
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  if (typeof who === 'string') await as(page, who);
  else await loginMasked(page, who.account, who.password);
  return page;
}

async function newBranch(name: string) {
  const { api } = await hq();
  const dept = await createDept(api, `${name}-${randomSuffix()}`);
  const account = await createAccount(
    api,
    await createRole(api, BRANCH_PERMISSIONS),
    dept,
    'e2e-tcbr',
  );
  return { dept, account, api: new Api(await login(account.account, account.password)) };
}

/** 以 API 建立一堂國文一對一課程。 */
async function apiCourse(
  api: Api,
  studentId: string,
  teacherId: string,
  date: string,
  start: string,
  end: string,
) {
  await api.ok('POST', '/api/course', {
    type: 'others',
    subjectId: await selectionId(api, '/api/subjects/selections', '國文'),
    teachingMethodId: await selectionId(api, '/api/teaching-methods/selections', '一對一'),
    date,
    startTime: start,
    endTime: end,
    comment: '測試-截圖',
    teacherId,
    studentIdList: [studentId],
  });
}

async function choosePrice(page: Page) {
  await choose(page, page.getByRole('combobox', { name: '請選擇科目' }), '國文');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學方式' }), '一對一');
}

async function chooseLevel(page: Page) {
  await page.getByRole('combobox', { name: '請選擇師資別' }).click();
  await page.getByRole('option').filter({ hasText: /x\s*1/ }).first().click();
}

// ───────────────────────── TC_1.0 帳號與權限 ─────────────────────────

test('TC_1.0-1 登入與登出', async ({ page }) => {
  await as(page, 'hq');
  await expect(page.getByRole('heading', { name: '首頁', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: '使用者選單' }).click();
  await expect(page.getByRole('menuitem', { name: '登出' })).toBeVisible();
  await shot(
    page,
    'TC_1.0-1',
    1,
    '總部帳號登入後進入首頁，右上角顯示使用者名稱（已展開使用者選單）',
  );

  await page.getByRole('menuitem', { name: '登出' }).click();
  await expect(page).toHaveURL(/\/login/);
  await shot(page, 'TC_1.0-1', 2, '按「登出」後回到登入畫面');

  await page.goto('/students');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('button', { name: '登入' })).toBeVisible();
  await shot(page, 'TC_1.0-1', 3, '登出後直接輸入學生查詢頁網址（/students），仍被導回登入畫面');
});

test('TC_1.0-2 密碼錯誤或未輸入', async ({ page }) => {
  const { api, roleId } = await hq();
  const victim = await createAccount(api, roleId, HQ_DEPT_ID, 'e2e-tcwrong');
  await page.goto('/login');
  await page.getByLabel('帳號').fill(victim.account);
  const secret = page.getByLabel('密碼');
  await expect(secret).toHaveAttribute('type', 'password');
  await secret.fill('E2E-wrong-1');
  const res = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
  await page.getByRole('button', { name: '登入' }).click();
  expect((await res).status()).toBe(401);
  await expect(page.getByText('登入失敗，請確認帳號或密碼是否正確').first()).toBeVisible();
  await shot(
    page,
    'TC_1.0-2',
    1,
    '輸入錯誤密碼：顯示「登入失敗，請確認帳號或密碼是否正確」，留在登入畫面',
  );

  await page.goto('/login');
  await page.getByRole('button', { name: '登入' }).click();
  await expect(page.getByText('請輸入帳號與密碼').first()).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  await shot(
    page,
    'TC_1.0-2',
    2,
    '帳號與密碼皆未輸入即按「登入」：顯示「請輸入帳號與密碼」，沒有送出',
  );
});

test('TC_1.0-3 連續失敗 5 次鎖定', async ({ page, browser }) => {
  const { api, roleId } = await hq();
  const attempt = async (p: Page, account: string, password: string) => {
    await p.getByLabel('帳號').fill(account);
    await p.getByLabel('密碼').fill(password);
    const res = p.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
    await p.getByRole('button', { name: '登入' }).click();
    return res;
  };
  const four = await createAccount(api, roleId, HQ_DEPT_ID, 'e2e-tcfour');
  await page.goto('/login');
  for (let i = 1; i <= 4; i++)
    expect((await attempt(page, four.account, `E2E-wrong-${i}`)).status()).toBe(401);
  expect((await attempt(page, four.account, four.password)).status()).toBe(200);
  await expect(page.getByRole('heading', { name: '首頁', level: 1 })).toBeVisible();
  await shot(page, 'TC_1.0-3', 1, '連續輸入錯誤密碼 4 次後輸入正確密碼：登入成功，進入首頁');

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await installCaption(context);
  const p2 = await context.newPage();
  const victim = await createAccount(api, roleId, HQ_DEPT_ID, 'e2e-tclock');
  await p2.goto('/login');
  await expect(p2.getByLabel('密碼')).toHaveAttribute('type', 'password');
  for (let i = 1; i <= 5; i++)
    expect((await attempt(p2, victim.account, `E2E-wrong-${i}`)).status()).toBe(401);
  await expect(p2.getByText('登入失敗，請確認帳號或密碼是否正確').first()).toBeVisible();
  await shot(p2, 'TC_1.0-3', 2, '另一帳號連續輸入錯誤密碼 5 次：每次皆顯示登入失敗');

  const locked = await attempt(p2, victim.account, victim.password);
  expect(locked.status()).toBe(401);
  const message = String((await locked.json()).message ?? '');
  expect(message).toContain('次數過多');
  await expect(p2).toHaveURL(/\/login/);
  await shot(
    p2,
    'TC_1.0-3',
    3,
    `第 6 次輸入正確密碼仍被拒，留在登入畫面（後端 401「${message}」）`,
    {
      note: '畫面只顯示一般之登入失敗訊息，沒有顯示鎖定原因（Q-24）',
    },
  );
  await context.close();
});

test('TC_1.0-4 新增助理帳號', async ({ page, browser }) => {
  const account = `e2e-asst-${randomSuffix()}`;
  const password = randomPassword();
  const name = `測試-助理${randomSuffix()}`;
  await as(page, 'hq');
  await page.goto('/assistants');
  await page.getByRole('button', { name: /新增/ }).first().click();
  await expect(page).toHaveURL(/\/assistants\/new/);
  await expect(page.getByPlaceholder('輸入帳號')).toBeVisible();
  await shot(page, 'TC_1.0-4', 1, '於「助理查詢」按「新增」：顯示新增助理表單');

  await page.getByPlaceholder('輸入姓名').fill(name);
  await page.getByPlaceholder('輸入帳號').fill(account);
  await page.getByPlaceholder('輸入密碼').fill(password);
  await choose(page, field(page, '分部選擇'), '總部');
  await choose(page, field(page, '角色'), '系統管理員');
  const saved = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/users' && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await saved).status()).toBe(200);
  await newestFirst(page, '/assistants', '/api/users');
  await expect(row(page, account)).toHaveCount(1);
  await shot(
    page,
    'TC_1.0-4',
    2,
    `輸入姓名、帳號、密碼並選擇分部與角色後儲存：助理列表出現「${name}」（帳號 ${account}）`,
  );

  const fresh = await pageFor(browser, { account, password });
  await expect(fresh.getByRole('heading', { name: '首頁', level: 1 })).toBeVisible();
  await shot(fresh, 'TC_1.0-4', 3, `登出後以新帳號 ${account} 登入：登入成功，進入首頁`);
  await fresh.context().close();
});

test('TC_1.0-5 新增助理必填未填', async ({ page }) => {
  await as(page, 'hq');
  await page.goto('/assistants/new');
  await expect(page.getByPlaceholder('輸入帳號')).toBeVisible();
  await saveBlocked(page, '/api/users', '請確認必填欄位是否完整');
  await shot(
    page,
    'TC_1.0-5',
    1,
    '不填任何欄位按「儲存」：顯示「請確認必填欄位是否完整」，沒有建立帳號',
  );
});

test('TC_1.0-6 新增助理帳號重複', async ({ page }) => {
  const { api, roleId } = await hq();
  const existing = await createAccount(api, roleId, HQ_DEPT_ID, 'e2e-tcdup');
  await as(page, 'hq');
  await page.goto('/assistants/new');
  await page.getByPlaceholder('輸入姓名').fill(`測試-助理${randomSuffix()}`);
  await page.getByPlaceholder('輸入帳號').fill(existing.account);
  await page.getByPlaceholder('輸入密碼').fill(randomPassword());
  await choose(page, field(page, '分部選擇'), '總部');
  await choose(page, field(page, '角色'), '系統管理員');
  const message = await saveRejected(page, /^\/api\/users$/, 'POST', 409);
  await maskPassword(page);
  await shot(
    page,
    'TC_1.0-6',
    1,
    `輸入已存在之帳號 ${existing.account}：顯示「${message}」，沒有建立第二個同帳號使用者（密碼已遮蔽）`,
  );
});

test('TC_1.0-7 分部不可進入總部功能', async ({ page }) => {
  await as(page, 'branch');
  const pages: [string, string][] = [
    ['/semester-transfer', '學年轉換設定頁'],
    ['/assistants', '助理查詢頁'],
    ['/departments', '分部查詢頁'],
  ];
  for (const [i, [url, label]] of pages.entries()) {
    await page.goto(url);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: '首頁', level: 1 })).toBeVisible();
    await shot(
      page,
      'TC_1.0-7',
      i + 1,
      `分部帳號直接輸入${label}之網址（${url}）：被導回首頁，不顯示總部資料`,
    );
  }
});

// ───────────────────────── TC_2.0 主檔維護 ─────────────────────────

test('TC_2.0-1 新增學校、科目與年級', async ({ page }) => {
  const sfx = randomSuffix();
  await as(page, 'hq');
  const save = async (path: string) => {
    const saved = page.waitForResponse(
      (r) => new URL(r.url()).pathname === path && r.request().method() === 'POST',
    );
    await page.getByRole('button', { name: '儲存' }).last().click();
    expect((await saved).status()).toBe(200);
  };

  const school = `0測試學校${sfx}`;
  await page.goto('/schools/new');
  await page.getByPlaceholder('輸入學校名稱').fill(school);
  await page.getByPlaceholder('請輸入地址').fill('測試市測試路 1 號');
  await save('/api/schools');
  await expect(row(page, school)).toHaveCount(1);
  await shot(page, 'TC_2.0-1', 1, `新增學校「${school}」後，學校列表出現該學校`);

  const subject = `0測試科目${sfx}`;
  await page.goto('/subjects/new');
  await page.getByPlaceholder('輸入科目名稱').fill(subject);
  await save('/api/subjects');
  await page.goto('/subjects');
  await expect(row(page, subject)).toHaveCount(1);
  await shot(page, 'TC_2.0-1', 2, `新增科目「${subject}」後，科目列表出現該科目`);

  const grade = `0測試年級${sfx}`;
  await page.goto('/grades/new');
  await page.getByPlaceholder('輸入年級名稱').fill(grade);
  await page
    .getByRole('spinbutton', { name: '升級排序' })
    .fill(String(1000 + Math.floor(Math.random() * 8000)));
  await save('/api/grades');
  await page.goto('/students/new');
  await field(page, '年級').click();
  await expect(page.getByRole('option', { name: grade, exact: true })).toBeVisible();
  await shot(page, 'TC_2.0-1', 3, `新增年級「${grade}」後，新增學生之年級選單可選取該年級`);
});

test('TC_2.0-2 新增學校必填未填', async ({ page }) => {
  await as(page, 'hq');
  await page.goto('/schools/new');
  await expect(page.getByText('主檔維護 - 新增學校').first()).toBeVisible();
  await saveBlocked(page, '/api/schools', '請先完成必填欄位（學校名稱、學校地址）。');
  await shot(
    page,
    'TC_2.0-2',
    1,
    '不填任何欄位按「儲存」：提示必填欄位，沒有建立；頁面標題為「主檔維護 - 新增學校」',
  );
});

test('TC_2.0-3 年級升級排序重複', async ({ page }) => {
  await as(page, 'hq');
  const order = 1000 + Math.floor(Math.random() * 8000);
  await page.goto('/grades/new');
  await page.getByPlaceholder('輸入年級名稱').fill(`測試-年級${randomSuffix()}`);
  await page.getByRole('spinbutton', { name: '升級排序' }).fill(String(order));
  const first = page.waitForResponse(
    (r) => r.url().endsWith('/api/grades') && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await first).status()).toBe(200);

  await page.goto('/grades/new');
  await page.getByPlaceholder('輸入年級名稱').fill(`測試-年級${randomSuffix()}`);
  await page.getByRole('spinbutton', { name: '升級排序' }).fill(String(order));
  const message = await saveRejected(page, /^\/api\/grades$/, 'POST');
  await shot(
    page,
    'TC_2.0-3',
    1,
    `升級排序輸入既有年級已使用之 ${order}：顯示「${message}」，沒有建立`,
  );
});

test('TC_2.0-4 新增分部', async ({ page }) => {
  await as(page, 'hq');
  const dept = `0測試分部${randomSuffix()}`;
  await page.goto('/departments/new');
  await page.getByPlaceholder('輸入分部名稱').fill(dept);
  await saveBlocked(page, '/api/depts', /請先完成必填欄位（分部名稱、新增時需選擇上層分部）/);
  await shot(page, 'TC_2.0-4', 1, '未選上層分部即儲存：提示上層分部為必填，沒有送出');

  await choose(page, page.getByRole('combobox', { name: '請選擇可管理的上層分部' }), '總部');
  const saved = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/depts' && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await saved).status()).toBe(200);
  await expect(page).toHaveURL(/\/departments(\?|$)/);
  await expect(row(page, dept)).toHaveCount(1);
  await shot(page, 'TC_2.0-4', 2, `選擇上層分部「總部」後儲存：分部列表出現「${dept}」`);
});

test('TC_2.0-5 建立學費版本與調整單價', async ({ page }) => {
  const version = `測試-版本${randomSuffix()}`;
  const effective = new Date(Date.now() + (400 + Math.floor(Math.random() * 3000)) * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await as(page, 'hq');
  await page.goto('/tuition-drafts/new');
  await page.getByPlaceholder('例如：預設計費版本、2027 學年度版本').fill(version);
  await field(page, '生效日期').fill(effective);
  const saved = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === '/api/tuition-fee-versions' && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await saved).status()).toBe(200);
  await expect(page).toHaveURL(/\/tuition-drafts\/[^/]+\/content/);
  const table = page.getByRole('table', { name: 'PS1 學費工作底稿' });
  await expect(table).toBeVisible();
  await shot(
    page,
    'TC_2.0-5',
    1,
    `建立學費版本「${version}」（生效日 ${effective}）後，帶入單價表`,
  );

  const edit = table.locator('.fee-edit-button').first();
  const label = (await edit.getAttribute('aria-label')) ?? '';
  await edit.click();
  const dialog = page.getByRole('dialog', { name: '修改週一回初始價錢' });
  const input = dialog.locator('input[type="number"]').first();
  await expect(input).toBeEnabled();
  const fee = Number(await input.inputValue()) + 100;
  await input.fill(String(fee));
  await shot(page, 'TC_2.0-5', 2, `${label.replace(/^修改 /, '')}：週一回初始價錢改為 ${fee}`);
  const updated = page.waitForResponse(
    (r) => r.url().includes('/api/') && ['PUT', 'PATCH', 'POST'].includes(r.request().method()),
  );
  await dialog.getByRole('button', { name: '儲存' }).click();
  expect((await updated).status()).toBe(200);
  await expect(dialog).toBeHidden();
  await expect(table).toContainText(new RegExp(String(fee).replace(/\B(?=(\d{3})+(?!\d))/g, ',?')));
  await shot(page, 'TC_2.0-5', 2, `儲存後，單價表之週一回價錢更新為 ${fee}，其他回數依規則重算`, {
    part: 'b',
  });
});

test('TC_2.0-6 學費版本生效日期重複', async ({ page }) => {
  const effective = new Date(Date.now() + (400 + Math.floor(Math.random() * 3000)) * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await as(page, 'hq');
  await page.goto('/tuition-drafts/new');
  await page
    .getByPlaceholder('例如：預設計費版本、2027 學年度版本')
    .fill(`測試-版本${randomSuffix()}-1`);
  await field(page, '生效日期').fill(effective);
  const saved = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === '/api/tuition-fee-versions' && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await saved).status()).toBe(200);

  await page.goto('/tuition-drafts/new');
  await page
    .getByPlaceholder('例如：預設計費版本、2027 學年度版本')
    .fill(`測試-版本${randomSuffix()}-2`);
  await field(page, '生效日期').fill(effective);
  const message = await saveRejected(page, /^\/api\/tuition-fee-versions$/, 'POST');
  await shot(
    page,
    'TC_2.0-6',
    1,
    `再建立生效日期同為 ${effective} 之學費版本：被拒並顯示「${message}」`,
  );
});

// ───────────────────────── TC_3.0 老師管理 ─────────────────────────

/** 於新增老師表單填入必填欄位與銀行資料（銀行帳號 12 碼，系統規則為 10～14 碼純數字）。 */
async function fillTeacher(page: Page, name: string, nationalId: string): Promise<void> {
  await page.goto('/teachers/new');
  await page.getByPlaceholder('輸入姓名').fill(name);
  await choose(page, field(page, '老師級別'), '個別指導');
  await page.getByPlaceholder('輸入身分證字號').fill(nationalId);
  await page.getByPlaceholder('例如：0912345678').fill('0912345678');
  await field(page, '到職日').fill(isoDate(new Date(Date.now() + 30 * 86_400_000)));
  await page.getByPlaceholder('例如：822').fill('700');
  await page.getByPlaceholder('輸入銀行帳號').fill('000123456789');
}

test('TC_3.0-1 老師身分證字號重複', async ({ page }) => {
  const nationalId = `A1${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  const first = `測試-老師${randomSuffix()}`;
  const second = `測試-老師${randomSuffix()}`;
  await as(page, 'hq');

  await fillTeacher(page, first, nationalId);
  const created = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/teachers' && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await created).status()).toBe(200);
  await newestFirst(page, '/teachers', '/api/teachers');
  await expect(row(page, first)).toHaveCount(1);
  await shot(
    page,
    'TC_3.0-1',
    1,
    `新增老師「${first}」，身分證字號 ${nationalId}、銀行帳號 000123456789（12 碼）：儲存成功，老師列表出現該老師`,
  );

  await fillTeacher(page, second, nationalId);
  const message = await saveRejected(page, /^\/api\/teachers$/, 'POST');
  expect(message).toContain('身分證/居留證字號已存在');
  await shot(
    page,
    'TC_3.0-1',
    2,
    `再新增老師「${second}」，輸入相同之身分證字號 ${nationalId}：被拒並顯示「${message}」，不建立`,
  );
});

async function createRaiseRule(page: Page, teacher: string) {
  await page.goto('/raise-rules/new');
  await choose(page, field(page, '老師'), teacher);
  await choose(page, field(page, '科目'), '國文');
  await page.getByRole('spinbutton', { name: '輸入加薪金額' }).fill('137');
  const created = page.waitForResponse(
    (r) => r.url().endsWith('/api/raise-rules') && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await created).status()).toBe(200);
}

test('TC_3.0-2 設定加薪規則', async ({ page }) => {
  const { api } = await hq();
  const teacher = await createTeacher(api);
  await as(page, 'hq');
  await createRaiseRule(page, teacher.name);
  await newestFirst(page, '/raise-rules', '/api/raise-rules');
  await expect(row(page, teacher.name)).toHaveCount(1);
  await expect(row(page, teacher.name)).toContainText('137');
  await shot(
    page,
    'TC_3.0-2',
    1,
    `選擇老師「${teacher.name}」、科目國文、加薪 137 元後儲存：加薪規則列表出現該規則`,
  );
});

test('TC_3.0-3 加薪規則未輸入金額', async ({ page }) => {
  const { api } = await hq();
  const teacher = await createTeacher(api);
  await as(page, 'hq');
  await page.goto('/raise-rules/new');
  await choose(page, field(page, '老師'), teacher.name);
  await choose(page, field(page, '科目'), '國文');
  await saveBlocked(page, '/api/raise-rules', '請先完成必填欄位（加薪金額）。');
  await shot(
    page,
    'TC_3.0-3',
    1,
    '選好老師與科目、未輸入加薪金額即儲存：顯示「請先完成必填欄位（加薪金額）。」，沒有建立',
  );
});

test('TC_3.0-4 單堂時薪試算', async ({ page }) => {
  const { api } = await hq();
  const teacher = await createTeacher(api);
  const student = `測試-時薪${randomSuffix()}`;
  await createStudent(api, student);
  await as(page, 'hq');
  await createRaiseRule(page, teacher.name);
  await page.goto(`/teachers/${teacher.id}/wage`);
  await choose(page, page.getByRole('combobox', { name: '選擇科目' }), '國文');
  await choose(page, page.getByRole('combobox', { name: '選擇學生' }), student);
  await page.getByRole('button', { name: '計算時薪' }).click();
  const result = page.getByRole('region', { name: '時薪計算結果' });
  await expect(result).toBeVisible();
  await expect(result).toContainText(/\+(NT)?\$137(\.00)?/);
  await result.scrollIntoViewIfNeeded();
  await shot(
    page,
    'TC_3.0-4',
    1,
    '選擇國文與學生後試算：顯示基本費、適用之加薪（國文 +137）與合計',
  );
});

// ───────────────────────── TC_4.0 學生與繳費 ─────────────────────────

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
  await page.getByRole('button', { name: '儲存' }).first().click();
  await expect(page).toHaveURL(/\/students(\?|$)/);
  await newestStudentsFirst(page);
  await expect(row(page, name)).toHaveCount(1);
  await shot(
    page,
    'TC_4.0-1',
    1,
    `填寫姓名、生日、年級、學校、電話與聯絡人後儲存：學生列表出現「${name}」`,
  );

  const list = await api.ok<{ content: { id: string; name: string }[] }>(
    'GET',
    '/api/students?page=0&size=200&sortBy=createdAt&direction=DESC',
  );
  const id = list.content.find((s) => s.name === name)!.id;
  await page.goto(`/students/${id}`);
  await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(name);
  await expect(page.getByPlaceholder('輸入姓名')).toBeDisabled();
  await shot(page, 'TC_4.0-1', 2, '以檢視模式開啟：顯示輸入之資料，欄位不可編輯');

  await page.goto(`/students/${id}/edit`);
  await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(name);
  await page.getByPlaceholder('例如：0912345678').fill('0922333444');
  const updated = page.waitForResponse(
    (r) => r.url().endsWith(`/api/students/${id}`) && r.request().method() === 'PUT',
  );
  await page.getByRole('button', { name: '儲存' }).first().click();
  expect((await updated).status()).toBe(200);
  await page.goto(`/students/${id}`);
  await expect(page.getByPlaceholder('例如：0912345678')).toHaveValue('0922333444');
  await shot(
    page,
    'TC_4.0-1',
    3,
    '以修改模式把電話改為 0922333444 後儲存：再開啟時顯示更新後之電話',
  );
});

test('TC_4.0-2 新增學生必填未填', async ({ page }) => {
  await as(page, 'hq');
  await page.goto('/students/new');
  await expect(page.getByPlaceholder('輸入姓名')).toBeVisible();
  await saveBlocked(page, '/api/students', /請先完成以下必填欄位：/);
  await shot(page, 'TC_4.0-2', 1, '不填必填欄位即儲存：列出缺少之必填欄位，沒有送出');
});

test('TC_4.0-3 依姓名查詢學生', async ({ page }) => {
  const { api } = await hq();
  const prefix = `測試-查詢示範${randomSuffix()}`;
  for (let i = 1; i <= 3; i++) await createStudent(api, `${prefix}-${i}`);
  for (let i = 0; i < 11; i++) await createStudent(api, `測試-填充${randomSuffix()}`);
  await as(page, 'hq');
  await page.goto('/students');
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await page.getByPlaceholder('輸入姓名').fill(prefix);
  await page.getByRole('button', { name: '搜尋' }).click();
  await expect(row(page, prefix)).toHaveCount(3);
  await expect(page.getByText(/共 3 筆/)).toBeVisible();
  await collapseFilter(page);
  await shot(
    page,
    'TC_4.0-3',
    1,
    `以姓名「${prefix}」搜尋：列出 3 位學生（其後又建立 11 位，原不在第 1 頁），總筆數為 3`,
  );
});

test('TC_4.0-4 學生資料之分部範圍', async ({ browser }) => {
  const other = process.env.XP_E2E_OTHER_STUDENT_ID!;
  const page = await pageFor(browser, 'branch');
  const viewed = page.waitForResponse((r) => r.url().endsWith(`/api/students/${other}`));
  await page.goto(`/students/${other}`);
  expect((await viewed).status()).toBe(403);
  await expect(page.getByPlaceholder('輸入姓名')).toHaveValue('');
  await shot(
    page,
    'TC_4.0-4',
    1,
    '分部帳號直接開啟其他分部學生之資料頁：系統拒絕（403），不顯示該學生資料',
  );

  await page.goto(`/students/${other}/bills/new`);
  await choosePrice(page);
  await choose(page, page.getByRole('combobox', { name: '請選擇周回數' }), '週一回');
  await chooseLevel(page);
  await page.getByPlaceholder('輸入堂數').fill('4');
  await page.getByPlaceholder('輸入堂數').blur();
  const created = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/bills' && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await created).status()).toBe(403);
  await shot(
    page,
    'TC_4.0-4',
    2,
    '分部帳號為其他分部之學生開立繳費單：儲存時系統拒絕（403），沒有建立繳費單',
  );
  await page.context().close();
});

test('TC_4.0-5 開立繳費單與學費試算', async ({ page }) => {
  const { api } = await hq();
  const studentId = await createStudent(api, `測試-開單${randomSuffix()}`);
  await as(page, 'hq');
  await page.goto(`/students/${studentId}/bills`);
  await page.getByRole('button', { name: '新增繳費單' }).click();
  await choosePrice(page);
  await choose(page, page.getByRole('combobox', { name: '請選擇周回數' }), '週一回');
  await chooseLevel(page);
  const calc = page.waitForResponse((r) => r.url().endsWith('/api/bills/fee/tuition'));
  await page.getByPlaceholder('輸入堂數').fill('12');
  await page.getByPlaceholder('輸入堂數').blur();
  expect((await calc).status()).toBe(200);
  await expect(page.getByPlaceholder('待計算').first()).toHaveValue(/\d/);
  await expect(page.getByPlaceholder('待計算').nth(1)).toHaveValue(/^600(\.00?)?$/);
  await shot(
    page,
    'TC_4.0-5',
    1,
    '國文、一對一、週一回、個別指導 × 1、12 堂：系統試算學費與教材補充費（3 個月 × 200 ＝ 600）',
  );

  await page.getByRole('button', { name: '儲存' }).last().click();
  await expect(row(page, '未繳費')).toHaveCount(1);
  const status = await cellByHeader(page, '未繳費', '狀態');
  await expect(await cellByHeader(page, '未繳費', '繳費期限')).toHaveText(/\d{4}\/\d{2}\/\d{2}/);
  await reveal(status);
  await shot(page, 'TC_4.0-5', 2, '按「儲存」：繳費單列表出現一張「未繳費」之繳費單（含繳費期限）');
});

test('TC_4.0-6 開立繳費單未完整填寫', async ({ page }) => {
  const { api } = await hq();
  const studentId = await createStudent(api, `測試-未填完${randomSuffix()}`);
  await as(page, 'hq');
  await page.goto(`/students/${studentId}/bills`);
  await page.getByRole('button', { name: '新增繳費單' }).click();
  await choose(page, page.getByRole('combobox', { name: '請選擇科目' }), '國文');
  await saveBlocked(page, '/api/bills', /請完整填寫第 1 筆/);
  await shot(
    page,
    'TC_4.0-6',
    1,
    '只選科目、其餘欄位未選即儲存：顯示「請完整填寫第 1 筆…」，沒有送出',
  );
});

test('TC_4.0-7 堂數不是周回數倍數', async ({ page }) => {
  const { api } = await hq();
  const studentId = await createStudent(api, `測試-倍數${randomSuffix()}`);
  await as(page, 'hq');
  await page.goto(`/students/${studentId}/bills`);
  await page.getByRole('button', { name: '新增繳費單' }).click();
  await choosePrice(page);
  await choose(page, page.getByRole('combobox', { name: '請選擇周回數' }), '週二回');
  await chooseLevel(page);
  await page.getByPlaceholder('輸入堂數').fill('5');
  await page.getByPlaceholder('輸入堂數').blur();
  const hint = page.getByText('購買堂數必須為周回數的倍數').first();
  await expect(hint).toBeVisible();
  await expect(page.getByPlaceholder('輸入堂數')).toHaveValue('5');
  await expect(page.getByPlaceholder('待計算').first()).toHaveValue('');
  await reveal(hint, 'center');
  await shot(
    page,
    'TC_4.0-7',
    1,
    '週二回、購買堂數 5 後離開欄位：顯示「購買堂數必須為周回數的倍數」，堂數維持 5、不試算學費',
  );
});

test('TC_4.0-8 確認收款與改回未繳費', async ({ page }) => {
  const { api } = await hq();
  const name = `測試-收款${randomSuffix()}`;
  const studentId = await createStudent(api, name);
  await createBill(api, studentId, 12, false);
  await as(page, 'hq');
  const setStatus = async (from: string, to: string) => {
    await page.goto(`/students/${studentId}/bills`);
    await row(page, from).getByRole('button', { name: '修改' }).click();
    await choose(page, page.getByRole('combobox', { name: from }), to);
    await page.getByRole('button', { name: '儲存' }).last().click();
    await expect(row(page, to)).toHaveCount(1);
  };
  await setStatus('未繳費', '已繳費');
  await newestStudentsFirst(page);
  await expect(await cellByHeader(page, name, '剩餘課堂')).toHaveText('18');
  await shot(
    page,
    'TC_4.0-8',
    1,
    `12 堂之繳費單改為「已繳費」後，學生「${name}」之剩餘課堂由 0 增為 18（12 堂 × 1.5 小時）`,
  );

  await setStatus('已繳費', '未繳費');
  await newestStudentsFirst(page);
  await expect(await cellByHeader(page, name, '剩餘課堂')).toHaveText('0');
  await shot(page, 'TC_4.0-8', 2, `再把繳費單改回「未繳費」後，學生「${name}」之剩餘課堂扣回 0`);
});

test('TC_4.0-9 批次列印收據與繳費單', async ({ page }) => {
  const { api } = await hq();
  const prefix = `測試-列印${randomSuffix()}`;
  const [a, b] = [`${prefix}-甲`, `${prefix}-乙`];
  const billA = await createBill(api, await createStudent(api, a), 4, false);
  const billB = await createBill(api, await createStudent(api, b), 4, false);
  await as(page, 'hq');
  await searchDashboard(page, prefix, 2);
  await expect(page.getByRole('button', { name: '批次列印' })).toHaveCount(0);
  await shot(page, 'TC_4.0-9', 1, '繳費儀表板未勾選任何繳費單：不顯示「批次列印」按鈕，無法列印');

  await row(page, a).getByRole('checkbox').check();
  await row(page, b).getByRole('checkbox').check();
  await expect(page.getByRole('button', { name: '批次列印' })).toBeVisible();
  await shot(page, 'TC_4.0-9', 2, '勾選甲生與乙生兩張繳費單：顯示「批次列印」按鈕');

  await row(page, b).getByRole('checkbox').uncheck();
  await page.getByRole('button', { name: '批次列印' }).click();
  const receipt = page.waitForEvent('download');
  await page.getByRole('button', { name: '列印收據' }).click();
  const receiptFile = (await receipt).suggestedFilename();
  await expect
    .poll(async () => (await api.ok<{ status: string }>('GET', `/api/bills/${billA}`)).status)
    .toBe('已繳費');
  await searchDashboard(page, prefix, 2);
  const statusA = await cellByHeader(page, a, '狀態');
  await expect(statusA).toHaveText('已繳費');
  await reveal(statusA);
  await shot(
    page,
    'TC_4.0-9',
    3,
    `勾選甲生之繳費單→「批次列印」→「列印收據」：下載 ${receiptFile}，甲生改為「已繳費」`,
  );

  await row(page, b).getByRole('button', { name: '列印', exact: true }).click();
  const fee = page.waitForEvent('download');
  await page.getByRole('button', { name: '列印繳費單' }).click();
  const feeFile = (await fee).suggestedFilename();
  expect((await api.ok<{ status: string }>('GET', `/api/bills/${billB}`)).status).toBe('未繳費');
  await searchDashboard(page, prefix, 2);
  const statusB = await cellByHeader(page, b, '狀態');
  await expect(statusB).toHaveText('未繳費');
  await reveal(statusB);
  await shot(
    page,
    'TC_4.0-9',
    4,
    `乙生之繳費單按「列印」→「列印繳費單」：下載 ${feeFile}，乙生仍為「未繳費」`,
  );
});

test('TC_4.0-10 查看學生課表', async ({ page }) => {
  const { api } = await hq();
  const name = `測試-課表${randomSuffix()}`;
  const studentId = await createStudent(api, name);
  await createBill(api, studentId, 2, true);
  const teacher = await createTeacher(api);
  const today = isoDate(new Date());
  await apiCourse(api, studentId, teacher.id, today, '16:00', '17:30');
  await as(page, 'hq');
  await page.goto(`/students/${studentId}/schedules`);
  await page.getByRole('button', { name: '列表', exact: true }).click();
  const course = page
    .getByRole('row')
    .filter({ has: page.getByRole('cell', { name: today, exact: true }) });
  await expect(course).toHaveCount(1);
  await expect(course).toContainText(teacher.name);
  await shot(
    page,
    'TC_4.0-10',
    1,
    `學生「${name}」本週課表：列出 ${today} 16:00～17:30 國文課與老師 ${teacher.name}`,
  );

  await page.getByRole('button', { name: '行事曆', exact: true }).click();
  await page.getByRole('button', { name: '下一週', exact: true }).click();
  await page.getByRole('button', { name: '上一週', exact: true }).click();
  await page.getByRole('button', { name: '放大預覽', exact: true }).click();
  const preview = page.getByRole('region', { name: '課表完整預覽' });
  await expect(preview).toBeVisible();
  await shot(
    page,
    'TC_4.0-10',
    2,
    '切換至行事曆檢視、切換下一週再回本週後按「放大預覽」：顯示本週課表之完整預覽',
  );
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();
  await shot(page, 'TC_4.0-10', 2, '按 Esc：關閉預覽，回到行事曆檢視', { part: 'b' });

  const empty = `測試-無課${randomSuffix()}`;
  const emptyId = await createStudent(api, empty);
  await page.goto(`/students/${emptyId}/schedules`);
  await page.getByRole('button', { name: '列表', exact: true }).click();
  await expect(page.getByText('目前尚無課表資料').filter({ visible: true }).first()).toBeVisible();
  await shot(page, 'TC_4.0-10', 3, `沒有課程之學生「${empty}」：課表顯示「目前尚無課表資料」`);
});

// ───────────────────────── TC_5.0 課程管理 ─────────────────────────

test('TC_5.0-1 新增課程額度足夠', async ({ page }) => {
  const { api } = await hq();
  const name = `測試-排課${randomSuffix()}`;
  const studentId = await createStudent(api, name);
  await createBill(api, studentId, 1, true);
  const teacher = await createTeacher(api);
  const today = isoDate(new Date());
  await as(page, 'hq');
  await createCourse(page, name, teacher.name, today, '08:00', '09:30');
  await expect(page).toHaveURL(/\/courses(\?|$)/);
  await page.getByRole('button', { name: '列表' }).click();
  await expect(row(page, teacher.name).filter({ hasText: '08:00' }).first()).toBeVisible();
  await shot(
    page,
    'TC_5.0-1',
    1,
    `已購 1 堂（1.5 小時）之學生排 ${today} 08:00～09:30 國文課：建立成功，課程查詢列出該課程`,
  );
});

test('TC_5.0-2 新增課程額度不足', async ({ page }) => {
  const { api } = await hq();
  const name = `測試-額度${randomSuffix()}`;
  const studentId = await createStudent(api, name);
  await createBill(api, studentId, 1, true);
  const teacher = await createTeacher(api);
  const today = isoDate(new Date());
  await apiCourse(api, studentId, teacher.id, today, '08:00', '09:00');
  await as(page, 'hq');
  const rejected = page.waitForResponse(
    (r) => r.url().endsWith('/api/course') && r.request().method() === 'POST',
  );
  await createCourse(page, name, teacher.name, today, '10:00', '12:00');
  expect((await rejected).status()).toBe(400);
  const hint = page.getByText(/額度不足/).first();
  await expect(hint).toBeVisible();
  await reveal(hint, 'center');
  await shot(
    page,
    'TC_5.0-2',
    1,
    '只剩 0.5 小時可排之學生再排 2 小時：顯示「已付款課程額度不足」，沒有建立',
  );

  const used = `測試-用完${randomSuffix()}`;
  const usedId = await createStudent(api, used);
  await createBill(api, usedId, 1, true);
  await apiCourse(api, usedId, teacher.id, today, '13:00', '14:30');
  await page.goto('/courses/new');
  await page.getByRole('combobox', { name: '請選擇學生' }).click();
  await expect(page.getByRole('listbox').first()).toBeVisible();
  await expect(page.getByRole('option', { name: used, exact: true })).toHaveCount(0);
  await shot(page, 'TC_5.0-2', 2, `額度已用完之學生「${used}」：新增課程之學生選單不列出該學生`);
});

test('TC_5.0-3 課程點名', async ({ page }) => {
  const { api } = await hq();
  const name = `測試-點名${randomSuffix()}`;
  const studentId = await createStudent(api, name);
  await createBill(api, studentId, 2, true);
  const teacher = await createTeacher(api);
  await as(page, 'hq');
  await createCourse(page, name, teacher.name, isoDate(new Date()), '08:00', '09:30');
  await expect(page).toHaveURL(/\/courses(\?|$)/);
  await openAttendance(page, name);
  for (const status of await page.getByLabel('出席狀況').all()) await status.selectOption('出席');
  for (const hours of await page.getByLabel('時數').all()) await hours.fill('1.5');
  await shot(page, 'TC_5.0-3', 1, '開啟課程點名：學生出席狀況選「出席」、時數 1.5');
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/course/attendance'));
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await saved).status()).toBe(200);
  await newestStudentsFirst(page);
  await expect(await cellByHeader(page, name, '剩餘課堂')).toHaveText('1.5');
  await shot(page, 'TC_5.0-3', 1, `儲存後，學生「${name}」之剩餘課堂由 3 扣為 1.5`, { part: 'b' });
});

test('TC_5.0-4 點名時數超過課程長度', async ({ page }) => {
  const { api } = await hq();
  const name = `測試-超時${randomSuffix()}`;
  const studentId = await createStudent(api, name);
  await createBill(api, studentId, 2, true);
  const teacher = await createTeacher(api);
  await as(page, 'hq');
  await createCourse(page, name, teacher.name, isoDate(new Date()), '08:00', '09:30');
  await expect(page).toHaveURL(/\/courses(\?|$)/);
  await openAttendance(page, name);
  for (const status of await page.getByLabel('出席狀況').all()) await status.selectOption('出席');
  for (const hours of await page.getByLabel('時數').all()) await hours.fill('2');
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/course/attendance'));
  await page.getByRole('button', { name: '儲存' }).last().click();
  const response = await saved;
  expect(response.status()).toBe(400);
  const message = String((await response.json()).message ?? '');
  expect(message).toContain('點名時數不可超過課程長度');
  // 對話框維持點名畫面，並顯示後端回傳之拒絕訊息
  await expect(page.getByRole('spinbutton', { name: '時數' }).last()).toHaveValue('2');
  const alert = page.getByRole('alert').filter({ hasText: message });
  await expect(alert).toBeVisible();
  await reveal(alert, 'center');
  const remaining = (
    await api.ok<{ remainingClasses: number | null }>('GET', `/api/students/${studentId}`)
  ).remainingClasses;
  expect(Number(remaining ?? 0)).toBe(3);
  await shot(
    page,
    'TC_5.0-4',
    1,
    `1.5 小時之課程時數輸入 2 後儲存：對話框顯示「點名儲存失敗：${message}」，不寫入點名，剩餘課堂仍為 3`,
  );
});

test('TC_5.0-5 由課表模板產生課程', async ({ page }) => {
  const { api } = await hq();
  const br = await newBranch('E2E模板分部');
  const student = `測試-模板${randomSuffix()}`;
  const studentId = await createStudent(api, student, br.dept);
  await createBill(api, studentId, 2, true);
  const teacher = await createTeacher(api);
  const today = new Date();
  const template = `測試-模板${randomSuffix()}`;
  await loginMasked(page, br.account.account, br.account.password);
  expect(
    (
      await saveTemplate(page, template, today, new Date(today.getTime() + 6 * 86_400_000))
    ).status(),
  ).toBe(200);
  const templates = await br.api.ok<{ content: { id: string; name: string }[] }>(
    'GET',
    `/api/template?name=${encodeURIComponent(template)}&page=0&size=10`,
  );
  const templateId = templates.content.find((t) => t.name === template)!.id;
  await br.api.ok('POST', '/api/template/curriculum', {
    templateId,
    subjectId: await selectionId(br.api, '/api/subjects/selections', '國文'),
    teachingMethodId: await selectionId(br.api, '/api/teaching-methods/selections', '一對一'),
    week: ((today.getDay() + 6) % 7) + 1,
    startTime: '18:00',
    endTime: '19:30',
    teacherId: teacher.id,
    studentIdList: [studentId],
  });
  await page.goto(`/course-templates/${templateId}/schedule`);
  await expect(page.getByText(student).first()).toBeVisible();
  await shot(
    page,
    'TC_5.0-5',
    1,
    `課表模板「${template}」：已安排學生「${student}」每週 18:00～19:30 國文課`,
  );

  await page.goto('/course-templates');
  await row(page, template).getByRole('button', { name: '建立課程' }).click();
  const weeks = page.getByRole('list', { name: '可建立課程的週次' });
  await weeks.getByRole('button').filter({ hasText: '預計建立 1 堂' }).first().click();
  const generated = page.waitForResponse((r) =>
    r.url().endsWith(`/api/template/${templateId}/generate`),
  );
  await page.getByRole('button', { name: /建立選取的 1 週/ }).click();
  expect((await generated).status()).toBe(200);
  await page.goto(`/students/${studentId}/schedules`);
  const iso = isoDate(today);
  const course = page
    .getByRole('row')
    .filter({ has: page.getByRole('cell', { name: iso, exact: true }) });
  await expect(course).toHaveCount(1);
  await expect(course).toContainText('18:00');
  await shot(
    page,
    'TC_5.0-5',
    2,
    `選擇第 1 週按「建立」：學生課表出現 ${iso} 18:00～19:30 之國文課`,
  );
});

test('TC_5.0-6 課表模板期間重疊', async ({ page }) => {
  const br = await newBranch('E2E模板分部');
  await loginMasked(page, br.account.account, br.account.password);
  const day = (n: number) => new Date(Date.now() + n * 86_400_000);
  expect((await saveTemplate(page, `測試-模板${randomSuffix()}`, day(1), day(10))).status()).toBe(
    200,
  );
  const second = await saveTemplate(page, `測試-模板${randomSuffix()}`, day(5), day(20));
  expect(second.status()).toBe(400);
  const message = String((await second.json()).message ?? '');
  await expect(page.getByText(message.split('\n')[0]).first()).toBeVisible();
  await shot(
    page,
    'TC_5.0-6',
    1,
    `已有 ${isoDate(day(1))}～${isoDate(day(10))} 之模板，再建立 ${isoDate(day(5))}～${isoDate(day(20))}：被拒並列出期間`,
  );
});

test('TC_5.0-7 複製課表模板', async ({ page }) => {
  const br = await newBranch('E2E模板分部');
  await loginMasked(page, br.account.account, br.account.password);
  const day = (n: number) => new Date(Date.now() + n * 86_400_000);
  const source = `測試-模板${randomSuffix()}`;
  expect((await saveTemplate(page, source, day(1), day(7))).status()).toBe(200);
  await page.goto('/course-templates');
  await page.getByRole('button', { name: '複製模板' }).click();
  const dialog = page.getByRole('dialog', { name: '複製模板' });
  await choose(page, dialog.getByRole('combobox', { name: '請選擇模板' }), source);
  // 對話框之日期欄包在 <label> 內，無障礙名稱為「開始日期」「結束日期」
  await pickDate(page, '開始日期', day(14));
  await pickDate(page, '結束日期', day(20));
  await shot(
    page,
    'TC_5.0-7',
    1,
    `按「複製模板」，選擇來源模板「${source}」並輸入新期間 ${isoDate(day(14))}～${isoDate(day(20))}`,
  );
  const copied = page.waitForResponse(
    (r) => new URL(r.url()).pathname.includes('/api/template') && r.request().method() === 'POST',
  );
  await dialog.getByRole('button', { name: '複製並編輯' }).click();
  expect((await copied).status()).toBe(200);
  await expect(page).toHaveURL(/\/course-templates\/[^/]+\/(edit|schedule)/);
  await shot(
    page,
    'TC_5.0-7',
    1,
    `按「複製並編輯」：建立模板「${source}」之複本（${isoDate(day(14))}～${isoDate(day(20))}）並開啟編輯`,
    { part: 'b' },
  );
});

// ───────────────────────── TC_6.0 通知與警訊 ─────────────────────────

test('TC_6.0-1 繳費狀況查詢與到期統計', async ({ page }) => {
  const { api } = await hq();
  const prefix = `測試-儀表板${randomSuffix()}`;
  const ids: string[] = [];
  for (const [i, paid] of [false, false, false, true].entries()) {
    ids.push(await createBill(api, await createStudent(api, `${prefix}-${i + 1}`), 4, paid));
  }
  expect(
    adjustDeadlines([
      [ids[1], 2],
      [ids[2], -1],
    ]),
    '需要設定 XP_E2E_PG_DB 以調整繳費期限',
  ).toBe(true);
  await as(page, 'hq');
  await searchDashboard(page, prefix, 4);
  await expect(page.locator('.metric-card--soon .metric-card__value')).not.toHaveText('0');
  await expect(page.locator('.metric-card--overdue .metric-card__value')).not.toHaveText('0');
  // 展開查詢欄位，讓截圖可看到查詢條件
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await expect(page.getByPlaceholder('輸入學生姓名')).toHaveValue(prefix);
  // 展開後表格區被壓縮；加高視窗讓查詢欄位與 4 張繳費單同時入鏡
  await page.setViewportSize({ width: 1440, height: 1300 });
  await expect(row(page, prefix).nth(3)).toBeInViewport();
  await shot(
    page,
    'TC_6.0-1',
    1,
    `開啟「繳費狀況查詢」並展開查詢欄位，以學生姓名「${prefix}」查詢：上方為尚未繳費、即將到期、已到期、已繳費之統計，下方列出 4 張繳費單`,
    {
      note: '第 2 張之繳費期限以 SQL 調整為 2 天後、第 3 張為 1 天前（系統沒有修改期限之 API）',
    },
  );
});

test('TC_6.0-2 總部通知分部', async ({ page }) => {
  const { api } = await hq();
  const student = `測試-通知分部${randomSuffix()}`;
  await createBill(
    api,
    await createStudent(api, student, process.env.XP_E2E_BRANCH_DEPT_ID),
    4,
    false,
  );
  await as(page, 'hq');
  await searchDashboard(page, student, 1);
  await row(page, student).getByRole('button', { name: '通知分部' }).click();
  const delivered = page.waitForResponse((r) => r.url().endsWith('/api/bills/message/department'));
  await page.getByRole('button', { name: '確認通知' }).click();
  expect((await delivered).status()).toBe(200);
  const notified = await cellByHeader(page, student, '分部通知');
  await expect(notified).toHaveText('已通知');
  await reveal(notified);
  await shot(
    page,
    'TC_6.0-2',
    1,
    '總部於繳費單按「通知分部」並確認：通知成功，「分部通知」為「已通知」',
  );

  await searchDashboard(page, student, 1);
  const button = row(page, student).getByRole('button', { name: '通知分部' });
  await expect(button).toBeDisabled();
  await reveal(button);
  await shot(page, 'TC_6.0-2', 2, '再查看同一張繳費單：「通知分部」按鈕停用');
});

test('TC_6.0-3 分部查看繳費通知', async ({ browser }) => {
  const { api } = await hq();
  const student = `測試-收件匣${randomSuffix()}`;
  const billId = await createBill(
    api,
    await createStudent(api, student, process.env.XP_E2E_BRANCH_DEPT_ID),
    4,
    false,
  );
  await api.ok('POST', '/api/bills/message/department', { idList: [billId] });
  const page = await pageFor(browser, 'branch');
  await page.goto('/department-notifications');
  await expect(page.getByText(new RegExp(`學生 ${student}`)).first()).toBeVisible();
  await shot(
    page,
    'TC_6.0-3',
    1,
    `分部帳號開啟「分部繳費通知」：依時間由新到舊列出，包含總部剛通知之「${student}」`,
  );
  await page.context().close();
});

test('TC_6.0-4 分部沒有任何繳費通知', async ({ browser }) => {
  const br = await newBranch('E2E-空分部');
  const page = await pageFor(browser, br.account);
  await page.goto('/department-notifications');
  await expect(page.getByText('目前沒有分部繳費通知')).toBeVisible();
  await shot(
    page,
    'TC_6.0-4',
    1,
    '尚未收到通知之分部帳號開啟「分部繳費通知」：顯示「目前沒有分部繳費通知」',
  );
  await page.context().close();
});

test('TC_6.0-5 分部通知家長', async ({ browser }) => {
  const { api } = await hq();
  const student = `測試-家長通知${randomSuffix()}`;
  const billId = await createBill(
    api,
    await createStudent(api, student, process.env.XP_E2E_BRANCH_DEPT_ID),
    4,
    false,
  );
  await api.ok('POST', '/api/bills/message/department', { idList: [billId] });
  const page = await pageFor(browser, 'branch');
  await searchDashboard(page, student, 1);
  await row(page, student).getByRole('button', { name: '通知家長' }).click();
  const dialog = page.getByRole('dialog', { name: '家長通知' });
  await expect(dialog.getByRole('textbox')).toHaveValue(/4/);
  await shot(
    page,
    'TC_6.0-5',
    1,
    '總部已通知分部後，分部按「通知家長」：顯示含堂數、學費與繳費期限之家長訊息',
  );

  const marked = page.waitForResponse((r) => r.url().endsWith('/api/bills/message/parents'));
  await dialog.getByRole('button', { name: '複製' }).click();
  expect((await marked).status()).toBe(200);
  await expect(dialog).toBeHidden();
  const notified = await cellByHeader(page, student, '家長通知');
  await expect(notified).toHaveText('已通知');
  await reveal(notified);
  await shot(page, 'TC_6.0-5', 2, '按「複製」：訊息複製至剪貼簿，該列「家長通知」改為「已通知」');
  await page.context().close();
});

test('TC_6.0-6 總部尚未通知分部', async ({ browser }) => {
  const { api } = await hq();
  const student = `測試-未通知${randomSuffix()}`;
  await createBill(
    api,
    await createStudent(api, student, process.env.XP_E2E_BRANCH_DEPT_ID),
    4,
    false,
  );
  const page = await pageFor(browser, 'branch');
  await searchDashboard(page, student, 1);
  const button = row(page, student).getByRole('button', { name: '通知家長' });
  await expect(button).toBeDisabled();
  await expect(button).toHaveAttribute('title', '總部尚未通知分部');
  await reveal(button);
  await shot(
    page,
    'TC_6.0-6',
    1,
    '總部尚未通知分部之繳費單：「通知家長」按鈕停用，提示「總部尚未通知分部」',
  );
  await page.context().close();
});

// ───────────────────────── TC_7.0 首頁與系統設定 ─────────────────────────

test('TC_7.0-1 總部首頁營運統計', async ({ page }) => {
  await as(page, 'hq');
  const stats = page.getByRole('region', { name: '本月統計' });
  await expect(stats.getByRole('article').first()).toBeVisible();
  await expect(page.getByRole('region', { name: '近 12 個月趨勢' })).toBeVisible();
  await shot(
    page,
    'TC_7.0-1',
    1,
    '總部首頁：本月新增學生、本月收益、已繳費與尚未繳費 4 項統計及近 12 個月趨勢',
  );
});

test('TC_7.0-2 分部首頁待辦統計', async ({ browser }) => {
  const { api } = await hq();
  const br = await newBranch('E2E-待辦分部');
  const studentId = await createStudent(api, `測試-待辦${randomSuffix()}`, br.dept);
  await createBill(api, studentId, 3, true);
  const teacher = await createTeacher(api);
  await apiCourse(
    api,
    studentId,
    teacher.id,
    isoDate(new Date(Date.now() - 86_400_000)),
    '17:00',
    '18:00',
  );
  const overdue = await createBill(api, studentId, 1, false);
  await api.ok('POST', '/api/bills/message/department', { idList: [overdue] });
  expect(adjustDeadlines([[overdue, -1]]), '需要設定 XP_E2E_PG_DB 以調整繳費期限').toBe(true);
  const page = await pageFor(browser, br.account);
  const todo = page.getByRole('region', { name: '分部待辦統計' });
  await expect(todo).toBeVisible();
  await expect(todo).toContainText(/1\s*堂課等待點名/);
  await expect(todo).toContainText(/1\s*個繳費單過期尚未繳/);
  await expect(page.getByRole('region', { name: '常用功能' })).toBeVisible();
  await shot(
    page,
    'TC_7.0-2',
    1,
    '分部首頁：待通知家長、堂課等待點名、繳費單過期尚未繳依實際資料顯示 1，並顯示常用功能',
  );
  await page.context().close();
});

test('TC_7.0-3、TC_7.0-4 學年轉換', async ({ page }) => {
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
  await shot(page, 'TC_7.0-3', 1, '按「立即執行轉換」→「確認執行」：顯示轉換完成與更新之學生人數');

  await page.reload();
  await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
  await expect(
    page.getByText('本年度已完成轉換，為避免重複升級，系統已停用手動執行。'),
  ).toBeVisible();
  const again = await api.post('/api/semester-transfer/trigger', {});
  expect(again.status).toBe(400);
  await shot(
    page,
    'TC_7.0-4',
    1,
    `本年度已執行後再查看：「本年度已執行」按鈕停用並提示已完成（直接呼叫 API 亦回 400「${again.body.message}」）`,
  );
});

test('TC_7.0-5 學年轉換自動執行設定', async ({ page }) => {
  await as(page, 'hq');
  await page.goto('/semester-transfer');
  const date = page.getByPlaceholder('選擇月、日').first();
  const time = page.getByPlaceholder('選擇時間').first();
  // 與目前設定不同之值才可儲存；輸入後以 Tab 離開欄位，讓日期選擇器解析輸入值
  await date.fill('');
  await date.pressSequentially('09/01');
  await date.press('Tab');
  await time.fill('');
  await time.pressSequentially('02:00');
  await time.press('Tab');
  await expect(page.getByRole('button', { name: '儲存設定' })).toBeEnabled();
  const saved = page.waitForResponse(
    (r) =>
      r.url().includes('/api/semester-transfer') &&
      ['PUT', 'POST', 'PATCH'].includes(r.request().method()),
  );
  await page.getByRole('button', { name: '儲存設定' }).click();
  expect((await saved).status()).toBe(200);
  await expect(page.getByRole('region', { name: '學年轉換狀態' })).toContainText(/9月1日.*02:00/);
  await shot(
    page,
    'TC_7.0-5',
    1,
    '執行日期改為 09/01、時間 02:00 後按「儲存設定」：「下次自動執行」更新為 9 月 1 日 02:00',
  );
});

// ───────────────────────── 共用 ─────────────────────────

async function cellByHeader(page: Page, rowText: string, header: string) {
  await expect(row(page, rowText)).toHaveCount(1);
  const headers = (await page.getByRole('columnheader').allInnerTexts()).map((h) => h.trim());
  const index = headers.indexOf(header);
  expect(index, `列表要有「${header}」欄`).toBeGreaterThanOrEqual(0);
  return row(page, rowText).getByRole('cell').nth(index);
}

async function createCourse(
  page: Page,
  student: string,
  teacher: string,
  date: string,
  start: string,
  end: string,
) {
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

async function openAttendance(page: Page, student: string) {
  await page
    .getByRole('button')
    .filter({ has: page.getByRole('cell', { name: student, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: '0800-0930' }) })
    .click();
  await page.getByRole('button', { name: '點名' }).click();
}

async function saveTemplate(page: Page, name: string, start: Date, end: Date) {
  await page.goto('/course-templates/new');
  await page.getByPlaceholder('請輸入模板名稱').fill(name);
  await pickDate(page, '請選擇開始日期', start);
  await pickDate(page, '請選擇結束日期', end);
  const saved = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/template' && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '儲存' }).click();
  return saved;
}

/** 唯讀的 PrimeNG 日期選擇器：開啟後切換到目標月份並點選日期（同 E2E-04）。 */
async function pickDate(page: Page, name: string, date: Date): Promise<void> {
  const months = [
    '一月',
    '二月',
    '三月',
    '四月',
    '五月',
    '六月',
    '七月',
    '八月',
    '九月',
    '十月',
    '十一月',
    '十二月',
  ];
  const month = months[date.getMonth()];
  await page.getByRole('combobox', { name }).click();
  const picker = page.getByRole('dialog', { name: '選擇日期' }).last();
  await expect(picker.getByRole('button', { name: String(date.getFullYear()) })).toBeVisible();
  const cell = picker.getByRole('gridcell', {
    name: new RegExp(`, ${month} ${date.getDate()}, ${date.getFullYear()}$`),
  });
  for (
    let i = 0;
    i < 2 && (await picker.getByRole('button', { name: month, exact: true }).count()) === 0;
    i++
  ) {
    await picker.getByRole('button', { name: '下一個月' }).click();
  }
  await cell.click();
}

/**
 * 以本機測試資料庫調整繳費期限（天數相對於現在，本機時間）。只在設定 XP_E2E_PG_DB 時執行；
 * 容器名稱必須以 xp-test 或 xp-shot 開頭（本機測試容器）。回傳是否有調整。
 */
function adjustDeadlines(changes: [string, number][]): boolean {
  const db = process.env.XP_E2E_PG_DB;
  const container = process.env.XP_E2E_PG_CONTAINER ?? 'xp-test-postgres';
  const user = process.env.XP_E2E_PG_USER ?? 'xp_test';
  if (!db || !/^xp-(test|shot)/.test(container)) return false;
  const local = (days: number) => {
    const d = new Date(Date.now() + days * 86_400_000);
    return `${isoDate(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`;
  };
  for (const [id, days] of changes) {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('不合法的繳費單 ID');
    execFileSync('docker', [
      'exec',
      container,
      'psql',
      '-U',
      user,
      '-d',
      db,
      '-Atc',
      `update bill set payment_deadline = '${local(days)}' where id = '${id}'`,
    ]);
  }
  return true;
}
