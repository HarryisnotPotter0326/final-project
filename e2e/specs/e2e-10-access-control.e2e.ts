import { expect, test } from '@playwright/test';
import { apiAs, loginViaUi } from '../support/ui';

/**
 * E2E-10（BR-12）：分部帳號直接輸入總部功能網址會被擋；讀取其他分部的學生得到 403。
 *
 * 「被擋」的判定：被前端路由守衛導離（例如學年轉換有 headquarters guard），或頁面的資料請求被後端以 403 拒絕、
 * 畫面不顯示任何資料。觀察：助理、分部等頁沒有前端路由守衛，頁面框架與「新增」按鈕仍會顯示（記在規則疑義）。
 */
test.describe('E2E-10 分部帳號存取控制', () => {
  test('分部直接輸入 /semester-transfer：被前端守衛導離', async ({ page }) => {
    await loginViaUi(page, 'branch');
    await page.goto('/semester-transfer');
    await expect(page).not.toHaveURL(/\/semester-transfer$/);
    await expect(page.getByRole('button', { name: '立即執行轉換' })).toHaveCount(0);
  });

  for (const { url, api, empty } of [
    { url: '/assistants', api: '/api/users', empty: '目前尚無助理資料' },
    { url: '/departments', api: '/api/depts', empty: '目前尚無分部資料' },
  ]) {
    test(`分部直接輸入 ${url}：資料請求 403，畫面不顯示資料`, async ({ page }) => {
      await loginViaUi(page, 'branch');
      const data = page.waitForResponse((r) => new URL(r.url()).pathname === api);
      await page.goto(url);
      const response = await data;
      expect(response.status()).toBe(403);
      await expect(page.getByText(/您沒有此功能的權限/)).toBeVisible();
      await expect(page.getByText(empty)).toBeVisible();
    });
  }

  test('分部讀取其他分部的學生得到 403，畫面不顯示其資料', async ({ page }) => {
    const branch = await apiAs('branch');
    const other = process.env.XP_E2E_OTHER_STUDENT_ID!;

    const response = await branch.get(`/api/students/${other}`);
    expect(response.status).toBe(403);
    expect(response.body.code).toBe(403001);

    await loginViaUi(page, 'branch');
    const viewed = page.waitForResponse((r) => r.url().endsWith(`/api/students/${other}`));
    await page.goto(`/students/${other}`);
    expect((await viewed).status()).toBe(403);
    await expect(page.getByPlaceholder('輸入姓名')).toHaveValue('');
  });

  test('總部可以讀取同一位學生（對照組）', async () => {
    const hq = await apiAs('hq');
    const response = await hq.get(`/api/students/${process.env.XP_E2E_OTHER_STUDENT_ID}`);
    expect(response.status).toBe(200);
  });
});
