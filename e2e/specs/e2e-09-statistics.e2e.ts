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

  const { summary, monthlyStudentCounts, monthlyRevenues } = await api.ok<{
    monthlyStudentCounts: { label: string; count: number }[];
    monthlyRevenues: { label: string; revenue: number }[];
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

  // 近 12 個月趨勢：兩張折線圖各 12 個月；滑到第一個與最後一個點，提示之月份與數值和 API 相同
  const trend = page.getByRole('region', { name: '近 12 個月趨勢' });
  await expect(trend).toBeVisible();
  expect(monthlyStudentCounts).toHaveLength(12);
  expect(monthlyRevenues).toHaveLength(12);
  const label = (v: number, unit = '') =>
    `${v.toLocaleString('zh-TW', { maximumFractionDigits: Math.abs(v) >= 10 ? 0 : 1, minimumFractionDigits: 0 })}${unit}`;
  const charts = [
    {
      name: '每月學生人數',
      tooltip: '.chart-tooltip--student',
      points: monthlyStudentCounts.map((m) => ({ month: m.label, text: `當月學生 ${label(Number(m.count), '人')}` })),
    },
    {
      name: '每月收益',
      tooltip: '.chart-tooltip--revenue',
      points: monthlyRevenues.map((m) => ({ month: m.label, text: `當月收益 ${label(Number(m.revenue) / 10000)} 萬` })),
    },
  ];
  for (const chart of charts) {
    const svg = trend.getByRole('img', { name: chart.name, exact: true });
    const box = (await svg.boundingBox())!;
    for (const [ratio, point] of [
      [0.02, chart.points[0]],
      [0.98, chart.points[11]],
    ] as const) {
      await svg.hover({ position: { x: box.width * ratio, y: box.height / 2 } });
      const tip = page.locator(chart.tooltip);
      await expect(tip).toContainText(point.month);
      await expect(tip).toContainText(point.text);
    }
  }
});
