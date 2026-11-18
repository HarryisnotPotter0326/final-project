const fs = require('fs');
const { Doc } = require('./lib');
const { bump, base, ROOT, FR, MODULES, UC } = require('./common');
const MORE = require('./ucmore');
const BE = 'FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/';
// 方法宣告行號：用於附錄方法對照表與一致性檢核
function lineOf(rel, method) {
  const src = fs.readFileSync(`${ROOT}/${rel}`, 'utf-8').split('\n');
  const pats = rel.endsWith('.java')
    ? [new RegExp(`^\\s*(public|private|protected)\\s+[^=();]*\\b${method}\\s*\\(`), new RegExp(`^\\s*[\\w<>, ?\\[\\]]+\\s+${method}\\s*\\(`)]
    : [new RegExp(`^\\s*(public |private |protected )?(async )?${method}\\s*[(<]`)];
  for (const re of pats) {
    for (let i = 0; i < src.length; i++) {
      const l = src[i];
      if (re.test(l) && !/^\s*(return|throw|\/\/|\*)/.test(l) && !l.includes('=')) return i + 1;
    }
  }
  return null;
}
const METHODS = [
  ['UC-01', 'src/app/pages/student/student-bill-form/student-bill-form-page.component.ts', 'onSave'],
  ['UC-01', 'src/app/pages/student/student-bill-form/student-bill-form-page.component.ts', 'tryCalculateFee'],
  ['UC-01', 'src/app/apis/bills-api.service.ts', 'calculateTuitionFee'],
  ['UC-01', 'src/app/apis/bills-api.service.ts', 'createBill'],
  ['UC-01', BE + 'app/Bill/BillController.java', 'calculateTuitionFee'],
  ['UC-01', BE + 'app/Bill/BillController.java', 'create'],
  ['UC-01', BE + 'app/Bill/BillService.java', 'calculateTuitionFee'],
  ['UC-01', BE + 'app/Bill/BillService.java', 'create'],
  ['UC-01', BE + 'app/Bill/BillService.java', 'findStudentOrThrowInScope'],
  ['UC-01', BE + 'app/Bill/BillService.java', 'calculateTotalFee'],
  ['UC-01', BE + 'app/Bill/BillService.java', 'snapshotHistory'],
  ['UC-01', BE + 'app/TuitionFeeVersion/TuitionFeeVersionService.java', 'resolveBillVersion'],
  ['UC-01', BE + 'app/StudentCourseBalance/StudentCourseBalanceService.java', 'syncForBill'],
  ['UC-01', BE + 'app/StudentClassBalanceLedger/StudentClassBalanceLedgerService.java', 'syncBillBalance'],
  ['UC-01', BE + 'app/Bill/Domain/Bill.java', 'replaceItems'],
  ['UC-01', BE + 'app/Bill/Domain/Bill.java', 'prePersistBillDefaults'],
  ['UC-02', 'src/app/pages/dashboard/payment-dashboard/payment-dashboard-page.component.ts', 'onPrintReceipt'],
  ['UC-02', 'src/app/apis/bills-api.service.ts', 'exportReceiptFile'],
  ['UC-02', BE + 'app/Bill/BillController.java', 'exportReceiptFile'],
  ['UC-02', BE + 'app/Bill/BillService.java', 'exportReceiptFile'],
  ['UC-02', BE + 'app/Bill/BillService.java', 'markBillsPaidAfterReceiptExport'],
  ['UC-02', BE + 'app/Bill/BillService.java', 'applyBillStatusUpdate'],
  ['UC-03', 'src/app/pages/course/course-schedule-excel-calendar/course-schedule-excel-calendar.component.ts', 'saveCourse'],
  ['UC-03', 'src/app/apis/course-query-api.service.ts', 'createCourse'],
  ['UC-03', BE + 'app/Course/CourseController.java', 'create'],
  ['UC-03', BE + 'app/Course/CourseService.java', 'create'],
  ['UC-03', BE + 'app/Course/CourseService.java', 'validateRequest'],
  ['UC-03', BE + 'app/Course/CourseService.java', 'requireSchedulingHours'],
  ['UC-03', BE + 'app/Course/CourseService.java', 'replaceAttends'],
  ['UC-03', BE + 'app/Student/StudentRepository.java', 'lockById'],
  ['UC-03', BE + 'app/StudentCourseBalance/StudentCourseBalanceService.java', 'requireSchedulingHours'],
  ['UC-04', 'src/app/pages/course/course-schedule-excel-calendar/course-schedule-excel-calendar.component.ts', 'saveAttendance'],
  ['UC-04', 'src/app/apis/course-query-api.service.ts', 'updateCourseAttendance'],
  ['UC-04', BE + 'app/Course/CourseController.java', 'updateAttendance'],
  ['UC-04', BE + 'app/Course/CourseService.java', 'updateAttendance'],
  ['UC-04', BE + 'app/Course/CourseService.java', 'validateAttendanceItem'],
  ['UC-04', BE + 'app/StudentClassBalanceLedger/StudentClassBalanceLedgerService.java', 'syncCourseAttendBalance'],
  ['UC-04', BE + 'app/StudentCourseBalance/StudentCourseBalanceService.java', 'syncForCourseAttend'],
  ['UC-05', 'src/app/pages/semester-transfer/semester-transfer-page.component.ts', 'triggerTransfer'],
  ['UC-05', 'src/app/apis/semester-transfer-api.service.ts', 'trigger'],
  ['UC-05', BE + 'app/SemesterTransfer/SemesterTransferController.java', 'trigger'],
  ['UC-05', BE + 'app/SemesterTransfer/SemesterTransferService.java', 'triggerManually'],
  ['UC-05', BE + 'app/SemesterTransfer/SemesterTransferService.java', 'requireHeadquarters'],
  ['UC-05', BE + 'app/SemesterTransfer/SemesterTransferService.java', 'executeTransfer'],
  ['UC-05', BE + 'app/SemesterTransfer/SemesterTransferService.java', 'transferStudentsToNextGrade'],
  ['UC-05', BE + 'app/SemesterTransfer/SemesterTransferService.java', 'buildNextGradeMap'],
];
const SC = (rows) => rows.map((r, i) => [String(i + 1), ...r]);
const SCEN = {
  'UC-01': SC([
    ['行政人員', '送出繳費單', '明細、代收款、訂金、額外折扣、備註', ':StudentBillFormPageComponent'],
    [':StudentBillFormPageComponent', '請求建立繳費單', 'payload', ':BillsApiService → :BillController'],
    [':BillController', '委派建立（權限 BILL:CREATE、分部範圍）', 'request', ':BillService'],
    [':BillService', '確認學生屬可管理分部', 'studentId、deptIds', ':BillService'],
    [':BillService', '取得適用學費版本', 'student', ':TuitionFeeVersionService'],
    [':BillService', '計算總額', '明細學費與補充費、代收款、訂金、折扣', ':BillService'],
    [':BillService', '儲存繳費單（未繳費）', 'bill', ':BillRepository'],
    [':BillService', '建立版本快照', 'savedBill', ':BillHistoryRepository'],
    [':BillService', '重算課程額度', 'null、savedBill', ':StudentCourseBalanceService'],
    [':BillService', '同步額度流水帳', 'savedBill、version', ':StudentClassBalanceLedgerService'],
    [':StudentBillFormPageComponent', '顯示結果', '繳費單或錯誤訊息', '行政人員'],
  ]),
  'UC-02': SC([
    ['行政人員', '勾選繳費單並列印收據', 'idList', ':PaymentDashboardPageComponent'],
    [':PaymentDashboardPageComponent', '請求匯出收據', 'idList', ':BillsApiService → :BillController'],
    [':BillController', '委派匯出（權限 BILL:UPDATE）', 'idList', ':BillService'],
    [':BillService', '逐筆確認分部範圍', 'id、deptIds', ':BillRepository'],
    [':BillService', '依範本產生收據 Excel', 'bills', ':BillService'],
    [':BillService', '［未繳費］標記已繳費並寫入繳費時間', 'bill', ':BillRepository'],
    [':BillService', '建立版本快照', 'savedBill', ':BillHistoryRepository'],
    [':BillService', '增加已購時數', 'previousBill、savedBill', ':StudentCourseBalanceService'],
    [':BillService', '寫入 BILL 流水帳', 'savedBill、version', ':StudentClassBalanceLedgerService'],
    [':PaymentDashboardPageComponent', '下載收據並顯示已繳費', 'Excel', '行政人員'],
  ]),
  'UC-03': SC([
    ['行政人員', '送出新課程', '日期、時段、科目、授課方式、老師、學生', ':CourseScheduleExcelCalendarComponent'],
    [':CourseScheduleExcelCalendarComponent', '請求建立課程', 'payload', ':CourseQueryApiService → :CourseController'],
    [':CourseController', '委派建立（權限 COURSE:CREATE、分部範圍）', 'request', ':CourseService'],
    [':CourseService', '驗證時段、科目、授課方式、老師與學生分部', 'request、deptIds', ':CourseService'],
    [':CourseService', '依學生 ID 排序鎖定學生', 'studentId', ':StudentRepository'],
    [':CourseService', '檢查可排時數', 'studentId、科目、授課方式、時段', ':StudentCourseBalanceService'],
    [':CourseService', '［足夠］儲存課程', 'course', ':CourseRepository'],
    [':CourseService', '建立未點名出席紀錄', '老師、學生', ':CourseAttendRepository'],
    [':CourseScheduleExcelCalendarComponent', '更新行事曆或顯示錯誤', '課程或錯誤訊息', '行政人員'],
  ]),
  'UC-04': SC([
    ['行政人員', '送出點名', '各人出席狀況與時數', ':CourseScheduleExcelCalendarComponent'],
    [':CourseScheduleExcelCalendarComponent', '請求更新點名', 'payload', ':CourseQueryApiService → :CourseController'],
    [':CourseController', '委派更新（權限 COURSE_ATTENDANCE:UPDATE）', 'request', ':CourseService'],
    [':CourseService', '取得課程之出席紀錄', 'courseId', ':CourseAttendRepository'],
    [':CourseService', '逐筆驗證時數與名單', 'item、course', ':CourseService'],
    [':CourseService', '［學生］寫入點名流水帳', 'attend、studentId、version', ':StudentClassBalanceLedgerService'],
    [':CourseService', '儲存出席紀錄', 'matchedAttends', ':CourseAttendRepository'],
    [':CourseService', '同步已消耗時數', 'studentId、科目、授課方式', ':StudentCourseBalanceService'],
    [':CourseScheduleExcelCalendarComponent', '更新課程視窗', '點名結果', '行政人員'],
  ]),
  'UC-05': SC([
    ['總部管理者', '確認並執行學年轉換', '升級規則、影響人數', ':SemesterTransferPageComponent'],
    [':SemesterTransferPageComponent', '請求執行', '—', ':SemesterTransferApiService → :SemesterTransferController'],
    [':SemesterTransferController', '委派執行（權限 SEMESTER_TRANSFER:TRIGGER）', '—', ':SemesterTransferService'],
    [':SemesterTransferService', '確認為總部', '分部範圍', ':SemesterTransferService'],
    [':SemesterTransferService', '確認本年度未執行', 'year', ':SemesterTransferHistoryRepository'],
    [':SemesterTransferService', '取得年級排序', '—', ':GradeService'],
    [':SemesterTransferService', '批次升級學生年級', '目前年級→下一年級', ':StudentRepository'],
    [':SemesterTransferService', '寫入轉換紀錄', '年度、手動、人數', ':SemesterTransferHistoryRepository'],
    [':SemesterTransferPageComponent', '顯示結果', '轉換人數、執行紀錄', '總部管理者'],
  ]),
};
module.exports = function () {
const d = new Doc(bump(base('D', '物件設計文件', 'Object Design Document', [], '繳費單規則修正後同步更新：UC-02 情境與循序圖權限（BILL:UPDATE）、設計觀察第 2～4 項改為已修正、方法行號重新擷取'), 'v1.2', '2026-11-09', '中華民國 115 年 11 月 9 日', '更新對應系統版本：繳費單規則修正已於 2026-11-05 提交（c21fd93）', '提交紀錄'));
d.h1('系統簡介');
d.h2('系統簡介與特色');
d.p('本系統為連鎖補習班總部與分部的內部營運管理平台，整合人員主檔、課表模板與排課、點名與拆課、學費試算與繳費單、收款確認、家長與分部繳費通知、教師時薪試算與學年轉換。物件設計以交易控制、學生資料列悲觀鎖定與課程額度檢查避免超額排課，並以繳費單版本快照與額度流水帳保留金額與時數之異動軌跡。');
d.h2('軟體架構圖');
d.fig('arch', '系統元件架構圖（與 C 文件相同）', 'C01_component_architecture.png', { maxHcm: 19 });
d.p('{{ref:arch}}與 {{xref:C:arch}} 相同，各層職責說明如下；部署架構見 C 文件第 2.3 節。');
d.h3('前端客戶端層');
d.p('系統前端以 Angular 開發之網頁呈現，總部與分部行政人員以瀏覽器操作。各功能皆由「查詢頁」與「表單頁」組成：查詢頁負責條件篩選、分頁列表與操作按鈕，表單頁則以同一畫面切換新增、檢視與修改模式。前端層只負責畫面呈現與操作流程，透過各功能之 API 服務以 HTTP 與後端溝通；學費試算、排課額度檢查與權限判斷等核心業務規則一律由後端執行，前端不重複實作，以確保前後端分離及計算結果一致。存取憑證過期時，前端會以更新憑證自動換發後重送請求，使用者不需重新登入。');
d.h3('Nginx 入口與安全邊界層');
d.p('系統不直接對網際網路公開服務。伺服器只對已加入補習班 Tailscale 網路之受信任裝置提供服務，作為第一層網路存取控制。Nginx 為系統之單一入口，負責提供前端網頁檔案，並將 /api/ 開頭之請求轉送至後端。請求進入後端時，先由 JWT 驗證過濾器檢查存取憑證是否有效並取得使用者身分，未登入或憑證失效者回應 401；請求處理完成後，再由操作紀錄過濾器記錄操作者、請求路徑與結果，並遮蔽密碼與憑證欄位，使所有操作皆可追溯。');
d.h3('後端應用層');
d.p('後端以 Spring Boot 開發，採分層式架構，分為 Controller 層、Service 層與 Repository 層，以達到職責分離之目的。');
d.num([
  '**Controller 層**：負責接收前端之 API 請求並驗證請求參數，同時以註記宣告該操作所需之權限代碼與分部範圍；權限與分部範圍由切面於進入方法前集中檢查，不符時回應 403。Controller 只作為請求進入系統之入口，驗證後即將請求轉交 Service 層處理，避免業務邏輯分散於介面層。',
  '**Service 層**：為系統之核心業務邏輯層，負責學費試算、開立繳費單、收款確認、排課額度檢查、點名與學年轉換等規則，並以交易確保同一操作之資料一併成功或一併回滾；排課時鎖定學生資料列，避免同時排課造成超額。繳費單異動時，Service 層建立版本快照並同步課程額度與流水帳，使金額與時數之變化皆可追溯。',
  '**Repository 層**：負責資料存取，集中處理與資料庫之互動，提供 Service 層一致之查詢與儲存介面；多條件查詢（如繳費儀表板之篩選）以組合查詢條件之方式建立。資料刪除採軟刪除，只標記為已刪除而保留原資料，供歷史查詢與稽核。',
]);
d.h3('背景排程與系統內通知');
d.p('系統之自動作業由後端內建之排程器執行，不另設獨立服務：每日 22:00 找出剩餘時數偏低之續讀學生並自動開立續費繳費單；每分鐘檢查是否到達總部設定之學年轉換時間，到期且本年度尚未執行時自動執行。排程器直接呼叫 Service 層之業務邏輯，並以系統身分記錄資料之建立者與修改者。系統內通知不使用推播或簡訊：總部投遞之分部繳費通知寫入資料庫，由分部於收件匣查詢；家長通知文字由系統產生，行政人員於系統外傳送後，再於系統中標記為已通知。');
d.h3('資料儲存層');
d.p('系統依資料性質區分兩種儲存方式。學生、課程、繳費單、課程額度與操作紀錄等交易資料保存於 PostgreSQL 關聯式資料庫，以交易確保資料一致，資料表結構以 Liquibase 管理版本；資料預定每日備份至兩台 NAS（見 C 文件第 2.3 節）。需要快速存取或具有時效之資料則保存於 Redis 記憶體資料庫，包括年級、科目等主檔選單與權限之快取、更新憑證及登入失敗次數，以減少資料庫查詢並支援登入失敗鎖定。');

d.h1('物件設計');
d.p('各模組類別圖皆依實際程式碼繪製。Controller、Service、Repository 只列主要方法（+ 公開、- 私有）；實體只列業務欄位，共同之稽核欄位省略；Repository 為介面。學校、年級、科目、分部等主檔結構與學生、老師相同，不另繪製。');
const MODS = [
  ['身分與權限模組', 'D01_class_identity.png', '身分與權限模組（{{ref:m1}}）負責帳號建立、登入驗證、角色權限與分部範圍之控管。系統不開放自行註冊，帳號一律由總部於「助理管理」建立，並指定角色與所屬分部。登入時，系統先檢查帳號是否因連續登入失敗而暫時鎖定，再比對以雜湊保存之密碼，成功後簽發存取憑證與更新憑證。授權分兩層把關：先依「角色 → 權限群組 → 權限代碼」確認使用者可以執行該操作，再依分部階層算出其可管理之分部，使使用者只能存取所屬分部及其下層分部之資料。此模組為其他模組提供使用者身分與分部範圍，是全系統資料隔離之基礎。'],
  ['人員主檔模組', 'D02_class_people.png', '人員主檔模組（{{ref:m2}}）負責學生與老師基本資料之維護。新增學生時，系統自動帶入目前生效之學費版本並設為續讀，作為日後開立繳費單之依據；新增老師時，系統檢查身分證字號不可重複。排課時，此模組提供學生與老師之選單：學生只列出該科目與授課方式尚有剩餘時數者，老師則排除該時段已有課者；並在排課時鎖定學生資料，避免同時排課造成超額。此模組之人員資料是排課、開單與時薪試算之共同基礎。'],
  ['課表模板與排課模組', 'D03_class_course.png', '課表模板與排課模組（{{ref:m3}}）負責每週固定課程之規劃與實際課程之建立。課表模板屬於單一分部並設定適用期間，同一分部之模板期間不可重疊；模板中以星期、時段、科目與授課方式描述每週課程及參與之老師與學生，另記錄老師之值班時段。行政人員預覽各週之建立狀態後，可勾選週次批次產生課程與值班，已建立者不重複產生。手動新增之課程與由模板產生之課程皆須通過排課額度檢查；此模組另負責點名與拆課，點名後同步學生之已消耗時數，已登錄點名時數之課程不可拆課。'],
  ['學費與繳費模組', 'D04_class_billing.png', '學費與繳費模組（{{ref:m4}}）負責學費設定、繳費單之建立與收款確認。學費依生效日期區分版本，單價依年級、授課方式與教師等級設定。開立繳費單時，系統依學生綁定之學費版本試算每列明細之學費與補充費，計算總額後存為「未繳費」，並保留版本快照。行政人員列印收據時，系統會將未繳費者改為已繳費並記錄繳費時間；也可於修改繳費單時變更繳費狀態，兩種方式皆會重算學生之已購時數。總部可將繳費資訊投遞給學生所屬分部，只要其中一筆失敗即整批回滾並記錄失敗。'],
  ['課程額度模組', 'D05_class_quota.png', '課程額度模組（{{ref:m5}}）是收費與上課兩條資料流之交會點，以「學生 × 科目 × 授課方式」記錄已購、已消耗與剩餘時數，並以流水帳記錄每次時數增減之來源（繳費、點名、退費）與版本。只有已繳費之繳費單會計入已購時數；排課時以「已購時數 − 已消耗時數 − 已預約未點名時數」判斷可排時數，不足即拒絕排課。學費與繳費模組、課表模板與排課模組為其主要使用者，使學生之時數在收款、排課與點名後皆保持一致。'],
  ['教師薪資模組', 'D06_class_wage.png', '教師薪資模組（{{ref:m6}}）負責老師單堂時薪之試算。總部可依老師、學生、課程類別（正式／儲備）、教師等級與科目設定加薪規則，條件留空表示不限。試算時，系統依授課學生人數取得對應之基本輔導費，再套用所有符合條件之加薪規則，回傳基本費、適用加薪與合計。此模組只做試算，不寫入資料庫，也不代表實際發放之薪資。'],
  ['學年轉換、統計與稽核模組', 'D07_class_transfer_audit.png', '學年轉換、統計與稽核模組（{{ref:m7}}）負責年度作業、首頁統計與操作紀錄。學年轉換僅限總部執行：系統先確認本年度尚未執行，再依年級排序將學生升至下一連續年級，並記錄轉換年度、執行方式與人數，每年度只能成功一次；除手動執行外，排程每分鐘檢查是否到達總部設定之時間並自動執行。首頁統計依可管理分部計算本月學生數、本月收益與近 12 個月趨勢，收益只計已繳費之繳費單。稽核方面，每個 API 請求完成後皆寫入操作紀錄，使操作可以追溯。'],
];
MODS.forEach(([name, file, text], i) => {
  d.h2(name);
  d.fig(`m${i + 1}`, `${name}類別圖`, file, { maxHcm: 19.5 });
  d.p(text);
});
d.h2('七大模組整合與相依');
d.fig('pkg', '七大模組相依圖', 'D08_package_dependency.png');
d.p('{{ref:pkg}}呈現七大模組之相依方向：身分與權限模組提供分部範圍給其他模組；課程額度模組同時被學費與繳費、課表模板與排課兩模組呼叫，並讀取其已繳費繳費單與出席紀錄，是收費與上課兩條資料流的交會點。');

d.h1('使用案例之細部設計');
d.h2('設計方法');
d.p('本章依老師〈AI 時代的細部設計〉簡報第 2 部分之流程（第 35 頁）：先以 B 文件之使用案例圖與規格確認角色與相關之使用案例（對應流程之「擴充的 use case」），再以情境表列出需要後端處理之步驟並完成責任指派（第 36 頁），再繪製每個訊息皆對應一個方法之循序圖（第 37 頁），最後依程式反畫並以審查清單比對差異（第 40、41 頁）。循序圖之生命線標示為「類別（檔名）」，訊息名稱取自實際方法（宣告位置見{{ref:methods}}）；HTTP 請求以「POST /api/…」表示前端 API 服務與 Controller 之間的呼叫；計算細節以自呼叫加註說明。');
d.p('生命線依 BCE 分類以 UML 圖示區分物件角色：«boundary»（邊界物件）為使用者或排程進入系統之處，包括前端畫面元件、後端 Controller 與排程器，以及接收請求與回應錯誤之 JwtAuthenticationFilter、GlobalExceptionHandler；«control»（控制物件）為協調流程之 Service、權限切面與前端路由守衛；«entity»（領域物件，淡黃色）為 Bill、Course 等 JPA 實體，以「«create»」或建構子表示建立，以實體之方法表示讀寫（getter／setter 由 Lombok 依欄位產生）；未標類別之方框為技術元件（前端 API 服務、Repository、Mapper、JwtUtils 等）。此為物件角色之分類，系統之設計層次判定見第 5.2 節。');
d.p('本專案之文件分工：B 文件之系統循序圖為「邏輯層級」（使用者、畫面、系統三者之黑箱互動），本章為「細部設計層級」（類別、方法與交易邊界）。此分工為本專案文件之用法，簡報並未對兩者提出明確定義。');
const UCS = [['UC-01', '開立繳費單', ['D09a_seq_uc01_tuition_calc.png', '學費試算細部循序圖'], ['D09b_seq_uc01_create_bill.png', '建立繳費單細部循序圖'], '總額由 BillService.calculateTotalFee 計算（非 Bill 實體）；繳費單建立、版本快照與額度同步在同一交易內；新繳費單為未繳費，syncForBill 與 syncBillBalance 執行後時數差為 0。'],
  ['UC-02', '確認收款（列印收據）', ['D10_seq_uc02_receipt_paid.png', '列印收據與收款確認細部循序圖'], null, '列印收據會同時將未繳費者改為已繳費，因此需 BILL:UPDATE 權限（2026-11-04 由 BILL:READ 調整）；替代路徑為修改繳費單狀態（同為 BILL:UPDATE）。兩路徑均重算已購時數並寫入流水帳。'],
  ['UC-03', '新增課程', ['D11_seq_uc03_create_course.png', '新增課程與排課額度檢查細部循序圖'], null, 'Controller 只委派；CourseService 依學生 ID 排序後逐一 lockById 再呼叫 requireSchedulingHours，避免並發超額與死結；任一學生不足即中止，不建立課程。'],
  ['UC-04', '課程點名', ['D12_seq_uc04_attendance.png', '課程點名細部循序圖'], null, '先完成全部驗證再套用，避免部分寫入（CourseAttendanceDurationTest.validThenInvalidBatchHasNoAttendanceOrBalanceWrites 驗證）；學生點名寫入流水帳並同步已消耗時數，同一學生只同步一次。'],
  ['UC-05', '學年轉換（手動執行）', ['D13_seq_uc05_semester_transfer.png', '學年轉換細部循序圖'], null, '前端以 headquartersGuard 限制頁面，後端再以 requireHeadquarters 檢查；以 synchronized 與 existsByTransferYear 確保每年度只執行一次；buildNextGradeMap 僅對 order 連續之年級建立對照。'],
];
const IMPL = { ...Object.fromEntries(UCS.map((r) => [r[0], r[4]])), ...MORE.IMPL };
const SCEN_ALL = { ...SCEN, ...MORE.SCEN };
// 第 4 章之圖先登記編號，供對照表引用
const FIGID = { 'D16_seq_fr13_route_access.png': 'fr13', 'D17_seq_fr14_api_permission.png': 'fr14', 'D39_seq_fr73_auto_bill.png': 'fr73', 'D40_seq_fr74_semester_auto.png': 'fr74' };
UC.forEach((u, i) => {
  const n = Number(u.id.slice(3));
  d.h2(`${u.id} ${u.name}`);
  d.p(`使用案例圖見 {{xref:B:ucc${u.id.slice(3)}}}；使用案例描述、系統畫面（{{xref:B:scr${u.id.slice(3)}}}）與資料元素（{{xref:B:de${u.id.slice(3)}}}）見 B 文件第 3.2.${i + 1} 節；系統循序圖見 {{xref:B:ssd${n}}}。`);
  d.h3('情境表');
  d.table(`sc${n}`, `${u.id} ${u.name}情境表`, [{ h: '#', w: 0.5 }, { h: '主詞', w: 3 }, { h: '動作', w: 3 }, { h: '其他資料／物件', w: 2.6 }, { h: '受詞', w: 3 }], SCEN_ALL[u.id], { fontSize: 17 });
  d.landscape();
  d.h3('細部循序圖');
  MORE.SEQ[u.id].forEach(([file, cap], k) => {
    const id = `seq${n}${'abcde'[k]}`;
    FIGID[file] = id;
    d.fig(id, `${u.id} ${cap}`, file);
  });
  d.portrait();
  d.h3('責任指派與實作對照');
  d.p(IMPL[u.id]);
});
d.h2('反畫審查結果');
d.p('依簡報第 41 頁之反畫審查清單，將上述循序圖與 2026-10-12 初稿（B、C 文件之敘述與 Mermaid 圖）及實作比對，結果如{{ref:review}}。');
d.table('review', '細部循序圖反畫審查結果表', [{ h: '檢查項目', w: 2 }, { h: '在圖上看什麼', w: 2.6 }, { h: '本專案結果', w: 5.4 }], [
  ['多出的參與者', '設計沒有的 lifeline（SQL、driver、SDK）', '未發現：資料存取皆經 Repository；BillService 直接使用 Apache POI 產生 Excel，屬函式庫呼叫，於圖中以自呼叫註記。'],
  ['發送者換人', '原屬實體之計算改由 Service 執行', '繳費單總額由 BillService.calculateTotalFee 計算，與簡報第 37 頁 Expert 示例（Order.total()）不同，列為設計觀察 1。'],
  ['少掉的步驟', '設計有而程式沒有、或程式有而初稿沒寫', '初稿缺少「收款確認」步驟與列印收據改狀態之行為，已新增 UC-02 與{{ref:seq2a}}。'],
  ['框不見了', 'alt、opt、loop 消失', '初稿未表達額度不足、點名驗證失敗、非總部與重複執行等分支，已以 alt 與 loop 補上。'],
  ['觸發順序錯', '先呼叫後收到輸入', '未發現：學費於明細條件選定時試算，送出時才建立繳費單。'],
  ['activation 沒結束', '一個方法包住後續所有呼叫', 'BillService.create、CourseService.create 各自包住儲存與額度同步，屬交易邊界需要，Controller 僅委派。'],
], { fontSize: 18 });
d.h2('設計觀察與建議設計');
d.p('下列為比對後之觀察；第 2～4 項經使用者決議後已於 2026-11-04 修正程式並補單元測試，其餘標示「建議設計」者尚未實作，僅供後續討論。');
d.table('obs', '設計觀察與建議設計表', [{ h: '#', w: 0.5 }, { h: '觀察', w: 4.5 }, { h: '影響', w: 2.6 }, { h: '建議設計（未實作）／狀態', w: 3.4 }], [
  ['1', '繳費單總額於 BillService.calculateTotalFee 計算', '金額規則分散於 Service', '可移至 Bill 實體（Expert）；屬受保護公式，變更前須補特徵測試'],
  ['2', '列印收據（原為 BILL:READ）同時將繳費單改為已繳費', '具讀取權限者即可改變帳務狀態', '已修正：收據端點改需 BILL:UPDATE（TC-20）'],
  ['3', '未通知分部即通知家長時拋出 IllegalStateException，經全域例外處理回應 500', '使用者看到伺服器錯誤而非業務訊息', '已修正：改拋 BusinessException（INVALID_PARAMETER），回應 400 並保留原訊息（TC-16）'],
  ['4', '修改繳費單可直接改寫 parent_notified，未檢查 branch_notified', '與 FR-6.2 前置條件不一致', '已修正：由未通知改為已通知時檢查已通知分部；已標記之舊資料仍可修改（TC-19）'],
  ['5', '退費後既有未來排課可能超過剩餘額度（deferred-work.md）', '可能出現已排課但額度不足', '需產品規則；退費前端尚無畫面'],
], { fontSize: 18, split: true });

d.h1('共用機制與系統排程之細部設計');
d.p('B 文件之 33 項功能需求中，29 項屬於 UC-01～UC-18 之使用案例，其情境表、細部循序圖與責任指派見第 3 章；其餘 4 項沒有使用者直接操作之使用案例：頁面存取控管（FR-1.3）與 API 權限與分部範圍（FR-1.4）為每次操作皆由系統執行之共用機制，自動開立續費繳費單（FR-7.3）與學年轉換自動執行（FR-7.4）由系統排程觸發，其細部循序圖見本章。功能需求與使用案例、細部循序圖之對照如{{ref:ucmap}}。');
d.p('繪製規則與第 3 章相同：生命線標示為「類別（檔名）」，並依 BCE 分類以圖示區分邊界物件、控制物件與領域物件，每個訊息皆對應程式中之方法，HTTP 請求以「方法 路徑」表示前端 API 服務與 Controller 之間的呼叫，物件內部之判斷以註記說明；各訊息之方法皆已與原始碼比對，確認定義於接收訊息之類別。');
d.h2('功能需求與使用案例對照');
const FR_FILES = {
  'FR-1.1': ['D14_seq_fr11_login_logout.png'], 'FR-1.2': ['D15_seq_fr12_user_account.png'], 'FR-1.3': ['D16_seq_fr13_route_access.png'], 'FR-1.4': ['D17_seq_fr14_api_permission.png'],
  'FR-2.1': ['D18_seq_fr21_department.png'], 'FR-2.2': ['D19_seq_fr22_school_subject_grade.png'], 'FR-2.3': ['D20_seq_fr23_tuition_draft.png'],
  'FR-3.1': ['D21_seq_fr31_teacher.png'], 'FR-3.2': ['D22_seq_fr32_raise_rule.png'], 'FR-3.3': ['D23_seq_fr33_hourly_wage.png'],
  'FR-4.1': ['D24_seq_fr41_student.png'], 'FR-4.2': ['D25_seq_fr42_student_schedule.png'], 'FR-4.3': ['D09a_seq_uc01_tuition_calc.png', 'D09b_seq_uc01_create_bill.png'],
  'FR-4.4': ['D26_seq_fr44_bill_history_import.png'], 'FR-4.5': ['D27_seq_fr45_print_bill.png', 'D10_seq_uc02_receipt_paid.png'], 'FR-4.6': ['D10_seq_uc02_receipt_paid.png'],
  'FR-5.1': ['D28_seq_fr51_template.png'], 'FR-5.2': ['D29_seq_fr52_curriculum.png'], 'FR-5.3': ['D30_seq_fr53_duplicate_template.png'], 'FR-5.4': ['D31_seq_fr54_generate_courses.png'],
  'FR-5.5': ['D32_seq_fr55_template_alert.png'], 'FR-5.6': ['D11_seq_uc03_create_course.png'], 'FR-5.7': ['D11_seq_uc03_create_course.png'], 'FR-5.8': ['D12_seq_uc04_attendance.png'], 'FR-5.9': ['D33_seq_fr59_split_course.png'],
  'FR-6.1': ['D34_seq_fr61_payment_dashboard.png'], 'FR-6.2': ['D35_seq_fr62_parent_notice.png'], 'FR-6.3': ['D36_seq_fr63_branch_notice.png'], 'FR-6.4': ['D37_seq_fr64_branch_inbox.png'],
  'FR-7.1': ['D38_seq_fr71_home_statistic.png'], 'FR-7.2': ['D13_seq_uc05_semester_transfer.png'], 'FR-7.3': ['D39_seq_fr73_auto_bill.png'], 'FR-7.4': ['D40_seq_fr74_semester_auto.png'],
};
d.table('ucmap', '功能需求與使用案例對照表', [{ h: '功能需求', w: 1.2 }, { h: '名稱', w: 3.4 }, { h: '使用案例', w: 1.6 }, { h: '細部循序圖', w: 3.6 }],
  FR.map((f) => [f.id, f.name, f.uc || '—（本章）', FR_FILES[f.id].map((x) => `{{ref:${FIGID[x]}}}`).join('、')]), { fontSize: 18, split: true });
d.h2('共用機制');
d.p('頁面存取控管與 API 權限檢查不屬於單一使用案例，而是所有使用案例共用之前置步驟：前端依角色與分部只顯示可用之選單與頁面，後端則於每支 API 以切面檢查權限代碼與分部範圍，缺少設定時預設拒絕（fail closed）。');
d.landscape();
d.fig('fr13', `FR-1.3 ${FR.find((f) => f.id === 'FR-1.3').name}細部循序圖`, 'D16_seq_fr13_route_access.png');
d.fig('fr14', `FR-1.4 ${FR.find((f) => f.id === 'FR-1.4').name}細部循序圖`, 'D17_seq_fr14_api_permission.png');
d.portrait();
d.h2('系統排程');
d.p('自動開立續費繳費單與學年轉換自動執行由排程器於設定時間觸發，沒有使用者參與，故未畫入使用案例圖（B 文件第 3.1 節）；排程器為面向時間之邊界物件，以系統身分執行並保留稽核欄位。');
d.landscape();
d.fig('fr73', `FR-7.3 ${FR.find((f) => f.id === 'FR-7.3').name}細部循序圖`, 'D39_seq_fr73_auto_bill.png');
d.fig('fr74', `FR-7.4 ${FR.find((f) => f.id === 'FR-7.4').name}細部循序圖`, 'D40_seq_fr74_semester_auto.png');
d.portrait();
d.h2('各模組設計要點');
d.bullets([
  `**${MODULES[1]}**：登入時系統依序檢查帳號是否因連續失敗而暫時鎖定、比對以雜湊保存之密碼，成功後簽發存取憑證；帳號一律由總部建立。前端依角色與分部之設定只顯示可用之選單與頁面，真正之授權則由後端於每支 API 檢查權限代碼與分部範圍，設定缺漏時預設拒絕。`,
  `**${MODULES[2]}**：分部以階層方式保存上下層關係，新增分部時一併寫入階層，供查詢可管理分部範圍；學校、科目、年級為一般主檔，科目與年級另行快取並於異動時清除；建立新學費版本時複製最新之單價表，單價依年級、授課方式與教師等級維護。`,
  `**${MODULES[3]}**：老師以身分證字號檢查不重複；加薪規則以條件欄位描述，條件留空表示不限；單堂時薪試算依學生人數決定授課方式、查詢基本輔導費並逐條比對加薪規則，只讀取資料，不寫入資料庫。`,
  `**${MODULES[4]}**：學生之所屬分部與學費版本於建立時決定，並檢查在可管理範圍內；學生課表只列出該生有出席紀錄之課程，從學生課表新增課程時沿用 UC-03 之排課額度檢查；匯入歷史繳費單只預先帶入開單表單之明細；列印繳費單只產生 Excel，不改變繳費狀態。`,
  `**${MODULES[5]}**：課表模板屬於單一分部，同分部之期間不得重疊；模板課程與值班以星期與時段描述；由模板建立課程時逐日產生課程，已建立者略過、可重複執行，並與手動排課共用排課額度檢查；拆課須維持總時數不變且尚未登錄點名時數，先沖銷原課程，再依拆分後之課程重新建立。`,
  `**${MODULES[6]}**：繳費儀表板依篩選條件組合查詢，並限於可管理分部；家長通知文字由系統依範本產生，由行政人員於系統外傳送，標記已通知前須已通知分部；通知分部僅限總部投遞，整批在同一交易內處理，失敗時記錄並回滾；分部於收件匣查詢投遞給所屬分部之通知。`,
  `**${MODULES[7]}**：首頁統計限可管理分部，營收只計已繳費之繳費單；自動續費開單與學年轉換由排程觸發，以系統身分執行並保留稽核欄位，重複觸發也不會重複建立。`,
]);

d.h1('設計層次與設計模式');
d.h2('設計方法');
d.p('本章依老師〈AI 時代的細部設計〉簡報第 1、3、6 部分評估本系統之物件設計，並只用簡報之兩把尺：解耦以「一個需求改變時，要修改幾個檔案」衡量，內聚以「一個類別有幾個改變的理由」衡量，另檢查依賴之方向（第 8、9 頁）。先以固定之變更情境判定本系統所在之設計層次（第 10～24 頁），再以耦合度實驗統計實際需求變更所修改之檔案（第 65 頁），最後依「壞味道 → 重構手法 → pattern」對照表（第 47 頁）說明採用與未採用之設計模式，並列出重構候選。');
d.p('所列 pattern 以簡報所列課上教過者為限（第 5 頁：Controller、Expert、Creator、Strategy、Factory、Adapter、Bridge、Proxy、Command、Template Method、Composite、Iterator），另依第 101 頁之對照表使用舊 J2EE pattern 之現代名稱（Repository、DTO、依賴注入等）。簡報強調先有痛點再用 pattern（第 46、104 頁），因此每個採用之 pattern 皆說明其解決之重複或變化；找不到對應痛點者列為未採用並說明理由。本章之數量與行為皆依原始碼統計與核對。');
d.p('本章同時回答簡報之自我檢核題：本系統適合停在哪一層（第 30 頁第 4 題，第 5.2 節）、以耦合度實驗評估需求變更之影響範圍（第 70 頁第 5 題，第 5.3 節），以及舊 J2EE pattern 之現代對應（第 107 頁第 4 題，第 5.5 節）。');

d.h2('設計層次判定');
d.p('簡報以同一個下單使用案例比較五種設計層次（第 11～22 頁）。依各層次之特徵逐項對照本系統，結果如{{ref:lv}}。');
d.table('lv', '設計層次判定表', [{ h: '層次', w: 1.7 }, { h: '簡報之特徵', w: 2.6 }, { h: '本系統之情況', w: 5.2 }, { h: '判定', w: 1.3 }], [
  ['1 單一 Controller', 'Controller 直接讀寫資料庫、呼叫外部服務', '32 個 Controller 接收請求後委派 Service，資料存取不在 Controller 中；唯一例外為 BillController 為組出分部通知之寄件者姓名而直接查詢 UserRepository（{{ref:refac}}第 5 項）', '不屬於'],
  ['2 BCE', 'Entity 自己讀寫資料庫', '41 個 JPA 實體不存取資料庫，由 Repository 載入與儲存', '不屬於'],
  ['3 分層＋Repository', 'API → Service → Repository → DB，每層只呼叫下一層；Service 管交易', '38 個 Repository 集中資料存取；36 個類別以 @Transactional 標示交易邊界，例如 BillService.create 之儲存、版本快照與額度同步在同一交易內', '屬於'],
  ['4 Strategy／Factory／Adapter', '為常變之業務規則與外部服務開擴充點', '學費單價以 tuition_fee 依版本 × 年級 × 授課方式 × 教師等級查表，加薪規則以 raise_rule 之條件欄位比對，差異以資料表達；系統未串接付款或訊息等外部服務', '未採用（第 5.6 節）'],
  ['5 Hexagonal', '核心定義 port，不依賴框架與資料庫', 'Service 直接依賴 Spring Data JPA 之 Repository 介面與 JPA 實體', '未採用（{{xref:C:adr}}）'],
], { fontSize: 18 });
d.p('仿簡報第 10 頁之五個固定變更情境，依本系統之業務訂定 C1～C5，另加本系統特有之 C6（新增 API 之權限控管）；並依第 16 頁之格式列出每個情境要改的地方，結果如{{ref:chg}}，✓ 表示只要新增，△ 表示要小改，✗ 表示牽一髮動全身。');
d.table('chg', '變更情境與變更檢驗表', [{ h: '#', w: 0.6 }, { h: '變更情境', w: 2.2 }, { h: '它在測什麼', w: 1.6 }, { h: '要改的地方', w: 5.6 }, { h: '影響', w: 0.8 }], [
  ['C1a', '調整學費單價或新增學費版本', '業務規則的擴充點', '於「學費工作底稿」新增版本並維護單價（tuition_fee_version、tuition_fee），不改程式', '✓'],
  ['C1b', '調整多師折扣、月數折扣率或教材補充費', '業務規則的擴充點', '改 BillService 之常數：TEACHER_COUNT_DISCOUNT_UNIT（師資人數每多一位折 100 元）、MONTH_DISCOUNT_RATES（滿 3 個月 95 折、滿 6 個月 9 折）、SUPPLEMENT_FEE_PER_MONTH（教材補充費每月 200 元），並重新部署', '△'],
  ['C2', '更換快取服務（Redis）', '外部服務的隔離', '主檔快取經 Spring Cache 之 CacheManager，只需改 RedisCacheConfig；但 Refresh Token 與登入失敗次數由 AuthService、JwtUtils 直接使用 Redis 客戶端，PermissionService 之權限快取（ReactiveJsonCache）亦同，須一併改寫', '△'],
  ['C3', '更換資料庫（PostgreSQL → 其他）', '資料存取的隔離', '查詢多為 Spring Data 方法與 JPQL，可隨方言切換；但 4 個 Repository 共 6 段原生 SQL（BasicGuidanceFeeRepository 使用 PostgreSQL 之 jsonb）、19 個 Liquibase 變更檔含原生 SQL，實體亦以 uuid 欄位型別定義', '△'],
  ['C4', '加一個入口（系統排程）', '流程能不能重用', '學年轉換：SemesterTransferScheduler 與手動執行共用 executeTransfer。自動開單：BillAutoAddScheduler 呼叫 BillService.triggerAutoAddBills，沿用 calculateTotalFee、snapshotHistory、syncForBill、syncBillBalance，但其 createSystemBill 與手動開單之 create 各寫一次相同之步驟順序（{{ref:refac}}第 2 項）', '△'],
  ['C5', '不連資料庫測試業務規則', '可測試性', 'Service 以建構子注入 Repository，22 個測試檔中 17 個以 Mockito 假物件測試，不需資料庫；權限與分部範圍取自 SecurityContextUtil 與 DeptScopeContext 之靜態方法，相關測試須先設定安全內容', '✓'],
  ['C6', '新增一支須權限與分部範圍控管之 API', '橫切規則的集中', '於 Controller 方法加 @RequirePermission（類別已標示 @DeptRequire 者自動套用分部範圍），並以 Liquibase 新增權限代碼；PermissionAspect、DeptScopeAspect 不需修改', '✓'],
], { fontSize: 17, split: true });
d.p('本系統屬於層次 3，與 C 文件第 2.2 節之判定相同。依簡報第 24 頁，以 CRUD 為主、規則少之系統停在層次 3 即足夠。本系統除主檔維護外，業務規則集中於開單、收款、排課額度與點名，但這些規則之變化多為數值與條件（單價、加薪條件），可以資料表維護，而非計算方式種類之增加，因此不需要層次 4 之擴充點。以 C1a 與 C3 說明：調整學費單價只需新增資料（✓）；更換資料庫須改寫部分原生 SQL（△），但本系統並無更換資料庫之規劃，依簡報第 23 頁「把隔離花在真正會變的地方」，不值得為此付出層次 5 之結構。C1b 則顯示折扣與補充費寫在程式中，列為重構候選（{{ref:refac}}第 4 項）。');

d.h2('耦合度實驗');
d.p('依簡報第 65 頁之耦合度實驗，以本專案實際完成之三次需求變更，統計修改之程式檔（不含新增之單元測試），結果如{{ref:cpl}}。');
d.table('cpl', '需求變更之耦合度實驗表', [{ h: '需求變更', w: 2.8 }, { h: '修改之程式檔', w: 3.3 }, { h: '未受影響', w: 2 }, { h: '影響範圍小的原因', w: 2.9 }], [
  ['未登入或 Token 失效時改回應 401（原為 403），使前端能刷新 Token 後重送（2026-11-09）', '新增 ApiAuthenticationEntryPoint；SecurityConfig 加入設定（2 檔）', '前端（authInterceptor 原已處理 401）、全部 Controller 與 Service', 'Strategy：Spring Security 只依賴 AuthenticationEntryPoint 介面，換上新實作即可'],
  ['密碼改以 BCrypt 雜湊，登入時將舊有明碼升級（2026-11-11）', '新增 PasswordHasher；AuthService、UserService 改用（3 檔）', 'Controller、Repository、資料表結構與前端', '雜湊集中於一個類別，兩個使用端只改呼叫'],
  ['繳費單三條規則：列印收據改需 BILL:UPDATE、未通知分部即通知家長改回 400、修改時檢查已通知分部（2026-11-04）', 'BillController 改一個權限註記；BillService 加入檢查（2 檔）', 'PermissionAspect、前端與其他模組', 'Proxy：權限由切面集中檢查，變更權限只改註記之代碼'],
], { fontSize: 18 });
d.p('三次變更皆只修改 2～3 個程式檔，且未波及前端與其他模組，為簡報所稱解耦之操作型證據。反之，若開單流程要增加一個步驟（例如開單後寫入通知），手動開單之 create 與自動開單之 createSystemBill 兩處都要修改（{{ref:refac}}第 2 項）。');

d.h2('採用之設計模式');
d.p('依簡報第 47 頁之「壞味道 → 重構手法 → pattern」對照表，本系統採用之 GRASP 與 GoF pattern 如{{ref:pat}}，其中三個 GoF pattern 之角色如{{ref:patcls}}。');
d.table('pat', '採用之設計模式表', [{ h: 'Pattern', w: 1.7 }, { h: '痛點（不用時會怎樣）', w: 2.6 }, { h: '本系統之類別與做法', w: 5.4 }, { h: '對應', w: 1.1 }], [
  ['Controller（GRASP）', '系統操作沒有固定入口，流程散在頁面或各處', '32 個 @RestController 接收系統操作並委派 Service；排程器直接呼叫 Service，不經 Controller', 'C4'],
  ['Expert（GRASP，部分）', '資訊在甲身上卻由乙處理，規則分散', 'Bill.prePersistBillDefaults 由繳費單自己帶入繳費期限（建立後 7 天）；總額則仍由 BillService.calculateTotalFee 計算（{{ref:obs}}第 1 項）', '—'],
  ['Proxy（Guard）', '29 個 Controller 共 186 處權限檢查、12 個 Controller 之分部範圍若寫在各方法，重複且容易遺漏', 'Spring AOP 為 Controller 產生代理：PermissionAspect（@Before）先比對權限代碼，DeptScopeAspect（@Around）設定 DeptScopeContext 後才 proceed 至原方法；不符時拋出例外，由全域例外處理回應 403', 'C6'],
  ['Proxy（Cache）', '主檔選單每次查詢都讀資料庫', 'NumbersOfWeekService、SubjectService、GradeService、TeachingMethodService、TeacherLevelService 以 @Cacheable 等註記經代理將查詢結果快取於 Redis；Service 之 @Transactional 亦由代理開啟與提交交易', 'C2'],
  ['Template Method', '每個 Filter 都要重寫「每個請求只執行一次」之相同骨架', 'OncePerRequestFilter.doFilter（final）固定流程並呼叫 doFilterInternal；JwtAuthenticationFilter、OperationLogFilter、RequestLoggingFilter 只覆寫 doFilterInternal', '—'],
  ['Strategy', '框架之預設行為不符需求，卻不能修改框架', 'Spring Security 只依賴 AuthenticationEntryPoint 介面，ApiAuthenticationEntryPoint 改為回應 401；Spring Data 只依賴 AuditorAware 介面，AuditorProvider 提供排程之系統身分或目前登入者，供 BaseEntity 自動填入 created_by、updated_by', '{{ref:cpl}}第 1 項'],
], { fontSize: 17, split: true });
d.fig('patcls', '設計模式角色類別圖', 'D41_class_design_patterns.png', { maxHcm: 18.5 });
d.p('{{ref:patcls}}以 GoF 之角色名稱（«…»）標示三個 pattern 之參與類別，灰底者為框架提供或產生，其餘為本系統撰寫。Proxy 之檢查即 B 文件系統循序圖中「權限與分部範圍」生命線所示之步驟（例如{{xref:B:ssd1}}）；Spring Boot 預設以 CGLIB 產生 Controller 之子類別作為代理，因此圖中代理以繼承表示。三者皆由框架提供骨架，本系統撰寫之部分為切面、Filter 之 doFilterInternal 與兩個策略實作。');

d.h2('舊 J2EE pattern 之現代對應');
d.p('簡報第 101 頁將舊投影片之 J2EE pattern 對應到今天常見之做法，本系統之對應如{{ref:j2ee}}。');
d.table('j2ee', '舊 J2EE pattern 與本系統對照表', [{ h: '舊名稱', w: 2.1 }, { h: '今天常見的對應（簡報）', w: 2.5 }, { h: '本系統', w: 6.2 }], [
  ['Front Controller', 'API Gateway／Web 框架路由', 'Nginx 將 /api/ 轉送後端，由 Spring MVC 之 DispatcherServlet 依路徑分派至 Controller'],
  ['Application Controller', 'Use case 的 Controller／Service', '32 個 RestController 與其委派之 Service'],
  ['Data Access Object', 'Repository', '38 個 Spring Data JPA Repository 介面；其中 19 個繼承 JpaSpecificationExecutor，以 Specification 組合動態查詢條件（例如繳費儀表板）'],
  ['Transfer Object', 'DTO', '117 個資料傳輸類別（如 BillCreateModal、BillViewModal），由 24 個 MapStruct Mapper 與實體互轉，Controller 不直接回傳實體'],
  ['Service Locator', '依賴注入（DI）', '後端以建構子注入，前端以 inject() 取得服務；測試以 Mockito 假物件替換（C5）'],
  ['Business Delegate', 'Adapter／API client', '前端 src/app/apis 之 14 個 API 服務，頁面不直接組 HTTP 請求'],
  ['Session Facade', 'Application Service', 'Service 方法作為一個操作之進入點，例如 BillService.create 一次完成儲存、版本快照與額度同步，Controller 只呼叫一個方法'],
], { fontSize: 18 });

d.h2('未採用之設計模式與理由');
d.p('簡報第 104 頁提醒「沒有痛點的抽象，就是負債」。下列 pattern 經檢查，本系統未出現其對應之痛點，因此未採用；若日後需求改變，再依第 24 頁「痛了再往上重構」之原則引入。');
d.table('nopat', '未採用之設計模式與理由表', [{ h: 'Pattern', w: 1.6 }, { h: '適用之痛點（簡報）', w: 2.2 }, { h: '本系統之情況', w: 5 }, { h: '何時再考慮', w: 2 }], [
  ['Strategy（業務規則）', '型別分支之 if 鏈', '學費只有一種計算方式：依 tuition_fee 單價與師資人數加總，扣除多師折扣後乘以月數與月數折扣率；差異在單價等資料，而非計算方式', '出現第二種計費方式（例如包月）時'],
  ['Factory、Adapter', '多家外部服務、介面形狀不一', '收款於櫃台完成，系統只列印收據並標記已繳費；家長通知由行政人員於系統外傳送；使用中之功能未串接付款或訊息服務', '串接線上付款或簡訊時'],
  ['Command', '操作要排隊、核准或撤銷', '繳費單狀態由 Service 直接更新；退費僅有後端 API、前端無畫面，目前無核准佇列或撤銷之需求', '加入主管核准或退費撤銷時'],
  ['Composite', '巢狀結構之特例', '課表模板只包含一層模板課程與值班，無遞迴之巢狀結構', '模板需包含子模板時'],
  ['Bridge', '兩個獨立變化之維度', '未發現兩個需各自擴充之維度', '—'],
  ['Iterator', '走訪集合', '由 Java 集合、Stream 與 Spring Data 之分頁（Page）提供，不另設計', '—'],
  ['Hexagonal（層次 5）', '多入口、多外部服務、長期維護', '入口只有前端與排程，外部服務只有 PostgreSQL 與 Redis', '見{{xref:C:adr}}'],
], { fontSize: 18, split: true });

d.h2('重構候選與建議設計');
d.p('依簡報第 3 部分之「壞味道 → 手法」，本系統之重構候選如{{ref:refac}}，皆尚未實作。第 1～4 項涉及金額與開單流程，依簡報第 48 頁應先以特徵測試固定現有行為，再一次一個手法重構。');
d.table('refac', '重構候選表', [{ h: '#', w: 0.5 }, { h: '壞味道', w: 1.4 }, { h: '位置與徵兆', w: 4.2 }, { h: '建議手法（未實作）', w: 3.6 }, { h: '改善', w: 1 }], [
  ['1', '臃腫的類別', 'BillService 約 2,300 行，同時負責學費試算、開單、列印繳費單與收據、家長通知與自動開單，有多個改變的理由', 'Extract Class：將收據匯出、自動開單分出各自之 Service', '內聚'],
  ['2', '重複的步驟骨架', 'BillService.create 與 createSystemBill 皆依序執行 calculateTotalFee、儲存、snapshotHistory、syncForBill、syncBillBalance', 'Extract Method：抽出共用之「儲存繳費單」步驟', 'C4'],
  ['3', '發送者換人', '總額由 BillService.calculateTotalFee 計算，而非擁有明細之 Bill', 'Move Method：移至 Bill（Expert；同{{ref:obs}}第 1 項）', '內聚'],
  ['4', '規則寫死在程式', '多師折扣、月數折扣率與教材補充費為 BillService 之常數', '改為主檔設定由行政人員維護；變化在數值而非計算方式，不需 Strategy', 'C1b'],
  ['5', '跨層存取', 'BillController 直接查詢 UserRepository 以組出分部通知之寄件者姓名', 'Move Method：移至 BillDepartmentNotificationService', '分層'],
], { fontSize: 18, split: true });

d.appendix('A', '範本章節對照表');
d.table('mapD', 'D 文件範本章節與整編處理對照表', [{ h: '範本章節', w: 2.4 }, { h: '現有內容（初稿）', w: 2.4 }, { h: '缺漏項目', w: 2.4 }, { h: '補充依據', w: 2.4 }, { h: '處理方式', w: 2.2 }], [
  ['壹、系統簡介與特色', '已有', '收款確認', '程式核對', '保留並修正'],
  ['壹、軟體架構圖與五層說明', 'Mermaid', '—', 'C 文件', '改用 C 文件之元件架構圖'],
  ['貳、六大模組物件設計', '七模組 Mermaid 類別圖', '私有方法、列舉、修正後職責', '原始碼', '重繪 PlantUML 並修正'],
  ['貳、六大模組設計（整合）', '整合類別圖', '模組相依方向', '服務相依', '改為模組相依圖'],
  ['（範本無）情境表、細部循序圖', '無', '老師簡報要求之方法', '簡報第 35–42 頁', '新增第 3 章（UC-01～UC-18）'],
  ['（範本無）反畫審查、方法對照', '無', '設計與程式之一致性證據', '簡報第 41 頁、原始碼行號', '新增第 3.7、3.8 節與附錄 B'],
  ['（範本無）共用機制與系統排程循序圖', '無', '未對應使用案例之功能需求亦須有細部設計', '老師要求、簡報第 35–41 頁', '新增第 4 章（4 張）與功能需求對照表'],
  ['（範本無）設計層次與設計模式', '無', '設計層次、變更影響與採用 pattern 之依據', '老師要求、簡報第 1、3、6 部分', '新增第 5 章'],
], { fontSize: 18 });
d.landscape();
d.appendix('B', '循序圖方法與原始碼對照表');
const rows = METHODS.map(([uc, rel, m]) => { const ln = lineOf(rel, m); return [uc, m, rel.replace('FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/', 'backend/…/'), ln ? String(ln) : '未找到']; });
d.table('methods', '細部循序圖訊息與原始碼宣告位置對照表', [{ h: 'UC', w: 0.9 }, { h: '方法', w: 3 }, { h: '檔案', w: 8 }, { h: '行號', w: 0.9 }], rows, { fontSize: 16, note: '註：行號以 2026-11-09 工作目錄（提交 c21fd93）之原始碼於建置時自動擷取；領域物件之 getter／setter 由 Lombok @Getter／@Setter 依欄位產生，無方法宣告行，不另列。' });
d.portrait();
d.lineOf = lineOf; d.METHODS = METHODS;
return d;
};
