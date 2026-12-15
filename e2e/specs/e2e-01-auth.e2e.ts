import { expect, test } from '@playwright/test';
import { credentials, loginViaUi } from '../support/ui';

/**
 * E2E-01（UC-06、BR-10）：登入成功、密碼錯誤提示、登出；鎖定流程用一個拋棄式帳號。
 */
test.describe('E2E-01 登入與登出 @compat', () => {
  test('UC06 主要流程：登入成功進入首頁，登出後回到登入畫面', async ({ page }) => {
    // Given 總部帳號 When 從登入畫面登入
    await loginViaUi(page, 'hq');
    // Then 進入首頁
    await expect(page.getByRole('heading', { name: '首頁', level: 1 })).toBeVisible();

    // When 使用者選單 → 登出
    await page.getByRole('button', { name: '使用者選單' }).click();
    await page.getByRole('menuitem', { name: '登出' }).click();

    // Then 回到登入畫面，再進入受保護頁面會被導回登入
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/students');
    await expect(page).toHaveURL(/\/login/);
  });

  test('UC06 例外 3b：密碼錯誤顯示提示並留在登入畫面', async ({ page }) => {
    const { account } = credentials('hq');
    await page.goto('/login');
    await page.getByLabel('帳號').fill(account);
    await page.getByLabel('密碼').fill('E2E-wrong-password');

    const response = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
    await page.getByRole('button', { name: '登入' }).click();

    expect((await response).status()).toBe(401);
    await expect(page.getByText('登入失敗，請確認帳號或密碼是否正確')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('UC06 例外 2a：未輸入帳號密碼時不送出', async ({ page }) => {
    await page.goto('/login');
    let sent = false;
    page.on('request', (r) => {
      if (r.url().endsWith('/api/auth/login')) sent = true;
    });
    await page.getByRole('button', { name: '登入' }).click();
    await expect(page.getByText('請輸入帳號與密碼')).toBeVisible();
    expect(sent).toBe(false);
  });

  test('BR10 拋棄式帳號連續失敗 5 次後鎖定，正確密碼也被拒', async ({ page }) => {
    const account = process.env.XP_E2E_LOCKOUT_ACCOUNT!;
    const password = process.env.XP_E2E_LOCKOUT_PASSWORD!;
    await page.goto('/login');
    await page.getByLabel('帳號').fill(account);

    for (let attempt = 1; attempt <= 5; attempt++) {
      await page.getByLabel('密碼').fill(`E2E-wrong-${attempt}`);
      const response = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
      await page.getByRole('button', { name: '登入' }).click();
      expect((await response).status()).toBe(401);
    }

    // 第 6 次輸入正確密碼：仍被拒（後端訊息為「登入失敗次數過多」）
    await page.getByLabel('密碼').fill(password);
    const locked = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
    await page.getByRole('button', { name: '登入' }).click();
    const response = await locked;
    expect(response.status()).toBe(401);
    expect((await response.json()).message).toContain('次數過多');
    await expect(page).toHaveURL(/\/login/);
  });
});
