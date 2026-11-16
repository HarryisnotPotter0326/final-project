const fs = require('fs');
const { Doc } = require('./lib');
const { bump, base, ROOT, FR, MODULES, UC } = require('./common');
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
d.p('{{ref:arch}}與 {{xref:C:arch}} 相同；各層職責之完整說明見 C 文件第 2 章，以下摘要與物件設計相關之要點。');
d.h3('前端客戶端層');
d.p('Angular 頁面元件只做流程協調，經 *ApiService 呼叫後端；金額計算與額度檢查一律由後端執行。');
d.h3('Nginx 入口與安全邊界層');
d.p('部署時伺服器只對已加入補習班 Tailscale 網路之受信任裝置提供服務，作為第一層網路存取控制（見 C 文件第 2.3 節）；Nginx 提供靜態檔案並將 /api/ 轉送後端；後端以 JwtAuthenticationFilter 驗證 Token、OperationLogFilter 記錄操作。');
d.h3('後端應用層');
d.p('Controller 宣告權限與分部範圍並委派 Service；Service 負責交易、鎖定與跨模組協調；Repository 集中資料存取並以軟刪除保留歷史。');
d.h3('背景排程與系統內通知');
d.p('BillAutoAddScheduler 與 SemesterTransferScheduler 直接呼叫 Service；分部通知寫入資料庫，由收件匣查詢。');
d.h3('資料儲存層');
d.p('PostgreSQL 保存交易資料並以 Liquibase 管理版本，資料預定每日備份至兩台 NAS（見 C 文件第 2.3 節）；Redis 保存主檔快取、Refresh Token 與登入失敗次數。');

d.h1('物件設計');
d.p('各模組類別圖皆依實際程式碼繪製。Controller、Service、Repository 只列主要方法（+ 公開、- 私有）；實體只列業務欄位，BaseEntity 之共同稽核欄位省略；Repository 為介面。學校、年級、科目、分部等主檔結構與學生、老師相同，不另繪製。');
const MODS = [
  ['身分與權限模組', 'D01_class_identity.png', '帳號建立、登入驗證、角色權限與分部範圍。帳號由「助理管理」呼叫 UserController.create 建立並以 user_role_dept 指定角色與分部。AuthService 先以 Redis 檢查是否鎖定，再比對 BCrypt 密碼，成功後由 JwtUtils 簽發 Token 並將 Refresh Token 存入 Redis。授權分兩層：PermissionAspect 依「角色 → 群組 → 權限」比對權限代碼；DeptScopeAspect 透過 DeptScopeService 以 dept_closure 取得可管理分部。驗證碼、忘記密碼與身份切換方法仍在程式中，但前端無使用入口（BX-03、BX-09、BX-10）。'],
  ['人員主檔模組', 'D02_class_people.png', '學生與老師資料。新增學生時由 TuitionFeeVersionService.resolveVersionForNewStudent 帶入學費版本並設為續讀；老師身分證字號以 existsByNationalId 檢查不重複。排課選單由 StudentService.listCourseSelections 經課程額度模組列出尚有剩餘時數之學生，TeacherService.listCourseSelections 以 findOccupiedTeacherIdsByCourseTime 排除該時段已有課之老師。StudentRepository.lockById 以悲觀鎖供排課使用。'],
  ['課表模板與排課模組', 'D03_class_course.png', 'Template 定義分部與期間（ensureNoOverlap 確保同分部不重疊）；Curriculum 以星期、時段、科目、授課方式描述課程，成員記錄於 CurriculumMember；TutorCurriculum 描述值班。TemplateCourseGenerationService.preview 列出各週建立狀態，generate 呼叫 CourseService.createGeneratedCourseFromCurriculum 與 TutorDutyService 產生課程與值班。CourseService 負責排課額度檢查、點名與拆課。'],
  ['學費與繳費模組', 'D04_class_billing.png', 'TuitionFeeVersion 以生效日期區分版本，TuitionFee 依年級、授課方式、教師等級記錄單價。BillService.calculateTuitionFee 試算學費；create 儲存未繳費之繳費單並建立 BillHistory 快照；exportReceiptFile 產生收據並經 markBillsPaidAfterReceiptExport 將未繳費者改為已繳費；update 以 applyBillStatusUpdate 維護狀態。BillDepartmentNotificationService.deliver 僅總部可投遞，失敗時由 BillDepartmentNotificationAuditService 記錄。BillStatus 之「已通知」「已退費」未被使用。'],
  ['課程額度模組', 'D05_class_quota.png', 'StudentCourseBalance 以學生 × 科目 × 授課方式記錄已購、已消耗與剩餘時數；StudentClassBalanceLedger 以 BILL、COURSE_ATTEND、REFUND 記錄每次增減與來源版本。calculateSnapshot 只計已繳費繳費單；requireSchedulingHours 以（已購 − 已消耗）× 60 − 已預約未點名分鐘判斷可排。BillService 與 CourseService 為主要呼叫端。'],
  ['教師薪資模組', 'D06_class_wage.png', 'RaiseRule 依老師、學生、課程類別（正式／儲備）、教師等級與科目設定加薪金額；HourlyWageService.calculateDetail 從 BasicGuidanceFee 取得基本費並套用符合條件之加薪規則，回傳基本費、適用加薪與合計，不寫入資料庫。'],
  ['學年轉換、統計與稽核模組', 'D07_class_transfer_audit.png', 'SemesterTransferService.triggerManually 經 requireHeadquarters、existsByTransferYear 後，以 buildNextGradeMap 建立連續年級對照並批次更新學生；SemesterTransferScheduler 每分鐘呼叫 triggerAutomaticallyIfDue。StatisticService 從繳費單與學生資料統計首頁數據。OperationLogFilter 於回應後經 OperationLogService 寫入操作紀錄。'],
];
MODS.forEach(([name, file, text], i) => {
  d.h2(name);
  d.fig(`m${i + 1}`, `${name}類別圖`, file, { maxHcm: 19.5 });
  d.p(`{{ref:m${i + 1}}}說明：${text}`);
});
d.h2('七大模組整合與相依');
d.fig('pkg', '七大模組相依圖', 'D08_package_dependency.png');
d.p('{{ref:pkg}}呈現七大模組之相依方向：身分與權限模組提供分部範圍給其他模組；課程額度模組同時被學費與繳費、課表模板與排課兩模組呼叫，並讀取其已繳費繳費單與出席紀錄，是收費與上課兩條資料流的交會點。');

d.h1('核心使用案例之細部設計');
d.h2('設計方法');
d.p('本章依老師〈AI 時代的細部設計〉簡報第 2 部分之流程（第 35 頁）：先以 B 文件之使用案例圖與規格確認角色與相關之使用案例（對應流程之「擴充的 use case」），再以情境表列出需要後端處理之步驟並完成責任指派（第 36 頁），再繪製每個訊息皆對應一個方法之循序圖（第 37 頁），最後依程式反畫並以審查清單比對差異（第 40、41 頁）。循序圖之生命線標示為「類別（檔名）」，訊息名稱取自實際方法（宣告位置見{{ref:methods}}）；HTTP 請求以「POST /api/…」表示前端 API 服務與 Controller 之間的呼叫；計算細節以自呼叫加註說明。');
d.p('本專案之文件分工：B 文件之系統循序圖為「邏輯層級」（使用者、畫面、系統三者之黑箱互動），本章為「細部設計層級」（類別、方法與交易邊界）。此分工為本專案文件之用法，簡報並未對兩者提出明確定義。');
const UCS = [['UC-01', '開立繳費單', ['D09a_seq_uc01_tuition_calc.png', '學費試算細部循序圖'], ['D09b_seq_uc01_create_bill.png', '建立繳費單細部循序圖'], '總額由 BillService.calculateTotalFee 計算（非 Bill 實體）；繳費單建立、版本快照與額度同步在同一交易內；新繳費單為未繳費，syncForBill 與 syncBillBalance 執行後時數差為 0。'],
  ['UC-02', '確認收款（列印收據）', ['D10_seq_uc02_receipt_paid.png', '列印收據與收款確認細部循序圖'], null, '列印收據會同時將未繳費者改為已繳費，因此需 BILL:UPDATE 權限（2026-11-04 由 BILL:READ 調整）；替代路徑為修改繳費單狀態（同為 BILL:UPDATE）。兩路徑均重算已購時數並寫入流水帳。'],
  ['UC-03', '新增課程（排課額度檢查）', ['D11_seq_uc03_create_course.png', '新增課程與排課額度檢查細部循序圖'], null, 'Controller 只委派；CourseService 依學生 ID 排序後逐一 lockById 再呼叫 requireSchedulingHours，避免並發超額與死結；任一學生不足即中止，不建立課程。'],
  ['UC-04', '課程點名', ['D12_seq_uc04_attendance.png', '課程點名細部循序圖'], null, '先完成全部驗證再套用，避免部分寫入（CourseAttendanceDurationTest.validThenInvalidBatchHasNoAttendanceOrBalanceWrites 驗證）；學生點名寫入流水帳並同步已消耗時數，同一學生只同步一次。'],
  ['UC-05', '學年轉換（手動執行）', ['D13_seq_uc05_semester_transfer.png', '學年轉換細部循序圖'], null, '前端以 headquartersGuard 限制頁面，後端再以 requireHeadquarters 檢查；以 synchronized 與 existsByTransferYear 確保每年度只執行一次；buildNextGradeMap 僅對 order 連續之年級建立對照。'],
];
UCS.forEach(([id, name, f1, f2, impl], i) => {
  d.h2(`${id} ${name}`);
  d.p(`使用案例圖見 {{xref:B:ucc${id.slice(3)}}}；使用案例描述、系統畫面（{{xref:B:scr${id.slice(3)}}}）與資料元素（{{xref:B:de${id.slice(3)}}}）見 B 文件第 3.2.${i + 1} 節；系統循序圖見 {{xref:B:ssd${i + 1}}}。`);
  d.h3('情境表');
  d.table(`sc${i + 1}`, `${id} ${name}情境表`, [{ h: '#', w: 0.5 }, { h: '主詞', w: 3 }, { h: '動作', w: 3 }, { h: '其他資料／物件', w: 2.6 }, { h: '受詞', w: 3 }], SCEN[id], { fontSize: 17 });
  d.landscape();
  d.h3('細部循序圖');
  d.fig(`seq${i + 1}a`, `${id} ${f1[1]}`, f1[0]);
  if (f2) d.fig(`seq${i + 1}b`, `${id} ${f2[1]}`, f2[0]);
  d.portrait();
  d.h3('責任指派與實作對照');
  d.p(impl);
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
  ['5', '退費後既有未來排課可能超過剩餘額度（deferred-work.md）', '可能出現已排課但額度不足', '需產品規則；退費前端尚無畫面（BX-01）'],
], { fontSize: 18, split: true });

d.h1('各使用案例之細部循序圖');
d.p('依課程要求，每個使用案例皆須有對應之循序圖。B 文件共 33 個使用案例（FR-1.1～FR-7.4），各有一張使用案例圖（B 文件第 3.1.2 節）與一張細部循序圖，對應如{{ref:ucmap}}：UC-01～UC-05 涵蓋其中 7 個，其細部循序圖連同情境表與責任指派見第 3 章；其餘 26 個使用案例與「列印繳費單」（FR-4.5 之另一路徑）共 27 張細部循序圖見本章。');
d.p('繪製規則與第 3 章相同：生命線標示為「類別（檔名）」，每個訊息皆對應程式中之方法，HTTP 請求以「方法 路徑」表示前端 API 服務與 Controller 之間的呼叫，物件內部之判斷以註記說明；各訊息之方法皆已與原始碼比對，確認定義於接收訊息之類別。');
d.h2('使用案例與循序圖對照');
const UC_DIAG = { 1: 'uc1', 2: 'uc1', 3: 'uc1', 4: 'uc2', 5: 'uc2', 6: 'uc3', 7: 'uc3' };
const SEQ_OF = {
  'FR-1.1': ['fr11'], 'FR-1.2': ['fr12'], 'FR-1.3': ['fr13'], 'FR-1.4': ['fr14'],
  'FR-2.1': ['fr21'], 'FR-2.2': ['fr22'], 'FR-2.3': ['fr23'],
  'FR-3.1': ['fr31'], 'FR-3.2': ['fr32'], 'FR-3.3': ['fr33'],
  'FR-4.1': ['fr41'], 'FR-4.2': ['fr42'], 'FR-4.3': ['seq1a', 'seq1b'], 'FR-4.4': ['fr44'], 'FR-4.5': ['fr45', 'seq2a'], 'FR-4.6': ['seq2a'],
  'FR-5.1': ['fr51'], 'FR-5.2': ['fr52'], 'FR-5.3': ['fr53'], 'FR-5.4': ['fr54'], 'FR-5.5': ['fr55'], 'FR-5.6': ['seq3a'], 'FR-5.7': ['seq3a'], 'FR-5.8': ['seq4a'], 'FR-5.9': ['fr59'],
  'FR-6.1': ['fr61'], 'FR-6.2': ['fr62'], 'FR-6.3': ['fr63'], 'FR-6.4': ['fr64'],
  'FR-7.1': ['fr71'], 'FR-7.2': ['seq5a'], 'FR-7.3': ['fr73'], 'FR-7.4': ['fr74'],
};
d.table('ucmap', '使用案例與細部循序圖對照表', [{ h: '使用案例', w: 1.1 }, { h: '名稱', w: 3 }, { h: '使用案例圖', w: 2.2 }, { h: '細部循序圖', w: 2.6 }, { h: '核心使用案例', w: 1.3 }],
  FR.map((f) => [f.id, f.name, `{{xref:B:ucd${f.id.slice(3).replace('.', '')}}}`, SEQ_OF[f.id].map((r) => `{{ref:${r}}}`).join('、'), f.uc || '—']), { fontSize: 18, split: true });
d.h2('各模組設計要點');
d.bullets([
  `**${MODULES[1]}**：登入由 AuthService 協調失敗鎖定（Redis）、密碼比對（PasswordHasher，BCrypt）與 Token 簽發（JwtUtils）；帳號一律由總部經 UserService 建立。頁面存取由前端守衛與 FrontendRouteAccessService 回傳之選單設定控制，真正之授權則由 PermissionAspect 與 DeptScopeAspect 於每支 API 檢查，缺漏時預設拒絕。`,
  `**${MODULES[2]}**：分部以 dept_closure 保存祖先與後代關係，新增時由 DeptService.createClosure 寫入，供分部範圍查詢；學校、科目、年級為一般主檔，科目與年級另以 Redis 快取並於異動時清除；新學費版本複製最新單價表，單價依年級 × 授課方式 × 教師等級維護。`,
  `**${MODULES[3]}**：老師以身分證字號檢查不重複；加薪規則以條件欄位描述（空值表示不限）；單堂時薪試算由 HourlyWageService 依學生人數決定授課方式、查詢基本輔導費並逐條比對加薪規則，只讀不寫。`,
  `**${MODULES[4]}**：學生之分部與學費版本於建立時決定並檢查在可管理範圍內；學生課表依出席紀錄篩出該生之課程，新增課程沿用 UC-03 之排課額度檢查；匯入歷史繳費單只預填開單表單；列印繳費單只產生 Excel，不改變繳費狀態。`,
  `**${MODULES[5]}**：課表模板屬於單一分部且同分部期間不得重疊；模板課程與值班以星期與時段描述；由模板建立課程時逐日呼叫 CourseService.createGeneratedCourseFromCurriculum，已建立者略過、可重複執行，並與手動排課共用排課額度檢查；拆課須總時數不變且尚未登入時數，先沖銷原課程再依子課程重新建立。`,
  `**${MODULES[6]}**：繳費儀表板以 Specification 組合查詢條件並限於可管理分部；家長通知文字由主檔模板產生，由行政人員於系統外傳送，標記已通知前須已通知分部；通知分部限總部投遞，整批同一交易，失敗時記錄稽核並回滾；分部於收件匣查詢投遞至所屬分部之通知。`,
  `**${MODULES[7]}**：首頁統計限可管理分部，營收只計已繳費之繳費單；自動續費開單與學年轉換由排程器觸發，以系統身分執行並保留稽核欄位，重複觸發不會重複建立。`,
]);
const SEQ_FIGS = {
  1: [['fr11', 'FR-1.1', 'D14_seq_fr11_login_logout.png'], ['fr12', 'FR-1.2', 'D15_seq_fr12_user_account.png'], ['fr13', 'FR-1.3', 'D16_seq_fr13_route_access.png'], ['fr14', 'FR-1.4', 'D17_seq_fr14_api_permission.png']],
  2: [['fr21', 'FR-2.1', 'D18_seq_fr21_department.png'], ['fr22', 'FR-2.2', 'D19_seq_fr22_school_subject_grade.png'], ['fr23', 'FR-2.3', 'D20_seq_fr23_tuition_draft.png']],
  3: [['fr31', 'FR-3.1', 'D21_seq_fr31_teacher.png'], ['fr32', 'FR-3.2', 'D22_seq_fr32_raise_rule.png'], ['fr33', 'FR-3.3', 'D23_seq_fr33_hourly_wage.png']],
  4: [['fr41', 'FR-4.1', 'D24_seq_fr41_student.png'], ['fr42', 'FR-4.2', 'D25_seq_fr42_student_schedule.png'], ['fr44', 'FR-4.4', 'D26_seq_fr44_bill_history_import.png'], ['fr45', 'FR-4.5', 'D27_seq_fr45_print_bill.png', '列印繳費單']],
  5: [['fr51', 'FR-5.1', 'D28_seq_fr51_template.png'], ['fr52', 'FR-5.2', 'D29_seq_fr52_curriculum.png'], ['fr53', 'FR-5.3', 'D30_seq_fr53_duplicate_template.png'], ['fr54', 'FR-5.4', 'D31_seq_fr54_generate_courses.png'], ['fr55', 'FR-5.5', 'D32_seq_fr55_template_alert.png'], ['fr59', 'FR-5.9', 'D33_seq_fr59_split_course.png']],
  6: [['fr61', 'FR-6.1', 'D34_seq_fr61_payment_dashboard.png', '繳費狀況查詢'], ['fr62', 'FR-6.2', 'D35_seq_fr62_parent_notice.png'], ['fr63', 'FR-6.3', 'D36_seq_fr63_branch_notice.png', '通知分部'], ['fr64', 'FR-6.4', 'D37_seq_fr64_branch_inbox.png']],
  7: [['fr71', 'FR-7.1', 'D38_seq_fr71_home_statistic.png'], ['fr73', 'FR-7.3', 'D39_seq_fr73_auto_bill.png'], ['fr74', 'FR-7.4', 'D40_seq_fr74_semester_auto.png']],
};
d.landscape();
for (let m = 1; m <= 7; m++) {
  d.h2(`${MODULES[m]}`);
  SEQ_FIGS[m].forEach(([id, fr, file, nm]) => {
    const name = nm || FR.find((f) => f.id === fr).name;
    d.fig(id, `${fr} ${name}細部循序圖`, file);
  });
}
d.portrait();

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
  ['Command', '操作要排隊、核准或撤銷', '繳費單狀態由 Service 直接更新；退費僅有後端 API、前端無畫面（BX-01），目前無核准佇列或撤銷之需求', '加入主管核准或退費撤銷時'],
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
  ['（範本無）情境表、細部循序圖', '無', '老師簡報要求之方法', '簡報第 35–42 頁', '新增第 3 章（UC-01～UC-05）'],
  ['（範本無）反畫審查、方法對照', '無', '設計與程式之一致性證據', '簡報第 41 頁、原始碼行號', '新增第 3.7、3.8 節與附錄 B'],
  ['（範本無）各使用案例循序圖', '無', '每個使用案例對應一張循序圖', '老師要求、簡報第 35–41 頁', '新增第 4 章（27 張）與對照表'],
  ['（範本無）設計層次與設計模式', '無', '設計層次、變更影響與採用 pattern 之依據', '老師要求、簡報第 1、3、6 部分', '新增第 5 章'],
], { fontSize: 18 });
d.landscape();
d.appendix('B', '循序圖方法與原始碼對照表');
const rows = METHODS.map(([uc, rel, m]) => { const ln = lineOf(rel, m); return [uc, m, rel.replace('FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/', 'backend/…/'), ln ? String(ln) : '未找到']; });
d.table('methods', '細部循序圖訊息與原始碼宣告位置對照表', [{ h: 'UC', w: 0.9 }, { h: '方法', w: 3 }, { h: '檔案', w: 8 }, { h: '行號', w: 0.9 }], rows, { fontSize: 16, note: '註：行號以 2026-11-09 工作目錄（提交 c21fd93）之原始碼於建置時自動擷取。' });
d.portrait();
d.lineOf = lineOf; d.METHODS = METHODS;
return d;
};
