import { expect, test } from '@playwright/test';
import { Api, HQ_DEPT_ID, login, randomPassword, randomSuffix } from '../support/api';
import { apiAs, choose, credentials, field } from '../support/ui';
import { VideoEntry, writeManifest } from '../support/video';
import {
  Actor,
  addTemplateCourseViaUi,
  attendViaCalendar,
  billRow,
  br01,
  cellByHeader,
  createAssistantViaUi,
  createBillViaUi,
  builtInBranchRole,
  expectBranchHome,
  createCourseViaUi,
  createDeptViaUi,
  parentDeptId,
  createGradeViaUi,
  createRaiseRuleViaUi,
  createSchoolViaUi,
  createStudentViaUi,
  createSubjectViaUi,
  createTeacherViaUi,
  createTemplateViaUi,
  createTuitionVersionViaUi,
  expectListed,
  filterList,
  fmt,
  generateFromTemplateViaUi,
  expectWeekGenerated,
  gradeName,
  beginFlow,
  endFlow,
  recordSegment,
  remainingCell,
  remainingHours,
  row,
  saveBill,
  say,
  scheduleRow,
  studentCourseTimes,
  plusMinutes,
  setUnitPriceViaUi,
  templateWeek,
  todayIso,
  unitPrice,
  feeRow,
  sameLevels,
  verifyAssistant,
} from '../support/scenario';

/**
 * 《補充測試任務書》任務 B：依泳道圖 B04「補習班營運主流程」重錄第 2 章整合測試 demo。
 * - 同一位學生從階段 0 走到階段 5；每一段是一個 test，整個流程錄成一支影片：總部與分部 A 各一個視窗同時錄影，
 *   結束後以 video-tool.mjs stage 合成格狀影片，存到 docs/quality/test-results/videos/ch2-swimlane/。
 * - 泳道上的活動都在畫面上操作；API 只用來驗證，以及兩件前置作業（結果檔有說明）：
 *   1. 4-1 前把主檔 AUTO_ADD_BILL 改成 true（前端沒有主檔參數頁面）
 *   2. 後端啟動前以一行 SQL 把學年轉換自動執行時間預設為 12-31 23:59（避免排程在 0 階段就先執行）
 * - 分部 A 的帳號使用系統內建的「分部行政人員」角色（種子資料，含權限與前端路由規則）。
 * - 本段需要的後端啟動參數：--app.bill-auto-add.schedule-cron="0 * * * * *"（只限任務 B），且不關閉學年轉換排程。
 * - 帳密只在記憶體；登入頁與助理表單的密碼欄都斷言是 type=password（遮蔽輸入）。
 *
 * 執行：npx playwright test -c playwright.video.config.ts e2e/specs/it-swimlane-full.e2e.ts
 */
const MANIFEST = 'docs/quality/test-results/raw/videos-ch2-swimlane.json';
const DIR = 'ch2-swimlane';
const log: VideoEntry[] = [];

test.afterAll(() => writeManifest(MANIFEST, log));

test.describe.serial('IT-SW 補習班營運主流程（B04 泳道，階段 0～5）', () => {
  const s = randomSuffix();
  const names = {
    deptA: `E2E-分部A-${s}`,
    version: `E2E-學費版本-${s}`,
    assistant: `測試-分部A行政-${s}`,
    account: `e2e-branch-a-${s}`,
    school: `測試學校${s}`,
    subject: `E2E科目${s}`,
    grade: `E2E年級${s}`,
    student: `測試-泳道學生${s}`,
    teacher: `E2E老師${s}`,
    template: `E2E模板${s}`,
  };
  const branchPassword = randomPassword(); // 只在記憶體
  const gradeOrder = 1000 + Math.floor(Math.random() * 8000);
  const raiseAmount = 123;
  const CLASSES = 4; // 4 堂 × 1.5 小時 = 6 小時
  const start = new Date();
  const end = new Date(start.getTime() + 6 * 86_400_000);
  const week = templateWeek(start);
  const weekend = week >= 6;
  // 模板課程時段（今天的星期）：平日 15:10～16:40、18:30～20:00；週末 13:30～15:00、15:10～16:40
  const periods = weekend ? ['13:30', '15:10'] : ['15:10', '18:30'];
  const periodCells = weekend ? ['1330-1500', '1510-1640'] : ['1510-1640', '1830-2000'];

  let hq: Api;
  let hqActor: Actor;
  let branchActor: Actor;
  let branch: Api;
  let role: { id: string; name: string };
  let deptAId = '';
  let versionId = '';
  let unit = 0;
  let studentId = '';
  let autoBillId = '';

  test.beforeAll(async ({ browser }) => {
    hq = await apiAs('hq');
    hqActor = { role: '總部', ...credentials('hq') };
    // 系統內建「分部行政人員」角色（只查 id，不建立）
    role = await builtInBranchRole(hq);
    // 整個營運主流程（階段 0～5）錄成一支影片；換角色時在畫面上重新登入
    await beginFlow(browser, log, {
      file: `${DIR}/IT-SW-補習班營運主流程-階段0至5.webm`,
      title: 'IT-SW　補習班營運主流程（B04 泳道，階段 0～5）',
      permissions: ['clipboard-read', 'clipboard-write'],
      windows: [
        { key: '總部', label: '總部管理者' },
        { key: '分部 A', label: '分部 A 行政人員' },
      ],
    });
  });

  test.afterAll(async () => {
    await endFlow();
  });

  // ─────────────── 階段 0 系統設定 ───────────────

  test('0-1 總部：登入 → 新增分部 A → 學費版本與單價', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-0-1-分部與學費.webm`,
        title: '0-1　總部　登入 → 維護分部與學費設定（UC-06、UC-09）',
        actor: hqActor,
      },
      async (page, notes) => {
        await say(page, '0-1 步驟 1：分部管理 → 新增分部 A，上層分部選「總部」');
        deptAId = await createDeptViaUi(page, hq, names.deptA);
        await filterList(page, '輸入分部名稱', names.deptA);
        await expect(row(page, names.deptA)).toHaveCount(1);
        expect(parentDeptId(deptAId)).toBe(HQ_DEPT_ID);
        await say(page, '結果：分部列表出現分部 A；資料庫 dept_closure 查得直屬上層＝總部', 2000);

        await say(page, '0-1 步驟 2：學費設定 → 新增學費版本，生效日＝今天');
        versionId = await createTuitionVersionViaUi(page, hq, names.version);
        const copied = await unitPrice(hq, versionId, '國一');
        const target = copied === 2600 ? 2700 : 2600;
        await say(
          page,
          `0-1 步驟 3：查看工作底稿 → 國中 → 把 PS1（一對一）國一「個別指導」週一回改為 ${target}`,
        );
        unit = await setUnitPriceViaUi(page, hq, names.version, versionId, target);
        expect(unit).toBe(target);
        await say(
          page,
          `結果：學費版本（生效日 ${todayIso()}）已儲存；國一一對一個別指導週一回單價 ${copied} → ${unit}`,
          500,
        );
        Object.assign(notes, {
          deptAId,
          versionId,
          effectiveDate: todayIso(),
          unitBefore: copied,
          unit,
        });
      },
    );
  });

  test('0-2 總部：新增分部 A 的助理帳號（角色＝分部行政人員）', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-0-2-助理帳號.webm`,
        title: '0-2　總部　建立分部 A 的助理帳號（UC-07）',
        actor: hqActor,
      },
      async (page, notes, rec) => {
        await say(
          page,
          '0-2 步驟：助理管理 → 新增助理：分部＝分部 A、角色＝分部行政人員（系統內建；密碼欄為遮蔽輸入）',
        );
        const masked = await createAssistantViaUi(
          page,
          {
            name: names.assistant,
            account: names.account,
            password: branchPassword,
            dept: names.deptA,
            role: role.name,
          },
          rec.started,
        );
        const verified = await verifyAssistant(hq, names.account, branchPassword, deptAId, role.id);
        expect(verified.deptName).toBe(names.deptA);
        expect(verified.roleName).toBe(role.name);
        branchActor = { role: '分部 A', account: names.account, password: branchPassword };
        branch = new Api(await login(names.account, branchPassword));
        await say(
          page,
          '結果：助理列表出現新帳號；後端確認分部＝分部 A、角色＝分部行政人員，可用設定的密碼登入',
          500,
        );
        Object.assign(notes, {
          account: names.account,
          passwordField: masked,
          roleName: role.name,
        });
      },
    );
  });

  test('0-3 總部：新增加薪規則', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-0-3-加薪規則.webm`,
        title: '0-3　總部　設定加薪規則（UC-11）',
        actor: hqActor,
      },
      async (page, notes) => {
        await say(
          page,
          `0-3 步驟：加薪規則 → 新增：科目＝國文、加薪金額 ${raiseAmount}（老師、學生、等級皆不限）`,
        );
        await createRaiseRuleViaUi(page, { subject: '國文', amount: raiseAmount });
        await expect(page).toHaveURL(/\/raise-rules(\?|$)/);
        const listed = page.waitForResponse(
          (r) => r.url().includes('/api/raise-rules?') && r.url().includes('direction=DESC'),
        );
        await page.getByRole('combobox', { name: '建立時間（舊→新）' }).click();
        await page.getByRole('option', { name: '建立時間（新→舊）' }).click();
        await listed;
        const ruleRow = page
          .getByRole('row')
          .filter({ hasText: '國文' })
          .filter({ hasText: String(raiseAmount) });
        await expect(ruleRow.first()).toBeVisible();
        const rules = await hq.ok<{
          content: { amount: number; subjectName?: string; teacherId?: string | null }[];
        }>('GET', '/api/raise-rules?page=0&size=200&sortBy=createdAt&direction=DESC');
        const rule = rules.content.find(
          (r) => Number(r.amount) === raiseAmount && r.subjectName === '國文',
        );
        expect(rule, '後端查得新規則').toBeTruthy();
        expect(rule!.teacherId ?? null).toBeNull();
        await say(page, `結果：規則列表出現「國文 +${raiseAmount}」；後端查得同一筆規則`, 500);
        Object.assign(notes, { raiseAmount });
      },
    );
  });

  test('0-4 分部 A：登入 → 首頁統計', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-0-4-分部登入首頁.webm`,
        title: '0-4　分部 A　登入並查看首頁統計（UC-06、UC-18）',
        actor: branchActor,
      },
      async (page, notes) => {
        await say(page, '0-4 步驟：分部 A 登入後進入首頁，查看「分部待辦統計」與側邊選單');
        const home = await expectBranchHome(page, branch, deptAId);
        const shortcuts = page.getByRole('region', { name: '常用功能' });
        for (const label of ['前往課程', '前往學生管理', '前往繳費管理', '前往老師管理']) {
          await expect(shortcuts.getByText(label)).toBeVisible();
        }
        await say(
          page,
          '結果：分部版首頁與待辦統計（＝/api/statistic）；選單只有分部業務頁面；後端確認分部＝分部 A、角色＝分部行政人員',
          500,
        );
        Object.assign(notes, {
          ...home.todo,
          roleName: home.roleName,
          routeAccessRule: home.ruleId,
          visibleMenus: Object.entries(home.menus)
            .filter(([, v]) => v)
            .map(([k]) => k),
        });
      },
    );
  });

  test('0-5 分部 A：新增學校、科目、年級', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-0-5-學校科目年級.webm`,
        title: '0-5　分部 A　維護學校、科目與年級（UC-08）',
        actor: branchActor,
      },
      async (page, notes) => {
        await say(page, '0-5 步驟 1：學校管理 → 新增學校');
        await createSchoolViaUi(page, names.school);
        await expectListed(page, '/schools', '輸入學校名稱', names.school);
        await say(page, '0-5 步驟 2：科目管理 → 新增科目');
        await createSubjectViaUi(page, names.subject);
        await expectListed(page, '/subjects', '輸入科目名稱', names.subject);
        await say(page, `0-5 步驟 3：年級管理 → 新增年級（升級排序 ${gradeOrder}）`);
        await createGradeViaUi(page, names.grade, gradeOrder);
        await expectListed(page, '/grades', '輸入年級名稱', names.grade);
        const values = async (path: string) =>
          (await branch.ok<{ value: string }[]>('GET', path)).map((x) => x.value);
        expect(await values('/api/schools/selections')).toContain(names.school);
        expect(await values('/api/subjects/selections')).toContain(names.subject);
        expect(await values('/api/grades/selections')).toContain(names.grade);
        await say(page, '結果：學校、科目、年級三個列表都出現新資料；後端選單 API 也查得到', 500);
        Object.assign(notes, { gradeOrder });
      },
    );
  });

  // ─────────────── 階段 1 建檔 ───────────────

  test('1-1 分部 A：新增學生 → 新增老師', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-1-1-學生與老師.webm`,
        title: '1-1　分部 A　建立學生與老師資料（UC-12、UC-10）',
        actor: branchActor,
      },
      async (page, notes) => {
        await say(
          page,
          '1-1 步驟 1：學生管理 → 新增學生（國一、0-5 新增的學校；學費版本留「使用系統預設」）',
        );
        studentId = await createStudentViaUi(page, branch, {
          name: names.student,
          grade: '國一',
          school: names.school,
        });
        const detail = await branch.ok<{ tuitionFeeVersionId: string; deptId: string }>(
          'GET',
          `/api/students/${studentId}`,
        );
        expect(detail.tuitionFeeVersionId).toBe(versionId);
        expect(detail.deptId).toBe(deptAId);
        await page.goto(`/students/${studentId}`);
        await expect(field(page, '學費版本')).toContainText(names.version);
        await say(
          page,
          '學生資料：學費版本＝0-1 建立的版本（系統依生效日帶入）；後端確認學生屬於分部 A',
          2500,
        );

        await say(page, '1-1 步驟 2：老師管理 → 新增老師（到職日＝今天）');
        const teacherId = await createTeacherViaUi(page, branch, names.teacher);
        await filterList(page, '輸入姓名', names.teacher);
        await expect(row(page, names.teacher)).toHaveCount(1);
        await say(page, '結果：老師列表出現新老師；後端查得同一位老師', 500);
        Object.assign(notes, {
          studentId,
          teacherId,
          studentVersionId: detail.tuitionFeeVersionId,
        });
      },
    );
  });

  test('1-2 分部 A：建立課表模板（名稱、期間、模板課程）', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-1-2-課表模板.webm`,
        title: '1-2　分部 A　建立課表模板並安排課程（UC-14）',
        actor: branchActor,
      },
      async (page, notes) => {
        await say(page, `1-2 步驟 1：課表模板 → 新增模板（期間 ${todayIso()} 起 7 天）`);
        await createTemplateViaUi(page, names.template, start, end);
        await say(
          page,
          `1-2 步驟 2：查看課表 → 在今天的星期（星期${'一二三四五六日'[week - 1]}）${periods.join('、')} 兩個時段各排一堂國文`,
        );
        for (const period of periods) {
          await addTemplateCourseViaUi(page, {
            template: names.template,
            week,
            periodStart: period,
            teacher: names.teacher,
            student: names.student,
          });
        }
        const templates = await branch.ok<{ content: { id: string; name: string }[] }>(
          'GET',
          `/api/template?name=${encodeURIComponent(names.template)}&page=0&size=10`,
        );
        const templateId = templates.content.find((t) => t.name === names.template)!.id;
        const schedule = await branch.ok<{
          courses: {
            week: number;
            course: Record<
              string,
              Record<string, { student_name: string; start_time: string; end_time: string }[]>
            >;
          }[];
        }>('GET', `/api/template/${templateId}/schedule`);
        const items = schedule.courses
          .flatMap((day) =>
            Object.values(day.course ?? {}).flatMap((byColumn) => Object.values(byColumn).flat()),
          )
          .filter((item) => item.student_name === names.student);
        // 模板課程的開始～結束時間要正好是所選時段（每堂 1.5 小時）
        expect(
          items.map((item) => `${item.start_time.slice(0, 5)}-${item.end_time.slice(0, 5)}`).sort(),
        ).toEqual(periods.map((p) => `${p}-${plusMinutes(p, 90)}`).sort());
        const curriculumCount = items.length;
        await page.goto('/course-templates');
        await expect(row(page, names.template)).toHaveCount(1);
        await say(
          page,
          '結果：模板列表出現新模板；模板課表有兩堂模板課程（後端模板課表查得同一位學生）',
          500,
        );
        Object.assign(notes, { templateId, week, periods, curriculumCount });
      },
    );
  });

  // ─────────────── 階段 2 開單與收款 ───────────────

  test('2-1 分部 A：開立繳費單 → 系統試算 → 存成未繳費', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-2-1-開單試算.webm`,
        title: '2-1　分部 A　開立繳費單（UC-01）',
        actor: branchActor,
      },
      async (page, notes) => {
        await say(
          page,
          `2-1 步驟：學生的繳費單 → 新增：國文、一對一、週一回、個別指導 × 1、${CLASSES} 堂`,
        );
        const { fee, levelId } = await feeRow(branch, versionId, '國一');
        expect(fee).toBe(unit);
        const { request } = await createBillViaUi(page, studentId, CLASSES, levelId);
        expect(
          sameLevels(request.teacherLevel, { [levelId]: 1 }),
          '試算請求的師資別＝個別指導 × 1',
        ).toBe(true);
        const expected = br01(unit, CLASSES);
        await expect(page.getByPlaceholder('待計算').first()).toHaveValue(
          new RegExp(`^${fmt(expected.tuition)}$`),
        );
        await expect(page.getByPlaceholder('待計算').nth(1)).toHaveValue(
          new RegExp(`^${fmt(expected.supplement)}$`),
        );
        await say(
          page,
          `系統試算：月數 ${expected.months}、折扣 ${expected.rate} → 學費 ${expected.tuition}（＝0-1 單價 ${unit} × ${expected.months}）、補充費 ${expected.supplement}，與 BR-01 一致`,
          3000,
        );
        const billId = await saveBill(page, studentId);
        await expect(page.getByRole('row').filter({ hasText: '未繳費' })).toHaveCount(1);
        expect(await remainingHours(branch, studentId)).toBe(0);
        await expect(await remainingCell(page, names.student)).toHaveText('0');
        const bill = await branch.ok<{ status: string }>('GET', `/api/bills/${billId}`);
        expect(bill.status).toBe('未繳費');
        await say(
          page,
          '結果：繳費單存成「未繳費」；已購時數不變（學生列表剩餘課堂 0，後端 0）',
          500,
        );
        Object.assign(notes, { billId, ...expected, unit });
      },
    );
  });

  test('2-2 分部 A：列印收據 → 已繳費 → 已購時數增加', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-2-2-列印收據.webm`,
        title: '2-2　分部 A　收款後列印收據（UC-02）',
        actor: branchActor,
      },
      async (page, notes) => {
        await say(
          page,
          '2-2 步驟：繳費儀表板 → 查詢這位學生 → 勾選繳費單 →「批次列印」→「列印收據」',
        );
        await page.goto('/payment-dashboard');
        await page.getByRole('button', { name: '展開', exact: true }).click();
        await page.getByPlaceholder('輸入學生姓名').fill(names.student);
        await page.getByRole('button', { name: '搜尋' }).click();
        await expect(row(page, names.student)).toHaveCount(1);
        await row(page, names.student).getByRole('checkbox').check();
        await page.getByRole('button', { name: '批次列印' }).click();
        const download = page.waitForEvent('download');
        await page.getByRole('button', { name: '列印收據' }).click();
        const file = (await download).suggestedFilename();
        const bills = async () =>
          (
            await branch.ok<{ content: { id: string; status: string }[] }>(
              'GET',
              `/api/bills?studentId=${studentId}&size=50`,
            )
          ).content;
        await expect.poll(async () => (await bills()).map((b) => b.status)).toEqual(['已繳費']);
        await page.getByRole('button', { name: '搜尋' }).click();
        await expect(await cellByHeader(page, names.student, '狀態')).toHaveText('已繳費');
        await say(page, `收據已下載（${file}）；繳費單狀態改為「已繳費」`, 2500);
        const hours = CLASSES * 1.5;
        expect(await remainingHours(branch, studentId)).toBe(hours);
        await expect(await remainingCell(page, names.student)).toHaveText(String(hours));
        await say(
          page,
          `結果：已購時數增加，剩餘課堂 0 → ${hours}（${CLASSES} 堂 × 1.5 小時）`,
          500,
        );
        Object.assign(notes, { download: file, remaining: hours });
      },
    );
  });

  // ─────────────── 階段 3 排課與點名 ───────────────

  test('3-1 分部 A：新增課程：一堂成功、一堂超過額度被拒', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-3-1-排課額度.webm`,
        title: '3-1　分部 A　新增課程與可排時數檢查（UC-03）',
        actor: branchActor,
      },
      async (page, notes) => {
        const today = todayIso();
        await say(page, '3-1 步驟 1：新增 1.5 小時的課程（今天 08:00～09:30），可排 6 小時');
        const ok = page.waitForResponse(
          (r) => r.url().endsWith('/api/course') && r.request().method() === 'POST',
        );
        await createCourseViaUi(page, {
          student: names.student,
          teacher: names.teacher,
          date: today,
          start: '08:00',
          end: '09:30',
        });
        expect((await ok).status()).toBe(200);
        await expect(page).toHaveURL(/\/courses(\?|$)/);
        await say(page, '可排時數足夠（是）→ 建立課程與出席紀錄', 2500);

        await say(page, '3-1 步驟 2：再新增 5 小時的課程（10:00～15:00），只剩 4.5 小時可排');
        const rejected = page.waitForResponse(
          (r) => r.url().endsWith('/api/course') && r.request().method() === 'POST',
        );
        await createCourseViaUi(page, {
          student: names.student,
          teacher: names.teacher,
          date: today,
          start: '10:00',
          end: '15:00',
        });
        const response = await rejected;
        expect(response.status()).toBe(400);
        const message = String((await response.json()).message ?? '');
        expect(message).toContain('已付款課程額度不足');
        await expect(page.getByText(/已付款課程額度不足/)).toBeVisible();
        await expect(page).toHaveURL(/\/courses\/new/);
        await say(
          page,
          '結果：可排時數不足（否）→ 顯示「已付款課程額度不足」，不建立課程；須先開立繳費單並完成收款（即 2-1、2-2）',
          500,
        );
        Object.assign(notes, { rejectedStatus: response.status(), rejectedMessage: message });
      },
    );
  });

  test('3-2 分部 A：由課表模板產生課程', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-3-2-模板產生課程.webm`,
        title: '3-2　分部 A　由課表模板安排課程（UC-14）',
        actor: branchActor,
      },
      async (page, notes) => {
        await say(page, '3-2 步驟：課表模板 →「建立課程」→ 勾選第 1 週（預計建立 2 堂）→ 建立');
        await generateFromTemplateViaUi(page, names.template, 2);
        // 產品成功時沒有提示訊息，只關閉對話框；重新開啟「建立課程」確認第 1 週已變成「已建立 2 堂」（不可再選）
        const week1 = await expectWeekGenerated(page, names.template, 2);
        await say(
          page,
          '結果：第 1 週顯示「已建立 2 堂」且不能再選（後端 generation-preview＝COMPLETED、2 堂；共 3 小時，在剩餘 4.5 小時額度內）',
          2000,
        );
        await page.keyboard.press('Escape');
        Object.assign(notes, week1);
      },
    );
  });

  test('3-3 分部 A：學生課表看得到 3-1 與 3-2 的課', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-3-3-學生課表.webm`,
        title: '3-3　分部 A　於學生課表確認課程（UC-13）',
        actor: branchActor,
      },
      async (page, notes) => {
        await say(page, '3-3 步驟：學生管理 → 這位學生的課表 → 列表檢視');
        await page.goto(`/students/${studentId}/schedules`);
        await page.getByRole('button', { name: '列表', exact: true }).click();
        const today = todayIso();
        for (const startTime of ['08:00', ...periods]) {
          const course = scheduleRow(page, today, names.teacher, startTime);
          await expect(course).toHaveCount(1);
          await expect(course).toContainText('國文');
        }
        const expected = ['08:00', ...periods].map((p) => `${p}-${plusMinutes(p, 90)}`).sort();
        const backend = await studentCourseTimes(branch, studentId, names.student, today);
        expect(backend).toEqual(expected);
        await say(
          page,
          `結果：今天有 3 堂國文：08:00（3-1 新增）與 ${periods.join('、')}（3-2 由模板產生）；後端課表 API 相同`,
          500,
        );
        Object.assign(notes, { backendCourses: backend });
      },
    );
  });

  test('3-4 分部 A：上課後點名 → 扣除時數', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-3-4-點名扣時數.webm`,
        title: '3-4　分部 A　上課後點名（UC-04）',
        actor: branchActor,
      },
      async (page, notes) => {
        const cells = ['0800-0930', ...periodCells];
        let expected = CLASSES * 1.5;
        for (const period of cells) {
          await say(
            page,
            `3-4 步驟：課程查詢行事曆 → 點選 ${period} 的課 → 點名：出席、1.5 小時 → 儲存`,
          );
          await attendViaCalendar(page, names.student, period, '1.5');
          expected -= 1.5;
          expect(await remainingHours(branch, studentId)).toBe(expected);
        }
        await expect(await remainingCell(page, names.student)).toHaveText(String(expected));
        await say(
          page,
          `結果：剩餘時數 6 → ${expected}（已點名 4.5 小時），${expected} ≤ 已購 6 小時的 25%`,
          500,
        );
        Object.assign(notes, { remaining: expected, purchased: CLASSES * 1.5 });
      },
    );
  });

  // ─────────────── 階段 4 繳費追蹤與通知 ───────────────

  test('4-1 系統排程：自動開立續費繳費單', async ({ browser }) => {
    test.setTimeout(300_000);
    // 前置作業 2：AUTO_ADD_BILL 改成 true（API；前端沒有主檔參數頁面）
    const masters = await hq.ok<{
      content: { id: string; name: string; value: string; description?: string }[];
    }>('GET', '/api/master-data?page=0&size=200');
    const flag = masters.content.find((m) => m.name === 'AUTO_ADD_BILL');
    expect(flag, '主檔要有 AUTO_ADD_BILL').toBeTruthy();
    const before = flag!.value;
    await hq.ok('PUT', `/api/master-data/${flag!.id}`, {
      name: flag!.name,
      value: 'true',
      description: flag!.description ?? null,
    });

    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-4-1-自動續費單.webm`,
        title: '4-1　系統排程　找出剩餘時數 ≤ 已購 25% 的學生 → 自動開立續費繳費單（FR-7.3）',
        actor: branchActor,
        roleLabel: '系統排程（以分部 A 畫面觀察）',
      },
      async (page, notes) => {
        await say(
          page,
          '說明：正式環境每天 22:00 執行；本次測試以啟動參數改成每分鐘執行，AUTO_ADD_BILL 已設為 true',
          3000,
        );
        await page.goto(`/students/${studentId}/bills`);
        const unpaid = page.getByRole('row').filter({ hasText: '未繳費' });
        const started = Date.now();
        let waited = 0;
        while ((await unpaid.count()) === 0 && Date.now() - started < 70_000) {
          await say(
            page,
            `4-1 等待排程：每 10 秒重新整理繳費單列表（已等 ${Math.round((Date.now() - started) / 1000)} 秒）`,
            10_000,
          );
          await page.reload();
          await expect(page.getByRole('row').filter({ hasText: '已繳費' })).toHaveCount(1);
        }
        waited = Math.round((Date.now() - started) / 1000);
        await expect(unpaid).toHaveCount(1);
        const bills = (
          await branch.ok<{ content: { id: string; status: string }[] }>(
            'GET',
            `/api/bills?studentId=${studentId}&size=50`,
          )
        ).content;
        const unpaidBills = bills.filter((b) => b.status === '未繳費');
        expect(unpaidBills).toHaveLength(1);
        autoBillId = unpaidBills[0].id;
        // 列表 API 沒有備註欄位，改查單張繳費單（BillViewModal 有 comment）
        const auto = await branch.ok<{ status: string; comment: string | null }>(
          'GET',
          `/api/bills/${autoBillId}`,
        );
        expect(auto.status).toBe('未繳費');
        expect(auto.comment).toBe('AUTO_ADD_BILL');
        await say(
          page,
          `結果：約 ${waited} 秒後出現一張「未繳費」的續費單；後端：備註 AUTO_ADD_BILL、狀態未繳費`,
          500,
        );
        Object.assign(notes, {
          autoAddBillBefore: before,
          autoAddBillAfter: 'true',
          waitedSeconds: waited,
          autoBillId,
        });
      },
    );
  });

  test('4-2 總部：繳費儀表板查詢未繳費 → 通知分部', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-4-2-總部通知分部.webm`,
        title: '4-2　總部　查詢未繳費的繳費單 → 通知分部繳費（UC-15、UC-16）',
        actor: hqActor,
      },
      async (page, notes) => {
        await say(page, '4-2 步驟 1：繳費儀表板 → 學生＝這位學生、繳費狀態＝未繳費 → 搜尋');
        await page.goto('/payment-dashboard');
        await page.getByRole('button', { name: '展開', exact: true }).click();
        await page.getByPlaceholder('輸入學生姓名').fill(names.student);
        await choose(page, field(page, '繳費狀態'), '未繳費');
        await page.getByRole('button', { name: '搜尋' }).click();
        await expect(row(page, names.student)).toHaveCount(1);
        await expect(billRow(page, names.student, '未繳費')).toHaveCount(1);
        await say(page, '找到 4-1 系統自動開立的續費單（未繳費、尚未通知分部）', 2500);
        await say(page, '4-2 步驟 2：按「通知分部」→「確認通知」');
        await billRow(page, names.student, '未繳費')
          .getByRole('button', { name: '通知分部' })
          .click();
        await expect(page.getByRole('dialog', { name: '通知分部' })).toBeVisible();
        const delivered = page.waitForResponse((r) =>
          r.url().endsWith('/api/bills/message/department'),
        );
        await page.getByRole('button', { name: '確認通知' }).click();
        expect((await delivered).status()).toBe(200);
        await expect(
          billRow(page, names.student, '未繳費').getByRole('button', { name: '通知分部' }),
        ).toBeDisabled();
        const bill = await hq.ok<{ branchNotified: boolean }>('GET', `/api/bills/${autoBillId}`);
        expect(bill.branchNotified).toBe(true);
        await say(page, '結果：已通知分部，「通知分部」改為停用；後端 branchNotified＝true', 500);
        Object.assign(notes, { branchNotified: bill.branchNotified });
      },
    );
  });

  test('4-3 分部 A：收件匣 → 通知家長 → 複製訊息 → 標記已通知', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-4-3-分部通知家長.webm`,
        title: '4-3　分部 A　查看分部繳費通知 → 通知家長並標記已通知（UC-17、UC-15）',
        actor: branchActor,
        permissions: ['clipboard-read', 'clipboard-write'],
      },
      async (page, notes) => {
        await say(page, '4-3 步驟 1：分部繳費通知收件匣');
        await page.goto('/department-notifications');
        await expect(page.getByText(new RegExp(`學生 ${names.student}`))).toBeVisible();
        await say(page, '收件匣出現總部的通知（這位學生的續費單）', 2500);
        await say(
          page,
          '4-3 步驟 2：繳費儀表板 → 這張單的「通知家長」→ 系統產生家長訊息 →「複製」',
        );
        await page.goto('/payment-dashboard');
        await page.getByRole('button', { name: '展開', exact: true }).click();
        await page.getByPlaceholder('輸入學生姓名').fill(names.student);
        await choose(page, field(page, '繳費狀態'), '未繳費');
        await page.getByRole('button', { name: '搜尋' }).click();
        const target = billRow(page, names.student, '未繳費');
        await expect(target).toHaveCount(1);
        await expect(target.getByRole('button', { name: '通知家長' })).toBeEnabled();
        await target.getByRole('button', { name: '通知家長' }).click();
        const dialog = page.getByRole('dialog', { name: '家長通知' });
        await expect(dialog.getByRole('textbox')).toHaveValue(new RegExp(String(CLASSES)));
        const marked = page.waitForResponse((r) => r.url().endsWith('/api/bills/message/parents'));
        await dialog.getByRole('button', { name: '複製' }).click();
        expect((await marked).status()).toBe(200);
        const bill = await branch.ok<{ branchNotified: boolean; parentNotified: boolean }>(
          'GET',
          `/api/bills/${autoBillId}`,
        );
        expect(bill.branchNotified).toBe(true);
        expect(bill.parentNotified).toBe(true);
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: '搜尋' }).click();
        await expect(await cellByHeader(page, names.student, '家長通知')).toContainText('已通知');
        await say(
          page,
          '結果：訊息已複製；家長通知狀態為「已通知」（後端 parentNotified＝true）',
          500,
        );
        Object.assign(notes, { parentNotified: bill.parentNotified });
      },
    );
  });

  // ─────────────── 階段 5 學年轉換 ───────────────

  test('5-1 總部：設定自動轉換時間 → 系統排程自動執行', async ({ browser }) => {
    test.setTimeout(360_000);
    expect(await gradeName(hq, studentId)).toBe('國一');
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-5-1-自動學年轉換.webm`,
        title: '5-1　總部　設定學年轉換 → 系統排程在設定時間自動執行（UC-05、FR-7.4）',
        actor: hqActor,
      },
      async (page, notes) => {
        await page.goto('/semester-transfer');
        const status = page.getByRole('region', { name: '學年轉換狀態' });
        await expect(status).toContainText('尚未執行');
        // 目標時間：至少 45 秒後的下一個整分（排程每分鐘第 0 秒檢查）
        const target = new Date(Math.ceil((Date.now() + 45_000) / 60_000) * 60_000);
        const pad = (n: number) => String(n).padStart(2, '0');
        const md = `${pad(target.getMonth() + 1)}/${pad(target.getDate())}`;
        const hm = `${pad(target.getHours())}:${pad(target.getMinutes())}`;
        await say(
          page,
          `5-1 步驟 1：自動轉換設定：執行日期＝今天（${md}）、執行時間＝${hm} → 儲存設定`,
        );
        // p-datepicker 外層元件也帶 placeholder，要指定裡面的 input；逐字輸入（同使用者鍵盤輸入）
        for (const [placeholder, value] of [
          ['選擇月、日', md],
          ['選擇時間', hm],
        ] as const) {
          const input = page.locator(`input[placeholder="${placeholder}"]`);
          await input.click();
          await input.fill('');
          await input.pressSequentially(value, { delay: 80 });
          await page.keyboard.press('Escape');
          await expect(input).toHaveValue(value);
        }
        const saved = page.waitForResponse(
          (r) =>
            r.url().endsWith('/api/semester-transfer/settings') && r.request().method() === 'PUT',
        );
        await page.getByRole('button', { name: '儲存設定' }).click();
        expect((await saved).status()).toBe(200);
        await expect(page.getByText('自動轉換設定已儲存')).toBeVisible();
        const settings = await hq.ok<{ autoTriggerValue: string }>('GET', '/api/semester-transfer');
        expect(settings.autoTriggerValue.startsWith(`${md.replace('/', '-')}T${hm}`)).toBe(true);
        await say(
          page,
          `設定已儲存（後端 autoTriggerValue＝${settings.autoTriggerValue}）；等待排程在 ${hm} 自動執行`,
          2500,
        );

        const started = Date.now();
        while (
          !(await status.textContent())?.includes('已完成') &&
          Date.now() - started < 150_000
        ) {
          await say(
            page,
            `5-1 等待排程：每 15 秒重新整理（已等 ${Math.round((Date.now() - started) / 1000)} 秒）`,
            15_000,
          );
          await page.reload();
          await expect(status).toBeVisible();
        }
        const waited = Math.round((Date.now() - started) / 1000);
        await expect(status).toContainText('已完成');
        await expect(page.getByRole('row').filter({ hasText: '系統自動' })).toHaveCount(1);
        const dashboard = await hq.ok<{
          executedThisYear: boolean;
          histories: { triggerType: string; transferredStudentCount: number }[];
        }>('GET', '/api/semester-transfer');
        expect(dashboard.executedThisYear).toBe(true);
        expect(dashboard.histories[0].triggerType).toBe('AUTOMATIC');
        await say(
          page,
          `結果：約 ${waited} 秒後本年度狀態顯示「已完成」，執行紀錄為「系統自動」（後端 triggerType＝AUTOMATIC）`,
          500,
        );
        Object.assign(notes, {
          autoTriggerValue: settings.autoTriggerValue,
          waitedSeconds: waited,
          transferred: dashboard.histories[0].transferredStudentCount,
        });
      },
    );
  });

  test('5-2 分部 A：學生升到下一個年級', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-5-2-學生升級.webm`,
        title: '5-2　分部 A　確認學生升級至下一年級（UC-05）',
        actor: branchActor,
      },
      async (page, notes) => {
        await say(page, '5-2 步驟：學生管理 → 打開這位學生的資料');
        await page.goto(`/students/${studentId}`);
        await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(names.student);
        await expect(field(page, '年級')).toContainText('國二');
        const grade = await gradeName(branch, studentId);
        expect(grade).toBe('國二');
        await say(page, '結果：學生由「國一」升為「國二」（後端同）', 500);
        Object.assign(notes, { grade });
      },
    );
  });

  test('5-3 總部：再執行一次學年轉換被拒', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/IT-SW-5-3-再次執行被拒.webm`,
        title: '5-3　總部　同一年度再執行一次學年轉換（UC-05、每年度只能成功一次）',
        actor: hqActor,
      },
      async (page, notes) => {
        await page.goto('/semester-transfer');
        await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
        await expect(
          page.getByText('本年度已完成轉換，為避免重複升級，系統已停用手動執行。'),
        ).toBeVisible();
        await page.getByRole('button', { name: '本年度已執行' }).hover({ force: true });
        await say(page, '畫面：手動執行按鈕改為「本年度已執行」並停用', 2500);
        const again = await hq.post('/api/semester-transfer/trigger', {});
        expect(again.status).toBe(400);
        expect(again.body.message).toContain('本年度已執行過');
        expect(await gradeName(hq, studentId)).toBe('國二');
        await say(
          page,
          `直接呼叫執行 API 也被拒：HTTP ${again.status}「${again.body.message}」；學生仍是國二`,
          500,
        );
        Object.assign(notes, { status: again.status, message: again.body.message });
      },
    );
  });
});
