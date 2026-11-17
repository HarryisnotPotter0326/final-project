const { Doc } = require('./lib');
const { bump, base, FR, MODULES, BX, UC, GLOSSARY } = require('./common');
const { FILLER, UCNARR } = require('./ucnarr');
const SCREEN_DIR = '/Users/mai0326/Angular_Project/向品補習班/FinalProject/docs/se-final-delivery/08_系統畫面截圖';
const STORIES = {
  1: [['US-1.1', 'FR-1.1', '行政人員', '以帳號密碼登入並在結束時登出', '安全地使用系統，Token 到期時不中斷操作'],
      ['US-1.2', 'FR-1.2', '總部管理者', '新增助理帳號並指定角色與分部', '系統不需開放註冊，帳號集中控管'],
      ['US-1.3', 'FR-1.3', '行政人員', '登入後只看到依角色與分部開放之選單與頁面', '操作畫面單純，不會進入無權使用之功能'],
      ['US-1.4', 'FR-1.4', '總部管理者', '讓每支 API 都檢查權限並限制分部範圍', '各分部只能存取自己範圍內之資料，繞過前端也無法存取']],
  2: [['US-2.1', 'FR-2.1', '總部管理者', '維護分部與其上層分部', '各分部資料能正確區隔'],
      ['US-2.2', 'FR-2.2', '行政人員', '維護學校、科目與年級排序', '建檔與學年轉換有正確選項'],
      ['US-2.3', 'FR-2.3', '總部管理者', '建立學費版本並維護單價', '開單時系統能依版本試算學費']],
  3: [['US-3.1', 'FR-3.1', '行政人員', '維護老師資料', '排課與時薪試算取得正確老師資訊'],
      ['US-3.2', 'FR-3.2', '總部管理者', '依條件設定加薪金額', '時薪試算能套用加薪'],
      ['US-3.3', 'FR-3.3', '行政人員', '選擇老師與課程條件試算單堂時薪', '看到基本費、加薪與合計']],
  4: [['US-4.1', 'FR-4.1', '行政人員', '維護學生資料', '作為排課與開單基礎，新生自動帶入學費版本'],
      ['US-4.2', 'FR-4.2', '行政人員', '從學生課表新增或調整課程', '直接以學生角度安排課程'],
      ['US-4.3', 'FR-4.3', '行政人員', '開立繳費單並自動試算每列學費', '金額由系統一致計算'],
      ['US-4.4', 'FR-4.4', '行政人員', '以歷史繳費單為範本開新單', '續費時不必重填明細'],
      ['US-4.5', 'FR-4.5', '行政人員', '批次列印繳費單與收據', '一次處理多位學生單據，列印收據即完成收款確認'],
      ['US-4.6', 'FR-4.6', '行政人員', '修改繳費狀態為已繳費或未繳費', '已購時數反映實際收款']],
  5: [['US-5.1', 'FR-5.1', '行政人員', '建立分部課表模板', '每週固定課程只需規劃一次'],
      ['US-5.2', 'FR-5.2', '行政人員', '安排模板內課程與值班', '模板完整描述每週安排'],
      ['US-5.3', 'FR-5.3', '行政人員', '複製既有模板', '新學期快速沿用'],
      ['US-5.4', 'FR-5.4', '行政人員', '預覽週次並批次產生課程', '不逐堂建立且不重複產生'],
      ['US-5.5', 'FR-5.5', '行政人員', '查看模板提醒', '及早處理模板狀況'],
      ['US-5.6', 'FR-5.6', '行政人員', '於行事曆檢視與調整課程', '掌握每日課程'],
      ['US-5.7', 'FR-5.7', '行政人員', '排課時由系統檢查學生之可排時數', '未繳費或超額之學生不會被排課'],
      ['US-5.8', 'FR-5.8', '行政人員', '為學生與老師點名', '已消耗時數即時更新'],
      ['US-5.9', 'FR-5.9', '行政人員', '將一堂課拆成多堂', '依實際情況調整且不改變占用總時數']],
  6: [['US-6.1', 'FR-6.1', '行政人員', '依繳費狀態篩選繳費單', '掌握需追蹤的繳費單'],
      ['US-6.2', 'FR-6.2', '行政人員', '取得家長通知文字並標記已通知', '清楚知道哪些家長已被通知'],
      ['US-6.3', 'FR-6.3', '總部管理者', '投遞繳費資訊至學生所屬分部', '分部即時得知繳費狀況'],
      ['US-6.4', 'FR-6.4', '行政人員', '於收件匣查看分部通知', '得知總部轉來的繳費資訊']],
  7: [['US-7.1', 'FR-7.1', '行政人員', '於首頁查看營運統計或待辦', '快速掌握狀況'],
      ['US-7.2', 'FR-7.2', '總部管理者', '設定或手動執行學年轉換', '每學年一次性升級年級'],
      ['US-7.3', 'FR-7.3', '行政人員', '由系統每日自動為剩餘時數偏低之續讀學生開立續費繳費單', '不遺漏需續費之學生'],
      ['US-7.4', 'FR-7.4', '總部管理者', '由系統於設定時間自動執行學年轉換', '不依賴人員記得操作']],
};
const T = (name, rows) => ({ name, rows });
const TABLES = [
  T('user 使用者', [['id', 'UUID', 'PK', '主鍵'], ['name', 'VARCHAR', '', '姓名'], ['account', 'VARCHAR', 'UQ', '登入帳號'], ['password_hash', 'VARCHAR', '', 'BCrypt 雜湊密碼'], ['email', 'VARCHAR', 'UQ', '電子郵件'], ['status', 'user_status_enum', '', '帳號狀態（啟用／停用）'], ['current_role_id', 'UUID', 'FK→role', '目前角色'], ['last_login_at／last_failed_login_at', 'TIMESTAMP', '', '最後登入／失敗時間']]),
  T('user_role_dept 使用者角色分部', [['user_id', 'UUID', 'PK, FK→user', '使用者'], ['role_id', 'UUID', 'PK, FK→role', '角色'], ['dept_id', 'UUID', 'PK, FK→dept', '所屬分部']]),
  T('dept 分部', [['id', 'UUID', 'PK', '主鍵（總部亦為一筆）'], ['name', 'VARCHAR', '', '名稱'], ['status', 'status_active_inactive', '', '狀態']]),
  T('dept_closure 分部階層', [['ancestor_id', 'UUID', 'PK, FK→dept', '上層分部'], ['descendant_id', 'UUID', 'PK, FK→dept', '下層分部'], ['depth', 'INTEGER', '', '層級距離']]),
  T('student 學生', [['id', 'UUID', 'PK', '主鍵'], ['name、birth_date', 'VARCHAR、DATE', '', '姓名、生日'], ['school_id', 'UUID', 'FK→school', '學校'], ['grade_id', 'UUID', 'FK→grade', '年級'], ['dept_id', 'UUID', 'FK→dept', '所屬分部'], ['tuition_fee_version_id', 'UUID', 'FK→tuition_fee_version', '適用學費版本'], ['is_continuing', 'BOOLEAN', '', '續讀（自動續費開單之條件）'], ['remaining_classes、other_fee', 'NUMERIC(10,2)', '', '總剩餘堂數、其他費用'], ['phone_number、address、contact_person_infos', 'VARCHAR、JSONB', '', '電話、地址、聯絡人']]),
  T('teacher 老師', [['id', 'UUID', 'PK', '主鍵'], ['formal', 'VARCHAR(10)', '', '類別欄位（目前程式未使用）'], ['teacher_level_id', 'UUID', 'FK→teacher_level', '教師等級'], ['national_id', 'VARCHAR', 'UQ（未刪除者）', '身分證字號'], ['bank_code、bank_account', 'VARCHAR', '', '銀行資料'], ['hire_date、training_date', 'DATE', '', '到職、培訓日'], ['meal_fee', 'NUMERIC(10,2)', '', '餐費']]),
  T('template 課表模板', [['id', 'UUID', 'PK', '主鍵'], ['name', 'VARCHAR', '', '名稱'], ['dept_id', 'UUID', 'FK→dept', '所屬分部'], ['start_date、end_date', 'DATE', '', '適用期間（同分部不可重疊）']]),
  T('curriculum 模板課程', [['id', 'UUID', 'PK', '主鍵'], ['template_id', 'UUID', 'FK→template', '模板'], ['subject_id、teaching_method_id', 'UUID', 'FK', '科目、授課方式'], ['week、start_time、end_time', 'INTEGER、TIME', '', '星期與時段']]),
  T('curriculum_member 模板課程成員', [['curriculum_id', 'UUID', 'FK→curriculum', '模板課程'], ['role', 'VARCHAR', '', '老師／學生'], ['person_id', 'UUID', '（邏輯參照）', '老師或學生 ID'], ['grade_id', 'UUID', 'FK→grade', '學生年級']]),
  T('course 課程', [['id', 'UUID', 'PK', '主鍵'], ['type', 'VARCHAR(20)', '', '課程類別（正式、試聽等）'], ['dept_id', 'UUID', 'FK→dept', '所屬分部'], ['template_id、curriculum_id', 'UUID', 'FK', '來源模板（手動建立為空）'], ['subject_id、teaching_method_id', 'UUID', 'FK', '科目、授課方式'], ['date、start_time、end_time', 'DATE、TIME', '', '日期與時段']]),
  T('course_attend 課程出席', [['course_id', 'UUID', 'FK→course', '課程'], ['role', 'VARCHAR(20)', '', 'Teacher／Student'], ['person_id', 'UUID', '（邏輯參照）', '老師或學生 ID'], ['attend_status', 'VARCHAR(20)', '', '出席、請假、曠課、未點名、早退晚到（建課預設未點名）'], ['attend_hours', 'NUMERIC', '', '出席時數'], ['registered_hours、is_registered', 'NUMERIC(5,2)、BOOLEAN', '', '已登錄時數與是否已點名']]),
  T('tuition_fee_version 學費版本', [['id', 'UUID', 'PK', '主鍵'], ['name', 'VARCHAR', '', '版本名稱'], ['effective_date', 'DATE', '', '生效日期']]),
  T('tuition_fee 學費單價', [['version_id', 'UUID', 'FK→tuition_fee_version', '版本'], ['grade_id', 'UUID', 'FK→grade', '年級'], ['teaching_method_id', 'UUID', 'FK→teaching_method', '授課方式'], ['teacher_level_id', 'UUID', 'FK→teacher_level', '教師等級'], ['fee', 'NUMERIC', '', '單價']]),
  T('bill 繳費單', [['id', 'UUID', 'PK', '主鍵'], ['student', 'UUID', 'FK→student', '學生'], ['grade', 'UUID', 'FK→grade', '開單時年級'], ['tuition_fee_version_id', 'UUID', 'FK→tuition_fee_version', '學費版本'], ['proxy_payment、deposit_paid、addtional_take_off', 'NUMERIC', '', '代收款、訂金、額外折扣'], ['total_fee', 'NUMERIC', '', '總額'], ['status', 'VARCHAR(20)', '', '未繳費／已繳費（已通知、已退費列舉值未使用）'], ['payment_time、payment_deadline', 'TIMESTAMP', '', '繳費時間、繳費期限'], ['branch_notified、parent_notified', 'BOOLEAN', '', '已通知分部、已通知家長']]),
  T('bill_item 繳費單明細', [['bill_id', 'UUID', 'FK→bill', '繳費單'], ['subject、teaching_method、numbers_of_week', 'UUID', 'FK', '科目、授課方式、週堂數'], ['teacher_level', 'JSONB', '', '教師等級與次數（原外鍵已移除）'], ['number_of_classes', 'INTEGER', '', '堂數'], ['tuition_fee、supplement_fee', 'NUMERIC', '', '學費、補充費']]),
  T('bill_history 繳費單版本', [['bill_id', 'UUID', 'PK, FK→bill', '繳費單'], ['version', 'INTEGER', 'PK', '版本號'], ['total_fee 等', 'NUMERIC', '', '快照時之金額欄位'], ['created_at、created_by', 'TIMESTAMP、UUID', '', '快照時間與操作者']]),
  T('bill_department_notification 分部繳費通知', [['bill_id、student_id、dept_id', 'UUID', '（邏輯參照，無外鍵）', '繳費單、學生、收件分部'], ['sent_at、sent_by', 'TIMESTAMP、UUID', '', '投遞時間與操作者'], ['status', 'VARCHAR', '', '已投遞／失敗'], ['content', 'VARCHAR', '', '通知內容']]),
  T('student_course_balance 學生課程額度', [['student_id', 'UUID', 'FK→student', '學生'], ['subject_id、teaching_method_id', 'UUID', 'FK', '科目、授課方式'], ['latest_numbers_of_week_id', 'UUID', 'FK→numbers_of_week', '最近一次繳費之週堂數'], ['purchased_hours', 'NUMERIC', '', '已購時數（已繳費者）'], ['consumed_hours', 'NUMERIC', '', '已消耗時數（已點名）'], ['remaining_hours', 'NUMERIC', '', '剩餘時數']]),
  T('student_class_balance_ledger 額度流水帳', [['student_id', 'UUID', 'FK→student', '學生'], ['source_type', 'VARCHAR(50)', '', 'BILL、COURSE_ATTEND、REFUND'], ['source_id、source_version', 'UUID、INTEGER', '（邏輯參照）', '來源資料與版本'], ['delta_hours', 'NUMERIC', '', '時數增減']]),
  T('raise_rule 加薪規則', [['teacher_id、student_id', 'UUID', 'FK', '適用老師、學生'], ['formal', 'VARCHAR', '', '課程類別：正式／儲備（空值表示不限）'], ['teacher_level_id、subject_id', 'UUID', 'FK', '教師等級、科目'], ['amount', 'NUMERIC', '', '加薪金額']]),
  T('semester_transfer_history 學年轉換紀錄', [['transfer_year', 'INTEGER', '', '轉換年度（每年一筆）'], ['trigger_type', 'VARCHAR(20)', '', '手動／自動'], ['transferred_student_count', 'INTEGER', '', '轉換人數']]),
  T('operation_log 操作紀錄', [['occurred_at', 'TIMESTAMP', '', '發生時間'], ['actor_user_id 等', 'UUID、VARCHAR、JSONB', '（無外鍵）', '操作者、角色、分部快照'], ['http_method、path、query_string', 'VARCHAR', '', '請求'], ['action', 'VARCHAR', '', 'READ、CREATE、UPDATE、DELETE、LOGIN、LOGOUT'], ['status_code、success、error_code', 'INTEGER、BOOLEAN、VARCHAR', '', '結果'], ['client_ip、user_agent、latency_ms', 'VARCHAR、INTEGER', '', '來源與耗時']]),
];
const UCSPEC = {
  'UC-01': { main: '行政人員', sub: '系統', fr: 'FR-4.3（含 FR-2.3 學費單價）', pre: '具 BILL:READ 與 BILL:CREATE 權限；學生存在、已綁定年級且屬可管理分部；適用學費版本已有對應單價。', trig: '於學生繳費單列表點選「新增繳費單」。',
    flow: ['系統載入學生資料與科目、授課方式、週堂數、教師等級選單。', '行政人員逐列選定明細條件與堂數。', '系統依學生學費版本與年級試算學費與補充費並帶入（每列一次）。', '行政人員填寫代收款、訂金、額外折扣與備註後送出（繳費期限由系統預設為建立後 7 天）。', '系統檢查權限與分部範圍，計算總額並儲存繳費單（未繳費）與明細。', '系統建立版本快照（第 1 版），重算課程額度與流水帳（未繳費者時數差為 0）。', '系統回傳繳費單，頁面顯示建立成功。'],
    alt: ['1a 由歷史繳費單建立（FR-4.4）：載入選定版本之明細作為預設值，其餘同主要流程。'],
    exc: ['3a 學生未綁定年級或查無學費設定：回傳 404，該列無法試算。', '5a 無權限或學生不在可管理分部：回傳 403。', '5b 欄位驗證失敗：回傳 400 並列出欄位。', '5c 任一步驟失敗：整筆交易回滾。'],
    post: ['新增一筆「未繳費」繳費單與明細及版本快照。', '已購時數不變，須待收款確認（UC-02）。'], impl: 'BillController.calculateTuitionFee／create → BillService（D 文件第 3.2 節）' },
  'UC-02': { main: '行政人員', sub: '系統', fr: 'FR-4.5、FR-4.6', pre: '具 BILL:UPDATE 權限（列印收據與修改狀態皆會改變繳費狀態）；繳費單屬可管理分部。', trig: '收款後於繳費儀表板或繳費單列表勾選繳費單並點選「列印收據」。',
    flow: ['行政人員勾選一或多張繳費單並列印收據。', '系統逐張確認分部範圍並依收據範本產生 Excel。', '對狀態非已繳費者：改為已繳費、寫入繳費時間、建立版本快照、重算已購時數並寫入 BILL 流水帳。', '系統回傳收據檔案，儀表板顯示已繳費。'],
    alt: ['1a 修改狀態：於修改繳費單頁將狀態改為已繳費並儲存，系統同樣建立快照並重算額度。', '1b 改回未繳費：清除繳費時間並回沖已購時數。'],
    exc: ['2a 繳費單 ID 清單為空：回傳 400。', '2b 繳費單不在可管理分部：拒絕存取。', '2c 收據範本缺少工作表或產檔失敗：回傳錯誤，不標記已繳費（同一交易）。'],
    post: ['繳費單為已繳費並有繳費時間。', '學生對應科目與授課方式之已購時數增加，可供排課。'], impl: 'BillService.exportReceiptFile、markBillsPaidAfterReceiptExport、update（D 文件第 3.3 節）' },
  'UC-03': { main: '行政人員', sub: '系統', fr: 'FR-5.6、FR-5.7（同適用 FR-4.2、FR-5.4）', pre: '具 COURSE:CREATE 權限；學生已有該科目與授課方式之已繳費額度；科目、授課方式與老師存在。', trig: '於課程行事曆或學生課表點選空白時段新增課程。',
    flow: ['行政人員選擇日期、時段、科目、授課方式與課程類別。', '系統列出尚有剩餘時數之學生，並排除該時段已有課之老師。', '行政人員選擇老師與學生後送出。', '系統驗證日期時段、科目、授課方式、老師存在與學生分部範圍。', '系統依學生 ID 排序逐一鎖定學生資料列並計算可排時數。', '可排時數足夠時建立課程，並為老師與學生建立未點名之出席紀錄。', '交易提交後釋放鎖定，行事曆顯示新課程。'],
    alt: ['1a 由模板批次產生（FR-5.4）：依模板課程與週次呼叫相同額度檢查。'],
    exc: ['4a 日期為空或開始時間不早於結束時間：回傳 400。', '4b 老師不存在或學生不在可管理分部：回傳 404／403。', '5a 任一學生可排時數不足：回傳 400「已付款課程額度不足：可排 X 小時，需 Y 小時」，不建立課程。'],
    post: ['新增課程與出席紀錄；該堂課時長計入學生之已預約未點名時數。'], impl: 'CourseService.create、requireSchedulingHours（D 文件第 3.4 節）' },
  'UC-04': { main: '行政人員', sub: '系統', fr: 'FR-5.8', pre: '具 COURSE_ATTENDANCE:UPDATE 權限；課程屬可管理分部且已有出席紀錄。', trig: '於課程視窗填寫出席狀況與時數並儲存。',
    flow: ['系統載入課程與既有出席紀錄。', '系統逐筆驗證：類型與狀態必填、時數不為負且不超過課程長度、同一人不重複、出席紀錄存在。', '全部驗證通過後套用：學生之已登錄時數等於點名時數，時數大於 0 視為已點名並寫入 COURSE_ATTEND 流水帳；老師已登錄時數為 0。', '系統儲存出席紀錄並同步每位學生之已消耗時數。'],
    alt: ['3a 時數為 0：視為未登錄，不占用已消耗時數。'],
    exc: ['2a 時數超過課程長度：回傳 400「點名時數不可超過課程長度」。', '2b 同一人重複：回傳 400「簽到名單不可重複」。', '2c 查無出席紀錄：回傳 404。', '任一驗證失敗時不寫入任何出席或額度資料。'],
    post: ['出席紀錄與學生之已消耗時數、剩餘時數更新；已點名之課程不可拆課。'], impl: 'CourseService.updateAttendance（D 文件第 3.5 節）' },
  'UC-05': { main: '總部管理者', sub: '系統、系統排程', fr: 'FR-7.2（自動執行見 FR-7.4）', pre: '具 SEMESTER_TRANSFER:TRIGGER 權限且目前分部範圍含總部；年級已設定連續排序。', trig: '於學年轉換設定頁確認升級規則與影響人數後點選「立即執行轉換」。',
    flow: ['系統確認目前使用者為總部。', '系統檢查本年度是否已執行。', '系統依年級排序建立「目前年級 → 下一連續年級」對照。', '系統將符合之學生批次更新為下一年級。', '系統寫入轉換紀錄（年度、手動、轉換人數）並回傳結果。'],
    alt: ['1a 自動執行（FR-7.4）：排程每分鐘檢查，到達設定時間時以「自動」觸發相同流程。'],
    exc: ['1a 非總部：回傳 403「學年轉換僅限總部操作」。', '2a 本年度已執行：回傳 400「本年度已執行過學生升級轉換」。', '3a 無連續年級對照：轉換人數為 0。'],
    post: ['學生年級更新且本年度不可再執行；最後一個年級之學生不變。'], impl: 'SemesterTransferService.triggerManually、executeTransfer（D 文件第 3.6 節）' },
};
module.exports = function () {
const d = new Doc(bump(base('B', '軟體需求分析文件', 'Software Requirements Specification', [], '繳費單規則修正後同步更新：FR-4.5 列印收據需 BILL:UPDATE；FR-6.2 修改繳費單亦須先通知分部、違反時回應 400；UC-02 前置條件；繳費單狀態圖；追溯矩陣測試欄'), 'v1.2', '2026-11-09', '中華民國 115 年 11 月 9 日', '更新對應系統版本：繳費單規則修正已於 2026-11-05 提交（c21fd93）', '提交紀錄'));
d.h1('系統整體概述');
d.p('本章界定「中央補習班內部管理系統」之定位、使用者構成、系統邊界與共用詞彙。專案目標、利害關係人與時程見 A 文件。');
d.h2('系統定位');
d.p('本系統為連鎖補習班總部與各分部的內部行政作業系統，支援學生與老師資料維護、課表模板排課、點名與拆課、學費試算與繳費單、收款確認、家長與分部繳費通知、教師時薪試算與學年轉換。系統以「學生 × 科目 × 授課方式」之課程額度為核心，串起收費與上課兩條資料流：**繳費單經收款確認後才計入已購時數，排課以可排時數為上限，點名後增加已消耗時數**。系統只供內部人員登入，帳號一律由總部建立；連線端裝置須經核准加入補習班之 Tailscale 網路（部署設計見 C 文件第 2.3 節）。');
d.h2('使用者類型');
d.table('roles', '使用者角色與操作權限對照表', [{ h: '使用者', w: 1.6 }, { h: '系統識別', w: 2.6 }, { h: '可用功能', w: 3.6 }, { h: '系統強制限制', w: 3 }], [
  ['總部管理者', '所屬分部為總部（dept_closure 層級 1）；預設角色「系統管理員」', '全部頁面；可存取所有下層分部資料', '通知分部投遞（FR-6.3）、學年轉換（FR-7.2）、總部版首頁（FR-7.1）僅總部可用'],
  ['行政人員（含助理）', '由總部建立帳號並指定角色與分部', '依 frontend_route_access_rule 開放之頁面；未設定者僅見首頁', '只能存取可管理分部範圍內資料；每支 API 依權限代碼檢查'],
], { note: '註：教師、學生與家長不登入系統，為資料主體。業務上由總部負責之功能（如學費工作底稿、加薪規則）系統僅以權限代碼控制，未強制限總部。自動續費開單（FR-7.3）與學年轉換自動執行（FR-7.4）由系統排程於設定時間執行，不屬於使用者。' });
d.h2('系統邊界');
d.h3('系統內部邊界');
d.num(['帳號與權限：總部建立帳號、登入與 Token、角色權限、分部範圍與操作紀錄。', '主檔維護：分部、學校、科目、年級、學生、老師、助理。', '課表與排課：課表模板、批次建立課程、行事曆、排課額度檢查、點名與拆課。', '學費與繳費：學費工作底稿、學費試算、繳費單與版本快照、收款確認、列印繳費單與收據。', '課程額度：已購、已消耗與剩餘時數及流水帳。', '系統內通知：家長通知文字、分部通知投遞與收件匣。', '時薪試算與學年轉換。']);
d.h3('系統外部邊界');
d.num(['實際收付款與金流：只記錄繳費狀態，不串接金流或銀行。', '對家長之訊息傳送：由行政人員於系統外傳送，不串接簡訊、Email 或推播。', '教師薪資發放：時薪僅試算。', '學生或家長自助服務與行動應用程式。', '外部教務或政府系統整合。', '網路與主機環境：系統預定架設於總部機房伺服器，以 Tailscale 限制只有受信任之裝置可以連線，預計以兩台 NAS 備份系統資料；其中 Tailscale 已建置，NAS 備份尚屬部署規劃，兩者皆屬部署環境，不是本系統之功能（見 C 文件第 2.3 節）。']);
d.h2('詞彙表');
d.table('glossary', '專案共用詞彙表', [{ h: '詞彙', w: 2.2 }, { h: '定義', w: 8 }], GLOSSARY);
d.h2('識別碼規則與新舊對照');
d.table('idrule', '跨文件識別碼規則表', [{ h: '識別碼', w: 1.8 }, { h: '格式與範圍', w: 5.6 }, { h: '使用文件', w: 2.6 }], [
  ['FR-m.n', '功能需求；m 為模組 1–7，n 為序號', 'A、B、D、追溯矩陣'],
  ['US-m.n', '使用者故事，與 FR 一一對應', 'B'],
  ['UC-nn', '核心使用案例 UC-01～UC-05', 'B、D'],
  ['NFR-nn', '非功能需求', 'A'],
  ['TC-nn', '測試設計案例（未執行）', '追溯矩陣'],
  ['圖 c-n／表 c-n', '依章編號；附錄為圖 A-n／表 A-n；跨文件寫作「C 文件圖 2-1」', '全部'],
], { fontSize: 18 });

d.h1('需求規格');
d.h2('功能需求分析');
d.p('功能需求依系統側邊選單與業務領域整理為 7 個 Epic，每個使用者故事（US）對應一項功能需求（FR）。');
for (let m = 1; m <= 7; m++) {
  d.h3(`Epic ${m}：${MODULES[m]}`);
  d.table(`us${m}`, `Epic ${m} ${MODULES[m]}使用者故事表`, [{ h: '故事', w: 1 }, { h: '功能', w: 1.9 }, { h: 'As a', w: 1.4 }, { h: 'I want to', w: 3.5 }, { h: 'So that', w: 3.2 }],
    STORIES[m].map((r) => [r[0], `${r[1]}\n${FR.find((f) => f.id === r[1]).name}`, ...r.slice(2)]), { fontSize: 18 });
}
d.h2('功能清單');
d.table('frlist', '功能需求清單', [{ h: '模組', w: 1.8 }, { h: '編號', w: 1 }, { h: '功能名稱', w: 3.2 }, { h: '主要角色', w: 2.6 }, { h: '使用案例', w: 1.2 }], FR.map((f) => [`${f.m}.0 ${MODULES[f.m]}`, f.id, f.name, f.actor, f.uc || '—']), { fontSize: 18 });
d.h2('功能清單說明');
for (let m = 1; m <= 7; m++) {
  d.h3(`${m}.0 ${MODULES[m]}`);
  d.bullets(FR.filter((f) => f.m === m).map((f) => `**${f.id} ${f.name}**：${f.desc}`));
}
d.h2('非功能需求');
d.p('非功能需求（NFR-01～NFR-16）之內容見 {{xref:A:nfr}}，本文件不重複列出。與本章功能需求最相關者為 NFR-04（交易一致性）、NFR-05（排課悲觀鎖定）、NFR-08（登入與 Token 安全）與 NFR-10（權限 fail closed）；NFR-15（Tailscale 網路存取控制）與 NFR-16（兩台 NAS 備份）為部署環境之需求，不由程式碼實作。');

d.h1('系統分析');
d.h2('使用案例圖');
d.p('使用案例圖總覽如{{ref:uc}}。使用系統之角色為行政人員與總部管理者；總部管理者為行政人員之一般化（空心三角形），可使用行政人員之全部功能，圖中另連出只有總部能執行者。圖中以底色標示五個核心使用案例，虛線表示使用案例之關係：«include» 為一定會執行之步驟，«extend» 為有條件才執行之延伸。');
d.fig('uc', '中央補習班內部管理系統使用案例圖', 'B01_usecase_overview.png', { maxHcm: 19 });
d.p('自動開立續費繳費單與學年轉換自動執行由系統排程於設定時間自動執行，沒有使用者參與，故未畫入使用案例圖，其流程見{{ref:act}}之系統排程泳道。');
// 原第 3.1.2 節「各使用案例圖」（33 張以單一使用案例為中心之圖）已依使用者要求於 2026-11-17 移除
d.h2('核心使用案例規格');
d.p('下列五個使用案例構成「開單 → 收款確認 → 排課 → 點名 → 學年轉換」的核心流程，並透過課程額度互相串連。每個核心使用案例先以使用案例圖呈現其角色與相關之使用案例，再依課程範例格式以「■ 項目：內容」敘述流程，並附系統畫面與資料元素表；其細部設計（情境表與循序圖）見 D 文件第 3 章。另將帳號與權限、主檔維護、老師管理，以及通知與警訊、首頁與系統設定兩組功能各視為一個完整使用案例，以規格表描述跨多個功能之端到端流程（第 3.2.6、3.2.7 節）。');
for (const u of UC) {
  const n = UCNARR[u.id];
  d.h3(`${u.id} ${u.name}`);
  const ucFile = `B${45 + UC.indexOf(u)}_ucc_${u.id.replace('-', '').toLowerCase()}.png`;
  const ucBuf = require('fs').readFileSync(require('path').join(process.env.PNG_DIR, ucFile));
  const ucW = ucBuf.readUInt32BE(16), ucH = ucBuf.readUInt32BE(20);
  d.fig(`ucc${u.id.slice(3)}`, `${u.id} ${u.name}使用案例圖`, ucFile, { maxWcm: Math.min(15.9, ucW * 0.0075), maxHcm: ucH * 0.0075 });
  // 依課程範例：■ 項目：內容；例外流程與關聯需求為本文件另行保留之項目
  const seq = (arr) => arr.map((x, i) => `${i + 1}.${x}`);
  // 填表人：使用者於 2026-11-16 在 Word 中刪除，故不再輸出
  d.field('商業流程編號', n.biz);
  d.field('行為者', n.actor);
  d.field('關聯需求', n.fr);
  d.field('內容概述', n.summary);
  d.field('先決條件', n.pre);
  d.field('後置條件', n.post);
  d.field('主要流程', seq(n.main));
  d.field('替代流程', seq(n.alt));
  d.field('例外流程', n.exc);
  d.field('輔助說明', seq(n.aux));
  d.field('系統畫面', '', { keepNext: true });
  d.fig(n.screen[0], n.screen[1], n.screen[2], { dir: SCREEN_DIR, maxWcm: 15.9, maxHcm: 13.6 });
  d.field('資料元素', '', { keepNext: true });
  d.table(`de${u.id.slice(3)}`, `${u.id} ${u.name}資料元素表`,
    [{ h: 'ID', w: 0.5 }, { h: '名稱', w: 1.6 }, { h: '類型（長度）', w: 1.4 }, { h: '說明', w: 4.2 }, { h: '統一編碼', w: 3.2 }],
    // 統一編碼於「.」後加零寬空格，使長識別碼只在「表.欄位」之間換行
    n.data.map((r, i) => [String(i + 1), r[0], r[1], r[2], r[3].replace(/\./g, '.\u200B')]), { fontSize: 18, split: true });
}
// 圖 3-1、圖 3-3 各視為一個完整使用案例：以規格表描述跨多個功能之端到端流程
const FIGSPEC = [
  { id: 'ucf31', title: '帳號與權限、主檔維護、老師管理（完整使用案例）', cap: '帳號與權限、主檔維護、老師管理完整使用案例規格表',
    intro: '將此 10 項功能視為一個完整使用案例：總部建立分部與帳號、維護學費單價，行政人員再維護主檔與老師資料，完成後才能進行學生建檔、開單與排課。系統循序圖見{{ref:ssdf31a}}與{{ref:ssdf31b}}。',
    rows: [
      ['主要角色', '總部管理者（步驟 1～4）、行政人員（步驟 5～7）'], ['次要角色', '系統'],
      ['關聯需求', 'FR-1.1～FR-1.4、FR-2.1～FR-2.3、FR-3.1～FR-3.3'],
      ['前置條件', '總部管理者帳號已存在並具備對應權限代碼；角色已設定權限群組。'],
      ['觸發事件', '補習班開設新分部、新進行政人員或新學年度開始，需建立帳號與營運基礎資料。'],
      ['主要流程', [
        '總部管理者登入，系統驗證帳號密碼、簽發 Access Token 與 Refresh Token，並依角色載入可用頁面（FR-1.1、FR-1.3）。',
        '總部新增分部並指定上層分部，系統寫入分部階層（FR-2.1）。',
        '總部於助理管理新增帳號，指定角色與所屬分部；密碼以 BCrypt 雜湊保存（FR-1.2）。',
        '總部建立學費版本（複製既有版本之單價），並於學費工作底稿維護各年級、授課方式與教師等級之單價（FR-2.3）。',
        '行政人員維護學校、科目與年級（FR-2.2）。',
        '行政人員新增老師，系統檢查身分證／居留證字號不重複且教師等級存在（FR-3.1）。',
        '行政人員試算老師單堂時薪：基本輔導費加上符合條件之加薪規則（FR-3.2、FR-3.3）。',
      ].map((x, i) => `${i + 1}. ${x}`).join('\n') + '\n各步驟之 API 皆由系統檢查權限代碼與可管理分部（FR-1.4）。'],
      ['替代流程', '1a Access Token 過期：前端以 Refresh Token 自動更新後重送請求。\n4a 總部同時維護加薪規則（FR-3.2），供步驟 7 試算使用。'],
      ['例外流程', '1b 帳號停用或密碼錯誤：回傳 401；15 分鐘內失敗 5 次即暫時鎖定。\n2a 未指定上層分部：回傳 400；上層分部不在可管理範圍：回傳 403。\n4b 學費版本生效日重複：回傳 400。\n5a 年級升級排序重複：回傳 400。\n6a 身分證／居留證字號已存在：回傳 400。\n*a 缺少權限代碼或資料不在可管理分部：回傳 403。'],
      ['後置條件', '新分部與分部階層、帳號（使用者 × 角色 × 分部）、學費單價、學校科目年級與老師資料建立完成，可供學生建檔、開單與排課使用。'],
      ['實作依據', 'AuthService、DeptService、UserService、TuitionFeeVersionService、TuitionFeeService、School／Subject／GradeService、TeacherService、HourlyWageService（{{ref:ssdf31a}}、{{ref:ssdf31b}}）'],
    ] },
  { id: 'ucf33', title: '通知與警訊、首頁與系統設定（完整使用案例）', cap: '通知與警訊、首頁與系統設定完整使用案例規格表',
    intro: '將此 8 項功能視為一個完整使用案例：總部掌握繳費狀況並通知分部，分部再通知家長；總部設定學年轉換，系統排程則自動開立續費繳費單與執行學年轉換。系統循序圖見{{ref:ssdf33a}}與{{ref:ssdf33b}}。',
    rows: [
      ['主要角色', '總部管理者、分部行政人員'], ['次要角色', '系統（含系統排程）'],
      ['關聯需求', 'FR-6.1～FR-6.4、FR-7.1～FR-7.4'],
      ['前置條件', '已有繳費單（UC-01）；學年轉換時間與自動開單設定已保存於系統參數（master_data）。'],
      ['觸發事件', '總部定期檢查繳費狀況，或系統排程到達設定時間。'],
      ['主要流程', [
        '使用者登入後開啟首頁，系統依可管理分部計算本月已繳費收入、新進學生與近 12 個月趨勢；總部版顯示統計卡片與折線圖，分部版顯示待辦統計（FR-7.1）。',
        '總部於繳費儀表板篩選未繳費、即將到期（期限 3 天內）或已到期之繳費單（FR-6.1）。',
        '總部勾選繳費單投遞給所屬分部，系統建立分部通知並標記已通知分部（FR-6.3）。',
        '分部行政人員於收件匣查看總部投遞之通知（FR-6.4）。',
        '分部行政人員取得家長繳費訊息並自行通知家長後，將繳費單標記為已通知家長（FR-6.2）。',
        '總部設定學年轉換之自動執行時間（FR-7.2）。',
        '必要時總部手動執行學年轉換，系統依年級升級排序將學生升一級並保存紀錄（FR-7.2）。',
        '系統排程每日（預設 22:00）找出剩餘額度偏低之學生，自動開立續費繳費單（FR-7.3）。',
        '系統排程每分鐘檢查，到達設定時間且本年度尚未執行時，自動執行學年轉換（FR-7.4）。',
      ].map((x, i) => `${i + 1}. ${x}`).join('\n')],
      ['替代流程', '8a 自動開單設定（AUTO_ADD_BILL）未啟用：不建立繳費單。\n9a 未到設定時間或本年度已執行：不執行。'],
      ['例外流程', '3a 目前角色之分部不含總部：回傳 403「只有總部可以投遞分部通知。」\n5a 繳費單尚未通知分部：回傳 400，不標記已通知家長。\n6a、7a 非總部操作學年轉換：回傳 403。\n7b 本年度已執行過學年轉換：回傳 400。\n8b 同學生、科目與授課方式已有未繳費繳費單：略過，不重複建立。'],
      ['後置條件', '繳費單依序標記已通知分部與已通知家長；學生年級完成升級並留有轉換紀錄；需要續費之學生已建立未繳費繳費單。'],
      ['實作依據', 'StatisticService、BillService、BillDepartmentNotificationService、SemesterTransferService、BillAutoAddScheduler、SemesterTransferScheduler（{{ref:ssdf33a}}、{{ref:ssdf33b}}）'],
    ] },
];
for (const f of FIGSPEC) {
  d.h3(f.title);
  d.p(f.intro);
  d.table(f.id, f.cap, [{ h: '項目', w: 1.6 }, { h: '說明', w: 8.4 }], f.rows, { fontSize: 18 });
}
d.h2('泳道圖（業務流程活動圖）');
d.fig('act', '補習班營運主流程泳道活動圖', 'B04_swimlane_business_flow.png', { maxHcm: 22 });
d.p('{{ref:act}}呈現行政人員、系統、系統排程與總部管理者四條泳道。關鍵在於繳費單建立後為「未繳費」，須經收款確認才計入已購時數；排課時若可排時數不足即拒絕，行政人員須先完成開單與收款確認。圖中依建檔、開單與收款、排課與點名、續費與通知、學年轉換五個階段由上而下排列，各泳道之工作說明如下。');
d.h3('行政人員操作流程');
d.num([
  '建立學生與老師資料，並建立課表模板、安排每週課程。',
  '為學生開立繳費單。',
  '收款後列印收據，或於修改繳費單時將狀態改為已繳費。',
  '新增課程；若系統回報可排時數不足，須先為學生開立繳費單並完成收款，再重新排課。',
  '上課後為學生與老師點名。',
  '總部通知分部繳費後，通知家長並於系統中標記已通知。',
]);
d.h3('系統處理流程');
d.num([
  '開立繳費單時試算學費，並將繳費單存為「未繳費」；未繳費之繳費單不計入已購時數。',
  '收款確認後，將繳費單標記為已繳費，並增加學生之已購時數。',
  '新增課程時檢查可排時數（已購時數 − 已消耗時數 − 已預約未點名時數），足夠時建立課程與出席紀錄，不足即拒絕。',
  '點名後，依點名時數增加學生之已消耗時數，剩餘時數隨之減少。',
  '執行學年轉換時，將學生升至下一年級。',
]);
d.h3('系統排程處理流程');
d.num([
  '每日 22:00 自動檢查，找出剩餘時數不超過已購時數 25% 之續讀學生。',
  '為上述學生自動開立續費繳費單（未繳費），後續由行政人員收款確認。',
  '學年轉換亦可由系統排程於總部設定之時間自動執行（圖中以註記表示）。',
]);
d.h3('總部管理者操作流程');
d.num([
  '掌握繳費狀況後，將繳費資訊投遞給學生所屬分部，通知分部繳費。',
  '設定學年轉換之自動執行時間，或手動執行學年轉換。',
]);
d.h3('整體流程摘要');
d.num([
  '流程涵蓋「建檔 → 開單 → 收款確認 → 排課 → 點名 → 續費與通知 → 學年轉換」。',
  '行政人員負責大部分日常操作；總部管理者負責通知分部與學年轉換；系統排程負責每日自動續費開單。',
  '系統負責學費試算、繳費狀態與時數之更新及排課額度檢查，以課程額度串連收費與上課兩條資料流。',
  '繳費單須經收款確認才計入已購時數，排課又以可排時數為上限，因此開單與收款確認須在排課之前完成。',
]);
d.h2('實體關聯圖');
d.p('資料模型以學生、課程、繳費單與課程額度為主軸。實體關聯圖依領域拆分為三張：實線為資料庫實際之外鍵約束，虛線為程式中的邏輯參照（無外鍵約束）。資料庫共有 41 張資料表（40 張實體表與 group_permission 關聯表），各表共同的稽核欄位（created_at、created_by、updated_at、updated_by、is_deleted、deleted_at、deleted_by）於圖表中省略。');
d.landscape();
d.fig('erd1', '身分、權限與組織實體關聯圖', 'B06_erd_identity_org.png');
d.fig('erd2', '課表模板與課程實體關聯圖', 'B07_erd_course.png');
d.fig('erd3', '學費、繳費與課程額度實體關聯圖', 'B08_erd_billing_quota.png');
d.portrait();
d.h2('資料表規格');
d.p('以下列出核心資料表之欄位、資料型別與鍵值；FK 欄僅標示資料庫實際存在之外鍵約束，「邏輯參照」表示程式依該欄位關聯但資料庫未建立外鍵。');
TABLES.forEach((t, i) => {
  d.table(`tbl${i}`, `${t.name}資料表規格`, [{ h: '欄位', w: 3 }, { h: '資料型別', w: 2.2 }, { h: '鍵值', w: 2.2 }, { h: '說明', w: 3.6 }], t.rows, { fontSize: 18 });
});
d.table('tblother', '其他資料表用途表', [{ h: '資料表', w: 4 }, { h: '用途', w: 6 }], [
  ['role、group、permission、group_permission', '角色、權限群組與權限代碼（role_permission、permission_seed 已於 Liquibase 移除）'],
  ['frontend_route_access_rule', '依分部與角色設定可見選單與頁面（JSONB）'],
  ['school、grade、subject', '學校、年級（含 order 排序）、科目主檔'],
  ['teaching_method、teacher_level、numbers_of_week、master_data', '授課方式、教師等級、週堂數與系統參數（如 AUTO_ADD_BILL、CLASS_HOURS）'],
  ['basic_guidance_fee', '時薪試算之基本費設定'],
  ['tutor_curriculum、tutor_duty、tutor_duty_attend', '模板值班、實際值班與值班出席'],
  ['bill_history_item', '繳費單版本之明細'],
  ['bill_refund、bill_refund_item', '退費與退費明細（後端已實作，前端無畫面）'],
], { fontSize: 18 });
d.h2('概念類別圖');
d.fig('domain', '補習班營運概念類別圖', 'B09_class_domain.png', { maxHcm: 20 });
d.p('{{ref:domain}}以業務概念呈現主要類別與多重性，不含方法；各模組之設計類別與方法見 D 文件第 2 章。');
d.h2('系統循序圖');
d.p('五個核心使用案例各有一張系統循序圖，描述一次操作從畫面到資料庫之完整過程。參與者依前端頁面、HTTP 客戶端、API 路由、權限與分部範圍、服務層、資料存取與資料庫分層，並以 «» 標示各層之檔案或資料表；以分隔線區分操作階段，以 alt 框表示錯誤分支及其回應（400、403、404），訊息前之編號對應第 3.2 節各使用案例主要流程之步驟編號，未編號之訊息為同一步驟內之處理。');
d.p('類別與方法層級之細部循序圖（含情境表與責任指派）見 D 文件第 3 章；其餘功能需求之細部循序圖見 D 文件第 4 章，功能需求與細部循序圖之對照見 {{xref:D:ucmap}}。');
[['ssd1', 'UC-01 開立繳費單', 'B10_ssd_uc01_create_bill.png'], ['ssd2', 'UC-02 確認收款（列印收據或修改狀態）', 'B50_ssd_uc02_confirm_payment.png'],
 ['ssd3', 'UC-03 新增課程', 'B11_ssd_uc03_create_course.png'], ['ssd4', 'UC-04 課程點名', 'B51_ssd_uc04_attendance.png'],
 ['ssd5', 'UC-05 學年轉換（手動執行）', 'B52_ssd_uc05_semester_transfer.png']].forEach(([id, name, file]) => {
  d.fig(id, `${name}系統循序圖`, file, { maxWcm: 15.9, maxHcm: 22.5 });
});
d.p('另依模組以六段系統循序圖呈現跨多個功能之流程，畫法同上：帳號與權限、主檔維護、老師管理，以及通知與警訊、首頁與系統設定之步驟編號對應第 3.2.6、3.2.7 節規格表之主要流程；學生與繳費、課程管理之各階段則註明對應之核心使用案例（UC-01～UC-04）。');
[['ssdf31a', '帳號與權限、主檔維護、老師管理系統循序圖（一）登入、分部與帳號', 'B53_ssd_fig31a_account.png'],
 ['ssdf31b', '帳號與權限、主檔維護、老師管理系統循序圖（二）學費單價、主檔與老師', 'B54_ssd_fig31b_master_teacher.png'],
 ['ssdf32a', '學生與繳費、課程管理系統循序圖（一）學生建檔、開單與收款', 'B55_ssd_fig32a_student_billing.png'],
 ['ssdf32b', '學生與繳費、課程管理系統循序圖（二）排課與點名', 'B56_ssd_fig32b_course.png'],
 ['ssdf33a', '通知與警訊、首頁與系統設定系統循序圖（一）統計與繳費通知', 'B57_ssd_fig33a_notification.png'],
 ['ssdf33b', '通知與警訊、首頁與系統設定系統循序圖（二）學年轉換與系統排程', 'B58_ssd_fig33b_settings_scheduler.png']].forEach(([id, cap, file]) => {
  d.fig(id, cap, file, { maxWcm: 15.9, maxHcm: 22.5 });
});
d.h2('繳費單狀態圖');
d.fig('state', '繳費單狀態與通知旗標狀態圖', 'B05_state_bill.png');
d.p('{{ref:state}}區分繳費狀態與通知旗標兩組獨立狀態。繳費狀態只在「未繳費」與「已繳費」之間轉換；列舉值「已通知」「已退費」存在於程式但未被任何流程設定。通知旗標依「總部投遞分部通知 → 標記已通知家長」之順序轉換；家長通知與修改繳費單均檢查此順序，違反時回應 400。');

d.appendix('A', '範本章節對照表');
d.table('mapB', 'B 文件範本章節與整編處理對照表', [{ h: '範本章節', w: 2.2 }, { h: '現有內容（初稿）', w: 2.4 }, { h: '缺漏項目', w: 2.4 }, { h: '補充依據', w: 2.4 }, { h: '處理方式', w: 2.4 }], [
  ['壹、系統定位、使用者類型、系統邊界', '已有', '角色之系統識別與強制限制', 'headquartersGuard、deliver、requireHeadquarters', '改為角色權限對照表'],
  ['（範本無）詞彙表、識別碼', '無', '詞彙、識別碼新舊對照', '老師要求之詞彙表', '新增第 1.4、1.5 節'],
  ['貳、Epic 與 User Story', '7 Epic 32 故事', '收款確認', 'BillService.update、exportReceiptFile', '改為表格並新增 US-4.6'],
  ['貳、功能清單與說明', '已有', '錯誤敘述', '程式核對', '修正通知分部、家長通知、首頁、自動開單等敘述'],
  ['參、使用案例圖', '單張 Mermaid', '可讀性、include／extend', 'PlantUML', '改為單張總覽圖（含 include／extend）'],
  ['參、核心 Use Case 規格', '2 個', '收款、點名、學年轉換；替代流程；系統畫面與資料元素', '程式流程追蹤、課程範例格式', '擴充為 UC-01～UC-05，改為敘述式並附系統畫面與資料元素表'],
  ['參、泳道圖', 'Mermaid 流程圖', '收款確認步驟', 'calculateSnapshot', '依泳道圖範例重繪（含階段）並修正流程'],
  ['（範本無）狀態圖', '無', '繳費單狀態', 'BillStatus、applyBillStatusUpdate', '新增第 3.8 節'],
  ['參、實體關聯圖與資料表', '22 表、FK 標示過寬', '真實外鍵', 'Liquibase addForeignKeyConstraint', '拆三張 ERD，FK 只標真實約束'],
  ['參、類別圖、循序圖', 'Mermaid', '與 D 文件分工', '老師簡報 p35–p41、學長姐範本', '改為概念類別圖；系統循序圖依範本分層畫法擴充為 UC-01～UC-05 五張'],
  ['追溯矩陣', '無', '需求至測試之追溯', '整編要求', '新增附錄 B'],
], { fontSize: 18 });
d.landscape();
d.appendix('B', '跨文件追溯矩陣');
d.p('「已執行」為 2026-11-04 執行並通過之自動化測試；TC-nn 為已設計、尚未執行之測試案例，設計內容見交付資料夾 05_G文件佐證/測試設計。');
d.table('rtm', '功能需求至設計、實作與測試之追溯矩陣', [{ h: '需求', w: 1 }, { h: '功能', w: 2 }, { h: 'UC', w: 0.8 }, { h: '設計（C／D 文件）', w: 2.6 }, { h: '實作位置', w: 4.2 }, { h: '測試', w: 4 }], FR.map((f) => [f.id, f.name, f.uc || '—', designRef(f), f.impl, f.tests]), { fontSize: 16 });
d.portrait();
return d;
};
function designRef(f) {
  const map = { 1: 'C 2.1.6；D 2.1', 2: 'C 2.1.2；D 2.2', 3: 'D 2.6', 4: 'C 2.1.3；D 2.4', 5: 'C 2.1.3；D 2.3', 6: 'C 2.1.5；D 2.4', 7: 'C 2.1.5；D 2.7' };
  const uc = { 'UC-01': '；D 3.2', 'UC-02': '；D 3.3', 'UC-03': '；D 3.4', 'UC-04': '；D 3.5', 'UC-05': '；D 3.6' };
  let s = map[f.m];
  if (f.id === 'FR-5.7') s += '；D 2.5';
  if (f.id === 'FR-4.6') s += '；D 2.5';
  return s + (uc[f.uc] || '');
}
