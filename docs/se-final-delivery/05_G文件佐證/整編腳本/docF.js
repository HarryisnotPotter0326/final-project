// F 文件（專案測試報告）：2026-12-07 改版。
// 章節依學長姐 F 文件：1 單元測試計畫（1.1 功能測試個案 TC_m.0、1.2 自動化測試）、2 整合測試計畫、3 End-to-End 測試計畫、4 壓力測試；
// 另加第 5 章補充測試結果（執行摘要、安全、回歸與 CI、缺陷彙整、測試觀察、結論）。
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

// ── Markdown 解析 ──
// Markdown 報告之章名（壹～捌）改為 F 之章節；「規則疑義」在 F 稱為「測試觀察」（第 5.5 節）
const REWRITE = [
  [/見壹/g, '見第 1.2 節'], [/見貳/g, '見第 2 章'], [/見參/g, '見第 3 章'], [/見肆/g, '見第 4 章'],
  [/見伍/g, '見第 5.2 節'], [/見陸/g, '見第 2.4 節'], [/見柒/g, '見第 5.3 節'], [/見捌/g, '見第 1.1 節'],
  [/見交付前自我檢查第 7 題/g, '見第 5.6 節交付前自我檢查第 7 題'], [/見矩陣第 19 節/g, '見第 1.1 節'],
  [/見測試環境/g, '見第 5.1 節'], [/見測試結果彙整/g, '見測試結果彙整.md'], [/見下方說明/g, '見第 1.1 節說明'],
  [/見缺陷清單/g, '見第 5.4 節'], [/見規則疑義/g, '見第 5.5 節'], [/規則疑義/g, '測試觀察'],
  [/使用者同意，/g, ''], [/經使用者同意/g, '經專案團隊同意'], [/(?<!《AI 測試執行)任務書/g, '《AI 測試執行任務書》'],
];
const clean = (s) => REWRITE.reduce((t, [re, to]) => t.replace(re, to), String(s).replace(/<br>/g, '\n').trim());

function level(line) { const m = /^(#+) /.exec(line); return m ? m[1].length : 0; }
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
      const cells = rows.map((r) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(clean));
      return { head: cells[0], body: cells.slice(2) };
    }
  }
  throw new Error(`「${heading}」下沒有第 ${n + 1} 個表格`);
}
// 取標題下之條列（- 或 1. 開頭）
function mdList(lines, heading) {
  return section(lines, heading).filter((l) => /^(- |\d+\. )/.test(l)).map((l) => clean(l.replace(/^(- |\d+\. )/, '')));
}
// 欄寬：依各欄第 80 百分位之內容長度估算（中文 1、英數 0.55）
function vlen(s) { let n = 0; for (const ch of String(s)) n += /[\u0000-\u00ff]/.test(ch) ? 0.55 : 1; return n; }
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
  d.table(id, caption, c, body, { fontSize: o.fontSize || 18, split: o.split !== false, note: o.note });
}

// ── 驗收測試矩陣：情境列（如 6-1）→ 使用案例、情境、預期結果、涵蓋之測試、結果 ──
const ROWS = {};
for (const h of MAT.filter((l) => /^## UC-\d\d /.test(l))) {
  const [, uc] = /^## (UC-\d\d) (.+)$/.exec(h);
  const t = mdTable(MAT, h);
  const n = t.head.length;
  for (const r of t.body) ROWS[r[0]] = { uc, scenario: r[1], expect: r[n - 3], cover: r[n - 2], result: r[n - 1] };
}
// 矩陣之結果欄：以開頭判定（「通過；同秒失敗」在矩陣統計為通過，但測試個案判為失敗，見第 1.1 節說明）
const rowStatus = (res) => (/^(\*\*)?失敗/.test(res) ? '失敗' : /^(\*\*)?不符/.test(res) ? '不符' : '通過');
// 未通過之情境：實際結果以文字說明（內容與第 5.4 節之缺陷、第 5.5 節之測試觀察相同）
const ACTUAL = {
  '1-5': '輸入中顯示提示；離開欄位後堂數自動進位為 6 並試算，可直接儲存（與 B 文件「不試算、不能儲存」不同，見 Q-19）',
  '4-5': '回應 500：點名時數以 `setScale(2)` 調整小數位數時未指定進位方式而拋出例外（DEF-01）',
  '6-5': 'Access Token 之到期時間約為簽發後 57 年，實際上不會過期（DEF-03）',
  '6-7': '間隔 1 秒以上刷新時會輪替、舊 Token 回 401，Cookie 為 HttpOnly、SameSite=Strict；**同一秒內刷新時未輪替，舊 Token 仍可使用（DEF-05）**',
  '7-3': '未建立第二個同帳號使用者，回應 500；但畫面顯示原始 SQL 錯誤（含資料表欄位與約束名稱），不是規格之訊息（DEF-08）',
  '12-6': '畫面顯示「目前尚無學生資料」，分頁卻顯示全部筆數；前端只過濾目前頁面（DEF-06）',
  '15-5': '回應 404「找不到 Master data 模板」，全新資料庫沒有家長訊息範本（DEF-02）',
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
      return { no, row: '', proc: s.proc, input: s.input, expect: s.expect, actual: okText(s.actual), ev: s.ev,
        fail: /失敗/.test(s.actual), non: /不符/.test(s.actual), text: [s.proc, s.expect, s.actual, s.ev].join(' ') };
    }
    const m = ROWS[s.row];
    if (!m) throw new Error(`${c.id}：驗收測試矩陣沒有情境列 ${s.row}`);
    USED[s.row] = (USED[s.row] || 0) + 1;
    const st = rowStatus(m.result);
    return { no, row: s.row, uc: m.uc, proc: s.proc, input: s.input, expect: m.expect,
      actual: ACTUAL[s.row] || (st === '通過' ? '符合預期' : m.result), ev: m.cover, status: st,
      fail: /失敗/.test(m.result), non: /不符/.test(m.result), text: [m.scenario, m.expect, m.cover, m.result].join(' ') };
  });
}
const verdict = (steps) => (steps.some((s) => s.fail) ? '失敗' : steps.some((s) => s.non) ? '不符合規格' : '成功');
const box = (r) => ['成功', '失敗', '不符合規格'].map((k) => `${k === r ? '■' : '□'} ${k}`).join('　');
const ids = (text, re) => [...new Set(text.match(re) || [])].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

// 先算出全部測試個案之步驟與結果（模組總覽、缺陷對應亦使用）
const CASES = [];
for (const m of MODULES) {
  m.done = m.cases.map((c) => {
    const steps = caseSteps(c);
    const text = [c.desc, ...steps.map((s) => s.text)].join(' ');
    const done = { ...c, module: m, steps, result: verdict(steps), rows: steps.filter((s) => s.row).map((s) => s.row),
      defs: ids(text, /DEF-\d\d/g), qs: ids(text, /Q-\d\d/g), brs: ids(text, /BR-\d\d/g) };
    CASES.push(done);
    return done;
  });
}
const missing = Object.keys(ROWS).filter((r) => !USED[r]);
const dup = Object.keys(USED).filter((r) => USED[r] > 1);
if (Object.keys(ROWS).length !== 90 || missing.length || dup.length) {
  throw new Error(`驗收矩陣情境列對應錯誤：共 ${Object.keys(ROWS).length} 列；未對應 ${missing.join('、')}；重複 ${dup.join('、')}`);
}

function moduleForm(d, m) {
  const rows = [
    [H('測試系統名稱', 5), C('中央補習班內部管理系統', 19)],
    [H('測試功能編號', 5), C(m.code, 7), H('測試功能名稱', 5), C(m.name, 7)],
    [H('對應功能需求', 5), C(m.fr, 7), H('對應使用案例', 5), C(m.uc, 7)],
    [H('測試目標', 5), C(m.goal, 19)],
    [H('測試方式', 5), C(m.method, 19)],
    [H('測試個案編號', 5), H('測試個案名稱', 7), H('驗收矩陣情境列', 7), H('測試結果', 5)],
    ...m.done.map((c) => [C(c.id, 5, 'center'), C(c.name, 7), C(c.rows.join('、') || '—（矩陣以外之驗證項目）', 7),
      C(c.result === '成功' ? '成功' : `**${c.result}**`, 5, 'center')]),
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
    ...c.steps.map((s) => [C(s.row ? [s.no, `（${s.row}）`] : s.no, 3, 'center'), C(s.proc, 6), C(s.input, 4), C(s.expect, 6), C(s.actual, 5)]),
  ];
  if (c.figs && c.figs.length) {
    rows.push([H('測試畫面', 24)]);
    c.figs.forEach((f, i) => rows.push([{ span: 24, img: { id: `fig_${figKey(c.id)}_${i + 1}`, caption: f.caption, file: f.file,
      o: { dir: f.dir === 'manual' ? path.join(SHOT, 'manual') : SHOT, maxWcm: 13.5, maxHcm: 8.4 } } }]));
  }
  const bad = c.steps.filter((s) => s.fail || s.non);
  rows.push([H('測試結果', 4), C([box(c.result), ...(bad.length
    ? bad.map((s) => `步驟 ${s.no}${s.row ? `（${s.row}）` : ''}：${s.actual}`)
    : ['所有步驟之實際結果皆符合預期。'])], 20)]);
  rows.push([H('測試證據', 4), C(c.steps.map((s) => `步驟 ${s.no}：${s.ev}`), 20)]);
  rows.push([H('需求追溯', 4), C([
    `功能需求：${c.fr}；使用案例：${c.uc}`,
    ...(c.brs.length ? [`業務規則：${c.brs.join('、')}`] : []),
    `驗收矩陣情境列：${c.rows.join('、') || '—（矩陣以外之驗證項目）'}`,
    ...(c.defs.length ? [`缺陷：${c.defs.join('、')}`] : []),
    ...(c.qs.length ? [`測試觀察：${c.qs.join('、')}`] : []),
  ], 20)]);
  d.form(rows, { fontSize: 18, together: true });
}

// ── 整合測試個案（IT-SW） ──
const ITSW = [
  { id: 'IT-SW-01', name: '開單、收款、排課與點名', lane: '泳道 1', uc: 'UC-01 開立繳費單 → UC-02 確認收款 → UC-03 新增課程 → UC-04 課程點名',
    goal: '驗證繳費單由開立、收款、排課到點名之完整資料流，已購、已消耗與剩餘時數及流水帳在每一步皆一致。',
    pre: '以測試輔助類別經由 API 建立本次專屬之分部、學生與老師（隨機後綴）。',
    steps: [
      ['為學生開立 2 堂之繳費單（UC-01），再為該生排課', '繳費單為未繳費，已購時數仍為 0（BR-05）；排課回 400（BR-06）'],
      ['確認收款（UC-02）', '繳費單為已繳費；已購 2 × 1.5＝3 小時，流水帳＋3'],
      ['排兩堂 90 分鐘之課程，再排第三堂（UC-03）', '前兩堂成功；第三堂回 400「額度不足」（BR-06）'],
      ['第一堂點名 1.5 小時（UC-04）', '已消耗 1.5、剩餘 1.5 小時；流水帳與學生剩餘時數皆為 1.5'],
      ['第二堂點名 2 小時（超過課程時長）', '回 400，流水帳不變（BR-07）'],
    ],
    ev: ['`SwimlaneFlowIT.Flow1_UC01_02_03_04_bill_payment_scheduling_attendance_consumes_hours`'] },
  { id: 'IT-SW-02', name: '分部繳費通知與家長通知', lane: '泳道 2', uc: 'UC-16 通知分部繳費 → UC-17 查看分部繳費通知 → UC-15 通知家長',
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
    actual: { 5: '符合預期（全新資料庫沒有家長訊息範本，測試先由總部建立範本，見 DEF-02）' },
    ev: ['`SwimlaneFlowIT.Flow2_UC16_17_15_headquarters_notifies_branch_then_branch_notifies_parent`',
      '郵件只送到本機郵件伺服器：`SwimlaneFlowIT.Flow2b_UC06_password_reset_mail_is_delivered_to_mailpit_only`'] },
  { id: 'IT-SW-03', name: '學年轉換', lane: '泳道 3', uc: 'UC-05 學年轉換',
    goal: '驗證學年轉換使學生升一級、每年度只成功一次，且僅限總部（BR-09）。',
    pre: '每個測試前清除本年度之學年轉換紀錄，結束後還原轉換時間設定；測試環境停用學年轉換排程，排程以直接呼叫排程方法驗證。',
    steps: [
      ['總部手動執行學年轉換（UC-05）', '回 200；學生升至下一年級，寫入手動執行（MANUAL）之紀錄'],
      ['同一年度再執行一次', '回 400「本年度已執行過」，學生不再升級'],
      ['分部帳號查看轉換儀表板或執行轉換', '皆回 403，沒有轉換紀錄'],
      ['兩個執行緒同時觸發手動轉換', '只成功 1 次，學生只升一級'],
      ['轉換時間設為已過之時間，呼叫排程方法兩次；再手動執行', '排程只執行一次（AUTOMATIC 紀錄）；手動執行回 400'],
      ['轉換時間設為未到之時間，呼叫排程方法', '不執行，學生年級不變'],
    ],
    actual: { 4: '符合預期（落敗之請求可能回 500 而非「本年度已執行過」，見 Q-06）' },
    ev: ['`SemesterTransferIT`：`Flow3_UC05_manual_transfer_promotes_student_and_second_run_is_rejected`、`BR09_branch_account_cannot_view_dashboard_or_trigger`、`T12_two_concurrent_manual_triggers_succeed_only_once`、`T13_scheduler_runs_when_configured_time_has_passed_and_only_once_per_year`、`T13_scheduler_does_nothing_before_configured_time`'] },
];
function itForm(d, t) {
  const rows = [
    [H('測試編號', 4), C(t.id, 6), H('測試名稱', 4), C(t.name, 10)],
    [H('泳道流程', 4), C(t.lane, 6), H('串接使用案例', 4), C(t.uc, 10)],
    [H('測試目標', 4), C(t.goal, 20)],
    [H('前置條件', 4), C(t.pre, 20)],
    [H('步驟', 2), H('測試步驟', 8), H('預期結果', 8), H('實際結果', 6)],
    ...t.steps.map(([s, e], i) => [C(String(i + 1), 2, 'center'), C(s, 8), C(e, 8), C((t.actual || {})[i + 1] || '符合預期', 6)]),
    [H('測試證據', 4), C(t.ev, 20)],
    [H('測試結果', 4), C(box('成功'), 20)],
  ];
  d.form(rows, { fontSize: 18, together: true });
}

// ── End-to-End 測試情境 ──
const E2E = [
  { key: 'A', title: '登入、帳號與主檔維護', uc: 'UC-06～UC-09', steps: [
    ['總部帳號自登入畫面登入，再由使用者選單登出，並直接輸入受保護頁之網址', '進入首頁；登出後回到登入畫面，受保護頁導回登入', 'E2E-01'],
    ['輸入錯誤密碼；帳號密碼皆不輸入即按「登入」', '顯示「登入失敗，請確認帳號或密碼是否正確」；顯示「請輸入帳號與密碼」且不送出', 'E2E-01'],
    ['拋棄式帳號連續輸入錯誤密碼 5 次後輸入正確密碼', '帳號鎖定，正確密碼亦被拒（BR-10）', 'E2E-01'],
    ['新增助理帳號，再以新帳號登入', '新帳號可用設定之密碼登入（UC-07）', 'E2E-08'],
    ['新增學校、科目與年級；新增升級排序重複之年級', '新增成功；排序重複被拒（UC-08）', 'E2E-08'],
    ['新增分部（上層＝總部）與學費版本', '新增成功（UC-09）', 'E2E-08'],
  ] },
  { key: 'B', title: '學生、繳費單與收款', uc: 'UC-12、UC-01、UC-02', steps: [
    ['新增學生', '學生建立成功（UC-12）', 'E2E-02'],
    ['為學生開立繳費單：選擇科目、教學方式、周回數、師資別並輸入 12 堂', '畫面試算之學費等於依 BR-01 以單價自行計算之值（UC-01）', 'E2E-02'],
    ['儲存繳費單', '繳費單為未繳費，不計入已購時數（BR-05）', 'E2E-02'],
    ['修改繳費單，將狀態改為已繳費', '已購時數增加 12 × 1.5＝18；學生列表「剩餘課堂」相同（UC-02）', 'E2E-02'],
    ['於學生查詢以姓名搜尋不在第 1 頁之學生', '應查得到該學生（UC-12）', 'E2E-02（DEF-06 重現測試）'],
  ], results: { 5: '略過（DEF-06）' } },
  { key: 'C', title: '排課、點名與課表模板', uc: 'UC-03、UC-04、UC-14、UC-13', steps: [
    ['為已繳費 2 堂（可排 3 小時）之學生新增 1.5 小時之課程', '新增成功（UC-03）', 'E2E-03'],
    ['再為該生新增 2 小時之課程（可排 1.5 小時）', '回 400「已付款課程額度不足」（UC-03 例外 7c）', 'E2E-03'],
    ['再排 1.5 小時用完額度後，開啟新增課程之學生選單', '不再列出該學生（UC-03 步驟 4）', 'E2E-03'],
    ['於課程查詢點選課程→「點名」，選擇出席並填寫時數後儲存', '剩餘時數 3 − 1.5＝1.5，學生列表「剩餘課堂」同步（UC-04）', 'E2E-03'],
    ['新增課表模板（名稱、期間）並加入模板課程', '模板與模板課程建立成功（UC-14）', 'E2E-04'],
    ['由模板「建立課程」，勾選第 1 週後建立', '課程建立成功（UC-14）', 'E2E-04'],
    ['開啟學生課表（列表檢視）', '本週看到該課程：今天、本次老師、國文、一對一、18:00～19:30（UC-13）', 'E2E-04'],
  ] },
  { key: 'D', title: '總部通知分部與分部通知家長', uc: 'UC-16、UC-17、UC-15', steps: [
    ['總部尚未通知分部時，分部查看該繳費單', '「通知家長」停用並提示「總部尚未通知分部」（BR-08）', 'E2E-05'],
    ['總部於繳費儀表板按「通知分部」→「確認通知」', '通知成功，總部之「通知分部」改為停用（UC-16）', 'E2E-05'],
    ['分部開啟「分部繳費通知」', '看到這筆通知（UC-17）', 'E2E-05'],
    ['分部按「通知家長」→「複製」', '顯示家長訊息，繳費單標記已通知家長（UC-15）', 'E2E-05'],
  ] },
  { key: 'E', title: '加薪規則、學年轉換與營運統計', uc: 'UC-11、UC-10、UC-05、UC-18', steps: [
    ['新增加薪規則（本次老師、國文、加薪金額 137）', '儲存成功（UC-11）', 'E2E-06'],
    ['時薪試算選擇國文與學生後按「計算時薪」', '試算結果包含加薪金額 137（UC-10）', 'E2E-06'],
    ['以「儲備」「正式」以外之課程類別呼叫時薪試算', '回 400（BR-15）', 'E2E-06'],
    ['總部於學年轉換頁按「立即執行轉換」→「確認執行」', '顯示完成訊息；學生由國一升到國二；按鈕改為「本年度已執行」並停用（UC-05）', 'E2E-07'],
    ['再執行一次學年轉換（直接呼叫 API）', '回 400「本年度已執行過」（BR-09）', 'E2E-07'],
    ['總部開啟首頁，比對本月統計與統計 API', '四項統計與 `/api/statistic` 一致（UC-18）', 'E2E-09'],
  ] },
  { key: 'F', title: '分部帳號之存取控制', uc: 'UC-07、UC-05、UC-12（BR-12）', steps: [
    ['分部帳號直接輸入學年轉換頁之網址', '被前端路由守衛導離，不顯示「立即執行轉換」', 'E2E-10'],
    ['分部帳號直接輸入助理查詢頁、分部查詢頁之網址', '資料請求回 403，畫面顯示「您沒有此功能的權限」且不顯示資料（Q-15）', 'E2E-10'],
    ['分部帳號以 API 與畫面讀取其他分部之學生', '回 403，畫面不顯示該生資料', 'E2E-10'],
    ['總部讀取同一位學生（對照組）', '回 200', 'E2E-10'],
  ] },
];

// ── 混合負載各級並行之分析（數字取自測試結果彙整.md T-17 之三個表格與瓶頸分析） ──
const VU_NOTE = {
  10: '3 次平均 p95 為 289.0 ms，錯誤率 0%，**符合 NFR-01**。學生列表、課表與開立繳費單之 p95 皆在 70 ms 以下，繳費單列表 p95 345.0 ms 為各端點最高。逐次結果中，繳費單列表 p95 由第 1 次 126.0 ms 增加為第 3 次 492.0 ms，整體 p95 亦由 114.2 ms 增加為 444.3 ms；此時請求沒有排隊，延遲之增加來自繳費單筆數之增加（DEF-09）。',
  25: '3 次平均 p95 為 430.9 ms，錯誤率 0%，**符合 NFR-01**。繳費單列表 p95 548.4 ms，其餘端點 p95 在 125 ms 以下。第 3 次（繳費單約 12,800～16,300 張）之整體 p95 為 708.0 ms、繳費單列表 p95 為 869.6 ms，已接近 1 秒。',
  50: '3 次平均 p95 為 1,060.8 ms，**不符合 NFR-01**；第 1 次 375.6 ms 符合，第 2、3 次（1,048.5、1,758.3 ms）不符合。與 25 並行相比，學生列表之 p50 由 16.3 ms 增加為 204.7 ms、課表由 23.2 ms 增加為 224.7 ms，原本不慢之端點也開始變慢，表示請求開始排隊等待資料庫連線。RPS 由 22.01 增加為 35.93，增幅已小於並行數之增幅。',
  100: '3 次平均 p95 為 2,948.4 ms，**不符合 NFR-01**；第 2 次之 p95 為 3,106.1 ms，已超過壓力測試之停止條件（3 秒）。RPS 39.30 為各級最高，但與 50 並行（35.93）相近，吞吐量已接近上限；四個端點之 p95 皆超過 2.5 秒。以 100 並行另行診斷 2 分鐘，HikariCP 連線池 10 個連線全部使用中，有 38～90 個執行緒在等待連線，整機 CPU 約 99%（含 k6）。',
  200: '3 次平均 p95 為 7,201.3 ms，**不符合 NFR-01**；RPS 降為 34.19，低於 100 並行，表示增加並行數已無法提高吞吐量，只增加排隊時間。第 1 次之 p95 為 4,858.0 ms，依停止條件為第 1 次執行之崩潰點。錯誤率 0.01%：第 1 次有 3 個請求失敗（8,536 個中之 0.04%，學生列表 2 個、開立繳費單 1 個），後端沒有對應之錯誤紀錄，屬於 k6 端之連線錯誤；第 2、3 次為 0。',
};
const API_OF = { 學生列表: 'GET /api/students', 繳費單列表: 'GET /api/bills', 課表: 'GET /api/course/schedule', 開立繳費單: 'POST /api/bills' };

const DEF_TITLE = {
  'DEF-01': '點名時數為 3 位小數時回應 500', 'DEF-02': '全新資料庫缺少家長繳費訊息範本', 'DEF-03': 'Access Token 與 Refresh Token 實際上不會過期',
  'DEF-04': '缺少或型別錯誤之查詢參數回應 500', 'DEF-05': '同一秒內刷新時 Refresh Token 未輪替', 'DEF-06': '學生查詢只過濾目前之頁面',
  'DEF-07': '主檔維護頁標題錯字「主黨維護」', 'DEF-08': '帳號重複時畫面顯示原始 SQL 錯誤', 'DEF-09': '繳費單列表於記憶體中分頁',
};
const DEF_SOURCE = { 'DEF-04': '—（API 參數驗證測試，第 1.2 節）', 'DEF-09': '—（壓力測試，第 4 章）' };

module.exports = function () {
  const meta = base('F', '專案測試報告', 'Project Test Report');
  meta.logo = path.join(REPO, 'src/assets/images/central-academy-logo.png');
  meta.rocDate = '中華民國 115 年 12 月 7 日';
  const d = new Doc(meta);

  // ───────────────────────── 第 1 章 單元測試計畫 ─────────────────────────
  d.h1('單元測試計畫');
  d.p('本文件為「中央補習班內部管理系統」之專案測試報告，依 E 測試計畫（以下簡稱 E 文件）第 1.3 節之測試方法，記錄單元、整合、端對端與壓力測試之測試個案及結果，並於第 5 章補充安全、回歸與持續整合之結果、缺陷彙整與測試觀察。測試期間為 2026 年 12 月 2 日至 12 月 6 日，在本機測試環境與測試容器中執行，未連線任何遠端主機或正式資料（環境見第 5.1 節）。');
  d.p('本文件之數字皆取自實際執行之輸出，原始輸出、截圖與完整之測試結果彙整存放於 `docs/quality/test-results/`，文中之 `raw/`、`screenshots/` 皆為該資料夾下之子資料夾。文中使用之編號如下：');
  d.bullets([
    '**TC_m.0、TC_m.0-n**：第 m 個功能模組之測試，以及該模組之第 n 個測試個案（第 1.1 節）。',
    '**驗收矩陣情境列**（如 6-1）：由 B 文件 UC-06 之主要、替代與例外流程導出之第 1 個情境，共 18 個使用案例、90 列。',
    '**T-00～T-24**：《AI 測試執行任務書》之任務編號，用於標示自動化測試之來源，例如 T-01 為後端單元測試、T-04 為前端元件測試、T-10～T-14 為整合測試。',
    '**E2E-01～E2E-10**：端對端測試旅程（第 3 章）；**IT-SW-01～IT-SW-03**：泳道流程整合測試（第 2 章）；**M-01～M-19**：手動測試個案。',
    '**DEF-01～DEF-09**：缺陷（第 5.4 節）；**Q-01～Q-23**：測試觀察（第 5.5 節）；**BR-01～BR-16**：業務規則（第 1.2.3 節）。',
  ]);

  d.h2('單元測試');
  d.p('本節依功能模組進行功能測試：每個模組一份測試功能表單（TC_m.0），列出測試目標、測試方式與測試個案；每個測試個案一份表單（TC_m.0-n），記錄前置條件、測試步驟、預期與實際結果、測試畫面及測試證據。程式層級之自動化單元測試（白箱測試、決策表、property-based testing、覆蓋率與 mutation testing）見第 1.2 節。');
  d.p(`測試個案之步驟對應驗收測試矩陣之情境列，預期結果依 B 文件之使用案例與業務規則訂定。驗收測試矩陣之 90 個情境列皆對應至一個測試步驟，其中 72 列有自動化測試涵蓋，18 列只以手動測試個案執行；另有 ${CASES.reduce((a, c) => a + c.steps.filter((s) => !s.row).length, 0)} 個步驟為矩陣以外之驗證項目（頁面存取控管、共用之 API 權限檢查、背景排程與畫面標題）。各模組之測試結果如{{ref:tcmods}}，各使用案例之情境結果如{{ref:accuc}}。`);
  d.table('tcmods', '各功能模組之測試個案與結果', [
    { h: '測試功能編號', w: 1.6 }, { h: '測試功能名稱', w: 2.4 }, { h: '對應功能需求', w: 2 }, { h: '對應使用案例', w: 2.6 },
    { h: '測試個案', w: 1.2 }, { h: '矩陣情境列', w: 1.3 }, { h: '測試個案結果', w: 2.2 },
  ], MODULES.map((m) => {
    const cnt = (r) => m.done.filter((c) => c.result === r).length;
    const res = [['成功', cnt('成功')], ['失敗', cnt('失敗')], ['不符合規格', cnt('不符合規格')]].filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join('、');
    return [m.code, m.name, m.fr, m.uc, String(m.done.length), String(m.done.reduce((a, c) => a + c.rows.length, 0)), res];
  }).concat([['合計', '', '', '', String(CASES.length), String(CASES.reduce((a, c) => a + c.rows.length, 0)),
    [['成功', '成功'], ['失敗', '失敗'], ['不符合規格', '不符合規格']].map(([k, r]) => `${k} ${CASES.filter((c) => c.result === r).length}`).join('、')]]), { fontSize: 18 });
  addMd(d, 'accuc', '各使用案例之驗收矩陣情境結果', mdTable(RES, '## 捌、驗收測試矩陣摘要', 1), { fontSize: 16, cols: [{ h: '使用案例', w: 3 }, { h: '列數', w: 0.8 }, { h: '通過', w: 0.8 }, { h: '失敗／不符', w: 1.7 }, { h: '使用案例', w: 3 }, { h: '列數', w: 0.8 }, { h: '通過', w: 0.8 }, { h: '失敗／不符', w: 1.7 }] });
  d.p('90 個情境列中，84 列通過、4 列失敗（已知缺陷 DEF-01、DEF-02、DEF-03、DEF-06）、2 列不符合規格（DEF-08 與測試觀察 Q-19）。情境 6-7 之主要情境通過，矩陣計為通過；但同一秒內刷新時未輪替（DEF-05），因此測試個案 TC_1.0-3 判為失敗。測試個案之結果判定：任一步驟失敗即為「失敗」；沒有失敗但有不符合規格之步驟為「不符合規格」；其餘為「成功」。');
  d.p('手動測試個案共 20 個（M-01～M-19、M-16b），於 2026-12-06 在本機測試環境以 Playwright 驅動瀏覽器逐案操作並截圖，帳號為測試專用之總部與分部帳號，截圖中之測試密碼已遮蔽。M-05、M-11、M-14、M-15、M-19 驗證後端規則，以 API 送出並記錄 HTTP 回應（`raw/manual-cases.json`），沒有結果畫面。第一次執行時有 7 個個案因腳本在訊息出現前即判定或選擇器錯誤而誤判，修正腳本後重新執行，產品程式沒有任何修改。');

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
  d.p('自動化單元測試以白箱方式驗證後端最小之程式單元與前端元件，確認業務規則之計算、狀態轉換與權限檢查正確，並作為修改程式時之回歸測試。策略如下：');
  d.bullets([
    '預期值只依業務規則計算（第 1.2.3 節），並在註解寫出算式，不以程式目前之行為作為預期值。',
    '被測之 Service 都是真實物件，只替換其資料存取（Repository）或外部服務；不 mock 被測物件本身。',
    '每條規則都要有邊界值、無效輸入與失敗路徑；條件組合以決策表完整列出，規則之性質以 property-based testing 隨機驗證。',
    '以覆蓋率、mutation testing 與循環複雜度度量測試強度，作為觀察指標。',
  ]);
  d.h3('測試架構對應');
  d.p('後端分為 Controller、Service 與 Repository 三層（D 文件第 5.1 節），各層與前端之測試方式如{{ref:arch}}。');
  d.table('arch', '各層之自動化測試方式', [{ h: '測試對象', w: 2.2 }, { h: '測試方式', w: 5.2 }, { h: '代表測試', w: 4 }], [
    ['Controller 與 API 權限', 'MockMvc 呼叫 31 個 Controller 之端點，驗證未登入 401、權限不足 403、分部範圍不符 403 與參數驗證', '`ControllerAccessApiTest`'],
    ['Service 業務規則', '真實 Service 物件，只替換 Repository；預期值依業務規則計算，含邊界值與決策表', '`BillTuitionFeeBoundaryTest`、`CourseAttendanceBoundaryTest`、`AuthLoginLockoutTest`、`BillNotificationDecisionTableTest`'],
    ['課程額度與流水帳', '以記憶體 fake（`BalanceFakes`）讓額度服務與流水帳服務以真實邏輯運作；以 jqwik 隨機驗證性質', '`BillUpdateBalanceSyncTest`、`CourseBalancePropertyTest`'],
    ['Repository 與資料庫', '於整合測試以真實 PostgreSQL 驗證查詢、交易與資料庫結構（第 2 章）', '`BillRulesIT`、`LiquibaseMigrationIT`'],
    ['架構規則', '以 ArchUnit 檢查分層依賴（BR-16）與每個處理方法皆有權限標註（BR-12）', '`LayeredArchitectureTest`'],
    ['前端頁面與元件', 'Vitest 與 Angular TestBed 驗證表單檢查、按鈕狀態與防止重複送出', '`student-form-page.component.spec.ts`、`payment-dashboard-page.component.spec.ts`'],
    ['前端 API 服務', '以 HttpTestingController 驗證呼叫之網址、方法與參數', '`courses-api.service.spec.ts`'],
  ], { fontSize: 18 });

  d.h3('詳細測試內容');
  d.h4('業務規則');
  d.p('B 文件中與計算、狀態及權限有關之規則整理為 16 條業務規則（BR-01～BR-16），作為計算預期值之依據，如{{ref:br}}。規則沒有寫清楚之處不自行假設，記錄於第 5.5 節之測試觀察。');
  d.table('br', '業務規則', [{ h: '編號', w: 1 }, { h: '規則', w: 8 }, { h: '對應', w: 1.6 }], [
    ['BR-01', '學費試算：小計＝Σ（老師級數單價 × 次數）；折讓＝100 ×（次數總和 − 1），次數總和 ≤ 0 時拒絕；月數＝堂數 ÷ 每週堂數 ÷ 4，每次除法都四捨五入至小數 2 位；月數折扣依月數之整數部分，未滿 3 為 1、3～5 為 0.95、6 以上為 0.9；學費＝（小計 − 折讓）× 月數 × 折扣率；雜費＝月數 × 200；每週堂數 ≤ 0 時拒絕', 'UC-01'],
    ['BR-02', '繳費單未填繳費期限時，期限預設為建立時間＋7 天', 'UC-01'],
    ['BR-03', '即將到期＝未繳費且繳費期限介於現在至現在＋3 天（含兩端）；已過期＝期限早於現在', 'UC-02、UC-15'],
    ['BR-04', '自動開單候選：續讀學生、已購時數 > 0、剩餘時數 > 0，且剩餘時數 ≤ 已購時數 × 25%；每日 22:00 執行，也可手動觸發', 'FR-7.3'],
    ['BR-05', '未繳費之繳費單不計入已購時數，確認收款後才增加；已繳費改回未繳費時扣回；繳費單異動、收款與點名時，額度與流水帳在同一交易內完成', 'UC-02、UC-04'],
    ['BR-06', '可排時數＝已購 − 已消耗 − 已預約未點名，不足即拒絕排課；編輯課程時不重複計算自己之時數；刪除課程釋放時數', 'UC-03'],
    ['BR-07', '點名時數介於 0 與課程時長之間；以秒計時可為小數小時；批次點名只要有一筆無效，整批都不寫入', 'UC-04'],
    ['BR-08', '後端：尚未通知分部之繳費單不得標記為已通知家長（回 400），已標記之舊資料仍可編輯。前端：總部之「通知分部」於已通知時停用；分部之「通知家長」於總部尚未通知分部時停用並提示；更新中之列亦停用', 'UC-15、UC-16'],
    ['BR-09', '學年轉換每個年度只能成功執行一次（手動或排程皆同）；分部帳號不能查看轉換儀表板', 'UC-05'],
    ['BR-10', '登入失敗 5 次後鎖定 15 分鐘，鎖定期間密碼正確亦拒絕；密碼以 BCrypt 儲存，舊明碼於登入成功時升級為雜湊', 'UC-06'],
    ['BR-11', '變更密碼時，新密碼長度 8～255', 'UC-06'],
    ['BR-12', '沒帶 Token、Token 無效或過期回 401；缺少權限回 403；分部範圍不符回 403；31 個 Controller 中除登入與前端路由存取外，29 個都以權限標註檢查，12 個另檢查分部範圍', '全部'],
    ['BR-13', 'Refresh Token 以 HttpOnly、SameSite=Strict Cookie 傳遞，每次刷新都輪替，舊 Refresh Token 失效；前端遇到 401 時只送一次刷新', 'UC-06'],
    ['BR-14', '所有 /api/ 請求都寫入 operation_log，密碼與 Token 欄位要遮蔽', 'NFR-09'],
    ['BR-15', '加薪規則與時薪試算之 formal 只能是「儲備」或「正式」；基本輔導費 ≥ 0', 'UC-10、UC-11'],
    ['BR-16', '後端分層為 Controller → Service → Repository（已知例外見 D 文件第 5.1 節）', 'NFR-12'],
  ], { fontSize: 18, split: true });

  d.h4('新增之單元測試');
  d.p('本次新增之後端單元測試如{{ref:unitbe}}，前端單元測試如{{ref:unitfe}}。');
  addMd(d, 'unitbe', '新增之後端單元測試', mdTable(RES, '### 新增測試檔與案例數'), { fontSize: 16, cols: [{ h: '任務', w: 1.2 }, { h: '測試類別', w: 3.6 }, { h: '案例數', w: 1 }, { h: '結果', w: 1.6 }, { h: '對應規則與內容', w: 5.2 }] });
  addMd(d, 'unitfe', '新增之前端單元測試', mdTable(RES, '### 新增測試（前端'), { fontSize: 16, cols: [{ h: '測試檔', w: 5.4 }, { h: '案例數', w: 1 }, { h: '結果', w: 1.4 }, { h: '對應規則與內容', w: 4.8 }] });

  d.h4('決策表測試');
  d.bullets([
    '**BR-08 後端**（3 個條件，2³＝8 列，8 列全數建立案例）：已通知分部 × 已標記通知家長 × 操作（標記或編輯）。只有「未通知分部且標記」與「未通知分部、未標記且編輯」回 400；「未通知分部、已標記且編輯」為舊資料，可以編輯。',
    '**BR-08 前端**（角色 × 已通知分部 × 更新中，8 列；兩個頁面各 8 列）：總部之「通知分部」在已通知或更新中停用；分部之「通知家長」在總部尚未通知分部（提示「總部尚未通知分部」）或更新中停用。',
    '**BR-09**（本年度已執行 × 手動或排程 × 總部或分部，8 列）：R1 成功；R2、R6 回 403；R3、R4 成功（排程不檢查範圍）；R5 回 400；R7、R8 不執行。',
    '**BR-04**（續讀 × 已購 > 0 × 剩餘 > 0 × 剩餘 ≤ 25%，2⁴＝16 列）如{{ref:br04}}。可建立之 12 列加上矛盾之 4 列（R04、R06、R12、R14）共 16 列＝2⁴，另加 25% 與 25.01% 兩個邊界；在真實資料庫上執行（`BillRulesIT`，第 2.3 節）。',
  ]);
  addMd(d, 'br04', 'BR-04 自動開單候選決策表', mdTable(RES, '### T-02 決策表'), { fontSize: 17, cols: [{ h: '列', w: 1.1 }, { h: '續讀', w: 0.9 }, { h: '已購＞0', w: 1.2 }, { h: '剩餘＞0', w: 1.2 }, { h: '剩餘≤25%', w: 1.6 }, { h: '建立資料（已購／剩餘）', w: 4.8 }, { h: '預期候選', w: 1.4 }] });

  d.h4('Property-based 測試');
  d.p('以 jqwik 隨機產生輸入，驗證規則之性質恆成立：');
  d.bullets(mdList(RES, '### T-03 Property-based'));

  d.h4('覆蓋率');
  addMd(d, 'cov', '程式碼覆蓋率', mdTable(RES, '### T-07 覆蓋率'), { cols: [{ h: '範圍', w: 5 }, { h: '行覆蓋', w: 2.7 }, { h: '分支覆蓋', w: 2.7 }] });
  d.p('前端另有陳述式覆蓋 29.82%（2,054／6,887）、函式覆蓋 22.51%（353／1,568）。V8 只統計測試有載入之檔案，因此分母會隨新增之測試檔變多，前後兩次之百分比不能直接比較。');
  d.p('單元與整合測試之行覆蓋都低於 20% 之模組為 Report、FrontendRouteAccess、TutorDuty、Template、TuitionFee、TutorCurriculum、Curriculum 與 Teacher（各模組數字見 `raw/jacoco-modules.csv`）。完全沒有被任何測試執行到之類別（排除 DTO、Mapper 與純資料實體）集中在收據與學費單匯出、退費及學費單價組合，這些功能不在業務規則內，建議先補規格再補測試。');

  d.h4('Mutation testing');
  d.p('以 PIT 對核心 6 個類別（AuthService、BillService、CourseService、PermissionAspect、StudentClassBalanceLedgerService、StudentCourseBalanceService）產生突變，檢驗測試是否真的檢查結果，如{{ref:pit}}。mutation score 為「殺死數 ÷ 全部突變數」，test strength 為「殺死數 ÷ 有被測試覆蓋之突變數」。');
  addMd(d, 'pit', 'Mutation testing 結果', mdTable(RES, '### T-08 Mutation testing'), { fontSize: 17, cols: [{ h: '執行', w: 3.6 }, { h: '突變數', w: 1 }, { h: '殺死', w: 0.9 }, { h: '無覆蓋', w: 1 }, { h: '存活', w: 0.9 }, { h: 'mutation score', w: 1.5 }, { h: 'test strength', w: 1.5 }] });
  d.p('mutation score 偏低主要來自 BillService 之 581 個無覆蓋突變（收據與學費單 Excel 匯出、退費、匯入歷史等不在業務規則內之功能）。第一次執行有 85 個存活突變，針對與業務規則有關者新增 11 個測試後，殺死數由 191 增加為 237。第二次仍存活之 67 個逐一分類如{{ref:survivor}}，逐列清單見 `raw/pit-survivors.tsv`。');
  addMd(d, 'survivor', '存活突變之分類與處理', mdTable(RES, '### T-08 Mutation testing', 1), { fontSize: 16, cols: [{ h: '類型', w: 1.8 }, { h: '數量', w: 0.9 }, { h: '不再處理之理由', w: 6.8 }, { h: '位置', w: 3.4 }], note: 'SCB＝StudentCourseBalanceService；Ledger＝StudentClassBalanceLedgerService。合計 19＋23＋2＋23＝67。' });

  d.h4('循環複雜度');
  addMd(d, 'cc', '循環複雜度前 10 名之方法（PMD；第 10 名並列）', mdTable(RES, '### T-09 循環複雜度'), { cols: [{ h: '#', w: 0.8 }, { h: '方法', w: 8 }, { h: '複雜度', w: 1.6 }] });
  d.p('BillService（2,304 行）有 6 個方法上榜，其中 `calculateTuitionFee` 與 `calculateTuitionFeeFor` 為同一學費規則之兩份實作。本次只報告，不重構；完整前 20 名見 `raw/pmd-cyclomatic-top20.tsv`。');

  d.h3('測試執行結果');
  d.p('自動化單元測試在測試前後之執行數如{{ref:unitrun}}：後端由 80 個增加為 591 個，前端由 44 個增加為 91 個，皆沒有失敗；略過之 4 個為缺陷 DEF-01、DEF-04、DEF-06、DEF-07 之重現測試（第 5.3 節）。');
  addMd(d, 'unitrun', '單元測試執行總覽', mdTable(RES, '### 執行總覽'), { fontSize: 17, cols: [{ h: '套件', w: 4 }, { h: '基準（T-00）', w: 2 }, { h: '第 1 階段結束', w: 2 }, { h: '最終', w: 3 }] });
  d.p('壓測 CLI 測試之 2 個失敗為既有測試在 Windows 上之問題：測試以 `C:\\…` 絕對路徑傳給 Node 之 `--import`，Node 24 之 ESM 載入器要求 file:// URL。這不是產品程式之缺陷，未修改既有測試；同一測試在 Linux 容器中 5 個全部通過。');

  // ───────────────────────── 第 2 章 整合測試計畫 ─────────────────────────
  d.h1('整合測試計畫');
  d.h2('整合測試計畫');
  d.p('本專案不採逐層由上而下或由下而上之整合，而採持續整合：每次推送都執行全部單元與整合測試。整合測試以 B 文件之補習班營運主流程泳道活動圖（{{ref:swimlane}}）為主軸，把跨使用案例之資料流串成三條流程，每條流程從 API 進入，經過商業邏輯，寫入真實之 PostgreSQL 與 Redis，最後同時檢查 API 回應與資料庫狀態，對應如{{ref:swim}}。');
  d.fig('swimlane', '補習班營運主流程泳道活動圖（取自 B 文件）', 'B04_swimlane_business_flow.png', { maxHcm: 19 });
  d.table('swim', '泳道流程與整合測試之對應', [{ h: '泳道流程', w: 2 }, { h: '串接之使用案例', w: 3 }, { h: '驗證重點', w: 4.6 }, { h: '測試編號', w: 1.6 }], [
    ['泳道 1：開單到點名', 'UC-01 → UC-02 → UC-03 → UC-04', '開單後已購時數不變；收款後增加；排課受可排時數限制；點名後已消耗與剩餘時數同步', 'IT-SW-01'],
    ['泳道 2：繳費通知', 'UC-16 → UC-17 → UC-15', '總部通知分部後分部收件匣出現通知，分部才能通知家長；流程不寄送郵件', 'IT-SW-02'],
    ['泳道 3：學年轉換', 'UC-05', '學生升一級；同年度再執行被拒；分部不能執行；排程同年度只執行一次', 'IT-SW-03'],
  ]);

  d.h2('整合測試');
  d.p('各泳道流程之整合測試個案如下。核心使用案例 UC-01～UC-05 之主要情境以 Given-When-Then 註解寫在對應之測試方法中。');
  for (const t of ITSW) {
    d.h3(`${t.id} ${t.name}`);
    itForm(d, t);
  }

  d.h2('自動化測試');
  d.h3('環境配置');
  d.p('整合測試放在 `it` 套件，以 Testcontainers 啟動 PostgreSQL 16、Redis 7 與 Mailpit（本機假郵件伺服器）容器，再啟動整個 Spring Boot 應用程式，由 failsafe 外掛在 `mvnw verify` 執行。為確保不會誤連其他資料庫，`LiquibaseMigrationIT` 先確認實際連線為測試容器，且全部 changeSet 都在本次啟動時套用於空資料庫。測試環境停用兩個排程之 cron，排程以直接呼叫排程方法驗證。');
  d.h3('測試範圍與場景分類');
  d.p('各整合測試類別之範圍如{{ref:it}}。');
  addMd(d, 'it', '整合測試類別與結果', mdTable(RES, '## 貳、整合測試'), { fontSize: 16, cols: [{ h: '任務', w: 1.8 }, { h: '測試類別', w: 2.8 }, { h: '案例', w: 0.8 }, { h: '結果', w: 1.6 }, { h: '對應規則與內容', w: 6.4 }] });
  d.h3('驗證邏輯與資料流');
  d.p('整合測試同時檢查 API 回應與資料庫狀態，以「開立繳費單並確認收款」為例，驗證步驟如{{ref:itverify}}。');
  d.table('itverify', '整合測試之驗證步驟', [{ h: '步驟', w: 1.6 }, { h: '動作', w: 4 }, { h: '驗證內容', w: 4.8 }], [
    ['1 準備', '以測試輔助類別經由 API 建立本次專屬之分部、老師、學生與帳號（隨機後綴）', '前置資料之 ID 存在'],
    ['2 執行', '以 HTTP 用戶端呼叫 POST /api/bills 開立繳費單，再修改狀態為已繳費', '取得 HTTP 回應'],
    ['3 驗證 API 回應', '檢查狀態碼與 ApiResponse 內容', '200；繳費單狀態為已繳費'],
    ['4 驗證資料庫', '以 SQL 直接查詢額度、流水帳與學生剩餘時數', '三者一致，且已購時數＝堂數 × 1.5'],
  ]);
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
  d.p('整合測試最終執行（2026-12-06）：**40 個案例、35 通過、0 失敗、5 略過**。略過之 5 個為缺陷 DEF-02、DEF-03、DEF-05、DEF-08、DEF-09 之重現測試；泳道流程 IT-SW-01～IT-SW-03 皆通過。JaCoCo 量測之整合測試行覆蓋為 44.9%（{{ref:cov}}）。');

  d.h2('復原測試');
  d.p('復原測試驗證資料庫備份與還原、快取服務中斷及後端重新啟動後，系統是否能恢復。只操作本次建立之測試容器與本機後端（停止前先確認行程與連接埠為本次啟動者）；探測用帳號為測試專用、密碼隨機，測試結束後已刪除還原用之資料庫與容器內之備份檔。');
  d.h3('備份與還原');
  d.p('依 NFR-16 演練「備份、還原到另一個資料庫、讓後端實際連上」，結果如{{ref:restore}}。本次在本機測試資料庫演練，沒有使用 NFR-16 規劃之 NAS。');
  addMd(d, 'restore', '備份與還原演練', mdTable(RES, '### 1. 備份與還原'), { fontSize: 16, cols: [{ h: '步驟', w: 2 }, { h: '指令', w: 4.2 }, { h: '耗時', w: 1.2 }, { h: '結果', w: 5 }] });
  d.p('本次 127 MB 之資料庫備份 1.2 秒、還原 2.8 秒，每日全量備份之成本很低。建議正式環境之演練亦還原到另一個資料庫並讓後端實際連上，而不只確認備份檔存在。');
  d.h3('快取服務中斷');
  d.p('後端執行中停止 Redis，再重新啟動，觀察三種請求之行為，如{{ref:redis}}。');
  addMd(d, 'redis', '後端執行中停止 Redis 之結果', mdTable(RES, '### 2. 後端執行中停止 Redis'), { fontSize: 17, cols: [{ h: '階段', w: 2.6 }, { h: '登入', w: 3 }, { h: '學生列表（資料庫查詢）', w: 3.4 }, { h: '年級選單（Redis 快取）', w: 3 }] });
  d.bullets(mdList(RES, '### 2. 後端執行中停止 Redis'));
  d.h3('後端重新啟動');
  d.p('前端已登入時重新啟動後端，觀察前端之行為，如{{ref:restart}}。後端停止期間之畫面如{{ref:fig_down}}。');
  addMd(d, 'restart', '前端已登入時重新啟動後端之結果', mdTable(RES, '### 3. 前端已登入時重新啟動後端'), { fontSize: 17, cols: [{ h: '步驟', w: 3.2 }, { h: '前端觀察', w: 6 }, { h: '結果', w: 3.2 }] });
  d.p('C2 以「把過期之 Token 放回瀏覽器儲存區」模擬，因為正常簽發之 Token 實際上不會過期（DEF-03）。');
  d.fig('fig_down', '後端停止期間重新整理學生列表', 'T19-B-backend-down.png', { dir: SHOT, maxHcm: 9, note: '畫面同時顯示「Bad Gateway」與「目前尚無學生資料」，使用者會以為資料不見（測試觀察 Q-18）。' });

  // ───────────────────────── 第 3 章 End-to-End 測試計畫 ─────────────────────────
  d.h1('End-to-End 測試計畫');
  d.h2('測試目標與工具');
  d.p('端對端測試模擬使用者在瀏覽器之操作，驗證前端畫面、後端 API 與資料庫之整合，以及總部與分部之跨角色流程。採用 Playwright，只連線本機前端（127.0.0.1:14200）與後端（127.0.0.1:18080）。系統之使用者只有總部與分部兩種角色，因此總部與分部各使用一個瀏覽器 context，驗證資料在不同角色之畫面上一致。');
  d.h2('測試情境');
  d.p('最終執行（2026-12-06，1 個 worker，未設定重試）：**38 個測試，37 通過、1 略過（DEF-06 之重現測試），0 失敗，執行 4.3 分鐘**。執行前清除測試資料庫本年度之學年轉換紀錄，因為 E2E-07 需要「本年度尚未執行」。各旅程之結果如{{ref:e2e}}；E2E-01～E2E-03 另在 firefox 與 webkit 執行，其餘旅程只在 chromium 執行。');
  addMd(d, 'e2e', '端對端測試旅程與結果', mdTable(RES, '## 參、端對端測試'), { fontSize: 16, cols: [{ h: '編號', w: 1.3 }, { h: '旅程', w: 5.6 }, { h: '對應', w: 1.6 }, { h: '測試檔', w: 2.8 }, { h: 'chromium', w: 1.5 }, { h: 'firefox', w: 1.2 }, { h: 'webkit', w: 1.2 }] });
  d.p('各旅程依業務流程歸納為 6 個測試情境，各情境之操作流程如下。');
  for (const s of E2E) {
    d.h3(`情境 ${s.key}：${s.title}`);
    d.table(`e2e_${s.key}`, `情境 ${s.key} 之操作流程（${s.uc}）`, [{ h: '步驟', w: 0.8 }, { h: '操作', w: 4.4 }, { h: '預期結果', w: 4.6 }, { h: '測試', w: 1.8 }, { h: '結果', w: 1.4 }],
      s.steps.map(([op, ex, t], i) => [String(i + 1), op, ex, t, (s.results || {})[i + 1] || '通過']), { fontSize: 18 });
  }
  d.p('列印收據與匯出檔案只驗證 API 回傳之檔案，沒有開啟系統之列印對話框；手動測試個案 M-03 另確認下載之檔名與繳費單狀態之變化（TC_4.0-6）。');

  d.h2('技術實作細節');
  d.bullets([
    '**瀏覽器 context 隔離**：總部與分部各用一個 context，Cookie 與 storage 互不干擾，同一個測試中可以切換角色。',
    '**測試帳號**：測試開始前建立 e2e- 開頭之總部與分部測試帳號，密碼隨機產生、只存在記憶體，所有旅程都從登入畫面登入。',
    '**選擇器**：使用 getByRole、getByLabel、getByPlaceholder 等使用者看得到之元素，沒有使用 CSS 位置，也沒有新增 data-testid。多數表單之標籤沒有與輸入框關聯，因此以欄位文字為錨點定位。',
    '**自動等待**：以 Playwright 之自動等待取代固定之等待時間，避免因回應時間不同而產生不穩定之測試；E2E-04 連續執行 3 次皆通過。',
    '**預期值自行計算**：E2E-02 依 BR-01 以單價自行計算學費，再與畫面之試算結果比對，不以系統之試算結果作為預期值。',
  ]);
  d.h2('相容性與無障礙');
  d.bullets(mdList(RES, '## 參、端對端測試').map((t) => t.replace('screenshots/<頁面>-1440.png', 'screenshots/頁面名稱-1440.png')));
  d.p('{{ref:fig_students1440}}與{{ref:fig_students390}}為學生列表在桌機與手機寬度之畫面。');
  d.fig('fig_students1440', '學生列表（寬度 1440 px）', 'students-1440.png', { dir: SHOT, maxHcm: 9 });
  d.fig('fig_students390', '學生列表（寬度 390 px）', 'students-390.png', { dir: SHOT, maxHcm: 11 });

  // ───────────────────────── 第 4 章 壓力測試 ─────────────────────────
  d.h1('壓力測試');
  d.h2('測試目標與策略');
  d.p('壓力測試驗證系統在多人同時操作時之回應時間與吞吐量，判定是否符合 A 文件之 NFR-01（一般操作之回應時間目標為 1 秒內）與 NFR-02（量測吞吐量與延遲），並逐級加壓找出崩潰點、瓶頸與恢復情形。指標如下：');
  d.bullets([
    '**RPS**：每秒完成之請求數，代表吞吐量。',
    '**p50／p95／p99**：50%、95%、99% 之請求在多少毫秒內完成。回應時間以百分位而非平均值判定，因為少數很慢之請求會被平均值掩蓋；NFR-01 以 p95 ≤ 1 秒判定。',
    '**錯誤率**：失敗請求之比例。',
    '**停止條件**：錯誤率 > 5% 或 p95 > 3 秒，到達時之並行數視為崩潰點。',
  ]);
  d.h2('測試環境與使用者模型');
  d.p('只對 127.0.0.1:18080 施壓。後端、PostgreSQL、Redis 與 k6 在同一台 Windows 電腦（Intel Core i7-9700KF，8 核，環境見第 5.1 節），因此數字為「單機且含壓測工具」之結果，不代表正式機器。測試用之 Token 只放在環境變數，未寫入任何檔案。測試種類如{{ref:loadtypes}}。');
  d.table('loadtypes', '壓力測試之種類', [{ h: '測試', w: 1.8 }, { h: '工具與腳本', w: 3 }, { h: '負載', w: 4 }, { h: '目的', w: 2.4 }], [
    ['唯讀壓測', '既有 `scripts/read-only-load.mjs`', '課程列表；5、10、50 並行，每級 2,000 個請求', 'NFR-02 量測'],
    ['混合負載', 'k6 2.4.0、`scripts/load/k6-mixed.js`', '80% 查詢、20% 寫入；10、25、50、100、200 並行，每級 3 分鐘，整組重複 3 次', '判定 NFR-01、找出瓶頸'],
    ['壓力測試', '同上', '400 並行，2 分鐘', '找出崩潰點與錯誤型態'],
    ['恢復測試', '同上', '停止加壓後立即以 10 並行執行 2 分鐘', '確認不需重啟即恢復'],
  ]);
  d.bullets([
    '**使用者模型**：80% 查詢、20% 寫入，每個動作後思考 1 秒；以 constant-vus 逐級施壓（VU 為虛擬使用者，即並行使用者數）。',
    '**資料筆數**：開始時學生 1,084 位、繳費單 1,037 張（其中 1,000 位學生與 1,000 張繳費單為壓測資料，一半已繳費）。寫入情境每輪新增約 4,000～7,000 張繳費單，第 1 輪結束約 8,000 張、第 3 輪結束約 16,300 張。',
    '**寫入情境只有開立繳費單**：大量並行排課時之失敗原因會是業務規則（時段衝突、時數不足）而非效能，會影響錯誤率之判讀；排課之併發正確性另由整合測試 `SchedulingConcurrencyIT` 驗證（第 2.3 節）。',
  ]);
  d.table('api', '壓測之 API', [{ h: '方法', w: 1 }, { h: 'API', w: 3.6 }, { h: '功能', w: 2.6 }, { h: '比例', w: 3.2 }], [
    ['GET', '/api/students', '學生列表（查詢）', '混合負載 30%'],
    ['GET', '/api/bills', '繳費單列表（查詢）', '混合負載 30%'],
    ['GET', '/api/course/schedule', '課表（查詢）', '混合負載 20%'],
    ['POST', '/api/bills', '開立繳費單（寫入）', '混合負載 20%（對 1,000 位壓測學生）'],
    ['GET', '/api/course?page=0&size=10', '課程列表（唯讀）', '唯讀壓測 100%'],
  ]);

  d.h2('測試報告');
  d.h3('唯讀壓測');
  d.p('以既有之唯讀壓測腳本，對課程列表每級送出 2,000 個請求，結果如{{ref:nfr02}}。NFR-02 只要求量測、沒有目標值；10 並行時吞吐量最高，50 並行時吞吐量不再增加而延遲上升，表示請求開始排隊。');
  addMd(d, 'nfr02', '唯讀壓測結果（NFR-02）', mdTable(RES, '### NFR-02 唯讀壓測'));

  d.h3('混合負載總覽');
  d.p('各級並行之 3 次平均如{{ref:t17avg}}。寫入情境使繳費單持續增加，而繳費單列表之延遲隨總筆數上升，同一級之 3 次結果差異很大，平均值會掩蓋這個趨勢，因此另列逐次結果（{{ref:t17rep}}、{{ref:fig_p95}}）；各級之端點結果與分析見第 4.3.3～4.3.7 節。');
  const avg = mdTable(RES, '### T-17 混合負載', 0);
  const rep = mdTable(RES, '### T-17 混合負載', 1);
  const ep = mdTable(RES, '### T-17 混合負載', 2);
  addMd(d, 't17avg', '混合負載各級並行之結果（3 次平均）', avg, { fontSize: 16, cols: [{ h: '並行 VU', w: 1.1 }, { h: '次數', w: 0.8 }, { h: '平均請求數', w: 1.4 }, { h: 'RPS', w: 1 }, { h: '錯誤率', w: 1 }, { h: 'p50 (ms)', w: 1.1 }, { h: 'p95 (ms)', w: 1.1 }, { h: 'p99 (ms)', w: 1.1 }, { h: '3 次 p95 範圍 (ms)', w: 1.9 }, { h: 'NFR-01', w: 1.3 }] });
  addMd(d, 't17rep', '混合負載逐次結果（RPS／整體 p95 ms；繳費單列表 p95 ms）', rep, { fontSize: 17, cols: [{ h: '並行 VU', w: 1.3 }, { h: '第 1 次（約 1,000～8,000 張）', w: 3 }, { h: '第 2 次（約 8,000～12,400 張）', w: 3 }, { h: '第 3 次（約 12,800～16,300 張）', w: 3 }] });
  d.fig('fig_p95', '混合負載各級並行之整體 p95（3 次重複）', 't17-p95-by-vus.png', { dir: path.join(RESULT_DIR, 'charts'), maxHcm: 9.5, note: '縱軸為對數刻度；張數為該次執行期間之繳費單筆數。數值取自 raw/load/t17-rep{1,2,3}-vus*.json。' });

  let curVu = '';
  const epRows = ep.body.map((r) => { if (r[0]) curVu = r[0]; return [curVu, ...r.slice(1)]; });
  for (const r of avg.body) {
    const vu = r[0];
    d.h3(`${vu} 個並行使用者`);
    const rr = rep.body.find((x) => x[0] === vu);
    d.table(`vu${vu}`, `${vu} 個並行使用者之結果`, [{ h: '指標', w: 3 }, { h: '結果', w: 7.4 }], [
      ['平均請求數／RPS／錯誤率（3 次平均）', `${r[2]}／${r[3]}／${r[4]}`],
      ['p50／p95／p99（3 次平均）', `${r[5]}／${r[6]}／${r[7]} ms`],
      ['3 次 p95 範圍', `${r[8]} ms`],
      ['逐次結果（RPS／整體 p95 ms；繳費單列表 p95 ms）', `第 1 次 ${rr[1]}　第 2 次 ${rr[2]}　第 3 次 ${rr[3]}`],
      ['NFR-01（p95 ≤ 1 秒）', r[9]],
    ], { fontSize: 18 });
    const rows = epRows.filter((x) => x[0] === vu).map((x) => {
      const name = x[1].replace(/\s+(GET|POST)\s+\S+$/, '');
      const key = Object.keys(API_OF).find((k) => name.endsWith(` ${k}`));
      return [name, key ? API_OF[key] : '', ...x.slice(2)];
    });
    d.table(`vu${vu}ep`, `${vu} 個並行使用者之各端點結果（3 次平均）`, [{ h: '端點', w: 2.4 }, { h: 'API', w: 2.8 }, { h: 'RPS', w: 1 }, { h: '錯誤率', w: 1 }, { h: 'p50 (ms)', w: 1.1 }, { h: 'p95 (ms)', w: 1.1 }, { h: 'p99 (ms)', w: 1.1 }], rows, { fontSize: 17 });
    d.p(VU_NOTE[vu]);
  }

  d.h3('400 個並行使用者（壓力測試）');
  d.p('依《AI 測試執行任務書》，自混合負載最後一級（200 並行）加倍至 400 並行執行 2 分鐘，此時繳費單約 16,300 張，結果如{{ref:t18}}。');
  addMd(d, 't18', '壓力測試結果（400 並行，2 分鐘）', mdTable(RES, '### T-18 壓力測試'), { fontSize: 16, cols: [{ h: '並行 VU', w: 2.6 }, { h: '請求數', w: 1 }, { h: 'RPS', w: 1 }, { h: '錯誤率', w: 1 }, { h: 'p50 (ms)', w: 1.2 }, { h: 'p95 (ms)', w: 1.2 }, { h: 'p99 (ms)', w: 1.2 }, { h: '停止條件', w: 2.4 }] });
  const stress = mdList(RES, '### T-18 壓力測試');
  d.bullets(stress.filter((t) => !t.startsWith('**恢復**')));
  d.h3('停止加壓後之恢復');
  d.p(stress.find((t) => t.startsWith('**恢復**')).replace(/^\*\*恢復\*\*：/, ''));

  d.h2('總結與系統極限分析');
  d.num([
    '**NFR-01 之達成範圍**：A 文件 NFR-01 之目標為「一般操作之回應時間 1 秒內」，沒有規定百分位與並行人數，本次以 p95 ≤ 1 秒判定。25 並行以下 3 次皆符合；50 並行只有資料量較少之第 1 次符合；100 並行以上皆不符合。',
    '**吞吐量上限**：吞吐量在 100 並行時最高（3 次平均 39.30 RPS；資料量最少之第 1 次 57.41 RPS），200 並行時下降，表示系統在 50～100 並行之間達到處理上限。',
    '**崩潰點**：依停止條件，第 1 次在 200 並行（p95 4,858 ms）到達，資料量增加後之第 2 次在 100 並行（p95 3,106 ms）即到達；400 並行時 p95 為 18.9 秒。',
    '**崩潰型態**：沒有 HTTP 錯誤，為排隊延遲而非拒絕服務；停止加壓後不需重啟即自行恢復。',
    '**主要瓶頸**：繳費單列表於記憶體中分頁（DEF-09），每次查詢都讀出全部繳費單與品項，查詢時間隨筆數增加並長時間占住資料庫連線；HikariCP 連線池只有 10 個連線，其他端點因而排隊。',
    '**測試環境之限制**：後端、資料庫、Redis 與 k6 在同一台電腦，k6 本身亦占用 CPU；混合負載之寫入使繳費單由約 1,000 張增加為約 16,300 張，3 次重複不是同一條件。數字代表本機之相對趨勢，不代表正式機器之容量。',
    '**正式環境尚未驗證**：本次沒有在正式機器量測，也沒有正式流量。建議修正 DEF-09 後，在與正式機器相同規格之環境重新執行混合負載測試，再判定 NFR-01 是否達成。',
  ]);

  // ───────────────────────── 第 5 章 測試總結與補充測試結果 ─────────────────────────
  d.h1('測試總結與補充測試結果');
  d.h2('測試執行摘要');
  d.h3('測試環境');
  addMd(d, 'env', '測試環境', mdTable(RES, '## 測試環境'), {
    cols: [{ h: '項目', w: 2 }, { h: '內容', w: 8.4 }],
    map: (r) => [{ '第 2 階段資料庫': '整合測試環境', '第 3 階段本機環境': '系統測試環境（本機）' }[r[0]] || r[0],
      r[1].replace(/Angular 22\.3（[^）]*）/, 'Angular 22.3（測試時之專案版本）')],
  });
  d.h3('執行結果總覽');
  d.p('各測試層級之執行結果如{{ref:overview}}。所有「略過」之測試皆為缺陷之重現測試：先以啟用狀態執行確認失敗，再加上略過標記並登錄於缺陷彙整（第 5.4 節），修正程式時移除標記即成為回歸測試。');
  d.table('overview', '各測試層級執行結果總覽', [{ h: '測試層級', w: 2.6 }, { h: '案例數', w: 1.1 }, { h: '通過', w: 1.1 }, { h: '失敗', w: 1.1 }, { h: '略過', w: 1 }, { h: '說明', w: 4.6 }], [
    ['後端單元測試', '591', '589', '0', '2', '略過為 DEF-01、DEF-04 之重現測試；測試前之既有基準為 80 個'],
    ['後端整合測試（Testcontainers）', '40', '35', '0', '5', '略過為 DEF-02、DEF-03、DEF-05、DEF-08、DEF-09 之重現測試'],
    ['前端單元測試（Vitest）', '91', '89', '0', '2', '27 個測試檔；略過為 DEF-06、DEF-07 之重現測試；既有基準為 44 個'],
    ['壓測 CLI 測試（既有）', '5', '3', '2', '0', '2 個失敗為既有測試在 Windows 之路徑問題；同一測試在 Linux 容器 5 個全部通過（第 1.2.4 節）'],
    ['端對端測試（Playwright）', '38', '37', '0', '1', '略過為 DEF-06 之重現測試；E2E-01～03 另在 firefox、webkit 執行'],
    ['手動測試個案', '20', '18', '2', '—', '2 個不符合規格：M-02（測試觀察 Q-19）、M-08（DEF-08）'],
    ['驗收矩陣情境列', '90', '84', '6', '—', '失敗 4 列為已知缺陷，不符合規格 2 列同上；涵蓋 18 個使用案例'],
    ['功能測試個案（TC_m.0-n）', String(CASES.length), String(CASES.filter((c) => c.result === '成功').length),
      String(CASES.filter((c) => c.result !== '成功').length), '—', `失敗 ${CASES.filter((c) => c.result === '失敗').length} 個、不符合規格 ${CASES.filter((c) => c.result === '不符合規格').length} 個（第 1.1 節）`],
  ]);
  d.p('各列之計數單位不同（測試方法、情境列或測試個案），不可相加。');
  d.h3('完成準則之達成情形');
  d.p('依 E 文件第 1.3.2 節之完成準則與上線條件，本次之達成情形如{{ref:gate}}。');
  d.table('gate', '完成準則與上線條件之達成情形', [{ h: '準則', w: 3 }, { h: '結果', w: 5.6 }, { h: '判定', w: 1.6 }], [
    ['前端單元測試、壓測 CLI 測試', 'Vitest 89 通過、2 略過；壓測 CLI 在 Windows 為 3 通過 2 失敗（既有測試之路徑問題），在 Linux 容器 5 個全部通過', '通過（以 Linux 容器驗證）'],
    ['前端建置', 'npm run build 成功', '通過'],
    ['前端套件弱點（high 以上）', 'npm audit：0 個弱點', '通過'],
    ['後端單元與整合測試', './mvnw -B verify：單元 591、整合 40，皆 0 失敗，BUILD SUCCESS', '通過'],
    ['核心使用案例 UC-01～UC-05 主要流程', 'IT-SW-01（UC-01～UC-04）、IT-SW-03（UC-05）與 E2E-02、E2E-03、E2E-07 皆通過', '通過'],
    ['已知缺陷之登錄與重現測試', 'DEF-01～DEF-09 皆已登錄，且皆留有以啟用狀態確認會失敗之重現測試', '通過'],
    ['覆蓋率與 mutation score（觀察指標）', '後端行覆蓋：單元 25.1%、整合 44.9%；核心 6 類別 mutation score 21.9%、test strength 78%', '不作為門檻'],
    ['上線條件：高嚴重度缺陷為 0', 'DEF-03：Access Token 與 Refresh Token 實際上不會過期', '**未達成**'],
    ['上線條件：NFR-01 回應時間', '25 並行以下符合；50 並行以上不符合（主因為 DEF-09）', '**部分達成**'],
  ]);
  d.h3('與測試計畫之差異');
  d.p('下列項目與 E 文件或《AI 測試執行任務書》之原定做法不同，皆出於環境限制或安全考量；其中替代連接埠與端對端測試帳號之建立方式，已事先經專案團隊同意：');
  d.bullets([
    '本機 5432、6379、8080、4200 埠已被其他開發中之容器占用，本機全端環境改用替代連接埠（資料庫 15432、Redis 16379、後端 18080、前端 14200），沒有停止或修改任何他人之容器。',
    '全新測試資料庫只有 Liquibase 種子帳號，不讀取其帳密。端對端測試改以本機後端本次啟動隨機產生之一次性 JWT 密鑰，簽發 10 分鐘之 Token，只用來建立 e2e- 開頭之測試帳號，之後之測試皆從登入畫面以該帳號登入。',
    '本機後端啟動時停用學年轉換排程：種子設定為每分鐘檢查、8 月 1 日自動執行，全新資料庫一啟動就會自動轉換全部學生，將無法驗證手動流程（Q-08）。排程行為改由整合測試直接呼叫排程方法驗證。',
    'Windows 與中文專案路徑使 PIT 之子行程取得亂碼類別路徑，因此 mutation testing 在 ASCII 路徑之原始碼副本執行（內容與專案相同，不含設定檔 .env）。',
    '混合負載之寫入情境只有「開立繳費單」，沒有「排課」（第 4.2 節）。',
    'CI 之後端指令由 `./mvnw -B test` 改為 `./mvnw -B verify`，因為整合測試由 failsafe 外掛在 verify 階段執行。',
  ]);
  d.h3('未執行之項目');
  addMd(d, 'notdone', '未執行之項目與理由', mdTable(RES, '## 不做的項目與理由'), { fontSize: 17, cols: [{ h: '項目', w: 3.6 }, { h: '理由', w: 7.4 }] });

  d.h2('安全測試');
  d.p('安全測試涵蓋存取控制（BR-12）、Token（BR-13）、紀錄遮蔽（BR-14）、套件弱點、網頁弱點與密鑰外洩。弱點掃描只對本機執行。結果如{{ref:sec}}。');
  addMd(d, 'sec', '安全測試項目與結果', mdTable(RES, '## 伍、安全測試'), { fontSize: 16, cols: [{ h: '項目', w: 2.6 }, { h: '方法', w: 4.4 }, { h: '結果', w: 6 }] });
  d.p('ZAP 之 9 個警告皆為 HTTP 回應標頭之設定（防點擊劫持、內容型別、內容安全政策等），前端之 Nginx 設定檔也沒有設定這些標頭，建議部署時於 Nginx 加上。後端套件弱點掃描（OWASP Dependency-Check）需要 NVD API key，本次未執行。');

  d.h2('回歸測試與持續整合');
  d.h3('回歸測試');
  d.p('回歸測試之原則為「每個缺陷先寫重現測試再修正」：(1) 依規則寫出預期值，確認測試在目前之程式上失敗；(2) 以 `@Disabled("DEF-xx …")`（前端 `it.skip`、`test.skip`）標記並登錄於缺陷彙整；(3) 修正程式時移除標記，測試通過後即成為永久之回歸測試。本次 9 個缺陷都依此留下重現測試。');
  d.p('確認重現測試會失敗之方式：後端不修改檔案，以 JUnit 參數 `-Djunit.jupiter.conditions.deactivate=\'org.junit.*DisabledCondition\'` 暫時讓 `@Disabled` 失效後執行；前端暫時把 `it.skip` 改為 `it` 執行後還原。目前之回歸測試如{{ref:regress}}。');
  addMd(d, 'regress', '現有之回歸測試', mdTable(RES, '### T-22 回歸測試原則'), { fontSize: 16, cols: [{ h: '來源', w: 3 }, { h: '缺陷', w: 4 }, { h: '回歸測試', w: 6.4 }] });
  d.h3('持續整合');
  d.p('CI 設定檔為 `.github/workflows/test.yml`：在 pull request 與推送分支時執行（推送 tag 不觸發），前端與後端兩個工作皆設定在 GitHub 代管之 ubuntu-latest 主機執行，沒有使用 self-hosted 主機，也沒有修改既有之部署設定。前端工作依序執行 `npm ci`、`npm run test:quality`、`npm run build` 與 `npm audit --omit=dev --audit-level=high`；後端工作執行 `./mvnw -B verify`。');
  d.p('本報告之 CI 結果為 2026-12-06 在本機逐步執行與 workflow 相同指令之結果（本機未安裝 act，無法模擬 GitHub 執行環境），如{{ref:ci}}；本報告未包含 GitHub Actions 之遠端執行紀錄。');
  addMd(d, 'ci', 'CI 指令之本機逐步驗證（2026-12-06）', mdTable(RES, '### T-21 CI 品質關卡'), { fontSize: 16, cols: [{ h: '步驟', w: 2 }, { h: '指令', w: 3.6 }, { h: '結果', w: 8 }] });
  d.p('本機執行時排除 `TemplateBackendApplicationTests`：它連線 localhost:5432，而本機該埠為其他人之容器；workflow 中則由一次性之 PostgreSQL 與 Redis 服務容器提供。');

  d.h2('缺陷彙整');
  d.p('缺陷依影響程度分為三級，如{{ref:sev}}。規則本身不清楚或與實作不同者，不列為缺陷，記錄於第 5.5 節之測試觀察。');
  d.table('sev', '缺陷嚴重度定義', [{ h: '嚴重度', w: 1.2 }, { h: '定義', w: 6.2 }, { h: '處理', w: 3 }], [
    ['高', '造成安全風險、帳務錯誤或資料外洩，且沒有替代作法', '上線前必須修正'],
    ['中', '功能無法依規格完成、錯誤訊息外洩內部資訊，或效能未達非功能需求', '下一版修正'],
    ['低', '例外輸入造成錯誤之回應碼、文字錯誤等，不影響主要流程', '排入待辦'],
  ]);
  d.p('本次共發現 9 個缺陷：高 1 個、中 5 個、低 3 個。本次測試未修改任何產品程式，每個缺陷都保留以啟用狀態確認會失敗之重現測試，並標記為略過，如{{ref:defsum}}。');
  const defects = mdTable(RES, '## 缺陷清單');
  d.table('defsum', '缺陷一覽', [{ h: '缺陷編號', w: 1.4 }, { h: '對應測試個案', w: 2.6 }, { h: '缺陷說明', w: 4.6 }, { h: '嚴重度', w: 1 }, { h: '處理狀態', w: 2 }], defects.body.map((r) => {
    const tcs = CASES.filter((c) => c.defs.includes(r[0])).map((c) => c.id);
    return [r[0], tcs.join('、') || DEF_SOURCE[r[0]] || '—', DEF_TITLE[r[0]], r[1], '未修正（重現測試略過）'];
  }));
  // lib 之 field() 把「數字＋句點」開頭之內容視為編號項目；以小數開頭者（如 0.333）前加零寬空格避開
  const plain = (t) => (/^\d+\.\d/.test(t) ? `\u200b${t}` : t);
  for (const r of defects.body) {
    d.h3(`${r[0]} ${DEF_TITLE[r[0]]}`);
    d.field('嚴重度', r[1].replace(/\*\*/g, ''));
    d.field('重現步驟', plain(r[2]));
    d.field('預期', plain(r[3]));
    d.field('實際', plain(r[4]));
    d.field('重現測試', r[5]);
  }

  d.landscape();
  d.h2('測試觀察與建議');
  d.p('下列為測試過程中觀察到、規則沒有明確規定或規則與實作不同之處，不列為缺陷；每項附上觀察內容與建議做法，作為後續更新 B 文件或修改程式之參考。');
  addMd(d, 'q', '測試觀察與建議', mdTable(RES, '## 規則疑義'), { fontSize: 16, head: ['編號', '項目', '觀察', '建議'], cols: [{ h: '編號', w: 1 }, { h: '項目', w: 4.4 }, { h: '觀察', w: 8.4 }, { h: '建議', w: 6 }] });
  d.portrait();

  d.h2('結論與建議');
  d.h3('結論');
  d.p(`本次在不修改產品程式之前提下，後端單元測試由 80 個增加為 591 個、前端單元測試由 44 個增加為 91 個，並新增 40 個整合測試與 38 個端對端測試；另完成壓力、安全與復原測試，並建立 CI 品質關卡之設定（以本機逐步執行相同指令驗證）。7 個功能模組之 ${CASES.length} 個測試個案涵蓋驗收測試矩陣之 90 個情境列，其中 84 列通過；業務規則 BR-01～BR-16 皆有依規則計算預期值之自動化測試。`);
  d.p('依 E 文件第 1.3.2 節之上線條件，目前**尚不符合上線條件**：高嚴重度缺陷 DEF-03（Token 實際上不會過期）尚未修正，且 NFR-01 只在 25 並行以下達成。其餘完成準則皆已達成。');
  d.h3('建議優先處理事項');
  d.num([
    '**修正 DEF-03**：Token 到期時間被加了兩次現在時間，外洩之 Token 實際上永不過期；修正後移除 `SecurityIT` 之略過標記即可驗證。',
    '**修正 DEF-09**：繳費單列表改在資料庫分頁（例如先分頁查出繳費單 ID，再抓取品項），可解決 NFR-01 在 50 並行以上不達標之主因；修正後重跑混合負載測試。',
    '**Redis 故障時之降級（Q-17）**：縮短 Redis 指令逾時，快取讀取失敗時改查資料庫，讓 Redis 故障時系統只變慢、不中斷。',
    '**錯誤訊息與帳號管理（DEF-08、Q-20、Q-23）**：帳號重複時回傳規格之訊息、不外洩資料庫結構；密碼欄位改為密碼輸入框；帳號重複改回 409 或 400。',
    '**通知家長範本（DEF-02）與學生查詢（DEF-06）**：以 Liquibase 種子家長訊息範本；學生查詢把篩選條件送到後端。',
    '**網頁安全標頭**：依 ZAP 之警告在 Nginx 加上防點擊劫持、內容型別與內容安全政策等標頭。',
    '**補規格再補測試**：收據與學費單匯出、退費、繳費單總額公式與拆課規則（Q-05）目前沒有規格，因此沒有測試；補規格後再提高 BillService 之覆蓋率與 mutation score。',
    '**後端套件弱點掃描**：申請 NVD API key 後執行 OWASP Dependency-Check，並納入 CI。',
    '**確認遠端 CI**：推送後於 GitHub Actions 確認前後端兩個工作皆通過，作為 CI 品質關卡之正式紀錄。',
  ]);
  d.h3('交付前自我檢查');
  d.p('依老師所列之七個問題，於交付前檢查本次之測試，如{{ref:self}}。');
  addMd(d, 'self', '交付前自我檢查', mdTable(RES, '## 交付前自我檢查'), { fontSize: 16, cols: [{ h: '#', w: 0.6 }, { h: '問題', w: 3.4 }, { h: '自我檢查', w: 10 }] });

  return d;
};
