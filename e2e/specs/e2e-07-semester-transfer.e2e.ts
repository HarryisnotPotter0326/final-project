import { expect, test } from '@playwright/test';
import { createStudent, randomSuffix, selectionId } from '../support/api';
import { apiAs, loginViaUi } from '../support/ui';

/**
 * E2E-07（UC-05、BR-09）：執行學年轉換 → 再執行一次被拒。
 * 前提：本機後端以 app.semester-transfer.schedule-cron=- 啟動，排程不會先自動執行；
 * 學年轉換每年只能成功一次，因此需要「本年度尚未執行」的全新資料庫。
 */
test('E2E-07 執行學年轉換 → 學生升級 → 再執行一次被拒', async ({ page }) => {
  const api = await apiAs('hq');
  const dashboard = await api.ok<{ executedThisYear: boolean }>('GET', '/api/semester-transfer');
  test.skip(dashboard.executedThisYear, '本年度已執行過學年轉換：此旅程需要全新資料庫');

  const studentId = await createStudent(api, `E2E升級${randomSuffix()}`);
  const grade7 = await selectionId(api, '/api/grades/selections', '國一');
  const grade8 = await selectionId(api, '/api/grades/selections', '國二');

  await loginViaUi(page, 'hq');
  await page.goto('/semester-transfer');
  await expect(page.getByRole('region', { name: '學年轉換狀態' })).toContainText('尚未執行');

  // When 立即執行轉換 → 確認執行
  await page.getByRole('button', { name: '立即執行轉換' }).click();
  const triggered = page.waitForResponse((r) => r.url().endsWith('/api/semester-transfer/trigger'));
  await page.getByRole('button', { name: '確認執行' }).click();
  expect((await triggered).status()).toBe(200);

  // Then 顯示完成訊息、本年度狀態改變、手動執行停用；學生由國一升到國二
  await expect(page.getByText(/轉換完成，共更新 \d+ 位學生的年級/)).toBeVisible();
  await expect(page.getByRole('region', { name: '學年轉換狀態' })).not.toContainText('尚未執行');
  // 手動執行按鈕改為「本年度已執行」並停用（UC-05 例外 5b）
  await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
  await expect(page.getByText('本年度已完成轉換，為避免重複升級，系統已停用手動執行。')).toBeVisible();
  const student = await api.ok<{ gradeId: string }>('GET', `/api/students/${studentId}`);
  expect(student.gradeId).not.toBe(grade7);
  expect(student.gradeId).toBe(grade8);

  // 再執行一次（直接呼叫 API，畫面已停用）→ 400「本年度已執行過」
  const again = await api.post('/api/semester-transfer/trigger', {});
  expect(again.status).toBe(400);
  expect(again.body.message).toContain('本年度已執行過');
});
