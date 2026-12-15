import { Browser, Page, Response, expect, test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  Api,
  HQ_DEPT_ID,
  createAccount,
  createBill,
  createStudent,
  createTeacher,
  login,
  randomSuffix,
} from '../support/api';
import { choose, credentials, field } from '../support/ui';
import { Recording, VideoEntry, caption, hold, isoDate, loginMasked, startRecording, stopRecording, writeManifest } from '../support/video';

/**
 * 《重跑測試任務書》任務 B-2：模擬 N 位補習班人員同時操作（預設 N＝5，環境變數 USERS 可調整）。
 * 每位使用者是一個 browser context（各自的總部測試帳號、各錄一支影片）。
 *
 * 情境 1：同時排最後一段額度 —— 學生只剩 1.5 小時可排，N 人同時為他新增 1.5 小時的課程並同時按「儲存」。
 *         預期恰好 1 筆成功、其餘顯示額度不足（與整合測試 T-12 SchedulingConcurrencyIT 的結論一致）。
 *         每人排在不同日期（同一時段），避免時段衝突，讓唯一的限制是額度。
 * 情境 2：同時查詢學生、開立繳費單、查看繳費儀表板 —— 預期全部成功、資料正確、畫面沒有錯誤訊息。
 *
 * 結果寫到 docs/quality/test-results/raw/multi-user-<日期>.json，並在終端機印出摘要表；
 * 影片存到 docs/quality/test-results/videos/ch2/multi-user-s<情境>-u<使用者>.webm。
 * 執行：npx playwright test -c playwright.video.config.ts e2e/specs/multi-user.e2e.ts
 */
const N = Number(process.env.USERS ?? 5);
const RUN_DATE = isoDate(new Date());
const RESULT_FILE = `docs/quality/test-results/raw/multi-user-${RUN_DATE}.json`;
const MANIFEST = 'docs/quality/test-results/raw/videos-ch2.json';

type Step = {
  user: number;
  step: string;
  ok: boolean;
  status: number | null;
  responseMs: number | null;
  requestStartedAt: string | null;
  message: string;
};
const steps: Step[] = [];
const videos: VideoEntry[] = [];
const summary: Record<string, unknown> = { users: N, date: RUN_DATE };

test.describe.serial('多使用者同時操作', () => {
  let hq: Api;
  let accounts: { account: string; password: string }[] = [];

  test.beforeAll(async () => {
    const { account, password } = credentials('hq');
    const token = await login(account, password);
    hq = new Api(token);
    const roleId = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).role as string;
    accounts = [];
    for (let i = 1; i <= N; i++) {
      accounts.push(await createAccount(hq, roleId, HQ_DEPT_ID, `e2e-mu${i}`));
    }
  });

  test.afterAll(() => {
    mkdirSync('docs/quality/test-results/raw', { recursive: true });
    writeFileSync(RESULT_FILE, JSON.stringify({ ...summary, steps, videos }, null, 2));
    writeManifest(MANIFEST, videos);
    console.log(`\n多使用者同時操作（N=${N}）結果：${RESULT_FILE}`);
    console.table(steps.map((s) => ({ 使用者: s.user, 步驟: s.step, 結果: s.ok ? '成功' : '失敗', HTTP: s.status, '回應(ms)': s.responseMs, 訊息: s.message })));
    if (summary.scenario1) console.log('情境 1：', JSON.stringify(summary.scenario1));
  });

  test('情境 1：N 人同時排同一位學生的最後一段額度（1.5 小時）', async ({ browser }) => {
    const student = `測試-多人排課${randomSuffix()}`;
    const studentId = await createStudent(hq, student);
    await createBill(hq, studentId, 1, true); // 已繳費 1 堂 = 1.5 小時
    const teacher = await createTeacher(hq);
    const users = await openUsers(browser, accounts, 1);
    try {
      // 每人先把表單填好（日期各不相同），再同時按「儲存」
      await Promise.all(
        users.map(async (u, i) => {
          await caption(u.page, `使用者 ${i + 1}／情境 1：為「${student}」填好 1.5 小時的課程（只剩 1.5 小時可排）`);
          await fillCourse(u.page, student, teacher.name, isoDate(new Date(Date.now() + (i + 1) * 86_400_000)));
          await caption(u.page, `使用者 ${i + 1}：${N} 人同時按「儲存」`);
        }),
      );
      const outcomes = await Promise.all(
        users.map(async (u, i) => {
          const posted = u.page.waitForResponse((r) => r.url().endsWith('/api/course') && r.request().method() === 'POST');
          await u.page.getByRole('button', { name: '儲存' }).click();
          const res = await posted;
          const body = await res.json().catch(() => null);
          if (res.status() === 200) {
            await expect(u.page).toHaveURL(/\/courses(\?|$)/);
          } else {
            await expect(u.page.getByText(/額度不足/)).toBeVisible();
          }
          const step = record(i + 1, '同時新增 1.5 小時課程', res, res.status() === 200, body?.message ?? '');
          await caption(u.page, `使用者 ${i + 1}：${step.ok ? '成功，課程已建立' : '被拒：' + step.message}`);
          await hold(u.page, 3000);
          return step;
        }),
      );
      const succeeded = outcomes.filter((o) => o.ok).length;
      const starts = outcomes.map((o) => Date.parse(o.requestStartedAt ?? '')).filter(Number.isFinite);
      const balance = await hq.ok<{ remainingClasses: number | null }>('GET', `/api/students/${studentId}`);
      const schedule = await hq.ok<unknown[]>(
        'GET',
        `/api/course/schedule?start_date=${isoDate(new Date())}&end_date=${isoDate(new Date(Date.now() + (N + 1) * 86_400_000))}`,
      );
      const booked = JSON.stringify(schedule).split(student).length - 1;
      summary.scenario1 = {
        student,
        succeeded,
        rejected: outcomes.length - succeeded,
        rejectedMessages: [...new Set(outcomes.filter((o) => !o.ok).map((o) => o.message))],
        coursesFoundInSchedule: booked,
        remainingClassesAfter: Number(balance.remainingClasses ?? 0),
        requestStartSpreadMs: starts.length ? Math.max(...starts) - Math.min(...starts) : null,
      };
      expect(succeeded, '恰好 1 筆成功').toBe(1);
      expect(outcomes.filter((o) => !o.ok).every((o) => /額度不足/.test(o.message)), '其餘都是額度不足').toBe(true);
      expect(booked, '課表上只有 1 堂這位學生的課').toBe(1);
    } finally {
      await closeUsers(users, 1);
    }
  });

  test('情境 2：N 人同時查詢學生、開立繳費單、查看繳費儀表板', async ({ browser }) => {
    const suffix = randomSuffix();
    const names = Array.from({ length: N }, (_, i) => `測試-多人開單${i + 1}-${suffix}`);
    const ids = [];
    for (const name of names) ids.push(await createStudent(hq, name));
    const users = await openUsers(browser, accounts, 2);
    try {
      await Promise.all(
        users.map(async (u, i) => {
          const page = u.page;
          const errors = page.locator('[role="alert"]');
          await caption(page, `使用者 ${i + 1}／情境 2：查詢學生 → 開立繳費單 → 查看繳費儀表板`);

          // 1. 查詢學生（建立時間新→舊）
          const listed = page.waitForResponse((r) => r.url().includes('/api/students?') && r.url().includes('direction=DESC'));
          await page.goto('/students');
          await page.getByRole('combobox', { name: '建立時間（舊→新）' }).click();
          await page.getByRole('option', { name: '建立時間（新→舊）' }).click();
          const list = await listed;
          await expect(page.getByRole('row').filter({ hasText: names[i] })).toHaveCount(1);
          record(i + 1, '查詢學生', list, list.status() === 200 && (await errors.count()) === 0, '');

          // 2. 開立繳費單（國文、一對一、週一回、× 1、4 堂）
          await page.goto(`/students/${ids[i]}/bills`);
          await page.getByRole('button', { name: '新增繳費單' }).click();
          await choose(page, page.getByRole('combobox', { name: '請選擇科目' }), '國文');
          await choose(page, page.getByRole('combobox', { name: '請選擇教學方式' }), '一對一');
          await choose(page, page.getByRole('combobox', { name: '請選擇周回數' }), '週一回');
          await page.getByRole('combobox', { name: '請選擇師資別' }).click();
          await page.getByRole('option').filter({ hasText: /x\s*1/ }).first().click();
          const calc = page.waitForResponse((r) => r.url().endsWith('/api/bills/fee/tuition'));
          await page.getByPlaceholder('輸入堂數').fill('4');
          await page.getByPlaceholder('輸入堂數').blur();
          await calc;
          await expect(page.getByPlaceholder('待計算').first()).toHaveValue(/\d/);
          const created = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/bills' && r.request().method() === 'POST');
          await page.getByRole('button', { name: '儲存' }).last().click();
          const bill = await created;
          await expect(page.getByRole('row').filter({ hasText: '未繳費' })).toHaveCount(1);
          record(i + 1, '開立繳費單', bill, bill.status() === 200 && (await errors.count()) === 0, (await bill.json().catch(() => null))?.message ?? '');

          // 3. 查看繳費儀表板
          const dash = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/bills' && r.request().method() === 'GET');
          await page.goto('/payment-dashboard');
          const board = await dash;
          await expect(page.getByText('尚未繳費', { exact: true })).toBeVisible();
          await expect(page.getByText('載入中…')).toHaveCount(0);
          record(i + 1, '查看繳費儀表板', board, board.status() === 200 && (await errors.count()) === 0, '');
          await caption(page, `使用者 ${i + 1}：三個步驟都成功，畫面沒有錯誤訊息`);
          await hold(page, 3000);
        }),
      );

      // 資料正確：每位學生恰好 1 張未繳費、4 堂的繳費單，且 N 張的總額相同（輸入相同）
      const totals: number[] = [];
      for (const id of ids) {
        const bills = await hq.ok<{ content: { id: string; status: string; totalNumberOfClasses: number }[] }>(
          'GET',
          `/api/bills?studentId=${id}&page=0&size=10`,
        );
        expect(bills.content, '每位學生恰好 1 張繳費單').toHaveLength(1);
        expect(bills.content[0].status).toBe('未繳費');
        expect(bills.content[0].totalNumberOfClasses).toBe(4);
        const detail = await hq.ok<{ totalFee: number }>('GET', `/api/bills/${bills.content[0].id}`);
        totals.push(Number(detail.totalFee));
      }
      summary.scenario2 = { students: names, billTotals: totals };
      expect(steps.filter((s) => s.step !== '同時新增 1.5 小時課程' && !s.ok), '情境 2 全部成功、畫面沒有錯誤訊息').toHaveLength(0);
      expect(new Set(totals).size, '相同輸入的繳費單總額相同').toBe(1);
      expect(totals[0]).toBeGreaterThan(0);
    } finally {
      await closeUsers(users, 2);
    }
  });
});

async function openUsers(browser: Browser, accounts: { account: string; password: string }[], scenario: number) {
  const users: Recording[] = [];
  for (let i = 0; i < accounts.length; i++) {
    users.push(await startRecording(browser));
  }
  await Promise.all(users.map((u, i) => loginMasked(u.page, accounts[i].account, accounts[i].password)));
  summary[`scenario${scenario}Accounts`] = accounts.length;
  return users;
}

async function closeUsers(users: Recording[], scenario: number) {
  for (let i = 0; i < users.length; i++) {
    const saved = await stopRecording(users[i], `ch2/multi-user-s${scenario}-u${i + 1}.webm`);
    videos.push({ ...saved, segment: `多使用者情境 ${scenario}`, user: i + 1 });
  }
}

/** 記錄一位使用者一個步驟的結果；回應時間取瀏覽器量到的請求開始到回應結束。 */
function record(user: number, step: string, res: Response, ok: boolean, message: string): Step {
  const timing = res.request().timing();
  const responseMs = timing.responseEnd >= 0 ? Math.round(timing.responseEnd) : null;
  const requestStartedAt = timing.startTime > 0 ? new Date(timing.startTime).toISOString() : null;
  const entry = { user, step, ok, status: res.status(), responseMs, requestStartedAt, message };
  steps.push(entry);
  return entry;
}

async function fillCourse(page: Page, student: string, teacher: string, date: string) {
  await page.goto('/courses/new');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學科目' }), '國文');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學方式' }), '一對一');
  await page.getByRole('combobox', { name: '請選擇學生' }).click();
  await page.getByRole('option', { name: student, exact: true }).click();
  await page.keyboard.press('Escape');
  await field(page, '日期').fill(date);
  await field(page, '開始時間').fill('10:00');
  await field(page, '結束時間').fill('11:30');
  await choose(page, page.getByRole('combobox', { name: '請選擇老師' }), teacher);
}
