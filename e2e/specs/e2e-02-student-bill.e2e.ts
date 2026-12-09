import { expect, test } from '@playwright/test';
import { createStudent, randomSuffix } from '../support/api';
import { apiAs, choose, field, loginViaUi, newestStudentsFirst } from '../support/ui';

/**
 * E2E-02（UC-12、UC-01、UC-02）：新增學生 → 開立繳費單（核對試算金額）→ 確認收款 → 學生已購時數增加。
 * 預期金額依任務書 BR-01 計算：12 堂、每週 1 堂 → 月數 12 ÷ 1 ÷ 4 = 3.00 → 折扣 0.95；
 * 師資別「× 1」→ 次數總和 1、折讓 0 → 學費 = 單價 × 3 × 0.95；雜費 = 3.00 × 200 = 600。
 * 已購時數 = 12 堂 × CLASS_HOURS 1.5 = 18 小時。
 */
test('E2E-02 新增學生 → 開立繳費單 → 確認收款 → 已購時數增加 @compat', async ({ page }) => {
  const name = `E2E學生${randomSuffix()}`;
  const api = await apiAs('hq');
  await loginViaUi(page, 'hq');

  // UC-12 新增學生
  await page.goto('/students');
  await page.getByRole('button', { name: '新增學生' }).click();
  await page.getByPlaceholder('輸入姓名').fill(name);
  await field(page, '生日').fill('2013-04-01');
  await choose(page, field(page, '年級'), '國一');
  await choose(page, field(page, '學校'), '預設學校');
  await page.getByPlaceholder('例如：0912345678').fill('0912345678');
  await page.getByPlaceholder('聯絡人姓名').fill('測試家長');
  await page.getByPlaceholder('電話', { exact: true }).fill('0912000000');
  await page.getByRole('button', { name: '儲存' }).first().click();
  await expect(page).toHaveURL(/\/students(\?|$)/);

  const students = await api.ok<{ content: { id: string; name: string }[] }>(
    'GET', `/api/students?page=0&size=200&sortBy=createdAt&direction=DESC`);
  const student = students.content.find((s) => s.name === name);
  expect(student, 'UI 新增的學生要存在於後端').toBeTruthy();
  const studentId = student!.id;

  // UC-01 開立繳費單：選項齊全後系統試算學費
  await page.goto(`/students/${studentId}/bills`);
  await page.getByRole('button', { name: '新增繳費單' }).click();
  await choose(page, page.getByRole('combobox', { name: '請選擇科目' }), '國文');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學方式' }), '一對一');
  await choose(page, page.getByRole('combobox', { name: '請選擇周回數' }), '週一回');
  await page.getByRole('combobox', { name: '請選擇師資別' }).click();
  await page.getByRole('option').filter({ hasText: /x\s*1/ }).first().click();
  const calc = page.waitForRequest((r) => r.url().endsWith('/api/bills/fee/tuition') && r.method() === 'POST');
  await page.getByPlaceholder('輸入堂數').fill('12');
  await page.getByPlaceholder('輸入堂數').blur();
  const request = (await calc).postDataJSON() as { teacherLevel: Record<string, number> };

  // 依 BR-01 自行計算預期值（單價取自學費設定）
  const levelId = Object.keys(request.teacherLevel)[0];
  const detail = await api.ok<{ tuitionFeeVersionId: string; gradeId: string }>('GET', `/api/students/${studentId}`);
  const methodId = (await api.ok<{ key: string; value: string }[]>('GET', '/api/teaching-methods/selections'))
    .find((m) => m.value === '一對一')!.key;
  const fees = await api.ok<{ content: { fee: number }[] }>('GET',
    `/api/tuition-fees?versionId=${detail.tuitionFeeVersionId}&gradeId=${detail.gradeId}` +
      `&teachingMethodId=${methodId}&teacherLevelId=${levelId}&size=1`);
  const unit = Number(fees.content[0].fee);
  const expectedTuition = Math.round(unit * 3 * 0.95 * 100) / 100;
  await expect(page.getByPlaceholder('待計算').first()).toHaveValue(new RegExp(`^${fmt(expectedTuition)}$`));
  await expect(page.getByPlaceholder('待計算').nth(1)).toHaveValue(/^600(\.00?)?$/);

  await page.getByRole('button', { name: '儲存' }).last().click();
  await expect(page).toHaveURL(new RegExp(`/students/${studentId}/bills(\\?|$)`));
  await expect(page.getByRole('row').filter({ hasText: '未繳費' })).toHaveCount(1);

  // BR-05：未繳費不計入已購
  expect(await remaining(api, studentId)).toBe(0);

  // UC-02 替代流程 3：修改繳費單，將狀態改為已繳費
  await page.getByRole('row').filter({ hasText: '未繳費' }).getByRole('button', { name: '修改' }).click();
  await choose(page, page.getByRole('combobox', { name: '未繳費' }), '已繳費');
  await page.getByRole('button', { name: '儲存' }).last().click();
  await expect(page.getByRole('row').filter({ hasText: '已繳費' })).toHaveCount(1);

  // 已購時數增加：12 × 1.5 = 18；學生列表「剩餘課堂」顯示相同數值
  expect(await remaining(api, studentId)).toBe(18);
  await newestStudentsFirst(page);
  await expect(page.getByRole('row').filter({ hasText: name })).toContainText('18');
});

test('E2E-02 DEF-06 學生查詢依姓名搜尋，可找到不在第 1 頁的學生（UC-12）', async ({ page }) => {
  // DEF-06 回歸測試：姓名條件送至後端查詢，最後一頁之學生也能被找到。
  const api = await apiAs('hq');
  for (let i = 0; i < 11; i++) {
    await createStudent(api, `E2E填充${randomSuffix()}`);
  }
  const name = `E2E搜尋${randomSuffix()}`;
  await createStudent(api, name); // 預設排序為建立時間（舊→新），最新的學生在最後一頁
  await loginViaUi(page, 'hq');
  await page.goto('/students');
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await page.getByPlaceholder('輸入姓名').fill(name);
  await page.getByRole('button', { name: '搜尋' }).click();

  await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(1);
  await expect(page.getByText(/共 1 筆/)).toBeVisible();
});

async function remaining(api: Awaited<ReturnType<typeof apiAs>>, studentId: string): Promise<number> {
  const student = await api.ok<{ remainingClasses: number | null }>('GET', `/api/students/${studentId}`);
  return Number(student.remainingClasses ?? 0);
}

/** 數字欄位可能顯示 2850 或 2,850 或 2850.00：產生寬鬆的比對字串。 */
function fmt(value: number): string {
  const [int, dec] = value.toFixed(2).split('.');
  const grouped = Number(int).toLocaleString('en-US').replace(/,/g, ',?');
  return dec === '00' ? `${grouped}(\\.0+)?` : `${grouped}\\.${dec.replace(/0$/, '')}0?`;
}
