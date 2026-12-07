import { Browser, BrowserContext, Locator, Page, expect } from '@playwright/test';
import { Api, login } from './api';

export type Role = 'hq' | 'branch';

export function credentials(role: Role) {
  const prefix = role === 'hq' ? 'XP_E2E_HQ' : 'XP_E2E_BRANCH';
  const account = process.env[`${prefix}_ACCOUNT`];
  const password = process.env[`${prefix}_PASSWORD`];
  if (!account || !password) {
    throw new Error(`global setup 沒有建立 ${role} 帳號`);
  }
  return { account, password };
}

/** 從登入畫面登入（UC-06），回到首頁。 */
export async function loginViaUi(page: Page, role: Role): Promise<void> {
  const { account, password } = credentials(role);
  await loginWith(page, account, password);
}

/** 以指定帳密從登入畫面登入（測試自行建立的帳號用）。 */
export async function loginWith(page: Page, account: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('帳號').fill(account);
  await page.getByLabel('密碼').fill(password);
  await page.getByRole('button', { name: '登入' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** 總部與分部各用自己的 browser context。 */
export async function contextFor(browser: Browser, role: Role): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await loginViaUi(page, role);
  return { context, page };
}

export async function apiAs(role: Role): Promise<Api> {
  const { account, password } = credentials(role);
  return new Api(await login(account, password));
}

/**
 * 依「畫面上看得到的欄位名稱」找輸入元件。
 * 本系統多數表單的 <label> 沒有與輸入框建立關聯（無 for／id），getByLabel 找不到；
 * 這是 T-20 記錄的無障礙問題。在產品修正前，以欄位名稱文字為錨點，找同一欄位容器內的輸入元件。
 */
export function field(scope: Page | Locator, label: string): Locator {
  return scope
    .getByText(label, { exact: true })
    .locator('xpath=ancestor::*[.//input or .//*[@role="combobox"] or .//textarea][1]')
    .first()
    .locator('input, textarea, [role="combobox"]')
    .first();
}

/**
 * 學生列表改為「建立時間（新→舊）」，讓剛建立的學生出現在第 1 頁。
 * 不用姓名搜尋：搜尋只過濾目前這一頁（DEF-06），學生不在第 1 頁時找不到。
 */
export async function newestStudentsFirst(page: Page): Promise<void> {
  await page.goto('/students');
  const listed = page.waitForResponse((r) => r.url().includes('/api/students?') && r.url().includes('direction=DESC'));
  await page.getByRole('combobox', { name: '建立時間（舊→新）' }).click();
  await page.getByRole('option', { name: '建立時間（新→舊）' }).click();
  await listed;
}

/** PrimeNG 下拉選單：點開後依選項文字選取。 */
export async function choose(page: Page, combobox: Locator, option: string): Promise<void> {
  await combobox.click();
  await page.getByRole('option', { name: option, exact: true }).first().click();
}
