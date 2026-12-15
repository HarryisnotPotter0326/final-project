# 產生 B 文件 UC-06～UC-18 之系統循序圖（B72～B84），畫法同 B51：前端頁面／HTTP 客戶端／API 路由／權限與分部範圍／服務層／資料庫
# 訊息前之編號對應 B 文件第 3.2 節各使用案例主要流程之步驟；內容依 D 文件細部循序圖與原始碼整理
# 用法：python3 -I gen_ssd_more.py <03_PlantUML/src>
import sys, pathlib
OUT = pathlib.Path(sys.argv[1])
HEAD = '''@startuml {name}
!include _style.iuml
!include _seq_style.iuml
show footbox
skinparam maxMessageSize 150
skinparam ParticipantFontSize 10
actor "{actor}" as A
participant "前端頁面\\n«{page}»" as UI
participant "HTTP 客戶端\\n«{api}»" as HC
participant "API 路由\\n«{ctrl}»" as API
participant "{auth_label}\\n«{auth}»" as AUTH
participant "服務層\\n«{svc}»" as SVC
database "資料庫\\n«{db}»" as DB
'''
PERM = ('權限檢查', 'PermissionAspect')
SCOPE = ('權限與分部範圍', 'PermissionAspect、\\nDeptScopeAspect')

D = {}
D['B72_ssd_uc06_login'] = dict(actor='行政人員', page='login.component.ts、\\nlayout-header.component.ts', api='auth-api.service.ts', ctrl='AuthController.java',
  auth=('不檢查權限', '/api/auth/** 開放'), svc='AuthService、\\nPasswordHasher、JwtUtils', db='user、\\nRedis（失敗次數、\\nRefresh Token）', body='''
== 登入 ==
A -> UI : 1. 開啟系統
activate UI
UI --> A : 顯示登入畫面
A -> UI : 2. 輸入帳號與密碼，點選「登入」
alt 帳號或密碼未輸入
  UI --> A : 顯示「請輸入帳號與密碼」
else 已輸入
  UI -> HC : POST /api/auth/login
  activate HC
  HC -> API : 登入請求
  activate API
  API -> SVC : login(request)
  activate SVC
  SVC -> DB : 3. 讀取失敗次數，確認未鎖定
  SVC -> DB : SELECT user WHERE account
  SVC -> SVC : 比對密碼雜湊（BCrypt）
  alt 鎖定中、帳號未啟用或密碼錯誤
    SVC -> DB : 累計失敗次數
    SVC --> API : 401
    API --> UI : 錯誤回應（經 HTTP 客戶端）
    UI --> A : 顯示「登入失敗，請確認帳號或密碼是否正確」
  else 通過
    SVC -> DB : 4. 清除失敗次數、記錄最後登入時間、保存 Refresh Token
    SVC --> API : AuthTokenPair
    deactivate SVC
    API --> HC : 200 Access Token\\nSet-Cookie: refresh_token（HttpOnly）
    deactivate API
    HC --> UI : 保存 Token
    deactivate HC
    UI --> A : 進入首頁
  end
end
== 登出 ==
A -> UI : 5. 點選使用者選單之「登出」
UI -> HC : POST /api/auth/logout
activate HC
HC -> API : 登出請求（附 refresh_token Cookie）
activate API
API -> SVC : logout(refreshToken)
activate SVC
SVC -> DB : 6. 刪除 Refresh Token
deactivate SVC
API --> HC : 200（清除 Cookie）
deactivate API
HC --> UI : 結果
deactivate HC
UI --> A : 清除 Token，回到登入畫面
deactivate UI
''')
D['B73_ssd_uc07_assistant'] = dict(actor='總部管理者', page='assistant-form-\\npage.component.ts', api='users-api.service.ts', ctrl='UserController.java',
  auth=PERM, svc='UserService、\\nPasswordHasher', db='user、\\nuser_role_dept', body='''
A -> UI : 1. 點選「主檔維護」→「助理查詢」
activate UI
UI -> HC : GET /api/users
activate HC
HC -> API : 查詢助理（USER:READ）
activate API
API -> SVC : list(…)
activate SVC
SVC -> DB : SELECT user
SVC --> API : 分頁結果
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 助理列表
deactivate HC
A -> UI : 2. 點選「新增助理」
UI --> A : 顯示助理表單
A -> UI : 3. 輸入姓名、帳號、密碼，選擇角色與分部，點選「儲存」
alt 必填欄位未填
  UI --> A : 顯示「請確認必填欄位是否完整」
else 已填寫
  UI -> HC : POST /api/users
  activate HC
  HC -> API : 新增請求
  activate API
  API -> AUTH : 檢查 USER:CREATE
  AUTH --> API : 通過
  API -> SVC : create(request)
  activate SVC
  SVC -> DB : 4. 確認角色與分部存在
  alt 角色或分部不存在
    SVC --> API : 404
    API --> UI : 錯誤回應（經 HTTP 客戶端）
    UI --> A : 顯示錯誤訊息
  else 存在
    SVC -> SVC : 以 BCrypt 雜湊密碼
    SVC -> DB : INSERT user
    SVC -> DB : INSERT user_role_dept（使用者 × 角色 × 分部）
    SVC --> API : UserViewModal
    deactivate SVC
    API --> HC : 200 OK
    deactivate API
    HC --> UI : 結果
    deactivate HC
    UI --> A : 回到助理列表
  end
end
deactivate UI
''')
D['B74_ssd_uc08_master_data'] = dict(actor='行政人員', page='school-form-page、\\ngrade-form-page\\n.component.ts', api='students-api.service.ts、\\ngrades-api.service.ts', ctrl='SchoolController、\\nGradeController',
  auth=PERM, svc='SchoolService、\\nGradeService', db='school、subject、\\ngrade', body='''
== 學校（科目同此結構） ==
A -> UI : 1. 點選「主檔維護」→「學校查詢」
activate UI
UI --> A : 顯示學校列表
A -> UI : 2. 點選「新增學校」
UI --> A : 顯示學校表單
A -> UI : 3. 輸入學校名稱、地址，點選「儲存」
alt 必填欄位未填
  UI --> A : 顯示「請先完成必填欄位（學校名稱、學校地址）。」
else 已填寫
  UI -> HC : POST /api/schools
  activate HC
  HC -> API : 新增請求
  activate API
  API -> AUTH : 檢查 SCHOOL:CREATE
  AUTH --> API : 通過
  API -> SVC : create(request)
  activate SVC
  SVC -> DB : 4. INSERT school
  SVC --> API : SchoolViewModal
  deactivate SVC
  API --> HC : 200 OK
  deactivate API
  HC --> UI : 結果
  deactivate HC
  UI --> A : 回到學校列表
end
== 年級 ==
A -> UI : 5. 於「年級查詢」新增年級，輸入年級名稱與升級排序後儲存
UI -> HC : POST /api/grades
activate HC
HC -> API : 新增請求（GRADE:CREATE）
activate API
API -> SVC : create(request)
activate SVC
SVC -> DB : INSERT grade（立即寫入）
alt 升級排序重複（唯一限制）
  SVC --> API : 400「升級排序 n 已被其他年級使用，請輸入其他數字。」
  API --> UI : 錯誤回應（經 HTTP 客戶端）
  UI --> A : 顯示錯誤訊息
else 成功
  SVC -> SVC : 更新年級選單快取
  SVC --> API : GradeViewModal
  deactivate SVC
  API --> HC : 200 OK
  deactivate API
  HC --> UI : 結果
  deactivate HC
  UI --> A : 回到年級列表
end
deactivate UI
''')
D['B75_ssd_uc09_dept_tuition'] = dict(actor='總部管理者', page='department-form、\\ntuition-draft-form／content\\n-page.component.ts', api='users-api.service.ts、\\ntuition-fees-api.service.ts', ctrl='DeptController、\\nTuitionFeeVersionController、\\nTuitionFeeController',
  auth=SCOPE, svc='DeptService、\\nTuitionFeeVersionService、\\nTuitionFeeService', db='dept、dept_closure、\\ntuition_fee_version、\\ntuition_fee', body='''
== 新增分部 ==
A -> UI : 1. 輸入分部名稱、選擇上層分部，點選「儲存」
activate UI
UI -> HC : POST /api/depts
activate HC
HC -> API : 新增請求
activate API
API -> AUTH : 檢查 DEPT:CREATE
AUTH --> API : 通過
API -> SVC : create(request)
activate SVC
SVC -> DB : 2. 查詢可管理分部，確認上層分部在範圍內
alt 未指定上層或上層不在範圍內
  SVC --> API : 400／403
  API --> UI : 錯誤回應（經 HTTP 客戶端）
  UI --> A : 顯示錯誤訊息
else 通過
  SVC -> DB : INSERT dept
  SVC -> DB : INSERT dept_closure（自身與各祖先）
  SVC --> API : DeptViewModal
  API --> HC : 200 OK
  HC --> UI : 結果
  UI --> A : 回到分部列表
end
deactivate SVC
deactivate API
deactivate HC
== 新增學費版本 ==
A -> UI : 3. 輸入版本名稱、生效日期，點選「儲存」
UI -> HC : POST /api/tuition-fee-versions
activate HC
HC -> API : 新增請求（TUITION_FEE:CREATE）
activate API
API -> SVC : create(request)
activate SVC
SVC -> DB : 4. 確認生效日期未被使用
alt 生效日已有版本
  SVC --> API : 400
  API --> UI : 錯誤回應（經 HTTP 客戶端）
  UI --> A : 顯示錯誤訊息
else 可用
  SVC -> DB : INSERT tuition_fee_version
  SVC -> DB : 複製最新版本之 tuition_fee
  SVC --> API : TuitionFeeVersionViewModal
  API --> HC : 200 OK
  HC --> UI : 新版本
  UI --> A : 顯示學費工作底稿
end
deactivate SVC
deactivate API
deactivate HC
== 調整單價 ==
A -> UI : 5. 於「修改週一回初始價錢」輸入金額，點選「儲存」
UI -> HC : PUT /api/tuition-fees/{id}
activate HC
HC -> API : 更新請求（TUITION_FEE:UPDATE）
activate API
API -> SVC : update(id, request)
activate SVC
SVC -> DB : 6. UPDATE 同版本、年級、授課方式之 tuition_fee
SVC --> API : List<TuitionFeeViewModal>
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 結果
deactivate HC
UI --> A : 重新載入學費工作底稿
deactivate UI
''')
D['B76_ssd_uc10_teacher_wage'] = dict(actor='行政人員', page='teacher-form、\\nteacher-wage\\n-page.component.ts', api='teachers-api.service.ts、\\nhourly-wages-api.service.ts', ctrl='TeacherController、\\nHourlyWageController',
  auth=SCOPE, svc='TeacherService、\\nHourlyWageService', db='teacher、student、\\nbasic_guidance_fee、\\nraise_rule', body='''
== 新增老師 ==
A -> UI : 1. 點選「老師管理」→「老師查詢」→「新增教師」
activate UI
UI --> A : 顯示老師表單
A -> UI : 2. 輸入姓名、身分證字號、電話、到職日，選擇老師級別，點選「儲存」
UI -> HC : POST /api/teachers
activate HC
HC -> API : 新增請求
activate API
API -> AUTH : 檢查 TEACHER:CREATE
AUTH --> API : 通過
API -> SVC : create(request)
activate SVC
SVC -> DB : 3. 確認身分證字號未重複、老師級別存在
alt 身分證字號已存在
  SVC --> API : 400「身分證/居留證字號已存在」
  API --> UI : 錯誤回應（經 HTTP 客戶端）
  UI --> A : 顯示錯誤訊息
else 通過
  SVC -> DB : INSERT teacher
  SVC --> API : TeacherViewModel
  API --> HC : 200 OK
  HC --> UI : 結果
  UI --> A : 回到老師列表
end
deactivate SVC
deactivate API
deactivate HC
== 時薪試算 ==
A -> UI : 4. 點選「時薪試算」，選擇課程類別、科目與學生，點選「計算時薪」
UI -> HC : POST /api/hourly-wages/calculate/detail
activate HC
HC -> API : 試算請求
activate API
API -> AUTH : 檢查 HOURLY_WAGE:READ 與可管理分部
AUTH --> API : 通過
API -> SVC : calculateDetail(request)
activate SVC
SVC -> DB : SELECT teacher、student（確認學生在範圍內）
alt 學生重複、查無或不在範圍內
  SVC --> API : 400／404／403
  API --> UI : 錯誤回應（經 HTTP 客戶端）
  UI --> A : 顯示「無法計算時薪，請確認課程條件與存取權限。」
else 通過
  SVC -> SVC : 5. 依學生人數決定授課方式
  SVC -> DB : 查詢基本輔導費
  SVC -> DB : SELECT raise_rule，逐條比對條件並累加
  SVC --> API : WageDetail（只讀，不寫入）
  API --> HC : 200 OK
  HC --> UI : 明細
  UI --> A : 顯示基本費、適用加薪與合計
end
deactivate SVC
deactivate API
deactivate HC
deactivate UI
''')
D['B77_ssd_uc11_raise_rule'] = dict(actor='總部管理者', page='raise-rule-form-\\npage.component.ts', api='raise-rules-api.service.ts', ctrl='RaiseRuleController.java',
  auth=PERM, svc='RaiseRuleService', db='raise_rule', body='''
A -> UI : 1. 點選「老師管理」→「加薪規則查詢」→「新增加薪規則」
activate UI
UI -> HC : 載入老師、學生、老師等級、科目選項
activate HC
HC --> UI : 條件選項
deactivate HC
UI --> A : 顯示加薪規則表單
A -> UI : 2. 選擇條件（留空為不限），輸入加薪金額，點選「儲存」
alt 未輸入加薪金額
  UI --> A : 顯示「請先完成必填欄位（加薪金額）。」
else 已輸入
  UI -> HC : POST /api/raise-rules
  activate HC
  HC -> API : 新增請求
  activate API
  API -> AUTH : 檢查 RAISE_RULE:CREATE
  AUTH --> API : 通過
  API -> SVC : create(request)
  activate SVC
  SVC -> DB : 3. INSERT raise_rule
  SVC -> SVC : 補上老師、學生、等級、科目名稱
  SVC --> API : RaiseRuleViewModal
  deactivate SVC
  API --> HC : 200 OK
  deactivate API
  HC --> UI : 結果
  deactivate HC
  UI --> A : 回到加薪規則列表
end
deactivate UI
''')
D['B78_ssd_uc12_student'] = dict(actor='行政人員', page='student-form-\\npage.component.ts', api='students-api.service.ts', ctrl='StudentController.java',
  auth=SCOPE, svc='StudentService、\\nTuitionFeeVersionService', db='student、\\ntuition_fee_version', body='''
A -> UI : 1. 點選「學生管理」→「學生查詢」→「新增學生」
activate UI
UI -> HC : 載入年級、學校、學費版本選項
activate HC
HC --> UI : 選項
deactivate HC
UI --> A : 顯示學生表單
A -> UI : 2. 輸入姓名、生日、電話，選擇年級、學校（學費版本可留空），點選「儲存」
UI -> HC : POST /api/students
activate HC
HC -> API : 新增請求
activate API
API -> AUTH : 檢查 STUDENT:CREATE 與可管理分部
AUTH --> API : 通過
API -> SVC : create(request)
activate SVC
SVC -> SVC : 3. 未指定分部時採用目前帳號之分部，並確認在範圍內
alt 未指定學費版本
  SVC -> DB : 查詢今日已生效之最新版本
else 已指定
  SVC -> DB : 確認學費版本存在
end
alt 分部不在範圍內或學費版本不存在
  SVC --> API : 403／404
  API --> UI : 錯誤回應（經 HTTP 客戶端）
  UI --> A : 顯示錯誤訊息
else 通過
  SVC -> DB : 4. INSERT student（續讀預設為是）
  SVC --> API : StudentViewModal
  API --> HC : 200 OK
  HC --> UI : 結果
  UI --> A : 回到學生列表
end
deactivate SVC
deactivate API
deactivate HC
deactivate UI
''')
D['B79_ssd_uc13_student_schedule'] = dict(actor='行政人員', page='student-schedule-query-\\npage.component.ts', api='courses-api.service.ts', ctrl='CourseController.java',
  auth=SCOPE, svc='CourseService', db='course、tutor_duty、\\ncourse_attend', body='''
A -> UI : 1. 於學生列點選「課表」
activate UI
UI -> HC : 2. GET /api/course/schedule?start_date&end_date&student_id
activate HC
HC -> API : 查詢請求
activate API
API -> AUTH : 檢查 COURSE:READ 與可管理分部
AUTH --> API : 通過
API -> SVC : getSchedule(startDate, endDate, studentId)
activate SVC
SVC -> DB : SELECT course、tutor_duty（期間內、範圍內）
SVC -> DB : SELECT course_attend（課程之出席名單）
SVC -> SVC : 只保留該學生出席之課程
SVC --> API : CourseScheduleViewModal
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 學生週課表
deactivate HC
UI --> A : 以行事曆顯示（無課程時顯示「目前尚無課表資料」）
A -> UI : 3. 點選「上一週」「本週」「下一週」或切換「行事曆」「列表」
UI --> A : 重新查詢並顯示（同步驟 2）
A -> UI : 4. 點選「放大預覽」
UI --> A : 全螢幕顯示課表，按 Esc 或「關閉」結束
deactivate UI
note over A, DB : 由空白時段新增課程時，沿用 UC-03 之系統循序圖（排課額度檢查）
''')
D['B80_ssd_uc14_template'] = dict(actor='行政人員', page='course-template-query／form／\\nschedule-page.component.ts', api='templates-api.service.ts', ctrl='TemplateController、\\nCurriculumController',
  auth=SCOPE, svc='TemplateService、\\nCurriculumService、\\nTemplateCourseGenerationService、\\nCourseService', db='template、curriculum、\\ncurriculum_member、\\ncourse、course_attend', body='''
A -> UI : 1. 點選「課程管理」→「課表模板查詢」
activate UI
UI -> HC : GET /api/template、GET /api/template/alert
activate HC
HC --> UI : 模板列表與未涵蓋期間提醒
deactivate HC
UI --> A : 顯示列表與提醒
A -> UI : 2. 點選「新增模板」，輸入名稱與起訖日期，點選「儲存」
UI -> HC : POST /api/template
activate HC
HC -> API : 新增請求
activate API
API -> AUTH : 檢查 TEMPLATE:CREATE 與可管理分部
AUTH --> API : 通過
API -> SVC : create(request)
activate SVC
SVC -> DB : 確認同分部之模板期間不重疊
alt 期間重疊
  SVC --> API : 400（列出現有課表與未涵蓋期間）
  API --> UI : 錯誤回應（經 HTTP 客戶端）
  UI --> A : 顯示錯誤訊息
else 不重疊
  SVC -> DB : INSERT template
  SVC --> API : TemplateViewModal
  API --> HC : 200 OK
  HC --> UI : 結果
  UI --> A : 回到模板列表
end
deactivate SVC
deactivate API
deactivate HC
A -> UI : 3. 點選「查看課表」，於空白時段新增模板課程並儲存
UI -> HC : POST /api/template/curriculum
activate HC
HC -> API : 新增請求（TEMPLATE_CURRICULUM:CREATE）
activate API
API -> SVC : create(request)
activate SVC
SVC -> DB : INSERT curriculum、curriculum_member
SVC --> API : CurriculumViewModal
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 結果
deactivate HC
UI --> A : 更新週課表
A -> UI : 4. 點選「建立課程」
UI -> HC : GET /api/template/{id}/generation-preview
activate HC
HC --> UI : 各週建立狀態
deactivate HC
UI --> A : 顯示未建立、部分建立、已建立
A -> UI : 5. 勾選週次，點選「建立選取的 n 週」
loop 每個勾選之週
  UI -> HC : POST /api/template/{id}/generate
  activate HC
  HC -> API : 建立請求（TEMPLATE:CREATE）
  activate API
  API -> SVC : generate(templateId, startDate, endDate)
  activate SVC
  SVC -> DB : 逐日依模板課程檢查排課額度（已建立者略過）
  alt 任一學生可排時數不足
    SVC --> API : 400（整批回滾）
    API --> UI : 錯誤回應（經 HTTP 客戶端）
  else 足夠
    SVC -> DB : INSERT course、course_attend、tutor_duty
    SVC --> API : 完成
    API --> HC : 200 OK
    HC --> UI : 結果
  end
  deactivate SVC
  deactivate API
  deactivate HC
end
UI --> A : 關閉視窗並更新狀態
deactivate UI
''')
D['B81_ssd_uc15_payment_parent'] = dict(actor='行政人員', page='payment-dashboard-\\npage.component.ts', api='bills-api.service.ts', ctrl='BillController.java',
  auth=SCOPE, svc='BillService', db='bill、bill_item、\\nmaster_data', body='''
A -> UI : 1. 點選「通知與警訊」→「繳費狀況查詢」
activate UI
A -> UI : 2. 點選統計卡片或輸入篩選條件
UI -> HC : GET /api/bills?…&page&size
activate HC
HC -> API : 查詢請求
activate API
API -> AUTH : 檢查 BILL:READ 與可管理分部
AUTH --> API : 通過
API -> SVC : list(…, pageable)
activate SVC
SVC -> DB : 3. SELECT bill（條件與分部範圍）
SVC --> API : Page<BillListViewModal>
deactivate SVC
API --> HC : 200 OK
deactivate API
HC --> UI : 分頁結果
deactivate HC
UI --> A : 顯示繳費儀表板
A -> UI : 4. 於已通知分部之繳費單點選「通知家長」
alt 總部尚未通知分部
  UI --> A : 按鈕停用，提示「總部尚未通知分部」
else 已通知分部
  UI -> HC : GET /api/bills/{id}/message/parents
  activate HC
  HC -> API : 取得通知文字（BILL:READ）
  activate API
  API -> SVC : getParentPaymentMessage(id)
  activate SVC
  SVC -> DB : 讀取範本（master_data）與繳費單
  SVC --> API : 家長通知文字
  deactivate SVC
  API --> HC : 200 OK
  deactivate API
  HC --> UI : message
  deactivate HC
  UI --> A : 顯示「家長通知」視窗
  A -> UI : 5. 點選「複製」
  UI -> UI : 複製到剪貼簿
  UI -> HC : POST /api/bills/message/parents
  activate HC
  HC -> API : 標記請求
  activate API
  API -> AUTH : 檢查 BILL:UPDATE
  AUTH --> API : 通過
  API -> SVC : markParentMessageSent(idList)
  activate SVC
  alt 繳費單尚未通知分部
    SVC --> API : 400
    API --> UI : 錯誤回應（經 HTTP 客戶端）
    UI --> A : 顯示錯誤訊息
  else 已通知分部
    SVC -> DB : UPDATE bill SET parent_notified＝true
    SVC --> API : 完成
    API --> HC : 200 OK
    HC --> UI : 結果
    UI --> A : 重新載入列表（已通知家長）
  end
  deactivate SVC
  deactivate API
  deactivate HC
end
A -> A : 6. 於系統外傳送通知給家長
deactivate UI
''')
D['B82_ssd_uc16_branch_notice'] = dict(actor='總部管理者', page='payment-dashboard-\\npage.component.ts', api='bills-api.service.ts', ctrl='BillController.java',
  auth=SCOPE, svc='BillDepartmentNotification\\nService、\\nAuditService', db='bill、dept_closure、\\nbill_department_\\nnotification', body='''
A -> UI : 1. 於繳費儀表板查詢未繳費或即將到期之繳費單
activate UI
A -> UI : 2. 點選「通知分部」
alt 繳費單已通知分部
  UI --> A : 按鈕停用，提示「已通知分部」
else 尚未通知
  UI --> A : 顯示「通知分部」視窗
  A -> UI : 3. 點選「確認通知」
  UI -> HC : POST /api/bills/message/department
  activate HC
  HC -> API : 投遞請求
  activate API
  API -> AUTH : 檢查 BILL:UPDATE 與可管理分部
  AUTH --> API : 通過
  API -> SVC : deliver(idList)
  activate SVC
  SVC -> DB : 4. 確認可管理範圍含總部（dept_closure 層級 1）
  alt 非總部
    SVC --> API : 403「只有總部可以投遞分部通知」
    API --> UI : 錯誤回應（經 HTTP 客戶端）
    UI --> A : 顯示錯誤訊息
  else 總部
    SVC -> DB : INSERT bill_department_notification（學生所屬分部、內容、投遞時間、操作者）
    SVC -> DB : UPDATE bill SET branch_notified＝true
    alt 任一筆失敗
      SVC -> DB : 另以獨立交易記錄失敗原因
      SVC --> API : 例外（整批回滾）
      API --> UI : 錯誤回應（經 HTTP 客戶端）
    else 全部成功
      SVC --> API : 完成
      API --> HC : 200 OK
      HC --> UI : 結果
      UI --> A : 5. 重新載入列表（已通知分部）
    end
  end
  deactivate SVC
  deactivate API
  deactivate HC
end
deactivate UI
''')
D['B83_ssd_uc17_branch_inbox'] = dict(actor='行政人員', page='department-notification-\\ninbox-page.component.ts', api='bills-api.service.ts', ctrl='BillController.java',
  auth=SCOPE, svc='BillDepartmentNotification\\nService', db='bill_department_\\nnotification、user', body='''
A -> UI : 1. 點選「通知與警訊」→「分部繳費通知」
activate UI
UI -> HC : GET /api/bills/message/department/inbox
activate HC
HC -> API : 查詢請求
activate API
API -> AUTH : 檢查 BILL:READ 與可管理分部
AUTH --> API : 通過
API -> SVC : inbox()
activate SVC
alt 目前角色沒有可管理之分部
  SVC --> API : 403
  API --> UI : 錯誤回應（經 HTTP 客戶端）
  UI --> A : 顯示「載入失敗，請重新整理」
else 有可管理分部
  SVC -> DB : 2. SELECT bill_department_notification（投遞給範圍內分部，依投遞時間新到舊）
  SVC --> API : 通知清單
  API -> DB : 查詢投遞者姓名（user）
  API --> HC : 200 OK
  HC --> UI : 通知清單
  UI --> A : 顯示通知內容、投遞時間、狀態、操作者
end
deactivate SVC
deactivate API
deactivate HC
A -> UI : 3. 點選「查看繳費單」
UI --> A : 開啟對應之繳費單（4. 依 UC-15 通知家長）
deactivate UI
''')
D['B84_ssd_uc18_home_statistic'] = dict(actor='行政人員', page='home-page.\\ncomponent.ts', api='statistics-api.service.ts', ctrl='StatisticController.java',
  auth=SCOPE, svc='StatisticService', db='student、bill', body='''
A -> UI : 1. 登入後進入首頁
activate UI
UI -> UI : 判斷總部版或分部版
UI -> HC : GET /api/statistic
activate HC
HC -> API : 統計請求
activate API
API -> AUTH : 檢查 STATISTIC:READ 與可管理分部
AUTH --> API : 通過
API -> SVC : get()
activate SVC
SVC -> DB : 2. 加總本月已繳費繳費單之金額（依繳費時間）
SVC -> DB : 計算本月新註冊學生數、已繳費與尚未繳費數量
SVC -> DB : 計算近 12 個月之學生人數與收益
SVC --> API : StatisticViewModal
deactivate SVC
API --> HC : 200 OK
deactivate API
alt 載入失敗
  HC --> UI : 錯誤
  UI --> A : 顯示「重新載入」按鈕
else 成功
  HC --> UI : 統計資料
  UI -> UI : 補齊無資料之月份
  alt 總部帳號
    UI --> A : 3. 顯示本月統計與每月學生人數、收益折線圖
  else 分部帳號
    UI --> A : 4. 顯示待辦統計與常用功能
  end
end
deactivate HC
deactivate UI
''')
for name, c in D.items():
    a_label, a_files = c['auth']
    txt = HEAD.format(name=name, actor=c['actor'], page=c['page'], api=c['api'], ctrl=c['ctrl'], auth_label=a_label, auth=a_files, svc=c['svc'], db=c['db']) + c['body'].lstrip('\n') + '@enduml\n'
    (OUT / f'{name}.puml').write_text(txt, encoding='utf-8')
print('written', len(D))
