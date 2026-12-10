// F 文件（專案測試報告）：2026-12-07 改版；2026-12-08 依組員回饋納入重跑結果（結果畫面、第 2、3 章錄影、10～1,000 並行壓測）。
// 章節依學長姐 F 文件：1 單元測試計畫（1.1 功能測試個案 TC_m.0、1.2 自動化測試）、2 整合測試計畫、3 End-to-End 測試計畫、4 壓力測試；
// 第 5 章為測試總結（執行摘要、缺陷彙整、測試觀察、結論）；回歸與 CI 在第 1.2.5～1.2.6 節，安全、復原與多使用者測試在第 2.3.4 節。
// 數字一律取自 docs/quality/test-results/測試結果彙整.md 與 驗收測試矩陣.md（皆為實際執行之輸出），大型表格直接解析 Markdown；
// 測試個案之程序與輸入見 fcases.js，預期結果、實際結果與測試證據自驗收測試矩陣讀取，90 個情境列各對應一個步驟（下方檢查）。
const fs = require('fs');
const path = require('path');
const { Doc } = require('./lib');
const { base } = require('./common');
const MODULES = require('./fcases');
const E2E_SCENARIOS = require('./e2e-scenarios');
const { YT, hasYt, ytLink, linkSceneTimes } = require('./videos-yt');

const REPO = path.resolve(__dirname, '../../../..');
const RESULT_DIR = path.join(REPO, 'docs/quality/test-results');
const SHOT = path.join(RESULT_DIR, 'screenshots');
const RES = fs.readFileSync(path.join(RESULT_DIR, '測試結果彙整.md'), 'utf8').split(/\r?\n/);
const MAT = fs.readFileSync(path.join(RESULT_DIR, '驗收測試矩陣.md'), 'utf8').split(/\r?\n/);
// 2026-12-08 重跑（《重跑測試任務書》）：結果檔與壓測彙整（rerun-summary.json 由 scripts/load/summarize-rerun.mjs 產生）
const RERUN = fs
  .readFileSync(path.join(RESULT_DIR, '重跑結果-2026-12-08.md'), 'utf8')
  .split(/\r?\n/);
// 2026-12-10 多使用者情境 2 重新錄影（scripts：e2e/specs/multi-user.e2e.ts）
const MU10 = JSON.parse(
  fs.readFileSync(path.join(RESULT_DIR, 'raw/multi-user-2026-12-10.json'), 'utf8'),
);
const LOAD = JSON.parse(
  fs.readFileSync(path.join(RESULT_DIR, 'raw/load/rerun-summary.json'), 'utf8'),
);
// 2026-12-09 補充測試（《補充測試任務書》）：泳道全流程錄影、兩個端對端情境、失效點測試
// （sup-summary.json 由 scripts/load/summarize-sup.mjs 產生；timeline.json 由 scripts/load/k6-timeline.mjs 產生）
const SUP = fs.readFileSync(path.join(RESULT_DIR, '補充結果-2026-12-09.md'), 'utf8').split(/\r?\n/);
const SUPLOAD = JSON.parse(
  fs.readFileSync(path.join(RESULT_DIR, 'raw/load/sup-summary.json'), 'utf8'),
);
const TIMELINE = (tag) =>
  JSON.parse(fs.readFileSync(path.join(RESULT_DIR, `raw/load/sup-${tag}-timeline.json`), 'utf8'));
const DEF09_RETEST_DIR = path.join(RESULT_DIR, 'raw/load/def09-retest');
const DEF09_RETEST = JSON.parse(fs.readFileSync(path.join(DEF09_RETEST_DIR, 'runs.json'), 'utf8'));
const DEF09_LEVELS = [50, 100].map((vus) => {
  const metrics = (variant) => {
    const runs = DEF09_RETEST.runs.filter((r) => r.vus === vus && r.variant === variant);
    if (runs.length !== 1 || runs[0].billsBefore !== DEF09_RETEST.billsBefore) {
      throw new Error(`DEF-09 複測之 ${vus} VU ${variant} 批次缺少可比較紀錄`);
    }
    const run = runs[0];
    const summary = JSON.parse(fs.readFileSync(path.join(DEF09_RETEST_DIR, run.summary), 'utf8'));
    if (summary.vus !== vus || summary.duration !== '3m') throw new Error('DEF-09 複測參數不符');
    return { ...run, ...summary };
  };
  return { vus, before: metrics('baseline'), after: metrics('fixed') };
});
const DEF09_SLA = DEF09_LEVELS.every(({ after }) => after.total.p95 <= 1000)
  ? '在此次本機之 50、100 VU 兩個級距皆符合 NFR-01'
  : `此次本機達成 NFR-01 的級距：${
      DEF09_LEVELS.filter(({ after }) => after.total.p95 <= 1000)
        .map(({ vus }) => `${vus} VU`)
        .join('、') || '無'
    }`;
const FRAMES = path.join(SHOT, 'video-frames'); // 影片結尾之結果畫面（以瀏覽器播放影片擷取）
const VIDEO_DIR = 'docs/quality/test-results/videos';
// 錄影檔之雲端資料夾（子資料夾與 VIDEO_DIR 相同）；空字串時文中改寫儲存庫之路徑
const VIDEO_URL = 'https://drive.google.com/drive/folders/1wAw26VDdHyiaOQJiTZyf69-L_salav7Q';
const videoAt = (sub) =>
  VIDEO_URL ? `雲端資料夾之 \`videos/${sub}/\`` : `\`${VIDEO_DIR}/${sub}/\``;
// 有 YouTube 網址時以影片名稱作為連結，否則寫雲端資料夾之路徑
const videoRef = (sub, file) =>
  hasYt(file)
    ? `YouTube 影片「${ytLink(file, file.replace(/\.webm$/, ''))}」`
    : `${videoAt(sub)}之 ${file}`;
const anyYt = Object.values(YT).some(Boolean);
const unlink = (t) => String(t).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

// ── Markdown 解析 ──
// Markdown 報告之章名（壹～捌）改為 F 之章節；「規則疑義」在 F 稱為「測試觀察」（第 5.3 節）
const REWRITE = [
  [
    /50 並行以上 p95 超過 1 秒（見肆）/g,
    '12/6 繳費單未還原、累積至上萬張時，50 並行以上 p95 超過 1 秒（見第 4.3.11 節）',
  ],
  [
    /本機實測 25 並行以下達成；50 並行以上需先修 DEF-09/g,
    '12/8 本機實測繳費單約 1,000〜4,000 張時 100 並行以下達成、200 並行以上不符合（見第 4.3 節）；12/6 繳費單累積至上萬張時 50 並行即不符合，需先修 DEF-09',
  ],
  // 補充結果-2026-12-09.md 之內部編號（異常、觀察事項）改為 F 之章節與測試觀察編號
  [/（沒有路由規則，見觀察事項 1）/g, '（沒有路由規則，見 Q-25）'],
  [/（依 ID 選，見觀察事項 2）/g, '（依 ID 選，見 Q-26）'],
  [
    /借用 global setup 建立的他分部學生（見異常第 6 項）/g,
    '借用測試開始前建立之他分部學生（只用來選擇，不修改其資料）',
  ],
  [/（見異常第 7 項）/g, '（見第 3.5 節）'],
  // 壓測之執行代號（如 4000vu-r2）改為「並行數＋第幾次」；p95 > 3 秒改稱效能不合格點（失效點另見第 4.3.12 節）
  [/4000vu-r1、r2、r3/g, '4,000 並行第 1～3 次'],
  [/4000vu-r2、r3/g, '4,000 並行第 2、3 次'],
  [/3000vu-r(\d)/g, '3,000 並行第 $1 次'],
  [/（r1）/g, '（第 1 次）'],
  [/（r2、r3）/g, '（第 2、3 次）'],
  [/r2、r3 同樣條件沒有發生，r3 只在/g, '第 2、3 次同樣條件沒有發生，第 3 次只在'],
  [/r2、r3 另外在/g, '第 2、3 次另外在'],
  [/，r1 沒有/g, '，第 1 次沒有'],
  [/崩潰點/g, '效能不合格點'],
  // 缺陷數含 DEF-10
  [/本次缺陷數（9）/g, '本次缺陷數（10）'],
  // 端對端情境、歷史錄影步驟及自動化測試旅程各自使用獨立的識別碼。
  [/沿用舊 test 的 `test\.skip`/g, '沿用自動化測試 E2E-02 之略過標記（`test.skip`）'],
  [/舊 test/g, '自動化測試'],
  [/新情境/g, '情境'],
  [/新步驟/g, '情境步驟'],
  [/見壹/g, '見第 1.2 節'],
  [/見貳/g, '見第 2 章'],
  [/見參/g, '見第 3 章'],
  [/見肆/g, '見第 4 章'],
  [/見伍/g, '見第 2.3.4 節'],
  [/見陸/g, '見第 2.3.4 節'],
  [/見柒/g, '見第 1.2.6 節'],
  [/見捌/g, '見第 1.1 節'],
  [/見交付前自我檢查第 7 題/g, '見第 5.4 節交付前自我檢查第 7 題'],
  [/見矩陣第 19 節/g, '見第 1.1 節'],
  [/見測試環境/g, '見第 5.1 節'],
  [/見測試結果彙整/g, '見測試結果彙整.md'],
  [/見下方說明/g, '見第 1.1 節說明'],
  [/見缺陷清單/g, '見第 5.2 節'],
  [/見規則疑義/g, '見第 5.3 節'],
  [/規則疑義/g, '測試觀察'],
  [/使用者同意，/g, ''],
  [/經使用者同意/g, '經專案團隊同意'],
  [/(?<!《AI 測試執行)任務書/g, '《AI 測試執行任務書》'],
];
const clean = (s) =>
  REWRITE.reduce((t, [re, to]) => t.replace(re, to), String(s).replace(/<br>/g, '\n').trim());

function level(line) {
  const m = /^(#+) /.exec(line);
  return m ? m[1].length : 0;
}
function section(lines, heading) {
  const i = lines.findIndex((l) => l.startsWith(heading));
  if (i < 0) throw new Error(`找不到標題：${heading}`);
  const lv = level(lines[i]);
  let j = i + 1;
  while (j < lines.length && !(level(lines[j]) && level(lines[j]) <= lv)) j++;
  return lines.slice(i + 1, j);
}
// 取標題下第 n 個表格：{ head, body }
function mdTable(lines, heading, n = 0) {
  const sec = section(lines, heading);
  let count = 0;
  for (let i = 0; i < sec.length; i++) {
    if (!sec[i].startsWith('|')) continue;
    const rows = [];
    while (i < sec.length && sec[i].startsWith('|')) rows.push(sec[i++]);
    if (count++ === n) {
      const cells = rows.map((r) =>
        r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(clean),
      );
      return { head: cells[0], body: cells.slice(2) };
    }
  }
  throw new Error(`「${heading}」下沒有第 ${n + 1} 個表格`);
}
// 取標題下之條列（- 或 1. 開頭）
function mdList(lines, heading) {
  return section(lines, heading)
    .filter((l) => /^(- |\d+\. )/.test(l))
    .map((l) => clean(l.replace(/^(- |\d+\. )/, '')));
}
// 欄寬：依各欄第 80 百分位之內容長度估算（中文 1、英數 0.55）
function vlen(s) {
  let n = 0;
  for (const ch of String(s)) n += /[\u0000-\u00ff]/.test(ch) ? 0.55 : 1;
  return n;
}
function cols(head, body, min = 2.2, max = 28) {
  return head.map((h, i) => {
    const lens = [vlen(h), ...body.map((r) => vlen(r[i] || ''))].sort((a, b) => a - b);
    return { h, w: Math.max(min, Math.min(max, lens[Math.floor((lens.length - 1) * 0.8)])) };
  });
}
function addMd(d, id, caption, t, o = {}) {
  const body = o.map ? t.body.map(o.map) : t.body;
  const head = o.head || t.head;
  const c = o.cols || cols(head, body, o.min, o.max);
  d.table(id, caption, c, body, {
    fontSize: o.fontSize || 18,
    split: o.split !== false,
    note: o.note,
  });
}

// ── 驗收測試矩陣：情境列（如 6-1）→ 使用案例、情境、預期結果、涵蓋之測試、結果 ──
const ROWS = {};
for (const h of MAT.filter((l) => /^## UC-\d\d /.test(l))) {
  const [, uc] = /^## (UC-\d\d) (.+)$/.exec(h);
  const t = mdTable(MAT, h);
  const n = t.head.length;
  for (const r of t.body)
    ROWS[r[0]] = { uc, scenario: r[1], expect: r[n - 3], cover: r[n - 2], result: r[n - 1] };
}
// 矩陣之結果欄：以開頭判定（「通過；同秒失敗」在矩陣統計為通過，但測試個案判為失敗，見第 1.1 節說明）
const rowStatus = (res) =>
  /^(\*\*)?失敗/.test(res) ? '失敗' : /^(\*\*)?不符/.test(res) ? '不符' : '通過';
// ── 測試個案表單（TC_m.0、TC_m.0-n），版面依學長姐範例 ──
// 測試個案之結果依其涵蓋之驗收矩陣情境列判定；情境列不印在個案表單，改列於第 1.2 節之涵蓋表
const H = (t, span) => ({ t, span, h: true });
const C = (t, span, align) => ({ t, span, align });
const ids = (text, re) =>
  [...new Set(text.match(re) || [])].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const USED = {};
const CASES = [];
const ROW_CASE = {};
for (const m of MODULES) {
  m.done = m.cases.map((c) => {
    const rs = c.rows.map((r) => {
      if (!ROWS[r]) throw new Error(`${c.id}：驗收測試矩陣沒有情境列 ${r}`);
      USED[r] = (USED[r] || 0) + 1;
      ROW_CASE[r] = c.id;
      return ROWS[r];
    });
    const sts = rs.map((x) => rowStatus(x.result));
    const result = sts.includes('失敗') ? '失敗' : sts.includes('不符') ? '不符合規格' : '成功';
    const text = [...rs.map((x) => `${x.cover} ${x.result}`), ...(c.defs || [])].join(' ');
    const done = {
      ...c,
      module: m,
      result,
      reason: rs
        .filter((x) => rowStatus(x.result) !== '通過')
        .map((x) => x.result)
        .join('；'),
      defs: ids(text, /DEF-\d\d/g),
    };
    CASES.push(done);
    return done;
  });
}
const dup = Object.keys(USED).filter((r) => USED[r] > 1);
if (Object.keys(ROWS).length !== 90 || dup.length) {
  throw new Error(`驗收矩陣情境列：共 ${Object.keys(ROWS).length} 列；重複對應 ${dup.join('、')}`);
}
const AUTO_ONLY = Object.keys(ROWS).filter((r) => !USED[r]);

const METHOD =
  '測試人員根據測試個案，以個人電腦瀏覽器操作，逐步驗證；測試畫面由 Playwright 腳本操作瀏覽器並截圖，各步驟之規則另有自動化測試驗證（第 1.2 節）。';
function moduleForm(d, m) {
  const rows = [
    [H('測試系統名稱', 5), C('中央補習班內部管理系統', 19)],
    [H('測試功能編號', 5), C(m.code, 7), H('測試功能名稱', 5), C(m.name, 7)],
    [H('測試目標', 5), C(m.goal, 19)],
    [H('測試方式', 5), C(METHOD, 19)],
    [H('測試個案', 24)],
    [H('測試個案編號', 7), H('測試個案名稱', 17)],
    ...m.done.map((c) => [C(c.id, 7, 'center'), C(c.name, 17)]),
  ];
  d.form(rows, { fontSize: 19, together: true });
}
const box = (r) =>
  ['成功', '失敗', '不符合規格'].map((k) => `${k === r ? '■' : '□'} ${k}`).join('　');
// 截圖腳本（e2e/specs/tc-screenshots.e2e.ts）之清單：{ tc, step, file, content }，依個案分組、依步驟與檔名排序
const STEP_SHOTS = {};
for (const x of JSON.parse(
  fs.readFileSync(path.join(RESULT_DIR, 'raw/tc-screenshots.json'), 'utf8'),
)) {
  if (!('step' in x) || !fs.existsSync(path.join(REPO, x.file))) continue;
  (STEP_SHOTS[x.tc] = STEP_SHOTS[x.tc] || []).push(x);
}
for (const k of Object.keys(STEP_SHOTS))
  STEP_SHOTS[k].sort(
    (a, b) => a.step - b.step || a.file.localeCompare(b.file, 'en', { numeric: true }),
  );
const MISSING_SHOTS = [];
const figKey = (s) => s.replace(/[^A-Za-z0-9]/g, '_');
function caseForm(d, c) {
  const rows = [
    [H('測試個案編號', 4), C(c.id, 6), H('測試個案名稱', 4), C(c.name, 10)],
    [H('測試個案說明', 4), C(c.desc, 20)],
    [H('測試步驟', 3), H('測試程序', 9), H('輸入資料', 5), H('預期結果', 7)],
    ...c.steps.map((s, i) => [
      C(String(i + 1), 3, 'center'),
      C(s.proc, 9),
      C(s.input || '', 5),
      C(s.expect, 7),
    ]),
  ];
  // 每個步驟之畫面：取自截圖腳本之清單（raw/tc-screenshots.json），依步驟順序放在步驟表之後
  const shots = STEP_SHOTS[c.id] || [];
  const noShot = c.steps.map((_, i) => i + 1).filter((n) => !shots.some((x) => x.step === n));
  if (noShot.length) MISSING_SHOTS.push(`${c.id} 步驟 ${noShot.join('、')}`);
  if (shots.length) {
    rows.push([H('測試畫面', 24)]);
    shots.forEach((x, i) =>
      rows.push([
        {
          span: 24,
          img: {
            id: `fig_${figKey(c.id)}_${i + 1}`,
            caption: `步驟 ${x.step}：${x.content}`,
            file: path.basename(x.file),
            o: { dir: path.join(SHOT, 'tc'), maxWcm: 13.5, maxHcm: 8.4 },
          },
        },
      ]),
    );
  }
  const ok = c.result === '成功';
  rows.push([H('測試結果', 24)]);
  rows.push([
    C(
      [
        `${ok ? '■' : '□'} 成功`,
        `${ok ? '□' : '■'} ${ok ? '失敗' : c.result}，原因：${ok ? '' : c.reason}`,
      ],
      24,
    ),
  ]);
  d.form(rows, { fontSize: 18, together: true });
}

// ── 整合測試個案（IT-SW-01～07），表格格式依學長姐範例：測試編號、測試目標、說明影片、測試步驟、預期結果、測試結果 ──
// 預期結果只依 B 文件之規格（註解標示出處）；說明影片與測試結果取自 2026-12-10 之執行（raw/videos-ch2-itsw.json）。
const ITSW = [
  {
    id: 'IT-SW-01',
    name: '分部管理 × 帳號與權限管理',
    flow: '新增分部 → 建立助理帳號並指定角色與分部 → 助理登入 → 依角色與分部存取功能及資料',
    goal: '驗證總部建立之分部與助理帳號之所屬分部，於帳號登入後正確決定其可使用之功能與可存取之資料範圍。',
    // FR-1.2、FR-1.3、FR-1.4、FR-2.1；UC-07、UC-09、UC-12 3b、UC-05 輔助說明 1
    steps: [
      '總部管理者於「分部查詢」新增分部 A（上層分部為總部）；分部 A 與既有之分部 B 各有一位學生。',
      '總部管理者於「助理查詢」新增助理帳號，角色選擇既有之「分部行政人員」，分部選擇分部 A。',
      '以新助理帳號登入系統，開啟「學生查詢」，並為分部 A 之學生開立繳費單。',
      '助理以網址開啟分部 B 學生之資料頁，以及「學年轉換設定」頁。',
    ],
    expect: [
      '分部 A 建立於總部之下，並出現在助理表單之分部選單中。',
      '助理帳號之角色為「分部行政人員」、所屬分部為分部 A。',
      '助理登入後進入首頁，側邊選單只列出該角色之頁面存取設定所開放之頁面。',
      '「學生查詢」只列出分部 A 之學生；為分部 A 學生開立之繳費單狀態為「未繳費」。',
      '開啟分部 B 學生之資料時系統拒絕存取（403）；「學年轉換設定」頁限總部使用，助理無法進入。',
    ],
    videos: ['IT-SW-01-分部與帳號權限.webm'],
    result:
      '通過。分部 A 建立於總部之下（資料庫 dept_closure 之直屬上層為總部），並出現在助理表單之分部選單；助理帳號之角色為「分部行政人員」、所屬分部為分部 A。助理登入後進入分部首頁，側邊選單只列出該角色開放之分部業務頁面；「學生查詢」只列出分部 A 之 1 位學生，為其開立之繳費單為「未繳費」。開啟分部 B 學生之資料頁時後端回 403，畫面不顯示資料；開啟「學年轉換設定」被導回首頁，該頁資料 API 回 403。',
  },
  {
    id: 'IT-SW-02',
    name: '主檔維護 × 學生管理 × 學費試算',
    flow: '維護學校、年級與學費版本單價 → 新增學生並綁定學費版本 → 開立繳費單時試算學費',
    goal: '驗證學校、年級主檔與學費版本之單價，經學生建檔綁定後，正確成為開立繳費單時學費試算之依據。',
    // FR-2.2、FR-2.3、FR-4.1、FR-4.3；UC-08、UC-09 步驟 4 與輔助說明 2、UC-12 步驟 3、UC-01 步驟 4
    steps: [
      '總部管理者新增學校甲，並確認年級「國一」已設定升級排序。',
      '總部管理者於「學費工作底稿」新增學費版本 V2（生效日期為今日），並修改國一、一對一、個別指導之週一回單價；原有之最新版本為 V1。',
      '行政人員新增學生 S1，選擇學校甲與國一，不選擇學費版本；再新增學生 S2，學費版本指定為 V1。',
      '行政人員分別為 S1、S2 開立相同條件之繳費單：國文、一對一、週一回、個別指導 x 1、購買 4 堂。',
    ],
    expect: [
      'V2 建立時複製 V1 之單價表，修改後只有該年級、授課方式之單價改變。',
      '新增學生時，學校與年級選單包含學校甲與國一。',
      'S1 未選擇學費版本，綁定今日已生效之最新版本 V2；S2 綁定 V1。',
      'S1 之學費依 V2 修改後之單價試算，S2 依 V1 之單價試算，兩者之試算金額不同。',
      '兩張繳費單皆為「未繳費」，繳費期限為建立後 7 天。',
    ],
    videos: ['IT-SW-02-主檔學生與學費試算.webm'],
    result:
      '通過。V2 複製 V1（預設計費版本）之 48 筆單價，修改後只有國一、一對一、個別指導週一回這 1 筆不同（4,700 元改為 5,000 元）。學校甲與國一出現在學生表單之選單；S1 未選擇學費版本，綁定 V2，S2 綁定 V1。相同條件 4 堂之試算學費 S1 為 5,000 元、S2 為 4,700 元；兩張繳費單皆為「未繳費」，繳費期限為建立後 7 天。',
  },
  {
    id: 'IT-SW-03',
    name: '老師管理 × 加薪規則 × 時薪試算',
    flow: '新增老師 → 設定加薪規則 → 時薪試算 → 修改規則後重新試算',
    goal: '驗證老師資料與加薪規則建立後，時薪試算能取得兩者之資料，依科目與學生條件只累加適用之加薪金額。',
    // FR-3.1、FR-3.2、FR-3.3；UC-10 步驟 4～5、UC-11 輔助說明 1
    steps: [
      '行政人員新增老師甲，並選擇老師級別。',
      '總部管理者新增兩筆加薪規則：規則一限老師甲、科目國文，加薪 50 元；規則二限老師甲、科目數學，加薪 30 元；其餘條件不限。',
      '行政人員開啟老師甲之「時薪試算」，選擇課程類別「正式」、科目國文與一位學生，點選「計算時薪」。',
      '總部管理者將規則一之加薪金額改為 80 元，行政人員以相同條件再次試算。',
    ],
    expect: [
      '試算結果顯示依老師甲之級別與一對一授課方式查得之基本費。',
      '適用之加薪只有規則一之 50 元，科目不符之規則二不計入；合計＝基本費＋50 元。',
      '修改規則後再次試算，適用之加薪為 80 元，合計＝基本費＋80 元。',
    ],
    videos: ['IT-SW-03-老師加薪與時薪試算.webm'],
    result:
      '通過。老師甲之級別為個別指導；試算之基本費為 240 元，與基本費率表中個別指導、正式、一對一、國一之費率相同。適用之加薪只有規則一 50 元，數學之規則二未計入，合計 290 元。規則一改為 80 元後以相同條件再次試算，適用加薪 80 元，合計 320 元。',
  },
  {
    id: 'IT-SW-04',
    name: '繳費單管理 × 收款 × 課程額度',
    flow: '開立繳費單 → 列印收據確認收款 → 課程額度與流水帳更新 → 繳費狀態改回未繳費',
    goal: '驗證繳費單之狀態異動，正確反映於學生之已購時數、剩餘課堂與額度流水帳，且同一筆收款不重複計入。',
    // FR-4.3、FR-4.5、FR-4.6；UC-01 步驟 7 與後置條件、UC-02 步驟 6 與替代流程 4；泳道圖業務規則（未繳費不計入已購時數）
    steps: [
      '測試資料：系統參數 CLASS_HOURS（每堂時數）為 1.5 小時。行政人員為學生開立繳費單：國文、一對一、週一回、購買 4 堂。',
      '查看學生列表之「剩餘課堂」，並查詢該生國文、一對一之課程額度與額度流水帳。',
      '行政人員於繳費儀表板勾選該繳費單，點選「批次列印」→「列印收據」；之後再查詢一次課程額度與流水帳。',
      '行政人員對同一張繳費單再列印一次收據，再查詢課程額度與流水帳。',
      '行政人員修改該繳費單，將繳費狀態改回「未繳費」，再查詢課程額度與流水帳。',
    ],
    expect: [
      '開單後繳費單為「未繳費」，已購時數與剩餘課堂不變，流水帳沒有新紀錄。',
      '列印收據後繳費單為「已繳費」並寫入繳費時間；已購時數增加 6 小時（4 堂 × 1.5 小時），學生列表之「剩餘課堂」（以時數記錄）增加 6，流水帳新增一筆 +6 小時。',
      '再次列印收據不改變繳費時間，已購時數與流水帳不再增加。',
      '改回「未繳費」後繳費時間清除，已購時數回沖 6 小時，「剩餘課堂」回到開單前之數值，流水帳記錄回沖。',
    ],
    videos: ['IT-SW-04-繳費單收款與課程額度.webm'],
    result:
      '通過。開單後為「未繳費」，已購時數 0、剩餘課堂 0、流水帳沒有紀錄。列印收據後為「已繳費」並寫入繳費時間，國文、一對一之已購時數為 6 小時，學生列表之「剩餘課堂」由 0 變為 6，流水帳新增一筆 +6 小時。再次列印收據，繳費時間不變，已購時數仍為 6 小時，流水帳仍為 1 筆。改回「未繳費」後繳費時間清除，已購時數回沖為 0，「剩餘課堂」回到 0，流水帳新增一筆 −6 小時。',
  },
  {
    id: 'IT-SW-05',
    name: '課程額度 × 排課 × 課表 × 點名',
    flow: '確認課程額度 → 手動排課與模板排課 → 學生課表 → 點名 → 額度不足時重新開單收款再排課',
    goal: '驗證已繳費之課程額度正確限制手動排課與模板排課，課程反映於學生課表，點名後之時數正確更新；額度不足時重新開單收款即可排入原課程。',
    // FR-4.2、FR-5.4、FR-5.7、FR-5.8；UC-03 步驟 7 與例外 7c、UC-04 步驟 5～6、UC-13、UC-14 步驟 5；泳道圖業務規則（可排時數）
    steps: [
      '測試資料：學生已完成 2 堂國文、一對一繳費單之收款（已購 3 小時，每堂 1.5 小時）。行政人員於「課程查詢」為該生新增一堂 1.5 小時之課程。',
      '行政人員新增課表模板，於模板中安排該生每週一堂 1.5 小時之國文課，點選「建立課程」並勾選第 1 週建立。',
      '開啟該生之學生課表；為步驟 1 之課程點名，學生時數填 1.5 小時。',
      '行政人員再為該生新增一堂 1.5 小時之國文課。',
      '行政人員為該生開立 2 堂之國文、一對一繳費單並列印收據，再新增步驟 4 之課程。',
    ],
    expect: [
      '步驟 1 之課程建立成功，已預約未點名時數為 1.5 小時、可排時數為 1.5 小時。',
      '模板建立第 1 週之課程後，可排時數為 0 小時。',
      '學生課表顯示兩堂課，日期、時段、科目與老師和「課程查詢」一致。',
      '點名後已消耗時數為 1.5 小時、剩餘時數為 1.5 小時；可排時數仍為 0 小時（已購 3 − 已消耗 1.5 − 已預約未點名 1.5）。',
      '步驟 4 被拒絕，顯示「已付款課程額度不足：可排 0.00 小時，需 1.50 小時。」，不建立課程。',
      '收款後已購時數為 6 小時、可排時數為 3 小時，步驟 4 之課程建立成功。',
    ],
    videos: ['IT-SW-05-排課課表與點名.webm'],
    result:
      '通過。步驟 1 之課程建立後，已預約未點名 1.5 小時、可排 1.5 小時；模板建立第 1 週 1 堂後可排 0 小時。學生課表顯示 08:00～09:30 與 15:10～16:40 兩堂國文，與課程資料一致。點名後已消耗 1.5 小時、剩餘 1.5 小時，可排仍為 0 小時。步驟 4：新增課程之學生選單不列出該生，畫面無法送出；以相同條件直接呼叫新增課程 API，回 400「已付款課程額度不足：可排 0.00 小時，需 1.50 小時。」，未建立課程。開立 2 堂並列印收據後，已購 6 小時、可排 3 小時，步驟 4 之課程建立成功。',
  },
  {
    id: 'IT-SW-06',
    name: '年級管理 × 學年轉換 × 學生管理',
    flow: '年級升級排序 → 手動或自動執行學年轉換 → 各分部學生之年級與執行紀錄更新',
    goal: '驗證學年轉換依年級之升級排序，正確更新各分部學生之年級，每年度只成功一次，並保留執行紀錄。',
    // FR-2.2、FR-7.2、FR-7.4；UC-05 主要流程、替代流程 1、例外 5b、後置條件與輔助說明 2
    steps: [
      '總部管理者確認年級升級排序為國一 → 國二 → 國三 → 高一 → 高二 → 高三（高三為最後一個年級）；分部 A 有國一學生甲，分部 B 有國二學生乙與高三學生丙，本年度尚未執行學年轉換。',
      '總部管理者開啟「學年轉換設定」，確認「升級規則預覽」之年級對照與影響人數，點選「立即執行轉換」並確認。',
      '查詢學生甲、乙、丙之資料與「執行紀錄」；總部管理者再執行一次學年轉換。',
      '另以一份本年度尚未轉換之測試資料（與步驟 1～3 分開），總部管理者於「自動轉換設定」將執行時間設為數分鐘後並儲存，等待到達設定時間。',
    ],
    expect: [
      '升級規則預覽列出國一 → 國二、國二 → 國三，高三顯示「不轉換」；影響人數與確認視窗之預計更新人數一致。',
      '轉換後甲為國二、乙為國三，丙仍為高三；三人之姓名、所屬分部等其他資料不變。',
      '執行紀錄新增一筆（本年度、手動執行、轉換人數）；本年度狀態為「已完成」，手動執行按鈕停用。',
      '再次執行被拒絕，顯示「本年度已執行過學生升級轉換」，學生年級不再改變。',
      '到達設定時間後系統以「系統自動」執行一次，學生升級結果與手動執行相同，執行紀錄記為自動執行，之後不再執行。',
    ],
    videos: ['IT-SW-06-學年轉換.webm'],
    result:
      '通過。年級之升級排序為國一 7、國二 8、國三 9、高一 10、高二 11、高三 12，高三之後沒有下一個年級。升級規則預覽列出國一 → 國二（3 人）、國二 → 國三（1 人），高三顯示「不轉換」；預覽共 4 人（測試資料庫內全部之國一、國二學生），與確認視窗之「預計更新 4 位學生」一致。轉換後甲為國二、乙為國三，丙仍為高三，三人之姓名與所屬分部不變；執行紀錄新增 2026 年、手動執行、4 人，本年度狀態為「已完成」，手動按鈕停用。再次執行時手動按鈕停用，直接呼叫執行 API 回 400「本年度已執行過學生升級轉換」，學生年級不再改變。步驟 4 在同一支影片中將後端切換至另一份本年度尚未轉換之測試資料，將執行時間設為約 2 分鐘後，到達設定時間後系統以「系統自動」執行一次（3 人），甲、乙、丙之升級結果與手動執行相同；下一次排程檢查後執行紀錄仍只有 1 筆。',
  },
  {
    id: 'IT-SW-07',
    name: '繳費單管理 × 分部通知 × 家長通知',
    flow: '開立繳費單 → 總部通知分部 → 分部收件匣 → 分部通知家長',
    goal: '驗證總部對繳費單之分部通知，正確送達學生所屬分部之收件匣，分部須在通知後才能取得家長通知訊息並標記已通知家長。',
    // FR-6.2、FR-6.3、FR-6.4；UC-15 步驟 4～5 與例外 4a、5a、UC-16 步驟 4～5 與例外 2a、輔助說明 1、UC-17 步驟 2～3；泳道圖業務規則（未通知分部不得標記已通知家長）
    steps: [
      '分部 A 行政人員為分部 A 之學生開立 4 堂之繳費單，於繳費儀表板查看該繳費單之「通知家長」，並以修改繳費單將「家長通知」改為「已通知」。',
      '總部管理者於繳費儀表板對該繳費單點選「通知分部」並確認。',
      '分部 A 行政人員開啟「分部繳費通知」收件匣，點選「查看繳費單」。',
      '分部 A 行政人員於繳費儀表板點選該繳費單之「通知家長」，再點選「複製」。',
      '分部 B 行政人員開啟「分部繳費通知」收件匣。',
    ],
    expect: [
      '總部通知分部前，「通知家長」按鈕停用並提示「總部尚未通知分部」；修改繳費單標記已通知被拒絕（400），家長通知仍為「未通知」。',
      '通知分部後，該繳費單顯示已通知分部，「通知分部」按鈕停用。',
      '分部 A 之收件匣出現該通知，顯示通知內容、投遞時間、狀態與操作者姓名，並可開啟對應之繳費單。',
      '家長通知文字包含該繳費單之繳費期限、堂數與金額；複製後繳費單標記為「已通知家長」。',
      '分部 B 之收件匣沒有該通知。',
      '系統不寄送 Email 或簡訊；通知文字由行政人員於系統外自行傳送給家長。',
    ],
    videos: ['IT-SW-07-繳費單分部與家長通知.webm'],
    result:
      '通過。總部通知前，「通知家長」停用並提示「總部尚未通知分部」；修改繳費單標記已通知被拒絕（400「繳費單尚未通知分部，無法通知家長。」），家長通知仍為「未通知」。通知分部後，分部通知顯示「已通知」，「通知分部」按鈕停用。分部 A 之收件匣出現該通知，顯示通知內容、投遞時間、狀態與操作者姓名，「查看繳費單」開啟對應之繳費單。家長通知文字包含繳費期限、4 堂與金額；複製後家長通知為「已通知」。分部 B 之收件匣沒有該通知。系統只產生通知文字，後端之寄信功能只用於忘記密碼，不寄送繳費 Email 或簡訊。',
  },
];
function itForm(d, t) {
  const rows = [
    [H('測試編號', 5), C(`${t.id}（${t.name}整合測試）`, 19)],
    [H('測試目標', 5), C(t.goal, 19)],
    [
      H('說明影片', 5),
      C(t.videos ? t.videos.map((f) => videoRef('ch2-itsw', f)).join('、') : '待補充', 19),
    ],
    [
      H('測試步驟', 5),
      C(
        t.steps.map((s, i) => `${i + 1}. ${s}`),
        19,
      ),
    ],
    [
      H('預期結果', 5),
      C(
        t.expect.map((e) => `• ${e}`),
        19,
      ),
    ],
    [H('測試結果', 5), C(t.result ?? '待執行', 19)],
  ];
  d.form(rows, { fontSize: 19, together: true });
}

// ── 第 4 章失效點測試（補充結果 2026-12-09 任務 D）──
const BREAK_RUNS = SUPLOAD.rows
  .filter((r) => !r.tag.startsWith('recovery'))
  .sort((a, b) => a.vus - b.vus || a.tag.localeCompare(b.tag));
const BREAK_REC = SUPLOAD.rows.find((r) => r.tag.startsWith('recovery'));
// 失效判定（《補充測試任務書》6.1）：錯誤率 > 5%、後端行程結束，或 k6 結束後 180 秒內 /v3/api-docs 都不回 200
const failed = (r) =>
  r.errorRate > 0.05 || !r.backendAlive || r.apiDocsOkAfterSec == null || r.apiDocsOkAfterSec > 180;
// 4000vu-r2 之 k6 資源取樣抓到包裝行程而非 k6.exe（補充結果異常第 12 項），不列數字
const K6_SAMPLE_FAILED = new Set(['4000vu-r2']);
if (BREAK_RUNS.length !== 9 || !BREAK_REC)
  throw new Error('sup-summary.json 不是 9 次壓測＋恢復測試');

// ── 12/8 混合負載各級並行之端點與資源判讀 ──
const VU_NOTE = {
  10: '四個端點的 p95 都低於 135 毫秒，繳費單列表約 130 毫秒，是本級最慢的端點。主機 CPU 峰值約 26%。',
  25: '各端點的 p95 都低於 155 毫秒。吞吐量隨並行數增加，這一級仍有處理餘裕。',
  50: '繳費單列表的 p95 升至約 254 毫秒，其餘端點皆低於 110 毫秒。主機 CPU 峰值約 66%，PostgreSQL 約使用 1.7 核。',
  100: '整體 p95 接近 1 秒，部分端點已超過 1 秒。四個端點的 p95 同步升至約 800～1,141 毫秒，主機 CPU 峰值達 97%，顯示負載已逼近本機處理上限。',
  200: '吞吐量較 100 並行只從 73.52 增至 78.18 RPS，整體 p95 卻接近 3 秒，p99 已達 3.49 秒。主機 CPU 達 99～100%，新增的並行請求主要增加了等待時間。',
  400: '這是 12/8 批次首次超過 3 秒門檻的受測級距。吞吐量約 76 RPS，與 200 並行相近，整體 p95 約增至 2.2 倍，當次比較的三輪均無請求錯誤。',
  1000: '三輪都完成 3 分鐘加壓，仍無請求錯誤，但已有半數請求耗時約 11.9 秒以上，整體 p95 約 17 秒。更高負載下的錯誤與恢復狀況見第 4.3.12 節。',
};
const API_OF = {
  學生列表: 'GET /api/students',
  繳費單列表: 'GET /api/bills',
  課表: 'GET /api/course/schedule',
  開立繳費單: 'POST /api/bills',
};

const DEF_TITLE = {
  'DEF-01': '點名時數為 3 位小數時回應 500',
  'DEF-02': '全新資料庫缺少家長繳費訊息範本',
  'DEF-03': 'Access Token 與 Refresh Token 實際上不會過期',
  'DEF-04': '缺少或型別錯誤之查詢參數回應 500',
  'DEF-05': '同一秒內刷新時 Refresh Token 未輪替',
  'DEF-06': '學生查詢只過濾目前之頁面',
  'DEF-07': '主檔維護頁標題錯字「主黨維護」',
  'DEF-08': '帳號重複時畫面顯示原始 SQL 錯誤',
  'DEF-09': '繳費單列表於記憶體中分頁',
  'DEF-10': '分部首頁之兩項待辦統計固定顯示 0',
};
// 測試後已修正之缺陷（2026-12-09）：修正內容與回歸測試，見《測試結果彙整.md》之「缺陷修正與回歸測試」
const FIXED = {
  'DEF-01': '點名時數改為四捨五入至小數 2 位（`CourseService`、`TutorDutyService`）',
  'DEF-02': '新增資料庫變更集，於全新資料庫建立家長繳費訊息範本（`PARENT_PAYMENT_MESSAGE`）',
  'DEF-03': '`JwtUtils.createToken` 直接以傳入之到期時刻為到期時間，不再加一次現在時間',
  'DEF-04':
    '`GlobalExceptionHandler` 處理缺少與型別錯誤之查詢參數，回應 400 與「缺少必要參數」或「參數格式錯誤」',
  'DEF-05': '`JwtUtils.createToken` 為每個 Token 加上唯一識別（jti）',
  'DEF-06': '學生查詢將姓名、年級與學校條件送至後端查詢，不再只過濾目前頁面',
  'DEF-07': '學校、科目、年級與分部表單頁之標題改為「主檔維護」',
  'DEF-08':
    '`UserService` 新增與修改使用者時立即寫入資料庫，於交易內處理唯一鍵衝突；帳號重複時回應 409「帳號已存在。」，畫面不再顯示 SQL 錯誤',
  'DEF-09': '繳費單列表以資料庫分頁，僅批次載入本頁所需的學生及品項；性能複測見第 4.5 節',
  'DEF-10': '統計 API 新增待點名課程數與過期未繳繳費單數，分部首頁改以其顯示',
};
const DEF_SOURCE = {
  'DEF-04': '—（API 參數驗證測試，第 1.2 節）',
  'DEF-09': '—（壓力測試，第 4 章）',
};

module.exports = function () {
  const meta = base('F', '專案測試報告', 'Project Test Report');
  meta.logo = path.join(REPO, 'src/assets/images/central-academy-logo.png');
  meta.rocDate = '中華民國 115 年 12 月 10 日';
  const d = new Doc(meta);

  // ───────────────────────── 第 1 章 單元測試計畫 ─────────────────────────
  d.h1('單元測試計畫');
  d.p(
    '本文件為「中央補習班內部管理系統」之專案測試報告，依 E 測試計畫（以下簡稱 E 文件）第 1.3 節之測試方法，記錄單元（含回歸測試與持續整合）、整合（含復原與安全測試）、端對端與壓力測試之測試個案及結果，並於第 5 章總結整體之執行結果、缺陷與測試觀察。測試期間為 2026 年 12 月 2 日至 12 月 10 日，在本機測試環境與測試容器中執行，未連線任何遠端主機或正式資料（環境見第 5.1 節）。',
  );
  d.p(
    `本文件之數字皆取自實際執行之輸出，原始輸出、截圖與完整之測試結果彙整存放於 \`docs/quality/test-results/\`，文中之 \`raw/\`、\`screenshots/\` 皆為該資料夾下之子資料夾；${anyYt ? '錄影檔以 YouTube 不公開影片發布，文中之影片名稱即為連結，端對端情境證據欄之時間點可直接跳到該步驟；' : ''}${VIDEO_URL ? `${anyYt ? '其餘' : ''}錄影檔存放於雲端資料夾 {{url:${VIDEO_URL}}}，文中之 \`videos/\` 即該雲端資料夾，其子資料夾與檔名皆與文中相同` : '錄影檔存放於同一資料夾下之 `videos/`'}。文中使用之編號如下：`,
  );
  d.bullets([
    '**TC_m.0、TC_m.0-n**：第 m 個功能模組之測試，以及該模組之第 n 個測試個案（第 1.1 節）。',
    '**驗收矩陣情境列**（如 6-1）：由 B 文件 UC-06 之主要、替代與例外流程導出之第 1 個情境，共 18 個使用案例、90 列；與測試個案、自動化測試之對應見第 1.2 節。',
    '**T-00～T-24**：《AI 測試執行任務書》之任務編號，用於標示自動化測試之來源，例如 T-01 為後端單元測試、T-04 為前端元件測試、T-10～T-14 為整合測試。',
    '**E2E-S1～E2E-S3**：新版端對端情境；**S1-01～S2-18**：原錄影步驟；**E2E-01～E2E-10**：自動化回歸（第 3.5 節）；**IT-SW-01～IT-SW-07**：整合測試個案（第 2.2 節）；**M-01～M-19**：畫面操作測試個案（由腳本操作瀏覽器並截圖）。',
    '**DEF-01～DEF-10**：缺陷（第 5.2 節）；**Q-01～Q-31**：測試觀察（第 5.3 節）；**BR-01～BR-16**：業務規則（第 1.2.3 節）。',
  ]);

  d.h2('單元測試');
  d.p(
    '本節依功能模組進行功能測試，版面依測試功能表單與測試個案表單：每個模組一份測試功能表單（TC_m.0），列出測試目標、測試方式與測試個案；每個測試個案為使用者可以操作之一項業務功能，以一份表單（TC_m.0-n）記錄測試個案說明、測試程序、輸入資料、預期結果、測試畫面與測試結果。同一功能之成功操作與業務例外（如必填未填、資料重複、額度不足）分為不同之測試個案。',
  );
  d.p(
    `測試個案之預期結果依 B 文件之使用案例與業務規則訂定，測試結果依驗收測試矩陣之執行結果判定。${CASES.length} 個測試個案涵蓋驗收測試矩陣 90 個情境列中之 ${90 - AUTO_ONLY.length} 列；其餘 ${AUTO_ONLY.length} 列為使用者無法在畫面上直接操作之技術規則或需特定瀏覽器環境之情境（如 Token 到期與輪替、密碼雜湊、API 權限、併發、快取、邊界值、背景排程與瀏覽器拒絕剪貼簿），只以自動化測試驗證。每個情境列對應之測試個案與自動化測試見第 1.2 節之{{ref:rowcover}}。各模組之測試結果如{{ref:tcmods}}。`,
  );
  d.table(
    'tcmods',
    '各功能模組之測試個案與結果',
    [
      { h: '測試功能編號', w: 1.6 },
      { h: '測試功能名稱', w: 2.4 },
      { h: '對應功能需求', w: 2 },
      { h: '對應使用案例', w: 2.8 },
      { h: '測試個案', w: 1.2 },
      { h: '測試結果', w: 2.4 },
    ],
    MODULES.map((m) => {
      const cnt = (r) => m.done.filter((c) => c.result === r).length;
      const res = [
        ['成功', cnt('成功')],
        ['失敗', cnt('失敗')],
        ['不符合規格', cnt('不符合規格')],
      ]
        .filter(([, n]) => n)
        .map(([k, n]) => `${k} ${n}`)
        .join('、');
      return [m.code, m.name, m.fr, m.uc, String(m.done.length), res];
    }).concat([
      [
        '合計',
        '',
        '',
        '',
        String(CASES.length),
        ['成功', '失敗', '不符合規格']
          .map((k) => `${k} ${CASES.filter((c) => c.result === k).length}`)
          .join('、'),
      ],
    ]),
    { fontSize: 18 },
  );
  d.p(
    '測試時發現之缺陷 DEF-01～DEF-08、DEF-10 與測試觀察 Q-15、Q-19 已修正，其回歸測試通過，測試個案以修正後之結果判定（第 5.2 節）。測試個案之結果判定：涵蓋之情境列有任一失敗即為「失敗」；結果與 B 文件之規格不同但功能可以運作者為「不符合規格」；其餘為「成功」。',
  );
  d.p(
    '每個測試步驟都附有該步驟之測試畫面，放在測試步驟表之後，圖說以「步驟 n」開頭，對應步驟表之編號；一個步驟有兩個畫面（如操作中與儲存後）時依序放兩張圖。測試畫面由腳本操作瀏覽器並截圖，不是由人員手動操作：',
  );
  d.bullets([
    `**截圖腳本**：\`e2e/specs/tc-screenshots.e2e.ts\`，於 2026-12-09～2026-12-10 在隔離之本機測試環境（測試容器之資料庫與快取、本機啟動之後端與前端）執行，${CASES.length} 個測試個案依步驟操作並截圖（存於 \`screenshots/tc/\`，清單為 \`raw/tc-screenshots.json\`）。腳本先以 API 建立該個案專用之測試資料，等到步驟之結果出現才截圖，並確認畫面沒有「載入中」。`,
    '**帳號與密碼**：帳號皆為測試時隨機建立之總部與分部帳號；登入畫面與新增助理表單之密碼欄皆為遮蔽輸入，新增助理之畫面截圖前另以「密碼已遮蔽」之遮罩蓋住。',
    '**圖上之標示**：畫面上方之深色字幕為腳本加上之說明（測試個案編號、步驟與此圖要看之結果），不是系統畫面；右下角紅色之「Invalid PrimeUI License」為系統本身之畫面（元件庫授權未設定，見 Q-22）。',
    '**繳費期限之調整**：系統沒有修改繳費期限之功能，為讓 TC_6.0-1 之「即將到期」「已到期」與 TC_7.0-2 之「繳費單過期尚未繳」有數字，腳本在本機測試資料庫以 SQL 調整測試繳費單之期限。',
  ]);

  for (const m of MODULES) {
    d.h3(`${m.code} ${m.name}`);
    moduleForm(d, m);
    for (const c of m.done) {
      d.h4(`${c.id} ${c.name}`);
      caseForm(d, c);
    }
  }
  if (MISSING_SHOTS.length) throw new Error(`下列步驟沒有測試畫面：${MISSING_SHOTS.join('；')}`);

  d.h2('自動化測試');
  d.h3('測試目標與策略');
  d.p(
    '自動化單元測試以白箱方式驗證後端最小之程式單元與前端元件，確認業務規則之計算、狀態轉換與權限檢查正確，並作為修改程式時之回歸測試。策略如下：',
  );
  d.bullets([
    '預期值只依業務規則計算（第 1.2.3 節），並在註解寫出算式，不以程式目前之行為作為預期值。',
    '被測之 Service 都是真實物件，只替換其資料存取（Repository）或外部服務；不 mock 被測物件本身。',
    '每條規則都要有邊界值、無效輸入與失敗路徑；條件組合以決策表完整列出，規則之性質以 property-based testing 隨機驗證。',
    '以覆蓋率、mutation testing 與循環複雜度度量測試強度，作為觀察指標。',
  ]);
  d.h3('測試架構對應');
  d.p(
    '後端分為 Controller、Service 與 Repository 三層（D 文件第 5.1 節），各層與前端之測試方式如{{ref:arch}}。',
  );
  d.table(
    'arch',
    '各層之自動化測試方式',
    [
      { h: '測試對象', w: 2.2 },
      { h: '測試方式', w: 5.2 },
      { h: '代表測試', w: 4 },
    ],
    [
      [
        'Controller 與 API 權限',
        'MockMvc 呼叫 31 個 Controller 之端點，驗證未登入 401、權限不足 403、分部範圍不符 403 與參數驗證',
        '`ControllerAccessApiTest`',
      ],
      [
        'Service 業務規則',
        '真實 Service 物件，只替換 Repository；預期值依業務規則計算，含邊界值與決策表',
        '`BillTuitionFeeBoundaryTest`、`CourseAttendanceBoundaryTest`、`AuthLoginLockoutTest`、`BillNotificationDecisionTableTest`',
      ],
      [
        '課程額度與流水帳',
        '以記憶體 fake（`BalanceFakes`）讓額度服務與流水帳服務以真實邏輯運作；以 jqwik 隨機驗證性質',
        '`BillUpdateBalanceSyncTest`、`CourseBalancePropertyTest`',
      ],
      [
        'Repository 與資料庫',
        '於整合測試以真實 PostgreSQL 驗證查詢、交易與資料庫結構（第 2 章）',
        '`BillRulesIT`、`LiquibaseMigrationIT`',
      ],
      [
        '架構規則',
        '以 ArchUnit 檢查分層依賴（BR-16）與每個處理方法皆有權限標註（BR-12）',
        '`LayeredArchitectureTest`',
      ],
      [
        '前端頁面與元件',
        'Vitest 與 Angular TestBed 驗證表單檢查、按鈕狀態與防止重複送出',
        '`student-form-page.component.spec.ts`、`payment-dashboard-page.component.spec.ts`',
      ],
      [
        '前端 API 服務',
        '以 HttpTestingController 驗證呼叫之網址、方法與參數',
        '`courses-api.service.spec.ts`',
      ],
    ],
    { fontSize: 18 },
  );

  d.h3('詳細測試內容');
  d.h4('業務規則');
  d.p(
    'B 文件中與計算、狀態及權限有關之規則整理為 16 條業務規則（BR-01～BR-16），作為計算預期值之依據，如{{ref:br}}。規則沒有寫清楚之處不自行假設，記錄於第 5.3 節之測試觀察。',
  );
  d.table(
    'br',
    '業務規則',
    [
      { h: '編號', w: 1 },
      { h: '規則', w: 8 },
      { h: '對應', w: 1.6 },
    ],
    [
      [
        'BR-01',
        '學費試算：小計＝Σ（老師級數單價 × 次數）；折讓＝100 ×（次數總和 − 1），次數總和 ≤ 0 時拒絕；月數＝堂數 ÷ 每週堂數 ÷ 4，每次除法都四捨五入至小數 2 位；月數折扣依月數之整數部分，未滿 3 為 1、3～5 為 0.95、6 以上為 0.9；學費＝（小計 − 折讓）× 月數 × 折扣率；雜費＝月數 × 200；每週堂數 ≤ 0 時拒絕',
        'UC-01',
      ],
      ['BR-02', '繳費單未填繳費期限時，期限預設為建立時間＋7 天', 'UC-01'],
      [
        'BR-03',
        '即將到期＝未繳費且繳費期限介於現在至現在＋3 天（含兩端）；已過期＝期限早於現在',
        'UC-02、UC-15',
      ],
      [
        'BR-04',
        '自動開單候選：續讀學生、已購時數 > 0、剩餘時數 > 0，且剩餘時數 ≤ 已購時數 × 25%；每日 22:00 執行，也可手動觸發',
        'FR-7.3',
      ],
      [
        'BR-05',
        '未繳費之繳費單不計入已購時數，確認收款後才增加；已繳費改回未繳費時扣回；繳費單異動、收款與點名時，額度與流水帳在同一交易內完成',
        'UC-02、UC-04',
      ],
      [
        'BR-06',
        '可排時數＝已購 − 已消耗 − 已預約未點名，不足即拒絕排課；編輯課程時不重複計算自己之時數；刪除課程釋放時數',
        'UC-03',
      ],
      [
        'BR-07',
        '點名時數介於 0 與課程時長之間；以秒計時可為小數小時；批次點名只要有一筆無效，整批都不寫入',
        'UC-04',
      ],
      [
        'BR-08',
        '後端：尚未通知分部之繳費單不得標記為已通知家長（回 400），已標記之舊資料仍可編輯。前端：總部之「通知分部」於已通知時停用；分部之「通知家長」於總部尚未通知分部時停用並提示；更新中之列亦停用',
        'UC-15、UC-16',
      ],
      [
        'BR-09',
        '學年轉換每個年度只能成功執行一次（手動或排程皆同）；分部帳號不能查看轉換儀表板',
        'UC-05',
      ],
      [
        'BR-10',
        '15 分鐘內失敗 5 次即暫時鎖定（自第一次失敗起 15 分鐘後解除），鎖定期間密碼正確亦拒絕；密碼以 BCrypt 儲存，舊明碼於登入成功時升級為雜湊',
        'UC-06',
      ],
      ['BR-11', '變更密碼時，新密碼長度 8～255', 'UC-06'],
      [
        'BR-12',
        '沒帶 Token、Token 無效或過期回 401；缺少權限回 403；分部範圍不符回 403；31 個 Controller 中除登入與前端路由存取外，29 個都以權限標註檢查，12 個另檢查分部範圍',
        '全部',
      ],
      [
        'BR-13',
        'Refresh Token 以 HttpOnly、SameSite=Strict Cookie 傳遞，每次刷新都輪替，舊 Refresh Token 失效；前端遇到 401 時只送一次刷新',
        'UC-06',
      ],
      ['BR-14', '所有 /api/ 請求都寫入 operation_log，密碼與 Token 欄位要遮蔽', 'NFR-09'],
      [
        'BR-15',
        '加薪規則與時薪試算之 formal 只能是「儲備」或「正式」；基本輔導費 ≥ 0',
        'UC-10、UC-11',
      ],
      [
        'BR-16',
        '後端分層為 Controller → Service → Repository（已知例外見 D 文件第 5.1 節）',
        'NFR-12',
      ],
    ],
    { fontSize: 18, split: true },
  );

  d.h4('新增之單元測試');
  d.p('本次新增之後端單元測試如{{ref:unitbe}}，前端單元測試如{{ref:unitfe}}。');
  addMd(d, 'unitbe', '新增之後端單元測試', mdTable(RES, '### 新增測試檔與案例數'), {
    fontSize: 16,
    cols: [
      { h: '任務', w: 1.2 },
      { h: '測試類別', w: 3.6 },
      { h: '案例數', w: 1 },
      { h: '結果', w: 1.6 },
      { h: '對應規則與內容', w: 5.2 },
    ],
  });
  const unitfe = mdTable(RES, '### 新增測試（前端');
  unitfe.body.push([
    '`src/app/pages/home/home-page.component.spec.ts`',
    '2',
    '2 通過',
    'UC-18 分部待辦統計；DEF-10 回歸（兩項待辦取自統計 API）',
  ]);
  addMd(d, 'unitfe', '新增之前端單元測試', unitfe, {
    fontSize: 16,
    cols: [
      { h: '測試檔', w: 5.4 },
      { h: '案例數', w: 1 },
      { h: '結果', w: 1.4 },
      { h: '對應規則與內容', w: 4.8 },
    ],
  });

  d.h4('決策表測試');
  d.bullets([
    '**BR-08 後端**（3 個條件，2³＝8 列，8 列全數建立案例）：已通知分部 × 已標記通知家長 × 操作（標記或編輯）。只有「未通知分部且標記」與「未通知分部、未標記且編輯」回 400；「未通知分部、已標記且編輯」為舊資料，可以編輯。',
    '**BR-08 前端**（角色 × 已通知分部 × 更新中，8 列；兩個頁面各 8 列）：總部之「通知分部」在已通知或更新中停用；分部之「通知家長」在總部尚未通知分部（提示「總部尚未通知分部」）或更新中停用。',
    '**BR-09**（本年度已執行 × 手動或排程 × 總部或分部，8 列）：R1 成功；R2、R6 回 403；R3、R4 成功（排程不檢查範圍）；R5 回 400；R7、R8 不執行。',
    '**BR-04**（續讀 × 已購 > 0 × 剩餘 > 0 × 剩餘 ≤ 25%，2⁴＝16 列）如{{ref:br04}}。可建立之 12 列加上矛盾之 4 列（R04、R06、R12、R14）共 16 列＝2⁴，另加 25% 與 25.01% 兩個邊界；在真實資料庫上執行（`BillRulesIT`，第 2.3 節）。',
  ]);
  addMd(d, 'br04', 'BR-04 自動開單候選決策表', mdTable(RES, '### T-02 決策表'), {
    fontSize: 17,
    cols: [
      { h: '列', w: 1.1 },
      { h: '續讀', w: 0.9 },
      { h: '已購＞0', w: 1.2 },
      { h: '剩餘＞0', w: 1.2 },
      { h: '剩餘≤25%', w: 1.6 },
      { h: '建立資料（已購／剩餘）', w: 4.8 },
      { h: '預期候選', w: 1.4 },
    ],
  });

  d.h4('Property-based 測試');
  d.p('以 jqwik 隨機產生輸入，驗證規則之性質恆成立：');
  d.bullets(mdList(RES, '### T-03 Property-based'));

  d.h4('覆蓋率');
  addMd(d, 'cov', '程式碼覆蓋率', mdTable(RES, '### T-07 覆蓋率'), {
    cols: [
      { h: '範圍', w: 5 },
      { h: '行覆蓋', w: 2.7 },
      { h: '分支覆蓋', w: 2.7 },
    ],
  });
  d.p(
    '前端另有陳述式覆蓋 30.36%（2,759／9,087）、函式覆蓋 24.31%（487／2,003）。V8 只統計測試有載入之檔案，因此分母會隨新增之測試檔變多，前後兩次之百分比不能直接比較。',
  );
  d.p(
    '整合測試行覆蓋低於 30% 之模組為 Report、TutorDuty、HourlyWage、Template、TuitionFee、TutorCurriculum、Curriculum、TeacherLevel 與 Teacher（各模組之單元與整合覆蓋率見 `raw/jacoco-modules.csv`）。完全沒有被任何測試執行到之類別（排除 DTO、Mapper 與純資料實體）集中在收據與學費單匯出、退費及學費單價組合，這些功能不在業務規則內，建議先補規格再補測試。',
  );

  d.h4('Mutation testing');
  d.p(
    '以 PIT 對核心 6 個類別（AuthService、BillService、CourseService、PermissionAspect、StudentClassBalanceLedgerService、StudentCourseBalanceService）產生突變，檢驗測試是否真的檢查結果，如{{ref:pit}}。mutation score 為「殺死數 ÷ 全部突變數」，test strength 為「殺死數 ÷ 有被測試覆蓋之突變數」。',
  );
  addMd(d, 'pit', 'Mutation testing 結果', mdTable(RES, '### T-08 Mutation testing'), {
    fontSize: 17,
    cols: [
      { h: '執行', w: 3.6 },
      { h: '突變數', w: 1 },
      { h: '殺死', w: 0.9 },
      { h: '無覆蓋', w: 1 },
      { h: '存活', w: 0.9 },
      { h: 'mutation score', w: 1.5 },
      { h: 'test strength', w: 1.5 },
    ],
  });
  d.p(
    'mutation score 偏低主要來自 BillService 之 581 個無覆蓋突變（收據與學費單 Excel 匯出、退費、匯入歷史等不在業務規則內之功能）。第一次執行有 85 個存活突變，針對與業務規則有關者新增 11 個測試後，殺死數由 191 增加為 237。第二次仍存活之 67 個逐一分類如{{ref:survivor}}，逐列清單見 `raw/pit-survivors.tsv`。',
  );
  addMd(d, 'survivor', '存活突變之分類與處理', mdTable(RES, '### T-08 Mutation testing', 1), {
    fontSize: 16,
    cols: [
      { h: '類型', w: 1.8 },
      { h: '數量', w: 0.9 },
      { h: '不再處理之理由', w: 6.8 },
      { h: '位置', w: 3.4 },
    ],
    note: 'SCB＝StudentCourseBalanceService；Ledger＝StudentClassBalanceLedgerService。合計 19＋23＋2＋23＝67。',
  });

  d.h4('循環複雜度');
  addMd(
    d,
    'cc',
    '循環複雜度前 10 名之方法（PMD；第 10 名並列）',
    mdTable(RES, '### T-09 循環複雜度'),
    {
      cols: [
        { h: '#', w: 0.8 },
        { h: '方法', w: 8 },
        { h: '複雜度', w: 1.6 },
      ],
    },
  );
  d.p(
    'BillService（2,304 行）有 6 個方法上榜，其中 `calculateTuitionFee` 與 `calculateTuitionFeeFor` 為同一學費規則之兩份實作。本次只報告，不重構；完整前 20 名見 `raw/pmd-cyclomatic-top20.tsv`。',
  );

  d.h3('驗收測試矩陣之涵蓋');
  d.p(
    `驗收測試矩陣由 B 文件 18 個使用案例之主要、替代與例外流程導出，共 90 個情境列，全部通過，各使用案例之結果如{{ref:accuc}}。每個情境列對應之測試個案（第 1.1 節）與涵蓋之自動化測試如{{ref:rowcover}}：${90 - AUTO_ONLY.length} 列由測試個案於畫面上操作，${AUTO_ONLY.length} 列為技術規則或需特定瀏覽器環境，標示「—（自動化測試）」，只以自動化測試驗證；每個情境列只對應一個測試個案。`,
  );
  addMd(d, 'accuc', '各使用案例之驗收矩陣情境結果', mdTable(RES, '## 捌、驗收測試矩陣摘要', 1), {
    fontSize: 16,
    cols: [
      { h: '使用案例', w: 3 },
      { h: '列數', w: 0.8 },
      { h: '通過', w: 0.8 },
      { h: '失敗／不符', w: 1.7 },
      { h: '使用案例', w: 3 },
      { h: '列數', w: 0.8 },
      { h: '通過', w: 0.8 },
      { h: '失敗／不符', w: 1.7 },
    ],
  });
  d.table(
    'rowcover',
    '驗收測試矩陣情境列與測試個案、自動化測試之對應',
    [
      { h: '情境列', w: 1.1 },
      { h: '使用案例', w: 1.3 },
      { h: '情境', w: 4.2 },
      { h: '測試個案', w: 1.9 },
      { h: '涵蓋之自動化測試', w: 5.2 },
      { h: '結果', w: 1.8 },
    ],
    Object.entries(ROWS).map(([r, x]) => [
      r,
      x.uc,
      x.scenario,
      ROW_CASE[r] || '—（自動化測試）',
      x.cover,
      x.result,
    ]),
    { fontSize: 14 },
  );

  d.h3('測試執行結果');
  d.p(
    '自動化單元測試在測試前後之執行數如{{ref:unitrun}}：後端由 80 個增加為 615 個，前端由 44 個增加為 121 個，皆通過，沒有略過；缺陷 DEF-01、DEF-04、DEF-06、DEF-07、DEF-10 之重現測試於修正後啟用並通過（第 1.2.5 節）。最終執行紀錄（2026-12-10）見 `raw/backend-test-2026-12-10.txt` 與 `raw/frontend-unit-2026-12-10.txt`。',
  );
  addMd(d, 'unitrun', '單元測試執行總覽', mdTable(RES, '### 執行總覽'), {
    fontSize: 17,
    cols: [
      { h: '套件', w: 4 },
      { h: '基準（T-00）', w: 2 },
      { h: '第 1 階段結束', w: 2 },
      { h: '最終', w: 3 },
    ],
  });
  d.p(
    '壓測 CLI 測試之 2 個失敗為既有測試在 Windows 上之問題：測試以 `C:\\…` 絕對路徑傳給 Node 之 `--import`，Node 24 之 ESM 載入器要求 file:// URL。這不是產品程式之缺陷，未修改既有測試；同一測試在 Linux 容器中 5 個全部通過。',
  );

  d.h3('回歸測試');
  d.p(
    '各缺陷先以重現測試確認失敗，記錄缺陷編號，修正後再啟用並執行回歸。原批次已修正九個缺陷。後續 DEF-09 已完成資料庫分頁修正，其重現測試在修正前捕捉到 Hibernate HHH90003004 警告，修正後已啟用並通過（第 4.5 與 5.2 節）。',
  );
  d.p(
    "確認重現測試會失敗之方式：後端不修改檔案，以 JUnit 參數 `-Djunit.jupiter.conditions.deactivate='org.junit.*DisabledCondition'` 暫時讓 `@Disabled` 失效後執行；前端暫時把 `it.skip` 改為 `it` 執行後還原。目前之回歸測試如{{ref:regress}}。",
  );
  const regress = mdTable(RES, '### T-22 回歸測試原則');
  regress.body = regress.body.map((r) =>
    r[0] === '本次 DEF-01～09'
      ? [
          '本次 DEF-01～DEF-10',
          r[1],
          '各缺陷之重現測試均於修正後啟用，DEF-09 的補充回歸見第 4.5 節',
        ]
      : r,
  );
  addMd(d, 'regress', '現有之回歸測試', regress, {
    fontSize: 16,
    cols: [
      { h: '來源', w: 3 },
      { h: '缺陷', w: 4 },
      { h: '回歸測試', w: 6.4 },
    ],
  });
  d.h3('持續整合');
  d.p(
    'CI 設定檔為 `.github/workflows/test.yml`：在 pull request 與推送分支時執行（推送 tag 不觸發），前端與後端兩個工作皆設定在 GitHub 代管之 ubuntu-latest 主機執行，沒有使用 self-hosted 主機，也沒有修改既有之部署設定。前端工作依序執行 `npm ci`、`npm run test:quality`、`npm run build` 與 `npm audit --omit=dev --audit-level=high`；後端工作執行 `./mvnw -B verify`。',
  );
  d.p(
    '本報告之 CI 結果為 2026-12-06 在本機逐步執行與 workflow 相同指令之結果（本機未安裝 act，無法模擬 GitHub 執行環境），如{{ref:ci}}；本報告未包含 GitHub Actions 之遠端執行紀錄。',
  );
  addMd(d, 'ci', 'CI 指令之本機逐步驗證（2026-12-06）', mdTable(RES, '### T-21 CI 品質關卡'), {
    fontSize: 16,
    cols: [
      { h: '步驟', w: 2 },
      { h: '指令', w: 3.6 },
      { h: '結果', w: 8 },
    ],
  });
  d.p(
    '本機執行時排除 `TemplateBackendApplicationTests`：它連線 localhost:5432，而本機該埠為其他人之容器；workflow 中則由一次性之 PostgreSQL 與 Redis 服務容器提供。',
  );

  // ───────────────────────── 第 2 章 整合測試計畫 ─────────────────────────
  d.h1('整合測試計畫');
  d.h2('整合測試計畫');
  d.p(
    '整合測試之目的，是驗證各功能單元組合後，前一個單元產生之資料或狀態能正確提供給下一個單元使用，且符合 B 文件之業務規則。第 1 章逐一驗證單一功能，第 3 章驗證使用者能否完成完整之業務流程；本章則著重單元之間之資料傳遞與狀態更新，並比較操作前後之資料。',
  );
  d.p(
    '整合測試以 B 文件之補習班營運主流程泳道活動圖（{{ref:swimlane}}）及功能單元之間之依賴關係為依據，劃分為 7 個單元組合，涵蓋之業務流程如下：',
  );
  d.bullets(ITSW.map((t) => `**${t.id} ${t.name}**：${t.flow}`));
  d.p(
    '泳道圖中之自動開立續費繳費單（FR-7.3）與首頁營運統計（FR-7.1）不列入本章之整合測試個案；其排程與統計之自動化測試見第 2.3 節。',
  );
  d.fig('swimlane', '補習班營運主流程泳道活動圖（取自 B 文件）', 'B04_swimlane_business_flow.png', {
    maxHcm: 19,
  });

  d.h2('整合測試');
  d.p(
    '各單元組合之整合測試如下。7 個個案皆於 2026 年 12 月 10 日在本機測試環境執行，依測試步驟於畫面操作並錄影；課程額度與額度流水帳沒有查詢畫面，以資料庫查詢核對。',
  );
  for (const t of ITSW) itForm(d, t);

  d.h2('自動化測試');
  d.p(
    '自動化整合測試驗證後端各層（API、商業邏輯、資料存取）在連接真實之資料庫與相關服務時能否正確協同運作。不同於單元測試以 Mock 隔離外部依賴，每個測試案例皆由 API 進入，經過商業邏輯，寫入真實之 PostgreSQL 與 Redis，再同時檢查 API 回應與資料庫狀態。',
  );
  d.h3('測試環境配置');
  d.bullets([
    '**測試框架**：後端整合測試放在 `it` 套件，以 JUnit 撰寫，由 Maven failsafe 外掛於 `./mvnw verify` 執行，啟動整個 Spring Boot 應用程式。',
    '**資料庫與服務**：以 Testcontainers 啟動 PostgreSQL 16、Redis 7 與 Mailpit（本機假郵件伺服器）容器；資料表由 Liquibase 於啟動時建立於空資料庫。',
    '**環境隔離**：`LiquibaseMigrationIT` 先確認實際連線為測試容器，且全部 changeSet 都在本次啟動時套用，避免誤連其他資料庫；測試資料由測試輔助類別經 API 建立本次專屬之分部、老師、學生與帳號（隨機後綴），各測試互不影響。',
    '**排程**：測試環境停用自動開單與學年轉換兩個排程之 cron，改以直接呼叫排程方法驗證，避免依賴執行時間。',
    '**多使用者與復原**：多使用者同時操作以 Playwright 建立多個獨立之瀏覽器工作階段；復原測試只操作本次建立之測試容器與本機後端。',
  ]);
  d.h3('測試範圍與場景分類');
  d.p('依上述 7 個單元組合及非功能需求，自動化測試之範圍分為下列場景：');
  d.num([
    '**業務整合流程**：`SwimlaneFlowIT`（開單、收款、排課與點名；總部通知分部、分部通知家長）、`SemesterTransferIT`（學年轉換）、`UserAccountIT`（助理帳號）、`StatisticIT`（分部待辦統計）。驗證重點為前一步寫入之資料（繳費狀態、已購時數、出席紀錄、通知紀錄、年級）是否被下一步正確使用。',
    '**資料庫初始化與版本遷移**：`LiquibaseMigrationIT` 驗證全部 changelog 於空資料庫套用成功，核心資料表存在（NFR-13）。',
    '**交易一致性與回滾**：`PaymentTransactionIT` 驗證收款後額度、流水帳與學生剩餘時數一致，流水帳寫入中途失敗時全部回滾（NFR-04）。',
    '**快取一致性**：`MasterDataCacheIT` 驗證第二次查詢命中 Redis，主檔修改後快取清除並回傳新值（NFR-03）。',
    '**併發控制**：`SchedulingConcurrencyIT` 以兩個執行緒同時排最後一段額度、`SemesterTransferIT` 同時觸發學年轉換，以及 5 位使用者同時排課與開單之多使用者操作（`e2e/specs/multi-user.e2e.ts`）（NFR-05）。',
    '**背景排程**：`BillRulesIT` 驗證自動開立續費繳費單之條件與不重複開單（FR-7.3），`SemesterTransferIT` 驗證學年轉換排程到時間只執行一次（FR-7.4）。',
    '**前後端 API 契約**：`OpenApiContractIT` 以 `/v3/api-docs` 之快照比對，刪除、改名或改型別即失敗，並確認前端使用之網址都在契約中。',
    '**帳號服務與郵件**：忘記密碼之郵件只送到本機 Mailpit；通知分部與通知家長之流程不寄送郵件。',
    '**身分驗證、權限與敏感資料**：`SecurityIT` 驗證存取控制（BR-12）、Token（BR-13）與紀錄遮蔽（BR-14），另以套件弱點、網頁弱點與密鑰外洩掃描檢查。',
    '**服務復原**：資料庫備份與還原、後端執行中停止 Redis、前端已登入時重新啟動後端（NFR-16）。',
  ]);
  d.h3('驗證邏輯與資料流');
  d.p(
    '自動化整合測試同時確認 API 回應與資料庫狀態，以「開立繳費單並確認收款」為例，驗證步驟如{{ref:itverify}}。併發測試則在同時送出請求後，以資料庫查詢確認預約數與可排時數，而不只比對回應。',
  );
  d.table(
    'itverify',
    '自動化整合測試之驗證步驟',
    [
      { h: '步驟', w: 1.6 },
      { h: '動作', w: 4 },
      { h: '驗證內容', w: 4.8 },
    ],
    [
      [
        '1 準備',
        '以測試輔助類別經由 API 建立本次專屬之分部、老師、學生與帳號（隨機後綴）',
        '前置資料之 ID 存在',
      ],
      [
        '2 執行',
        '以 HTTP 用戶端呼叫 POST /api/bills 開立繳費單，再修改狀態為已繳費',
        '取得 HTTP 回應',
      ],
      ['3 驗證 API 回應', '檢查狀態碼與 ApiResponse 內容', '200；繳費單狀態為已繳費'],
      [
        '4 驗證資料庫',
        '以 SQL 直接查詢額度、流水帳與學生剩餘時數',
        '三者一致，且已購時數＝堂數 × 每堂時數',
      ],
    ],
  );
  d.h3('執行結果');
  d.p(
    '第 2.2 節之 7 個整合測試個案（IT-SW-01～IT-SW-07）皆通過，結果與說明影片見各個案之表格。以下為自動化整合測試之執行紀錄。',
  );
  d.p(
    '**自動化整合測試**：2026-12-10 執行 45 個案例，45 通過、0 失敗、0 略過；DEF-09 之重現測試於修正後啟用並通過（第 4.5 節）。JaCoCo 整合行覆蓋率為 45.5%。各測試類別之結果如{{ref:it}}。',
  );
  addMd(d, 'it', '自動化整合測試類別與結果', mdTable(RES, '## 貳、整合測試'), {
    fontSize: 16,
    cols: [
      { h: '任務', w: 1.8 },
      { h: '測試類別', w: 2.8 },
      { h: '案例', w: 0.8 },
      { h: '結果', w: 1.6 },
      { h: '對應規則與內容', w: 6.4 },
    ],
  });
  d.p(
    '**多使用者同時操作**：以 5 位使用者執行兩個情境。情境 1 為同時排最後一段額度（2026-12-08）：一位已繳 1 堂之學生，5 位使用者同時儲存 1.5 小時之課程（5 個請求在 57 毫秒內送出）。情境 2 為同時查詢學生、開單並查看繳費儀表板（2026-12-10）。結果如{{ref:mu}}；每一步之紀錄存於 `raw/multi-user-2026-12-08.json`（情境 1）與 `raw/multi-user-2026-12-10.json`（情境 2）。',
  );
  const muTable = mdTable(RERUN, '### B-2 多使用者同時操作');
  // 情境 2 取 2026-12-10 之執行紀錄；任一步驟失敗或金額不一致即中止整編
  const mu2 = (step, result) => {
    const s = MU10.steps.filter((x) => x.step === step);
    if (s.length !== MU10.users || s.some((x) => !x.ok || x.status !== 200))
      throw new Error(`multi-user 2026-12-10 ${step} 未全部成功`);
    const ms = s.map((x) => x.responseMs);
    return [
      '2',
      step,
      String(s.length),
      String(s.length),
      result,
      `${Math.min(...ms)}～${Math.max(...ms)}`,
    ];
  };
  const totals = [...new Set(MU10.scenario2.billTotals)];
  if (totals.length !== 1 || MU10.scenario2.billTotals.length !== MU10.users)
    throw new Error('multi-user 2026-12-10 繳費單金額不一致');
  muTable.body = [
    ...muTable.body.filter((r) => r[0] === '1'),
    mu2('查詢學生', '全部 200'),
    mu2(
      '開立繳費單',
      `全部 200；每位學生 1 張 4 堂的未繳費繳費單；金額都是 ${totals[0].toLocaleString('en-US')} 元`,
    ),
    mu2('查看繳費儀表板', '全部 200；畫面沒有錯誤訊息'),
  ];
  addMd(d, 'mu', '多使用者同時操作之結果', muTable, {
    fontSize: 17,
    cols: [
      { h: '情境', w: 0.8 },
      { h: '步驟', w: 2.6 },
      { h: '人數', w: 0.8 },
      { h: '成功', w: 0.8 },
      { h: '結果', w: 6.4 },
      { h: '回應時間（ms）', w: 1.8 },
    ],
  });
  d.p(
    '兩個情境皆符合預期：情境 1 只有使用者 2 排課成功，其餘 4 位被拒，課表只出現 1 堂，剩餘時數沒有被重複扣除；情境 2 之 15 個操作全部成功，5 張繳費單之金額皆為 4,900 元。各使用者之結果畫面如{{ref:fig_mu1}}～{{ref:fig_mu3}}。',
  );
  d.fig(
    'fig_mu1',
    '情境 1：使用者 2 儲存成功，課表出現該堂課（影片結尾畫面）',
    'multi-user-s1-u2.png',
    { dir: FRAMES, maxHcm: 8.2 },
  );
  d.fig(
    'fig_mu2',
    '情境 1：使用者 1 被拒，顯示「已付款課程額度不足」（影片結尾畫面）',
    'multi-user-s1-u1.png',
    { dir: FRAMES, maxHcm: 8.2 },
  );
  d.fig(
    'fig_mu3',
    '情境 2：同時開單後之繳費儀表板，沒有錯誤訊息（影片結尾畫面）',
    'multi-user-s2-u1.png',
    { dir: FRAMES, maxHcm: 8.2 },
  );
  d.p(
    `錄影檔存於${videoAt('ch2')}：每位使用者一支（情境 1 為 multi-user-s1-u1～u5.webm，情境 2 為 multi-user-s2-u1～u5.webm），另有把 5 位使用者之畫面同時播放之格狀影片 multi-user-grid-s1.webm 與 multi-user-grid-s2.webm。`,
  );
  d.p(
    '**服務復原**：只操作本次建立之測試容器與本機後端（停止前先確認行程與連接埠為本次啟動者）；探測用帳號為測試專用、密碼隨機，結束後已刪除還原用之資料庫與容器內之備份檔。依 NFR-16 演練「備份、還原到另一個資料庫、讓後端實際連上」，結果如{{ref:restore}}；本次在本機測試資料庫演練，沒有使用 NFR-16 規劃之 NAS。127 MB 之資料庫備份 1.2 秒、還原 2.8 秒。',
  );
  addMd(d, 'restore', '備份與還原演練', mdTable(RES, '### 1. 備份與還原'), {
    fontSize: 16,
    cols: [
      { h: '步驟', w: 2 },
      { h: '指令', w: 4.2 },
      { h: '耗時', w: 1.2 },
      { h: '結果', w: 5 },
    ],
  });
  d.p('後端執行中停止 Redis 再重新啟動，三種請求之行為如{{ref:redis}}。');
  addMd(d, 'redis', '後端執行中停止 Redis 之結果', mdTable(RES, '### 2. 後端執行中停止 Redis'), {
    fontSize: 17,
    cols: [
      { h: '階段', w: 2.6 },
      { h: '登入', w: 3 },
      { h: '學生列表（資料庫查詢）', w: 3.4 },
      { h: '年級選單（Redis 快取）', w: 3 },
    ],
  });
  d.bullets(mdList(RES, '### 2. 後端執行中停止 Redis'));
  d.p(
    '前端已登入時重新啟動後端，前端之行為如{{ref:restart}}；C2 以「把過期之 Token 放回瀏覽器儲存區」模擬，因為測試時正常簽發之 Token 實際上不會過期（DEF-03，已修正）。後端停止期間之畫面如{{ref:fig_down}}。',
  );
  addMd(
    d,
    'restart',
    '前端已登入時重新啟動後端之結果',
    mdTable(RES, '### 3. 前端已登入時重新啟動後端'),
    {
      fontSize: 17,
      cols: [
        { h: '步驟', w: 3.2 },
        { h: '前端觀察', w: 6 },
        { h: '結果', w: 3.2 },
      ],
    },
  );
  d.fig('fig_down', '後端停止期間重新整理學生列表', 'T19-B-backend-down.png', {
    dir: SHOT,
    maxHcm: 9,
    note: '畫面同時顯示「Bad Gateway」與「目前尚無學生資料」，使用者會以為資料不見（測試觀察 Q-18）。',
  });
  d.p(
    '**身分驗證、權限與敏感資料**：涵蓋存取控制（BR-12）、Token（BR-13）、紀錄遮蔽（BR-14）、套件弱點、網頁弱點與密鑰外洩；弱點掃描只對本機執行。結果如{{ref:sec}}。',
  );
  addMd(d, 'sec', '安全測試項目與結果', mdTable(RES, '## 伍、安全測試'), {
    fontSize: 16,
    cols: [
      { h: '項目', w: 2.6 },
      { h: '方法', w: 4.4 },
      { h: '結果', w: 6 },
    ],
  });
  d.p(
    'ZAP 之 9 個警告皆為 HTTP 回應標頭之設定（防點擊劫持、內容型別、內容安全政策等）；前端之 Nginx 設定檔（`nginx.conf`）已加上這些標頭，部署後須再以 ZAP 掃描確認。後端套件弱點掃描（OWASP Dependency-Check）需要 NVD API key，本次未執行。',
  );

  // ───────────────────────── 第 3 章 End-to-End 測試 ─────────────────────────
  d.h1('End-to-End 測試');
  d.h2('測試目標與工具');
  d.p(
    '以 Playwright 操作本機測試環境，驗證補習班行政人員可完成總部設定、分部日常營運及年度學年轉換，並核對跨角色交接、帳務與課程額度。情境識別碼、前置條件及通過條件與 E 文件的端對端測試設計對應。',
  );
  d.p(
    '下列情境依業務目的重編。各步驟引用可對應的執行紀錄；情境三之各步驟與情境二之續費收款於 2026 年 12 月 10 日依步驟表重新錄影，其餘步驟引用既有錄影。',
  );

  const stepCols = [
    { h: '階段', w: 1.3 },
    { h: '角色', w: 1.7 },
    { h: '步驟編號', w: 1.7 },
    { h: '詳細操作', w: 3.4 },
    { h: '預期結果／驗證重點', w: 4.3 },
  ];
  const evidenceCols = [
    { h: '步驟編號', w: 1.5 },
    { h: '實際結果', w: 5.4 },
    { h: '測試判定', w: 1.5 },
    { h: '測試證據', w: 4.0 },
  ];
  for (const scene of E2E_SCENARIOS) {
    const n = Number(scene.id.at(-1));
    const chinese = ['一', '二', '三'][n - 1];
    const caption = `情境${chinese}：${scene.title}`;
    d.h2(`測試情境${chinese}：${scene.title}`);
    d.p(`**情境識別碼**　${scene.id}`);
    d.h3('測試目標');
    d.p(scene.goal);
    d.h3('測試角色與前置條件');
    d.p(`${scene.roles}${scene.prerequisites}`);
    d.p(`**需求與業務規則**　${scene.scope}`);
    d.h3('執行腳本流程圖');
    d.fig(`e2e_flow_${n}`, `${caption}之執行腳本流程`, null, {
      textLines: scene.scriptLines,
    });
    if (n === 2) {
      d.note(
        '存取隔離、通知前置條件與姓名查詢列於詳細步驟。家長通知驗證至產生與複製訊息及更新通知狀態。',
      );
    } else if (n === 3) {
      d.note('分部存取例外與自動轉換列於詳細步驟。自動轉換另於本年度尚未轉換之環境執行。');
    }
    d.h3('詳細測試步驟與驗證重點');
    d.table(
      `e2e_steps_${n}`,
      `${caption}之操作及預期結果`,
      stepCols,
      scene.steps.map((s) => [s.phase, s.role, s.id, s.action, s.expected]),
      { fontSize: 19, split: true },
    );
    d.h3('測試結果與證據');
    d.table(
      `e2e_evidence_${n}`,
      `${caption}之實際結果與證據`,
      evidenceCols,
      scene.steps.map((s) => [s.id, s.actual, s.verdict, linkSceneTimes(s.evidence)]),
      { fontSize: 19, split: true },
    );
    d.p(
      `錄影：${videoRef('ch3-scenarios', `${['E2E-S1-系統後台管理流程', 'E2E-S2-完整補習班營運循環', 'E2E-S3-學年轉換流程'][n - 1]}.webm`)}。整個情境錄成一支影片，畫面分為四格：每個角色一個瀏覽器視窗（${['總部管理者、分部 A 行政人員（新帳號）、鎖定測試帳號', '分部 A 行政人員、總部管理者、分部 B 行政人員', '總部管理者、分部 A 行政人員、分部 B 行政人員'][n - 1]}），正在操作之視窗加框，第四格列出步驟表並標示目前步驟；證據欄之時間為該步驟在影片中之開始時間。${n === 3 ? '步驟 8 在同一支影片中將後端切換至另一份本年度尚未轉換之測試資料並開啟學年轉換排程，各視窗重新登入。' : ''}`,
    );
  }

  d.h2('測試執行結果與自動化測試對應');
  d.bullets([
    '既有回歸測試於 2026-12-10 在 Chromium 以全新之本機資料庫執行，E2E-01～E2E-10 共 21 個，21 通過、0 失敗、0 略過。執行紀錄見 `raw/e2e-2026-12-10.txt`。',
    '三個情境於 2026-12-10 在 Chromium 以全新之本機資料庫錄影，3 個測試全部通過、0 失敗、0 略過，共 3 支影片（連結見各情境之錄影說明）：E2E-S1 13 列約 3.1 分鐘、E2E-S2 15 列約 5.2 分鐘、E2E-S3 8 列約 4.6 分鐘。分部帳號使用種子資料之「分部行政人員」角色。',
    `另有泳道流程錄影 1 支（${videoRef('ch2-swimlane', 'IT-SW-補習班營運主流程-階段0至5.webm')}），依泳道圖全部 19 項活動從階段 0 連續錄到階段 5，總部與分部 A 各一個視窗，作為各對應步驟的交叉佐證。`,
  ]);
  d.table(
    'e2emap',
    '三個情境與既有回歸測試之對應',
    [
      { h: '既有回歸', w: 1.8 },
      { h: '驗證功能', w: 3.8 },
      { h: '新版情境步驟', w: 4.6 },
    ],
    [
      ['E2E-01', '登入、登出、錯誤輸入與帳號鎖定', 'E2E-S1-01、10、12～13'],
      ['E2E-02', '學生建檔、試算、收款與跨頁姓名搜尋', 'E2E-S2-02～04、13；DEF-06 回歸'],
      ['E2E-03', '排課額度與點名後扣除時數', 'E2E-S2-05、07'],
      ['E2E-04', '建立課表模板、於模板課表新增課程、產生課程及學生課表', 'E2E-S2-05～06'],
      ['E2E-05', '分部通知、家長訊息複製及通知前置', 'E2E-S2-09～10、14'],
      ['E2E-06', '加薪規則與單堂時薪試算', 'E2E-S1-07～08；課程類別欄位驗證'],
      ['E2E-07', '手動轉換、學生升級與拒絕重複轉換', 'E2E-S3-03～04、06'],
      [
        'E2E-08',
        '分部（上層＝總部）、主檔、學費版本與修改單價、分部助理帳號之分部與角色',
        'E2E-S1-03～05、09、11',
      ],
      ['E2E-09', '總部首頁本月統計與近 12 個月趨勢', 'E2E-S1-02'],
      ['E2E-10', '限總部頁面及跨分部存取控制', 'E2E-S2-12、15；E2E-S3-07'],
    ],
    { fontSize: 19, split: true },
  );

  d.h2('技術實作細節');
  d.bullets([
    '**角色與資料**　Playwright 為每個角色開一個獨立瀏覽器工作階段，同時錄影後合成一支四格影片。各角色使用測試帳號，助理表單與登入頁之密碼欄皆為遮蔽輸入。',
    '**斷言方式**　以畫面所示狀態及後端記錄確認流程結果。依 BR-01 自行計算預期學費。情境二使用 4 堂案例；E2E-02 回歸之 12 堂案例另驗證 0.95 折扣。',
    '**排程環境**　情境一、二以測試環境將自動開單縮短為每分鐘執行；情境三步驟 1～7 停用學年轉換排程以手動執行，步驟 8 另以開啟排程之環境執行。',
    '**等待與錄影**　業務驗證使用 Playwright 的條件等待及 API 回應。錄影中的字幕與結果畫面另有觀看用停留時間。',
  ]);

  d.h2('相容性與無障礙');
  d.bullets(
    mdList(RES, '## 參、端對端測試').map((t) =>
      t.replace('screenshots/<頁面>-1440.png', 'screenshots/頁面名稱-1440.png'),
    ),
  );
  d.p('{{ref:fig_students1440}}與{{ref:fig_students390}}為學生列表在桌機與手機寬度之畫面。');
  d.fig('fig_students1440', '學生列表（寬度 1440 px）', 'students-1440.png', {
    dir: SHOT,
    maxHcm: 9,
  });
  d.fig('fig_students390', '學生列表（寬度 390 px）', 'students-390.png', {
    dir: SHOT,
    maxHcm: 11,
  });

  // ───────────────────────── 第 4 章 壓力測試 ─────────────────────────
  d.h1('壓力測試');
  d.h2('測試目標與策略');
  d.p(
    '模擬總部與分部行政人員同時查詢資料及開立繳費單，量測回應時間、吞吐量與錯誤率。以 A 文件的 NFR-01 判定一般操作能否在 1 秒內回應，以 NFR-02 記錄吞吐量和延遲，再逐級提高負載，辨識效能下降、失效及停止加壓後的恢復情形。',
  );
  d.p(
    '以 k6 執行混合負載與失效點測試，另以既有唯讀腳本量測課程列表。10～50 VU 用於模擬行政作業尖峰，100～200 VU 用於檢查容量餘裕，400～4,000 VU 用於觀察本機環境的效能極限。VU 為虛擬使用者，代表本次加壓的並行負載。',
  );
  d.bullets([
    '以 **p50、p95、p99** 分別呈現 50%、95%、99% 請求的回應時間範圍，以 **RPS** 表示每秒請求數，並依 HTTP 狀態和 k6 錯誤碼分類失敗請求。',
    '**需求達標**以整體 p95 ≤ 1 秒判定。12/8 另以三次 p95 的中位數首次超過 3 秒的受測級距，標記嚴重延遲。',
    '**服務失效**以三項條件任一達成判定：伺服器端錯誤率 > 5%、後端行程結束，或停止加壓後 180 秒內健康檢查始終未回應 HTTP 200。12/9 對首次觀察到失效的級距及下一級各執行三次，以辨別能否重現。',
  ]);
  d.h2('測試環境與使用者模型');
  d.p(
    '在同一台 Windows 電腦（Intel Core i7-9700KF，8 核、64 GB RAM）執行後端、PostgreSQL、Redis 與 k6，測試流量送往 127.0.0.1:18080。測試 Token 僅置於 k6 行程環境變數。各批次的腳本、負載與執行次數見{{ref:loadtypes}}。',
  );
  d.table(
    'loadtypes',
    '壓力測試之種類',
    [
      { h: '測試', w: 1.6 },
      { h: '工具與腳本', w: 3 },
      { h: '負載', w: 4.4 },
      { h: '目的', w: 2.2 },
    ],
    [
      [
        '唯讀壓測',
        '既有 `scripts/read-only-load.mjs`',
        '課程列表；5、10、50 並行，每級 2,000 個請求（2026-12-02）',
        'NFR-02 量測',
      ],
      [
        '混合負載',
        'k6 2.4.0、`scripts/load/k6-mixed.js`',
        '80% 查詢、20% 寫入；10、25、50、100、200、400、1,000 並行，每級 3 次、每次 3 分鐘，每次開始前還原資料庫（2026-12-08）',
        '判定 NFR-01，找出效能不合格點與瓶頸',
      ],
      [
        '失效點測試',
        '同一個 `scripts/load/k6-mixed.js`；驅動腳本 `scripts/load/sup-breakpoint.sh`',
        '1,000、1,500、2,000、3,000、4,000 並行，每次 3 分鐘、每次開始前還原資料庫；3,000 與 4,000 並行各 3 次，其餘各 1 次（2026-12-09）',
        '找出失效點與失效型態',
      ],
      [
        '恢復測試',
        '同上',
        '1,000 並行（12/8）與 4,000 並行（12/9）結束後不還原資料，立即以 10 並行執行 2 分鐘',
        '確認不需重啟即恢復',
      ],
    ],
  );
  d.bullets([
    '**使用者模型**：80% 查詢、20% 寫入，每個動作後思考 1 秒；以 constant-vus 逐級施壓（VU 為虛擬使用者，即並行使用者數）。逾時維持 k6 預設之 60 秒。',
    '**資料與還原**：基準資料為學生 1,001 位、繳費單 1,000 張（其中 1,000 位學生與 1,000 張繳費單為壓測資料，一半已繳費），以 pg_dump 存成基準。每一次執行前以 pg_restore 還原基準並清空 Redis 快取，確認繳費單為 1,000 張後才開始，使每次執行之條件相同；12/8 之 21 次與 12/9 之 9 次執行，還原後皆為 1,000 張。',
    '**寫入情境只有開立繳費單**：大量並行排課時之失敗原因會是業務規則（時段衝突、時數不足）而非效能，會影響錯誤率之判讀；排課之併發正確性另由整合測試 `SchedulingConcurrencyIT` 與多使用者同時操作測試驗證（第 2.3 節）。',
    '**資源監測**：每 30 秒記錄後端行程與 PostgreSQL 容器之 CPU 與記憶體，以及主機整體之 CPU。CPU 以 1 核＝100% 表示，本機 8 核最高為 800%。12/9 另記錄 k6 行程之 CPU 與記憶體、TCP 連線狀態，以及後端 Actuator 之處理中請求數與 HikariCP 連線池之使用與等待數。',
  ]);
  d.table(
    'api',
    '壓測之 API',
    [
      { h: '方法', w: 1 },
      { h: 'API', w: 3.6 },
      { h: '功能', w: 2.6 },
      { h: '比例', w: 3.2 },
    ],
    [
      ['GET', '/api/students', '學生列表（查詢）', '混合負載 30%'],
      ['GET', '/api/bills', '繳費單列表（查詢）', '混合負載 30%'],
      ['GET', '/api/course/schedule', '課表（查詢）', '混合負載 20%'],
      ['POST', '/api/bills', '開立繳費單（寫入）', '混合負載 20%（對 1,000 位壓測學生）'],
      ['GET', '/api/course?page=0&size=10', '課程列表（唯讀）', '唯讀壓測 100%'],
    ],
  );

  d.h2('測試報告');
  d.h3('唯讀壓測');
  d.p(
    '以既有之唯讀壓測腳本，對課程列表每級送出 2,000 個請求，結果如{{ref:nfr02}}。NFR-02 只要求量測、沒有目標值；10 並行時吞吐量最高，50 並行時吞吐量不再增加而延遲上升，表示請求開始排隊。',
  );
  addMd(d, 'nfr02', '唯讀壓測結果（NFR-02）', mdTable(RES, '### NFR-02 唯讀壓測'));

  const VUS = [10, 25, 50, 100, 200, 400, 1000];
  const L = (v) => LOAD.levels[String(v)];
  if (VUS.some((v) => !L(v) || L(v).runs !== 3))
    throw new Error('rerun-summary.json 缺少某一級之 3 次結果');
  const n0 = (x) => Number(x).toLocaleString('en-US', { maximumFractionDigits: 1 });
  const n2 = (x) => Number(x).toFixed(2);
  const rng = (m, f = n0) => `${f(m.median)}（${f(m.min)}～${f(m.max)}）`;
  const pct = (x) => `${(x * 100).toFixed(2)}%`;
  const med = (a) => {
    const b = [...a].sort((x, y) => x - y);
    return b[Math.floor(b.length / 2)];
  };
  const EP = [
    ['students', '學生列表'],
    ['bills', '繳費單列表'],
    ['schedule', '課表'],
    ['create_bill', '開立繳費單'],
  ];
  const runsOf = (v) => LOAD.runs.filter((r) => r.vus === v && r.restored);

  d.h3('混合負載總覽');
  d.p(
    '12/8 的混合負載各級執行三次，{{ref:loadsum}}列中位數與三次的範圍，{{ref:fig_p95}}顯示延遲及吞吐量如何隨級距變化。各級的 API 表及{{ref:loadres}}用於判讀延遲來源。21 次加壓與 1 次恢復測試的錯誤率皆為 0%，但 200 VU 起整體 p95 已超過 1 秒。',
  );
  d.table(
    'loadsum',
    '混合負載各級並行之結果（3 次中位數；括號內為範圍）',
    [
      { h: '並行 VU', w: 1 },
      { h: 'RPS', w: 1.9 },
      { h: 'p50 (ms)', w: 2.2 },
      { h: 'p95 (ms)', w: 2.2 },
      { h: 'p99 (ms)', w: 2.2 },
      { h: '錯誤率', w: 0.9 },
      { h: 'NFR-01', w: 1.1 },
    ],
    VUS.map((v) => [
      String(v),
      rng(L(v).rps, n2),
      rng(L(v).p50),
      rng(L(v).p95),
      rng(L(v).p99),
      pct(L(v).errorRate.median),
      L(v).p95.median <= 1000 ? '符合' : '**不符合**',
    ]),
    { fontSize: 15 },
  );
  d.fig(
    'fig_p95',
    '混合負載各級並行之 p95 與 RPS（2026-12-08，並與 12/6 對照）',
    'rerun-p95-by-vus.png',
    {
      dir: path.join(RESULT_DIR, 'charts'),
      maxHcm: 9,
      note: '縱軸為對數刻度；藍線為本次 3 次之中位數，淺藍色帶為 3 次之範圍；橘色虛線為 12/6 未還原資料之結果（第 4.3.11 節）。數值取自 raw/load/rerun-summary.json。',
    },
  );
  d.table(
    'loadres',
    '各級並行之資源使用峰值（3 次中位數）',
    [
      { h: '並行 VU', w: 1 },
      { h: '繳費單（還原後→結束時）', w: 2.4 },
      { h: '後端 CPU', w: 1.3 },
      { h: '後端記憶體 (MB)', w: 1.6 },
      { h: 'PostgreSQL CPU', w: 1.6 },
      { h: '主機 CPU', w: 1.3 },
    ],
    VUS.map((v) => [
      String(v),
      `${n0(L(v).billsBefore.median)} → ${n0(L(v).billsAfter.median)}`,
      `${n0(L(v).backendCpuPeakPct.median)}%`,
      n0(L(v).backendWorkingSetPeakMB.median),
      `${n0(L(v).postgresCpuPeakPct.median)}%`,
      `${n0(L(v).hostCpuPeakPct.median)}%`,
    ]),
    {
      fontSize: 16,
      note: '後端與 PostgreSQL 之 CPU 以 1 核＝100% 表示（8 核最高 800%）；主機 CPU 為整機之使用率。',
    },
  );

  for (const v of VUS) {
    const l = L(v);
    d.h3(`${v.toLocaleString('en-US')} VU 混合負載`);
    const oc = Object.entries(l.outcomes)
      .filter(([k]) => k !== 'outcome_2xx')
      .reduce((a, [, x]) => a + x.max, 0);
    const meetsTarget = l.p95.median <= 1000;
    d.p(
      `**測試摘要**　每次加壓 3 分鐘，共執行 3 次。中位數為 ${n0(l.requests.median)} 筆請求、${n2(l.rps.median)} RPS、p95 ${n0(l.p95.median)} 毫秒、錯誤率 ${pct(l.errorRate.median)}。**${meetsTarget ? '符合' : '不符合'} NFR-01**。`,
      { keepNext: true },
    );
    d.table(
      `vu${v}`,
      `${v} 個並行使用者之結果`,
      [
        { h: '指標', w: 3.2 },
        { h: '結果（3 次中位數；括號內為範圍）', w: 7.2 },
      ],
      [
        ['請求數／RPS', `${rng(l.requests)}／${rng(l.rps, n2)}`],
        ['p50／p95／p99', `${n0(l.p50.median)}／${n0(l.p95.median)}／${n0(l.p99.median)} ms`],
        ['3 次 p95', `${l.p95.values.map(n0).join('、')} ms`],
        [
          '錯誤率與錯誤類型',
          `${pct(l.errorRate.median)}；2xx ${n0(l.outcomes.outcome_2xx.median)} 個，4xx、5xx、逾時與連線錯誤${oc ? `共 ${oc} 個` : '皆為 0'}`,
        ],
        [
          '繳費單（還原後 → 結束時）',
          `${n0(l.billsBefore.median)} → ${n0(l.billsAfter.median)} 張`,
        ],
        ['NFR-01（p95 ≤ 1 秒）', meetsTarget ? '符合' : '**不符合**'],
      ],
      { fontSize: 18 },
    );
    const rs = runsOf(v);
    if (rs.length !== 3) throw new Error(`${v} VU 之執行紀錄不是 3 次`);
    d.table(
      `vu${v}ep`,
      `${v} 個並行使用者之各端點結果（3 次中位數）`,
      [
        { h: '端點', w: 2.2 },
        { h: 'API', w: 2.8 },
        { h: 'RPS', w: 1 },
        { h: 'p50 (ms)', w: 1.2 },
        { h: 'p95 (ms)', w: 1.2 },
        { h: 'p99 (ms)', w: 1.2 },
      ],
      EP.map(([k, name]) => [
        name,
        API_OF[name],
        n2(med(rs.map((r) => r.endpoints[k].rps))),
        n0(med(rs.map((r) => r.endpoints[k].p50))),
        n0(med(rs.map((r) => r.endpoints[k].p95))),
        n0(med(rs.map((r) => r.endpoints[k].p99))),
      ]),
      { fontSize: 17 },
    );
    d.p(`**API 與資源判讀**　${VU_NOTE[v]}`);
  }

  d.h3('停止加壓後之恢復');
  const rec = LOAD.recovery;
  const b10 = L(10);
  d.p(
    `1,000 並行之第 3 次結束後，**不還原資料**，立即以 10 並行執行 2 分鐘，結果如{{ref:recov}}。`,
  );
  d.table(
    'recov',
    '恢復測試與 10 並行基準之比較',
    [
      { h: '項目', w: 3 },
      { h: '10 並行基準（3 次中位數）', w: 3 },
      { h: '恢復測試', w: 2.4 },
    ],
    [
      [
        '繳費單（開始 → 結束）',
        `${n0(b10.billsBefore.median)} → ${n0(b10.billsAfter.median)}`,
        `${n0(LOAD.runs.find((r) => r.tag === '1000vu-r3').billsAfter)} → ${n0(rec.billsAfter)}`,
      ],
      ['RPS', n2(b10.rps.median), n2(rec.total.rps)],
      ['錯誤率', pct(b10.errorRate.median), pct(rec.total.errorRate)],
      [
        'p50／p95／p99 (ms)',
        `${n0(b10.p50.median)}／${n0(b10.p95.median)}／${n0(b10.p99.median)}`,
        `${n0(rec.total.p50)}／${n0(rec.total.p95)}／${n0(rec.total.p99)}`,
      ],
      ...EP.map(([k, name]) => [
        `${name} p95 (ms)`,
        n0(b10.endpointsP95[k].median),
        n0(rec.endpoints[k].p95),
      ]),
      [
        '後端記憶體峰值 (MB)',
        n0(b10.backendWorkingSetPeakMB.median),
        n0(rec.resources.backendWorkingSetPeakMB),
      ],
    ],
    { fontSize: 17 },
  );
  d.bullets([
    '**不需重啟即自行恢復**：錯誤率 0%，學生列表、課表與開立繳費單之 p95 皆回到基準水準。',
    '整體 p95 約為基準之 2.2 倍，差距全部來自繳費單列表（270 ms 對 130 ms）：此時繳費單約為基準之 4 倍（3,952 張對 1,000 張），與 DEF-09 之現象一致，並非 1,000 並行留下之排隊或錯誤。',
    '後端記憶體停在約 2.5 GB，沒有回到基準之約 0.9 GB，但恢復測試期間也沒有再增加；JVM 擴大記憶體後通常不會立即歸還作業系統。',
  ]);

  d.h3('與 12/6 測試結果之比較');
  d.p(
    '12/6 之混合負載每級 3 次之間沒有還原資料庫，開立繳費單使繳費單由約 1,000 張持續累積至約 16,300 張；本次每一次都從 1,000 張開始，一次執行內最多增加至約 4,000 張。兩次之比較如{{ref:cmp}}。',
  );
  addMd(d, 'cmp', '12/6 與 12/8 之混合負載結果比較', mdTable(RERUN, '### 與 12/6 結果的差異'), {
    fontSize: 15,
    map: (r) => r.map((c) => c.replace(/^本次/, '12/8')),
    head: [
      '並行 VU',
      '12/6 RPS（3 次平均）',
      '12/6 p95 (ms)',
      '12/6 第 1 輪 RPS／p95',
      '12/8 RPS',
      '12/8 p95 (ms)',
    ],
    cols: [
      { h: '並行 VU', w: 1.4 },
      { h: '12/6 RPS（3 次平均）', w: 1.8 },
      { h: '12/6 p95 (ms)', w: 2.4 },
      { h: '12/6 第 1 輪 RPS／p95', w: 2.2 },
      { h: '12/8 RPS', w: 1.2 },
      { h: '12/8 p95 (ms)', w: 1.4 },
    ],
  });
  d.bullets([
    '**差異來自資料量**：10 並行時沒有排隊，學生列表、課表與開立繳費單之 p95 兩次幾乎相同，只有繳費單列表差很多（12/6 平均 345.0 ms，本次 130.4 ms）；12/6 第 1 輪繳費單還很少時，繳費單列表 p95 為 126.0 ms，與本次相同。',
    '**原因為 DEF-09**：繳費單列表在記憶體中分頁，每查詢一次第 1 頁都讀出全部繳費單與品項，繳費單越多越慢，並長時間占住資料庫連線，使其他端點跟著排隊；本次壓測期間後端仍記錄 64,314 筆 Hibernate HHH90003004 警告，全部來自 `GET /api/bills`。',
    '兩批測試使用相同的後端程式、k6 腳本、主機與測試容器。12/8 每輪從 1,000 張繳費單開始，首次超過 3 秒的級距為 400 VU；12/6 第 1 輪在 200 VU 超過 3 秒，第 2 輪已在 100 VU 超過。對照結果指出資料量增加會使超標級距提前。',
  ]);

  d.h3('失效點測試（1,000～4,000 並行）');
  const b3 = BREAK_RUNS.filter((r) => r.vus === 3000);
  const b4 = BREAK_RUNS.filter((r) => r.vus === 4000);
  const rates4k = b4.map((r) => r.errorRate);
  const failureRange = `${pct(Math.min(...rates4k))}～${pct(Math.max(...rates4k))}`;
  const maxRecovery = Math.max(...BREAK_RUNS.map((r) => r.apiDocsOkAfterSec));
  const successRps = (r) => r.rps * (r.outcomes.outcome_2xx / r.requests);
  d.p(
    `**測試摘要**　3,000 VU 是首次觀察到失效的受測級距，3 次中有 ${b3.filter(failed).length} 次超過錯誤率門檻。4,000 VU 的 ${b4.filter(failed).length} 次執行均達失效門檻，錯誤率為 ${failureRange}。九次執行的後端行程均持續運作，停止加壓後健康檢查最晚在 ${maxRecovery} 秒恢復。`,
  );
  d.p(
    '12/8 之 1,000 並行仍沒有任何錯誤，因此 12/9 以相同之 k6 腳本、基準資料與還原程序，由 1,000 並行逐級加到 4,000 並行，找出系統實際開始失效之並行數。每一次執行前，先等後端處理完上一級殘留之請求（處理中請求 ≤ 1、資料庫連線池使用中 0），再還原基準、清空 Redis，並確認健康檢查（`/v3/api-docs`）回 200；k6 結束後確認後端行程是否仍在，以及健康檢查何時恢復回應。9 次還原皆一次成功，結果如{{ref:breakrun}}。',
  );
  const sec1 = (x) => (x / 1000).toFixed(1);
  const vuName = (r) => {
    const k = Number(r.tag.replace(/^.*-r/, ''));
    const extra = r.tag === '4000vu-r2' || r.tag === '4000vu-r3' ? '，補跑' : '';
    return `${r.vus.toLocaleString('en-US')}（第 ${k} 次${extra}）`;
  };
  d.table(
    'breakrun',
    '失效點測試各次之結果（2026-12-09）',
    [
      { h: '並行 VU', w: 2.2 },
      { h: '請求數', w: 1.2 },
      { h: '總 RPS', w: 0.85 },
      { h: '成功 RPS', w: 1 },
      { h: '錯誤率', w: 1.1 },
      { h: '逾時', w: 1 },
      { h: '連線被拒', w: 1.1 },
      { h: 'p50／p95／p99（秒）', w: 2.4 },
      { h: '後端存活', w: 1 },
      { h: '健康檢查恢復（秒）', w: 1.3 },
      { h: '失效', w: 0.9 },
    ],
    BREAK_RUNS.map((r) => [
      vuName(r),
      r.requests.toLocaleString('en-US'),
      r.rps.toFixed(2),
      successRps(r).toFixed(2),
      `${(r.errorRate * 100).toFixed(2)}%`,
      r.outcomes.outcome_timeout_1050.toLocaleString('en-US'),
      r.outcomes.outcome_dial_121x.toLocaleString('en-US'),
      `${sec1(r.p50)}／${sec1(r.p95)}／${sec1(r.p99)}`,
      r.backendAlive ? '是' : '**否**',
      String(r.apiDocsOkAfterSec),
      failed(r) ? '**是**' : '否',
    ]),
    {
      fontSize: 14,
      note: '總 RPS 含成功與失敗請求；成功 RPS 以總 RPS 乘以 2xx 請求比例計算。請求數含準備階段的 5 筆請求，4xx、5xx 與連線重設皆為 0。健康檢查恢復以停止加壓後 /v3/api-docs 首次回應 HTTP 200 計時。4,000 VU 第 2、3 次為重啟後的補跑，另建立同權限測試帳號，學生及繳費單的基準筆數相同。',
    },
  );
  addMd(d, 'breakpoint', '3,000 與 4,000 並行之失效情形', mdTable(SUP, '### 失效點'), {
    fontSize: 16,
    cols: [
      { h: '級距', w: 1.4 },
      { h: '3 次之錯誤率', w: 2.4 },
      { h: '失效次數', w: 1.2 },
      { h: '型態', w: 8.6 },
    ],
  });
  const TL = ['4000vu-r1', '4000vu-r2', '4000vu-r3'].map((t) => [t, TIMELINE(t).timeline]);
  const SECS = [0, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210];
  const cell = (tl, t, k) => (tl.find((x) => x.t === t) || {})[k] || 0;
  const tlRows = [];
  for (const [k, label] of [
    ['timeout1050', '逾時'],
    ['refused', '連線被拒'],
  ])
    for (const [tag, tl] of TL) {
      const vals = SECS.map((t) => cell(tl, t, k));
      const total = tl.reduce((a, x) => a + (x[k] || 0), 0);
      if (!total) continue;
      tlRows.push([
        `第 ${tag.slice(-1)} 次 ${label}`,
        ...vals.map(String),
        total.toLocaleString('en-US'),
      ]);
    }
  const r1 = TL[0][1];
  const p50at = (t) => (r1.find((x) => x.t === t).p50 / 1000).toFixed(1);
  d.p(
    `{{ref:fig_break_timeline}}呈現 4,000 VU 第 1 次的失效過程。每 10 秒區間的 p50 從第 0 秒的 ${p50at(0)} 秒升至第 60 秒的 ${p50at(60)} 秒及第 120 秒的 ${p50at(120)} 秒。第一筆逾時發生在第 129 秒；第 160 秒區間的 p50 達 60 秒，並出現 ${cell(r1, 160, 'timeout1050')} 筆逾時。第 180 秒起進入收尾階段。三次執行的錯誤分布見{{ref:breaktl}}。`,
  );
  d.fig('fig_break_timeline', '4,000 VU 第 1 次的延遲與請求結果', 'breakpoint-4000vu-r1.png', {
    dir: path.join(RESULT_DIR, 'charts'),
    maxHcm: 10,
    note: '橫軸以 10 秒區間起點標記。灰色直線標示第 180 秒開始收尾。延遲與請求筆數依各區間收到的結果計算，資料取自 raw/load/sup-4000vu-r1-timeline.json。',
  });
  d.table(
    'breaktl',
    '4,000 並行之錯誤數（每 10 秒；未列之格皆為 0）',
    [
      { h: '次別＼秒', w: 2.4 },
      ...SECS.map((t) => ({ h: String(t), w: 0.9 })),
      { h: '合計', w: 1.1 },
    ],
    tlRows,
    { fontSize: 14 },
  );
  d.p('從資源與後端指標看失效之原因：');
  d.bullets([
    `**吞吐量與排隊**　12/8 自 200 VU 起，吞吐量約為 75～78 RPS。12/9 的 3,000 VU 已有約 52～56 秒的 p95，4,000 VU 又出現大量逾時，成功吞吐量降至 ${Math.min(...b4.map(successRps)).toFixed(1)}～${Math.max(...b4.map(successRps)).toFixed(1)} RPS。判讀高負載時，須一併比較總 RPS、成功 RPS 與錯誤率。`,
    '**瓶頸在資料庫連線池與資料庫查詢**：每一級之後端處理中請求都達到 200（Tomcat 預設之執行緒上限），而 HikariCP 連線池使用中 10 條（上限 10）、等待 190 條，即 200 條執行緒中有 190 條在等資料庫連線；連線池逾時次數為 0。PostgreSQL 使用約 3.4～3.9 核，主機 CPU 為 99～100%。繳費單列表之每個請求都有記憶體內分頁之警告（HHH90003004，9 次共 44,756 筆），與 DEF-09 相同。',
    '**起跑時的連線拒絕**　3,000 VU 第 1 次與 4,000 VU 第 2、3 次，各在開始 10 秒內出現 1,527～2,506 筆連線被拒。可能原因為大量連線同時抵達，超出後端當下可接受的連線數。現有資料可定位錯誤發生時段，連線佇列是否已滿則未直接量測。',
    '九次執行的後端 heap 最高約 1.6 GB，設定上限約 16 GB，記錄中未出現記憶體不足。',
  ]);
  addMd(d, 'breakerr', '失效點測試之錯誤分類', mdTable(SUP, '### 錯誤分類'), {
    fontSize: 15,
    cols: [
      { h: '類別', w: 3.4 },
      { h: '筆數', w: 3.6 },
      { h: '代表性之錯誤訊息', w: 4.6 },
      { h: '是否算系統失效', w: 1.6 },
    ],
  });
  d.p(
    '{{ref:breakerr}}列出監測到的逾時與連線被拒。10 次執行（含恢復測試）的 k6 結束碼均為 0；k6 日誌未出現本機連接埠用盡或 bind 失敗，已有樣本的 k6 CPU 峰值不超過整機 1.3%、記憶體約 1.6 GB。{{ref:breakres}}列出各級的資源與後端排隊指標。',
  );
  d.table(
    'breakres',
    '失效點測試之資源使用峰值',
    [
      { h: '並行 VU', w: 2.2 },
      { h: 'k6 CPU', w: 1 },
      { h: 'k6 記憶體 (MB)', w: 1.3 },
      { h: '後端 CPU', w: 1.1 },
      { h: 'PostgreSQL CPU', w: 1.4 },
      { h: '主機 CPU', w: 1 },
      { h: '處理中請求', w: 1.1 },
      { h: '連線池使用中／等待', w: 1.6 },
    ],
    [...BREAK_RUNS, BREAK_REC].map((r) => {
      const k6x = K6_SAMPLE_FAILED.has(r.tag);
      return [
        r === BREAK_REC ? '10（恢復測試）' : vuName(r),
        k6x ? '—（取樣失敗）' : `${r.k6.cpuPeakPct}%`,
        k6x ? '—' : Math.round(r.k6.workingSetPeakMB).toLocaleString('en-US'),
        `${r.backend.cpuPeakPct}%`,
        `${Math.round(r.postgresCpuPeakPct)}%`,
        `${r.host.cpuLoadPeakPct}%`,
        String(r.actuator.requestsActivePeak),
        `${r.actuator.hikariActivePeak}／${r.actuator.hikariPendingPeak}`,
      ];
    }),
    {
      fontSize: 14,
      note: 'k6 與後端之 CPU 以 8 核＝100% 計算（與第 4.3.2 節以 1 核＝100% 不同）；PostgreSQL 仍以 1 核＝100%（最高 800%）。4,000 並行第 2 次之 k6 資源取樣抓到包裝程式而非 k6 本身，未列數字；同條件之第 3 次 k6 CPU 峰值 1.3%。該次後端 CPU 較高（42.5%），是後端剛重新啟動、開始之 1 分鐘有即時編譯。',
    },
  );
  d.p(
    `4,000 並行之第 1 次結束後，**不還原資料**，立即以 10 並行執行 2 分鐘，並與 10 並行基準及 12/8 之恢復測試比較，如{{ref:recov2}}。`,
  );
  addMd(d, 'recov2', '失效後之恢復測試', mdTable(SUP, '### 恢復測試'), {
    fontSize: 16,
    head: [
      '項目',
      '10 並行基準（12/8，3 次中位數）',
      '12/8 恢復測試（1,000 並行後）',
      '12/9 恢復測試（4,000 並行後）',
    ],
    cols: [
      { h: '項目', w: 3.2 },
      { h: '10 並行基準（12/8，3 次中位數）', w: 2.6 },
      { h: '12/8 恢復測試（1,000 並行後）', w: 2.6 },
      { h: '12/9 恢復測試（4,000 並行後）', w: 2.6 },
    ],
  });
  d.bullets([
    '**不需重啟即自行恢復**：錯誤率 0%；學生列表、課表與開立繳費單之 p95 皆回到基準水準，處理中請求與連線池等待也回到 1／0。',
    '整體 p95 約為基準之 2.1 倍，差距全部來自繳費單列表（266 ms 對 130 ms）：此時繳費單約為基準之 4.5 倍（4,519 張對 1,000 張），與 12/8 之恢復測試及 DEF-09 之現象相同，並非 4,000 並行留下之排隊或錯誤。',
  ]);

  d.h2('總結與系統極限分析');
  d.h3('整體判定');
  d.p(
    '容量判定須同時考慮是否達成回應時間要求，以及請求能否成功完成。{{ref:capacitydecision}}整理五個代表性級距。前 3 列取自 12/8 混合負載，後 2 列取自 12/9 失效點測試。',
  );
  d.table(
    'capacitydecision',
    '主要負載級距與判定',
    [
      { h: '並行 VU', w: 1.3 },
      { h: '整體回應與錯誤', w: 4.3 },
      { h: '判定', w: 4.8 },
    ],
    [
      [
        '100',
        `p95 ${n0(L(100).p95.median)} 毫秒，錯誤率 0%`,
        '12/8 最高達標的受測級距，接近 1 秒門檻。',
      ],
      ['200', `p95 ${n0(L(200).p95.median)} 毫秒，錯誤率 0%`, '12/8 首次超過 1 秒，請求仍可完成。'],
      ['400', `p95 ${n0(L(400).p95.median)} 毫秒，錯誤率 0%`, '12/8 首次超過 3 秒，呈現嚴重延遲。'],
      [
        '3,000',
        `錯誤率 ${b3.map((r) => pct(r.errorRate)).join('、')}`,
        '首次觀察到失效的級距，3 次中 1 次超過 5%。',
      ],
      [
        '4,000',
        `錯誤率 ${failureRange}；成功吞吐量約 ${Math.min(...b4.map(successRps)).toFixed(1)}～${Math.max(...b4.map(successRps)).toFixed(1)} RPS`,
        '三次皆超過 5% 門檻，以逾時為主。',
      ],
    ],
    { fontSize: 17 },
  );
  d.p(
    '12/8 的每輪以 1,000 張繳費單起測，執行中約累積至 4,000 張。12/6 的資料持續累積至上萬張時，50 VU 已不符合 NFR-01。這兩批條件均應納入容量判定。',
  );
  d.h3('瓶頸與恢復');
  d.bullets([
    '**吞吐量與連線等待**　12/8 的 200 VU 已達約 78 RPS，400 與 1,000 VU 的吞吐量維持約 75～76 RPS。12/9 觀察到後端同時處理中的請求達 200，資料庫連線池有 10 條使用中、190 個請求等待。',
    '**繳費單資料量**　列表查詢使用記憶體分頁（DEF-09），每次取頁都讀取大量繳費單和品項，拉長資料庫連線占用時間。這是資料量上升後較早超過延遲門檻的主要原因。',
    `**停止加壓後的恢復**　後端在九次失效點測試中均持續運作，健康檢查最晚在 ${maxRecovery} 秒恢復。4,000 VU 第 1 次之後，未重啟即降至 10 VU，2 分鐘恢復測試的錯誤率為 0%。`,
  ]);
  d.h3('適用範圍與改善順序');
  d.p(
    '上述數字適用於原批次的 Windows 單機環境。第 4.5 節另記錄 DEF-09 修正前後在另一台本機的比較。正式環境的容量和修正後的失效級距仍需驗證。',
  );

  d.h2('DEF-09 修正前後複測');
  d.h3('修正方式與比較條件');
  d.p(
    '繳費單列表先依現有權限、篩選及排序取得本頁繳費單，再批次載入該頁的學生及品項。相同主排序值以繳費單 ID 決定先後。回歸測試確認翻頁、總筆數、科目篩選不重複、分部資料隔離及品項完整，修正後未再出現記憶體分頁警告 HHH90003004。',
  );
  d.p(
    `${DEF09_RETEST.date} 於 ${DEF09_RETEST.platform} 本機以 k6 ${DEF09_RETEST.k6} 執行。修正前後共用一份合成資料快照，每次起測為 ${n0(DEF09_RETEST.runs[0].studentsBefore)} 位學生、${n0(DEF09_RETEST.billsBefore)} 張繳費單。每輪復原同一快照、清空測試 Redis，重啟受測版本並以相同請求預熱。沿用 80% 查詢、20% 開單的混合負載，50、100 VU 各版本各量測 1 次，每次加壓 3 分鐘。`,
  );
  d.h3('同資料量前後比較');
  d.p(
    `{{ref:def09benchmark}}分列整體 p95、繳費單列表 p95、請求錯誤率及吞吐量。修正後的整體 p95 ${DEF09_SLA}。每級為單次量測；原批次 Windows 的 3,000／4,000 VU 失效結果保留為歷史紀錄。`,
  );
  d.table(
    'def09benchmark',
    '12,000 張繳費單下的 DEF-09 修正前後比較',
    [
      { h: '並行 VU', w: 1.6 },
      { h: '指標', w: 4.3 },
      { h: '修正前', w: 2.5 },
      { h: '修正後', w: 2.5 },
    ],
    DEF09_LEVELS.flatMap(({ vus, before, after }) => [
      [String(vus), '整體 p95（毫秒）', n0(before.total.p95), n0(after.total.p95)],
      [
        String(vus),
        '繳費單列表 p95（毫秒）',
        n0(before.endpoints.bills.p95),
        n0(after.endpoints.bills.p95),
      ],
      [String(vus), '整體吞吐量（RPS）', n2(before.total.rps), n2(after.total.rps)],
      [String(vus), '錯誤率', pct(before.total.errorRate), pct(after.total.errorRate)],
      [
        String(vus),
        '記憶體分頁警告（含預熱）',
        n0(before.hibernatePagingWarnings),
        n0(after.hibernatePagingWarnings),
      ],
    ]),
    { fontSize: 17 },
  );
  d.p(
    '各輪 k6 摘要及起始資料量記錄見 raw/load/def09-retest。此次驗證範圍為受測的 50、100 VU；仍需在接近上線規格的環境確認可持續的容量。',
  );

  // ───────────────────────── 第 5 章 測試總結 ─────────────────────────
  d.h1('測試總結');
  d.h2('測試執行摘要');
  d.h3('測試環境');
  addMd(d, 'env', '測試環境', mdTable(RES, '## 測試環境'), {
    cols: [
      { h: '項目', w: 2 },
      { h: '內容', w: 8.4 },
    ],
    map: (r) => [
      { '第 2 階段資料庫': '整合測試環境', '第 3 階段本機環境': '系統測試環境（本機）' }[r[0]] ||
        r[0],
      r[1].replace(/Angular 22\.3（[^）]*）/, 'Angular 22.3（測試時之專案版本）'),
    ],
  });
  d.p(
    '所有測試皆在同一台主機執行。12/10 依修正後之程式重新執行單元測試、自動化整合測試（Testcontainers）、端對端回歸 E2E-01～10、泳道流程錄影、三個端對端錄影情境與多使用者情境 2；其餘測試沿用 12/8～12/9 之執行結果。12/8 之測試個案結果畫面、多使用者情境 1 與混合負載測試使用全新之測試資料庫 app_rerun；12/9 之失效點測試使用全新之測試資料庫 app_sup_load；12/10 之泳道流程錄影、端對端錄影情境與整合測試個案各使用全新之測試資料庫（泳道流程 app_sup_lane2；端對端情境一、二 app_sup_e2e，情境三 app_sup_s3、步驟 8 app_sup_s3b；IT-SW-01～03 與 07 app_sup_itm2，IT-SW-04～05 app_sup_itf，IT-SW-06 步驟 1～3 app_sup_it6、步驟 4 app_sup_it6b）。12/8 起之工具版本為 Playwright 1.65.2（chromium）與 k6 2.4.0。',
  );
  d.h3('執行結果總覽');
  d.p(
    '各測試層級的原批次結果如{{ref:overview}}。當時 DEF-09 的重現測試仍為略過；後續修正後，已重新啟用並通過，另完成第 4.5 節所列的同資料量壓測。',
  );
  d.table(
    'overview',
    '各測試層級執行結果總覽',
    [
      { h: '測試層級', w: 2.3 },
      { h: '日期', w: 0.9 },
      { h: '案例', w: 0.8 },
      { h: '通過', w: 0.8 },
      { h: '失敗', w: 0.8 },
      { h: '略過', w: 0.8 },
      { h: '說明', w: 5.1 },
    ],
    [
      [
        '後端單元測試',
        '12/10',
        '615',
        '615',
        '0',
        '0',
        'DEF-01、DEF-04 之重現測試於修正後啟用並通過；測試前之既有基準為 80 個',
      ],
      [
        '後端整合測試（Testcontainers）',
        '12/10',
        '45',
        '45',
        '0',
        '0',
        'DEF-09 之重現測試於修正後啟用並通過（第 4.5 節）',
      ],
      [
        '前端單元測試（Vitest）',
        '12/10',
        '121',
        '121',
        '0',
        '0',
        '34 個測試檔；DEF-06、DEF-07、DEF-10 之重現測試於修正後啟用並通過；既有基準為 44 個',
      ],
      [
        '壓測 CLI 測試（既有）',
        '12/6',
        '5',
        '3',
        '2',
        '0',
        '2 個失敗為既有測試在 Windows 之路徑問題；同一測試在 Linux 容器 5 個全部通過（第 1.2.4 節）',
      ],
      [
        '端對端測試旅程（E2E-01～10）',
        '12/10',
        '21',
        '21',
        '0',
        '0',
        'chromium；E2E-01～03 另於 12/6 在 firefox、webkit 執行，皆通過（第 3.5 節）',
      ],
      [
        '端對端錄影情境',
        '12/10',
        '3',
        '3',
        '0',
        '0',
        '三個情境各錄成一支多視窗影片，共 3 支（第 3 章）',
      ],
      [
        '整合測試個案（IT-SW）',
        '12/10',
        '7',
        '7',
        '0',
        '0',
        '7 支說明影片，每個個案一支完整流程；多角色個案（IT-SW-01～03、07）每個角色一個視窗（第 2.2 節）',
      ],
      [
        '泳道流程錄影',
        '12/10',
        '19',
        '19',
        '0',
        '0',
        '依泳道圖全部 19 項活動錄成一支完整流程影片，總部與分部 A 各一個視窗（第 3 章）',
      ],
      [
        '多使用者同時操作',
        '12/8、12/10',
        '2',
        '2',
        '0',
        '0',
        '5 位使用者同時排課與開單（第 2.3.4 節）',
      ],
      [
        '混合負載測試',
        '12/8',
        '22',
        '22',
        '0',
        '—',
        '7 級並行 × 3 次＋恢復測試；k6 皆正常結束、錯誤率 0%（通過表示完成執行，NFR-01 之判定見第 4.4 節）',
      ],
      [
        '失效點測試',
        '12/9',
        '10',
        '10',
        '0',
        '—',
        '1,000～4,000 並行 9 次＋恢復測試；k6 皆正常結束（通過表示完成執行；3,000 並行 3 次中 1 次、4,000 並行 3 次超過失效條件，見第 4.3.12 節）',
      ],
      [
        '測試個案結果畫面',
        '12/9～12/10',
        String(CASES.length),
        String(CASES.length),
        '0',
        '0',
        `${CASES.length} 個測試個案依步驟之 77 張截圖（第 1.1 節）`,
      ],
      [
        '畫面操作測試個案（M-xx）',
        '12/9',
        '20',
        '20',
        '0',
        '—',
        'M-02（Q-19）、M-08（DEF-08）、M-09（DEF-07）以修正後之畫面判定',
      ],
      ['驗收矩陣情境列', '—', '90', '90', '0', '—', '涵蓋 18 個使用案例'],
      [
        '功能測試個案（TC_m.0-n）',
        '—',
        String(CASES.length),
        String(CASES.filter((c) => c.result === '成功').length),
        String(CASES.filter((c) => c.result !== '成功').length),
        '—',
        `失敗 ${CASES.filter((c) => c.result === '失敗').length} 個、不符合規格 ${CASES.filter((c) => c.result === '不符合規格').length} 個（第 1.1 節）`,
      ],
    ],
  );
  d.p('各列之計數單位不同（測試方法、情境列或測試個案），不可相加。');
  d.h3('完成準則之達成情形');
  d.p('依 E 文件第 1.3.2 節之完成準則與上線條件，本次之達成情形如{{ref:gate}}。');
  d.table(
    'gate',
    '完成準則與上線條件之達成情形',
    [
      { h: '準則', w: 3 },
      { h: '結果', w: 5.6 },
      { h: '判定', w: 1.6 },
    ],
    [
      [
        '前端單元測試、壓測 CLI 測試',
        'Vitest 121 通過、0 略過；壓測 CLI 在 Windows 為 3 通過 2 失敗（既有測試之路徑問題），在 Linux 容器 5 個全部通過',
        '通過（以 Linux 容器驗證）',
      ],
      ['前端建置', 'npm run build 成功', '通過'],
      ['前端套件弱點（high 以上）', 'npm audit：0 個弱點', '通過'],
      [
        '後端單元與整合測試',
        './mvnw -B verify：單元 615、整合 45，皆 0 失敗、0 略過，BUILD SUCCESS',
        '通過',
      ],
      [
        '核心使用案例 UC-01～UC-05 主要流程',
        '自動化整合測試 `SwimlaneFlowIT`（UC-01～UC-04）、`SemesterTransferIT`（UC-05）與 E2E-02、E2E-03、E2E-07 皆通過；整合測試個案 IT-SW-01～IT-SW-07 皆通過',
        '通過',
      ],
      [
        '已知缺陷之登錄與重現測試',
        '十個缺陷皆有重現測試；DEF-09 後續排除記憶體分頁並通過補充回歸測試。',
        '通過',
      ],
      [
        '覆蓋率與 mutation score（觀察指標）',
        '後端行覆蓋：單元 25.5%、整合 45.5%；核心 6 類別 mutation score 21.9%、test strength 78%',
        '不作為門檻',
      ],
      [
        '上線條件：高嚴重度缺陷為 0',
        '唯一之高嚴重度缺陷 DEF-03（Token 實際上不會過期）已修正，回歸測試通過',
        '達成',
      ],
      [
        '上線條件：NFR-01 回應時間',
        '原批次的繳費單累積至上萬張時，50 VU 超標。修正後另於本機起測 12,000 張繳費單的 50、100 VU。結果見第 4.5 節，正式環境仍待驗證。',
        '**部分達成**',
      ],
    ],
  );
  d.h3('與測試計畫之差異');
  d.p(
    '下列項目與 E 文件或《AI 測試執行任務書》之原定做法不同，皆出於環境限制或安全考量；其中替代連接埠與端對端測試帳號之建立方式，已事先經專案團隊同意：',
  );
  d.bullets([
    '本機 5432、6379、8080、4200 埠已被其他開發中之容器占用，本機全端環境改用替代連接埠（資料庫 15432、Redis 16379、後端 18080、前端 14200），沒有停止或修改任何他人之容器。',
    '全新測試資料庫只有 Liquibase 種子帳號，不讀取其帳密。端對端測試改以本機後端本次啟動隨機產生之一次性 JWT 密鑰，簽發 10 分鐘之 Token，只用來建立 e2e- 開頭之測試帳號，之後之測試皆從登入畫面以該帳號登入。',
    '本機後端啟動時停用學年轉換排程：種子設定為每分鐘檢查、8 月 1 日自動執行，全新資料庫一啟動就會自動轉換全部學生，將無法驗證手動流程（Q-08）。排程行為改由整合測試直接呼叫排程方法驗證；泳道流程錄影則開啟排程實際執行。',
    'Windows 與中文專案路徑使 PIT 之子行程取得亂碼類別路徑，因此 mutation testing 在 ASCII 路徑之原始碼副本執行（內容與專案相同，不含設定檔 .env）。',
    '混合負載之寫入情境只有「開立繳費單」，沒有「排課」（第 4.2 節）。',
    'CI 之後端指令由 `./mvnw -B test` 改為 `./mvnw -B verify`，因為整合測試由 failsafe 外掛在 verify 階段執行。',
    '測試主機沒有 ffmpeg，錄影以 Playwright 原生之 webm 格式交付，沒有轉成 mp4。',
  ]);
  d.h3('未執行之項目');
  addMd(d, 'notdone', '未執行之項目與理由', mdTable(RES, '## 不做的項目與理由'), {
    fontSize: 17,
    cols: [
      { h: '項目', w: 3.6 },
      { h: '理由', w: 7.4 },
    ],
  });
  d.p(
    '此外，第 2.2 節之 7 個整合測試個案（IT-SW-01～IT-SW-07）皆通過，說明影片共 7 支，每個個案一支完整流程影片；IT-SW-01～03 與 07 涉及多個角色，畫面同時呈現各角色之視窗並標示正在操作之視窗。',
  );

  d.h2('缺陷彙整');
  d.p(
    '缺陷依影響程度分為三級，如{{ref:sev}}。規則本身不清楚或與實作不同者，不列為缺陷，記錄於第 5.3 節之測試觀察。',
  );
  d.table(
    'sev',
    '缺陷嚴重度定義',
    [
      { h: '嚴重度', w: 1.2 },
      { h: '定義', w: 6.2 },
      { h: '處理', w: 3 },
    ],
    [
      ['高', '造成安全風險、帳務錯誤或資料外洩，且沒有替代作法', '上線前必須修正'],
      ['中', '功能無法依規格完成、錯誤訊息外洩內部資訊，或效能未達非功能需求', '下一版修正'],
      ['低', '例外輸入造成錯誤之回應碼、文字錯誤等，不影響主要流程', '排入待辦'],
    ],
  );
  const defects = mdTable(RES, '## 缺陷清單');
  // 2026-12-09：補充測試之觀察事項 9（分部首頁待辦統計）經專案團隊決定列為缺陷；重現測試以啟用狀態執行確認失敗（預期 3、實際 0）後標記略過
  defects.body.push([
    'DEF-10',
    '中',
    linkSceneTimes(
      '分部帳號登入首頁，查看「分部待辦統計」之「堂課等待點名」與「個繳費單過期尚未繳」（E2E-S1 情境影片 2:21 起、E2E-S2 情境影片 0:04 起）',
    ),
    'FR-7.1、UC-18 主要流程第 4 步：分部版顯示待辦統計，數字反映該分部實際待點名之課程與過期未繳之繳費單',
    '`home-page.component.ts` 之 `branchMetrics` 把兩項固定為 `formatCount(0)`；統計 API（`GET /api/statistic`）之 summary 只有本月新增學生、本月收益、已繳費與尚未繳費 4 項，沒有這兩項之資料來源，前端 `normalizeDashboard` 也只保留這 4 項。不論實際情形，畫面一律顯示 0，分部人員可能誤以為沒有待辦事項（B 文件 UC-18 之補充說明已註明「目前固定顯示 0，尚未串接統計」）',
    '`home-page.component.spec.ts`「DEF-10…」；`StatisticIT.DEF10_UC18_branch_todo_counts_come_from_statistic_api`',
  ]);
  const sevCount = (k) => defects.body.filter((r) => r[1].replace(/\*\*/g, '') === k).length;
  d.p(
    `本次共發現 ${defects.body.length} 個缺陷：高 ${sevCount('高')} 個、中 ${sevCount('中')} 個、低 ${sevCount('低')} 個。原批次修正其中九個，DEF-09 在後續改為資料庫分頁並通過回歸測試。缺陷處理狀態見{{ref:defsum}}，DEF-09 的修正前後性能比較見第 4.5 節。`,
  );
  d.table(
    'defsum',
    '缺陷一覽',
    [
      { h: '缺陷編號', w: 1.4 },
      { h: '對應測試個案', w: 2.6 },
      { h: '缺陷說明', w: 4.3 },
      { h: '嚴重度', w: 1.3 },
      { h: '處理狀態', w: 2 },
    ],
    defects.body.map((r) => {
      const tcs = CASES.filter((c) => c.defs.includes(r[0])).map((c) => c.id);
      return [
        r[0],
        tcs.join('、') || DEF_SOURCE[r[0]] || '—',
        DEF_TITLE[r[0]],
        r[1],
        FIXED[r[0]] ? '已修正（回歸測試通過）' : '未修正（重現測試略過）',
      ];
    }),
  );
  // lib 之 field() 把「數字＋句點」開頭之內容視為編號項目；以小數開頭者（如 0.333）前加零寬空格避開
  const plain = (t) => (/^\d+\.\d/.test(t) ? `\u200b${t}` : t);
  for (const r of defects.body) {
    d.h3(`${r[0]} ${DEF_TITLE[r[0]]}`);
    d.field('嚴重度', r[1].replace(/\*\*/g, ''));
    d.field('重現步驟', plain(r[2]));
    d.field('預期', plain(r[3]));
    d.field('實際', plain(r[4]));
    d.field('重現測試', r[5]);
    d.field(
      '處理狀態',
      FIXED[r[0]] ? `已修正：${FIXED[r[0]]}；重現測試已啟用並通過` : '未修正，重現測試標記為略過',
    );
  }

  d.landscape();
  d.h2('測試觀察與建議');
  d.p(
    '下列為測試過程中觀察到、規則沒有明確規定或規則與實作不同之處，不列為缺陷；每項附上觀察內容與建議做法，作為後續更新 B 文件或修改程式之參考。',
  );
  const qt = mdTable(RES, '## 規則疑義');
  qt.body.push([
    'Q-24',
    '帳號鎖定時之畫面訊息',
    '連續登入失敗 5 次被鎖定後，後端回 401「登入失敗次數過多，請稍後再試。」，畫面卻只顯示一般之「登入失敗，請確認帳號或密碼是否正確」，使用者不知道帳號已被鎖定（於 TC_1.0-2 發現）',
    '畫面顯示後端回傳之鎖定訊息與可再嘗試之時間',
  ]);
  // 2026-12-09 補充測試觀察到之產品行為（補充結果「測試中觀察到的產品行為」第 1、2、3、4、7、10 項；
  // 第 8、11 項即 Q-24、Q-20；第 5、6 項為 API 欄位與測試自建角色之權限，不列入；第 9 項列為 DEF-10）
  qt.body.push(
    [
      'Q-25',
      '分部帳號之側邊選單',
      '資料庫沒有該角色之前端路由規則（frontend_route_access_rule）時，非系統管理員之角色取得預設設定，側邊選單只有「首頁」，分部人員須由首頁之「常用功能」或網址進入各頁',
      '已處理：以 Liquibase 建立「分部行政人員」角色、其權限與前端路由規則，分部業務頁面顯示於側邊選單，總部專屬頁面（助理、分部、學費工作底稿、加薪規則、學年轉換）不顯示，該角色也無法讀取分部資料（`GET /api/depts` 回 403）；頁首顯示登入帳號之角色名稱。2026-12-10 端對端情境 E2E-S1-11、E2E-S2-01 以此角色錄影確認',
    ],
    [
      'Q-26',
      '種子資料之師資別重複',
      '種子資料有兩個「個別指導」與兩個「專業指導」師資別（兩個 changeSet 各新增一次），只有較早建立之一個有學費單價；開立繳費單時兩個選項同名，無法分辨',
      '刪除重複之師資別，並對名稱加上唯一性限制',
    ],
    [
      'Q-27',
      '老師銀行帳號之必填規則',
      '前端老師表單之銀行帳號為選填，後端之 `@ValidBankAccount` 含 `@NotBlank` 為必填；未填時前端可以送出，但後端驗證失敗',
      '已處理：銀行帳號統一為必填，須為 10～14 碼純數字；前端未填時顯示「銀行帳號為必填」且不送出，B 文件之資料欄位同步更新',
    ],
    [
      'Q-28',
      '由課表模板產生課程之回饋',
      '產生成功時畫面沒有成功提示，只關閉對話框；使用者需重新開啟才看得到「已建立 N 堂」',
      '產生成功時顯示成功訊息與建立之堂數',
    ],
    [
      'Q-29',
      '收據檔名之日期',
      '下載之收據檔名使用繳費期限，例如「收據-學生姓名-20261216-0329.xlsx」，不是收款日，容易誤認',
      '檔名改用收款日，或在檔名註明為繳費期限',
    ],
    [
      'Q-30',
      '新增助理之預設分部與角色',
      '新增助理時，分部與角色預設帶入清單之第一筆，種子資料中為「總部」與「系統管理員」；未注意即儲存會建立總部之系統管理員帳號',
      '已處理：分部與角色不預設，未選擇時不能儲存',
    ],
    [
      'Q-31',
      '課表畫面之錯誤提示',
      '課程查詢之課表畫面中，點名、課程儲存、分割與刪除失敗時，錯誤只寫入瀏覽器之 console，畫面沒有提示；例如 1.5 小時之課程點名時數輸入 2，後端回 400「點名時數不可超過課程長度」且不寫入，但點名對話框維持原狀，使用者看不出儲存失敗（TC_5.0-4）',
      '已處理：點名、課程儲存、拆課與刪除失敗時，於對話框顯示「點名儲存失敗：點名時數不可超過課程長度」等含後端訊息之錯誤提示（後端沒有訊息時顯示「…失敗，請稍後再試」），見 TC_5.0-4 之測試畫面',
    ],
  );
  addMd(d, 'q', '測試觀察與建議', qt, {
    fontSize: 16,
    head: ['編號', '項目', '觀察', '建議'],
    cols: [
      { h: '編號', w: 1 },
      { h: '項目', w: 4.4 },
      { h: '觀察', w: 8.4 },
      { h: '建議', w: 6 },
    ],
  });
  d.portrait();

  d.h2('結論與建議');
  d.h3('結論');
  d.p(
    `原測試期間新增後端與前端之單元、整合和端對端測試，並完成 10～4,000 並行之壓力測試、同時操作、安全與復原測試。7 個功能模組共 ${CASES.length} 個測試個案成功，驗收矩陣 90 個情境列皆通過，其中 ${AUTO_ONLY.length} 列以自動化測試驗證。原批次修正九個缺陷，後續另修正 DEF-09，補充回歸與效能前後比較見第 4.5 節。`,
  );
  d.p(
    '端對端證據依三個業務情境呈現，每個情境一支多視窗影片，步驟表各列皆已執行並通過（第 3 章）。',
  );
  d.p(
    `依 E 文件第 1.3.2 節，高嚴重度缺陷已修正。DEF-09 修正後，整體回應時間 ${DEF09_SLA}，仍須以正式等級的環境與資料驗證上線條件。`,
  );
  d.h3('建議優先處理事項');
  d.num([
    '以正式等級之設備與接近正式的繳費單資料，複驗 NFR-01 與修正後的失效級距。',
    '**資料庫連線池**：失效點測試顯示 HikariCP 預設之 10 條連線為瓶頸（處理中之 200 個請求有 190 個在等連線）；修正 DEF-09 後，再評估調整連線池大小與 Tomcat 之連線佇列，並重新量測失效點。',
    '**Redis 故障之復原測試**：重新執行停止 Redis 之復原測試（T-19），確認快取讀取失敗時改查資料庫，系統只變慢、不中斷（Q-17）。',
    '**網頁安全標頭**：部署後再以 ZAP 掃描，確認 Nginx 已加上之回應標頭生效。',
    '**補規格再補測試**：收據與學費單匯出、退費、繳費單總額公式與拆課規則（Q-05）目前沒有規格，因此沒有測試；補規格後再提高 BillService 之覆蓋率與 mutation score。',
    '**後端套件弱點掃描**：申請 NVD API key 後執行 OWASP Dependency-Check，並納入 CI。',
    '**確認遠端 CI**：推送後於 GitHub Actions 確認前後端兩個工作皆通過，作為 CI 品質關卡之正式紀錄。',
  ]);
  d.h3('交付前自我檢查');
  d.p('依老師所列之七個問題，於交付前檢查本次之測試，如{{ref:self}}。');
  addMd(d, 'self', '交付前自我檢查', mdTable(RES, '## 交付前自我檢查'), {
    fontSize: 16,
    cols: [
      { h: '#', w: 0.6 },
      { h: '問題', w: 3.4 },
      { h: '自我檢查', w: 10 },
    ],
  });

  return d;
};
