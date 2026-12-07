import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { loginViaUi } from '../support/ui';

/**
 * T-20 相容性：主要頁面在 1440 寬（桌機）與 390 寬（手機）截圖，檢查版面有沒有破掉。
 * 判定「破版」：整頁出現水平捲動（document.scrollWidth > 視窗寬度）。表格自己的捲動容器不算。
 * 截圖存到 docs/quality/test-results/screenshots/，結果彙整到 raw/t20-layout.json。
 */
const OUT = 'docs/quality/test-results/screenshots';
const PAGES = [
  { name: 'home', path: '/' },
  { name: 'students', path: '/students' },
  { name: 'student-new', path: '/students/new' },
  { name: 'payment-dashboard', path: '/payment-dashboard' },
  { name: 'courses', path: '/courses' },
  { name: 'semester-transfer', path: '/semester-transfer' },
];
const results: { page: string; width: number; scrollWidth: number; overflow: boolean }[] = [];

test.describe('T-20 版面截圖 @layout', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', '截圖只在 chromium 執行');

  for (const width of [1440, 390]) {
    test(`登入頁 ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.goto('/login');
      await check(page, 'login', width);
    });

    test(`主要頁面 ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await loginViaUi(page, 'hq');
      for (const p of PAGES) {
        await page.goto(p.path);
        await page.waitForLoadState('networkidle');
        await check(page, p.name, width);
      }
    });
  }

  test.afterAll(() => {
    mkdirSync('docs/quality/test-results/raw', { recursive: true });
    writeFileSync('docs/quality/test-results/raw/t20-layout.json', JSON.stringify(results, null, 2));
  });
});

async function check(page: import('@playwright/test').Page, name: string, width: number) {
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: `${OUT}/${name}-${width}.png`, fullPage: true });
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  const overflow = scrollWidth > width + 1;
  results.push({ page: name, width, scrollWidth, overflow });
  expect.soft(overflow, `${name} 在 ${width}px 出現整頁水平捲動（scrollWidth=${scrollWidth}）`).toBe(false);
}
