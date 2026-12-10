// 跨文件共用資料（單一來源）
const ROOT = '/Users/mai0326/Angular_Project/向品補習班/FinalProject';
// rev：v1.1 修訂說明（依使用者 2026-11-04 回覆，G 文件 P9）
const base = (code, title, titleEn, extraInfo = [], rev = '') => ({
  code, title, titleEn, courseLine: '115 學年度資訊系統專案設計', rocDate: '中華民國 115 年 11 月 5 日',
  logo: `${ROOT}/src/assets/images/central-academy-logo.png`,
  cover: { topic: '中央補習班內部管理系統', advisor: '許智誠 教授', leader: '羅傳勛 115423029', members: ['洪緯承 115423030', '陳薇珊 115423017', '鄭宇涵 115423028'] },
  info: [
    ['文件名稱', `${code} ${title}（${titleEn}）`],
    ['文件識別碼', `SE-${code}`],
    ['版本', 'v1.1（Word 整編版）'],
    ['文件狀態', '整編完成，待文件提交人審查（見待確認事項）'],
    ['編製日期', '2026-11-05（v1.0：2026-11-04）'],
    ['對應系統版本', '程式基準：提交 c21fd93（2026-11-05，含繳費單規則修正）；文件初稿：提交 8d8d2f9（2026-10-12）'],
    ['相關文件', 'A 軟體專案管理規劃文件、B 軟體需求分析文件、C 軟體設計文件、D 物件設計文件、G AI 應用文件'],
    ['編製方式', '以生成式 AI（Claude Code）依程式碼證據整編，過程與檢核紀錄見 G 文件'],
    ...extraInfo,
  ],
  revisions: [
    ['v0.1', '2026-10-12', `Markdown 初稿（docs/project-management/${code}-${title}.md）`, '提交 217ca7c～8d8d2f9'],
    ['v1.0', '2026-11-04', '依程式碼重新核對並整編為 Word；修正初稿與實作不一致處、補齊範本章節、重繪 PlantUML 圖形、建立跨文件追溯', '本次整編（修訂清單見附錄）'],
    ...(rev ? [['v1.1', '2026-11-05', rev, '使用者回覆（G 文件提示詞 P9）']] : []),
  ],
});

// 功能需求（FR）：A 功能清單、B 需求規格與追溯矩陣共用
const FR = [
  // 1 帳號與權限
  { id: 'FR-1.1', m: 1, name: '登入與登出', actor: '行政人員', desc: '帳號密碼登入取得 Access Token（15 分鐘）與 Refresh Token（7 天，HttpOnly Cookie）；Access Token 過期時前端自動刷新並重送；15 分鐘內失敗 5 次即暫時鎖定（自第一次失敗起 15 分鐘後解除）。', fe: '/login', be: 'POST /api/auth/login、/refresh、/logout', impl: 'AuthController、AuthService、JwtUtils；auth.interceptor.ts、AuthSessionService', tests: 'auth-api.service.spec、auth-session.service.spec、auth.interceptor.spec（已執行）', uc: 'UC-06' },
  { id: 'FR-1.2', m: 1, name: '帳號建立與管理', actor: '總部管理者（業務分工）', desc: '系統不開放自行註冊；帳號由「助理管理」新增，設定姓名、帳號、密碼、角色、所屬分部與狀態；可修改助理資料，停用帳號時修改狀態。', fe: '/assistants/new、/assistants/:id/edit', be: 'POST /api/users、PUT /api/users/{id}', impl: 'UserController、UserService', tests: '無對應自動化測試', uc: 'UC-07' },
  { id: 'FR-1.3', m: 1, name: '頁面存取控管', actor: '行政人員', desc: '「系統管理員」角色開放全部頁面；其他角色依 frontend_route_access_rule 之分部與角色設定開放，未設定者僅見首頁；直接輸入網址時由 pageAccessGuard 套用與側欄選單相同之規則，不開放之頁面導回首頁；限總部之頁面（助理、分部、學費工作底稿、加薪規則、學年轉換）非總部一律不可進入，學年轉換頁另以 headquartersGuard 限總部。', fe: 'authGuard、pageAccessGuard、headquartersGuard', be: 'GET /api/frontend-route-access', impl: 'FrontendRouteAccessService；FrontendAccessService', tests: 'frontend-access.service.spec（已執行）', uc: '' },
  { id: 'FR-1.4', m: 1, name: 'API 權限與分部範圍', actor: '總部管理者', desc: '每支業務 API 以 @RequirePermission 檢查權限代碼；持有分部資料者以 @DeptRequire 解析可管理分部（含 dept_closure 下層），權限缺失時預設拒絕。', fe: '—', be: '全部業務 Controller', impl: 'PermissionAspect、DeptScopeAspect、DeptScopeService', tests: 'PermissionAspectTest、TutorDutyServiceScopeTest（已執行）', uc: '' },
  // 2 主檔維護
  { id: 'FR-2.1', m: 2, name: '分部管理', actor: '總部管理者（業務分工）', desc: '分部查詢、新增、檢視、修改、刪除；新增時須選擇上層分部並寫入分部階層。', fe: '/departments', be: '/api/depts', impl: 'DeptController、DeptService', tests: 'DeptServiceTest、department-form-page.spec（已執行）', uc: 'UC-09' },
  { id: 'FR-2.2', m: 2, name: '學校、科目與年級管理', actor: '行政人員', desc: '維護學校、科目與年級；年級排序（order）不可重複，並決定學年轉換之下一年級。', fe: '/schools、/subjects、/grades', be: '/api/schools、/api/subjects、/api/grades', impl: 'SchoolService、SubjectService、GradeService', tests: 'GradeServiceTest、GradeCacheTest、grade-form-page.spec（已執行）', uc: 'UC-08' },
  { id: 'FR-2.3', m: 2, name: '學費工作底稿', actor: '總部管理者（業務分工）', desc: '建立學費版本（名稱、生效日期），於內容頁依年級、授課方式、教師等級維護單價。', fe: '/tuition-drafts、/tuition-drafts/:id/content', be: '/api/tuition-fee-versions、/api/tuition-fees', impl: 'TuitionFeeVersionService、TuitionFeeService', tests: 'TuitionFeeVersionServiceTest（已執行）', uc: 'UC-09' },
  // 3 老師管理
  { id: 'FR-3.1', m: 3, name: '老師管理', actor: '行政人員', desc: '維護老師資料（教師等級、身分證字號不可重複、銀行帳戶、到職日、餐費）。', fe: '/teachers', be: '/api/teachers', impl: 'TeacherController、TeacherService', tests: '無對應自動化測試', uc: 'UC-10' },
  { id: 'FR-3.2', m: 3, name: '加薪規則', actor: '總部管理者（業務分工）', desc: '依老師、學生、課程類別（正式／儲備）、教師等級、科目設定加薪金額；條件空值表示不限。', fe: '/raise-rules', be: '/api/raise-rules', impl: 'RaiseRuleController、RaiseRuleService', tests: '無對應自動化測試', uc: 'UC-11' },
  { id: 'FR-3.3', m: 3, name: '單堂時薪試算', actor: '行政人員', desc: '選擇老師、科目、課程類別（一對二可選第二位學生）計算基本費、適用加薪與合計；僅試算，不寫入資料庫、不代表歷史結薪。', fe: '/teachers/:id/wage', be: 'POST /api/hourly-wages', impl: 'HourlyWageService.calculateDetail', tests: 'HourlyWageDetailTest、teacher-wage-page.spec（已執行）', uc: 'UC-10' },
  // 4 學生與繳費
  { id: 'FR-4.1', m: 4, name: '學生管理', actor: '行政人員', desc: '學生查詢、新增、檢視、修改、刪除；新生自動帶入目前生效學費版本並設為續讀。', fe: '/students', be: '/api/students', impl: 'StudentService、TuitionFeeVersionService.resolveVersionForNewStudent', tests: 'StudentServiceTest、TuitionFeeVersionServiceTest（已執行）', uc: 'UC-12' },
  { id: 'FR-4.2', m: 4, name: '學生課表', actor: '行政人員', desc: '以行事曆檢視單一學生課程並新增、修改、刪除、拆課；排課選單僅列該組合尚有剩餘時數之學生。', fe: '/students/:id/schedules', be: '/api/course、/api/course/schedule', impl: 'StudentScheduleExcelCalendarComponent、CourseService', tests: 'student-schedule-course-form-page.spec、student-schedule-course-dialog.spec（已執行）', uc: 'UC-13' },
  { id: 'FR-4.3', m: 4, name: '開立繳費單與學費試算', actor: '行政人員', desc: '每列明細選定科目、授課方式、週堂數、教師等級與堂數後自動試算學費與補充費；新開繳費單狀態為未繳費，不計入已購時數。', fe: '/students/:studentId/bills/new', be: 'POST /api/bills/fee/tuition、POST /api/bills', impl: 'BillService.calculateTuitionFee、BillService.create', tests: '無直接自動化測試（測試設計 TC-01～TC-05）', uc: 'UC-01' },
  { id: 'FR-4.4', m: 4, name: '匯入歷史繳費單', actor: '行政人員', desc: '選擇學生過去的繳費單版本作為範本建立新繳費單。', fe: '/students/:studentId/bills/new/history', be: 'GET /api/bills/students/{id}/history、/api/bills/history/{historyId}/{version}', impl: 'BillService.listStudentBillHistory、getHistory', tests: '無對應自動化測試', uc: 'UC-01' },
  { id: 'FR-4.5', m: 4, name: '列印繳費單與收據', actor: '行政人員', desc: '勾選多筆繳費單批次產生繳費單或收據 Excel；列印收據會將未繳費者標記為已繳費並寫入繳費時間，因此需 BILL:UPDATE 權限（列印繳費單仍為 BILL:READ）。', fe: '繳費儀表板、繳費單列表', be: 'POST /api/bills/file/tuition-fee、/api/bills/file/reciepts', impl: 'BillService.exportTuitionFeeFile、exportReceiptFile', tests: 'BillServiceNotificationRuleTest（已執行）；TC-06～TC-08', uc: 'UC-02' },
  { id: 'FR-4.6', m: 4, name: '收款確認與繳費狀態維護', actor: '行政人員', desc: '於修改繳費單將狀態改為已繳費或未繳費（改回未繳費會清除繳費時間）；狀態異動時建立版本快照並重算已購時數與流水帳。', fe: '/students/:studentId/bills/:billId/edit', be: 'PUT /api/bills/{id}', impl: 'BillService.update、applyBillStatusUpdate', tests: 'StudentClassBalanceLedgerServiceTest（已執行，改回未繳費時回沖時數）', uc: 'UC-02' },
  // 5 課程管理
  { id: 'FR-5.1', m: 5, name: '課表模板', actor: '行政人員', desc: '建立課表模板並設定所屬分部與期間；同一分部模板期間不可重疊。', fe: '/course-templates', be: '/api/template', impl: 'TemplateService（ensureNoOverlap）', tests: '無對應自動化測試', uc: 'UC-14' },
  { id: 'FR-5.2', m: 5, name: '模板內容設定', actor: '行政人員', desc: '於模板預覽頁安排學生課程（星期、時段、科目、授課方式、老師、學生）與老師值班時段。', fe: '/course-templates/:id/schedule', be: '/api/template/curriculum、/api/template/tutor', impl: 'CurriculumService、TutorCurriculumService', tests: '無對應自動化測試', uc: 'UC-14' },
  { id: 'FR-5.3', m: 5, name: '複製模板', actor: '行政人員', desc: '選擇既有模板複製並編輯。', fe: '/course-templates', be: 'POST /api/template/duplicate', impl: 'TemplateService.duplicate', tests: '無對應自動化測試', uc: 'UC-14' },
  { id: 'FR-5.4', m: 5, name: '由模板建立課程', actor: '行政人員', desc: '預覽各週建立狀態（已建立、部分建立、未建立），勾選週次後批次產生課程與值班，已建立者不重複產生；產生課程同樣經排課額度檢查。', fe: '/course-templates', be: 'GET /api/template/{id}/generation-preview、POST /{id}/generate', impl: 'TemplateCourseGenerationService', tests: 'TemplateCourseGenerationServiceTest、course-template-query-page.spec（已執行）', uc: 'UC-14' },
  { id: 'FR-5.5', m: 5, name: '課表提醒', actor: '行政人員', desc: '於課表模板頁顯示模板相關提醒訊息。', fe: '/course-templates', be: 'GET /api/template/alert', impl: 'TemplateService.getAlert', tests: '無對應自動化測試', uc: 'UC-14' },
  { id: 'FR-5.6', m: 5, name: '課程查詢與行事曆', actor: '行政人員', desc: '以 Excel 樣式行事曆檢視課程與老師值班，新增、修改、刪除課程；老師選單排除該時段已有課者。', fe: '/courses', be: '/api/course、/api/course/schedule、/api/course/tutor', impl: 'CourseScheduleExcelCalendarComponent、CourseService', tests: 'course-schedule-course-form-page.spec（已執行）', uc: 'UC-03' },
  { id: 'FR-5.7', m: 5, name: '排課額度檢查', actor: '行政人員', desc: '新增或修改課程時依學生 ID 排序鎖定學生資料列，以「已購時數 − 已消耗時數 − 已預約未點名時數」判斷，不足即拒絕並回報可排與所需時數。', fe: '—', be: 'POST/PUT /api/course、POST /api/template/{id}/generate', impl: 'CourseService.requireSchedulingHours、StudentRepository.lockById、StudentCourseBalanceService.requireSchedulingHours', tests: 'CourseSchedulingQuotaTest、CourseServiceQuotaEntryPointTest（已執行）', uc: 'UC-03' },
  { id: 'FR-5.8', m: 5, name: '課程點名', actor: '行政人員', desc: '記錄學生與老師的出席狀況與時數；時數不可為負或超過課程長度、同一人不可重複；全部驗證後才套用並同步已消耗時數與流水帳。', fe: '課程視窗', be: 'PUT /api/course/attendance', impl: 'CourseService.updateAttendance', tests: 'CourseAttendanceDurationTest、course-schedule-course-dialog.spec（已執行）', uc: 'UC-04' },
  { id: 'FR-5.9', m: 5, name: '拆課', actor: '行政人員', desc: '將一堂課拆成多堂並保留原占用總時數；已登錄點名時數的課程不可拆課。', fe: '課程視窗', be: 'POST /api/course/{id}/split', impl: 'CourseService.split', tests: 'CourseServiceQuotaEntryPointTest.splitRecreatesExactlyTheOriginalDuration（已執行）', uc: 'UC-03' },
  // 6 通知與警訊
  { id: 'FR-6.1', m: 6, name: '繳費狀況查詢（繳費儀表板）', actor: '行政人員', desc: '依未繳費、即將到期、已到期、已繳費篩選可管理分部內的繳費單，並批次列印繳費單與收據。', fe: '/payment-dashboard', be: '/api/bills', impl: 'PaymentDashboardPageComponent、BillService.list', tests: '無對應自動化測試', uc: 'UC-15' },
  { id: 'FR-6.2', m: 6, name: '家長通知', actor: '行政人員', desc: '產生家長繳費通知文字供複製，傳送後標記已通知；須先完成分部通知，否則回應 400 拒絕。於修改繳費單將家長通知由未通知改為已通知時，同樣須先完成分部通知。', fe: '繳費儀表板、繳費單列表、修改繳費單', be: 'GET /api/bills/{id}/message/parents、POST /api/bills/message/parents、PUT /api/bills/{id}', impl: 'BillService.getParentPaymentMessage、markParentMessageSent、update', tests: 'BillServiceNotificationRuleTest（已執行）', uc: 'UC-15' },
  { id: 'FR-6.3', m: 6, name: '通知分部（總部投遞）', actor: '總部管理者（系統強制）', desc: '總部將繳費資訊投遞至學生所屬分部，記錄時間、操作者與內容並標記已通知分部；非總部拒絕；批次任一失敗整批回滾並記錄失敗。', fe: '繳費儀表板、繳費單列表', be: 'POST /api/bills/message/department、GET /api/bills/{id}/message/department', impl: 'BillDepartmentNotificationService.deliver', tests: 'BillDepartmentNotificationServiceTest（已執行）', uc: 'UC-16' },
  { id: 'FR-6.4', m: 6, name: '分部繳費通知收件匣', actor: '行政人員', desc: '分部檢視收到的繳費通知，顯示操作者姓名與可讀內容。', fe: '/department-notifications', be: 'GET /api/bills/message/department/inbox', impl: 'BillDepartmentNotificationService.inbox', tests: 'BillDepartmentNotificationViewTest、department-notification-inbox-page.spec（已執行）', uc: 'UC-17' },
  // 7 首頁與系統設定
  { id: 'FR-7.1', m: 7, name: '首頁營運統計', actor: '行政人員', desc: '總部版顯示本月學生數、本月收益與近 12 個月折線圖；分部版顯示分部待辦統計與常用功能。', fe: '/', be: 'GET /api/statistic', impl: 'StatisticService、HomePageComponent', tests: '無對應自動化測試', uc: 'UC-18' },
  { id: 'FR-7.2', m: 7, name: '學年轉換設定與手動執行', actor: '總部管理者（系統強制）', desc: '預覽升級規則與影響人數、設定每年自動執行時間或手動執行；依年級排序將學生升至下一連續年級，每年度僅能成功一次並保留紀錄。', fe: '/semester-transfer', be: 'GET /api/semester-transfer、PUT /settings、POST /trigger', impl: 'SemesterTransferService', tests: 'SemesterTransferServiceTest（已執行）', uc: 'UC-05' },
  { id: 'FR-7.3', m: 7, name: '自動開立續費繳費單', actor: '行政人員（由系統排程執行）', desc: '每日 22:00，續讀學生之剩餘時數大於 0 且不超過已購時數 25% 者，若無同組合未繳費單且有前一筆已繳費明細，即自動開立未繳費之續費繳費單；由主檔參數 AUTO_ADD_BILL 控制。', fe: '—', be: '（排程）', impl: 'BillAutoAddScheduler、BillService.triggerAutoAddBills', tests: '無對應自動化測試', uc: '' },
  { id: 'FR-7.4', m: 7, name: '學年轉換自動執行', actor: '總部管理者（由系統排程執行）', desc: '每分鐘檢查是否到達總部設定之轉換時間，到期且本年度未轉換時自動執行。', fe: '—', be: '（排程）', impl: 'SemesterTransferScheduler、SemesterTransferService.triggerAutomaticallyIfDue', tests: '無對應自動化測試', uc: '' },
];
const MODULES = { 1: '帳號與權限模組', 2: '主檔維護模組', 3: '老師管理模組', 4: '學生與繳費模組', 5: '課程管理模組', 6: '通知與警訊模組', 7: '首頁與系統設定模組' };

// 後端已實作、前端未提供畫面或入口（BX）
const BX = [
  ['BX-01', '退費（含退費明細與可退選項）', 'GET /api/bills/{id}/refund/options、POST /api/bills/{id}/refund', '無退費畫面；要求繳費單為已繳費，退費後狀態不變'],
  ['BX-02', '角色、權限、群組管理', '/api/roles、/api/permissions、/api/groups', '僅助理頁使用角色與分部選單'],
  ['BX-03', '身份切換（切換角色與分部）', 'PATCH /api/users/roles/switch', '/profile 為空白頁'],
  ['BX-04', '操作紀錄查詢', 'GET /api/operation-logs', '無查詢畫面（紀錄仍持續寫入）'],
  ['BX-05', '基本輔導費、週堂數、教師等級、授課方式、共用選項主檔維護', '/api/basic-guidance-fees、/api/numbers-of-week、/api/teacher-levels、/api/teaching-methods、/api/master-data', '前端僅使用其選單資料'],
  ['BX-06', '手動觸發自動開單', 'POST /api/bills/auto-add/trigger', '無觸發按鈕'],
  ['BX-07', '課程提醒訊息', 'GET /api/template/curriculum/alert-message', '前端未使用'],
  ['BX-08', '繳費統計', 'GET /api/bills/stat', 'api.config.ts 已定義但未使用'],
  ['BX-09', '登入圖形驗證碼', 'GET /api/auth/captcha', '後端預設關閉（captcha-enabled: false），前端未顯示'],
  ['BX-10', '忘記密碼（Email 驗證碼）與變更密碼', 'GET /api/auth/password/change/code、POST /api/auth/password/change、PATCH /api/users/password', '/forgot-password 頁面保留，但登入頁入口已註解移除，前端無使用入口'],
  ['BX-11', '老師授課紀錄', '—', '/teachers/:id/teaching-records 為空白頁'],
];

// 非功能需求
const NFR = [
  ['NFR-01', '效能', '查詢、開單、排課等一般操作之回應時間目標為 1 秒內；列表一律分頁。', '目標值，尚未以真實環境量測'],
  ['NFR-02', '效能', '以唯讀壓測腳本 scripts/read-only-load.mjs 逐級量測 5、10、50 並行請求之吞吐量與 p50／p95／p99 延遲。', '腳本與其 CLI 測試已通過；真實 HTTP 壓測未執行（無可用服務與測試 JWT）'],
  ['NFR-03', '效能', '年級、科目、授課方式、教師等級、週堂數以 Redis 快取（@Cacheable／@CacheEvict）。', '已實作'],
  ['NFR-04', '一致性', '繳費單異動、收款確認與點名於同一交易內重算課程額度並寫入流水帳。', '已實作'],
  ['NFR-05', '一致性', '排課前以悲觀鎖（SELECT … FOR UPDATE）依學生 ID 排序鎖定學生資料列，避免並發超額與死結。', '已實作；真實資料庫並發驗證未執行'],
  ['NFR-06', '一致性', '前端表單送出期間鎖定，避免重複送出；Token 刷新以單一請求共用。', '已實作（前端測試涵蓋刷新）'],
  ['NFR-07', '可用性', '以 Docker 映像部署前端（Nginx）與後端（JRE 17），Docker Compose 提供 PostgreSQL 16 與 Redis 7；Actuator 監控。', '設定檔存在（compose 目前僅含 PostgreSQL、Redis）；部署時補入前後端服務，部署於總部機房伺服器（NFR-15、NFR-16）'],
  ['NFR-08', '安全', '密碼以 BCrypt 雜湊；15 分鐘內失敗 5 次即暫時鎖定（自第一次失敗起 15 分鐘後解除）；Refresh Token 以 HttpOnly、SameSite=Strict Cookie 傳遞並於刷新時輪替。', '已實作；Cookie Secure 旗標目前為 false，部署啟用 HTTPS 後改為開啟'],
  ['NFR-09', '安全', '所有 /api/ 請求寫入 operation_log（遮蔽密碼與 Token 欄位）；登入失敗另記錄。', '已實作'],
  ['NFR-10', '安全', 'API 權限與分部範圍以切面集中檢查，缺少角色或分部時預設拒絕（fail closed）。', '已實作（31 個 Controller 存取矩陣，見 docs/security）'],
  ['NFR-11', '使用性', '採 PrimeNG 與共用 UI 元件；功能皆以查詢頁＋表單頁呈現，表單頁以路由 mode 切換新增／檢視／修改。', '已實作'],
  ['NFR-12', '維護性', '後端 Controller-Service-Repository 分層，依業務領域分 32 個模組；前端依領域劃分並延遲載入。', '已實作'],
  ['NFR-13', '維護性', '以 Liquibase 管理 Schema 版本。', '已實作'],
  ['NFR-14', '維護性', '以 springdoc OpenAPI 提供 Swagger UI。', '已實作'],
  ['NFR-15', '安全', '伺服器不對網際網路公開服務埠，以 Tailscale（WireGuard 加密）作為第一層網路存取控制，只有經核准加入補習班 Tailscale 網路之受信任裝置可以連線，且存取規則只開放 HTTPS（443）埠；應用程式之登入、權限與分部範圍檢查為第二層。', '已實作'],
  ['NFR-16', '可用性', '在我們預期的規劃環境下，系統資料（PostgreSQL 資料庫）應每日備份至兩台 NAS，各保存最近 30 天，任一台故障時仍可由另一台之備份還原；每學期執行一次還原演練。', '部署規劃，尚未建置'],
];

// 使用案例：UC-01～UC-05 為核心使用案例（core），UC-06～UC-18 為使用案例圖總覽之其餘主要使用案例
const UC = [
  { id: 'UC-01', name: '開立繳費單', fr: 'FR-4.3、FR-4.4', actor: '行政人員', m: 4, core: true, ucd: 'B45_ucc_uc01', ssd: 'B10_ssd_uc01_create_bill.png' },
  { id: 'UC-02', name: '確認收款（列印收據或修改狀態）', fr: 'FR-4.5、FR-4.6', actor: '行政人員', m: 4, core: true, ucd: 'B46_ucc_uc02', ssd: 'B50_ssd_uc02_confirm_payment.png' },
  { id: 'UC-03', name: '新增課程', fr: 'FR-5.6、FR-5.7、FR-5.9', actor: '行政人員', m: 5, core: true, ucd: 'B47_ucc_uc03', ssd: 'B11_ssd_uc03_create_course.png' },
  { id: 'UC-04', name: '課程點名', fr: 'FR-5.8', actor: '行政人員', m: 5, core: true, ucd: 'B48_ucc_uc04', ssd: 'B51_ssd_uc04_attendance.png' },
  { id: 'UC-05', name: '學年轉換（手動執行）', fr: 'FR-7.2', actor: '總部管理者', m: 7, core: true, ucd: 'B49_ucc_uc05', ssd: 'B52_ssd_uc05_semester_transfer.png' },
  { id: 'UC-06', name: '登入與登出', fr: 'FR-1.1', actor: '行政人員', m: 1, core: false, ucd: 'B59_ucc_uc06', ssd: 'B72_ssd_uc06_login.png' },
  { id: 'UC-07', name: '管理助理帳號', fr: 'FR-1.2', actor: '總部管理者', m: 1, core: false, ucd: 'B60_ucc_uc07', ssd: 'B73_ssd_uc07_assistant.png' },
  { id: 'UC-08', name: '維護學校、科目與年級', fr: 'FR-2.2', actor: '行政人員', m: 2, core: false, ucd: 'B61_ucc_uc08', ssd: 'B74_ssd_uc08_master_data.png' },
  { id: 'UC-09', name: '維護分部與學費設定', fr: 'FR-2.1、FR-2.3', actor: '總部管理者', m: 2, core: false, ucd: 'B62_ucc_uc09', ssd: 'B75_ssd_uc09_dept_tuition.png' },
  { id: 'UC-10', name: '管理老師與試算時薪', fr: 'FR-3.1、FR-3.3', actor: '行政人員', m: 3, core: false, ucd: 'B63_ucc_uc10', ssd: 'B76_ssd_uc10_teacher_wage.png' },
  { id: 'UC-11', name: '設定加薪規則', fr: 'FR-3.2', actor: '總部管理者', m: 3, core: false, ucd: 'B64_ucc_uc11', ssd: 'B77_ssd_uc11_raise_rule.png' },
  { id: 'UC-12', name: '管理學生', fr: 'FR-4.1', actor: '行政人員', m: 4, core: false, ucd: 'B65_ucc_uc12', ssd: 'B78_ssd_uc12_student.png' },
  { id: 'UC-13', name: '查看學生課表', fr: 'FR-4.2', actor: '行政人員', m: 4, core: false, ucd: 'B66_ucc_uc13', ssd: 'B79_ssd_uc13_student_schedule.png' },
  { id: 'UC-14', name: '管理課表模板並產生課程', fr: 'FR-5.1～FR-5.5', actor: '行政人員', m: 5, core: false, ucd: 'B67_ucc_uc14', ssd: 'B80_ssd_uc14_template.png' },
  { id: 'UC-15', name: '查詢繳費狀況並通知家長', fr: 'FR-6.1、FR-6.2', actor: '行政人員', m: 6, core: false, ucd: 'B68_ucc_uc15', ssd: 'B81_ssd_uc15_payment_parent.png' },
  { id: 'UC-16', name: '通知分部繳費', fr: 'FR-6.3', actor: '總部管理者', m: 6, core: false, ucd: 'B69_ucc_uc16', ssd: 'B82_ssd_uc16_branch_notice.png' },
  { id: 'UC-17', name: '查看分部繳費通知', fr: 'FR-6.4', actor: '行政人員', m: 6, core: false, ucd: 'B70_ucc_uc17', ssd: 'B83_ssd_uc17_branch_inbox.png' },
  { id: 'UC-18', name: '查看營運統計', fr: 'FR-7.1', actor: '行政人員', m: 7, core: false, ucd: 'B71_ucc_uc18', ssd: 'B84_ssd_uc18_home_statistic.png' },
];

const GLOSSARY = [
  ['總部管理者', '所屬分部為「總部」（dept_closure 層級 1）之帳號；預設角色「系統管理員」可見全部頁面。系統強制限總部者：通知分部投遞、學年轉換、總部版首頁。'],
  ['行政人員（含助理）', '由總部建立之帳號，依角色權限與所屬分部使用功能，只能存取可管理分部範圍內之資料。'],
  ['可管理分部範圍', '目前角色所屬分部及其在 dept_closure 中之所有下層分部。'],
  ['課程額度', '每位學生在「科目 × 授課方式」組合下之時數帳（student_course_balance）。'],
  ['已購時數', '已繳費繳費單中對應明細之堂數 × CLASS_HOURS（主檔參數），扣除退費時數。'],
  ['已消耗時數', '已點名（is_registered）出席紀錄之 registered_hours 合計。'],
  ['已預約未點名時數', '已排定但尚未點名之課程時長，排課時一併占用。'],
  ['可排時數', '已購時數 − 已消耗時數 − 已預約未點名時數。'],
  ['額度流水帳', 'student_class_balance_ledger，記錄每次時數增減之來源（BILL、COURSE_ATTEND、REFUND）與版本。'],
  ['學費工作底稿', '學費版本（tuition_fee_version）及其單價表（tuition_fee）。'],
  ['繳費單版本快照', '繳費單每次建立、修改或收款確認後寫入 bill_history 之版本。'],
  ['收款確認', '將繳費單由未繳費改為已繳費（列印收據或修改狀態），使其計入已購時數。'],
  ['課表模板／模板課程', 'template 為某分部於一段期間之每週課程規劃；curriculum 為其中之單一時段課程。'],
  ['值班', '老師之非授課值班時段（tutor_curriculum、tutor_duty）。'],
  ['學年轉換', '依年級排序將學生升至下一連續年級之年度作業，每年度僅能成功一次。'],
  ['續讀', 'student.is_continuing；自動續費開單僅針對續讀學生。'],
  ['Tailscale', '以 WireGuard 為基礎之 VPN 服務。本系統以其作為第一層網路存取控制：只有經核准加入補習班 Tailscale 網路之裝置可以連線至伺服器（已建置）。'],
  ['NAS', '網路附加儲存設備（Network Attached Storage）。本系統以兩台 NAS 保存系統資料之備份，任一台故障時仍可由另一台還原（部署規劃）。'],
];

// 版本更新：加修訂列並更新版本、編製日期與封面日期
const bump = (meta, ver, date, roc, desc, basis) => {
  meta.revisions.push([ver, date, desc, basis]);
  meta.info = meta.info.map((r) => (r[0] === '版本' ? ['版本', `${ver}（Word 整編版）`] : r[0] === '編製日期' ? ['編製日期', `${date}（v1.0：2026-11-04）`] : r));
  meta.rocDate = roc;
  return meta;
};
module.exports = { ROOT, base, bump, FR, MODULES, BX, NFR, UC, GLOSSARY };
