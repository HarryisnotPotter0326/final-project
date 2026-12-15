import { Page, expect, test } from '@playwright/test';
import { HQ_DEPT_ID, createDept, randomPassword, randomSuffix, selectionId } from '../support/api';
import { setUnitPriceViaUi, verifyAssistant } from '../support/scenario';
import { apiAs, choose, field, loginViaUi } from '../support/ui';

/**
 * E2E-08（UC-07、UC-08、UC-09）：維護助理帳號、學校科目年級、分部與學費設定（總部）。
 * 每個主檔用 UI 新增後，確認列表看得到，並以 API 確認資料已存在。
 */
test.describe('E2E-08 主檔維護', () => {
  test.beforeEach(async ({ page }) => {
    await loginViaUi(page, 'hq');
  });

  test('UC07 新增分部助理帳號：分部與角色正確，新帳號可用設定的密碼登入', async ({ page }) => {
    // 前置：總部已建立之分部（API）；角色為系統內建之「分部行政人員」
    const api = await apiAs('hq');
    const deptName = `E2E助理分部${randomSuffix()}`;
    const deptId = await createDept(api, deptName);
    const roleId = await selectionId(api, '/api/roles/selections', '分部行政人員');

    const account = `e2e-asst-${randomSuffix()}`;
    const password = randomPassword();
    await page.goto('/assistants/new');
    await page.getByPlaceholder('輸入姓名').fill(`測試-助理${randomSuffix()}`);
    await page.getByPlaceholder('輸入帳號').fill(account);
    await expect(page.getByPlaceholder('輸入密碼')).toHaveAttribute('type', 'password');
    await page.getByPlaceholder('輸入密碼').fill(password);
    // 分部與角色不預設（Q-30），須自行選擇
    await choose(page, field(page, '分部選擇'), deptName);
    await choose(page, field(page, '角色'), '分部行政人員');
    await saveAndWait(page, '/api/users');
    await expect(page).toHaveURL(/\/assistants(\?|$)/);
    // 新帳號以設定的密碼登入，登入後之分部與角色即畫面所選
    const verified = await verifyAssistant(api, account, password, deptId, roleId);
    expect(verified.deptName).toBe(deptName);
    expect(verified.roleName).toBe('分部行政人員');
  });

  test('UC08 新增學校、科目、年級；升級排序重複時被拒', async ({ page }) => {
    const school = `測試學校${randomSuffix()}`;
    await page.goto('/schools/new');
    await page.getByPlaceholder('輸入學校名稱').fill(school);
    await page.getByPlaceholder('請輸入地址').fill('測試市測試路 1 號');
    await saveAndWait(page, '/api/schools');
    await expect(page.getByRole('row').filter({ hasText: school })).toHaveCount(1);

    const subject = `E2E科目${randomSuffix()}`;
    await page.goto('/subjects/new');
    await page.getByPlaceholder('輸入科目名稱').fill(subject);
    await saveAndWait(page, '/api/subjects');
    const api = await apiAs('hq');
    const subjects = await api.ok<{ value: string }[]>('GET', '/api/subjects/selections');
    expect(subjects.map((s) => s.value)).toContain(subject);

    const order = 1000 + Math.floor(Math.random() * 8000);
    await page.goto('/grades/new');
    await page.getByPlaceholder('輸入年級名稱').fill(`E2E年級${randomSuffix()}`);
    await page.getByRole('spinbutton', { name: '升級排序' }).fill(String(order));
    await saveAndWait(page, '/api/grades');

    // UC-08 例外 5b：升級排序與其他年級重複 → 400「升級排序 n 已被其他年級使用」
    await page.goto('/grades/new');
    await page.getByPlaceholder('輸入年級名稱').fill(`E2E年級${randomSuffix()}`);
    await page.getByRole('spinbutton', { name: '升級排序' }).fill(String(order));
    const duplicate = page.waitForResponse((r) => r.url().endsWith('/api/grades') && r.request().method() === 'POST');
    await page.getByRole('button', { name: '儲存' }).last().click();
    expect((await duplicate).status()).toBe(400);
    await expect(page.getByText(new RegExp(`升級排序 ${order} 已被其他年級使用`))).toBeVisible();
  });

  test('UC09 新增分部（上層＝總部）、學費版本並修改單價', async ({ page }) => {
    const dept = `E2E分部${randomSuffix()}`;
    await page.goto('/departments/new');
    await page.getByPlaceholder('輸入分部名稱').fill(dept);
    await choose(page, page.getByRole('combobox', { name: '請選擇可管理的上層分部' }), '總部');
    const sent = page.waitForRequest((r) => new URL(r.url()).pathname === '/api/depts' && r.method() === 'POST');
    await saveAndWait(page, '/api/depts');
    expect((await sent).postDataJSON().parentId, '畫面送出的上層分部＝總部').toBe(HQ_DEPT_ID);
    await expect(page).toHaveURL(/\/departments(\?|$)/);
    // 列表依建立時間（舊→新）分頁，新分部在最後一頁：以 API 確認存在
    const depts = await (await apiAs('hq')).ok<{ content: { name: string; parentId?: string }[] }>(
      'GET', '/api/depts?page=0&size=500');
    expect(depts.content.map((d) => d.name)).toContain(dept);

    const version = `E2E版本${randomSuffix()}`;
    const effective = new Date(Date.now() + (400 + Math.floor(Math.random() * 3000)) * 86_400_000);
    await page.goto('/tuition-drafts/new');
    await page.getByPlaceholder('例如：預設計費版本、2027 學年度版本').fill(version);
    await field(page, '生效日期').fill(effective.toISOString().slice(0, 10));
    await saveAndWait(page, '/api/tuition-fee-versions');
    const api = await apiAs('hq');
    const versions = await api.ok<{ content: { id: string; name: string }[] }>(
      'GET', '/api/tuition-fee-versions?page=0&size=500');
    const created = versions.content.find((v) => v.name === version);
    expect(created, '畫面新增的學費版本要存在於後端').toBeTruthy();

    // UC-09 修改單價：工作底稿 → 國一個別指導（一對一）週一回 → 修改為 2,600 → 後端查得新單價
    const fee = 2600;
    expect(await setUnitPriceViaUi(page, api, version, created!.id, fee)).toBe(fee);
  });
});

async function saveAndWait(page: Page, path: string): Promise<void> {
  const saved = page.waitForResponse((r) => new URL(r.url()).pathname === path && r.request().method() === 'POST');
  await page.getByRole('button', { name: '儲存' }).last().click();
  const response = await saved;
  expect(response.status(), await response.text()).toBe(200);
}
