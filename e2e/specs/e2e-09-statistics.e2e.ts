import { expect, test } from '@playwright/test';
import { apiAs, loginViaUi } from '../support/ui';

/**
 * E2E-09（UC-18）：營運統計頁（總部首頁）的數字和 API 回傳一致。
 * 畫面格式：人數／數量為整數千分位；收益以「萬」為單位，最多 1 位小數。
 */
test('E2E-09 首頁營運統計與 /api/statistic 一致', async ({ page }) => {
  const api = await apiAs('hq');
  await loginViaUi(page, 'hq');
  await page.goto('/');
  const stats = page.getByRole('region', { name: '本月統計' });
  await expect(stats).toBeVisible();

  const { summary } = await api.ok<{
    summary: {
      monthlyRevenue: number;
      monthlyNewStudentCount: number;
      monthlyPaidBillCount: number;
      monthlyUnpaidBillCount: number;
    };
  }>('GET', '/api/statistic');

  const count = (n: number) => Math.round(n).toLocaleString('zh-TW');
  const wan = (n: number) => (Number(n) / 10000).toLocaleString('zh-TW', { maximumFractionDigits: 1 });
  await expect(stats.getByRole('article').filter({ hasText: '本月學生新增人數' }))
    .toContainText(count(summary.monthlyNewStudentCount));
  await expect(stats.getByRole('article').filter({ hasText: '本月收益' })).toContainText(wan(summary.monthlyRevenue));
  await expect(stats.getByRole('article').filter({ hasText: '本月已繳費數量' }))
    .toContainText(count(summary.monthlyPaidBillCount));
  await expect(stats.getByRole('article').filter({ hasText: '本月尚未繳費數量' }))
    .toContainText(count(summary.monthlyUnpaidBillCount));
  // 本次 E2E 已建立學生與繳費單：數字大於 0
  expect(summary.monthlyNewStudentCount).toBeGreaterThan(0);
  expect(summary.monthlyPaidBillCount + summary.monthlyUnpaidBillCount).toBeGreaterThan(0);
});
