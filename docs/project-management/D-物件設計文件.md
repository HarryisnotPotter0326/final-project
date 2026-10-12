# 國立中央大學　資訊管理所

## 115 學年度資訊系統專案設計

# 物件設計文件

### Object Design Document

| 項目 | 內容 |
| --- | --- |
| 題　　目 | 中央補習班內部管理系統 |
| 指導教授 | 許智誠 教授 |
| 組　　長 | 羅傳勛 115423029 |
| 組　　員 | 洪緯承 115423030 |
|  | 陳薇珊 115423017 |
|  | 鄭宇涵 115423028 |
| 日　　期 | 中華民國 115 年 10 月 12 日 |

---

## 目錄

- [壹、系統簡介](#壹系統簡介)
  - [一、系統簡介與特色](#一系統簡介與特色)
  - [二、軟體架構圖](#二軟體架構圖)
    - （一）前端客戶端層
    - （二）Nginx 入口與安全邊界層
    - （三）後端應用層
    - （四）背景排程與系統內通知
    - （五）資料儲存層
- [貳、物件設計](#貳物件設計)
  - [一、身分與權限模組](#一身分與權限模組)
  - [二、人員主檔模組](#二人員主檔模組)
  - [三、課表模板與排課模組](#三課表模板與排課模組)
  - [四、學費與繳費模組](#四學費與繳費模組)
  - [五、課程額度模組](#五課程額度模組)
  - [六、教師薪資模組](#六教師薪資模組)
  - [七、學年轉換、統計與稽核模組](#七學年轉換統計與稽核模組)
  - [八、七大模組設計](#八七大模組設計)

---

# 壹、系統簡介

## 一、系統簡介與特色

本系統為**連鎖補習班總部與各分部的內部營運管理平台**，整合人員主檔、課表模板與排課、點名與拆課、學費試算與繳費單、家長與分部繳費通知、教師時薪試算與學年轉換等功能。系統以模組化分層架構設計，透過**交易控制、學生資料列悲觀鎖定與課程額度檢查**避免未繳費或超額排課，並以**繳費單版本快照與課程餘額流水帳**保留金額與時數的異動軌跡。帳號一律由總部建立，搭配角色權限、分部範圍隔離與操作紀錄，**協助補習班降低重複輸入與人工計算錯誤，並讓總部即時掌握各分部營運狀況**。

## 二、軟體架構圖

```mermaid
flowchart TB
    subgraph L1["前端客戶端"]
        W["Web 前端<br/>Angular 21 + PrimeNG"]
    end

    subgraph L2["入口層"]
        N1["Nginx<br/>靜態檔案 / SPA Routing"]
        N2["/api 反向代理"]
    end

    subgraph L3["Spring Boot 應用層"]
        F1["Security Filter Chain<br/>JWT 驗證 / 操作紀錄"]
        C["Controller 層<br/>REST 路由 / DTO 驗證 / 權限註記"]
        A["AOP 切面<br/>功能權限 / 分部範圍"]
        S["Service 層<br/>業務規則 / 交易 / 列鎖定"]
        SC["Scheduler<br/>自動開單 / 學年轉換"]
        R["Repository 層<br/>Spring Data JPA / Specification"]
        F1 --> C
        C -.-> A
        C --> S
        SC --> S
        S --> R
    end

    subgraph L4["資料儲存層"]
        PG[("PostgreSQL 16<br/>主資料庫 / Liquibase")]
        RD[("Redis 7<br/>快取 / Token")]
    end

    W -- HTTPS --> N1
    N1 --> N2
    N2 --> F1
    R --> PG
    S --> RD
```

### （一）前端客戶端層

系統前端以**瀏覽器網頁形式呈現**，採 Angular 21 standalone 元件與 PrimeNG 元件庫建構，業務頁面依領域分為查詢頁與表單頁，並以延遲載入路由組織。前端透過 HTTPS 呼叫後端 RESTful API，由攔截器附加 JWT 並在 Token 過期時自動刷新；前端只負責畫面呈現、表單驗證與操作流程，**金額計算、額度檢查等核心業務規則一律由後端執行**。

### （二）Nginx 入口與安全邊界層

本系統以 **Nginx 作為統一入口**，提供前端靜態檔案，並將 `/api/` 請求反向代理至 Spring Boot 後端，使後端不直接暴露給瀏覽器。請求進入後端後，先經過 Spring Security 過濾鏈：`JwtAuthenticationFilter` 驗證 Access Token、`OperationLogFilter` 記錄操作紀錄；除 `/api/auth/**` 與 Swagger 文件外，所有 API 都必須登入才能存取。

### （三）後端應用層

後端以 Java 17 搭配 Spring Boot 4 建構，依職責分為 Controller 層、Service 層與 Repository 層。

1. **Controller 層**
   Controller 層負責 REST 路由、`@Valid` 請求驗證，並以 `@RequirePermission` 宣告功能權限、以 `@DeptRequire` 宣告分部範圍，由 `PermissionAspect`、`DeptScopeAspect` 在方法執行前檢查。驗證通過後交給 Service 處理，並以統一格式 `ApiResponse<T>` 回傳。
2. **Service 層**
   Service 層為**核心業務邏輯層，負責交易控制（`@Transactional`）、排課時的學生資料列鎖定、課程額度檢查、學費試算與跨模組協調**。例如開立繳費單時會同步更新課程餘額與流水帳，點名時會同步學生課程餘額。
3. **Repository 層**
   Repository 層以 Spring Data JPA 實作，**集中處理與資料庫的互動**，以 `JpaSpecificationExecutor` 組合動態查詢條件，並由共用的 `BaseRepositoryImpl` 將刪除改為軟刪除，讓 Service 層不需依賴底層 SQL 細節。

### （四）背景排程與系統內通知

週期性工作由 Spring `@Scheduled` 排程器執行：`BillAutoAddScheduler` 每日 22:00 為課程餘額不足的學生自動開立續費繳費單，`SemesterTransferScheduler` 每分鐘檢查是否到達學年轉換時間。繳費通知採**系統內投遞**：通知分部時寫入 `bill_department_notification`，由分部收件匣查詢；家長通知則由系統產生通知文字，由行政人員複製傳送。

### （五）資料儲存層

**主要交易資料儲存於 PostgreSQL 16**，以 Liquibase 管理資料表版本，並以交易確保繳費單、課程餘額與點名資料的一致性；**Redis 7** 則作為主檔快取，並儲存 Refresh Token 與登入失敗次數等具時效性的資料，以降低主資料庫的存取壓力。

---

# 貳、物件設計

> 以下各模組的類別圖皆依實際程式碼繪製。Controller、Service、Repository 只列出主要的公開方法；實體只列出業務欄位，共同欄位（`created_at`、`created_by`、`updated_at`、`updated_by`、`deleted_at`、`deleted_by`）由 `BaseEntity` 提供，不重複列出。

## 一、身分與權限模組

```mermaid
classDiagram
    direction LR
    class AuthController {
        +login(request)
        +refresh(request)
        +logout(request)
    }
    class AuthService {
        +login(request) AuthTokenPair
        +refresh(refreshToken) AuthTokenPair
        +logout(refreshToken)
    }
    class JwtUtils {
        +產生與驗證 Access Token
        +Refresh Token 存於 Redis
    }
    class UserController {
        +create(request)
        +get(id)
        +list(...)
        +update(id, request)
        +delete(id)
        +listSelections()
    }
    class UserService {
        +create(request)
        +update(id, request)
        +delete(id)
        +resetPassword(...)
        +addUserRole(...)
        +addUserDept(...)
        +switchCurrentRole(request)
    }
    class UserRepository {
        +findByAccount(account)
        +findByEmail(email)
        +findSelections()
    }
    class PermissionAspect {
        +檢查 @RequirePermission
    }
    class DeptScopeAspect {
        +applyDeptScope(joinPoint)
    }
    class DeptScopeService {
        +resolveDeptIdsForCurrentUserRole() Set~UUID~
    }
    class User {
        UUID id
        String name
        String account
        String password
        String email
        UserStatus status
        UUID currentRoleId
        LocalDateTime lastLoginAt
        String comment
    }
    class UserRoleDept {
        User user
        Role role
        Dept dept
    }
    class Role {
        UUID id
        String name
        Group group
        Status status
    }
    class Group {
        UUID id
        String name
        Set~Permission~ permissions
    }
    class Permission {
        UUID id
        String code
        String name
        String module
    }
    class Dept {
        UUID id
        String name
        Status status
    }
    class DeptClosure {
        UUID ancestorId
        UUID descendantId
        Integer depth
    }
    AuthController --> AuthService : calls
    AuthService --> JwtUtils : uses
    AuthService --> UserRepository : uses
    UserController --> UserService : calls
    UserService --> UserRepository : uses
    UserRepository --> User : maps
    User "1" --> "0..*" UserRoleDept
    UserRoleDept --> Role
    UserRoleDept --> Dept
    Role --> Group
    Group --> "0..*" Permission
    Dept "1" --> "0..*" DeptClosure : 階層
    PermissionAspect ..> Permission : 比對權限代碼
    DeptScopeAspect --> DeptScopeService : 解析可管理分部
    DeptScopeService ..> DeptClosure : 查詢下層分部
```

身分與權限模組負責**帳號建立、登入驗證、角色權限與分部資料範圍**。系統不開放自行註冊，帳號由總部在「助理管理」頁呼叫 `UserController.create` 建立，同時以 `user_role_dept` 指定使用者的角色與所屬分部；使用者忘記密碼時，由總部在修改助理頁重設。登入時由 `AuthService` 比對 BCrypt 雜湊密碼，成功後由 `JwtUtils` 簽發 Access Token 與 Refresh Token（Refresh Token 存於 Redis，登出時刪除）。

授權分兩層：`PermissionAspect` 依「角色 → 群組 → 權限」比對每支 API 宣告的權限代碼；`DeptScopeAspect` 透過 `DeptScopeService` 以 `dept_closure` 取得目前角色可管理的分部與其所有下層分部，供各 Service 過濾查詢。此模組為其他所有模組提供身分與資料範圍的基礎。

> 註：`UserService.switchCurrentRole`（身份切換）與 `AuthService` 中以 Email 寄送驗證碼的忘記密碼方法仍保留在程式中，但前端目前沒有使用入口（與《軟體專案管理規劃文件》功能清單第（十）項一致）。

## 二、人員主檔模組

```mermaid
classDiagram
    direction LR
    class StudentController {
        +create(request)
        +get(id)
        +list(...)
        +update(id, request)
        +delete(id)
        +listSelections()
        +listCourseSelections(subjectId, teachingMethodId)
    }
    class StudentService {
        +create(request)
        +get(id)
        +list(...)
        +update(id, request)
        +delete(id)
        +listCourseSelections(subjectId, teachingMethodId)
    }
    class StudentRepository {
        +findByIdAndDeptIdIn(id, deptIds)
        +findByGradeIdIn(gradeIds)
        +lockById(id)
        +findSelectionsByDeptIds(deptIds)
    }
    class Student {
        UUID id
        String name
        LocalDate birthDate
        UUID schoolId
        UUID gradeId
        UUID deptId
        UUID tuitionFeeVersionId
        LocalDate registerDate
        String phoneNumber
        ContactAddress address
        List~ContactPersonInfo~ contactPersonInfos
    }
    class TeacherController {
        +create(request)
        +get(id)
        +list(...)
        +update(id, request)
        +delete(id)
        +listCourseSelections(date, startTime, endTime)
    }
    class TeacherService {
        +create(request)
        +get(id)
        +list(...)
        +update(id, request)
        +delete(id)
        +listCourseSelections(date, startTime, endTime)
    }
    class TeacherRepository {
        +existsByNationalId(nationalId)
        +search(...)
        +findSelections()
    }
    class Teacher {
        UUID id
        String name
        String formal
        UUID teacherLevelId
        String nationalId
        String bankCode
        String bankAccount
        String phone
        LocalDate hireDate
        BigDecimal mealFee
    }
    class TuitionFeeVersionService {
        +resolveVersionForNewStudent() UUID
    }
    class StudentCourseBalanceService {
        +listAvailableStudentSelections(deptIds, subjectId, teachingMethodId)
    }
    class CourseAttendRepository {
        +findOccupiedTeacherIdsByCourseTime(date, startTime, endTime)
    }
    StudentController --> StudentService : calls
    StudentService --> StudentRepository : uses
    StudentService --> TuitionFeeVersionService : 新生帶入學費版本
    StudentService --> StudentCourseBalanceService : 有額度的學生
    StudentRepository --> Student : maps
    TeacherController --> TeacherService : calls
    TeacherService --> TeacherRepository : uses
    TeacherService --> CourseAttendRepository : 排除已被佔用的老師
    TeacherRepository --> Teacher : maps
```

人員主檔模組負責**學生與老師的基本資料維護**。學生資料包含就讀學校、年級、所屬分部、適用學費版本與聯絡人；新增學生時由 `TuitionFeeVersionService.resolveVersionForNewStudent` 帶入目前生效的學費版本，查詢則以 `findByIdAndDeptIdIn` 限制在可管理分部內。老師資料包含正職／兼職、教師等級、身分證字號、銀行帳戶與到職日等，新增與修改時以 `existsByNationalId` 檢查身分證字號不可重複。

`StudentRepository.lockById` 以悲觀鎖讀取學生，供排課模組在檢查課程額度前鎖定。排課表單的下拉選單由兩個方法提供：`StudentService.listCourseSelections` 透過課程額度模組列出「該科目與授課方式下仍有額度的學生」；`TeacherService.listCourseSelections` 以 `findOccupiedTeacherIdsByCourseTime` 排除該時段已有課的老師。學校、年級、科目、分部等其他主檔也採相同的 Controller → Service → Repository 結構，此處不重複繪製。

## 三、課表模板與排課模組

```mermaid
classDiagram
    direction LR
    class TemplateController {
        +create(request)
        +duplicate(request)
        +generate(id, request)
        +generationPreview(id)
        +schedule(id)
        +alert()
    }
    class TemplateService {
        +create(request)
        +update(id, request)
        +duplicate(request)
        +getSchedule(id)
        +getAlert()
    }
    class TemplateCourseGenerationService {
        +preview(templateId)
        +generate(templateId, startDate, endDate)
    }
    class CurriculumService {
        +create(request)
        +update(id, request)
        +findByTemplateId(templateId)
    }
    class TutorCurriculumService {
        +create(request)
        +update(id, request)
        +findByTemplateId(templateId)
    }
    class CourseController {
        +create(request)
        +update(id, request)
        +schedule(...)
        +updateAttendance(request)
        +split(id, request)
        +delete(id)
    }
    class CourseService {
        +create(request)
        +update(id, request)
        +getSchedule(startDate, endDate)
        +updateAttendance(request)
        +split(id, request)
        +createGeneratedCourseFromCurriculum(curriculum, members, date)
    }
    class TutorDutyService {
        +create(request)
        +update(id, request)
        +updateAttendance(request)
    }
    class CourseRepository {
        +findByIdAndDeptIdIn(id, deptIds)
        +findByDateBetweenAndDeptIdIn(...)
        +existsByCurriculumIdAndDateAndStartTimeAndEndTime(...)
    }
    class Template {
        UUID id
        String name
        UUID deptId
        LocalDate startDate
        LocalDate endDate
    }
    class Curriculum {
        UUID id
        UUID templateId
        UUID subjectId
        UUID teachingMethodId
        Integer week
        LocalTime startTime
        LocalTime endTime
    }
    class CurriculumMember {
        UUID curriculumId
        String role
        UUID personId
        UUID gradeId
    }
    class TutorCurriculum {
        UUID templateId
        UUID teacherId
        Integer week
        LocalTime startTime
        LocalTime endTime
    }
    class Course {
        UUID id
        String type
        UUID deptId
        UUID templateId
        UUID curriculumId
        UUID subjectId
        UUID teachingMethodId
        LocalDate date
        LocalTime startTime
        LocalTime endTime
    }
    class CourseAttend {
        UUID courseId
        AttendanceType role
        UUID personId
        AttendanceStatus attendStatus
        BigDecimal attendHours
        Boolean isRegistered
    }
    class TutorDuty {
        UUID tutorCurriculumId
        UUID teacherId
        LocalDate date
        LocalTime startTime
        LocalTime endTime
    }
    TemplateController --> TemplateService : calls
    TemplateController --> TemplateCourseGenerationService : calls
    TemplateCourseGenerationService --> CurriculumService : 讀取模板課程
    TemplateCourseGenerationService --> TutorCurriculumService : 讀取值班
    TemplateCourseGenerationService --> CourseService : 產生課程
    TemplateCourseGenerationService --> TutorDutyService : 產生值班
    CourseController --> CourseService : calls
    CourseService --> CourseRepository : uses
    CourseRepository --> Course : maps
    Template "1" --> "0..*" Curriculum
    Template "1" --> "0..*" TutorCurriculum
    Curriculum "1" --> "1..*" CurriculumMember
    Curriculum "1" --> "0..*" Course : 依週次產生
    TutorCurriculum "1" --> "0..*" TutorDuty : 依週次產生
    Course "1" --> "0..*" CourseAttend
```

課表模板與排課模組負責**以模板規劃每週固定課程，再批次產生實際課程，並處理點名與拆課**。`Template` 定義模板適用的分部與期間（同一分部的模板期間不可重疊）；模板內的 `Curriculum` 以「星期 + 時段 + 科目 + 授課方式」描述學生課程，參與的老師與學生記錄在 `CurriculumMember`；`TutorCurriculum` 則描述老師的值班時段。

`TemplateCourseGenerationService.preview` 列出各週是否已建立課程，`generate` 依選定的期間呼叫 `CourseService.createGeneratedCourseFromCurriculum` 與 `TutorDutyService` 產生實際的 `Course` 與 `TutorDuty`，並以 `existsByCurriculumIdAndDateAndStartTimeAndEndTime` 避免重複建立。`CourseService` 在新增或修改課程時，會依學生 ID 排序後逐一以 `StudentRepository.lockById` 鎖定，再呼叫課程額度模組檢查額度；`updateAttendance` 寫入 `CourseAttend` 並同步課程餘額；`split` 將一堂課拆成多堂，已登錄點名時數的課程不可拆課。

## 四、學費與繳費模組

```mermaid
classDiagram
    direction LR
    class BillController {
        +create(request)
        +update(id, request)
        +delete(id)
        +calculateTuitionFee(request)
        +getHistory(historyId, version)
        +exportTuitionFeeFile(request)
        +exportReceiptFile(request)
        +getParentPaymentMessage(id)
        +markParentMessageSent(request)
        +markDepartmentMessageSent(request)
        +departmentNotificationInbox()
    }
    class BillService {
        +create(request)
        +update(id, request)
        +delete(id)
        +calculateTuitionFee(request)
        +listStudentBillHistory(studentId)
        +exportTuitionFeeFile(ids)
        +exportReceiptFile(ids)
        +getParentPaymentMessage(id)
        +markParentMessageSent(request)
        +triggerAutoAddBills()
    }
    class BillDepartmentNotificationService {
        +deliver(ids)
        +history(billId)
        +inbox()
    }
    class BillAutoAddScheduler {
        +runDaily()
    }
    class TuitionFeeVersionService {
        +resolveBillVersion(student) UUID
    }
    class TuitionFeeService {
        +getContent(versionId)
        +update(tuitionFeeId, request)
    }
    class BillRepository {
        +findByIdAndStudentDeptIdIn(id, deptIds)
        +findByStudentDeptIdIn(deptIds)
        +existsByStudentAndStatusAndCourseType(...)
    }
    class BillHistoryRepository {
        +findTopByBillIdOrderByVersionDesc(billId)
        +findByStudentOrderByCreatedAtDesc(student)
    }
    class Bill {
        UUID id
        Student student
        UUID grade
        UUID tuitionFeeVersionId
        BigDecimal proxyPayment
        BigDecimal depositPaid
        BigDecimal addtionalTakeOff
        BigDecimal totalFee
        BillStatus status
        LocalDateTime paymentTime
        LocalDateTime paymentDeadline
        List~BillItem~ items
    }
    class BillItem {
        UUID subject
        UUID teachingMethod
        UUID numbersOfWeek
        Map teacherLevel
        Integer numberOfClasses
        BigDecimal tuitionFee
        BigDecimal supplementFee
    }
    class BillHistory {
        UUID billId
        Integer version
        BigDecimal totalFee
        LocalDateTime createdAt
    }
    class BillDepartmentNotification {
        UUID billId
        UUID studentId
        UUID deptId
        LocalDateTime sentAt
        UUID sentBy
        String status
        String content
    }
    class TuitionFeeVersion {
        UUID id
        String name
        LocalDate effectiveDate
    }
    class TuitionFee {
        UUID versionId
        UUID gradeId
        UUID teachingMethodId
        UUID teacherLevelId
        BigDecimal fee
    }
    class BillStatus {
        <<enumeration>>
        未繳費
        已繳費
        已通知
        已退費
    }
    BillController --> BillService : calls
    BillController --> BillDepartmentNotificationService : calls
    BillAutoAddScheduler --> BillService : triggerAutoAddBills
    BillService --> TuitionFeeVersionService : 決定學費版本
    BillService --> BillRepository : uses
    BillService --> BillHistoryRepository : 版本快照
    BillRepository --> Bill : maps
    Bill "1" *-- "1..*" BillItem
    Bill "1" --> "1..*" BillHistory : 每次異動一版
    Bill "1" --> "0..*" BillDepartmentNotification
    Bill --> BillStatus
    TuitionFeeVersion "1" --> "0..*" TuitionFee
    TuitionFeeService --> TuitionFee : 維護工作底稿
```

學費與繳費模組負責**學費工作底稿、學費試算、繳費單、列印檔案與繳費通知**。`TuitionFeeVersion` 以生效日期區分學費版本，每個版本下的 `TuitionFee` 依「年級 + 授課方式 + 教師等級」記錄單價，由學費工作底稿頁維護。開立繳費單時，每列 `BillItem` 選定科目、授課方式、週堂數與教師等級後，前端呼叫 `calculateTuitionFee` 依學生適用的學費版本（`resolveBillVersion`）帶入學費，另可填補充費。

`BillService.create` 在同一交易內儲存 `Bill` 與 `BillItem`、以 `BillHistory` 建立版本快照，再呼叫課程額度模組同步學生的課程餘額與流水帳；修改與刪除也會同步回沖。`Bill.status` 以 `BillStatus` 列舉記錄未繳費、已繳費、已通知、已退費等狀態。`exportTuitionFeeFile`、`exportReceiptFile` 以 Apache POI 產生繳費單與收據 Excel；`getParentPaymentMessage` 產生家長通知文字；`BillDepartmentNotificationService.deliver` 將通知寫入 `BillDepartmentNotification`，由分部以 `inbox` 查詢。`BillAutoAddScheduler.runDaily` 每日呼叫 `triggerAutoAddBills`，為課程餘額低於門檻的學生自動開單。

> 註：`BillService.refund`、`getRefundOptions`（退費）已實作於後端並會同步流水帳，但前端目前沒有退費畫面（與《軟體專案管理規劃文件》功能清單第（十）項一致）。

## 五、課程額度模組

```mermaid
classDiagram
    direction LR
    class StudentCourseBalanceService {
        +requireSchedulingHours(studentId, subjectId, teachingMethodId, startTime, endTime, excludedCourseId)
        +syncForBill(previousBill, currentBill)
        +reverseForBill(bill)
        +syncForCourseAttend(studentId, subjectId, teachingMethodId)
        +listAvailableStudentSelections(deptIds, subjectId, teachingMethodId)
    }
    class StudentClassBalanceLedgerService {
        +syncBillBalance(bill, sourceVersion)
        +reverseBillBalance(bill, sourceVersion)
        +syncCourseAttendBalance(attend, studentId, sourceVersion)
        +syncRefundBalance(refund)
    }
    class StudentCourseBalanceRepository {
        +findByStudentIdAndSubjectIdAndTeachingMethodId(...)
        +findAutoBillCandidates(...)
        +findPositiveBalancesByDeptIds(deptIds)
    }
    class StudentClassBalanceLedgerRepository {
        +findBySourceTypeAndSourceId(...)
        +sumDeltaHoursByStudentId(studentId)
    }
    class StudentCourseBalance {
        UUID studentId
        UUID subjectId
        UUID teachingMethodId
        UUID latestNumbersOfWeekId
        BigDecimal purchasedHours
        BigDecimal consumedHours
        BigDecimal remainingHours
    }
    class StudentClassBalanceLedger {
        UUID studentId
        SourceType sourceType
        UUID sourceId
        Integer sourceVersion
        BigDecimal deltaHours
        String remark
    }
    class SourceType {
        <<enumeration>>
        BILL
        COURSE_ATTEND
        REFUND
    }
    class BillService
    class CourseService
    BillService --> StudentCourseBalanceService : 開單 / 修改 / 刪除
    BillService --> StudentClassBalanceLedgerService : 寫入流水帳
    CourseService --> StudentCourseBalanceService : 排課檢查 / 點名同步
    StudentCourseBalanceService --> StudentCourseBalanceRepository : uses
    StudentClassBalanceLedgerService --> StudentClassBalanceLedgerRepository : uses
    StudentCourseBalanceRepository --> StudentCourseBalance : maps
    StudentClassBalanceLedgerRepository --> StudentClassBalanceLedger : maps
    StudentClassBalanceLedger --> SourceType
```

課程額度模組負責**計算學生「買了多少時數、用了多少時數、還剩多少時數」，並以此限制排課**。`StudentCourseBalance` 以「學生 + 科目 + 授課方式」為單位，記錄已購時數（`purchasedHours`，來自繳費單）、已消耗時數（`consumedHours`，來自點名）與剩餘時數；`StudentClassBalanceLedger` 則以流水帳方式記錄每一筆時數增減的來源（`BILL`、`COURSE_ATTEND`、`REFUND`）與來源版本，方便追溯。

排課時 `requireSchedulingHours` 以「已購時數 − 已消耗時數 − 已預約未點名時數」計算可排分鐘數，不足時拋出「已付款課程額度不足」並拒絕排課；繳費單異動時呼叫 `syncForBill`／`reverseForBill`，點名時呼叫 `syncForCourseAttend` 重新計算。此模組也提供自動開單的候選名單（`findAutoBillCandidates`）與排課時可選學生名單（`listAvailableStudentSelections`）。

## 六、教師薪資模組

```mermaid
classDiagram
    direction LR
    class RaiseRuleController {
        +create(request)
        +get(id)
        +list(...)
        +update(id, request)
        +delete(id)
    }
    class RaiseRuleService {
        +create(request)
        +get(id)
        +list(...)
        +update(id, request)
        +delete(id)
    }
    class HourlyWageController {
        +calculate(request)
    }
    class HourlyWageService {
        +calculate(request) BigDecimal
        +calculateDetail(request) WageDetail
    }
    class RaiseRuleRepository
    class BasicGuidanceFeeRepository
    class TeacherRepository
    class RaiseRule {
        UUID id
        UUID teacherId
        UUID studentId
        String formal
        UUID teacherLevelId
        UUID subjectId
        BigDecimal amount
    }
    class BasicGuidanceFee {
        基本費設定
    }
    RaiseRuleController --> RaiseRuleService : calls
    RaiseRuleService --> RaiseRuleRepository : uses
    RaiseRuleRepository --> RaiseRule : maps
    HourlyWageController --> HourlyWageService : calls
    HourlyWageService --> TeacherRepository : 讀取老師等級
    HourlyWageService --> BasicGuidanceFeeRepository : 基本費
    HourlyWageService --> RaiseRuleRepository : 適用加薪規則
    BasicGuidanceFeeRepository --> BasicGuidanceFee : maps
```

教師薪資模組負責**加薪規則維護與單堂時薪試算**。`RaiseRule` 可依老師、學生、正職／兼職、教師等級與科目設定加薪金額；`HourlyWageService.calculateDetail` 依使用者選擇的老師、科目、課程類別（一對二時可選第二位學生），從 `BasicGuidanceFee` 取得基本費，再比對符合條件的加薪規則，回傳基本費、適用加薪與合計。試算結果只供參考，不寫回資料庫，也不代表歷史結薪。

## 七、學年轉換、統計與稽核模組

```mermaid
classDiagram
    direction LR
    class SemesterTransferController {
        +dashboard()
        +updateSettings(request)
        +trigger()
    }
    class SemesterTransferService {
        +getDashboard()
        +updateSettings(request)
        +triggerManually()
        +triggerAutomaticallyIfDue()
    }
    class SemesterTransferScheduler {
        +triggerIfDue()
    }
    class SemesterTransferHistoryRepository {
        +existsByTransferYear(year)
        +findAllByOrderByTransferYearDesc()
    }
    class SemesterTransferHistory {
        UUID id
        Integer transferYear
        SemesterTransferTriggerType triggerType
        Integer transferredStudentCount
    }
    class StatisticController {
        +get()
    }
    class StatisticService {
        +get() StatisticViewModal
    }
    class OperationLogFilter {
        +記錄每次 API 操作
    }
    class OperationLogService {
        +save(operationLog)
        +resolveActorSnapshot(userId, roleId)
    }
    class OperationLog {
        UUID id
        String traceId
        LocalDateTime occurredAt
        UUID actorUserId
        String actorRoleName
        String httpMethod
        String path
        String action
        String module
        Integer statusCode
        Boolean success
        String clientIp
        Integer latencyMs
    }
    SemesterTransferController --> SemesterTransferService : calls
    SemesterTransferScheduler --> SemesterTransferService : 到期自動執行
    SemesterTransferService --> SemesterTransferHistoryRepository : uses
    SemesterTransferService ..> GradeService : 年級排序
    SemesterTransferService ..> StudentRepository : 批次更新年級
    SemesterTransferHistoryRepository --> SemesterTransferHistory : maps
    StatisticController --> StatisticService : calls
    StatisticService ..> BillRepository : 收益
    StatisticService ..> StudentRepository : 學生數
    OperationLogFilter --> OperationLogService : 寫入
    OperationLogService --> OperationLog : 儲存
```

此模組負責**學年轉換、首頁營運統計與操作稽核**。`SemesterTransferService.triggerManually` 先確認目前使用者為總部，再以 `synchronized` 鎖與 `existsByTransferYear` 確保每年度只執行一次：依 `GradeService` 的年級排序建立「目前年級 → 下一年級」對照表，批次更新學生年級，並寫入 `SemesterTransferHistory`（轉換年度、手動或自動、轉換人數）。`SemesterTransferScheduler` 每分鐘呼叫 `triggerAutomaticallyIfDue`，到達總部設定的時間時自動執行。

`StatisticService` 從繳費單與學生資料統計本月學生數、本月收益與近 12 個月趨勢，提供首頁儀表板使用。`OperationLogFilter` 在每次 API 請求後，將操作者、角色、HTTP 方法、路徑、動作類型（READ／CREATE／UPDATE／DELETE／LOGIN／LOGOUT）、回應狀態、來源 IP 與耗時寫入 `OperationLog`，使系統具備完整的操作追溯能力。

> 註：`OperationLogController.list`（操作紀錄查詢）已實作於後端，但前端目前沒有查詢畫面。

## 八、七大模組設計

```mermaid
classDiagram
    direction TB
    class User {
        UUID id
        String account
        UserStatus status
    }
    class Role
    class Dept {
        UUID id
        String name
    }
    class Student {
        UUID id
        UUID deptId
        UUID gradeId
        UUID tuitionFeeVersionId
    }
    class Teacher {
        UUID id
        UUID teacherLevelId
    }
    class Template {
        UUID id
        UUID deptId
        LocalDate startDate
        LocalDate endDate
    }
    class Curriculum
    class TutorCurriculum
    class Course {
        UUID id
        UUID curriculumId
        LocalDate date
    }
    class CourseAttend
    class TutorDuty
    class TuitionFeeVersion
    class TuitionFee
    class Bill {
        UUID id
        BillStatus status
        BigDecimal totalFee
    }
    class BillItem
    class BillHistory
    class BillDepartmentNotification
    class StudentCourseBalance
    class StudentClassBalanceLedger
    class RaiseRule
    class SemesterTransferHistory
    class OperationLog

    User "1" --> "1..*" Role : 透過 user_role_dept
    User "1" --> "1..*" Dept : 透過 user_role_dept
    Dept "1" --> "0..*" Student : 所屬分部
    Dept "1" --> "0..*" Template : 所屬分部
    Template "1" --> "0..*" Curriculum
    Template "1" --> "0..*" TutorCurriculum
    Curriculum "1" --> "0..*" Course : 產生
    TutorCurriculum "1" --> "0..*" TutorDuty : 產生
    Course "1" --> "0..*" CourseAttend : 點名
    Teacher "1" --> "0..*" TutorDuty : 值班
    Student "1" --> "0..*" CourseAttend : 出席
    TuitionFeeVersion "1" --> "0..*" TuitionFee
    Student "0..*" --> "1" TuitionFeeVersion : 適用版本
    Student "1" --> "0..*" Bill
    Bill "1" *-- "1..*" BillItem
    Bill "1" --> "1..*" BillHistory
    Bill "1" --> "0..*" BillDepartmentNotification
    Student "1" --> "0..*" StudentCourseBalance
    Student "1" --> "0..*" StudentClassBalanceLedger
    Bill ..> StudentCourseBalance : 增加已購時數
    CourseAttend ..> StudentCourseBalance : 增加已消耗時數
    Teacher "1" --> "0..*" RaiseRule
    SemesterTransferHistory ..> Student : 批次升級年級
    User "1" --> "0..*" OperationLog : 操作者
```

本系統以**七大核心模組建構補習班的整體營運流程**，包括**身分與權限、人員主檔、課表模板與排課、學費與繳費、課程額度、教師薪資，以及學年轉換、統計與稽核**。各模組皆以 Controller、Service 與 Repository 分層設計，並以 PostgreSQL 資料表對應的 JPA 實體作為統一資料來源。

身分與權限模組以「使用者 → 角色 → 分部」決定每位使用者能用的功能與能看的資料；人員主檔模組提供學生與老師的基礎資料；課表模板與排課模組由模板批次產生課程，並在排課時鎖定學生、檢查額度；學費與繳費模組依學費版本試算並開立繳費單，以版本快照保留異動軌跡；課程額度模組串起繳費與點名，計算每位學生在各科目與授課方式下的剩餘時數；教師薪資模組依基本費與加薪規則試算時薪；學年轉換、統計與稽核模組負責每年的年級升級、首頁營運統計與完整的操作紀錄。整合後形成一套可擴充、可追蹤且金額與時數一致的補習班內部管理系統。
