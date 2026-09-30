import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const outDir = path.resolve('docs/project-management');
const outFile = path.join(outDir, '向品補習班管理系統_軟體專案管理規劃文件.docx');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'xiangpin-pmp-'));
fs.mkdirSync(path.join(work, '_rels'), { recursive: true });
fs.mkdirSync(path.join(work, 'word', '_rels'), { recursive: true });
fs.mkdirSync(path.join(work, 'docProps'), { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const r = (text, opts = {}) => {
  const { bold = false, size = 22, color = '000000', font = 'Microsoft JhengHei' } = opts;
  return `<w:r><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos" w:eastAsia="${font}"/><w:color w:val="${color}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/>${bold ? '<w:b/><w:bCs/>' : ''}</w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
};
const p = (text = '', opts = {}) => {
  const { style, align, before = 0, after = 120, keep = false, bold = false, size = 22, color = '000000', pageBreak = false } = opts;
  const pPr = `<w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${align ? `<w:jc w:val="${align}"/>` : ''}<w:spacing w:before="${before}" w:after="${after}" w:line="330" w:lineRule="auto"/>${keep ? '<w:keepNext/>' : ''}${pageBreak ? '<w:pageBreakBefore/>' : ''}</w:pPr>`;
  return `<w:p>${pPr}${text ? r(text, { bold, size, color }) : ''}</w:p>`;
};
const bullet = (text, level = 0) => `<w:p><w:pPr><w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="1"/></w:numPr><w:spacing w:after="70" w:line="320" w:lineRule="auto"/></w:pPr>${r(text)}</w:p>`;
const cell = (text, width, header = false, align = 'left') => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/><w:shd w:fill="${header ? '1F4E78' : 'FFFFFF'}"/><w:vAlign w:val="center"/><w:tcMar><w:top w:w="90" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar></w:tcPr><w:p><w:pPr><w:jc w:val="${align}"/><w:spacing w:after="0" w:line="280" w:lineRule="auto"/></w:pPr>${r(text, { bold: header, size: header ? 19 : 18, color: header ? 'FFFFFF' : '000000' })}</w:p></w:tc>`;
const table = (headers, rows, widths, aligns = []) => {
  const border = '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="D9D9D9"/><w:left w:val="single" w:sz="4" w:color="D9D9D9"/><w:bottom w:val="single" w:sz="4" w:color="D9D9D9"/><w:right w:val="single" w:sz="4" w:color="D9D9D9"/><w:insideH w:val="single" w:sz="4" w:color="D9D9D9"/><w:insideV w:val="single" w:sz="4" w:color="D9D9D9"/></w:tblBorders>';
  const row = (items, head = false) => `<w:tr>${items.map((x, i) => cell(x, widths[i], head, aligns[i] || 'left')).join('')}</w:tr>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/>${border}<w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${row(headers, true)}${rows.map(x => row(x)).join('')}</w:tbl>${p('', { after: 120 })}`;
};
const h1 = (t, pageBreak = false) => p(t, { style: 'Heading1', keep: true, pageBreak });
const h2 = (t) => p(t, { style: 'Heading2', keep: true });

const body = [];
body.push(p('向品補習班管理系統', { style: 'Title', align: 'center', before: 1200, after: 220 }));
body.push(p('軟體專案管理規劃文件', { style: 'Subtitle', align: 'center', after: 700 }));
body.push(table(['文件欄位', '內容'], [
  ['文件編號', 'XP PM 001'], ['版本', '1.0'], ['文件狀態', '初版 可供期中檢核使用'],
  ['編製日期', '2026 年 9 月 24 日'], ['專案團隊', '請填入組名與組員'], ['指導教師', '請填入教師姓名'],
], [2100, 6200], ['center', 'left']));
body.push(p('本文件依現有程式碼與儲存庫紀錄編製，作為本學期開發、文件、測試與成果交付的管理基準。人員姓名、正式課程日期與核准簽章尚未提供，因此保留為待填欄位；相對週次可直接套用於課程進度。', { after: 260 }));
body.push(p('文件核准', { style: 'Heading2', keep: true }));
body.push(table(['角色', '姓名', '簽章', '日期'], [['專案負責人', '待填', '', ''], ['文件審查者', '待填', '', ''], ['指導教師', '待填', '', '']], [1800, 2300, 2300, 1900], ['center','center','center','center']));
body.push(h1('文件控制', true));
body.push(h2('版本紀錄'));
body.push(table(['版本', '日期', '編製者', '變更摘要'], [['0.1', '2026 09 24', 'AI 協作草稿', '依現有系統與教師要求建立管理架構'], ['1.0', '待填', '專案團隊', '完成組員審查與教師意見修訂']], [1100, 1700, 1900, 3600], ['center','center','center','left']));
body.push(h2('文件用途與讀者'));
body.push(p('本文件定義向品補習班管理系統的管理方法、交付範圍、時程、責任、品質門檻與控制程序。主要讀者為專案組員、指導教師與助教。團隊應以本文件追蹤每週進度，並在範圍、時程或品質基準發生重大變更時更新版本。'));
body.push(h2('基準資料來源'));
body.push(bullet('前端路由、頁面元件、API 服務與共用安全模組。'));
body.push(bullet('後端 Spring Boot 應用、JPA 實體、控制器、服務、測試與資料庫設定。'));
body.push(bullet('Git 提交紀錄、既有安全與邏輯稽核文件，以及教師提供的期中與期末要求。'));

body.push(h1('專案概述'));
body.push(h2('背景與問題'));
body.push(p('補習班日常作業涉及學生基本資料、教師與助理、課程排程、到課紀錄、學費版本、繳費單與退費、跨期資料移轉及權限控管。若以分散試算表或人工方式處理，資料容易重複，課程與帳務狀態也難以一致追蹤。本專案以單一 Web 系統整合這些工作，讓授權人員能依角色維護資料並完成可追溯的業務流程。'));
body.push(h2('專案目標'));
body.push(table(['編號', '目標', '可驗證指標'], [
  ['O1', '建立完整的資料維護介面', '核心主檔具查詢 新增 檢視 修改功能，刪除或停用依業務規則控制'],
  ['O2', '完成具實質意義的業務流程', '可完成課程排程 學生選課 學費計算 繳費與退費 學期移轉'],
  ['O3', '維持存取安全與可追溯性', '受保護頁面需登入，前後端依權限限制，重要操作保留紀錄'],
  ['O4', '建立可重複的品質驗證方式', '前後端建置成功，關鍵商業規則有自動化測試，期末完成壓力測試報告'],
  ['O5', '交付完整軟體工程文件', '完成 a 至 g 文件並保持文件與實作一致'],
], [900, 3000, 4400], ['center','left','left']));
body.push(h2('現況規模快照'));
body.push(p('截至 2026 年 9 月 24 日，程式庫靜態盤點可辨識 42 個 JPA 實體、32 個 REST 控制器、36 個後端服務、63 個前端元件、9 個前端測試檔與 11 個後端測試檔。這些數字是管理用快照，之後以版本標籤或提交編號重新盤點。'));

body.push(h1('專案範圍'));
body.push(h2('納入範圍'));
body.push(table(['工作領域', '主要內容', '代表性成果'], [
  ['身分與權限', '登入 忘記密碼 使用者 角色 群組 權限 部門範圍', 'JWT 驗證 路由保護 後端授權'],
  ['人員與主檔', '學生 教師 助理 學校 年級 科目 部門 教學方式', '主檔 CRUD 查詢與驗證'],
  ['課程作業', '課程模板 課程排程 師生關聯 到課與值班', '建立課程 安排時段 維護出缺勤'],
  ['學費與帳務', '學費版本 工作底稿 繳費單 明細 退費 歷史匯入', '費用計算 開單 收退費與報表'],
  ['跨期與統計', '學期移轉 餘額台帳 儀表板 統計', '期別資料延續與管理資訊'],
  ['工程交付', '部署設定 測試 文件 AI 使用紀錄 Demo', '可建置系統 a 至 g 文件與影片連結'],
], [1700, 3500, 3100], ['center','left','left']));
body.push(h2('不納入範圍'));
body.push(bullet('正式金流閘道與銀行自動對帳，除非後續經變更程序核准。'));
body.push(bullet('原生 iOS 或 Android 應用程式。'));
body.push(bullet('大規模正式營運資料遷移與全天候維運服務。'));
body.push(bullet('教師尚未要求的外部系統整合，例如政府或第三方教務平台。'));
body.push(h2('主要限制與假設'));
body.push(bullet('期中第 12 週須展示可運作系統及文件 a b c d 與部分 g。'));
body.push(bullet('期末須補齊 e f g，說明測試後改進與文件差異，並提供 YouTube Demo 連結。'));
body.push(bullet('團隊使用既有 Angular 21 前端與 Spring Boot 4 後端，不在學期中任意更換核心技術。'));
body.push(bullet('正式日期與個人責任由團隊在課程行事曆及組員名單確認後補入。'));

body.push(h1('利害關係人與治理'));
body.push(table(['利害關係人', '關注事項', '參與方式'], [
  ['指導教師與助教', '是否符合評分要求 軟體工程品質 AI 成熟度', '里程碑審查 期中與期末評分'],
  ['專案負責人', '範圍 時程 整合風險 文件一致性', '每週規劃 整合與決策'],
  ['開發組員', '清楚需求 可測試介面 穩定開發流程', '分析 設計 程式 測試與審查'],
  ['補習班管理者', '資料正確 權限清楚 日常流程可操作', '需求確認 驗收情境與回饋'],
  ['教師 助理及行政使用者', '操作效率 查詢結果正確', '情境測試與可用性回饋'],
  ['學生與家長', '個資安全 帳務與課程資訊正確', '不直接操作管理端，以業務規則代表需求'],
], [1800, 3500, 3000], ['center','left','left']));
body.push(h2('決策層級'));
body.push(p('日常技術決策由負責該模組的組員提出並經至少一名同儕審查。跨模組介面、資料模型、安全規則或超過一週工作量的變更，由專案負責人召集團隊決議。影響評分範圍或里程碑的變更，應取得指導教師或助教確認並留下紀錄。'));

body.push(h1('開發生命週期與工作分解'));
body.push(h2('執行方法'));
body.push(p('本專案採增量式開發。團隊以一至兩週為一個短週期，完成需求釐清、設計、實作、測試與審查，再將可運作增量整合至主分支。期中前以核心端到端流程為優先；期中後以測試、壓力驗證、安全檢查、重構及文件一致性為主。'));
body.push(h2('工作分解結構'));
body.push(table(['WBS', '工作包', '主要產出', '完成條件'], [
  ['1', '專案管理', '計畫 週報 風險與變更紀錄', '每週更新並可追溯'],
  ['2', '需求分析', '需求文件 Use Case Glossary 驗收準則', '需求與流程一致並通過審查'],
  ['3', '架構與物件設計', '架構圖 資料模型 類別與循序設計', '可對應實作且無重大矛盾'],
  ['4', '前端開發', '頁面 共用元件 路由 權限與 API 串接', '建置成功且關鍵流程可操作'],
  ['5', '後端開發', 'API 商業規則 資料存取 安全與稽核', '測試通過且錯誤處理一致'],
  ['6', '整合與資料', '前後端整合 種子資料 匯入與部署設定', '可在指定環境重現'],
  ['7', '驗證與改善', '測試個案 報告 壓力測試 Review 重構', '缺陷有紀錄且達品質門檻'],
  ['8', '成果交付', 'a 至 g 文件 簡報 Demo 影片與連結', '繳交清單逐項確認'],
], [800, 2000, 3000, 2500], ['center','left','left','left']));

body.push(h1('時程與里程碑'));
body.push(p('下表以課程週次建立基準。正式日期由團隊依校曆補入；若目前實作進度領先，可將既有成果視為提前完成，但仍須補齊審查與證據。'));
body.push(table(['週次', '重點工作', '里程碑與證據'], [
  ['第 1 至 2 週', '組隊 題目確認 範圍與儲存庫建立', '專案章程 範圍初稿 開發環境可啟動'],
  ['第 3 至 4 週', '需求訪談 Use Case Glossary 資料盤點', '需求基準 v1'],
  ['第 5 至 6 週', '架構 資料庫 物件設計與核心 API', '設計基準 v1 主要資料表可操作'],
  ['第 7 至 9 週', '學生 教師 課程與帳務核心流程', '至少一條核心流程端到端可運作'],
  ['第 10 至 11 週', '整合 修正 權限檢查 a 至 d 文件定稿', '期中候選版本與八分鐘簡報'],
  ['第 12 週', '期中檢核', '展示完整可運作系統 a b c d 與部分 g'],
  ['第 13 至 14 週', '測試計畫 自動化測試 缺陷修正', '文件 e 測試個案與執行紀錄'],
  ['第 15 至 16 週', '壓力測試 Code Review 安全檢查 重構', '改善前後證據與效能結果'],
  ['期末前兩週', '文件一致性檢查 Demo 錄製 簡報演練', 'a 至 g 完整文件與 YouTube 連結'],
  ['期末週', '結案報告與封存', '最終標籤 原始碼 文件 報告與影片'],
], [1500, 3600, 3200], ['center','left','left']));
body.push(h2('關鍵里程碑'));
body.push(table(['代碼', '里程碑', '退出條件'], [
  ['M1', '需求與設計基準', 'a b c d 已審查，需求可追溯至設計'],
  ['M2', '期中候選版本', '核心流程可展示，建置成功，無阻斷型缺陷'],
  ['M3', '測試完成', '計畫內個案已執行，缺陷有處置，壓力測試可重現'],
  ['M4', '結案基準', '文件 程式 測試報告與 Demo 連結齊全且版本一致'],
], [1100, 2600, 4600], ['center','left','left']));

body.push(h1('團隊組織與責任'));
body.push(h2('角色配置'));
body.push(table(['角色', '主要責任', '建議人選'], [
  ['專案負責人', '範圍 時程 協調 風險與最終整合', '待填'],
  ['需求與文件負責人', '需求訪談 文件基準 追溯與簡報', '待填'],
  ['前端負責人', 'Angular 頁面 共用元件 串接與前端測試', '待填'],
  ['後端與資料負責人', 'Spring Boot API 商業規則 資料庫與安全', '待填'],
  ['測試與品質負責人', '測試計畫 自動化 壓力測試 缺陷與報告', '待填'],
], [2100, 4300, 1900], ['center','left','center']));
body.push(p('若組員人數少於角色數，一人可兼任多角；但自己完成的高風險變更仍應由另一人審查。'));
body.push(h2('RACI 矩陣'));
body.push(table(['交付項目', '專案負責人', '需求文件', '前端', '後端', '測試品質'], [
  ['專案計畫與進度', 'A R', 'C', 'I', 'I', 'C'], ['需求與 Use Case', 'A', 'R', 'C', 'C', 'C'],
  ['架構與資料模型', 'A', 'C', 'C', 'R', 'C'], ['前端功能', 'A', 'C', 'R', 'C', 'C'],
  ['後端與資料庫', 'A', 'C', 'C', 'R', 'C'], ['測試與缺陷管理', 'A', 'C', 'C', 'C', 'R'],
  ['期中期末交付', 'A R', 'R', 'C', 'C', 'R'],
], [1900, 1400, 1300, 1200, 1200, 1300], ['left','center','center','center','center','center']));
body.push(p('R 為執行者，A 為最終負責者，C 為諮詢者，I 為知會者。'));

body.push(h1('品質管理'));
body.push(h2('品質目標與門檻'));
body.push(table(['品質面向', '門檻', '驗證方式'], [
  ['可建置性', '前端 production build 與後端 package 成功', 'npm run build 與 Maven Wrapper'],
  ['正確性', '核心流程測試通過，阻斷型與重大缺陷為零', '自動化測試與人工驗收'],
  ['安全性', '未登入不可進入業務頁面，權限檢查前後端一致', '權限矩陣 負向測試與安全審查'],
  ['可維護性', '頁面與服務職責清楚，重複邏輯受控', '同儕 Code Review 與重構紀錄'],
  ['效能', '壓力情境與可接受門檻在測試計畫中明訂', '固定環境與工具重複執行'],
  ['文件一致性', 'a 至 g 與指定提交或版本標籤一致', '交付前交叉檢查'],
], [1800, 3700, 2800], ['center','left','left']));
body.push(h2('審查與完成定義'));
body.push(bullet('需求具有來源、驗收條件與優先序，且能追溯至設計、程式或測試。'));
body.push(bullet('程式變更可成功建置，相關測試通過，錯誤與邊界情況已有處理。'));
body.push(bullet('高風險功能，包括登入、權限、帳務與資料移轉，至少完成一次同儕審查。'));
body.push(bullet('使用者介面可完成目標流程，無阻斷操作的顯示或驗證問題。'));
body.push(bullet('文件、截圖、測試證據與程式版本相符。'));

body.push(h1('溝通與進度控制'));
body.push(table(['活動', '頻率', '參與者', '輸出'], [
  ['短會或文字同步', '每週至少兩次', '全體組員', '完成事項 阻礙 下一步'],
  ['週進度檢查', '每週一次', '全體組員', 'WBS 進度 風險 缺陷與決策'],
  ['版本審查', '每個可展示增量', '開發者與審查者', 'Review 意見與修正紀錄'],
  ['里程碑演練', '期中期末前一週', '全體組員', '八分鐘簡報與 Demo 腳本'],
  ['教師或助教確認', '重大範圍疑義時', '專案負責人及教師助教', '確認紀錄與後續行動'],
], [1900, 1600, 2200, 2600], ['center','center','left','left']));
body.push(h2('進度衡量'));
body.push(p('每項工作只能在成果可檢查時列為完成。團隊每週比較計畫與實際完成項目，記錄落後原因、影響及補救措施。若關鍵路徑工作落後一週，或預估會影響期中或期末里程碑，應立即列入風險或變更紀錄。'));

body.push(h1('風險管理'));
body.push(p('風險機率與影響各分低 中 高。負責人每週檢查狀態；發生後則轉為議題並指派處理期限。'));
body.push(table(['編號', '風險', '機率', '影響', '預防與應變'], [
  ['R1', '功能範圍過大導致文件與測試不足', '高', '高', '鎖定核心流程，延後非必要功能；每週核對里程碑'],
  ['R2', '前後端契約或資料模型不一致', '中', '高', '以 API 模型與整合測試提早驗證，重大變更同步通知'],
  ['R3', '帳務或學期移轉規則錯誤', '中', '高', '建立範例資料與邊界測試，由非原作者複核'],
  ['R4', '權限設定造成越權或功能無法使用', '中', '高', '維護存取矩陣，執行允許與拒絕兩類測試'],
  ['R5', '組員分工不均或關鍵知識集中', '中', '中', '交叉審查 文件化與輪替 Demo，及早揭露阻礙'],
  ['R6', 'AI 產出不正確或文件與程式不一致', '高', '高', '保留提示與驗證證據，人工審查，引用實際程式與測試結果'],
  ['R7', '壓力測試環境不穩定使結果不可比較', '中', '中', '固定版本 資料量 環境與指令，重複測量並揭露限制'],
  ['R8', 'Demo 影片或部署在繳交前失效', '低', '高', '提早錄製，驗證公開或指定權限，保留本機備份'],
], [700, 2500, 800, 800, 3500], ['center','left','center','center','left']));

body.push(h1('變更與設定管理'));
body.push(h2('變更控制程序'));
body.push(table(['步驟', '處理方式'], [
  ['提出', '記錄變更原因 影響模組 優先序與期望完成時間'],
  ['分析', '評估需求 設計 資料 API 測試 文件 時程與風險'],
  ['決策', '小型變更由模組負責人與審查者核准；重大變更由團隊決議'],
  ['實作', '建立可追溯的工作項目與分支，完成程式 文件與測試'],
  ['驗證與結案', '確認驗收條件，更新基準文件與變更紀錄'],
], [1600, 6700], ['center','left']));
body.push(h2('版本與組態規則'));
body.push(bullet('Git 為程式與文字文件的單一版本來源，提交訊息簡短且能說明目的。'));
body.push(bullet('功能與修正以小批次提交，合併前完成建置、相關測試與審查。'));
body.push(bullet('環境差異放在設定檔或環境變數；密碼、權杖與個資不得提交。'));
body.push(bullet('期中與期末各建立可識別的版本標籤，測試報告須註明提交編號。'));
body.push(bullet('資料庫結構變更需保存 migration 或等效腳本，並提供可重建的種子資料。'));

body.push(h1('資源與工具'));
body.push(table(['類別', '規劃'], [
  ['前端', 'Angular 21 TypeScript PrimeNG RxJS Vitest'],
  ['後端', 'Java 17 Spring Boot 4 Spring Security JPA Validation Maven'],
  ['資料與基礎設施', 'PostgreSQL Liquibase Docker Nginx Runtime Config'],
  ['協作與品質', 'Git Code Review 自動化測試 安全與邏輯稽核'],
  ['文件與 AI', 'BMad Method 與生成式 AI 輔助分析 設計 程式 測試及文件'],
], [2200, 6100], ['center','left']));
body.push(h2('工作量管理原則'));
body.push(p('團隊以相對工作量管理，不在缺少個人可投入時數時虛構人日估算。每週先承諾能在該週完成並驗證的工作，再依實際速度調整後續排程。核心業務流程、帳務正確性、存取安全與期末證據優先於介面裝飾或低價值擴充。'));

body.push(h1('生成式 AI 使用管理'));
body.push(p('生成式 AI 是本專案的輔助工具，不是成果的最終責任者。每次重要使用應記錄活動、工具或模型、提示摘要、輸入資料、採用結果、人工修改、驗證方法與對應提交。詳細成熟度證據將收錄於文件 g。'));
body.push(table(['活動', '可使用方式', '必要驗證'], [
  ['需求', '產生 Use Case Glossary 一致性檢查與缺漏提問', '由組員與實際流程核對，禁止把推測當成需求'],
  ['設計', '提出架構選項 資料關聯 圖表草稿與設計審查', '與程式 資料庫及非功能需求交叉驗證'],
  ['程式', '產生初稿 Debug Refactor 測試輔助與 Review', '人工讀碼 建置 自動化測試與安全檢查'],
  ['測試', '產生邊界個案 Stub Driver 壓力腳本與報告草稿', '固定輸入環境 重跑結果並保存原始紀錄'],
  ['文件', '建立章節初稿 摘要與一致性修正', '引用可追溯證據，組員確認後才列為定稿'],
], [1300, 3800, 3200], ['center','left','left']));
body.push(h2('AI 使用限制'));
body.push(bullet('不得輸入密碼、權杖、真實個資或未授權資料。'));
body.push(bullet('不得直接提交未閱讀、未測試或無法解釋的程式與文件。'));
body.push(bullet('不得捏造測試通過、效能數字、使用者訪談或工具紀錄。'));
body.push(bullet('AI 建議若涉及安全、帳務或資料破壞，需提高審查層級並保留驗證證據。'));

body.push(h1('驗收與結案'));
body.push(h2('專案驗收準則'));
body.push(bullet('系統可從乾淨環境依說明啟動，並完成指定核心流程。'));
body.push(bullet('資料維護介面覆蓋主要主檔，且商業規則、權限與錯誤處理可被驗證。'));
body.push(bullet('文件 a 至 g 齊全，內容與期末版本一致；期中後改進有差異與證據。'));
body.push(bullet('測試計畫、個案、結果、缺陷處置與壓力測試限制說明完整。'));
body.push(bullet('八分鐘簡報與系統 Demo 經演練，YouTube 連結可由教師存取。'));
body.push(h2('交付清單'));
body.push(table(['代碼', '交付物', '期中', '期末'], [
  ['a', '軟體專案管理規劃文件', '完整', '更新版與差異'], ['b', '軟體需求分析文件', '完整', '更新版與差異'],
  ['c', '軟體設計文件 架構設計', '完整', '更新版與差異'], ['d', '物件設計文件', '完整', '更新版與差異'],
  ['e', '測試計畫', '可先有草稿', '完整'], ['f', '測試個案與執行報告', '可先有部分', '完整'],
  ['g', '生成式 AI 使用與成熟度說明', '部分', '完整且為報告重點'], ['S', '可執行系統與原始碼', '可展示', '最終版本'],
  ['V', '系統 Demo 影片與連結', '選用', '必備'],
], [800, 4300, 1500, 1700], ['center','left','center','center']));
body.push(h2('結案與經驗回饋'));
body.push(p('期末交付後，團隊封存原始碼、資料庫版本、測試原始結果、文件、簡報與影片連結，並整理哪些 AI 作法有效、哪些輸出需要大量返工，以及測試後所做的 Code Review、修正與重構。這些內容同時支援文件 g 與期末口頭報告。'));

body.push(h1('附錄 管理表單範本'));
body.push(h2('每週進度紀錄'));
body.push(table(['週次', '計畫工作', '完成證據', '阻礙與風險', '下週行動'], [['', '', '', '', ''], ['', '', '', '', ''], ['', '', '', '', '']], [900, 1900, 2000, 1800, 1700], ['center','left','left','left','left']));
body.push(h2('變更紀錄'));
body.push(table(['編號', '日期', '變更內容', '影響分析', '決議', '負責人'], [['', '', '', '', '', ''], ['', '', '', '', '', '']], [700, 1100, 2200, 2200, 1100, 1000], ['center','center','left','left','center','center']));
body.push(h2('AI 使用紀錄最小欄位'));
body.push(table(['日期', '活動', '工具與提示摘要', '產出與人工修改', '驗證證據', '提交或文件'], [['', '', '', '', '', ''], ['', '', '', '', '', '']], [900, 1100, 2200, 1900, 1500, 1200], ['center','center','left','left','left','left']));

const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body.join('')}<w:sectPr><w:headerReference w:type="default" r:id="rId2"/><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1000" w:right="1150" w:bottom="1000" w:left="1150" w:header="500" w:footer="500"/><w:cols w:space="720"/><w:docGrid w:linePitch="312"/></w:sectPr></w:body></w:document>`;
const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos" w:eastAsia="Microsoft JhengHei"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:color w:val="000000"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="330" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="0" w:after="200"/><w:jc w:val="center"/></w:pPr><w:rPr><w:rFonts w:eastAsia="Microsoft JhengHei"/><w:b/><w:color w:val="000000"/><w:sz w:val="38"/><w:szCs w:val="38"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:color w:val="000000"/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="260" w:after="140"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="000000"/><w:sz w:val="30"/><w:szCs w:val="30"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="190" w:after="100"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="000000"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:style></w:styles>`;
const numberingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:tabs><w:tab w:val="num" w:pos="500"/></w:tabs><w:ind w:left="500" w:hanging="280"/></w:pPr><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/></w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
const headerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="right"/><w:spacing w:after="0"/></w:pPr>${r('向品補習班管理系統  軟體專案管理規劃文件', { size: 17, color: '666666' })}</w:p></w:hdr>`;
const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="0"/></w:pPr>${r('第 ', { size: 17, color: '666666' })}<w:fldSimple w:instr="PAGE"><w:r><w:rPr><w:color w:val="666666"/><w:sz w:val="17"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>${r(' 頁', { size: 17, color: '666666' })}</w:p></w:ftr>`;
const files = {
  '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`,
  '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`,
  'word/document.xml': documentXml,
  'word/styles.xml': stylesXml,
  'word/numbering.xml': numberingXml,
  'word/header1.xml': headerXml,
  'word/footer1.xml': footerXml,
  'word/_rels/document.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>`,
  'docProps/core.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>向品補習班管理系統 軟體專案管理規劃文件</dc:title><dc:subject>期末專案文件 a</dc:subject><dc:creator>專案團隊</dc:creator><cp:lastModifiedBy>OpenAI Codex 協作</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">2026-09-24T00:00:00Z</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">2026-09-24T00:00:00Z</dcterms:modified></cp:coreProperties>`,
  'docProps/app.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Office Word</Application><AppVersion>16.0000</AppVersion></Properties>`,
};
for (const [name, value] of Object.entries(files)) {
  const target = path.join(work, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, value, 'utf8');
}
if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
execFileSync('/usr/bin/zip', ['-q', '-r', outFile, '.'], { cwd: work });
console.log(outFile);
