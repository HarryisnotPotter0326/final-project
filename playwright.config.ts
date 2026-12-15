import { defineConfig, devices } from '@playwright/test';

/**
 * T-15／T-20 E2E 設定（AI 測試任務書第 3 階段）。
 * - 只允許連到本機：前端 http://127.0.0.1:14200（ng serve --proxy-config e2e/proxy.e2e.conf.json），
 *   後端 API http://127.0.0.1:18080。本機 4200／8080 已被其他容器占用，經同意改用替代連接埠。
 * - E2E-01～03 標記 @compat，另外以 firefox、webkit 各跑一次（T-20）。
 */
const baseURL = process.env.XP_E2E_BASE_URL ?? 'http://127.0.0.1:14200';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(baseURL)) {
  throw new Error(`E2E 只允許本機：${baseURL}`);
}
const viewport = { width: 1440, height: 900 };

export default defineConfig({
  testDir: './e2e/specs',
  testMatch: '**/*.e2e.ts',
  outputDir: './e2e/.artifacts/test-results',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [
    ['list'],
    ['json', { outputFile: 'e2e/.artifacts/results.json' }],
    ['html', { outputFolder: 'e2e/.artifacts/report', open: 'never' }],
  ],
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL,
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport }, grep: /@compat/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport }, grep: /@compat/ },
  ],
});
