import { Page, expect, test } from '@playwright/test';
import { createBill, createStudent, randomSuffix } from '../support/api';
import { apiAs, contextFor } from '../support/ui';

/**
 * E2E-05（UC-16、UC-17、UC-15、BR-08）：總部通知分部 → 分部在通知頁看到 → 分部通知家長。
 * 總部與分部各用自己的 browser context。
 */
test('E2E-05 總部通知分部 → 分部在通知頁看到 → 分部通知家長', async ({ browser }) => {
  const hqApi = await apiAs('hq');
  const studentName = `E2E通知${randomSuffix()}`;
  const studentId = await createStudent(hqApi, studentName, process.env.XP_E2E_BRANCH_DEPT_ID);
  const billId = await createBill(hqApi, studentId, 4, false);

  const branch = await contextFor(browser, 'branch');
  const hq = await contextFor(browser, 'hq');
  await branch.context.grantPermissions(['clipboard-read', 'clipboard-write']);

  // BR-08 前端：總部尚未通知分部 → 分部的「通知家長」停用並提示「總部尚未通知分部」
  await openDashboardRow(branch.page, studentName);
  const parentButton = row(branch.page, studentName).getByRole('button', { name: '通知家長' });
  await expect(parentButton).toBeDisabled();
  await expect(parentButton).toHaveAttribute('title', '總部尚未通知分部');

  // UC-16：總部在繳費儀表板按「通知分部」→ 確認通知
  await openDashboardRow(hq.page, studentName);
  await row(hq.page, studentName).getByRole('button', { name: '通知分部' }).click();
  await expect(hq.page.getByRole('dialog', { name: '通知分部' })).toBeVisible();
  const delivered = hq.page.waitForResponse((r) => r.url().endsWith('/api/bills/message/department'));
  await hq.page.getByRole('button', { name: '確認通知' }).click();
  expect((await delivered).status()).toBe(200);
  // 已通知分部後，總部的「通知分部」停用
  await expect(row(hq.page, studentName).getByRole('button', { name: '通知分部' })).toBeDisabled();

  // UC-17：分部在「分部繳費通知」看到這筆通知
  await branch.page.goto('/department-notifications');
  await expect(branch.page.getByText(new RegExp(`學生 ${studentName}`))).toBeVisible();

  // UC-15：分部按「通知家長」→ 顯示家長訊息 → 複製 → 標記已通知家長
  await openDashboardRow(branch.page, studentName);
  await expect(row(branch.page, studentName).getByRole('button', { name: '通知家長' })).toBeEnabled();
  await row(branch.page, studentName).getByRole('button', { name: '通知家長' }).click();
  const dialog = branch.page.getByRole('dialog', { name: '家長通知' });
  await expect(dialog.getByRole('textbox')).toHaveValue(/4/);
  const marked = branch.page.waitForResponse((r) => r.url().endsWith('/api/bills/message/parents'));
  await dialog.getByRole('button', { name: '複製' }).click();
  expect((await marked).status()).toBe(200);

  const bill = await hqApi.ok<{ branchNotified: boolean; parentNotified: boolean }>('GET', `/api/bills/${billId}`);
  expect(bill.branchNotified).toBe(true);
  expect(bill.parentNotified).toBe(true);

  await branch.context.close();
  await hq.context.close();
});

function row(page: Page, studentName: string) {
  return page.getByRole('row').filter({ hasText: studentName });
}

/** 以「學生」查詢條件（後端篩選）找到該生的繳費單列。 */
async function openDashboardRow(page: Page, studentName: string): Promise<void> {
  await page.goto('/payment-dashboard');
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await page.getByPlaceholder('輸入學生姓名').fill(studentName);
  await page.getByRole('button', { name: '搜尋' }).click();
  await expect(row(page, studentName)).toHaveCount(1);
}
