import { expect, test } from '@playwright/test';
import { apiAs, loginViaUi } from '../support/ui';

/**
 * E2E-10（BR-12）：分部帳號直接輸入總部功能網址會被擋；讀取其他分部的學生得到 403。
 *
 * 「被擋」的判定：被前端路由守衛導回首頁（學年轉換有 headquarters guard；助理、分部等頁由 pageAccessGuard
 * 依側欄選單規則擋下），且不送出該頁之資料請求；後端仍以 403 拒絕跨分部之資料讀取。
 */
test.describe('E2E-10 分部帳號存取控制', () => {
  test('分部直接輸入 /semester-transfer：被前端守衛導離', async ({ page }) => {
    await loginViaUi(page, 'branch');
    await page.goto('/semester-transfer');
    await expect(page).not.toHaveURL(/\/semester-transfer$/);
    await expect(page.getByRole('button', { name: '立即執行轉換' })).toHaveCount(0);
  });

  for (const { url, api } of [
    { url: '/assistants', api: '/api/users' },
    { url: '/departments', api: '/api/depts' },
  ]) {
    test(`分部直接輸入 ${url}：被前端守衛導回首頁，不送出資料請求`, async ({ page }) => {
      await loginViaUi(page, 'branch');
      const requested: string[] = [];
      page.on('request', (r) => {
        if (new URL(r.url()).pathname === api) requested.push(r.url());
      });
      await page.goto(url);
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole('heading', { name: '首頁' })).toBeVisible();
      expect(requested).toEqual([]);

      const branch = await apiAs('branch');
      expect((await branch.get(api)).status).toBe(403);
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
