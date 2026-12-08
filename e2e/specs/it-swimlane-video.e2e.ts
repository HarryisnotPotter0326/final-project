import { Browser, Page, expect, test } from '@playwright/test';
import { Api, createBill, createStudent, createTeacher, randomSuffix, selectionId } from '../support/api';
import { apiAs, choose, credentials, field, newestStudentsFirst, type Role } from '../support/ui';
import { VideoEntry, isoDate, loginMasked, startRecording, step, stopRecording, writeManifest } from '../support/video';

/**
 * 《重跑測試任務書》任務 B-1：F 第 2 章整合測試三條泳道的流程 demo，分段錄影。
 * 每一段是一個 test，各用自己的 browser context 錄一支影片（存到 docs/quality/test-results/videos/ch2/）。
 * 同一條泳道的分段依序執行（serial），前一段建立的資料由下一段接續使用。
 * 畫面上方的字幕由測試加上（說明目前步驟），每段結尾停留在結果畫面，讓每段長度落在 15～60 秒。
 *
 * 執行：npx playwright test -c playwright.video.config.ts e2e/specs/it-swimlane-video.e2e.ts
 * - IT-SW-03 學年轉換每年只能成功一次：需要「本年度尚未執行」的資料庫，否則自動略過。
 * - 測試資料名稱以「測試-」開頭；密碼只在記憶體，登入時確認密碼欄是 type=password。
 */
const MANIFEST = 'docs/quality/test-results/raw/videos-ch2.json';
const recorded: VideoEntry[] = [];

async function segment(
  browser: Browser,
  name: string,
  title: string,
  role: Role,
  body: (page: Page) => Promise<void>,
  permissions: string[] = [],
): Promise<void> {
  const rec = await startRecording(browser, permissions);
  const who = role === 'hq' ? '總部' : '分部';
  let result = '失敗';
  try {
    const { account, password } = credentials(role);
    await loginMasked(rec.page, account, password);
    await step(rec.page, `${name}（${who}）${title}`, 2000);
    await body(rec.page);
    await rec.page.waitForTimeout(3000); // 停在結果畫面
    result = '通過';
  } finally {
    const saved = await stopRecording(rec, `ch2/${name}.webm`);
    recorded.push({ ...saved, segment: name, title, role: who, result });
  }
}

test.afterAll(() => writeManifest(MANIFEST, recorded));

test.describe.serial('IT-SW-01 開單到點名', () => {
  const student = `測試-泳道一${randomSuffix()}`;
  let studentId = '';
  let teacher: { id: string; name: string };
  let hq: Api;

  test.beforeAll(async () => {
    hq = await apiAs('hq');
    teacher = await createTeacher(hq);
  });

  test('01-1 新增學生 → 開立繳費單，畫面顯示試算學費', async ({ browser }) => {
    await segment(browser, 'IT-SW-01-1-開單試算', '新增學生 → 開立繳費單', 'hq', async (page) => {
      await page.goto('/students');
      await step(page, '步驟 1：學生管理 → 新增學生，填寫姓名、生日、年級、學校與聯絡人');
      await page.getByRole('button', { name: '新增學生' }).click();
      await page.getByPlaceholder('輸入姓名').fill(student);
      await field(page, '生日').fill('2013-04-01');
      await choose(page, field(page, '年級'), '國一');
      await choose(page, field(page, '學校'), '預設學校');
      await page.getByPlaceholder('例如：0912345678').fill('0912345678');
      await page.getByPlaceholder('聯絡人姓名').fill('測試家長');
      await page.getByPlaceholder('電話', { exact: true }).fill('0912000000');
      await page.getByRole('button', { name: '儲存' }).first().click();
      await expect(page).toHaveURL(/\/students(\?|$)/);
      studentId = await idOf(hq, student);

      // 開立繳費單：國文、一對一、週一回、師資別 × 1、2 堂 → 系統試算學費與雜費
      await page.goto(`/students/${studentId}/bills`);
      await step(page, '步驟 2：為這位學生新增繳費單（國文、一對一、週一回、× 1、2 堂）');
      await page.getByRole('button', { name: '新增繳費單' }).click();
      await choose(page, page.getByRole('combobox', { name: '請選擇科目' }), '國文');
      await choose(page, page.getByRole('combobox', { name: '請選擇教學方式' }), '一對一');
      await choose(page, page.getByRole('combobox', { name: '請選擇周回數' }), '週一回');
      await page.getByRole('combobox', { name: '請選擇師資別' }).click();
      await page.getByRole('option').filter({ hasText: /x\s*1/ }).first().click();
      const calc = page.waitForResponse((r) => r.url().endsWith('/api/bills/fee/tuition'));
      await page.getByPlaceholder('輸入堂數').fill('2');
      await page.getByPlaceholder('輸入堂數').blur();
      expect((await calc).status()).toBe(200);
      await expect(page.getByPlaceholder('待計算').first()).toHaveValue(/\d/);
      await step(page, '結果：輸入堂數後，系統自動試算學費與雜費', 3000);
      await page.getByRole('button', { name: '儲存' }).last().click();
      await expect(page.getByRole('row').filter({ hasText: '未繳費' })).toHaveCount(1);
      await step(page, '結果：繳費單建立完成，狀態為「未繳費」', 500);
    });
  });

  test('01-2 把繳費單改為已繳費 → 學生已購時數增加', async ({ browser }) => {
    await segment(browser, 'IT-SW-01-2-確認收款', '確認收款 → 已購時數增加', 'hq', async (page) => {
      // 收款前：剩餘課堂 0（未繳費不計入已購，BR-05）
      await newestStudentsFirst(page);
      await expect(await remainingCell(page, student)).toHaveText('0');
      await step(page, '收款前：學生列表的「剩餘課堂」為 0（未繳費不計入）', 2500);

      await page.goto(`/students/${studentId}/bills`);
      await step(page, '步驟：修改繳費單，把狀態改為「已繳費」');
      await page.getByRole('row').filter({ hasText: '未繳費' }).getByRole('button', { name: '修改' }).click();
      await choose(page, page.getByRole('combobox', { name: '未繳費' }), '已繳費');
      await page.getByRole('button', { name: '儲存' }).last().click();
      await expect(page.getByRole('row').filter({ hasText: '已繳費' })).toHaveCount(1);
      await step(page, '繳費單已改為「已繳費」');

      // 收款後：2 堂 × 1.5 小時 = 3
      await newestStudentsFirst(page);
      await expect(await remainingCell(page, student)).toHaveText('3');
      expect(await remaining(hq, studentId)).toBe(3);
      await step(page, '結果：剩餘課堂由 0 增加為 3（2 堂 × 1.5 小時）', 500);
    });
  });

  test('01-3 新增課程：額度足夠時成功，超出額度時被拒', async ({ browser }) => {
    await segment(browser, 'IT-SW-01-3-排課額度', '新增課程與額度檢查', 'hq', async (page) => {
      const today = isoDate(new Date());
      await step(page, '步驟 1：新增 1.5 小時的課程（08:00～09:30），可排 3 小時');
      await createCourse(page, student, teacher.name, today, '08:00', '09:30');
      await expect(page).toHaveURL(/\/courses(\?|$)/);
      await step(page, '結果：額度足夠，課程建立成功', 2500);

      // 可排 3 − 1.5 = 1.5 小時，再排 2 小時 → 400「已付款課程額度不足」
      await step(page, '步驟 2：再新增 2 小時的課程（10:00～12:00），只剩 1.5 小時可排');
      const rejected = page.waitForResponse((r) => r.url().endsWith('/api/course') && r.request().method() === 'POST');
      await createCourse(page, student, teacher.name, today, '10:00', '12:00');
      expect((await rejected).status()).toBe(400);
      await expect(page.getByText(/額度不足/)).toBeVisible();
      await step(page, '結果：額度不足，系統拒絕建立並顯示錯誤訊息', 500);
    });
  });

  test('01-4 點名 → 剩餘時數扣除', async ({ browser }) => {
    await segment(browser, 'IT-SW-01-4-點名扣時數', '課程點名 → 扣除時數', 'hq', async (page) => {
      await page.goto('/courses');
      await step(page, '步驟：在課程查詢點選 08:00～09:30 的課程 → 點名');
      await page
        .getByRole('button')
        .filter({ has: page.getByRole('cell', { name: student, exact: true }) })
        .filter({ has: page.getByRole('cell', { name: '0800-0930' }) })
        .click();
      await page.getByRole('button', { name: '點名' }).click();
      for (const status of await page.getByLabel('出席狀況').all()) {
        await status.selectOption('出席');
      }
      for (const hours of await page.getByLabel('時數').all()) {
        await hours.fill('1.5');
      }
      await step(page, '選擇「出席」、時數 1.5 後儲存');
      const saved = page.waitForResponse((r) => r.url().endsWith('/api/course/attendance'));
      await page.getByRole('button', { name: '儲存' }).last().click();
      expect((await saved).status()).toBe(200);
      await step(page, '點名已儲存');

      // 已購 3 − 已點名 1.5 = 1.5
      expect(await remaining(hq, studentId)).toBe(1.5);
      await newestStudentsFirst(page);
      await expect(await remainingCell(page, student)).toHaveText('1.5');
      await step(page, '結果：剩餘課堂由 3 扣為 1.5', 500);
    });
  });
});

test.describe.serial('IT-SW-02 通知', () => {
  const student = `測試-泳道二${randomSuffix()}`;
  let billId = '';
  let hq: Api;

  test.beforeAll(async () => {
    hq = await apiAs('hq');
    const studentId = await createStudent(hq, student, process.env.XP_E2E_BRANCH_DEPT_ID);
    billId = await createBill(hq, studentId, 4, false);
  });

  test('02-1 分部查看繳費單，「通知家長」為停用（總部尚未通知）', async ({ browser }) => {
    await segment(browser, 'IT-SW-02-1-分部尚不可通知家長', '總部尚未通知前，分部不能通知家長', 'branch', async (page) => {
      await step(page, '步驟：繳費儀表板 → 以學生姓名查詢這張未繳費的繳費單');
      await openDashboardRow(page, student);
      const parent = row(page, student).getByRole('button', { name: '通知家長' });
      await expect(parent).toBeDisabled();
      await expect(parent).toHaveAttribute('title', '總部尚未通知分部');
      await parent.hover({ force: true });
      await step(page, '結果：「通知家長」為停用，提示「總部尚未通知分部」（BR-08）', 3000);
    });
  });

  test('02-2 總部在繳費儀表板按「通知分部」', async ({ browser }) => {
    await segment(browser, 'IT-SW-02-2-總部通知分部', '總部通知分部', 'hq', async (page) => {
      await step(page, '步驟 1：繳費儀表板 → 查詢同一張繳費單');
      await openDashboardRow(page, student);
      await expect(row(page, student)).toContainText('未繳費');
      await step(page, '這張繳費單屬於分部學生、未繳費，總部尚未通知分部', 2500);
      await step(page, '步驟 2：按「通知分部」→「確認通知」');
      await row(page, student).getByRole('button', { name: '通知分部' }).click();
      await expect(page.getByRole('dialog', { name: '通知分部' })).toBeVisible();
      const delivered = page.waitForResponse((r) => r.url().endsWith('/api/bills/message/department'));
      await page.getByRole('button', { name: '確認通知' }).click();
      expect((await delivered).status()).toBe(200);
      await expect(row(page, student).getByRole('button', { name: '通知分部' })).toBeDisabled();
      await step(page, '結果：已通知分部，「通知分部」改為停用（不會重複通知）', 500);
    });
  });

  test('02-3 分部收件匣出現通知 → 通知家長、複製訊息範本', async ({ browser }) => {
    await segment(
      browser,
      'IT-SW-02-3-分部通知家長',
      '分部收到通知 → 通知家長',
      'branch',
      async (page) => {
        await page.goto('/department-notifications');
        await expect(page.getByText(new RegExp(`學生 ${student}`))).toBeVisible();
        await step(page, '步驟 1：分部繳費通知收件匣出現總部的通知', 2500);

        await step(page, '步驟 2：回到繳費儀表板，「通知家長」已可使用');
        await openDashboardRow(page, student);
        await expect(row(page, student).getByRole('button', { name: '通知家長' })).toBeEnabled();
        await row(page, student).getByRole('button', { name: '通知家長' }).click();
        const dialog = page.getByRole('dialog', { name: '家長通知' });
        await expect(dialog.getByRole('textbox')).toHaveValue(/4/);
        await step(page, '步驟 3：系統產生家長通知訊息（含堂數 4、學費與期限），按「複製」', 2500);
        const marked = page.waitForResponse((r) => r.url().endsWith('/api/bills/message/parents'));
        await dialog.getByRole('button', { name: '複製' }).click();
        expect((await marked).status()).toBe(200);

        const bill = await hq.ok<{ branchNotified: boolean; parentNotified: boolean }>('GET', `/api/bills/${billId}`);
        expect(bill.branchNotified).toBe(true);
        expect(bill.parentNotified).toBe(true);
        await step(page, '結果：訊息已複製，繳費單標記為「已通知家長」', 500);
      },
      ['clipboard-read', 'clipboard-write'],
    );
  });
});

test.describe.serial('IT-SW-03 學年轉換', () => {
  const student = `測試-泳道三${randomSuffix()}`;
  let studentId = '';
  let hq: Api;

  test.beforeAll(async () => {
    hq = await apiAs('hq');
    const dashboard = await hq.ok<{ executedThisYear: boolean }>('GET', '/api/semester-transfer');
    test.skip(dashboard.executedThisYear, '本年度已執行過學年轉換：此泳道需要本年度尚未執行的資料庫');
    studentId = await createStudent(hq, student);
  });

  test('03-1 執行學年轉換 → 學生年級升級', async ({ browser }) => {
    await segment(browser, 'IT-SW-03-1-執行學年轉換', '手動執行學年轉換', 'hq', async (page) => {
      await newestStudentsFirst(page);
      await expect(row(page, student).getByRole('cell', { name: '國一', exact: true })).toBeVisible();
      await step(page, '轉換前：這位學生是「國一」', 2500);

      await page.goto('/semester-transfer');
      await expect(page.getByRole('region', { name: '學年轉換狀態' })).toContainText('尚未執行');
      await step(page, '步驟：學年轉換頁顯示本年度「尚未執行」→ 立即執行轉換 → 確認執行');
      await page.getByRole('button', { name: '立即執行轉換' }).click();
      const triggered = page.waitForResponse((r) => r.url().endsWith('/api/semester-transfer/trigger'));
      await page.getByRole('button', { name: '確認執行' }).click();
      expect((await triggered).status()).toBe(200);
      await expect(page.getByText(/轉換完成，共更新 \d+ 位學生的年級/)).toBeVisible();
      await step(page, '轉換完成，顯示更新的學生人數', 2500);

      await newestStudentsFirst(page);
      await expect(row(page, student).getByRole('cell', { name: '國二', exact: true })).toBeVisible();
      const grade8 = await selectionId(hq, '/api/grades/selections', '國二');
      expect((await hq.ok<{ gradeId: string }>('GET', `/api/students/${studentId}`)).gradeId).toBe(grade8);
      await step(page, '結果：學生由「國一」升為「國二」', 500);
    });
  });

  test('03-2 再執行一次時被拒', async ({ browser }) => {
    await segment(browser, 'IT-SW-03-2-再次執行被拒', '同一年度再執行一次', 'hq', async (page) => {
      await step(page, '步驟：再次開啟學年轉換頁');
      await page.goto('/semester-transfer');
      await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
      await expect(page.getByText('本年度已完成轉換，為避免重複升級，系統已停用手動執行。')).toBeVisible();
      await page.getByRole('button', { name: '本年度已執行' }).hover({ force: true });
      await step(page, '結果：按鈕改為「本年度已執行」並停用，避免重複升級', 3000);
      // 畫面已停用按鈕；直接呼叫 API 也被拒（400「本年度已執行過」）
      const again = await hq.post('/api/semester-transfer/trigger', {});
      expect(again.status).toBe(400);
      expect(again.body.message).toContain('本年度已執行過');
      await step(page, `直接呼叫執行 API 也被拒：HTTP ${again.status}「${again.body.message}」`, 3000);

      await newestStudentsFirst(page);
      await expect(row(page, student).getByRole('cell', { name: '國二', exact: true })).toBeVisible();
      await step(page, '結果：學生仍是「國二」，沒有被升級兩次', 500);
    });
  });
});

function row(page: Page, name: string) {
  return page.getByRole('row').filter({ hasText: name });
}

async function idOf(api: Api, name: string): Promise<string> {
  const list = await api.ok<{ content: { id: string; name: string }[] }>(
    'GET',
    '/api/students?page=0&size=200&sortBy=createdAt&direction=DESC',
  );
  const found = list.content.find((s) => s.name === name);
  expect(found, '畫面新增的學生要存在於後端').toBeTruthy();
  return found!.id;
}

async function remaining(api: Api, studentId: string): Promise<number> {
  const student = await api.ok<{ remainingClasses: number | null }>('GET', `/api/students/${studentId}`);
  return Number(student.remainingClasses ?? 0);
}

async function createCourse(page: Page, student: string, teacher: string, date: string, start: string, end: string) {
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

/** 以「學生」查詢條件（後端篩選）找到該生的繳費單列。 */
async function openDashboardRow(page: Page, student: string): Promise<void> {
  await page.goto('/payment-dashboard');
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await page.getByPlaceholder('輸入學生姓名').fill(student);
  await page.getByRole('button', { name: '搜尋' }).click();
  await expect(row(page, student)).toHaveCount(1);
}

/** 學生列表中該生的「剩餘課堂」儲存格（依欄位標題找欄位位置）。 */
async function remainingCell(page: Page, name: string) {
  await expect(row(page, name)).toHaveCount(1);
  const headers = (await page.getByRole('columnheader').allInnerTexts()).map((h) => h.trim());
  const index = headers.indexOf('剩餘課堂');
  expect(index, '學生列表要有「剩餘課堂」欄').toBeGreaterThanOrEqual(0);
  return row(page, name).getByRole('cell').nth(index);
}
