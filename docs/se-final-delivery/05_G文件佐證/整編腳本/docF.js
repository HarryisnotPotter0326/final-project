// F 文件（專案測試報告）：2026-12-07 改版；2026-12-08 依組員回饋納入重跑結果（結果畫面、第 2、3 章錄影、10～1,000 並行壓測）。
// 章節依學長姐 F 文件：1 單元測試計畫（1.1 功能測試個案 TC_m.0、1.2 自動化測試）、2 整合測試計畫、3 End-to-End 測試計畫、4 壓力測試；
// 第 5 章為測試總結（執行摘要、缺陷彙整、測試觀察、結論）；回歸與 CI 在第 1.2.5～1.2.6 節，安全測試在第 2.7 節。
// 數字一律取自 docs/quality/test-results/測試結果彙整.md 與 驗收測試矩陣.md（皆為實際執行之輸出），大型表格直接解析 Markdown；
// 測試個案之程序與輸入見 fcases.js，預期結果、實際結果與測試證據自驗收測試矩陣讀取，90 個情境列各對應一個步驟（下方檢查）。
const fs = require('fs');
const path = require('path');
const { Doc } = require('./lib');
const { base } = require('./common');
const MODULES = require('./fcases');

const REPO = path.resolve(__dirname, '../../../..');
const RESULT_DIR = path.join(REPO, 'docs/quality/test-results');
const SHOT = path.join(RESULT_DIR, 'screenshots');
const RES = fs.readFileSync(path.join(RESULT_DIR, '測試結果彙整.md'), 'utf8').split(/\r?\n/);
const MAT = fs.readFileSync(path.join(RESULT_DIR, '驗收測試矩陣.md'), 'utf8').split(/\r?\n/);
// 2026-12-08 重跑（《重跑測試任務書》）：結果檔與壓測彙整（rerun-summary.json 由 scripts/load/summarize-rerun.mjs 產生）
const RERUN = fs
  .readFileSync(path.join(RESULT_DIR, '重跑結果-2026-12-08.md'), 'utf8')
  .split(/\r?\n/);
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
const FRAMES = path.join(SHOT, 'video-frames'); // 影片結尾之結果畫面（以瀏覽器播放影片擷取）
const FRAMES2 = path.join(FRAMES, 'ch2-swimlane'); // 12/9 泳道全流程之結尾畫面（256 色 PNG）
const VIDEO_DIR = 'docs/quality/test-results/videos';
// 錄影檔之雲端資料夾（子資料夾與 VIDEO_DIR 相同）；空字串時文中改寫儲存庫之路徑
const VIDEO_URL = '';
const videoAt = (sub) =>
  VIDEO_URL ? `雲端資料夾之 \`videos/${sub}/\`` : `\`${VIDEO_DIR}/${sub}/\``;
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
  [/（見異常第 7 項）/g, '（見第 3.3 節）'],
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
  // 端對端：自動化測試旅程（E2E-01～10）與兩個情境之對應，不用新舊之說法
  [/沿用舊 test 的 `test\.skip`/g, '沿用自動化測試 E2E-02 之略過標記（`test.skip`）'],
  [/舊 test/g, '自動化測試'],
  [/新情境/g, '情境'],
  [/新步驟/g, '情境步驟'],
  [/見壹/g, '見第 1.2 節'],
  [/見貳/g, '見第 2 章'],
  [/見參/g, '見第 3 章'],
  [/見肆/g, '見第 4 章'],
  [/見伍/g, '見第 2.7 節'],
  [/見陸/g, '見第 2.6 節'],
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
// 未通過之情境：實際結果以文字說明（內容與第 5.2 節之缺陷、第 5.3 節之測試觀察相同）
const ACTUAL = {
  // 測試時發現之缺陷與規則疑義已修正，實際結果為修正後回歸測試之結果（第 5.2 節）
  '1-5': '符合預期：顯示「購買堂數必須為周回數的倍數」，堂數保留 5、不試算學費，不能儲存（Q-19 已依 B 文件修正）',
  '4-5': '符合預期：0.333 小時被接受，四捨五入存為 0.33（DEF-01 已修正）',
  '6-5': '符合預期：Access Token 於簽發後 15 分鐘到期（DEF-03 已修正）',
  '6-7':
    '符合預期：刷新後輪替、舊 Token 回 401，Cookie 為 HttpOnly、SameSite=Strict；同一秒內刷新亦會輪替（DEF-05 已修正）',
  '7-3':
    '符合預期：未建立第二個同帳號使用者，畫面顯示「使用者建立失敗：資料完整性衝突。」（DEF-08 已修正）',
  '12-6': '符合預期：以姓名查詢由後端過濾，列出位於其他頁之學生，分頁與總筆數隨查詢結果更新（DEF-06 已修正）',
  '15-5': '符合預期：全新資料庫已有家長繳費訊息範本，回應之訊息含堂數、學費與繳費期限（DEF-02 已修正）',
};
const okText = (t) => String(t).replace(/^通過/, '符合預期');

// ── 測試個案表單（TC_m.0、TC_m.0-n） ──
const H = (t, span) => ({ t, span, h: true });
const C = (t, span, align) => ({ t, span, align });
const USED = {};
function caseSteps(c) {
  return c.steps.map((s, i) => {
    const no = String(i + 1);
    if (s.ex) {
      return {
        no,
        row: '',
        proc: s.proc,
        input: s.input,
        expect: s.expect,
        actual: okText(s.actual),
        ev: s.ev,
        fail: /失敗/.test(s.actual),
        non: /不符/.test(s.actual),
        text: [s.proc, s.expect, s.actual, s.ev].join(' '),
      };
    }
    const m = ROWS[s.row];
    if (!m) throw new Error(`${c.id}：驗收測試矩陣沒有情境列 ${s.row}`);
    USED[s.row] = (USED[s.row] || 0) + 1;
    const st = rowStatus(m.result);
    return {
      no,
      row: s.row,
      uc: m.uc,
      proc: s.proc,
      input: s.input,
      expect: m.expect,
      actual: ACTUAL[s.row] || (st === '通過' ? '符合預期' : m.result),
      ev: m.cover,
      status: st,
      fail: /失敗/.test(m.result),
      non: /不符/.test(m.result),
      text: [m.scenario, m.expect, m.cover, m.result].join(' '),
    };
  });
}
const verdict = (steps) =>
  steps.some((s) => s.fail) ? '失敗' : steps.some((s) => s.non) ? '不符合規格' : '成功';
const box = (r) =>
  ['成功', '失敗', '不符合規格'].map((k) => `${k === r ? '■' : '□'} ${k}`).join('　');
const ids = (text, re) =>
  [...new Set(text.match(re) || [])].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

// 先算出全部測試個案之步驟與結果（模組總覽、缺陷對應亦使用）
const CASES = [];
for (const m of MODULES) {
  m.done = m.cases.map((c) => {
    const steps = caseSteps(c);
    const text = [c.desc, ...steps.map((s) => s.text)].join(' ');
    const done = {
      ...c,
      module: m,
      steps,
      result: verdict(steps),
      rows: steps.filter((s) => s.row).map((s) => s.row),
      defs: ids(text, /DEF-\d\d/g),
      qs: ids(text, /Q-\d\d/g),
      brs: ids(text, /BR-\d\d/g),
    };
    CASES.push(done);
    return done;
  });
}
const missing = Object.keys(ROWS).filter((r) => !USED[r]);
const dup = Object.keys(USED).filter((r) => USED[r] > 1);
if (Object.keys(ROWS).length !== 90 || missing.length || dup.length) {
  throw new Error(
    `驗收矩陣情境列對應錯誤：共 ${Object.keys(ROWS).length} 列；未對應 ${missing.join('、')}；重複 ${dup.join('、')}`,
  );
}

function moduleForm(d, m) {
  const rows = [
    [H('測試系統名稱', 5), C('中央補習班內部管理系統', 19)],
    [H('測試功能編號', 5), C(m.code, 7), H('測試功能名稱', 5), C(m.name, 7)],
    [H('對應功能需求', 5), C(m.fr, 7), H('對應使用案例', 5), C(m.uc, 7)],
    [H('測試目標', 5), C(m.goal, 19)],
    [H('測試方式', 5), C(m.method, 19)],
    [H('測試個案編號', 5), H('測試個案名稱', 7), H('驗收矩陣情境列', 7), H('測試結果', 5)],
    ...m.done.map((c) => [
      C(c.id, 5, 'center'),
      C(c.name, 7),
      C(c.rows.join('、') || '—（矩陣以外之驗證項目）', 7),
      C(c.result === '成功' ? '成功' : `**${c.result}**`, 5, 'center'),
    ]),
  ];
  d.form(rows, { fontSize: 19, together: true });
}
const figKey = (s) => s.replace(/[^A-Za-z0-9]/g, '_');
function caseForm(d, c) {
  const rows = [
    [H('測試個案編號', 4), C(c.id, 6), H('測試個案名稱', 4), C(c.name, 10)],
    [H('對應功能需求', 4), C(c.fr, 6), H('對應使用案例', 4), C(c.uc, 10)],
    [H('測試個案說明', 4), C(c.desc, 20)],
    [H('前置條件', 4), C(c.pre, 20)],
    [H('步驟', 3), H('測試程序', 6), H('輸入資料', 4), H('預期結果', 6), H('實際結果', 5)],
    ...c.steps.map((s) => [
      C(s.row ? [s.no, `（${s.row}）`] : s.no, 3, 'center'),
      C(s.proc, 6),
      C(s.input, 4),
      C(s.expect, 6),
      C(s.actual, 5),
    ]),
  ];
  if (c.figs && c.figs.length) {
    rows.push([H('測試畫面', 24)]);
    c.figs.forEach((f, i) =>
      rows.push([
        {
          span: 24,
          img: {
            id: `fig_${figKey(c.id)}_${i + 1}`,
            caption: f.caption,
            file: f.file,
            o: {
              dir: { manual: path.join(SHOT, 'manual'), tc: path.join(SHOT, 'tc') }[f.dir] || SHOT,
              maxWcm: 13.5,
              maxHcm: 8.4,
            },
          },
        },
      ]),
    );
  }
  const bad = c.steps.filter((s) => s.fail || s.non);
  rows.push([
    H('測試結果', 4),
    C(
      [
        box(c.result),
        ...(bad.length
          ? bad.map((s) => `步驟 ${s.no}${s.row ? `（${s.row}）` : ''}：${s.actual}`)
          : ['所有步驟之實際結果皆符合預期。']),
      ],
      20,
    ),
  ]);
  rows.push([
    H('測試證據', 4),
    C(
      c.steps.map((s) => `步驟 ${s.no}：${s.ev}`),
      20,
    ),
  ]);
  rows.push([
    H('需求追溯', 4),
    C(
      [
        `功能需求：${c.fr}；使用案例：${c.uc}`,
        ...(c.brs.length ? [`業務規則：${c.brs.join('、')}`] : []),
        `驗收矩陣情境列：${c.rows.join('、') || '—（矩陣以外之驗證項目）'}`,
        ...(c.defs.length ? [`缺陷：${c.defs.join('、')}`] : []),
        ...(c.qs.length ? [`測試觀察：${c.qs.join('、')}`] : []),
      ],
      20,
    ),
  ]);
  d.form(rows, { fontSize: 18, together: true });
}

// ── 整合測試個案（IT-SW） ──
const ITSW = [
  {
    id: 'IT-SW-01',
    name: '開單、收款、排課與點名',
    lane: '泳道 1',
    uc: 'UC-01 開立繳費單 → UC-02 確認收款 → UC-03 新增課程 → UC-04 課程點名',
    goal: '驗證繳費單由開立、收款、排課到點名之完整資料流，已購、已消耗與剩餘時數及流水帳在每一步皆一致。',
    pre: '以測試輔助類別經由 API 建立本次專屬之分部、學生與老師（隨機後綴）。',
    steps: [
      [
        '為學生開立 2 堂之繳費單（UC-01），再為該生排課',
        '繳費單為未繳費，已購時數仍為 0（BR-05）；排課回 400（BR-06）',
      ],
      ['確認收款（UC-02）', '繳費單為已繳費；已購 2 × 1.5＝3 小時，流水帳＋3'],
      [
        '排兩堂 90 分鐘之課程，再排第三堂（UC-03）',
        '前兩堂成功；第三堂回 400「額度不足」（BR-06）',
      ],
      ['第一堂點名 1.5 小時（UC-04）', '已消耗 1.5、剩餘 1.5 小時；流水帳與學生剩餘時數皆為 1.5'],
      ['第二堂點名 2 小時（超過課程時長）', '回 400，流水帳不變（BR-07）'],
    ],
    ev: ['`SwimlaneFlowIT.Flow1_UC01_02_03_04_bill_payment_scheduling_attendance_consumes_hours`'],
  },
  {
    id: 'IT-SW-02',
    name: '分部繳費通知與家長通知',
    lane: '泳道 2',
    uc: 'UC-16 通知分部繳費 → UC-17 查看分部繳費通知 → UC-15 通知家長',
    goal: '驗證總部通知分部後分部才能通知家長（BR-08），以及通知流程不寄送郵件。',
    pre: '本次專屬之分部、分部學生與 4 堂之繳費單；只有 BILL:READ、BILL:UPDATE、STUDENT:READ 權限之分部帳號（隨機密碼）。',
    steps: [
      ['總部尚未通知分部時，分部對該繳費單通知家長', '回 400「尚未通知分部」（BR-08）'],
      ['分部帳號投遞「通知分部」', '回 403（只有總部可以投遞）'],
      ['總部通知分部（UC-16）', '回 200；繳費單標記已通知分部，並寫入一筆分部通知'],
      ['分部開啟通知收件匣（UC-17）', '收件匣包含該繳費單'],
      ['分部取得家長訊息並通知家長（UC-15）', '取得訊息內容；繳費單標記已通知家長'],
      ['比較流程前後本機郵件伺服器之郵件數', '沒有新郵件（家長訊息由分部複製後自行傳送）'],
    ],
    actual: { 5: '符合預期（使用全新資料庫由 Liquibase 建立之家長訊息範本，DEF-02 已修正）' },
    ev: [
      '`SwimlaneFlowIT.Flow2_UC16_17_15_headquarters_notifies_branch_then_branch_notifies_parent`',
      '郵件只送到本機郵件伺服器：`SwimlaneFlowIT.Flow2b_UC06_password_reset_mail_is_delivered_to_mailpit_only`',
    ],
  },
  {
    id: 'IT-SW-03',
    name: '學年轉換',
    lane: '泳道 3',
    uc: 'UC-05 學年轉換',
    goal: '驗證學年轉換使學生升一級、每年度只成功一次，且僅限總部（BR-09）。',
    pre: '每個測試前清除本年度之學年轉換紀錄，結束後還原轉換時間設定；測試環境停用學年轉換排程，排程以直接呼叫排程方法驗證。',
    steps: [
      ['總部手動執行學年轉換（UC-05）', '回 200；學生升至下一年級，寫入手動執行（MANUAL）之紀錄'],
      ['同一年度再執行一次', '回 400「本年度已執行過」，學生不再升級'],
      ['分部帳號查看轉換儀表板或執行轉換', '皆回 403，沒有轉換紀錄'],
      ['兩個執行緒同時觸發手動轉換', '只成功 1 次，學生只升一級'],
      [
        '轉換時間設為已過之時間，呼叫排程方法兩次；再手動執行',
        '排程只執行一次（AUTOMATIC 紀錄）；手動執行回 400',
      ],
      ['轉換時間設為未到之時間，呼叫排程方法', '不執行，學生年級不變'],
    ],
    actual: { 4: '符合預期（落敗之請求可能回 500 而非「本年度已執行過」，見 Q-06）' },
    ev: [
      '`SemesterTransferIT`：`Flow3_UC05_manual_transfer_promotes_student_and_second_run_is_rejected`、`BR09_branch_account_cannot_view_dashboard_or_trigger`、`T12_two_concurrent_manual_triggers_succeed_only_once`、`T13_scheduler_runs_when_configured_time_has_passed_and_only_once_per_year`、`T13_scheduler_does_nothing_before_configured_time`',
    ],
  },
];
function itForm(d, t) {
  const rows = [
    [H('測試編號', 4), C(t.id, 6), H('測試名稱', 4), C(t.name, 10)],
    [H('泳道流程', 4), C(t.lane, 6), H('串接使用案例', 4), C(t.uc, 10)],
    [H('測試目標', 4), C(t.goal, 20)],
    [H('前置條件', 4), C(t.pre, 20)],
    [H('步驟', 2), H('測試步驟', 8), H('預期結果', 8), H('實際結果', 6)],
    ...t.steps.map(([s, e], i) => [
      C(String(i + 1), 2, 'center'),
      C(s, 8),
      C(e, 8),
      C((t.actual || {})[i + 1] || '符合預期', 6),
    ]),
    [H('測試證據', 4), C(t.ev, 20)],
    [
      H('操作影片', 4),
      C(
        SEG.filter((s) => SEG_OF[t.id].includes(s.seg)).map(
          (s) =>
            `分段 ${s.seg} ${s.title}（${s.role.replace(/（.*?）/g, '')}，${s.sec} 秒，第 2.3 節）`,
        ),
        20,
      ),
    ],
    [H('測試結果', 4), C(box('成功'), 20)],
  ];
  d.form(rows, { fontSize: 18, together: true });
}

// ── 第 2 章流程操作展示（補充結果 2026-12-09 任務 B）：同一位學生由階段 0 走到階段 5，19 段 ──
// 階段欄於 Markdown 只寫在每個階段之第一列，其餘列沿用上一列
function fillDown(body, col = 0) {
  let last = '';
  return body.map((r) => {
    const x = [...r];
    if (x[col]) last = x[col];
    else x[col] = last;
    return x;
  });
}
const SEG = fillDown(mdTable(SUP, '### 分段表').body).map((r) => {
  const file = unlink(r[4]);
  const name = /IT-SW-[^\s（]+\.webm/.exec(file)[0];
  return {
    stage: r[0],
    seg: r[1],
    role: r[2],
    uc: r[3],
    file,
    name,
    title: name.replace(/^IT-SW-\d-\d-/, '').replace(/\.webm$/, ''),
    sec: r[5],
    result: r[6],
  };
});
if (SEG.length !== 19 || SEG.some((s) => s.result !== '通過'))
  throw new Error('補充結果之分段表不是 19 段皆通過');
// 自動化整合測試 IT-SW-01～03 對應之錄影分段
const SEG_OF = {
  'IT-SW-01': ['2-1', '2-2', '3-1', '3-2', '3-3', '3-4'],
  'IT-SW-02': ['4-2', '4-3'],
  'IT-SW-03': ['5-1', '5-2', '5-3'],
};

// ── 第 3 章兩個端對端情境（補充結果 2026-12-09 任務 C）──
// 腳本說明：「- **背景**：…」為一項；其下之「  - …」「  1. …」併入該項
function supNotes(heading) {
  const sec = section(SUP, heading);
  const i = sec.findIndex((l) => l.startsWith('**腳本說明**'));
  const j = sec.findIndex((l) => l.startsWith('**步驟表**'));
  const out = [];
  for (const l of sec.slice(i + 1, j)) {
    const top = /^- (.*)$/.exec(l);
    const num = /^\s+(\d+)\. (.*)$/.exec(l);
    const sub = /^\s+- (.*)$/.exec(l);
    if (top) out.push(clean(top[1]));
    else if (num && out.length) out[out.length - 1] += `（${num[1]}）${clean(num[2])}`;
    else if (sub && out.length)
      out[out.length - 1] +=
        (/[：:]$/.test(out[out.length - 1]) ? '' : '；') + clean(sub[1]).replace(/[。；]$/, '');
  }
  return out;
}
// 角色切換清單：標題下第一個非空行；情境二另有「角色之間的等待關係」條列
function supRoles(heading) {
  const sec = section(SUP, heading);
  const i = sec.findIndex((l) => l.startsWith('**角色切換清單**'));
  const line = sec.slice(i + 1).find((l) => l.trim());
  const waits = sec
    .slice(i + 1)
    .filter((l) => /^- /.test(l))
    .map((l) => clean(l.slice(2)));
  return { line: clean(line), waits };
}
const SCEN = [
  {
    key: 's1',
    heading: '### 情境一',
    title: '情境一：系統後台流程（單一角色：總部管理者）',
    flow: 'F01_e2e_s1_flow.png',
    maxHcm: 18,
  },
  {
    key: 's2',
    heading: '### 情境二',
    title: '情境二：完整系統交互（多角色：總部、分部 A、分部 B）',
    flow: 'F02_e2e_s2_flow.png',
    maxHcm: 20,
  },
].map((s) => {
  const t = mdTable(SUP, s.heading);
  return { ...s, steps: fillDown(t.body), notes: supNotes(s.heading), roles: supRoles(s.heading) };
});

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

// ── 混合負載各級並行之分析（數字取自測試結果彙整.md T-17 之三個表格與瓶頸分析） ──
const VU_NOTE = {
  10: 'p95 114.2 ms，錯誤率 0%，**符合 NFR-01**。請求沒有排隊，四個端點之 p95 皆在 135 ms 以下，其中繳費單列表（130 ms）最高，因為它每次都讀出全部繳費單（DEF-09）。主機 CPU 峰值約 26%，資源充足。',
  25: 'p95 135.5 ms，**符合 NFR-01**。RPS 23.69 與並行數成正比（每位使用者約每秒完成 1 個動作），表示系統完全跟得上負載；各端點之 p95 在 155 ms 以下。',
  50: 'p95 209.8 ms，**符合 NFR-01**。RPS 46.54 仍與並行數成正比；繳費單列表之 p95 增加為 254 ms，其餘端點在 110 ms 以下。主機 CPU 峰值約 66%，PostgreSQL 約使用 1.7 核。',
  100: 'p95 959.5 ms（3 次 912.8～965.0 ms），**符合 NFR-01，但餘裕很小**。RPS 73.52 已低於並行數（沒有排隊時應接近 100），四個端點之 p95 同時上升至 800～1,141 ms，表示請求開始排隊；主機 CPU 峰值 97%，已接近飽和。',
  200: 'p95 2,894.8 ms，**不符合 NFR-01**；3 次都差不到 150 ms 即達 3 秒之停止條件，p99 已達 3,491 ms。RPS 78.18 與 100 並行相近，吞吐量已達上限，增加之並行數只延長排隊時間；主機 CPU 為 99～100%。',
  400: 'p95 6,469.4 ms，超過 3 秒，**為效能不合格點**。錯誤率仍為 0%，吞吐量維持約 76 RPS；延遲約為 200 並行之 2.2 倍，與並行數大致成正比，屬於排隊延遲而非錯誤。',
  1000: "p50 11.9 秒、p95 17.0 秒、p99 18.1 秒（3 次中最大之 p99 為 18.9 秒），皆低於 k6 之 60 秒逾時，**沒有任何逾時或錯誤**，3 次皆完整執行 3 分鐘。依 Little's law，吞吐量封頂約 75 RPS、每位使用者每輪思考 1 秒時，平均回應時間約為 1,000 ÷ 74.75 − 1 ≈ 12.4 秒，與實測之 p50 相符。換言之，1,000 位使用者同時操作時，系統不會崩潰或回應錯誤，但每個操作需等待 12～17 秒，已無法正常使用。1,000 並行以上之結果見第 4.3.12 節。",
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
  'DEF-04': '`GlobalExceptionHandler` 處理缺少與型別錯誤之查詢參數，回應 400 與「缺少必要參數」或「參數格式錯誤」',
  'DEF-05': '`JwtUtils.createToken` 為每個 Token 加上唯一識別（jti）',
  'DEF-06': '學生查詢將姓名、年級與學校條件送至後端查詢，不再只過濾目前頁面',
  'DEF-07': '學校、科目、年級與分部表單頁之標題改為「主檔維護」',
  'DEF-08': '`UserService` 新增與修改使用者時立即寫入資料庫，帳號重複時回應「使用者建立失敗：資料完整性衝突。」',
  'DEF-10': '統計 API 新增待點名課程數與過期未繳繳費單數，分部首頁改以其顯示',
};
const DEF_SOURCE = {
  'DEF-04': '—（API 參數驗證測試，第 1.2 節）',
  'DEF-09': '—（壓力測試，第 4 章）',
};

module.exports = function () {
  const meta = base('F', '專案測試報告', 'Project Test Report');
  meta.logo = path.join(REPO, 'src/assets/images/central-academy-logo.png');
  meta.rocDate = '中華民國 115 年 12 月 9 日';
  const d = new Doc(meta);

  // ───────────────────────── 第 1 章 單元測試計畫 ─────────────────────────
  d.h1('單元測試計畫');
  d.p(
    '本文件為「中央補習班內部管理系統」之專案測試報告，依 E 測試計畫（以下簡稱 E 文件）第 1.3 節之測試方法，記錄單元（含回歸測試與持續整合）、整合（含復原與安全測試）、端對端與壓力測試之測試個案及結果，並於第 5 章總結整體之執行結果、缺陷與測試觀察。測試期間為 2026 年 12 月 2 日至 12 月 9 日，在本機測試環境與測試容器中執行，未連線任何遠端主機或正式資料（環境見第 5.1 節）。',
  );
  d.p(
    `本文件之數字皆取自實際執行之輸出，原始輸出、截圖與完整之測試結果彙整存放於 \`docs/quality/test-results/\`，文中之 \`raw/\`、\`screenshots/\` 皆為該資料夾下之子資料夾；${VIDEO_URL ? `錄影檔存放於雲端資料夾 {{url:${VIDEO_URL}}}，文中之 \`videos/\` 即該雲端資料夾，其子資料夾與檔名皆與文中相同` : '錄影檔存放於同一資料夾下之 `videos/`'}。文中使用之編號如下：`,
  );
  d.bullets([
    '**TC_m.0、TC_m.0-n**：第 m 個功能模組之測試，以及該模組之第 n 個測試個案（第 1.1 節）。',
    '**驗收矩陣情境列**（如 6-1）：由 B 文件 UC-06 之主要、替代與例外流程導出之第 1 個情境，共 18 個使用案例、90 列。',
    '**T-00～T-24**：《AI 測試執行任務書》之任務編號，用於標示自動化測試之來源，例如 T-01 為後端單元測試、T-04 為前端元件測試、T-10～T-14 為整合測試。',
    '**S1-01～S2-18**：端對端情境之步驟（第 3 章）；**E2E-01～E2E-10**：端對端測試旅程（第 3.3 節）；**IT-SW-01～IT-SW-03**：泳道流程整合測試（第 2 章）；**M-01～M-19**：畫面操作測試個案（由腳本操作瀏覽器並截圖）。',
    '**DEF-01～DEF-10**：缺陷（第 5.2 節）；**Q-01～Q-30**：測試觀察（第 5.3 節）；**BR-01～BR-16**：業務規則（第 1.2.3 節）。',
  ]);

  d.h2('單元測試');
  d.p(
    '本節依功能模組進行功能測試：每個模組一份測試功能表單（TC_m.0），列出測試目標、測試方式與測試個案；每個測試個案一份表單（TC_m.0-n），記錄前置條件、測試步驟、預期與實際結果、測試畫面及測試證據。程式層級之自動化單元測試（白箱測試、決策表、property-based testing、覆蓋率與 mutation testing）見第 1.2 節。',
  );
  d.p(
    `測試個案之步驟對應驗收測試矩陣之情境列，預期結果依 B 文件之使用案例與業務規則訂定。驗收測試矩陣之 90 個情境列皆對應至一個測試步驟，其中 72 列有自動化測試涵蓋，18 列只以畫面操作測試個案執行；另有 ${CASES.reduce((a, c) => a + c.steps.filter((s) => !s.row).length, 0)} 個步驟為矩陣以外之驗證項目（頁面存取控管、共用之 API 權限檢查、背景排程與畫面標題）。各模組之測試結果如{{ref:tcmods}}，各使用案例之情境結果如{{ref:accuc}}。`,
  );
  d.table(
    'tcmods',
    '各功能模組之測試個案與結果',
    [
      { h: '測試功能編號', w: 1.6 },
      { h: '測試功能名稱', w: 2.4 },
      { h: '對應功能需求', w: 2 },
      { h: '對應使用案例', w: 2.6 },
      { h: '測試個案', w: 1.2 },
      { h: '矩陣情境列', w: 1.3 },
      { h: '測試個案結果', w: 2.2 },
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
      return [
        m.code,
        m.name,
        m.fr,
        m.uc,
        String(m.done.length),
        String(m.done.reduce((a, c) => a + c.rows.length, 0)),
        res,
      ];
    }).concat([
      [
        '合計',
        '',
        '',
        '',
        String(CASES.length),
        String(CASES.reduce((a, c) => a + c.rows.length, 0)),
        [
          ['成功', '成功'],
          ['失敗', '失敗'],
          ['不符合規格', '不符合規格'],
        ]
          .map(([k, r]) => `${k} ${CASES.filter((c) => c.result === r).length}`)
          .join('、'),
      ],
    ]),
    { fontSize: 18 },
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
  d.p(
    '90 個情境列全部通過。測試時發現之缺陷 DEF-01～DEF-08、DEF-10 與測試觀察 Q-15、Q-19 已修正，其回歸測試通過，因此以修正後之結果判定（第 5.2 節）。測試個案之結果判定：任一步驟失敗即為「失敗」；沒有失敗但有不符合規格之步驟為「不符合規格」；其餘為「成功」。',
  );
  d.p(
    '「不符合規格」表示功能本身可以運作，但結果與 B 文件之規格不同，屬於測試發現之問題，而不是測試程式出錯。',
  );
  d.p(
    '測試個案之測試畫面來自兩次畫面操作測試，皆由 Playwright 腳本自動操作瀏覽器並截圖，不是由人員手動操作：',
  );
  d.bullets([
    '**2026-12-06 畫面操作測試個案**（M-01～M-19、M-16b，共 20 個）：帳號為測試專用之總部與分部帳號，截圖中之測試密碼已遮蔽。M-05、M-11、M-14、M-15、M-19 驗證後端規則，以 API 送出並記錄 HTTP 回應（`raw/manual-cases.json`），沒有結果畫面。第一次執行時有 7 個個案因腳本在訊息出現前即判定或選擇器錯誤而誤判，修正腳本後重新執行，產品程式沒有任何修改。',
    '**2026-12-08 測試個案結果畫面**：以 `e2e/specs/tc-screenshots.e2e.ts` 拍攝 21 個測試個案之結果畫面（22 個測試、32 張截圖，存於 `screenshots/tc/`）；腳本在截圖前確認結果已出現，且畫面沒有「載入中」。',
    '**圖上之標示**：結果畫面上方之深色字幕為腳本加上之說明（測試個案編號與此圖要看之結果），不是系統畫面；右下角紅色之「Invalid PrimeUI License」為系統本身之畫面（元件庫授權未設定，見 Q-22）。',
    '**TC_6.0-1 之到期統計**：系統沒有修改繳費期限之功能，為讓「即將到期」「已到期」有數字，腳本在本機測試資料庫以 SQL 把 2 張測試繳費單之期限分別改為 2 天後與 1 天前。',
  ]);

  for (const m of MODULES) {
    d.h3(`${m.code} ${m.name}`);
    moduleForm(d, m);
    for (const c of m.done) {
      d.h4(`${c.id} ${c.name}`);
      caseForm(d, c);
    }
  }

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
        '登入失敗 5 次後鎖定 15 分鐘，鎖定期間密碼正確亦拒絕；密碼以 BCrypt 儲存，舊明碼於登入成功時升級為雜湊',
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
    '**BR-04**（續讀 × 已購 > 0 × 剩餘 > 0 × 剩餘 ≤ 25%，2⁴＝16 列）如{{ref:br04}}。可建立之 12 列加上矛盾之 4 列（R04、R06、R12、R14）共 16 列＝2⁴，另加 25% 與 25.01% 兩個邊界；在真實資料庫上執行（`BillRulesIT`，第 2.5 節）。',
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
    '前端另有陳述式覆蓋 29.82%（2,054／6,887）、函式覆蓋 22.51%（353／1,568）。V8 只統計測試有載入之檔案，因此分母會隨新增之測試檔變多，前後兩次之百分比不能直接比較。',
  );
  d.p(
    '單元與整合測試之行覆蓋都低於 20% 之模組為 Report、FrontendRouteAccess、TutorDuty、Template、TuitionFee、TutorCurriculum、Curriculum 與 Teacher（各模組數字見 `raw/jacoco-modules.csv`）。完全沒有被任何測試執行到之類別（排除 DTO、Mapper 與純資料實體）集中在收據與學費單匯出、退費及學費單價組合，這些功能不在業務規則內，建議先補規格再補測試。',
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

  d.h3('測試執行結果');
  d.p(
    '自動化單元測試在測試前後之執行數如{{ref:unitrun}}：後端由 80 個增加為 591 個，前端由 44 個增加為 99 個，皆通過，沒有略過；缺陷 DEF-01、DEF-04、DEF-06、DEF-07、DEF-10 之重現測試於修正後啟用並通過（第 1.2.5 節）。最終執行紀錄見 `raw/backend-test-2026-12-09-fix.txt` 與 `raw/frontend-unit-2026-12-09-fix.txt`。',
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
    '回歸測試之原則為「每個缺陷先寫重現測試再修正」：(1) 依規則寫出預期值，確認測試在目前之程式上失敗；(2) 以 `@Disabled("DEF-xx …")`（前端 `it.skip`、`test.skip`）標記並登錄於缺陷彙整（第 5.2 節）；(3) 修正程式時移除標記，測試通過後即成為永久之回歸測試。本次 10 個缺陷都依此留下重現測試；其中 DEF-01、DEF-03、DEF-05、DEF-07 已修正，其重現測試已移除標記並通過，成為回歸測試。',
  );
  d.p(
    "確認重現測試會失敗之方式：後端不修改檔案，以 JUnit 參數 `-Djunit.jupiter.conditions.deactivate='org.junit.*DisabledCondition'` 暫時讓 `@Disabled` 失效後執行；前端暫時把 `it.skip` 改為 `it` 執行後還原。目前之回歸測試如{{ref:regress}}。",
  );
  const regress = mdTable(RES, '### T-22 回歸測試原則');
  regress.body = regress.body.map((r) =>
    r[0] === '本次 DEF-01～09' ? ['本次 DEF-01～DEF-10', r[1], r[2]] : r,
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
    '本專案不採逐層由上而下或由下而上之整合，而採持續整合：每次推送都執行全部單元與整合測試。整合測試以 B 文件之補習班營運主流程泳道活動圖（{{ref:swimlane}}）為主軸，把跨使用案例之資料流串成三條流程，每條流程從 API 進入，經過商業邏輯，寫入真實之 PostgreSQL 與 Redis，最後同時檢查 API 回應與資料庫狀態，對應如{{ref:swim}}。',
  );
  d.p(
    '本章之前半為三條泳道流程之整合測試個案（第 2.2 節），以及依泳道圖之全部活動、由總部與分部各自操作之流程操作錄影（第 2.3 節），呈現各單元整合後之完整操作；後半以腳本模擬多位人員同時使用系統（第 2.4 節），再說明自動化整合測試之細節（第 2.5 節）、復原測試（第 2.6 節）與安全測試（第 2.7 節）。',
  );
  d.fig('swimlane', '補習班營運主流程泳道活動圖（取自 B 文件）', 'B04_swimlane_business_flow.png', {
    maxHcm: 19,
  });
  d.table(
    'swim',
    '泳道流程與整合測試之對應',
    [
      { h: '泳道流程', w: 2 },
      { h: '串接之使用案例', w: 3 },
      { h: '驗證重點', w: 4.6 },
      { h: '測試編號', w: 1.6 },
    ],
    [
      [
        '泳道 1：開單到點名',
        'UC-01 → UC-02 → UC-03 → UC-04',
        '開單後已購時數不變；收款後增加；排課受可排時數限制；點名後已消耗與剩餘時數同步',
        'IT-SW-01',
      ],
      [
        '泳道 2：繳費通知',
        'UC-16 → UC-17 → UC-15',
        '總部通知分部後分部收件匣出現通知，分部才能通知家長；流程不寄送郵件',
        'IT-SW-02',
      ],
      [
        '泳道 3：學年轉換',
        'UC-05',
        '學生升一級；同年度再執行被拒；分部不能執行；排程同年度只執行一次',
        'IT-SW-03',
      ],
    ],
  );

  d.h2('整合測試');
  d.p(
    '各泳道流程之整合測試個案如下。核心使用案例 UC-01～UC-05 之主要情境以 Given-When-Then 註解寫在對應之測試方法中。',
  );
  for (const t of ITSW) {
    d.h3(`${t.id} ${t.name}`);
    itForm(d, t);
  }

  d.h2('流程操作展示');
  d.p(
    '為呈現整合後之系統實際運作情形，另依{{ref:swimlane}}之全部活動，以瀏覽器操作錄影展示一位學生從系統設定到學年轉換之完整流程。2026-12-09 於本機測試環境，以 Playwright 腳本 `e2e/specs/it-swimlane-full.e2e.ts` 操作畫面：同一位學生由階段 0 走到階段 5，分為 19 段，每段為一個測試、各錄一支影片，**19 段皆通過**（共 7.8 分鐘）。各段如{{ref:demoseg}}，泳道圖之 18 個人工活動與 2 個系統排程皆有對應之影片（{{ref:demcover}}）。',
  );
  d.bullets([
    '**角色**：總部之操作使用測試專用之總部帳號 e2e-hq；分部 A 行政人員之操作使用 0-2 由總部在畫面上建立之帳號（角色為「分部行政人員」）。每一段只開啟該角色之瀏覽器工作階段（browser context），片頭都從登入畫面登入，腳本並確認密碼欄為遮蔽輸入。',
    '**系統排程**：4-1 自動開立續費繳費單（FR-7.3）與 5-1 學年轉換自動執行（FR-7.4）皆由後端排程實際執行，影片以每 10～15 秒重新整理畫面觀察結果。正式設定之自動開單為每天 22:00，本次以後端啟動參數改為每分鐘執行；學年轉換之執行時間由總部在 5-1 之畫面設為約 1～2 分鐘後。',
    '**前置作業（不在影片中）**：前端沒有角色管理頁面，「分部行政人員」角色（分部之業務權限，加上學校、科目、年級與老師之新增與修改）以 API 建立；4-1 開始前以 API 把主檔參數 AUTO_ADD_BILL 改為啟用；資料庫還原後、後端啟動前，把學年轉換時間預設為 12 月 31 日 23:59，避免排程在學生建立前就執行轉換。其餘操作皆在畫面上完成，API 與資料庫只用來驗證。',
    '**錄影設定**：chromium，畫面 1440×900，每個動作放慢 400 毫秒；畫面上方之深色字幕為腳本加上之分段編號、角色、使用案例與結果說明，不是系統畫面。每段結尾停在結果畫面至少 2 秒；除 5-1 需等待排程（96.8 秒）外，每段約 16～27 秒。',
    '**密碼遮蔽**：0-2 之助理表單密碼欄為明文輸入框（Q-20），錄影時於表單開啟期間在密碼欄蓋上「密碼已遮蔽」之遮罩；錄完後每 0.1 秒逐格檢查表單開啟之 38 個畫格，皆有遮罩、沒有露出密碼。',
    `**影片位置**：${videoAt('ch2-swimlane')}（webm 格式）。第 2.3.1～2.3.6 節之各圖為各段影片結尾之結果畫面。`,
  ]);
  d.table(
    'demoseg',
    '流程操作展示之分段影片（2026-12-09）',
    [
      { h: '階段', w: 1.7 },
      { h: '分段', w: 0.8 },
      { h: '角色', w: 2 },
      { h: '使用案例', w: 1.9 },
      { h: '影片檔', w: 3.8 },
      { h: '長度（秒）', w: 1.1 },
      { h: '結果', w: 0.9 },
    ],
    SEG.map((x) => [x.stage, x.seg, x.role, x.uc, x.file, x.sec, x.result]),
    { fontSize: 15 },
  );
  d.p(
    '同一位學生之可排時數依{{ref:demoquota}}安排，使 3-1 之第二堂課因額度不足被拒，並使 3-4 點名後之剩餘時數恰為已購時數之 25%，讓 4-1 之自動續費單排程選中這位學生。學生之年級為國一，5-2 可看到升為國二。',
  );
  addMd(d, 'demoquota', '流程操作展示之時數安排（1 堂＝1.5 小時）', mdTable(SUP, '### 額度安排'), {
    fontSize: 16,
    cols: [
      { h: '分段', w: 0.9 },
      { h: '動作', w: 7.6 },
      { h: '已購', w: 0.9 },
      { h: '已排', w: 0.9 },
      { h: '剩餘時數', w: 2.4 },
    ],
  });
  d.p(
    '每一段除了畫面之結果，另以 API 回應、資料庫查詢或後端日誌確認資料確實寫入，如{{ref:demoverify}}。角色之順序為：總部（0-1～0-3）→ 分部 A（0-4～3-4）→ 系統排程（4-1，以分部 A 之畫面觀察）→ 總部（4-2）→ 分部 A（4-3）→ 總部與系統排程（5-1）→ 分部 A（5-2）→ 總部（5-3）。',
  );
  d.landscape();
  addMd(d, 'demoverify', '各分段之畫面與後端驗證', mdTable(SUP, '### 每段的畫面與後端驗證'), {
    fontSize: 15,
    head: ['分段', '畫面上之操作與結果', '後端驗證'],
    cols: [
      { h: '分段', w: 0.9 },
      { h: '畫面上之操作與結果', w: 10.6 },
      { h: '後端驗證', w: 9.2 },
    ],
  });
  d.portrait();
  addMd(d, 'demcover', '泳道圖之活動與影片之對應', mdTable(SUP, '### 泳道活動涵蓋表'), {
    fontSize: 16,
    head: ['#', '泳道', '活動', 'UC／FR', '影片分段'],
    cols: [
      { h: '#', w: 0.7 },
      { h: '泳道', w: 1.5 },
      { h: '活動', w: 5.4 },
      { h: 'UC／FR', w: 1.9 },
      { h: '影片分段', w: 3.6 },
    ],
  });
  d.p('系統泳道之其他活動，由上述影片之後端驗證涵蓋：');
  d.bullets(mdList(SUP, '### 泳道活動涵蓋表'));
  let frN = 0;
  for (const stage of [...new Set(SEG.map((x) => x.stage))]) {
    d.h3(`階段 ${stage.replace(/^(\d) /, '$1：')}`);
    for (const x of SEG.filter((y) => y.stage === stage)) {
      frN++;
      d.fig(
        `fr2_${frN}`,
        `分段 ${x.seg} ${x.title}（${x.role.replace(/（.*?）/g, '')}，${x.uc}；影片結尾畫面）`,
        x.name.replace(/\.webm$/, '.png'),
        { dir: FRAMES2, maxHcm: 8.2 },
      );
    }
  }

  d.h2('多使用者同時操作測試');
  d.p(
    '本系統之使用者為補習班總部與各分部之行政人員，尖峰時段會有數位人員同時操作同一批學生與繳費單。本節以腳本模擬多位人員同時使用系統，驗證同時操作時業務規則與資料仍然正確；大量並行時之效能另見第 4 章。',
  );
  d.h3('腳本背景與設定');
  d.bullets([
    '**腳本**：`e2e/specs/multi-user.e2e.ts`，以 Playwright（TypeScript）撰寫，與第 3 章之端對端測試使用同一套工具。做法與以 Python 撰寫之多使用者腳本相同：建立多個彼此獨立之瀏覽器工作階段（browser context），各自登入後同時送出操作。',
    '**使用者**：預設 5 位（環境變數 `USERS` 可調整），各以一個本次建立之總部測試帳號（e2e-mu1～e2e-mu5）登入，每位使用者各錄一支影片。',
    '**同時送出**：各使用者先把表單填好，再以 `Promise.all` 同時按下「儲存」；情境 1 之 5 個請求在 57 毫秒內先後送出，確實為同時操作。',
    '**紀錄**：每位使用者每一步之成功或失敗、HTTP 狀態、回應時間與訊息，寫入 `raw/multi-user-2026-12-08.json`。',
  ]);
  d.h3('測試流程');
  d.num([
    '**情境 1：同時排最後一段額度**。準備一位已繳 1 堂（可排 1.5 小時）之學生；5 位使用者各自開啟新增課程頁，為他填好 1.5 小時之課程（不同日期之同一時段，使唯一之限制為額度、而非時段衝突），再同時按「儲存」。預期恰好 1 筆成功，其餘 4 筆顯示額度不足（BR-06、NFR-05），與整合測試 `SchedulingConcurrencyIT` 之結論一致。',
    '**情境 2：同時查詢與開單**。5 位使用者同時查詢學生、各自為一位學生開立 4 堂之繳費單，再查看繳費儀表板。預期全部成功、畫面沒有錯誤訊息；之後以 API 確認每位學生恰好 1 張 4 堂之未繳費繳費單，且 5 張金額相同。',
  ]);
  d.h3('測試結果');
  addMd(d, 'mu', '多使用者同時操作之結果', mdTable(RERUN, '### B-2 多使用者同時操作'), {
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
    `錄影檔存於 ${videoAt('ch2')}：每位使用者一支（情境 1 為 multi-user-s1-u1～u5.webm，情境 2 為 multi-user-s2-u1～u5.webm），另有把 5 位使用者之畫面同時播放之格狀影片 multi-user-grid-s1.webm 與 multi-user-grid-s2.webm。`,
  );

  d.h2('自動化測試');
  d.h3('環境配置');
  d.p(
    '整合測試放在 `it` 套件，以 Testcontainers 啟動 PostgreSQL 16、Redis 7 與 Mailpit（本機假郵件伺服器）容器，再啟動整個 Spring Boot 應用程式，由 failsafe 外掛在 `mvnw verify` 執行。為確保不會誤連其他資料庫，`LiquibaseMigrationIT` 先確認實際連線為測試容器，且全部 changeSet 都在本次啟動時套用於空資料庫。測試環境停用兩個排程之 cron，排程以直接呼叫排程方法驗證。',
  );
  d.h3('測試範圍與場景分類');
  d.p('各整合測試類別之範圍如{{ref:it}}。');
  addMd(d, 'it', '整合測試類別與結果', mdTable(RES, '## 貳、整合測試'), {
    fontSize: 16,
    cols: [
      { h: '任務', w: 1.8 },
      { h: '測試類別', w: 2.8 },
      { h: '案例', w: 0.8 },
      { h: '結果', w: 1.6 },
      { h: '對應規則與內容', w: 6.4 },
    ],
  });
  d.h3('驗證邏輯與資料流');
  d.p(
    '整合測試同時檢查 API 回應與資料庫狀態，以「開立繳費單並確認收款」為例，驗證步驟如{{ref:itverify}}。',
  );
  d.table(
    'itverify',
    '整合測試之驗證步驟',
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
        '三者一致，且已購時數＝堂數 × 1.5',
      ],
    ],
  );
  d.h3('併發、交易、快取、排程與契約');
  d.bullets([
    '**併發排課（NFR-05）**：學生只剩 1 堂時，兩個執行緒同時排課，重複 5 次，每次都是 1 個成功、1 個失敗，預約數為 1，可排時數不為負。',
    '**交易回滾（NFR-04）**：收款時讓流水帳寫入在中途失敗，繳費單狀態、額度與流水帳全部回滾。',
    '**快取（NFR-03）**：第二次查詢命中 Redis；修改後快取清除並回傳新值。',
    '**排程**：直接呼叫自動開單與學年轉換之排程方法：自動開單啟用時只開一張、不重複，停用時不開單；學年轉換同年度只執行一次。',
    '**契約**：把 `/v3/api-docs` 存成快照，刪除、改名或改型別即失敗（以注入假欄位確認會失敗）；前端使用之 54 個以上網址都在契約中。',
    '**泳道 2 與郵件**：通知分部與通知家長之流程不寄送郵件（家長訊息由分部複製後自行傳送，B 文件 UC-15 步驟 6），因此驗證「流程前後沒有新郵件」，並另以忘記密碼流程驗證郵件只送到本機假郵件伺服器。',
  ]);
  d.h3('執行結果');
  d.p(
    '整合測試最終執行（2026-12-09）：**41 個案例、40 通過、0 失敗、1 略過**。略過之 1 個為未修正之缺陷 DEF-09（效能）之重現測試；DEF-02、DEF-03、DEF-05、DEF-08 之重現測試於修正後啟用並通過，DEF-10 新增 `StatisticIT` 驗證分部待辦統計；泳道流程 IT-SW-01～IT-SW-03 皆通過。JaCoCo 量測之整合測試行覆蓋為 44.9%（12/6，{{ref:cov}}；12/9 最終執行為 45.0%）。',
  );

  d.h2('復原測試');
  d.p(
    '復原測試驗證資料庫備份與還原、快取服務中斷及後端重新啟動後，系統是否能恢復。只操作本次建立之測試容器與本機後端（停止前先確認行程與連接埠為本次啟動者）；探測用帳號為測試專用、密碼隨機，測試結束後已刪除還原用之資料庫與容器內之備份檔。',
  );
  d.h3('備份與還原');
  d.p(
    '依 NFR-16 演練「備份、還原到另一個資料庫、讓後端實際連上」，結果如{{ref:restore}}。本次在本機測試資料庫演練，沒有使用 NFR-16 規劃之 NAS。',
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
  d.p(
    '本次 127 MB 之資料庫備份 1.2 秒、還原 2.8 秒，每日全量備份之成本很低。建議正式環境之演練亦還原到另一個資料庫並讓後端實際連上，而不只確認備份檔存在。',
  );
  d.h3('快取服務中斷');
  d.p('後端執行中停止 Redis，再重新啟動，觀察三種請求之行為，如{{ref:redis}}。');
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
  d.h3('後端重新啟動');
  d.p(
    '前端已登入時重新啟動後端，觀察前端之行為，如{{ref:restart}}。後端停止期間之畫面如{{ref:fig_down}}。',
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
  d.p(
    'C2 以「把過期之 Token 放回瀏覽器儲存區」模擬，因為測試時正常簽發之 Token 實際上不會過期（DEF-03，已修正）。',
  );
  d.fig('fig_down', '後端停止期間重新整理學生列表', 'T19-B-backend-down.png', {
    dir: SHOT,
    maxHcm: 9,
    note: '畫面同時顯示「Bad Gateway」與「目前尚無學生資料」，使用者會以為資料不見（測試觀察 Q-18）。',
  });

  d.h2('安全測試');
  d.p(
    '安全測試涵蓋存取控制（BR-12）、Token（BR-13）、紀錄遮蔽（BR-14）、套件弱點、網頁弱點與密鑰外洩。弱點掃描只對本機執行。結果如{{ref:sec}}。',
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
    'ZAP 之 9 個警告皆為 HTTP 回應標頭之設定（防點擊劫持、內容型別、內容安全政策等），前端之 Nginx 設定檔也沒有設定這些標頭，建議部署時於 Nginx 加上。後端套件弱點掃描（OWASP Dependency-Check）需要 NVD API key，本次未執行。',
  );

  // ───────────────────────── 第 3 章 End-to-End 測試計畫 ─────────────────────────
  d.h1('End-to-End 測試計畫');
  d.h2('測試目標與工具');
  d.p(
    '端對端測試模擬使用者在瀏覽器之操作，驗證前端畫面、後端 API 與資料庫之整合，以及總部與分部之跨角色流程。採用 Playwright（TypeScript），只連線本機前端（127.0.0.1:14200）與後端（127.0.0.1:18080），由腳本設定測試情境、自動操作瀏覽器並判定結果，執行時開啟錄影。',
  );
  d.p(
    '依業務流程設計兩個測試情境（第 3.2 節）：情境一為系統後台流程，由總部管理者一人完成上線前之設定，並確認登入之例外處理；情境二為完整系統交互，由總部、分部 A 與分部 B 三個角色交替操作同一位學生，驗證不同角色之間之交接是否正確。每個角色各使用一個瀏覽器工作階段（browser context），每一步都同時驗證畫面與後端（API 回應、資料庫查詢或後端日誌）。',
  );
  d.h2('測試情境');
  d.p(
    '兩個情境寫在同一個腳本 `e2e/specs/e2e-scenarios.e2e.ts`，依序執行（1 個 worker）：情境一在畫面上建立之分部、學費版本、主檔與帳號，直接交給情境二使用，帳號之密碼為隨機值，只存在測試行程之記憶體。情境一若失敗，情境二整組略過。每個情境先說明腳本之背景、設定與流程，再以流程圖與步驟表列出各步驟之角色、詳細操作與驗證重點。',
  );
  for (const s of SCEN) {
    d.h3(s.title);
    d.bullets(s.notes);
    d.p(`腳本流程如{{ref:flow_${s.key}}}，各步驟如{{ref:e2e_${s.key}}}。`);
    d.fig(`flow_${s.key}`, `${s.title.replace(/（.*$/, '')}之腳本流程圖`, s.flow, {
      maxHcm: s.maxHcm,
    });
    d.landscape();
    d.table(
      `e2e_${s.key}`,
      `${s.title.replace(/（.*$/, '')}之步驟（2026-12-09）`,
      [
        { h: '階段', w: 1.3 },
        { h: '角色', w: 1.5 },
        { h: '步驟', w: 1.1 },
        { h: '詳細操作', w: 5.2 },
        { h: '驗證重點（畫面／後端）', w: 7.4 },
        { h: '結果', w: 2.4 },
        { h: '影片', w: 3.2 },
      ],
      s.steps.map((r) => [...r.slice(0, 6), unlink(r[6])]),
      { fontSize: 14 },
    );
    d.portrait();
    d.p(`**角色切換**：${s.roles.line}`);
    if (s.roles.waits.length) {
      d.p('角色之間之等待關係：');
      d.bullets(s.roles.waits);
    }
  }

  d.h2('執行結果與自動化測試之對應');
  d.p(
    '端對端測試分為兩部分：自動化測試旅程 E2E-01～E2E-10，作為修改程式後重複執行之回歸測試；以及第 3.2 節之兩個情境，以錄影呈現完整之操作。執行結果如下：',
  );
  d.bullets([
    '**自動化測試旅程**（2026-12-06，1 個 worker，未設定重試）：10 個測試檔共 38 個測試，執行前清除測試資料庫本年度之學年轉換紀錄，因為 E2E-07 需要「本年度尚未執行」。E2E-01～E2E-03 另在 firefox 與 webkit 執行，全部通過。最終執行（2026-12-09，chromium）：E2E-01～E2E-10 共 **21 個測試，21 通過、0 略過、0 失敗**（`raw/e2e-2026-12-09-fix.txt`），含 DEF-06 之學生查詢與 E2E-10 之頁面存取守衛。',
    `**兩個情境**（2026-12-09，chromium，全新之測試資料庫，開啟錄影）：**29 個測試（情境一 11 個、情境二 18 個），28 通過、1 略過、0 失敗，執行 8.9 分鐘**。略過之 S2-03（依姓名查詢學生，DEF-06）與 E2E-02 之 DEF-06 測試內容相同，該測試於最終執行通過。影片 28 支（S1-01～S1-03 同在登入頁，合為一支；S2-03 沒有影片），存於 ${videoAt('ch3-scenarios')}（webm 格式）。`,
  ]);
  d.p('各旅程之結果如{{ref:e2e}}。');
  addMd(d, 'e2e', '端對端測試旅程與結果（2026-12-06）', mdTable(RES, '## 參、端對端測試'), {
    fontSize: 16,
    cols: [
      { h: '編號', w: 1.3 },
      { h: '旅程', w: 5.6 },
      { h: '對應', w: 1.6 },
      { h: '測試檔', w: 2.8 },
      { h: 'chromium', w: 1.5 },
      { h: 'firefox', w: 1.2 },
      { h: 'webkit', w: 1.2 },
    ],
  });
  d.p(
    '兩個情境涵蓋自動化測試旅程中 21 個 chromium 測試之驗證內容，對應如{{ref:e2emap}}：「同」表示自動化測試之斷言在情境步驟中都有驗證，「加」為情境步驟另外增加之斷言；多數步驟另加後端驗證，或把「包含」改為「完全相等」。自動化測試旅程保留，作為回歸測試。',
  );
  d.landscape();
  addMd(d, 'e2emap', '自動化測試旅程與情境步驟之對應', mdTable(SUP, '### 舊 test 對照表'), {
    fontSize: 14,
    head: ['#', '測試檔', '自動化測試', '情境步驟', '斷言比較'],
    map: (r) => [r[0], r[1].replace(/^e2e-(\d\d)-.*/, 'E2E-$1'), r[2], r[3], r[4]],
    cols: [
      { h: '#', w: 0.6 },
      { h: '測試檔', w: 1.4 },
      { h: '自動化測試', w: 5.4 },
      { h: '情境步驟', w: 2.4 },
      { h: '斷言比較', w: 11 },
    ],
  });
  d.portrait();
  d.p(
    '情境二為配合排課額度只開 2 堂（月數 0.5、折扣 1），因此 BR-01 之 0.95 折扣分支（12 堂、月數 3）不在情境之影片中；試算金額仍依 BR-01 自行計算並要求完全相等。0.95 折扣分支由自動化測試旅程 E2E-02 涵蓋，並已通過。',
  );
  d.p(
    '情境一 S1-11 新增 3 個助理帳號時，密碼欄為明文輸入框（Q-20），錄影時於表單開啟期間在密碼欄蓋上「密碼已遮蔽」之遮罩，錄完後逐格檢查 3 個表單之畫格（36、36、37 格），皆有遮罩、沒有露出密碼。其餘影片之密碼欄皆為遮蔽輸入，腳本於每次登入時確認。',
  );

  d.h2('技術實作細節');
  d.bullets([
    '**一個角色一個工作階段**：每一步只開啟該角色之 browser context 並從登入畫面登入，Cookie 與 storage 互不干擾；換角色時關閉前一個角色之工作階段，再由下一個角色登入，因此每一步各有一支影片。',
    '**測試帳號**：總部使用測試開始前建立之 e2e-hq；分部 A、分部 B 與鎖定測試之帳號由情境一在畫面上建立，密碼隨機產生、只存在記憶體，不寫入任何檔案。前端沒有角色管理頁面，「分部行政人員」角色以 API 建立。',
    '**選擇器**：使用 getByRole、getByLabel、getByPlaceholder 等使用者看得到之元素，沒有使用 CSS 位置，也沒有新增 data-testid。多數表單之標籤沒有與輸入框關聯，因此以欄位文字為錨點定位。',
    '**自動等待**：以 Playwright 之自動等待取代固定之等待時間，避免因回應時間不同而產生不穩定之測試。',
    '**預期值自行計算**：S2-04 依 BR-01 以單價自行計算學費，再與畫面之試算結果比對，不以系統之試算結果作為預期值；S1-04、S2-11 之統計數字則與 `/api/statistic` 比對。',
    '**畫面與後端同時驗證**：每一步除了畫面之斷言，另以 API、資料庫查詢或後端日誌確認資料確實寫入，例如 S1-05 以 `dept_closure` 確認上層分部、S2-14 確認 API 回 403 與錯誤碼 403001。',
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
    '壓力測試驗證系統在多人同時操作時之回應時間與吞吐量，判定是否符合 A 文件之 NFR-01（一般操作之回應時間目標為 1 秒內）與 NFR-02（量測吞吐量與延遲），並逐級加壓找出效能不合格點、失效點、瓶頸與恢復情形。',
  );
  d.p(
    '本系統之實際使用者只有補習班總部與各分部之行政人員，同時上線之人數遠低於 100 人。因此 10～50 並行代表日常之尖峰，100～200 並行代表餘裕；400 並行以上是刻意超出實際用量之極限測試：12/8 測到 1,000 並行，12/9 再由 1,000 並行逐級加到 4,000 並行，找出系統實際開始失效之並行數。這些並行數只用來找出單機之處理上限與失效型態，並不表示系統需要支援上千位同時上線之使用者。指標如下：',
  );
  d.bullets([
    '**RPS**：每秒完成之請求數，代表吞吐量。',
    '**p50／p95／p99**：50%、95%、99% 之請求在多少毫秒內完成。回應時間以百分位而非平均值判定，因為少數很慢之請求會被平均值掩蓋；NFR-01 以 p95 ≤ 1 秒判定。',
    '**錯誤率**：失敗請求之比例；另依 HTTP 狀態與 k6 之網路錯誤碼分類（4xx、5xx、逾時、連線失敗、連線重設）。',
    '**效能不合格點**：p95 > 3 秒之第一個並行數（12/8，每級跑 3 次，以 3 次之中位數判定）。此時系統仍正確回應，只是太慢。',
    '**失效點**：符合任一條件之第一個並行數：錯誤率 > 5%、後端行程結束，或 k6 結束後 180 秒內健康檢查都不回 200（12/9）。失效之級距共跑 3 次，再往上多跑一級。錯誤分為伺服器端（逾時、連線被拒、5xx）與壓測端（k6 記憶體不足、連接埠用盡），壓測端之錯誤不算系統失效。',
  ]);
  d.h2('測試環境與使用者模型');
  d.p(
    '只對 127.0.0.1:18080 施壓。後端、PostgreSQL、Redis 與 k6 在同一台 Windows 電腦（Intel Core i7-9700KF，8 核，RAM 64 GB；環境見第 5.1 節），因此數字為「單機且含壓測工具」之結果，不代表正式機器。測試用之 Token 只放在 k6 行程之環境變數，未寫入任何檔案。測試種類如{{ref:loadtypes}}。',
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
    '**寫入情境只有開立繳費單**：大量並行排課時之失敗原因會是業務規則（時段衝突、時數不足）而非效能，會影響錯誤率之判讀；排課之併發正確性另由整合測試 `SchedulingConcurrencyIT` 與多使用者同時操作測試驗證（第 2.4、2.5 節）。',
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
    '各級並行之結果取 3 次之中位數，括號內為 3 次之範圍，如{{ref:loadsum}}與{{ref:fig_p95}}；資源使用如{{ref:loadres}}，各級之端點結果與分析見第 4.3.3～4.3.9 節。22 次執行（含恢復測試）之 k6 結束碼皆為 0，沒有任何 4xx、5xx、逾時或連線錯誤。',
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
    d.h3(`${v} 個並行使用者`);
    const oc = Object.entries(l.outcomes)
      .filter(([k]) => k !== 'outcome_2xx')
      .reduce((a, [, x]) => a + x.max, 0);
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
        ['NFR-01（p95 ≤ 1 秒）', l.p95.median <= 1000 ? '符合' : '**不符合**'],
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
    d.p(VU_NOTE[v]);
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
    '**其他條件相同**：後端程式碼（後端原始碼最後變更於 11/25）、k6 腳本、主機與測試容器皆與 12/6 相同。',
    '**結論**：本次之效能不合格點（400 並行）比 12/6（200 並行，資料增加後之第 2 輪為 100 並行）晚，是因為每次都從 1,000 張繳費單開始，並不是系統變快。正式環境之繳費單會持續累積，實際表現會較接近 12/6 第 2、3 輪之結果；要改善需先修正 DEF-09。',
  ]);

  d.h3('失效點測試（1,000～4,000 並行）');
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
      { h: 'RPS', w: 1 },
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
      note: '請求數含 k6 準備階段之 5 個請求；4xx、5xx 與連線重設皆為 0。健康檢查恢復為 k6 結束後 /v3/api-docs 第一次回 200 之秒數。4,000 並行之第 2、3 次為後端重新啟動後之補跑（同一程式、參數與資料庫）；因原壓測帳號之密碼只存在第一輪之行程記憶體，另以相同方式新增一個壓測帳號並存成新基準，學生與繳費單筆數不變。',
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
  const b3 = BREAK_RUNS.filter((r) => r.vus === 3000);
  const b4 = BREAK_RUNS.filter((r) => r.vus === 4000);
  const pctR = (rs) =>
    `${(Math.min(...rs.map((r) => r.errorRate)) * 100).toFixed(2)}%～${(Math.max(...rs.map((r) => r.errorRate)) * 100).toFixed(2)}%`;
  d.p(
    `依定義，**失效點為 3,000 並行**：這是第一個出現錯誤率超過 5% 之級距，但 3 次中只有 ${b3.filter(failed).length} 次失效（${(b3[0].errorRate * 100).toFixed(2)}%，全部為開始 10 秒內之連線被拒）；**4,000 並行 ${b4.filter(failed).length} 次皆失效**（錯誤率 ${pctR(b4)}），為穩定失效之級距。9 次執行中後端都沒有結束，後端日誌沒有記憶體不足（OutOfMemory）或 ERROR，健康檢查在 k6 結束後 ${Math.max(...BREAK_RUNS.map((r) => r.apiDocsOkAfterSec))} 秒內恢復回應。`,
  );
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
    `4,000 並行之錯誤隨時間之分布如{{ref:breaktl}}（每 10 秒一格）。延遲隨時間累積：以第 1 次為例，各格之 p50 在第 0 秒為 ${p50at(0)} 秒、第 60 秒 ${p50at(60)} 秒、第 120 秒 ${p50at(120)} 秒，第 160 秒起達到 60 秒之逾時上限，之後幾乎每個請求都逾時；第 180 秒以後 k6 進入收尾，各虛擬使用者陸續結束。`,
  );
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
    "**吞吐量封頂**：不論並行數多少，吞吐量都停在每秒約 71～79 個請求（4,000 並行之第 2、3 次扣除開始時立即失敗之連線被拒後約 73～77），與 12/8 之 1,000 並行相同。並行數越多，每個請求排隊越久，延遲約等於並行數 ÷ RPS：3,000 並行時 p95 已達 52～56 秒，接近 k6 之 60 秒逾時；4,000 並行時排隊在第 2 分鐘超過 60 秒，請求開始逾時。依 Little's law 以 75 RPS 推算，平均回應時間在約 4,500 並行時達到 60 秒，與實測相符。",
    '**瓶頸在資料庫連線池與資料庫查詢**：每一級之後端處理中請求都達到 200（Tomcat 預設之執行緒上限），而 HikariCP 連線池使用中 10 條（上限 10）、等待 190 條，即 200 條執行緒中有 190 條在等資料庫連線；連線池逾時次數為 0。PostgreSQL 使用約 3.4～3.9 核，主機 CPU 為 99～100%。繳費單列表之每個請求都有記憶體內分頁之警告（HHH90003004，9 次共 44,756 筆），與 DEF-09 相同。',
    '**開始瞬間之連線被拒**：3,000 並行之第 1 次與 4,000 並行之第 2、3 次，在開始之 10 秒內各有 1,527～2,506 筆連線被拒，之後沒有再發生。推測為數千個連線同時湧入，超過後端之連線接受佇列（Tomcat 預設之 accept-count 為 100），作業系統直接拒絕；是否發生具時機性（3,000 並行 3 次中 1 次、4,000 並行 3 次中 2 次），與後端是否剛啟動無關。',
    '**記憶體不是瓶頸**：後端 heap 峰值最高約 1.6 GB（上限約 16 GB），9 次皆沒有記憶體不足。',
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
    '錯誤全部來自伺服器端，壓測端沒有錯誤：k6 日誌沒有連接埠用盡或 bind 失敗之訊息，10 次 k6 結束碼皆為 0。k6 本身之資源如{{ref:breakres}}，CPU 峰值只占 8 核之 1.3% 以下，記憶體最高約 1.6 GB，主機可用記憶體一直在 33 GB 以上；用戶端之連線數一直等於並行數＋1，沒有連不出去之情形，因此不是壓測工具先撐不住。',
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
  d.num([
    '**NFR-01 之達成範圍**：以 p95 ≤ 1 秒判定，繳費單約 1,000～4,000 張時，100 並行以下 3 次皆符合（100 並行之 p95 為 959.5 ms，餘裕很小），200 並行以上不符合。本系統之實際同時使用者為總部與分部之行政人員，遠低於 100 人，因此在此資料量下之日常使用符合 NFR-01；繳費單累積至上萬張時，12/6 之結果顯示 50 並行即不符合（DEF-09）。',
    '**吞吐量上限**：吞吐量在 100 並行時為 73.5 RPS，200 並行以上維持在 75～78 RPS，12/9 加到 4,000 並行仍為 71～79 RPS，不再隨並行數增加；此時主機 CPU 為 97～100%，後端約使用 2.2 核、PostgreSQL 約使用 3.4～4.0 核。',
    '**效能不合格點**：p95 > 3 秒之第一個並行數為 400 並行（p95 6,469 ms）；200 並行之 p95 為 2,895 ms，已接近此條件。此時系統仍正確回應，只是太慢。',
    '**失效點**：錯誤率 > 5% 之第一個並行數為 3,000 並行，但 3 次中只有 1 次失效（錯誤率 9.19%，為開始瞬間之連線被拒）；4,000 並行 3 次皆失效（錯誤率 20.91%～33.73%，開始後約 130～140 秒起請求排隊超過 60 秒而逾時）。',
    '**失效型態**：2,000 並行以下沒有任何錯誤，超過吞吐量上限後只是排隊延遲，延遲大致與並行數成正比（1,000 並行 p95 17.0 秒、2,000 並行 36.5 秒）；3,000 並行起，開始瞬間可能有大量連線被拒，4,000 並行則排隊時間超過 60 秒之逾時。12/8、12/9 共 32 次執行（含 2 次恢復測試）中後端都沒有當掉，停止加壓後不需重啟即自行恢復。',
    '**主要瓶頸**：(1) 資料庫連線池：HikariCP 預設 10 條連線，處理中之 200 個請求有 190 個在等連線；(2) 本機 CPU：k6、後端與資料庫共用同一台電腦之 8 核，100 並行起即滿載；(3) 繳費單列表於記憶體中分頁（DEF-09），查詢時間隨繳費單筆數增加並長時間占住連線，是資料量增加後效能不合格點提前之主因。',
    '**測試環境之限制**：後端、資料庫、Redis 與 k6 在同一台電腦，k6 本身亦占用 CPU；數字代表本機之相對趨勢，不代表正式機器之容量。',
    '**正式環境尚未驗證**：本次沒有在正式機器量測，也沒有正式流量。建議修正 DEF-09 後，在與正式機器相同規格之環境、以接近正式之繳費單筆數重新執行混合負載測試，再判定 NFR-01 是否達成。',
  ]);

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
    '所有測試皆在同一台主機與同一組測試容器執行，受測之產品程式碼相同。12/8 之測試個案結果畫面、多使用者同時操作與混合負載測試使用全新之測試資料庫 app_rerun；12/9 之流程操作展示、端對端情境與失效點測試各使用一個全新之測試資料庫（app_sup_ch2、app_sup_ch3、app_sup_load）。12/8 起之工具版本為 Playwright 1.65.2（chromium）與 k6 2.4.0。',
  );
  d.h3('執行結果總覽');
  d.p(
    '各測試層級之執行結果如{{ref:overview}}。缺陷之重現測試先以啟用狀態執行確認失敗，再加上略過標記並登錄於缺陷彙整（第 5.2 節）；修正程式後移除標記即成為回歸測試，最終執行只剩 DEF-09 之重現測試為略過。',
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
        '12/9',
        '591',
        '591',
        '0',
        '0',
        'DEF-01、DEF-04 之重現測試於修正後啟用並通過；測試前之既有基準為 80 個',
      ],
      [
        '後端整合測試（Testcontainers）',
        '12/9',
        '41',
        '40',
        '0',
        '1',
        '略過為 DEF-09 之重現測試；DEF-02、DEF-03、DEF-05、DEF-08 之重現測試於修正後啟用並通過',
      ],
      [
        '前端單元測試（Vitest）',
        '12/9',
        '99',
        '99',
        '0',
        '0',
        '30 個測試檔；DEF-06、DEF-07、DEF-10 之重現測試於修正後啟用並通過；既有基準為 44 個',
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
        '12/9',
        '21',
        '21',
        '0',
        '0',
        'chromium；E2E-01～03 另於 12/6 在 firefox、webkit 執行，皆通過（第 3.3 節）',
      ],
      [
        '端對端情境',
        '12/9',
        '29',
        '28',
        '0',
        '1',
        '情境一、情境二，chromium、開啟錄影；略過之 S2-03 與 E2E-02 之 DEF-06 測試相同，已於端對端測試旅程通過（第 3.2 節）',
      ],
      ['流程操作展示', '12/9', '19', '19', '0', '0', '依泳道圖全部活動分段錄影（第 2.3 節）'],
      ['多使用者同時操作', '12/8', '2', '2', '0', '0', '5 位使用者同時排課與開單（第 2.4 節）'],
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
      ['測試個案結果畫面', '12/8', '22', '22', '0', '0', '21 個測試個案之 32 張截圖（第 1.1 節）'],
      [
        '畫面操作測試個案（M-xx）',
        '12/9',
        '20',
        '20',
        '0',
        '—',
        'M-02（Q-19）、M-08（DEF-08）、M-09（DEF-07）以修正後之畫面判定',
      ],
      [
        '驗收矩陣情境列',
        '—',
        '90',
        '90',
        '0',
        '—',
        '涵蓋 18 個使用案例',
      ],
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
        'Vitest 99 通過、0 略過；壓測 CLI 在 Windows 為 3 通過 2 失敗（既有測試之路徑問題），在 Linux 容器 5 個全部通過',
        '通過（以 Linux 容器驗證）',
      ],
      ['前端建置', 'npm run build 成功', '通過'],
      ['前端套件弱點（high 以上）', 'npm audit：0 個弱點', '通過'],
      [
        '後端單元與整合測試',
        './mvnw -B verify：單元 591、整合 41，皆 0 失敗，BUILD SUCCESS',
        '通過',
      ],
      [
        '核心使用案例 UC-01～UC-05 主要流程',
        'IT-SW-01（UC-01～UC-04）、IT-SW-03（UC-05）與 E2E-02、E2E-03、E2E-07 皆通過',
        '通過',
      ],
      [
        '已知缺陷之登錄與重現測試',
        'DEF-01～DEF-10 皆已登錄，且皆留有以啟用狀態確認會失敗之重現測試；已修正之 9 個缺陷之重現測試已啟用並通過，未修正之 DEF-09 維持略過',
        '通過',
      ],
      [
        '覆蓋率與 mutation score（觀察指標）',
        '後端行覆蓋：單元 24.8%、整合 45.0%；核心 6 類別 mutation score 21.9%、test strength 78%',
        '不作為門檻',
      ],
      [
        '上線條件：高嚴重度缺陷為 0',
        '唯一之高嚴重度缺陷 DEF-03（Token 實際上不會過期）已修正，回歸測試通過',
        '達成',
      ],
      [
        '上線條件：NFR-01 回應時間',
        '繳費單約 1,000～4,000 張時 100 並行以下符合、200 並行以上不符合；繳費單累積至上萬張時 50 並行即不符合（DEF-09）',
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
    '本機後端啟動時停用學年轉換排程：種子設定為每分鐘檢查、8 月 1 日自動執行，全新資料庫一啟動就會自動轉換全部學生，將無法驗證手動流程（Q-08）。排程行為改由整合測試直接呼叫排程方法驗證；流程操作展示則開啟排程實際執行（第 2.3 節）。',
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
    '分部帳號登入首頁，查看「分部待辦統計」之「堂課等待點名」與「個繳費單過期尚未繳」（2026-12-09 流程操作展示分段 0-4、情境二 S2-01）',
    'FR-7.1、UC-18 主要流程第 4 步：分部版顯示待辦統計，數字反映該分部實際待點名之課程與過期未繳之繳費單',
    '`home-page.component.ts` 之 `branchMetrics` 把兩項固定為 `formatCount(0)`；統計 API（`GET /api/statistic`）之 summary 只有本月新增學生、本月收益、已繳費與尚未繳費 4 項，沒有這兩項之資料來源，前端 `normalizeDashboard` 也只保留這 4 項。不論實際情形，畫面一律顯示 0，分部人員可能誤以為沒有待辦事項（B 文件 UC-18 之補充說明已註明「目前固定顯示 0，尚未串接統計」）',
    '`home-page.component.spec.ts`「DEF-10…」；`StatisticIT.DEF10_UC18_branch_todo_counts_come_from_statistic_api`',
  ]);
  const sevCount = (k) => defects.body.filter((r) => r[1].replace(/\*\*/g, '') === k).length;
  d.p(
    `本次共發現 ${defects.body.length} 個缺陷：高 ${sevCount('高')} 個、中 ${sevCount('中')} 個、低 ${sevCount('低')} 個。每個缺陷都先以啟用狀態確認重現測試會失敗；測試期間未修改產品程式，重現測試標記為略過。測試結束後已修正 ${Object.keys(FIXED).join('、')}（含唯一之高嚴重度缺陷），其重現測試移除略過標記後通過，成為回歸測試；DEF-09 影響效能，修正後須重新執行壓力測試，本次未修正，重現測試維持略過，如{{ref:defsum}}。`,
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
    d.field('處理狀態', FIXED[r[0]] ? `已修正：${FIXED[r[0]]}；重現測試已啟用並通過` : '未修正，重現測試標記為略過');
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
      '資料庫沒有該角色之前端路由規則（frontend_route_access_rule）時，非系統管理員之角色取得預設設定，側邊選單只有「首頁」，分部人員須由首頁之「常用功能」或網址進入各頁（2026-12-09 流程操作展示 0-4）',
      '以 Liquibase 種子分部角色之路由規則，或於建立角色時一併設定選單',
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
      '依規格決定必填或選填，前後端一致',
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
      '不預設，或預設權限最小之角色，由使用者自行選擇',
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
    `測試期間在不修改產品程式之前提下，後端單元測試由 80 個增加為 591 個、前端單元測試由 44 個增加為 99 個，並新增 41 個整合測試與 38 個端對端測試；另完成 10～4,000 並行之壓力測試（找出效能不合格點與失效點）、多使用者同時操作測試、安全與復原測試，並依泳道圖之全部活動與兩個端對端情境新增 48 個錄影測試，呈現流程操作與跨角色之交互，建立 CI 品質關卡之設定（以本機逐步執行相同指令驗證）。7 個功能模組之 ${CASES.length} 個測試個案涵蓋驗收測試矩陣之 90 個情境列，全部通過；業務規則 BR-01～BR-16 皆有依規則計算預期值之自動化測試。測試結束後修正 DEF-09 以外之 9 個缺陷，並處理測試觀察 Q-15、Q-19，後端與前端之單元、整合及端對端測試皆沒有失敗。`,
  );
  d.p(
    '依 E 文件第 1.3.2 節之上線條件，高嚴重度缺陷 DEF-03（Token 實際上不會過期）已修正，高嚴重度缺陷為 0；但 NFR-01 只在繳費單筆數不多時於 100 並行以下達成，繳費單累積後會因 DEF-09 而下降，因此目前**尚未完全符合上線條件**。其餘完成準則皆已達成。',
  );
  d.h3('建議優先處理事項');
  d.num([
    '**修正 DEF-09**：繳費單列表改在資料庫分頁（例如先分頁查出繳費單 ID，再抓取品項），可避免繳費單累積後延遲上升（12/6 繳費單上萬張時，50 並行即不符合 NFR-01）；修正後以接近正式之資料量重跑混合負載測試。',
    '**資料庫連線池**：失效點測試顯示 HikariCP 預設之 10 條連線為瓶頸（處理中之 200 個請求有 190 個在等連線）；修正 DEF-09 後，再評估調整連線池大小與 Tomcat 之連線佇列，並重新量測失效點。',
    '**分部帳號之使用體驗（Q-25、Q-30）**：以 Liquibase 種子分部角色之前端路由規則，讓分部人員之側邊選單顯示其業務頁面；新增助理時不預設系統管理員角色。',
    '**Redis 故障時之降級（Q-17）**：縮短 Redis 指令逾時，快取讀取失敗時改查資料庫，讓 Redis 故障時系統只變慢、不中斷。',
    '**帳號管理（Q-20、Q-23）**：密碼欄位改為密碼輸入框；帳號重複改回 409 或 400。',
    '**網頁安全標頭**：依 ZAP 之警告在 Nginx 加上防點擊劫持、內容型別與內容安全政策等標頭。',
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
