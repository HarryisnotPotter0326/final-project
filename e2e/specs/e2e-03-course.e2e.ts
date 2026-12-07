import { Page, expect, test } from '@playwright/test';
import { createBill, createStudent, createTeacher, randomSuffix } from '../support/api';
import { apiAs, choose, field, loginViaUi, newestStudentsFirst } from '../support/ui';

/**
 * E2E-03（UC-03、UC-04、BR-06、BR-07）：新增課程時數足夠時成功、不足時出現錯誤 → 點名 → 時數扣除。
 * 前置：學生已繳費 2 堂（2 × 1.5 = 3 小時）。
 *  1. 排 90 分鐘 → 成功（剩 1.5 小時可排）
 *  2. 排 120 分鐘 → 額度不足（1.5 < 2），畫面顯示錯誤，不建立
 *  3. 排 90 分鐘 → 成功（剩 0）；學生選單不再列出此學生
 *  4. 第一堂點名（預設時數＝課程時長 1.5）→ 已消耗 1.5，剩餘課堂 3 − 1.5 = 1.5
 */
test('E2E-03 新增課程（額度足夠成功、不足出錯）→ 點名 → 時數扣除 @compat', async ({ page }) => {
  const api = await apiAs('hq');
  const name = `E2E上課${randomSuffix()}`;
  const studentId = await createStudent(api, name);
  await createBill(api, studentId, 2, true);
  const teacher = await createTeacher(api);
  const today = isoDate(new Date());

  await loginViaUi(page, 'hq');

  await createCourse(page, name, teacher.name, today, '08:00', '09:30');
  await expect(page).toHaveURL(/\/courses(\?|$)/);

  // UC-03 例外 7c：可排 1.5 小時，需 2 小時 → 400「已付款課程額度不足」
  const rejected = page.waitForResponse((r) => r.url().endsWith('/api/course') && r.request().method() === 'POST');
  await createCourse(page, name, teacher.name, today, '10:00', '12:00');
  expect((await rejected).status()).toBe(400);
  await expect(page.getByText(/額度不足/)).toBeVisible();
  await expect(page).toHaveURL(/\/courses\/new/);

  await createCourse(page, name, teacher.name, today, '13:00', '14:30');
  await expect(page).toHaveURL(/\/courses(\?|$)/);

  // 額度用完：學生選單不再列出此學生（UC-03 步驟 4）
  await page.goto('/courses/new');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學科目' }), '國文');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學方式' }), '一對一');
  await page.getByRole('combobox', { name: '請選擇學生' }).click();
  await expect(page.getByRole('option', { name, exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // UC-04 點名：在課程查詢行事曆點選第一堂課 → 點名 → 每列選擇出席狀況並填寫時數 → 儲存
  await openAttendance(page, name, '0800-0930');
  for (const status of await page.getByLabel('出席狀況').all()) {
    await status.selectOption('出席');
  }
  for (const hours of await page.getByLabel('時數').all()) {
    await hours.fill('1.5');
  }
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/course/attendance'));
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await saved).status()).toBe(200);

  // 時數扣除：剩餘 3 − 1.5 = 1.5
  const student = await api.ok<{ remainingClasses: number }>('GET', `/api/students/${studentId}`);
  expect(Number(student.remainingClasses)).toBe(1.5);
  // 學生列表「剩餘課堂」：以「建立時間（新→舊）」排序（姓名搜尋只過濾當頁，見 DEF-06）
  await newestStudentsFirst(page);
  await expect(page.getByRole('row').filter({ hasText: name })).toContainText('1.5');
});

/** 課程格按鈕沒有可存取名稱（內容是表格，不構成按鈕名稱；T-20 無障礙問題）：以「含此學生與時段儲存格的按鈕」定位。 */
async function openAttendance(page: Page, student: string, period: string): Promise<void> {
  await page.goto('/courses');
  await page
    .getByRole('button')
    .filter({ has: page.getByRole('cell', { name: student, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: period }) })
    .click();
  await page.getByRole('button', { name: '點名' }).click();
}

async function createCourse(
  page: Page, student: string, teacher: string, date: string, start: string, end: string,
): Promise<void> {
  await page.goto('/courses/new');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學科目' }), '國文');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學方式' }), '一對一');
  await page.getByRole('combobox', { name: '請選擇學生' }).click();
  await page.getByRole('option', { name: student, exact: true }).click();
  await page.keyboard.press('Escape');
  await field(page, '日期').fill(date);
  await field(page, '開始時間').fill(start);
  await field(page, '結束時間').fill(end);
  await choose(page, page.getByRole('combobox', { name: '請選擇老師' }), teacher);
  await page.getByRole('button', { name: '儲存' }).click();
}

function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
