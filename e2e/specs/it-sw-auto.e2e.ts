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
import { apiAs, credentials } from '../support/ui';
import { VideoEntry, writeManifest } from '../support/video';
import {
  Actor,
  billRow,
  builtInBranchRole,
  dbQuery,
  recordSegment,
  remainingCell,
  say,
  todayIso,
} from '../support/scenario';

/**
 * 需要「後端排程開啟」的項目（後端以 ch2 模式啟動：自動開單每分鐘；獨立資料庫 XP_E2E_DB）：
 * E 情境二「續費收款」（E2E-S2-11）：同一張自動續費單確認收款 → 查看課程額度。
 * （IT-SW-06 步驟 4 已併入 it-sw-cases.e2e.ts 的 IT-SW-06 完整流程影片。）
 * 前置資料（學生、已收款繳費單、3 堂點名、AUTO_ADD_BILL、通知分部／家長）以 API 建立，前面各列已另有錄影驗證；
 * 錄影只含步驟表上本項之操作。
 *
 * 執行：npx playwright test -c playwright.video.config.ts e2e/specs/it-sw-auto.e2e.ts --workers=1
 */
const s2Log: VideoEntry[] = [];
test.afterAll(() => {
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

test.describe.serial('排程相關：E2E-S2-11', () => {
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
