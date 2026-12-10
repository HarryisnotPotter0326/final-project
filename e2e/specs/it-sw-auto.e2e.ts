import { expect, test } from '@playwright/test';
import {
  Api,
  createAccount,
  createBill,
  createDept,
  createTeacher,
  login,
  randomSuffix,
  selectionId,
} from '../support/api';
import { apiAs, credentials, field } from '../support/ui';
import { VideoEntry, writeManifest } from '../support/video';
import {
  Actor,
  billRow,
  builtInBranchRole,
  dbQuery,
  gradeName,
  recordSegment,
  remainingCell,
  say,
  todayIso,
} from '../support/scenario';

/**
 * 需要「後端排程開啟」的兩項（後端以 ch2 模式啟動：自動開單每分鐘、學年轉換排程開啟；獨立資料庫 XP_E2E_DB）：
 * 1. F 第 2.2 節 IT-SW-06 步驟 4：另一份本年度尚未轉換之測試資料，總部設定自動轉換時間 → 排程以「系統自動」執行一次。
 * 2. E 情境二「續費收款」（E2E-S2-11）：同一張自動續費單確認收款 → 查看課程額度。
 * 前置資料（學生、已收款繳費單、3 堂點名、AUTO_ADD_BILL、通知分部／家長）以 API 建立，前面各列已另有錄影驗證；
 * 錄影只含步驟表上本項之操作。
 *
 * 執行：npx playwright test -c playwright.video.config.ts e2e/specs/it-sw-auto.e2e.ts --workers=1
 */
const itswLog: VideoEntry[] = [];
const s2Log: VideoEntry[] = [];
test.afterAll(() => {
  writeManifest('docs/quality/test-results/raw/videos-ch2-itsw.json', itswLog);
  writeManifest('docs/quality/test-results/raw/videos-ch3-scenarios.json', s2Log);
});

const uuid = (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('不合法的 ID');
  return id;
};

function balanceRows(studentId: string): string[] {
  const out = dbQuery(
    `select s.name || '|' || t.name || '|' || b.purchased_hours || '|' || b.consumed_hours || '|' || b.remaining_hours
     from student_course_balance b join subject s on s.id = b.subject_id join teaching_method t on t.id = b.teaching_method_id
     where b.student_id = '${uuid(studentId)}' and not b.is_deleted`,
  );
  return out ? out.split('\n') : [];
}

test.describe.serial('排程相關：IT-SW-06 步驟 4、E2E-S2-11', () => {
  const s = randomSuffix();
  let hq: Api;
  let hqActor: Actor;
  let role: { id: string; name: string };

  test.beforeEach(() => test.setTimeout(600_000));
  test.beforeAll(async () => {
    hq = await apiAs('hq');
    hqActor = { role: '總部管理者', ...credentials('hq') };
    role = await builtInBranchRole(hq);
  });

  test('IT-SW-06 步驟 4 自動轉換', async ({ browser }) => {
    expect(
      (await hq.ok<{ executedThisYear: boolean }>('GET', '/api/semester-transfer'))
        .executedThisYear,
    ).toBe(false);
    const A = await createDept(hq, `測試-06自動A-${s}`);
    const B = await createDept(hq, `測試-06自動B-${s}`);
    const schools = await hq.ok<{ key: string }[]>('GET', '/api/schools/selections');
    const make = async (name: string, deptId: string, grade: string) =>
      (
        await hq.ok<{ id: string }>('POST', '/api/students', {
          name,
          birthDate: '2010-04-01',
          schoolId: schools[0].key,
          gradeId: await selectionId(hq, '/api/grades/selections', grade),
          deptId,
          phoneNumber: '0912345678',
          contactPersonInfos: [{ name: '測試家長', relationship: '母', phoneNumber: '0912000000' }],
        })
      ).id;
    const names = { a: `測試-甲2-${s}`, b: `測試-乙2-${s}`, c: `測試-丙2-${s}` };
    const ids = {
      a: await make(names.a, A, '國一'),
      b: await make(names.b, B, '國二'),
      c: await make(names.c, B, '高三'),
    };
    const snapshot = () =>
      dbQuery(
        `select s.name || '|' || s.dept_id from student s where s.id in ('${ids.a}','${ids.b}','${ids.c}') order by s.name`,
      );
    const before = snapshot();

    await recordSegment(
      browser,
      itswLog,
      {
        file: 'ch2-itsw/IT-SW-06-3-自動學年轉換.webm',
        title: 'IT-SW-06　總部　步驟 4：自動轉換設定 → 系統排程自動執行',
        actor: hqActor,
      },
      async (page, notes) => {
        await page.goto('/semester-transfer');
        const status = page.getByRole('region', { name: '學年轉換狀態' });
        await expect(status).toContainText('尚未執行');
        const total = (
          await hq.ok<{ affectedStudentCount: number }>('GET', '/api/semester-transfer')
        ).affectedStudentCount;
        const target = new Date(Math.ceil((Date.now() + 75_000) / 60_000) * 60_000);
        const pad = (n: number) => String(n).padStart(2, '0');
        const md = `${pad(target.getMonth() + 1)}/${pad(target.getDate())}`;
        const hm = `${pad(target.getHours())}:${pad(target.getMinutes())}`;
        await say(
          page,
          `步驟 4：本年度尚未執行（預計轉換 ${total} 人）；自動轉換設定：執行日期＝${md}、執行時間＝${hm}（數分鐘內）→ 儲存設定`,
        );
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
        await say(page, `已儲存；等待到達 ${hm}`, 2000);
        const started = Date.now();
        while (
          !(await status.textContent())?.includes('已完成') &&
          Date.now() - started < 200_000
        ) {
          await say(
            page,
            `等待排程：每 15 秒重新整理（已等 ${Math.round((Date.now() - started) / 1000)} 秒）`,
            15_000,
          );
          await page.reload();
          await expect(status).toBeVisible();
        }
        const waited = Math.round((Date.now() - started) / 1000);
        await expect(status).toContainText('已完成');
        const history = page.locator('.history-panel tbody tr');
        await expect(history).toHaveCount(1);
        await expect(history.first()).toContainText('系統自動');
        await expect(history.first()).toContainText(`${total} 人`);
        const historyText = (await history.first().innerText()).replace(/\s+/g, ' ');
        await say(page, `到達設定時間後以「系統自動」執行：${historyText}`, 2500);

        const expected: Record<string, string> = { a: '國二', b: '國三', c: '高三' };
        for (const k of ['a', 'b', 'c'] as const) {
          await page.goto(`/students/${ids[k]}`);
          await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(names[k]);
          await expect(field(page, '年級')).toContainText(expected[k]);
          expect(await gradeName(hq, ids[k])).toBe(expected[k]);
        }
        expect(snapshot()).toBe(before);
        await say(
          page,
          '學生升級結果與手動執行相同：甲 國二、乙 國三、丙 仍為高三；姓名、分部不變',
          2500,
        );

        // 之後不再執行：等過下一次排程檢查（每分鐘第 0 秒）再確認紀錄仍只有 1 筆
        const nextCheck = Math.ceil((Date.now() + 5_000) / 60_000) * 60_000 + 10_000;
        await page.goto('/semester-transfer');
        await say(
          page,
          '等待下一次排程檢查後再確認執行紀錄',
          Math.max(1000, nextCheck - Date.now()),
        );
        await page.reload();
        await expect(page.locator('.history-panel tbody tr')).toHaveCount(1);
        const dash = await hq.ok<{ histories: { triggerType: string }[] }>(
          'GET',
          '/api/semester-transfer',
        );
        expect(dash.histories.map((h) => h.triggerType)).toEqual(['AUTOMATIC']);
        expect(await gradeName(hq, ids.a)).toBe('國二');
        await say(page, '下一次排程檢查後執行紀錄仍只有 1 筆（AUTOMATIC），學生不再升級', 2000);
        Object.assign(notes, {
          target: `${md} ${hm}`,
          total,
          history: historyText,
          waitedSeconds: waited,
        });
      },
    );
  });

  test('E2E-S2-11 續費收款：同一張自動續費單收款 → 課程額度', async ({ browser }) => {
    // ── 前置（API）：分部 A、帳號、學生、已收款 4 堂、3 堂點名 → 剩 1.5 小時 ≤ 25%；AUTO_ADD_BILL＝true ──
    const deptId = await createDept(hq, `測試-S2續費A-${s}`);
    const acc = await createAccount(hq, role.id, deptId, 'e2e-s2');
    const branch = new Api(await login(acc.account, acc.password));
    const actor: Actor = { role: '分部 A', ...acc };
    const student = `測試-續費生${s}`;
    const schools = await hq.ok<{ key: string }[]>('GET', '/api/schools/selections');
    const studentId = (
      await hq.ok<{ id: string }>('POST', '/api/students', {
        name: student,
        birthDate: '2013-04-01',
        schoolId: schools[0].key,
        gradeId: await selectionId(hq, '/api/grades/selections', '國一'),
        deptId,
        phoneNumber: '0912345678',
        contactPersonInfos: [{ name: '測試家長', relationship: '母', phoneNumber: '0912000000' }],
      })
    ).id;
    const teacher = await createTeacher(hq);
    await createBill(branch, studentId, 4, true);
    const subjectId = await selectionId(hq, '/api/subjects/selections', '國文');
    const methodId = await selectionId(hq, '/api/teaching-methods/selections', '一對一');
    for (const [start, end] of [
      ['08:00', '09:30'],
      ['10:00', '11:30'],
      ['13:00', '14:30'],
    ]) {
      const course = await branch.ok<{ id: string }>('POST', '/api/course', {
        type: '正式',
        subjectId,
        teachingMethodId: methodId,
        date: todayIso(),
        startTime: start,
        endTime: end,
        teacherId: teacher.id,
        studentIdList: [studentId],
      });
      await branch.ok('PUT', '/api/course/attendance', {
        courseId: course.id,
        updates: [{ type: 'Student', personId: studentId, status: '出席', hours: 1.5 }],
      });
    }
    expect(balanceRows(studentId)).toEqual(['國文|一對一|6.00|4.50|1.50']);
    const masters = await hq.ok<{
      content: { id: string; name: string; value: string; description?: string }[];
    }>('GET', '/api/master-data?page=0&size=200');
    const flag = masters.content.find((m) => m.name === 'AUTO_ADD_BILL')!;
    await hq.ok('PUT', `/api/master-data/${flag.id}`, {
      name: flag.name,
      value: 'true',
      description: flag.description ?? null,
    });
    let autoBillId = '';
    await expect
      .poll(
        async () => {
          const bills = (
            await branch.ok<{ content: { id: string; status: string }[] }>(
              'GET',
              `/api/bills?studentId=${studentId}&size=50`,
            )
          ).content;
          autoBillId = bills.find((b) => b.status === '未繳費')?.id ?? '';
          return autoBillId;
        },
        { timeout: 150_000, intervals: [5_000] },
      )
      .not.toBe('');
    const auto = await branch.ok<{ comment: string; totalNumberOfClasses: number }>(
      'GET',
      `/api/bills/${autoBillId}`,
    );
    expect(auto.comment).toBe('AUTO_ADD_BILL');
    await hq.ok('POST', '/api/bills/message/department', { idList: [autoBillId] });
    await branch.ok('POST', '/api/bills/message/parents', { idList: [autoBillId] });
    const addHours = auto.totalNumberOfClasses * 1.5;

    await recordSegment(
      browser,
      s2Log,
      {
        file: 'ch3-scenarios/E2E-S2-11-續費收款-分部A.webm',
        title: 'E2E-S2　分部 A　續費收款：同一張自動續費單確認收款 → 查看課程額度',
        actor,
      },
      async (page, notes) => {
        await say(page, '收款前：學生列表「剩餘課堂」（以時數顯示）');
        await expect(await remainingCell(page, student)).toHaveText('1.5');
        await say(page, '剩餘 1.5 小時（已購 6、已消耗 4.5）', 1500);
        await say(
          page,
          `步驟：繳費儀表板 → 自動續費單（備註 AUTO_ADD_BILL、${auto.totalNumberOfClasses} 堂、已通知分部與家長）→ 勾選 →「批次列印」→「列印收據」`,
        );
        await page.goto('/payment-dashboard');
        await page.getByRole('button', { name: '展開', exact: true }).click();
        await page.getByPlaceholder('輸入學生姓名').fill(student);
        await page.getByRole('button', { name: '搜尋' }).click();
        const target = billRow(page, student, '未繳費');
        await expect(target).toHaveCount(1);
        await target.getByRole('checkbox').check();
        await page.getByRole('button', { name: '批次列印' }).click();
        const download = page.waitForEvent('download');
        await page.getByRole('button', { name: '列印收據' }).click();
        const file = (await download).suggestedFilename();
        await expect
          .poll(
            async () =>
              (await branch.ok<{ status: string }>('GET', `/api/bills/${autoBillId}`)).status,
          )
          .toBe('已繳費');
        await page.getByRole('button', { name: '搜尋' }).click();
        await expect(billRow(page, student, '未繳費')).toHaveCount(0);
        await say(page, '同一張自動續費單已轉為「已繳費」', 2000);
        const purchased = 6 + addHours;
        const remaining = 1.5 + addHours;
        expect(balanceRows(studentId)).toEqual([
          `國文|一對一|${purchased.toFixed(2)}|4.50|${remaining.toFixed(2)}`,
        ]);
        await expect(await remainingCell(page, student)).toHaveText(String(remaining));
        await say(
          page,
          `課程額度：國文、一對一 已購 6 → ${purchased}、剩餘 1.5 → ${remaining}（新購 ${addHours} 小時加入同一組合）`,
          3000,
        );
        Object.assign(notes, {
          autoBillId,
          comment: auto.comment,
          classes: auto.totalNumberOfClasses,
          download: file,
          purchased,
          remaining,
        });
      },
    );
  });
});
