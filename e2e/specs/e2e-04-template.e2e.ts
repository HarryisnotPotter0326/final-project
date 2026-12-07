import { Page, expect, test } from '@playwright/test';
import {
  Api, createAccount, createBill, createDept, createRole, createStudent, createTeacher, login, randomSuffix, selectionId,
} from '../support/api';
import { BRANCH_PERMISSIONS } from '../support/permissions';
import { apiAs, loginWith } from '../support/ui';

/**
 * E2E-04（UC-14、UC-13）：建立課表模板 → 產生課程 → 在學生課表看到課程。
 * 每次測試建立專屬分部與分部帳號：模板落在該分部，不會與其他測試的模板期間重疊（同分部模板期間不可重疊）。
 * 模板期間＝今天～今天＋6 天；模板課程設在「今天的星期」，產生後今天會有一堂課，出現在學生課表的本週。
 * 模板課程以 API 建立（週課表格線編輯器操作複雜），模板建立、產生課程與查看學生課表都經由畫面。
 */
test('E2E-04 建立課表模板 → 產生課程 → 在學生課表看到課程', async ({ page }) => {
  const hq = await apiAs('hq');
  const dept = await createDept(hq, `E2E模板分部-${randomSuffix()}`);
  const account = await createAccount(hq, await createRole(hq, BRANCH_PERMISSIONS), dept, 'e2e-tpl');
  const branch = new Api(await login(account.account, account.password));
  const student = `E2E模板${randomSuffix()}`;
  const studentId = await createStudent(hq, student, dept);
  await createBill(hq, studentId, 2, true);
  const teacher = await createTeacher(hq);
  const today = new Date();
  const end = new Date(today.getTime() + 6 * 86_400_000);
  const template = `E2E模板${randomSuffix()}`;

  await loginWith(page, account.account, account.password);

  // UC-14 步驟 2：新增模板（名稱、開始日期、結束日期）
  await page.goto('/course-templates/new');
  await page.getByPlaceholder('請輸入模板名稱').fill(template);
  await pickDate(page, '請選擇開始日期', today);
  await pickDate(page, '請選擇結束日期', end);
  const saved = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/template' && r.request().method() === 'POST');
  await page.getByRole('button', { name: '儲存' }).click();
  expect((await saved).status()).toBe(200);

  // UC-14 步驟 3：模板課程（今天的星期、18:00～19:30、本次老師、本位學生）
  const templates = await branch.ok<{ content: { id: string; name: string }[] }>('GET',
    `/api/template?name=${encodeURIComponent(template)}&page=0&size=10`);
  const templateId = templates.content.find((t) => t.name === template)!.id;
  await branch.ok('POST', '/api/template/curriculum', {
    templateId,
    subjectId: await selectionId(branch, '/api/subjects/selections', '國文'),
    teachingMethodId: await selectionId(branch, '/api/teaching-methods/selections', '一對一'),
    week: ((today.getDay() + 6) % 7) + 1,
    startTime: '18:00',
    endTime: '19:30',
    teacherId: teacher.id,
    studentIdList: [studentId],
  });

  // UC-14 步驟 4～5：由模板建立課程 → 勾選第 1 週 → 建立
  await page.goto('/course-templates');
  const row = page.getByRole('row').filter({ hasText: template });
  await row.getByRole('button', { name: '建立課程' }).click();
  const weeks = page.getByRole('list', { name: '可建立課程的週次' });
  await weeks.getByRole('button').filter({ hasText: '預計建立 1 堂' }).first().click();
  const generated = page.waitForResponse((r) => r.url().endsWith(`/api/template/${templateId}/generate`));
  await page.getByRole('button', { name: /建立選取的 1 週/ }).click();
  expect((await generated).status()).toBe(200);

  // UC-13：學生課表（列表檢視）本週看到這堂課：今天、本次老師、國文、一對一、18:00～19:30
  await page.goto(`/students/${studentId}/schedules`);
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const course = page.getByRole('row')
    .filter({ has: page.getByRole('cell', { name: iso, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: teacher.name, exact: true }) });
  await expect(course).toHaveCount(1);
  await expect(course).toContainText('國文');
  await expect(course).toContainText('18:00');
  await expect(course).toContainText('19:30');
});

/** 唯讀的 PrimeNG 日期選擇器：開啟後切換到目標月份並點選日期。 */
async function pickDate(page: Page, placeholder: string, date: Date): Promise<void> {
  const months = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
  const month = months[date.getMonth()];
  await page.getByRole('combobox', { name: placeholder }).click();
  const picker = page.getByRole('dialog', { name: '選擇日期' }).last();
  // 等日期選擇器完全顯示後才判斷目前月份，避免在尚未渲染時誤按「下一個月」
  await expect(picker.getByRole('button', { name: String(date.getFullYear()) })).toBeVisible();
  // 日期格的可存取名稱如「星期三, 十二月 2, 2026」；目標月份不在畫面上時按「下一個月」（最多 2 次）
  const cell = picker.getByRole('gridcell', { name: new RegExp(`, ${month} ${date.getDate()}, ${date.getFullYear()}$`) });
  for (let i = 0; i < 2 && (await picker.getByRole('button', { name: month, exact: true }).count()) === 0; i++) {
    await picker.getByRole('button', { name: '下一個月' }).click();
  }
  await cell.click();
}
