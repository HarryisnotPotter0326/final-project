import { expect, test } from '@playwright/test';
import { createStudent, createTeacher, randomSuffix } from '../support/api';
import { apiAs, choose, field, loginViaUi } from '../support/ui';

/**
 * E2E-06（UC-11、UC-10、BR-15）：設定加薪規則 → 老師時薪試算結果正確。
 * 預期依 UC-10 步驟 5：合計 = 基本費 + 各適用加薪之和；本次新增「限定此老師、國文、加薪 137 元」的規則，
 * 試算結果必須列出 +137，且合計等於基本費加上所有列出的加薪。
 */
test('E2E-06 設定加薪規則 → 老師時薪試算結果正確', async ({ page }) => {
  const api = await apiAs('hq');
  const teacher = await createTeacher(api);
  const student = `E2E時薪${randomSuffix()}`;
  await createStudent(api, student);

  await loginViaUi(page, 'hq');

  // UC-11：新增加薪規則（老師＝本次老師、科目＝國文、加薪金額 137）
  await page.goto('/raise-rules/new');
  await choose(page, field(page, '老師'), teacher.name);
  await choose(page, field(page, '科目'), '國文');
  await page.getByRole('spinbutton', { name: '輸入加薪金額' }).fill('137');
  const created = page.waitForResponse((r) => r.url().endsWith('/api/raise-rules') && r.request().method() === 'POST');
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await created).status()).toBe(200);

  // UC-10：時薪試算
  await page.goto(`/teachers/${teacher.id}/wage`);
  await choose(page, page.getByRole('combobox', { name: '選擇科目' }), '國文');
  // 學生一的 label for 指向隱藏的 input，下拉選單的可存取名稱是 placeholder「選擇學生」
  await choose(page, page.getByRole('combobox', { name: '選擇學生' }), student);
  await page.getByRole('button', { name: '計算時薪' }).click();

  const result = page.getByRole('region', { name: '時薪計算結果' });
  await expect(result).toBeVisible();
  // 金額格式為 $137.00（或 NT$137.00，依瀏覽器地區設定）
  await expect(result).toContainText(/\+(NT)?\$137(\.00)?/);
  const text = await result.innerText();
  const money = (s: string) => Number(s.replace(/[^\d.]/g, ''));
  const base = money(text.match(/基本費\s*((?:NT)?\$[\d,.]+)/)![1]);
  const raises = [...text.matchAll(/\+((?:NT)?\$[\d,.]+)/g)].map((m) => money(m[1]));
  const total = money(text.match(/合計\s*((?:NT)?\$[\d,.]+)/)![1]);
  expect(raises).toContain(137);
  expect(total).toBe(base + raises.reduce((a, b) => a + b, 0));
});

test('E2E-06 BR-15 時薪試算的 formal 只接受「儲備」或「正式」', async () => {
  const api = await apiAs('hq');
  const invalid = await api.post('/api/hourly-wages/calculate', { formal: '兼職' });
  expect(invalid.status).toBe(400);
});
