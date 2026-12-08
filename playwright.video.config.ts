import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/**
 * 錄影用設定（《重跑測試任務書》第 4.1、5 節）：繼承 playwright.config.ts，只改錄影、視窗、放慢操作與瀏覽器。
 * - 只連本機（baseURL 檢查沿用 playwright.config.ts）。
 * - slowMo 400 毫秒讓觀看者看得清楚；因此把單一測試的時間上限放寬為 3 分鐘（不改任何斷言與 expect 等待時間）。
 * - 產物放在 e2e/.artifacts/video-results（已列入 .gitignore），整理後的影片另存 docs/quality/test-results/videos/。
 *
 * 用法：npx playwright test -c playwright.video.config.ts e2e/specs/e2e-02-student-bill.e2e.ts
 */
const viewport = { width: 1440, height: 900 };

export default defineConfig({
  ...base,
  timeout: 180_000,
  outputDir: './e2e/.artifacts/video-results',
  reporter: [
    ['list'],
    ['json', { outputFile: 'e2e/.artifacts/video-results.json' }],
  ],
  use: {
    ...base.use,
    video: { mode: 'on', size: viewport },
    // 測試自己以 browser.newContext() 建立的 context（例如 E2E-05 的總部與分部）不會套用 video 選項；
    // 以 contextOptions 讓這些 context 也錄影，影片寫到 video-raw（page fixture 的 context 仍由 video 選項處理）。
    contextOptions: { recordVideo: { dir: './e2e/.artifacts/video-raw', size: viewport } },
    viewport,
    launchOptions: { slowMo: 400 },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport } }],
});
