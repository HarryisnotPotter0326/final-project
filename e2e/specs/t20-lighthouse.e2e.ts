import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, test } from '@playwright/test';
import { credentials } from '../support/ui';

/**
 * T-20 無障礙：用 Lighthouse 量 5 個主要頁面的無障礙分數（只連本機 127.0.0.1:14200）。
 * 以 Playwright 的 chromium 開遠端偵錯埠，先登入（Token 存在 localStorage），Lighthouse 不清除儲存空間。
 * 分數與未通過的稽核項目寫入 docs/quality/test-results/raw/lighthouse-a11y.json。只記錄，不設門檻。
 */
const BASE = process.env.XP_E2E_BASE_URL ?? 'http://127.0.0.1:14200';
const PORT = 9333;
const PAGES = ['/login', '/', '/students', '/payment-dashboard', '/courses'];

test('T-20 Lighthouse 無障礙分數（5 個主要頁面）@a11y', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'Lighthouse 只支援 Chromium');
  test.setTimeout(300_000);
  const { default: lighthouse } = await import('lighthouse');
  const profile = mkdtempSync(join(tmpdir(), 'xp-test-lh-'));
  const context = await chromium.launchPersistentContext(profile, {
    args: [`--remote-debugging-port=${PORT}`],
    viewport: { width: 1440, height: 900 },
  });
  const results: Record<string, unknown>[] = [];
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    const { account, password } = credentials('hq');
    for (const path of PAGES) {
      if (path !== '/login') {
        await page.goto(`${BASE}/login`);
        await page.getByLabel('帳號').fill(account);
        await page.getByLabel('密碼').fill(password);
        await page.getByRole('button', { name: '登入' }).click();
        await expect(page).not.toHaveURL(/\/login/);
      }
      const run = await lighthouse(`${BASE}${path}`, {
        port: PORT,
        output: 'json',
        logLevel: 'error',
        onlyCategories: ['accessibility'],
        disableStorageReset: true,
        formFactor: 'desktop',
        screenEmulation: { disabled: true },
      });
      const lhr = run!.lhr;
      const failed = Object.values(lhr.audits)
        .filter((a) => a.score !== null && a.score < 1 && a.scoreDisplayMode === 'binary')
        .map((a) => ({ id: a.id, title: a.title, items: (a.details as { items?: unknown[] } | undefined)?.items?.length ?? 0 }));
      results.push({ path, score: Math.round((lhr.categories.accessibility.score ?? 0) * 100), failed });
    }
  } finally {
    await context.close();
    rmSync(profile, { recursive: true, force: true });
  }
  mkdirSync('docs/quality/test-results/raw', { recursive: true });
  writeFileSync('docs/quality/test-results/raw/lighthouse-a11y.json', JSON.stringify(results, null, 2));
  expect(results).toHaveLength(PAGES.length);
});
