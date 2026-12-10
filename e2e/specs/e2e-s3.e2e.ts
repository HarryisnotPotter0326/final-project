import { expect, test, Page } from '@playwright/test';
import { Api, createAccount, createDept, login, randomSuffix, selectionId } from '../support/api';
import { apiAs, credentials, field } from '../support/ui';
import { VideoEntry, writeManifest } from '../support/video';
import {
  Actor,
  builtInBranchRole,
  dbQuery,
  gradeName,
  recordSegment,
  row,
  say,
} from '../support/scenario';

/**
 * E 文件情境三「學年轉換流程」（E2E-S3）：依步驟表每一列錄一段影片。
 * 後端以 ch3 模式啟動（學年轉換排程關閉），獨立資料庫（本年度尚未執行）。
 * 前置（API）：分部 A、分部 B、兩個內建「分部行政人員」帳號、分部 A 國一學生、分部 B 國二學生。
 *
 * 執行：npx playwright test -c playwright.video.config.ts e2e/specs/e2e-s3.e2e.ts --workers=1
 */
const DIR = 'ch3-scenarios';
const log: VideoEntry[] = [];
test.afterAll(() => writeManifest('docs/quality/test-results/raw/videos-ch3-scenarios.json', log));

type Branch = {
  deptId: string;
  deptName: string;
  api: Api;
  actor: Actor;
  student: string;
  studentId: string;
};

test.describe.serial('情境三 學年轉換流程（E2E-S3）', () => {
  const s = randomSuffix();
  let hq: Api;
  let hqActor: Actor;
  const br = {} as Record<'A' | 'B', Branch>;

  const deptOf = (id: string) =>
    dbQuery(
      `select d.name from student s join dept d on d.id = s.dept_id where s.id = '${id.replace(/[^0-9a-f-]/g, '')}'`,
    );
  const countByGrade = (g: string) =>
    Number(
      dbQuery(
        `select count(*) from student s join grade g on g.id = s.grade_id where g.name = '${g}' and not s.is_deleted`,
      ),
    );

  test.beforeEach(() => test.setTimeout(300_000));
  test.beforeAll(async () => {
    hq = await apiAs('hq');
    hqActor = { role: '總部管理者', ...credentials('hq') };
    const role = await builtInBranchRole(hq);
    const schools = await hq.ok<{ key: string }[]>('GET', '/api/schools/selections');
    for (const [k, grade] of [
      ['A', '國一'],
      ['B', '國二'],
    ] as const) {
      const deptName = `測試-S3分部${k}-${s}`;
      const deptId = await createDept(hq, deptName);
      const acc = await createAccount(hq, role.id, deptId, `e2e-s3${k.toLowerCase()}`);
      const student = `測試-S3${k}生${s}`;
      const studentId = (
        await hq.ok<{ id: string }>('POST', '/api/students', {
          name: student,
          birthDate: '2012-04-01',
          schoolId: schools[0].key,
          gradeId: await selectionId(hq, '/api/grades/selections', grade),
          deptId,
          phoneNumber: '0912345678',
          contactPersonInfos: [{ name: '測試家長', relationship: '母', phoneNumber: '0912000000' }],
        })
      ).id;
      br[k] = {
        deptId,
        deptName,
        api: new Api(await login(acc.account, acc.password)),
        actor: { role: `分部 ${k}`, ...acc },
        student,
        studentId,
      };
    }
  });

  /** 分部查詢自己的學生：列表看得到（屬本分部）→ 開啟資料頁 → 年級；後端與資料庫確認所屬分部。 */
  async function checkStudent(page: Page, k: 'A' | 'B', grade: string) {
    const b = br[k];
    await page.goto('/students');
    await expect(row(page, b.student)).toHaveCount(1);
    await row(page, b.student).getByRole('button', { name: '查看' }).click();
    await expect(page.getByPlaceholder('輸入姓名')).toHaveValue(b.student);
    await expect(field(page, '年級')).toContainText(grade);
    expect(await gradeName(b.api, b.studentId)).toBe(grade);
    const st = await b.api.ok<{ deptId: string }>('GET', `/api/students/${b.studentId}`);
    expect(st.deptId).toBe(b.deptId);
    expect(deptOf(b.studentId)).toBe(b.deptName);
    return { grade, deptId: st.deptId, deptName: b.deptName };
  }

  for (const k of ['A', 'B'] as const) {
    test(`S3-01 轉換前 分部 ${k}`, async ({ browser }) => {
      await recordSegment(
        browser,
        log,
        {
          file: `${DIR}/E2E-S3-01-轉換前-分部${k}.webm`,
          title: `S3-01　分部 ${k}　轉換前：查詢所屬學生的年級與分部`,
          actor: br[k].actor,
        },
        async (page, notes) => {
          await say(page, '步驟：學生查詢 → 本分部學生 → 查看');
          const r = await checkStudent(page, k, k === 'A' ? '國一' : '國二');
          await say(
            page,
            `轉換前：${br[k].student} 年級＝${r.grade}，所屬分部＝分部 ${k}（列於本分部學生列表；後端 deptId 相同）`,
            2500,
          );
          Object.assign(notes, r);
        },
      );
    });
  }

  test('S3-02 預覽', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/E2E-S3-02-預覽-總部.webm`,
        title: 'S3-02　總部　登入並查看學年轉換預覽',
        actor: hqActor,
      },
      async (page, notes) => {
        await say(page, '步驟：學年轉換設定 → 升級規則預覽');
        await page.goto('/semester-transfer');
        await expect(page.getByRole('region', { name: '學年轉換狀態' })).toContainText('尚未執行');
        const rule = (from: string) =>
          page
            .locator('.rules-panel tbody tr')
            .filter({
              has: page.locator('td:first-child', { hasText: new RegExp(`^\\s*${from}\\s*$`) }),
            });
        const dash = await hq.ok<{
          affectedStudentCount: number;
          gradeTransferRules: {
            currentGradeName: string;
            nextGradeName: string | null;
            affectedStudentCount: number;
          }[];
        }>('GET', '/api/semester-transfer');
        for (const r of dash.gradeTransferRules) {
          await expect(rule(r.currentGradeName).getByRole('cell').nth(2)).toHaveText(
            r.nextGradeName ?? '不轉換',
          );
          await expect(rule(r.currentGradeName).getByRole('cell').nth(3)).toHaveText(
            String(r.affectedStudentCount),
          );
          if (r.nextGradeName)
            expect(r.affectedStudentCount).toBe(countByGrade(r.currentGradeName));
        }
        const pick = (g: string) => dash.gradeTransferRules.find((r) => r.currentGradeName === g)!;
        expect(pick('國一').nextGradeName).toBe('國二');
        expect(pick('國二').nextGradeName).toBe('國三');
        expect(pick('高三').nextGradeName ?? null).toBeNull();
        await expect(page.locator('.count-badge')).toHaveText(`共 ${dash.affectedStudentCount} 人`);
        await expect(page.locator('.manual-summary strong')).toHaveText(
          `${dash.affectedStudentCount} 位學生`,
        );
        await say(
          page,
          `預覽：國一 → 國二（${pick('國一').affectedStudentCount} 人）、國二 → 國三（${pick('國二').affectedStudentCount} 人）、高三 → 不轉換；共 ${dash.affectedStudentCount} 人（各年級人數＝資料庫學生數）`,
          3000,
        );
        Object.assign(notes, {
          total: dash.affectedStudentCount,
          g7: pick('國一').affectedStudentCount,
          g8: pick('國二').affectedStudentCount,
        });
      },
    );
  });

  test('S3-03 執行', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/E2E-S3-03-執行-總部.webm`,
        title: 'S3-03　總部　確認手動執行學年轉換並查看結果',
        actor: hqActor,
      },
      async (page, notes) => {
        await page.goto('/semester-transfer');
        const total = (
          await hq.ok<{ affectedStudentCount: number }>('GET', '/api/semester-transfer')
        ).affectedStudentCount;
        await say(page, '步驟：「立即執行轉換」→ 確認視窗 →「確認執行」');
        await page.getByRole('button', { name: '立即執行轉換' }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText(`預計更新 ${total} 位學生`);
        const triggered = page.waitForResponse((r) =>
          r.url().endsWith('/api/semester-transfer/trigger'),
        );
        await dialog.getByRole('button', { name: '確認執行' }).click();
        expect((await triggered).status()).toBe(200);
        await expect(page.getByRole('region', { name: '學年轉換狀態' })).toContainText('已完成');
        await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
        const history = (await page.locator('.history-panel tbody tr').first().innerText()).replace(
          /\s+/g,
          ' ',
        );
        expect(history).toContain(`${total} 人`);
        await say(
          page,
          `結果：狀態「已完成」、按鈕「本年度已執行」停用；執行紀錄：${history}`,
          2500,
        );
        Object.assign(notes, { total, history });
      },
    );
  });

  for (const [k, n] of [
    ['A', '04'],
    ['B', '05'],
  ] as const) {
    test(`S3-${n} 結果 分部 ${k}`, async ({ browser }) => {
      await recordSegment(
        browser,
        log,
        {
          file: `${DIR}/E2E-S3-${n}-結果-分部${k}.webm`,
          title: `S3-${n}　分部 ${k}　開啟學生資料核對轉換後年級與分部`,
          actor: br[k].actor,
        },
        async (page, notes) => {
          await say(page, '步驟：學生查詢 → 本分部學生 → 查看');
          const expected = k === 'A' ? '國二' : '國三';
          const r = await checkStudent(page, k, expected);
          await say(
            page,
            `結果：${br[k].student} 由 ${k === 'A' ? '國一' : '國二'} 升為 ${expected}；所屬分部仍為分部 ${k}（後端 deptId 與轉換前相同）`,
            2500,
          );
          Object.assign(notes, r);
        },
      );
    });
  }

  test('S3-06 重複執行', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/E2E-S3-06-重複執行-總部.webm`,
        title: 'S3-06　總部　同一年度再次執行',
        actor: hqActor,
      },
      async (page, notes) => {
        await page.goto('/semester-transfer');
        await expect(page.getByRole('button', { name: '本年度已執行' })).toBeDisabled();
        await expect(
          page.getByText('本年度已完成轉換，為避免重複升級，系統已停用手動執行。'),
        ).toBeVisible();
        await say(page, '手動按鈕「本年度已執行」停用', 2000);
        const again = await hq.post('/api/semester-transfer/trigger', {});
        expect(again.status).toBe(400);
        expect(again.body.message).toContain('本年度已執行過學生升級轉換');
        expect(await gradeName(hq, br.A.studentId)).toBe('國二');
        await say(
          page,
          `直接呼叫執行 API：HTTP ${again.status}「本年度已執行過學生升級轉換」；學生年級不變`,
          2500,
        );
        Object.assign(notes, { status: again.status, message: again.body.message });
      },
    );
  });

  test('S3-07 權限例外', async ({ browser }) => {
    await recordSegment(
      browser,
      log,
      {
        file: `${DIR}/E2E-S3-07-權限例外-分部A.webm`,
        title: 'S3-07　分部 A　直接進入學年轉換頁',
        actor: br.A.actor,
      },
      async (page, notes) => {
        await say(page, '步驟：直接輸入 /semester-transfer');
        await page.goto('/semester-transfer');
        await expect(page).toHaveURL(/\/$/);
        await expect(page.getByRole('button', { name: '立即執行轉換' })).toHaveCount(0);
        const view = (await br.A.api.get('/api/semester-transfer')).status;
        const trigger = (await br.A.api.post('/api/semester-transfer/trigger', {})).status;
        expect(view).toBe(403);
        expect(trigger).toBe(403);
        await say(
          page,
          `結果：被導回首頁；/api/semester-transfer 回 ${view}、執行 API 回 ${trigger}`,
          2500,
        );
        Object.assign(notes, { view, trigger });
      },
    );
  });
});
