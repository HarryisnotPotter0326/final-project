// 期中報告簡報（8 分鐘）：系統介紹、使用案例、完整使用案例（圖 3-1、3-3）、軟體架構、系統循序圖、補充
// 用法：NODE_PATH=<deps>/node_modules node build_deck.js <輸出.pptx>
const fs = require('fs');
const pptxgen = require('pptxgenjs');
const JSZip = require('jszip');
const { applyTheme } = require('/Users/mai0326/.claude/skills/synced/4d1ff16a-0f35-459a-af56-685d284d0512_609996a5-9215-4a0b-963d-fe5173054b8c/pptx/scripts/apply_theme.js');

const OUT = process.argv[2];
const ROOT = '/Users/mai0326/Angular_Project/向品補習班/FinalProject';
const PNG = `${ROOT}/docs/se-final-delivery/03_PlantUML/png/`;
const LOGO = `${ROOT}/src/assets/images/central-academy-logo.png`;

// 配色取自報告圖面：金褐色為核心使用案例與現成軟體之標示色
const THEME = {
  name: '中央補習班期中報告',
  headFontFace: 'Calibri',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '1F2933', lt1: 'FFFFFF', dk2: '243447', lt2: 'EEF1F4',
    accent1: 'B07A1E', accent2: '3C78B4', accent3: '3E8E55', accent4: 'C0574A', accent5: '7A5AA6', accent6: '2E8B83',
    hlink: '3C78B4', folHlink: '7A5AA6',
  },
};
const MUTED = '5B6774';
const LINE = 'D5DBE1';
const CJK = 'Microsoft JhengHei';

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333" × 7.5"
pres.title = '中央補習班內部管理系統 軟體工程期中報告';
pres.author = '中央補習班內部管理系統專案團隊';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

pres.defineSlideMaster({
  title: 'TITLE',
  background: { color: THEME.colors.dk2 },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 2.35, w: 6.2, h: 1.5, fontSize: 40, bold: true, color: C.background1, valign: 'top', margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'subtitle', type: 'body', x: 0.8, y: 3.95, w: 6.2, h: 0.9, fontSize: 20, color: C.background2, valign: 'top', margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'team', type: 'body', x: 0.8, y: 5.55, w: 6.2, h: 1.0, fontSize: 14, color: C.background2, valign: 'top', margin: 0 }, text: '' } },
  ],
});
pres.defineSlideMaster({
  title: 'CONTENT',
  background: { color: THEME.colors.lt1 },
  objects: [
    { placeholder: { options: { name: 'tag', type: 'body', x: 0.6, y: 0.32, w: 9, h: 0.34, fontSize: 13, bold: true, color: C.accent1, margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.66, w: 12.1, h: 0.72, fontSize: 30, bold: true, color: C.text1, align: 'left', valign: 'top', margin: 0 }, text: '' } },
    { text: { text: '中央補習班內部管理系統｜軟體工程期中報告', options: { x: 0.6, y: 7.03, w: 7, h: 0.3, fontSize: 10, color: MUTED, margin: 0 } } },
  ],
  slideNumber: { x: 12.2, y: 7.03, w: 0.5, h: 0.3, fontSize: 10, color: MUTED, align: 'right' },
});

// 圖框：白底細框淺陰影，圖片內縮 0.12"；回傳實際外框尺寸
function framedImage(slide, file, x, y, maxW, maxH, name) {
  const { w: pw, h: ph } = pngSize(PNG + file);
  const pad = 0.12;
  maxH = Math.min(maxH, 6.37 - y); // 圖說（0.38"）與頁尾（y 7.03）之間至少留 0.25"
  const s = Math.min((maxW - 2 * pad) / pw, (maxH - 2 * pad) / ph);
  const iw = pw * s, ih = ph * s;
  const fw = iw + 2 * pad, fh = ih + 2 * pad;
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w: fw, h: fh, rectRadius: 0.06, fill: { color: C.background1 }, line: { color: LINE, width: 0.75 },
    shadow: { type: 'outer', color: '000000', opacity: 0.12, blur: 4, offset: 1.5, angle: 90 }, objectName: `${name} 圖框`,
  });
  slide.addImage({ path: PNG + file, x: x + pad, y: y + pad, w: iw, h: ih, altText: name, objectName: name });
  return { w: fw, h: fh };
}
function caption(slide, text, x, y, w) {
  slide.addText(text, { x, y, w, h: 0.3, fontSize: 11, color: MUTED, margin: 0, isTextBox: true, objectName: `圖說 ${text.slice(0, 12)}` });
}
function numbered(slide, items, x, y, w, rowH, opts = {}) {
  items.forEach((t, i) => {
    const yy = y + i * rowH;
    const n = opts.start ? opts.start + i : i + 1;
    slide.addShape(pres.shapes.OVAL, { x, y: yy + 0.03, w: 0.32, h: 0.32, fill: { color: C.accent1 }, line: { type: 'none' }, objectName: `編號 ${n}` });
    slide.addText(String(n), { x, y: yy + 0.03, w: 0.32, h: 0.32, fontSize: 12, bold: true, color: C.background1, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
    slide.addText(t, { x: x + 0.45, y: yy, w: w - 0.45, h: rowH - 0.04, fontSize: opts.fontSize || 15, color: C.text1, valign: 'top', margin: 0, isTextBox: true, paraSpaceAfter: 0, objectName: `說明 ${n}` });
  });
}
function label(slide, text, x, y, w) {
  slide.addText(text, { x, y, w: w || 5, h: 0.32, fontSize: 15, bold: true, color: C.text2, margin: 0, isTextBox: true });
}
function runs(rows, keyColor) {
  const r = [];
  rows.forEach(([k, v], i) => {
    r.push({ text: `${k}　`, options: { bold: true, color: keyColor || C.accent1 } });
    r.push({ text: v, options: { color: C.text1, breakLine: i < rows.length - 1 } });
  });
  return r;
}

// ---------- 1 封面 ----------
pres.addSection({ title: '開場' });
let s = pres.addSlide({ masterName: 'TITLE', sectionTitle: '開場' });
s.addImage({ path: LOGO, x: 0.8, y: 0.8, w: 1.05, h: 1.05, altText: '國立中央大學校徽', objectName: '校徽' });
s.addText('中央補習班內部管理系統', { placeholder: 'title' });
s.addText('軟體工程期中報告｜使用案例、軟體架構與循序圖', { placeholder: 'subtitle' });
s.addText([
  { text: '指導教授　許智誠 教授', options: { breakLine: true } },
  { text: '組長　羅傳勛　　組員　洪緯承、陳薇珊、鄭宇涵' },
], { placeholder: 'team' });
framedImage(s, 'C07_subsystem_ots.png', 7.35, 2.25, 5.4, 3.4, '子系統切割與現成軟體架構圖');
s.addNotes('（約 10 秒）各位好，我們是中央補習班內部管理系統這組。今天先介紹系統在做什麼，再依四個重點報告：使用案例圖、兩個完整使用案例、軟體架構，以及這兩個使用案例的系統循序圖。');

// ---------- 2 系統介紹與價值 ----------
s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '開場' });
s.addText('系統介紹', { placeholder: 'tag' });
s.addText('把補習班的行政工作放進同一套系統', { placeholder: 'title' });
{
  label(s, '現況的問題（A 文件第 1.2 節）', 0.6, 1.6, 5.6);
  numbered(s, [
    '主檔散落各分部，重複輸入且不一致',
    '排課時無法即時對照學生的已繳費額度',
    '學費試算與收款靠人工，容易出錯',
    '總部與分部的繳費與通知資訊不同步',
    '每學年升級與老師時薪試算需大量人工',
  ], 0.6, 2.05, 5.6, 0.62);
  label(s, '系統以「課程額度」串起核心流程', 6.75, 1.6, 6);
  const steps = ['開單', '收款', '排課', '點名', '學年轉換'];
  steps.forEach((t, i) => {
    const bx = 6.75 + i * 1.22;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: bx, y: 2.05, w: 1.0, h: 0.55, rectRadius: 0.08, fill: { color: C.text2 }, line: { type: 'none' }, objectName: `流程 ${t}` });
    s.addText(t, { x: bx, y: 2.05, w: 1.0, h: 0.55, fontSize: 14, bold: true, color: C.background1, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
    if (i < steps.length - 1) s.addShape(pres.shapes.RIGHT_ARROW, { x: bx + 1.03, y: 2.2, w: 0.16, h: 0.25, fill: { color: C.accent1 }, line: { type: 'none' }, objectName: `箭頭 ${i + 1}` });
  });
  const vals = [
    ['單一資料來源', '總部與分部共用一套資料，依角色與分部控管能看與能改的範圍'],
    ['額度自動控管', '未繳費不能排課；點名後自動計入已消耗時數，不會超額排課'],
    ['規則交給系統', '學費試算、通知順序、學年升級與續費開單由系統依規則執行'],
  ];
  vals.forEach(([k, v], i) => {
    const vy = 2.95 + i * 1.12;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.75, y: vy, w: 5.95, h: 0.95, rectRadius: 0.08, fill: { color: C.background2 }, line: { type: 'none' }, objectName: `價值 ${k}` });
    s.addText([{ text: k, options: { bold: true, color: C.accent1, breakLine: true } }, { text: v, options: { color: C.text1 } }],
      { x: 6.95, y: vy + 0.1, w: 5.6, h: 0.8, fontSize: 14, valign: 'top', margin: 0, paraSpaceAfter: 2, isTextBox: true });
  });
  s.addText('內部系統：只供總部與分部行政人員登入，且只有加入補習班 Tailscale 網路的受信任裝置可以連線',
    { x: 0.6, y: 6.35, w: 12.1, h: 0.4, fontSize: 13, color: MUTED, margin: 0, isTextBox: true, objectName: '系統定位' });
}
s.addNotes('（約 45 秒）補習班原本用試算表、紙本和通訊軟體管理，常見五個問題：主檔散落各分部、排課時看不到學生繳了多少、學費靠人工試算、總部和分部資訊不同步、每學年升級要逐筆處理。我們的系統用一套 Web 系統把這些工作整合起來，用課程額度串起開單、收款、排課、點名到學年轉換。價值有三點：總部和分部共用同一份資料並依權限控管；未繳費不能排課、點名自動扣時數；學費、通知順序和年度作業交給系統依規則執行。');

// ---------- 3 使用案例總覽 ----------
pres.addSection({ title: '重點 1 使用案例圖' });
s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '重點 1 使用案例圖' });
s.addText('重點 1｜使用案例圖', { placeholder: 'tag' });
s.addText('33 個使用案例，分成 7 個子系統', { placeholder: 'title' });
{
  const H = 3.3, y = 1.6, gap = 0.28;
  const files = [['B01_usecase_account_master_teacher.png', 'B 圖 3-1　帳號與權限、主檔、老師（10 個）'],
    ['B02_usecase_student_course.png', 'B 圖 3-2　學生與繳費、課程（15 個）'],
    ['B03_usecase_notify_system.png', 'B 圖 3-3　通知、首頁與設定（8 個）']];
  const widths = files.map(([f]) => { const { w, h } = pngSize(PNG + f); return (H - 0.24) * (w / h) + 0.24; });
  let x = 0.6;
  files.forEach(([f, cap], i) => {
    const r = framedImage(s, f, x, y, widths[i], H, cap);
    caption(s, cap, x, y + r.h + 0.08, Math.max(r.w, 3.2));
    x += r.w + gap;
  });
  const stats = [['33', '使用案例（FR-1.1～FR-7.4）'], ['7', '子系統＝使用案例圖中的 7 個套件'], ['3', '張總覽圖，各自也是一個完整使用案例']];
  stats.forEach(([n, t], i) => {
    const sx = 0.6 + i * 4.1;
    s.addText(n, { x: sx, y: 5.55, w: 1.1, h: 0.95, fontSize: 48, bold: true, color: C.accent1, margin: 0, valign: 'middle', isTextBox: true, objectName: `數字 ${n}` });
    s.addText(t, { x: sx + 1.15, y: 5.55, w: 2.8, h: 0.95, fontSize: 15, color: C.text1, margin: 0, valign: 'middle', isTextBox: true });
  });
}
s.addNotes('（約 35 秒）系統共有 33 個使用案例，對應功能需求 FR-1.1 到 FR-7.4，依模組畫成三張總覽圖：圖 3-1 帳號權限、主檔與老師，10 個；圖 3-2 學生繳費與課程，15 個；圖 3-3 通知、首頁與系統設定，8 個。圖中的 7 個套件就是 7 個子系統。後面我們把圖 3-1 和圖 3-3 各當成一個完整的使用案例來展開。');

// ---------- 4 子系統切割 ----------
s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '重點 1 使用案例圖' });
s.addText('重點 1｜子系統切割', { placeholder: 'tag' });
s.addText('依業務領域與資料擁有者切割子系統', { placeholder: 'title' });
s.addChart(pres.charts.BAR, [{
  name: '使用案例數',
  labels: ['1.0 帳號與權限', '2.0 主檔維護', '3.0 老師管理', '4.0 學生與繳費', '5.0 課程管理', '6.0 通知與警訊', '7.0 首頁與系統設定'],
  values: [4, 3, 3, 6, 9, 4, 4],
}], {
  x: 0.6, y: 1.6, w: 5.9, h: 5.2, barDir: 'bar', catAxisOrientation: 'maxMin',
  chartColors: [THEME.colors.accent1], showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 13, dataLabelColor: THEME.colors.dk1, dataLabelFontFace: CJK,
  showTitle: true, title: '各子系統的使用案例數', titleFontSize: 14, titleColor: THEME.colors.dk1, titleFontFace: CJK,
  catAxisLabelFontSize: 13, catAxisLabelColor: THEME.colors.dk1, catAxisLabelFontFace: CJK,
  valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' }, showLegend: false, barGapWidthPct: 60,
  objectName: '各子系統使用案例數長條圖',
});
numbered(s, [
  '每個子系統對應後端 app/ 下的一組模組，也擁有自己的資料（例：學生與繳費擁有學生、繳費單與課程額度）',
  '子系統之間只透過 Service 呼叫，不直接存取其他子系統的資料表',
  '依賴集中在「4.0 學生與繳費」（課程額度）與「2.0 主檔維護」，課程管理最大是因為包含模板、排課、點名與拆課',
  '權限與分部範圍是每支 API 共用的檢查機制，不另切成子系統',
], 6.95, 1.75, 5.75, 1.25);
s.addNotes('（約 30 秒）子系統依業務領域與資料的擁有者切割。每個子系統對應後端一組模組並擁有自己的資料；子系統之間只透過 Service 呼叫；依賴集中在學生與繳費的課程額度和主檔；權限與分部範圍是每支 API 共用的機制，所以不獨立成子系統。');

// ---------- 5 泳道圖 ----------
s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '重點 1 使用案例圖' });
s.addText('重點 1｜泳道圖', { placeholder: 'tag' });
s.addText('泳道圖：從開單、收款到排課與點名', { placeholder: 'title' });
{
  const r = framedImage(s, 'B04_activity_business_flow.png', 0.6, 1.55, 6.4, 5.1, '補習班營運主流程泳道活動圖');
  caption(s, 'B 圖 3-47　補習班營運主流程泳道活動圖', 0.6, 1.55 + r.h + 0.08, 6);
  label(s, '四條泳道', 7.4, 1.65);
  ['行政人員', '系統', '系統排程', '總部管理者'].forEach((t, i) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 7.4 + i * 1.33, y: 2.05, w: 1.2, h: 0.42, rectRadius: 0.08, fill: { color: C.background2 }, line: { type: 'none' }, objectName: `泳道 ${t}` });
    s.addText(t, { x: 7.4 + i * 1.33, y: 2.05, w: 1.2, h: 0.42, fontSize: 14, color: C.text2, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  });
  label(s, '圖中的三條業務規則', 7.4, 2.85);
  numbered(s, [
    '繳費單建立後為「未繳費」，收款確認後才計入已購時數',
    '排課時可排時數不足即拒絕，須先完成開單與收款確認',
    '自動開單等排程作業由系統排程獨立觸發，不在行政人員的主流程中',
  ], 7.4, 3.3, 5.3, 1.05);
}
s.addNotes('（約 25 秒）泳道圖有行政人員、系統、系統排程與總部管理者四條泳道。重點是三條規則：繳費單建立時是未繳費，收款確認後才算已購時數；排課時可排時數不足直接拒絕；自動開單這類排程作業由系統自己觸發。');

// ---------- 6、7 完整使用案例 ----------
function fullUc(tag, title, img, imgCap, fields, steps, rowH, altExc, notes) {
  const sl = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '重點 2 完整使用案例' });
  sl.addText(tag, { placeholder: 'tag' });
  sl.addText(title, { placeholder: 'title' });
  const r = framedImage(sl, img, 0.6, 1.55, 4.7, 2.75, imgCap);
  caption(sl, imgCap, 0.6, 1.55 + r.h + 0.06, 4.7);
  sl.addText(runs(fields), { x: 0.6, y: 1.55 + r.h + 0.48, w: 4.7, h: 6.85 - (1.55 + r.h + 0.48), fontSize: 14, valign: 'top', margin: 0, paraSpaceAfter: 6, isTextBox: true, objectName: '使用案例欄位' });
  label(sl, '主要流程', 5.75, 1.55);
  numbered(sl, steps, 5.75, 1.93, 6.95, rowH, { fontSize: 14 });
  const yAlt = 1.93 + steps.length * rowH + 0.08;
  sl.addText(runs(altExc, C.accent4), { x: 5.75, y: yAlt, w: 6.95, h: 6.85 - yAlt, fontSize: 14, valign: 'top', margin: 0, paraSpaceAfter: 4, isTextBox: true, objectName: '替代與例外流程' });
  sl.addNotes(notes);
}
pres.addSection({ title: '重點 2 完整使用案例' });
fullUc('重點 2｜完整使用案例（B 圖 3-1）', '建立帳號與營運基礎資料', 'B01_usecase_account_master_teacher.png', 'B 圖 3-1 使用案例圖；規格見 B 表 3-6',
  [['角色', '總部管理者（步驟 1～4）、行政人員（5～7）'], ['前置', '總部管理者帳號與角色權限已設定'], ['後置', '分部、帳號、學費單價、主檔與老師建立完成，可開始學生建檔、開單與排課']],
  ['總部登入：驗證帳密、簽發 JWT，依角色載入頁面', '總部新增分部，寫入分部階層', '總部新增助理帳號，指定角色與分部（BCrypt 雜湊）', '總部建立學費版本並維護單價（學費工作底稿）',
    '行政人員維護學校、科目與年級', '行政人員新增老師（身分證字號不可重複）', '行政人員試算單堂時薪（基本費＋加薪規則）'], 0.5,
  [['替代', '1a Token 過期自動更新後重送｜4a 同時維護加薪規則'], ['例外', '1b 帳密錯誤 401，15 分鐘內失敗 5 次鎖定｜2a 未指定上層分部 400、越權 403｜6a 身分證字號重複 400']],
  '（約 50 秒）第一個完整使用案例是圖 3-1：建立帳號與營運基礎資料。前四步由總部管理者執行：登入後系統驗證帳密、簽發 JWT 並依角色載入頁面；新增分部時寫入分部階層；新增助理帳號並指定角色與分部，密碼以 BCrypt 雜湊；再建立學費版本並維護單價。後三步由行政人員維護學校科目年級、新增老師、試算單堂時薪。例外流程包含帳密錯誤與鎖定、建立分部越權，以及老師身分證字號重複。完成後才能開始學生建檔、開單與排課。');
fullUc('重點 2｜完整使用案例（B 圖 3-3）', '繳費通知與年度作業', 'B03_usecase_notify_system.png', 'B 圖 3-3 使用案例圖；規格見 B 表 3-7',
  [['角色', '總部管理者、分部行政人員（次要：系統排程）'], ['前置', '已有繳費單；轉換時間與自動開單設定已保存'], ['後置', '通知狀態依序更新；年級升級留有紀錄；續費繳費單已建立']],
  ['首頁顯示本月收入、新進學生與 12 個月趨勢', '總部於儀表板篩選未繳費、即將到期、已到期', '總部勾選繳費單，投遞給所屬分部', '分部於收件匣查看總部的通知',
    '分部通知家長後，標記為已通知家長', '總部設定學年轉換時間', '必要時總部手動執行學年轉換', '系統排程每日自動開立續費繳費單', '系統排程到期時自動執行學年轉換'], 0.42,
  [['替代', '8a 自動開單未啟用則不建立｜9a 未到時間或本年度已執行則不執行'], ['例外', '3a 非總部投遞 403｜5a 尚未通知分部 400｜7b 本年度已執行 400｜8b 已有未繳費單則略過']],
  '（約 50 秒）第二個完整使用案例是圖 3-3：繳費通知與年度作業。總部登入後首頁顯示本月收入與趨勢，再到繳費儀表板篩選未繳費、即將到期的繳費單，勾選後投遞給分部；分部在收件匣看到通知，聯絡家長後標記已通知家長。年度作業方面，總部設定學年轉換時間，必要時手動執行；系統排程則每天自動開立續費繳費單，並在到期時自動執行學年轉換。例外包含非總部不能投遞、還沒通知分部不能通知家長，以及同一年度不能重複轉換。');

// ---------- 8 軟體架構 ----------
pres.addSection({ title: '重點 3 軟體架構' });
s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '重點 3 軟體架構' });
s.addText('重點 3｜軟體架構', { placeholder: 'tag' });
s.addText('由使用案例圖推出子系統，再接上現成軟體', { placeholder: 'title' });
{
  const r = framedImage(s, 'C07_subsystem_ots.png', 0.6, 1.55, 8.75, 5.05, '子系統切割與現成軟體架構圖');
  caption(s, 'C 圖 2-2　子系統切割與現成軟體架構圖（淡黃色＝現成軟體）', 0.6, 1.55 + r.h + 0.08, 8.5);
  label(s, '現成軟體（off-the-shelf）', 9.75, 1.55, 3.0);
  const ots = [['前端', 'PrimeNG 21'], ['網路', 'Tailscale、Nginx'], ['安全', 'Spring Security＋jjwt'], ['資料存取', 'Spring Data JPA／Hibernate'],
    ['報表', 'Apache POI'], ['資料庫', 'PostgreSQL 16＋Liquibase'], ['快取', 'Redis 7'], ['備份', 'NAS × 2']];
  s.addText(runs(ots), { x: 9.75, y: 1.95, w: 3.0, h: 4.6, fontSize: 14, valign: 'top', margin: 0, paraSpaceAfter: 9, isTextBox: true, objectName: '現成軟體清單' });
}
s.addNotes('（約 50 秒）架構圖是對著使用案例圖畫出來的：使用案例圖的 7 個套件就是後端的 7 個子系統。前端是 Angular，透過 Nginx 反向代理呼叫後端 API，每支 API 先經過權限與分部範圍的共用檢查。淡黃色是現成軟體：PrimeNG、Tailscale 只讓受信任裝置連線、Nginx、Spring Security 加 JWT、JPA、Apache POI 產生 Excel、PostgreSQL 配合 Liquibase、Redis 做快取與 Refresh Token，以及兩台 NAS 做每日備份。');

// ---------- 9、10 系統循序圖 ----------
pres.addSection({ title: '重點 4 系統循序圖' });
function ssdSlide(tag, title, imgs, steps, notes) {
  const sl = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '重點 4 系統循序圖' });
  sl.addText(tag, { placeholder: 'tag' });
  sl.addText(title, { placeholder: 'title' });
  let x = 0.6;
  imgs.forEach(([file, cap]) => {
    const r = framedImage(sl, file, x, 1.55, 3.2, 5.05, cap);
    caption(sl, cap, x, 1.55 + r.h + 0.08, r.w + 0.2);
    x += r.w + 0.25;
  });
  x += 0.15;
  label(sl, '每一步怎麼實作（API → Service → 資料表）', x, 1.55, 12.73 - x);
  numbered(sl, steps, x, 1.98, 12.73 - x, (6.85 - 1.98) / steps.length, { fontSize: 14 });
  sl.addNotes(notes);
}
ssdSlide('重點 4｜系統循序圖（B 圖 3-1）', '建立帳號與營運基礎資料怎麼實作', [
  ['B53_ssd_fig31a_account.png', 'B 圖 3-57（一）登入、分部與帳號'],
  ['B54_ssd_fig31b_master_teacher.png', 'B 圖 3-58（二）學費、主檔與老師'],
], [
  '登入：AuthService.login 先查 Redis 是否鎖定，PasswordHasher 比對後簽發 JWT',
  '分部：DeptService.create 檢查上層分部，createClosure 寫入 dept_closure',
  '帳號：UserService.create 雜湊密碼，寫入 user 與 user_role_dept',
  '學費與主檔：TuitionFeeVersionService 複製單價；School／Subject／GradeService 建檔',
  '老師與時薪：TeacherService 檢查身分證字號；HourlyWageService 計算時薪',
], '（約 45 秒）這是圖 3-1 的系統循序圖，分兩段，分道依序是前端頁面、HTTP 客戶端、API 路由、權限與分部範圍、服務層和資料庫，每道都標了實際的檔名。登入時 AuthService 先查 Redis 是否被鎖定，用 PasswordHasher 比對 BCrypt 雜湊後簽發 JWT；建立分部時 DeptService 檢查上層分部，並寫入分部階層表；建立帳號時 UserService 雜湊密碼並寫入使用者、角色、分部的指派；後面是學費、主檔、老師與時薪試算。每支 API 都先經過權限與分部範圍檢查。');
ssdSlide('重點 4｜系統循序圖（B 圖 3-3）', '繳費通知與年度作業怎麼實作', [
  ['B57_ssd_fig33a_notification.png', 'B 圖 3-61（一）統計與繳費通知'],
  ['B58_ssd_fig33b_settings_scheduler.png', 'B 圖 3-62（二）學年轉換與排程'],
], [
  '首頁：StatisticService.get 依可管理分部統計 bill 與 student',
  '通知分部：BillDepartmentNotificationService.deliver，非總部回 403，寫入通知並標記已通知分部',
  '通知家長：markParentMessageSent 先檢查 requireBranchNotified，未通知分部回 400',
  '學年轉換：SemesterTransferService 限總部操作，同一年度只能執行一次',
  '排程：BillAutoAddScheduler（每日 22:00）與 SemesterTransferScheduler（每分鐘）呼叫同一套 Service',
], '（約 45 秒）圖 3-3 的系統循序圖也分兩段。首頁由 StatisticService 依可管理分部統計；通知分部由 BillDepartmentNotificationService 處理，只有總部能投遞，成功後寫入通知並標記已通知分部；通知家長前會先檢查是否已通知分部，否則回 400。學年轉換限總部操作，同一年度只能執行一次。兩個系統排程分別每天和每分鐘觸發，但都是呼叫同一套 Service，不會在排程裡另外寫一套規則。');

// ---------- 11 補充：業務物件、MVC 與設計模式 ----------
pres.addSection({ title: '補充' });
s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: '補充' });
s.addText('補充｜Business Object、MVC 與設計模式', { placeholder: 'tag' });
s.addText('MVC 分層與程式中用到的設計模式', { placeholder: 'title' });
{
  const r = framedImage(s, 'C01_component_architecture.png', 0.6, 1.55, 3.6, 5.05, '系統元件架構圖');
  caption(s, 'C 圖 2-1　系統元件架構圖', 0.6, 1.55 + r.h + 0.08, 3.6);
  const x0 = 0.6 + r.w + 0.45, W = 12.73 - x0;
  const mvc = [['View', 'Angular 元件＋範本（36 個頁面）'], ['Controller', 'Spring @RestController（32 個）'], ['Model（業務物件）', 'Service＋41 個 JPA Entity／DTO']];
  const mw = (W - 0.4) / 3;
  mvc.forEach(([k, v], i) => {
    const mx = x0 + i * (mw + 0.2);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: mx, y: 1.6, w: mw, h: 1.1, rectRadius: 0.08, fill: { color: C.text2 }, line: { type: 'none' }, objectName: `MVC ${k}` });
    s.addText([{ text: k, options: { bold: true, color: C.accent1, breakLine: true } }, { text: v, options: { color: C.background1 } }],
      { x: mx + 0.18, y: 1.68, w: mw - 0.36, h: 0.95, fontSize: 14, valign: 'top', margin: 0, paraSpaceAfter: 2, isTextBox: true });
  });
  const pats = [['Repository', 'Spring Data JPA，38 個 Repository'], ['Specification', '組合動態查詢條件，19 個 Repository 支援'],
    ['DTO＋Mapper', 'MapStruct 轉換請求、實體與回應，24 個'], ['AOP（註記＋切面）', '@RequirePermission、@DeptRequire 集中檢查'],
    ['責任鏈（Filter／Interceptor）', 'JWT 與操作紀錄 Filter；Angular authInterceptor'], ['依賴注入', 'Spring 建構子注入、Angular inject()']];
  const pw = (W - 0.3) / 2;
  pats.forEach(([k, v], i) => {
    const px = x0 + (i % 2) * (pw + 0.3), py = 2.98 + Math.floor(i / 2) * 1.25;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: px, y: py, w: pw, h: 1.05, rectRadius: 0.08, fill: { color: C.background2 }, line: { type: 'none' }, objectName: `模式 ${k}` });
    s.addText([{ text: k, options: { bold: true, color: C.text2, breakLine: true } }, { text: v, options: { color: C.text1 } }],
      { x: px + 0.18, y: py + 0.1, w: pw - 0.36, h: 0.88, fontSize: 14, valign: 'top', margin: 0, paraSpaceAfter: 2, isTextBox: true });
  });
}
s.addNotes('（約 35 秒，時間不足可略過）補充 MVC 與設計模式：View 是 Angular 元件與範本，Controller 是 Spring 的 RestController，Model 是 Service 加上 41 個 JPA Entity，也就是我們的業務物件。程式實際用到 Repository、Specification、DTO 加 MapStruct、權限與分部範圍的註記加切面、Filter 與攔截器的責任鏈，以及依賴注入。以上是我們的報告，謝謝。');

// ---------- 輸出、套用佈景主題、設定中文字型 ----------
(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  const zip = await JSZip.loadAsync(fs.readFileSync(OUT));
  const themes = Object.keys(zip.files).filter((n) => /^ppt\/theme\/theme\d+\.xml$/.test(n));
  for (const n of themes) {
    let x = await zip.file(n).async('string');
    x = x.replace(/<a:ea typeface="[^"]*"\s*\/>/g, `<a:ea typeface="${CJK}"/>`);
    zip.file(n, x);
  }
  // 只保留檔案項目（資料夾項目會讓雲端協作開啟失敗）
  const out = new JSZip();
  for (const [n, f] of Object.entries(zip.files)) if (!f.dir) out.file(n, await f.async('nodebuffer'), { createFolders: false });
  fs.writeFileSync(OUT, await out.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log('written', OUT, 'themes', themes.length);
})().catch((e) => { console.error(e); process.exit(1); });
