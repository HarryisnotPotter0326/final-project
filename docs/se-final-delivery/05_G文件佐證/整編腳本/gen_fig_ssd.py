# 產生 B 文件圖 3-1、3-2、3-3 三個完整使用案例之系統循序圖（各分兩段），畫法同 B10、B11（分道標示檔名或資料表）
# 用法：python3 -I gen_fig_ssd.py <03_PlantUML/src>
import sys, pathlib

SRC = pathlib.Path(sys.argv[1])
HEAD = '!include _style.iuml\n!include _seq_style.iuml\nshow footbox\nskinparam maxMessageSize 150\nskinparam ParticipantFontSize 10\n'

D = {}

D['B53_ssd_fig31a_account'] = '''actor "總部管理者" as HQ
participant "前端頁面\\n«login.component.ts、\\ndepartment-form-page.component.ts、\\nassistant-form-page.component.ts»" as UI
participant "HTTP 客戶端\\n«auth-api.service.ts、\\nusers-api.service.ts»" as HC
participant "API 路由\\n«AuthController、\\nFrontendRouteAccessController、\\nDeptController、UserController»" as API
participant "權限與分部範圍\\n«JwtAuthenticationFilter、\\nPermissionAspect、\\nDeptScopeAspect»" as AUTH
participant "服務層\\n«AuthService、\\nDeptService、UserService»" as SVC
database "Redis\\n«登入失敗次數、\\nRefresh Token»" as RD
database "資料庫\\n«user、\\nuser_role_dept、\\ndept、\\ndept_closure»" as DB
== 登入與載入可用頁面（FR-1.1、FR-1.3） ==
HQ -> UI : 1. 輸入帳號密碼登入
activate UI
UI -> HC : POST /api/auth/login {account, password}
activate HC
HC -> API : 登入請求
activate API
API -> SVC : login(request)
activate SVC
SVC -> RD : isLoginLocked(account)
SVC -> DB : SELECT user WHERE account
SVC -> SVC : PasswordHasher.matches(密碼, BCrypt 雜湊)
alt 失敗次數過多、帳號停用或密碼錯誤
  SVC -> RD : 失敗次數加 1（15 分鐘內 5 次即暫時鎖定）
  SVC --> API : 401「帳號或密碼錯誤。」
  API --> UI : 錯誤回應（經 HTTP 客戶端）
  UI --> HQ : 顯示錯誤訊息
else 驗證通過
  SVC -> RD : 保存 Refresh Token
  SVC --> API : Access Token、Refresh Token
  API --> HC : 200（Refresh Token 以 HttpOnly Cookie 傳回）
  HC --> UI : 保存 Access Token
  UI -> HC : GET /api/frontend-route-access
  HC -> API : 帶 Authorization: Bearer
  API --> HC : 目前角色可用之頁面
  HC --> UI : 介面存取設定
  UI --> HQ : 依角色顯示選單與首頁
end
deactivate SVC
deactivate API
deactivate HC
== 建立分部（FR-2.1） ==
HQ -> UI : 2. 新增分部，選擇上層分部
UI -> HC : POST /api/depts {name, parentId, …}
activate HC
HC -> API : 建立請求
activate API
API -> AUTH : JWT 驗證；檢查 DEPT:CREATE 與可管理分部
AUTH --> API : 通過
API -> SVC : create(request)
activate SVC
SVC -> SVC : validateManageableParent(parentId)
alt 未指定上層分部
  SVC --> API : 400「建立分部時必須指定上層分部。」
else 上層分部不在可管理範圍
  SVC --> API : 403「無權在指定的上層分部下建立分部。」
else 通過
  SVC -> DB : INSERT dept
  SVC -> SVC : createClosure(deptId, parentId)
  SVC -> DB : INSERT dept_closure（自身距離 0，各祖先距離加 1）
  SVC --> API : DeptViewModal
end
deactivate SVC
API --> HC : 回應
deactivate API
HC --> UI : 結果
deactivate HC
UI --> HQ : 分部列表更新或顯示錯誤
== 建立助理帳號（FR-1.2） ==
HQ -> UI : 3. 於助理管理新增帳號，指定角色與所屬分部
UI -> HC : POST /api/users {name, account, password, roleId, deptIds}
activate HC
HC -> API : 建立請求
activate API
API -> AUTH : 檢查 USER:CREATE
AUTH --> API : 通過
API -> SVC : create(request)
activate SVC
SVC -> SVC : ensureRoleExists(roleId)、ensureDeptsExist(deptIds)
SVC -> SVC : PasswordHasher.hash(password)
SVC -> DB : INSERT user（密碼為 BCrypt 雜湊）
SVC -> DB : INSERT user_role_dept（使用者 × 角色 × 分部）
SVC --> API : UserViewModal
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 帳號
deactivate HC
UI --> HQ : 回到助理列表
deactivate UI
'''

D['B54_ssd_fig31b_master_teacher'] = '''actor "總部管理者" as HQ
actor "行政人員" as BR
participant "前端頁面\\n«tuition-draft-content-page、\\nschool／subject／grade-form-page、\\nteacher-form-page、\\nteacher-wage-page»" as UI
participant "HTTP 客戶端\\n«tuition-fees-api、students-api、\\nsubjects-api、grades-api、\\nteachers-api、hourly-wages-api»" as HC
participant "API 路由\\n«TuitionFeeVersionController、\\nTuitionFeeController、\\nSchool／Subject／GradeController、\\nTeacherController、\\nHourlyWageController»" as API
participant "權限與分部範圍\\n«PermissionAspect、\\nDeptScopeAspect»" as AUTH
participant "服務層\\n«TuitionFeeVersionService、\\nTuitionFeeService、\\nSchool／Subject／GradeService、\\nTeacherService、\\nHourlyWageService»" as SVC
database "資料庫\\n«tuition_fee_version、\\ntuition_fee、school、\\nsubject、grade、teacher、\\nteacher_level、\\nbasic_guidance_fee、\\nraise_rule»" as DB
== 維護學費工作底稿（FR-2.3） ==
HQ -> UI : 4. 新增學費版本並維護單價
activate UI
UI -> HC : POST /api/tuition-fee-versions {name, effectiveDate}
activate HC
HC -> API : 建立請求
activate API
API -> AUTH : 檢查 TUITION_FEE:CREATE
AUTH --> API : 通過
API -> SVC : TuitionFeeVersionService.create(request)
activate SVC
alt 生效日與既有版本重複
  SVC --> API : 400「學費版本生效日不可重複」
else 通過
  SVC -> DB : INSERT tuition_fee_version
  SVC -> SVC : copyLatestTuitionFeesTo(新版本)
  SVC -> DB : INSERT tuition_fee（複製既有版本之單價）
  SVC --> API : 學費版本
end
deactivate SVC
API --> HC : 回應
HC --> UI : 結果
UI -> HC : GET /api/tuition-fees/content?versionId
HC -> API : 查詢單價表
API -> SVC : TuitionFeeService.getContent(versionId)
activate SVC
SVC -> DB : SELECT grade、teaching_method、tuition_fee
SVC --> API : 年級 × 授課方式 × 教師等級單價表
deactivate SVC
API --> HC : 200 OK
HC --> UI : 單價表
UI -> HC : PUT /api/tuition-fees/{tuitionFeeId} {teacherLevelFees}
HC -> API : 更新請求（TUITION_FEE:UPDATE）
API -> SVC : TuitionFeeService.update(tuitionFeeId, request)
activate SVC
SVC -> DB : UPDATE tuition_fee（同年級、授課方式之各教師等級）
SVC --> API : 更新後單價
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 結果
deactivate HC
UI --> HQ : 單價表更新
== 維護學校、科目與年級（FR-2.2） ==
BR -> UI : 5. 新增學校、科目與年級
UI -> HC : POST /api/schools、/api/subjects、/api/grades
activate HC
HC -> API : 建立請求
activate API
API -> AUTH : 檢查 SCHOOL／SUBJECT／GRADE:CREATE
AUTH --> API : 通過
API -> SVC : create(request)
activate SVC
SVC -> DB : INSERT school／subject／grade
alt 年級之升級排序與其他年級重複
  SVC --> API : 400「升級排序 N 已被其他年級使用，請輸入其他數字。」
else 成功
  SVC --> API : 主檔資料
end
deactivate SVC
API --> HC : 回應
deactivate API
HC --> UI : 結果
deactivate HC
UI --> BR : 列表更新或顯示錯誤
== 新增老師（FR-3.1） ==
BR -> UI : 6. 新增老師（教師等級、身分證字號、銀行帳戶、到職日、餐費）
UI -> HC : POST /api/teachers
activate HC
HC -> API : 建立請求
activate API
API -> AUTH : 檢查 TEACHER:CREATE
AUTH --> API : 通過
API -> SVC : TeacherService.create(request)
activate SVC
SVC -> DB : ensureNationalIdUniqueOnCreate：SELECT teacher WHERE national_id
SVC -> DB : ensureTeacherLevelExists：SELECT teacher_level
alt 身分證／居留證字號已存在
  SVC --> API : 400「身分證/居留證字號已存在」
else 通過
  SVC -> DB : INSERT teacher
  SVC --> API : TeacherViewModel
end
deactivate SVC
API --> HC : 回應
deactivate API
HC --> UI : 結果
deactivate HC
UI --> BR : 老師列表更新或顯示錯誤
== 單堂時薪試算（FR-3.2、FR-3.3） ==
BR -> UI : 7. 選擇老師、學生、課程類型與科目試算時薪
UI -> HC : POST /api/hourly-wages/calculate/detail
activate HC
HC -> API : 試算請求
activate API
API -> AUTH : 檢查 HOURLY_WAGE:READ 與可管理分部
AUTH --> API : 通過
API -> SVC : HourlyWageService.calculateDetail(…)
activate SVC
SVC -> DB : SELECT teacher、basic_guidance_fee、raise_rule
SVC -> SVC : 單堂時薪＝基本輔導費＋符合條件之加薪總額
SVC --> API : WageDetail（基本費、各筆加薪、總額）
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 試算結果
deactivate HC
UI --> BR : 顯示基本費、加薪明細與總額
deactivate UI
'''

D['B55_ssd_fig32a_student_billing'] = '''actor "行政人員" as BR
participant "前端頁面\\n«student-form-page、\\nstudent-bill-form-page、\\npayment-dashboard-page»" as UI
participant "HTTP 客戶端\\n«students-api.service.ts、\\nbills-api.service.ts»" as HC
participant "API 路由\\n«StudentController、\\nBillController»" as API
participant "權限與分部範圍\\n«PermissionAspect、\\nDeptScopeAspect»" as AUTH
participant "服務層\\n«StudentService、\\nTuitionFeeVersionService、\\nBillService、\\nStudentCourseBalanceService、\\nStudentClassBalanceLedgerService»" as SVC
database "資料庫\\n«student、tuition_fee、\\nbill、bill_item、\\nbill_history、\\nstudent_course_balance、\\nstudent_class_balance_ledger»" as DB
== 學生建檔（FR-4.1） ==
BR -> UI : 1. 新增學生（年級、學校、分部、聯絡人）
activate UI
UI -> HC : POST /api/students
activate HC
HC -> API : 建立請求
activate API
API -> AUTH : 檢查 STUDENT:CREATE 與可管理分部
AUTH --> API : 通過
API -> SVC : StudentService.create(request)
activate SVC
SVC -> SVC : 確認指定分部位於可管理範圍
SVC -> SVC : TuitionFeeVersionService.resolveVersionForNewStudent()\\n帶入目前適用之學費版本
SVC -> DB : INSERT student
SVC --> API : StudentViewModal
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 學生
deactivate HC
UI --> BR : 回到學生列表
== 開立繳費單（FR-4.3，細節見 UC-01） ==
BR -> UI : 2. 新增繳費單，逐列選擇科目、授課方式、週堂數、教師等級與堂數
UI -> HC : POST /api/bills/fee/tuition（每列試算）
activate HC
HC -> API : 試算請求
activate API
API -> SVC : calculateTuitionFee(request)
activate SVC
SVC -> DB : SELECT tuition_fee（學生之學費版本、年級、授課方式、教師等級）
SVC --> API : 學費與補充費
deactivate SVC
API --> HC : 200 OK
HC --> UI : 帶入金額
BR -> UI : 3. 填寫代收款、訂金、額外折扣後送出
UI -> HC : POST /api/bills
HC -> API : 建立請求
API -> AUTH : 檢查 BILL:CREATE 與可管理分部
AUTH --> API : 通過
API -> SVC : BillService.create(request)
activate SVC
SVC -> SVC : calculateTotalFee(bill)
SVC -> DB : INSERT bill（未繳費，期限為建立後 7 天）、bill_item
SVC -> DB : snapshotHistory：INSERT bill_history（第 1 版）
SVC -> SVC : syncForBill(null, bill)：未繳費不計入已購時數
SVC --> API : BillViewModal
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 繳費單
deactivate HC
UI --> BR : 顯示建立成功
== 收款確認（FR-4.5、FR-4.6，細節見 UC-02） ==
BR -> UI : 4. 收款後於繳費儀表板勾選繳費單，列印收據
UI -> HC : POST /api/bills/file/reciepts {idList}
activate HC
HC -> API : 匯出請求
activate API
API -> AUTH : 檢查 BILL:UPDATE 與可管理分部
AUTH --> API : 通過
API -> SVC : exportReceiptFile(idList)
activate SVC
SVC -> SVC : 依收據範本產生 Excel
SVC -> SVC : markBillsPaidAfterReceiptExport(bills)
SVC -> DB : UPDATE bill（已繳費、繳費時間）；INSERT bill_history
SVC -> DB : 重算 student_course_balance（已購時數增加）；\\nINSERT student_class_balance_ledger（BILL）
SVC --> API : 收據檔案
deactivate SVC
API --> HC : 200（Excel）
deactivate API
HC --> UI : 下載收據
deactivate HC
UI --> BR : 儀表板顯示已繳費，學生可供排課
deactivate UI
'''

D['B56_ssd_fig32b_course'] = '''actor "行政人員" as BR
participant "前端頁面\\n«course-template-query-page、\\ncourse-schedule-excel-calendar、\\nstudent-schedule-excel-calendar»" as UI
participant "HTTP 客戶端\\n«templates-api.service.ts、\\ncourse-query-api.service.ts»" as HC
participant "API 路由\\n«TemplateController、\\nCourseController»" as API
participant "權限與分部範圍\\n«PermissionAspect、\\nDeptScopeAspect»" as AUTH
participant "服務層\\n«TemplateCourseGenerationService、\\nCourseService、\\nStudentCourseBalanceService、\\nStudentClassBalanceLedgerService»" as SVC
database "資料庫\\n«template、curriculum、\\ncourse、course_attend、\\nstudent、\\nstudent_course_balance、\\nstudent_class_balance_ledger»" as DB
== 由課表模板批次建立課程（FR-5.1、FR-5.4） ==
BR -> UI : 1. 選擇模板與日期區間，建立實際課程
activate UI
UI -> HC : POST /api/template/{id}/generate {startDate, endDate}
activate HC
HC -> API : 建立請求
activate API
API -> AUTH : 檢查 TEMPLATE:CREATE 與可管理分部
AUTH --> API : 通過
API -> SVC : TemplateCourseGenerationService.generate(templateId, startDate, endDate)
activate SVC
loop 日期區間內每一週、每一堂模板課程
  SVC -> DB : existsByCurriculumIdAndDateAndStartTimeAndEndTime(…)
  alt 該堂課已存在
    SVC -> SVC : 略過，不重複建立
  else 尚未建立
    SVC -> SVC : 依學生 ID 排序鎖定資料列，requireSchedulingHours(…)
    SVC -> DB : INSERT course；INSERT course_attend（未點名）
  end
end
SVC --> API : 完成
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 結果
deactivate HC
UI --> BR : 各週顯示未建立／部分建立／已建立
== 新增課程（FR-5.6、FR-5.7，細節見 UC-03） ==
BR -> UI : 2. 於行事曆或學生課表新增課程，選擇老師與學生
UI -> HC : POST /api/course
activate HC
HC -> API : 建立請求
activate API
API -> AUTH : 檢查 COURSE:CREATE 與可管理分部
AUTH --> API : 通過
API -> SVC : CourseService.create(request)
activate SVC
loop 依學生 ID 排序
  SVC -> DB : SELECT student … FOR UPDATE（鎖定學生資料列）
  SVC -> SVC : requireSchedulingHours(…)\\n可排時數＝已購−已消耗−已預約未點名
end
alt 任一學生可排時數不足
  SVC --> API : 400「已付款課程額度不足：可排 X 小時，需 Y 小時。」
else 足夠
  SVC -> DB : INSERT course；INSERT course_attend（老師與學生，未點名）
  SVC --> API : CourseViewModal
end
deactivate SVC
API --> HC : 回應
deactivate API
HC --> UI : 結果
deactivate HC
UI --> BR : 行事曆顯示新課程或錯誤訊息
== 課程點名（FR-5.8，細節見 UC-04） ==
BR -> UI : 3. 開啟課程，登錄出席狀態與時數
UI -> HC : PUT /api/course/attendance {courseId, items}
activate HC
HC -> API : 點名請求
activate API
API -> AUTH : 檢查 COURSE_ATTENDANCE:UPDATE 與可管理分部
AUTH --> API : 通過
API -> SVC : CourseService.updateAttendance(request)
activate SVC
SVC -> DB : UPDATE course_attend（出席狀態與時數）
SVC -> DB : INSERT student_class_balance_ledger（COURSE_ATTEND）
SVC -> DB : 重算 student_course_balance（已消耗時數）
SVC --> API : 結果
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 結果
deactivate HC
UI --> BR : 顯示已點名
deactivate UI
'''

D['B57_ssd_fig33a_notification'] = '''actor "總部管理者" as HQ
actor "分部行政人員" as BR
participant "前端頁面\\n«home-page、\\npayment-dashboard-page、\\ndepartment-notification-\\ninbox-page»" as UI
participant "HTTP 客戶端\\n«statistics-api.service.ts、\\nbills-api.service.ts»" as HC
participant "API 路由\\n«StatisticController、\\nBillController»" as API
participant "權限與分部範圍\\n«PermissionAspect、\\nDeptScopeAspect»" as AUTH
participant "服務層\\n«StatisticService、\\nBillService、\\nBillDepartmentNotificationService»" as SVC
database "資料庫\\n«student、bill、\\nbill_department_notification、\\nmaster_data»" as DB
== 首頁營運統計（FR-7.1） ==
HQ -> UI : 1. 登入後開啟首頁
activate UI
UI -> HC : GET /api/statistic
activate HC
HC -> API : 查詢請求
activate API
API -> AUTH : 檢查 STATISTIC:READ 與可管理分部
AUTH --> API : 通過
API -> SVC : StatisticService.get()
activate SVC
SVC -> DB : SELECT bill（本月已繳費收入、已繳費與未繳費筆數）
SVC -> DB : SELECT student（本月新進、近 12 個月學生數）
SVC --> API : 本月摘要與 12 個月資料序列
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 統計資料
deactivate HC
UI --> HQ : 總部版：統計卡片與折線圖（分部版：待辦統計與常用功能）
== 繳費儀表板（FR-6.1） ==
HQ -> UI : 2. 篩選未繳費、即將到期或已到期之繳費單
UI -> HC : GET /api/bills?status&isExpired&isExpiredSoon&branchNotified…
activate HC
HC -> API : 查詢請求
activate API
API -> AUTH : 檢查 BILL:READ 與可管理分部
AUTH --> API : 通過
API -> SVC : BillService.list(…)
activate SVC
SVC -> DB : SELECT bill（可管理分部；即將到期＝未繳費且期限在 3 天內）
SVC --> API : 分頁結果
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 繳費單列表
deactivate HC
UI --> HQ : 顯示篩選結果
== 通知分部（FR-6.3） ==
HQ -> UI : 3. 勾選繳費單，投遞給所屬分部
UI -> HC : POST /api/bills/message/department {idList}
activate HC
HC -> API : 投遞請求
activate API
API -> AUTH : 檢查 BILL:UPDATE 與可管理分部
AUTH --> API : 通過
API -> SVC : BillDepartmentNotificationService.deliver(idList)
activate SVC
alt 目前角色之分部不含總部
  SVC --> API : 403「只有總部可以投遞分部通知。」
else 總部
  SVC -> DB : INSERT bill_department_notification（已投遞、投遞時間、投遞者）
  SVC -> DB : UPDATE bill SET branch_notified = true
  SVC --> API : 完成
end
deactivate SVC
API --> HC : 回應
deactivate API
HC --> UI : 結果
deactivate HC
UI --> HQ : 顯示已通知分部
== 分部收件匣（FR-6.4） ==
BR -> UI : 4. 開啟分部繳費通知收件匣
UI -> HC : GET /api/bills/message/department/inbox
activate HC
HC -> API : 查詢請求
activate API
API -> AUTH : 檢查 BILL:READ 與可管理分部
AUTH --> API : 通過
API -> SVC : BillDepartmentNotificationService.inbox()
activate SVC
SVC -> DB : SELECT bill_department_notification（可管理分部）
SVC --> API : 通知列表
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 通知
deactivate HC
UI --> BR : 顯示通知文字、投遞時間與繳費單入口
== 家長通知（FR-6.2） ==
BR -> UI : 5. 於儀表板產生家長繳費訊息並通知家長
UI -> HC : GET /api/bills/{id}/message/parents
activate HC
HC -> API : 查詢請求
activate API
API -> SVC : BillService.getParentPaymentMessage(id)
activate SVC
SVC -> DB : SELECT master_data（PARENT_PAYMENT_MESSAGE 範本）、bill
SVC --> API : 訊息文字
deactivate SVC
API --> HC : 200 OK
HC --> UI : 訊息（由行政人員自行傳送給家長，系統不串接訊息服務）
UI -> HC : POST /api/bills/message/parents {idList}
HC -> API : 標記請求
API -> AUTH : 檢查 BILL:UPDATE 與可管理分部
AUTH --> API : 通過
API -> SVC : BillService.markParentMessageSent(idList)
activate SVC
SVC -> SVC : requireBranchNotified(bill)
alt 尚未通知分部
  SVC --> API : 400「繳費單尚未通知分部，無法通知家長。」
else 已通知分部
  SVC -> DB : UPDATE bill SET parent_notified = true
  SVC --> API : 完成
end
deactivate SVC
API --> HC : 回應
deactivate API
HC --> UI : 結果
deactivate HC
UI --> BR : 顯示已通知家長或錯誤訊息
deactivate UI
'''

D['B58_ssd_fig33b_settings_scheduler'] = '''actor "總部管理者" as HQ
actor "系統排程" as SCH
participant "前端頁面\\n«semester-transfer-\\npage.component.ts»" as UI
participant "HTTP 客戶端\\n«semester-transfer-\\napi.service.ts»" as HC
participant "API 路由\\n«SemesterTransferController»" as API
participant "排程器\\n«BillAutoAddScheduler、\\nSemesterTransferScheduler»" as JOB
participant "權限\\n«PermissionAspect»" as AUTH
participant "服務層\\n«SemesterTransferService、\\nBillService»" as SVC
database "資料庫\\n«master_data、student、\\ngrade、semester_transfer_history、\\nstudent_course_balance、\\nbill、bill_item»" as DB
== 學年轉換設定與手動執行（FR-7.2） ==
HQ -> UI : 1. 開啟學年轉換頁，設定自動轉換時間
activate UI
UI -> HC : PUT /api/semester-transfer/settings
activate HC
HC -> API : 設定請求
activate API
API -> AUTH : 檢查 SEMESTER_TRANSFER:TRIGGER
AUTH --> API : 通過
API -> SVC : updateSettings(request)
activate SVC
SVC -> SVC : requireHeadquarters()
alt 非總部
  SVC --> API : 403「學年轉換僅限總部操作。」
else 總部
  SVC -> DB : UPSERT master_data（SEMESTER_TRANSFER_DATE）
  SVC --> API : 設定、預估受影響人數與歷史紀錄
end
deactivate SVC
API --> HC : 回應
HC --> UI : 結果
HQ -> UI : 2. 必要時手動執行學年轉換
UI -> HC : POST /api/semester-transfer/trigger
HC -> API : 執行請求（SEMESTER_TRANSFER:TRIGGER）
API -> SVC : triggerManually()
activate SVC
SVC -> DB : SELECT semester_transfer_history（本年度）
alt 本年度已執行過
  SVC --> API : 400「本年度已執行過學生升級轉換。」
else 尚未執行
  SVC -> DB : SELECT grade（依升級排序）；UPDATE student SET grade_id（升一級）
  SVC -> DB : INSERT semester_transfer_history（手動、更新人數）
  SVC --> API : 執行結果
end
deactivate SVC
API --> HC : 回應
deactivate API
HC --> UI : 結果
deactivate HC
UI --> HQ : 顯示更新人數與歷史紀錄
deactivate UI
== 自動開立續費繳費單（FR-7.3） ==
SCH -> JOB : 3. 每日 22:00（預設）觸發 BillAutoAddScheduler.runDaily()
activate JOB
JOB -> SVC : 以系統身分呼叫 BillService.triggerAutoAddBills()
activate SVC
SVC -> DB : SELECT master_data（AUTO_ADD_BILL 是否啟用）
alt 未啟用
  SVC --> JOB : 不建立（enabled=false）
else 啟用
  SVC -> DB : SELECT student_course_balance（剩餘比例低於門檻之候選）
  loop 每位候選學生、科目與授課方式
    SVC -> DB : existsByStudentAndStatusAndCourseType(…, 未繳費, …)
    alt 已有未繳費繳費單
      SVC -> SVC : 略過
    else 尚無
      SVC -> DB : INSERT bill、bill_item（沿用既有開單與學費計算）
    end
  end
  SVC --> JOB : 建立與略過筆數
end
deactivate SVC
deactivate JOB
== 學年轉換自動執行（FR-7.4） ==
SCH -> JOB : 4. 每分鐘觸發 SemesterTransferScheduler.triggerIfDue()
activate JOB
JOB -> SVC : triggerAutomaticallyIfDue()
activate SVC
SVC -> DB : SELECT master_data（SEMESTER_TRANSFER_DATE）、semester_transfer_history
alt 未到設定時間或本年度已執行
  SVC --> JOB : 不執行
else 到期且本年度未執行
  SVC -> DB : UPDATE student SET grade_id（升一級）
  SVC -> DB : INSERT semester_transfer_history（自動）
  SVC --> JOB : 執行結果
end
deactivate SVC
deactivate JOB
'''

for name, body in D.items():
    (SRC / f'{name}.puml').write_text(f'@startuml {name}\n{HEAD}{body}@enduml\n', encoding='utf-8')
    print('wrote', name)
