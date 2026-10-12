# 國立中央大學　資訊管理所

## 115 學年度資訊系統專案設計

# 軟體設計文件

### Software Design Document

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
  - [一、專案動機與目的](#一專案動機與目的)
  - [二、系統特色](#二系統特色)
  - [三、使用者定位](#三使用者定位)
- [貳、系統架構](#貳系統架構)
  - [一、系統架構圖](#一系統架構圖)
    - （一）Nginx 反向代理（系統入口）
    - （二）Controller 層（API 控制層）
    - （三）Service 層（業務邏輯層）
    - （四）Repository 層（資料存取層）
    - （五）通知與背景排程
    - （六）安全與橫切機制
    - （七）前端應用層（Angular）
  - [二、軟體設計架構](#二軟體設計架構)

---

# 壹、系統簡介

## 一、專案動機與目的

本系統旨在解決**連鎖補習班學生、教師、課程與帳務資料分散於試算表與紙本，造成重複輸入、排課與繳費狀態無法即時掌握、總部與分部資訊不同步等問題**。透過統一的主檔管理、課表模板批次排課、點名與課程餘額同步、依學費工作底稿自動試算的繳費單、家長與分部繳費通知、學年轉換等機制，提升補習班日常行政作業效率，並確保金額與課程額度計算的一致性。系統整合總部與各分部的操作介面，以角色權限與分部資料範圍控管，打造安全、透明、高效率的補習班營運流程。

## 二、系統特色

本系統**提供主檔維護、課表模板與排課行事曆、點名與拆課、學費試算與繳費單、家長與分部繳費通知、繳費儀表板、教師時薪試算與學年轉換等完整功能**。後端在排課時以資料列鎖定（`PESSIMISTIC_WRITE`）搭配課程額度檢查，避免未繳費或超額排課；繳費單與點名異動皆在同一交易內重新計算學生課程餘額與流水帳。系統並以 API 權限註記、分部範圍切面與操作紀錄過濾器確保資訊安全與可追溯性。整體採前後端分離與容器化部署，兼具穩定性、擴充性與使用者友善性。其系統示意圖如下所示：

```mermaid
flowchart LR
    U["使用者<br/>（總部／分部行政人員）"] <--> F["前端系統<br/>Angular 21 + PrimeNG"]
    F <--> S["應用伺服器<br/>Nginx + Spring Boot 4"]
    S <--> D[("資料庫<br/>PostgreSQL 16")]
    S <--> R[("快取<br/>Redis 7")]
```

## 三、使用者定位

本系統為補習班**內部管理系統**，實際登入操作者為**總部管理者與分部行政人員（含助理）**；教師、學生與家長為系統管理的資料主體，不直接登入操作。

- **分部行政人員與助理**：透過瀏覽器維護其可管理分部內的學生、老師與主檔資料，以課表模板建立課程、點名與拆課，開立繳費單、列印繳費單與收據，並發送家長與分部繳費通知。
- **總部管理者**：除上述功能外，可透過分部階層（`dept_closure`）管理所有下層分部資料，維護學費工作底稿與加薪規則，並獨有學年轉換設定與執行權限。

系統**不開放自行註冊**，所有使用者帳號都由總部在「助理管理」中新增，並指定角色與所屬分部；使用者忘記密碼時，同樣由總部於修改助理頁重設。系統依「角色 → 權限」與「使用者 → 角色 → 分部」兩條關係設計差異化的選單與資料範圍：前端依權限動態顯示選單與路由，後端再於每支 API 檢查權限與分部範圍，確保每位使用者只能完成其職責內的任務。

---

# 貳、系統架構

## 一、系統架構圖

```mermaid
flowchart TB
    subgraph Client["前端層（瀏覽器）"]
        SPA["Angular 21 單頁應用程式<br/>PrimeNG 元件 / 延遲載入路由"]
        INT["HTTP 攔截器<br/>loading → auth"]
        SPA --> INT
    end

    subgraph Gateway["入口層（前端容器）"]
        NGX["Nginx<br/>靜態檔案 / SPA fallback<br/>/api/ 反向代理"]
    end

    subgraph App["後端應用層（Spring Boot 4 / Java 17）"]
        direction TB
        subgraph Filters["安全過濾鏈"]
            JWTF["JwtAuthenticationFilter<br/>驗證 Access Token"]
            OPF["OperationLogFilter<br/>記錄操作紀錄"]
        end
        CTRL["Controller 層<br/>32 個 REST Controller<br/>@RequirePermission / @DeptRequire"]
        ASP["AOP 切面<br/>PermissionAspect / DeptScopeAspect"]
        SVC["Service 層<br/>業務規則 / @Transactional / 列鎖定"]
        REPO["Repository 層<br/>Spring Data JPA / Specification<br/>軟刪除 BaseRepositoryImpl"]
        SCH["排程器<br/>BillAutoAddScheduler<br/>SemesterTransferScheduler"]
        GEH["GlobalExceptionHandler<br/>統一 ApiResponse 錯誤格式"]
        JWTF --> OPF --> CTRL
        CTRL -.-> ASP
        CTRL --> SVC
        SCH --> SVC
        SVC --> REPO
        CTRL -.例外.-> GEH
    end

    subgraph Data["資料庫層"]
        PG[("PostgreSQL 16<br/>Liquibase 版本控管")]
        RD[("Redis 7<br/>主檔快取 / Refresh Token<br/>登入失敗次數")]
    end

    INT -- "HTTPS / REST + JWT" --> NGX
    NGX -- "proxy_pass :8080" --> JWTF
    REPO -- "JDBC / Hibernate" --> PG
    SVC -- "Spring Cache / ReactiveStringRedisTemplate" --> RD
```

本系統整體採用**前後端分離之三層式架構**，將使用者介面、應用程式邏輯與資料儲存明確區隔，以提升系統的可維護性、擴充性與安全性。系統主要可分為前端層、後端應用層與資料庫層，各層所使用之技術與職責說明如下。

首先，**前端層負責提供使用者操作介面**，並處理使用者與系統之間的互動。本系統前端**採用 Angular 21 框架**建構單頁式應用程式，以 standalone 元件與 PrimeNG 元件庫組織畫面，並依業務領域（學生、老師、課程、繳費等）劃分頁面，每個功能以「查詢頁＋表單頁」的一致模式呈現。前端以 Nginx 容器提供靜態檔案，**透過 HTTPS 呼叫後端 RESTful API 進行資料交換**，所有請求經由 HTTP 攔截器自動附加 JWT 並在 Token 過期時自動刷新。

第二，**後端應用層為系統核心**，負責**處理所有商業邏輯與系統流程**。本系統後端**採用 Java 17 搭配 Spring Boot 4 框架建構**，內部依職責劃分為 **Controller 層、Service 層與 Repository 層**，並依業務領域切分為 32 個模組（如 `Student`、`Course`、`Bill`、`Template`、`SemesterTransfer`）。後端同時負責**使用者身分驗證與授權（JWT + Spring Security）**，並以 AOP 切面在每支 API 執行前檢查功能權限與分部資料範圍。週期性工作（自動開立續費繳費單、學年轉換）由 Spring `@Scheduled` 排程器在背景執行。

最後，**資料庫層負責系統所有資料的持久化儲存**。本系統**採用 PostgreSQL 16 作為關聯式資料庫，儲存學生、老師、課程、課表模板、繳費單、學費版本、課程餘額、使用者權限與操作紀錄等資料**，透過 **Spring Data JPA（Hibernate）存取，並以 Liquibase 進行資料表版本控管**。系統同時**搭配 Redis 7**，作為年級、科目、授課方式、教師等級、週堂數等主檔的快取，並儲存 Refresh Token 與登入失敗次數等具時效性的資料，降低主資料庫存取壓力。

### （一）Nginx 反向代理（系統入口）

其範圍是架構圖中「入口層」區塊，對應設定檔為 `nginx.conf` 與前端 `Dockerfile`，詳細內容如下所示：

1. **角色與定位**
   - 作為瀏覽器存取系統的單一入口，同時提供前端靜態檔案與 API 轉送。
   - 讓前端以相對路徑 `/api` 呼叫後端，避免跨網域問題，後端不直接暴露給瀏覽器。
2. **負責的任務**
   - 提供 Angular 建置後的靜態檔案，並以 `try_files ... /index.html` 支援 SPA 前端路由。
   - 將 `/api/` 請求以 `proxy_pass http://backend:8080` 轉送至 Spring Boot 後端，並附加 `X-Real-IP`、`X-Forwarded-For`、`X-Forwarded-Proto` 標頭，供後端記錄來源 IP。
   - 容器啟動時由 `docker-entrypoint.d/40-runtime-config.sh` 依環境變數 `API_BASE_URL` 產生 `assets/app-config.json`，讓同一份映像檔可部署到不同環境。
3. **非功能性設計**
   - 前端採多階段建置（Node 20 建置 → Nginx 執行），映像檔只包含靜態檔案。
   - 開發環境改由 Angular CLI 的 `proxy.conf.json` 代理 `/api`，與正式環境的路徑一致。

### （二）Controller 層（API 控制層）

其範圍是架構圖中後端應用層的「Controller 層」，位於各模組的 `*Controller.java`，詳細內容如下所示：

1. **角色與定位**
   - 負責 API Request 的接收、欄位驗證與權限宣告。
   - 不處理商業邏輯，只負責把資料交給 Service，並把結果包成統一回應格式。
2. **功能描述**
   - 以 `@RestController` 與 `@GetMapping`／`@PostMapping`／`@PutMapping`／`@PatchMapping`／`@DeleteMapping` 解析 HTTP 請求，路徑統一以 `/api/` 開頭（如 `/api/students`、`/api/bills`）。
   - 以 `@Valid` 搭配 Request DTO（如 `BillCreateModal`、`BillUpdateModal`）與 Jakarta Validation 驗證請求內容，並提供自訂驗證註記（`@ValidNationId`、`@ValidPhoneNumber`、`@ValidBankAccount` 等）。
   - 以 `@RequirePermission("BILL:READ")` 等註記宣告每支 API 所需權限；持有分部資料的 Controller 再加上 `@DeptRequire`，由切面建立分部範圍。
   - 回傳統一格式 `ApiResponse<T>`（`code`、`status`、`message`、`data`、`timestamp`）；列表 API 回傳分頁物件 `Page<T>`；檔案匯出 API 直接回傳 Excel 位元組。
   - 以 springdoc `@Operation` 註記產生 OpenAPI 文件，可於 `/swagger-ui.html` 檢視。
3. **不應包含的部分**
   - 資料庫查詢。
   - 商業邏輯與金額計算。
   - 交易與鎖定策略。

### （三）Service 層（業務邏輯層）

其範圍是架構圖中後端應用層的「Service 層」，位於各模組的 `*Service.java`，詳細內容如下所示：

1. **角色與定位**
   - 系統商業邏輯核心所在，負責交易、鎖定、驗證與跨表流程。
   - 處理複雜流程：排課額度檢查、學費試算、繳費單版本、課程餘額同步、點名、拆課、由模板產生課程、學年轉換等。
2. **功能負責項**
   - **交易管理**：以 `@Transactional` 包住跨表寫入，任一步驟失敗即整筆回滾。
   - **資料一致性**：排課前以 `StudentRepository.lockById`（`PESSIMISTIC_WRITE`，即 `SELECT ... FOR UPDATE`）鎖定學生資料列，並依學生 ID 排序後依序加鎖，避免多人同時排課時超額或死結。
   - **分部範圍限制**：由 `DeptScopeService` 解析目前角色可管理的分部（含 `dept_closure` 所有下層分部），查詢時以 `findByIdAndDeptIdIn` 或分部 Specification 過濾。
   - **快取管理**：年級、科目、授課方式、教師等級、週堂數等主檔以 `@Cacheable`／`@CacheEvict` 存取 Redis 快取。
   - 呼叫 Repository 執行資料庫操作。
3. **例外處理**
   - Service 拋出的例外由 `GlobalExceptionHandler` 統一轉為 `ApiResponse` 錯誤格式：

   | 例外 | HTTP 狀態 | 業務情境 |
   | --- | --- | --- |
   | `IllegalArgumentException` | 400 | 已付款課程額度不足、點名時數超過課程長度、已點名課程不可拆課、開始時間晚於結束時間 |
   | `MethodArgumentNotValidException`／`ConstraintViolationException` | 400 | 請求欄位驗證失敗 |
   | `BadCredentialsException` | 401 | 帳號或密碼錯誤 |
   | `SecurityException`／`AccessDeniedException` | 401／403 | 未登入、無功能權限、存取非管理分部資料、非總部執行學年轉換 |
   | `EntityNotFoundException` | 404 | 找不到學生、課程、繳費單等資料 |
   | `BusinessException` | 依 `ErrorCode` | 自訂業務錯誤 |
   | `DataIntegrityViolationException` | 500 | 資料完整性衝突（如唯一值重複） |

4. **跨表流程例子**
   - **排課**：鎖定學生資料列 → 計算「已付款時數 − 已消耗時數 − 已預約時數」→ 額度足夠才建立 `course`。
   - **開立繳費單**：每列明細選定科目、授課方式、週堂數與教師等級後，由試算 API（`POST /api/bills/fee/tuition`）帶入學費 → 儲存 `bill` 與 `bill_item` → 建立 `bill_history` 版本快照 → 重新計算 `student_course_balance` → 寫入 `student_class_balance_ledger` 流水帳。
   - **點名**：驗證點名名單不重複、時數不超過課程長度 → 儲存 `course_attend` → 同步該學生在該科目與授課方式下的課程餘額。
   - **學年轉換**：檢查總部身分與 `semester_transfer_history` 本年度是否已執行 → 依年級排序建立「目前年級 → 下一年級」對照 → 批次更新 `student.grade_id` → 寫入轉換紀錄。

### （四）Repository 層（資料存取層）

其範圍是架構圖中後端應用層的「Repository 層」，位於各模組的 `*Repository.java`，詳細內容如下所示：

1. **角色與定位**
   - 完全負責所有 JPA／SQL 存取。
   - 提供「高層方法」給 Service 呼叫，例如：
     - `StudentRepository.lockById()`：以悲觀鎖讀取學生。
     - `DeptClosureRepository.findDescendantIdsByAncestorIds()`：查詢所有下層分部。
     - `StudentCourseBalanceRepository.findAutoBillCandidates()`：找出需要自動續費的學生。
     - `SemesterTransferHistoryRepository.existsByTransferYear()`：檢查本年度是否已轉換。
2. **注意事項**
   - Repository 不處理商業邏輯。
   - 不自行開啟跨表交易（由 Service 層的 `@Transactional` 負責）。
   - 共用的 `BaseRepositoryImpl` 將刪除改為**軟刪除**（寫入 `deleted_at`、`deleted_by`），保留歷史資料。
3. **SQL／ORM 樣式**
   - 繼承 `JpaRepository` 取得基本 CRUD；需要動態條件查詢者再繼承 `JpaSpecificationExecutor`，搭配 `SpecUtils` 組合查詢條件。
   - 下拉選單查詢以 JPQL 投影直接回傳 `SelectionView(id, name)`，避免載入整個實體。
   - 實體與 DTO 之間以 MapStruct Mapper 轉換（如 `BillMapper`）。
   - 所有實體繼承 `BaseEntity`，透過 JPA Auditing 自動填入 `created_at`、`created_by`、`updated_at`、`updated_by`。
4. **資料庫版本控管**
   - 以 Liquibase 管理 Schema，主檔為 `db/master.xml`，每次結構變更新增一份 `db/changelogs/*.xml`。
   - 主要資料表依領域分組如下：

   | 領域 | 資料表 |
   | --- | --- |
   | 身分權限 | `user`、`role`、`permission`、`group`、`user_role_dept`、`role_permission`、`group_permission`、`frontend_route_access_rule` |
   | 組織 | `dept`、`dept_closure` |
   | 主檔 | `student`、`teacher`、`school`、`grade`、`subject`、`teaching_method`、`teacher_level`、`numbers_of_week`、`master_data` |
   | 課程 | `template`、`curriculum`、`curriculum_member`、`tutor_curriculum`、`course`、`course_attend`、`tutor_duty`、`tutor_duty_attend` |
   | 帳務 | `bill`、`bill_item`、`bill_history`、`bill_history_item`、`bill_refund`、`bill_refund_item`、`bill_department_notification`、`tuition_fee_version`、`tuition_fee`、`basic_guidance_fee` |
   | 額度 | `student_course_balance`、`student_class_balance_ledger` |
   | 薪資 | `raise_rule` |
   | 系統 | `semester_transfer_history`、`operation_log`、`permission_seed` |

### （五）通知與背景排程

其範圍是架構圖中的「排程器」，詳細內容如下所示：

1. **角色與定位**
   - 處理週期性背景工作與通知，避免使用者手動逐筆處理。
   - 本系統的繳費通知採**系統內投遞**（寫入資料庫，由收件匣查詢），不依賴 Email、簡訊或推播等外部服務。
2. **背景排程**

   | 排程 | 觸發時間 | 處理內容 |
   | --- | --- | --- |
   | `BillAutoAddScheduler` | 每日 22:00（`app.bill-auto-add.schedule-cron`） | 找出課程餘額低於門檻的學生，自動開立續費繳費單；由主檔參數 `AUTO_ADD_BILL` 控制是否啟用；以系統使用者身分執行，保留稽核欄位。 |
   | `SemesterTransferScheduler` | 每分鐘檢查（`app.semester-transfer.schedule-cron`） | 到達總部設定的月、日、時間且本年度尚未轉換時，自動執行學年轉換。 |

3. **通知管道**

   | 通知 | 管道 | 實作 |
   | --- | --- | --- |
   | 家長繳費通知 | 系統產生通知文字，由行政人員複製後傳送，並標記已通知 | `GET /api/bills/{id}/message/parents`、`POST /api/bills/message/parents` |
   | 分部繳費通知 | 系統內投遞至學生所屬分部收件匣，可查看投遞紀錄與重新投遞 | `BillDepartmentNotificationService`、`bill_department_notification` |

4. **可靠性設計**
   - 學年轉換以 `synchronized` 鎖與 `existsByTransferYear` 檢查，確保每年度只成功執行一次。
   - 自動開單與學年轉換都在交易內執行，失敗時整筆回滾；自動開單會將建立數、略過數寫入日誌。

### （六）安全與橫切機制

其範圍是架構圖中的「安全過濾鏈」與「AOP 切面」，位於 `config/` 與 `common/` 套件，詳細內容如下所示：

1. **帳號管理**
   - 系統不開放自行註冊（登入頁的註冊區塊已移除），所有帳號由總部透過「新增助理」（`POST /api/users`，需 `USER:CREATE` 權限）建立，同時指定角色與所屬分部（寫入 `user_role_dept`）。
   - 忘記密碼由總部在修改助理頁重設密碼（`PUT /api/users/{id}`）；停用帳號則將狀態改為停用。
   - 後端仍保留以 Email 寄送驗證碼的忘記密碼 API（`MailUtils` + SMTP），但登入頁入口已移除，目前不屬於使用流程。
2. **身分驗證**
   - 登入成功後發給 Access Token（預設 15 分鐘）與 Refresh Token（預設 7 天），Refresh Token 存於 Redis（`auth:refresh:` 前綴），登出時刪除。
   - `JwtAuthenticationFilter` 於每個請求驗證 Access Token；`SecurityConfig` 停用 CSRF，僅開放 `/api/auth/**` 與 Swagger 文件路徑，其餘一律需登入。
   - 密碼以 `BCryptPasswordEncoder` 雜湊儲存；登入驗證碼（Hutool Captcha）已實作但預設關閉（`captcha-enabled: false`）。
3. **授權**
   - 頁面權限：「系統管理員」角色開放全部頁面；其他角色依 `frontend_route_access_rule`（以分部與角色比對 JSON 設定）開放，未設定者只能看到首頁。
   - `PermissionAspect`：攔截 `@RequirePermission`，比對目前使用者角色的權限代碼，不符則拋出 `SecurityException`。
   - `DeptScopeAspect`：攔截 `@DeptRequire`，建立 `DeptScopeContext`；若目前角色沒有任何可管理分部則直接拒絕（fail closed）。
   - 前端另以 `GET /api/frontend-route-access` 取得可用選單，並以 `authGuard`、`headquartersGuard` 保護頁面，但真正的權限判斷仍以後端為準。
4. **稽核**
   - `OperationLogFilter`：將每次 API 操作依 HTTP 方法記錄為 READ／CREATE／UPDATE／DELETE（登入、登出另記為 LOGIN／LOGOUT），寫入 `operation_log`。
   - `AuthLoginAuditService`：記錄登入失敗。
   - `BaseEntity` 的 JPA Auditing 欄位記錄每筆資料的建立者與修改者。

### （七）前端應用層（Angular）

其範圍是架構圖中的「前端層」，位於 `src/app/` 與 `src/shared/`，詳細內容如下所示：

1. **角色與定位**
   - 負責畫面呈現與使用者互動，頁面元件只做流程協調（讀取路由參數、呼叫 API、管理狀態、導頁），可重用的畫面元素放在共用元件。
2. **目錄結構**

   | 位置 | 內容 |
   | --- | --- |
   | `src/app/app.routes.ts` | 路由設定；業務頁面放在 `LayoutComponent` 之下並以 `loadComponent()` 延遲載入 |
   | `src/app/pages/<領域>/` | 各領域頁面，例如 `student/student-query`、`student/student-form`、`course-template/`、`dashboard/` |
   | `src/app/apis/` | 各領域 API 服務，例如 `bills-api.service.ts`、`courses-api.service.ts` |
   | `src/shared/ui/` | 共用元件：`PageTitle`、`QueryFilter`、`DataList`、`FormPageShell`、學生與老師頁籤 |
   | `src/shared/security/` | `AuthSessionService`、`FrontendAccessService`、`authGuard`、`headquartersGuard`、攔截器 |
   | `src/shared/config/` | `api.config.ts`（API 路徑集中定義）、`runtime-config.ts`、品牌與 PrimeNG 中文語系設定 |

3. **頁面設計模式**
   - 每個領域分為 `*-query-page`（查詢、篩選、分頁、操作）與 `*-form-page`（新增、檢視、修改）。
   - 同一個表單頁依路由 `data.mode`（`create`／`view`／`edit`）切換行為，例如 `/students/new`、`/students/:id`、`/students/:id/edit`。
   - 表單送出時鎖定 loading 狀態，避免重複送出。
4. **HTTP 攔截器鏈**
   - `loadingInterceptor` → `authInterceptor`：依序處理全域載入狀態，以及附加 JWT；收到 401 時以序列化方式刷新 Token 後重送請求。
   - 註：專案中的 `src/shared/mock-api/` 是開發團隊在後端 API 尚未完成時用來測試前端畫面的工具，不屬於系統功能，因此不列入架構。

## 二、軟體設計架構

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

本系統採用 **Java 17 的 Spring Boot 4 作為核心應用框架，並依循分層式架構理念**建構完整的後端服務。整體架構分為 Controller 層、Service 層與 Repository 層，以 Nginx 為統一入口，並以 Spring Security 過濾鏈、AOP 權限與分部範圍切面、操作紀錄過濾器及背景排程器補足安全、稽核與自動化需求，以確保系統具備可靠性、可維護性與資料一致性。前端則以 Angular 21 standalone 元件與延遲載入路由建構，並以共用 UI 元件與一致的查詢頁／表單頁模式降低開發與維護成本。

選擇此分層架構的原因在於其**明確的模組邏輯劃分**。分層能有效降低各模組間的耦合度，使程式更具可讀性與可維護性；權限與分部範圍以註記搭配切面集中處理，避免散落在每支 API 中。此外，業務邏輯與資料存取的明確分離，也使單元測試與整合測試得以更加精準：Service 可在模擬 Repository 的情況下以 JUnit 與 Mockito 驗證商業規則（例如排課額度不足時拒絕建立課程），前端則以 Vitest 驗證攔截器、Token 刷新與權限載入等邏輯，讓開發團隊能夠獨立驗證每個層級的功能行為，提高開發效率與系統品質。

### 技術選型總表

| 層級 | 技術 | 用途 |
| --- | --- | --- |
| 前端 | Angular 21、TypeScript 5.9、PrimeNG 21、PrimeFlex、RxJS 7.8 | 單頁應用程式與 UI 元件 |
| 前端測試 | Vitest | 單元測試 |
| 入口 | Nginx（alpine） | 靜態檔案與 `/api` 反向代理 |
| 後端 | Java 17、Spring Boot 4.0.7（Web MVC、Security、Data JPA、Validation、Actuator） | REST API 與業務邏輯 |
| 驗證 | jjwt、BCrypt、Hutool Captcha | JWT 簽發、密碼雜湊、驗證碼 |
| 資料轉換 | MapStruct、Lombok | 實體與 DTO 轉換 |
| 文件匯出 | Apache POI（poi-ooxml） | 繳費單與收據 Excel |
| API 文件 | springdoc-openapi | Swagger UI |
| 資料庫 | PostgreSQL 16、Liquibase | 主資料庫與 Schema 版本控管 |
| 快取 | Redis 7 | 主檔快取、Refresh Token、登入失敗次數 |
| 部署 | Docker（多階段建置）、Docker Compose（PostgreSQL、Redis） | 容器化部署 |
