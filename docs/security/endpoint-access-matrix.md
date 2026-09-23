# API 權限與部門範圍矩陣

## 基準（2026-09-23）

- 清冊命令：`bash scripts/audit-controller-access.sh`
- 清冊結果：31 個 Controller、389 筆 mapping／permission／dept annotation 記錄。
- 前端測試基準：失敗（3 個 spec、6 個測試）；共同原因為 `test:once` 繞過 Angular 測試建置器，未初始化 TestBed。Task 6 已修復，最終 6 個 spec／13 項測試全數通過。
- 前端 production build：成功；既有 3 筆 SCSS budget warning。
- 後端測試基準：失敗（19 errors）；18 筆 Mockito inline Byte Buddy self-attach 問題已於 Task 6 以測試 Java agent 修復。最終 27 項單元測試通過，僅 `TemplateBackendApplicationTests` 因 PostgreSQL 連線被沙箱阻擋。
- 此基準不代表產品行為失敗；後續新增測試必須使用可在目前環境獨立執行的設定，完整套件結果仍會如實回報。

## 判定原則

- `@RequirePermission` 是功能權限入口；除了公開 Auth API 與只解析目前使用者內容的 FrontendRouteAccess，所有業務 mapping 都應覆蓋。
- 持有 `dept_id` 的業務資料，Controller 必須建立 `DeptScopeContext`，Service 必須再次以 scope 限制 ID／列表查詢。
- `@DeptRequire` 可以放在 class 或 method；表格的數字是原始碼出現次數，不是未覆蓋 endpoint 數。
- `OK` 表示靜態覆蓋完整；`REVIEW` 表示需在後續任務確認 Service 查詢；`EXEMPT` 表示設計上不需要一般 permission。

## Controller 清冊

| Controller | Mapping | Permission | DeptRequire | 資料歸屬／Service enforcement | 狀態 |
|---|---:|---:|---:|---|---|
| AuthController | 6 | 0 | 0 | login/captcha/password/refresh/logout 公開流程 | EXEMPT |
| BasicGuidanceFeeController | 6 | 6 | 0 | 全域費用主檔；不含 `dept_id` | OK |
| BillController | 17 | 17 | class | BillService 以學生部門 scoped lookup/specification 限制所有 endpoint；歷史明細先驗證 bill scope | OK |
| CourseController | 8 | 8 | class | CourseService 先要求非空 scope，再以 `findByIdAndDeptIdIn`／dept specification 限制 | OK |
| CurriculumAlertController | 1 | 1 | class | alert candidate 接收 manageable dept IDs | OK |
| CurriculumController | 5 | 5 | class | CRUD/list 先解析 scope 內 Template IDs；generation helper 僅在已 scoped Template 後呼叫 | OK |
| DeptController | 6 | 6 | 0 | 組織主檔；自身不是單一部門擁有資料 | OK |
| FrontendRouteAccessController | 1 | 0 | class | 解析目前 user/role/dept 的前端設定，不提供他人資料 | EXEMPT |
| GradeController | 6 | 6 | 0 | 全域主檔 | OK |
| GroupController | 6 | 6 | 0 | 全域權限主檔 | OK |
| HourlyWageController | 1 | 1 | 0 | 全域查詢；不修改薪資公式 | OK |
| MasterDataController | 6 | 6 | 0 | 全域選項主檔 | OK |
| NumbersOfWeekController | 7 | 7 | 0 | 全域主檔 | OK |
| OperationLogController | 1 | 1 | 0 | 系統操作紀錄，以 permission 限制 | OK |
| PermissionController | 5 | 5 | 0 | 全域權限主檔 | OK |
| RaiseRuleController | 5 | 5 | 0 | 全域規則主檔；不修改調薪公式 | OK |
| RoleController | 10 | 10 | 0 | 全域角色／permission 管理 | OK |
| SchoolController | 6 | 6 | 0 | 全域學校主檔 | OK |
| SemesterTransferController | 3 | 3 | class | 每個人工入口先執行 headquarters scope 驗證 | OK |
| StatisticController | 1 | 1 | class | 所有 student/bill count 與 revenue specification 皆含 manageable dept IDs | OK |
| StudentController | 7 | 7 | 每 method | 所有 CRUD/list/selection 使用 `findByIdAndDeptIdIn`／scoped specification | OK |
| SubjectController | 6 | 6 | 0 | 全域主檔 | OK |
| TeacherController | 7 | 7 | 0 | Teacher entity 不含 `dept_id` | OK |
| TeacherLevelController | 7 | 7 | 0 | 全域主檔 | OK |
| TeachingMethodController | 6 | 6 | 0 | 全域主檔 | OK |
| TemplateController | 11 | 11 | class | 所有 Controller 入口要求 scope；CRUD/generate/preview/schedule 先 scoped Template lookup | OK |
| TuitionFeeController | 6 | 6 | 0 | 全域版本內容；不修改費用公式 | OK |
| TuitionFeeVersionController | 5 | 5 | 0 | 全域版本主檔；不修改費用公式 | OK |
| TutorCurriculumController | 5 | 5 | class | CRUD/list 以 scope 內 Template IDs 限制；generation helper 僅在已 scoped Template 後呼叫 | OK |
| TutorDutyController | 6 | 6 | class | 值班透過 Template 歸屬部門；所有 CRUD/list/attendance 皆驗證 Template scope | OK |
| UserController | 17 | 17 | 0 | 系統管理資料，不是部門擁有的業務列；所有 mapping 由 `USER:*` 限制 | OK |

## 高風險 endpoint 群組逐項覆蓋

原始 mapping 的完整逐行清冊由 `scripts/audit-controller-access.sh` 產生；下列群組對應所有具部門範圍的 mapping，後續測試逐群驗證。

| Controller | Endpoint 群組 | Permission | Scope 入口 | Service 最終限制 | 結果 |
|---|---|---|---|---|---|
| Student | create/get/list/selections/course-selection/update/delete | `STUDENT:CREATE/READ/UPDATE/DELETE` | 每 method `@DeptRequire` | `StudentService` scoped CRUD/list | OK |
| Course | schedule CRUD、calendar/query | `COURSE:*` | class `@DeptRequire` | `CourseService` scope + deptId | OK |
| Template | CRUD、duplicate、generate、preview、schedule、selection、alert | `TEMPLATE:*` | class `@DeptRequire` | `TemplateService` scope + deptId | OK |
| Curriculum | CRUD／list | `CURRICULUM:*` | class `@DeptRequire` | `CurriculumService` template scope | OK |
| CurriculumAlert | alert query | `CURRICULUM:READ` | class `@DeptRequire` | `CurriculumService` template scope | OK |
| TutorCurriculum | CRUD／list | `TUTOR_CURRICULUM:*` | class `@DeptRequire` | `TutorCurriculumService` template scope | OK |
| TutorDuty | CRUD、list、attendance | `TUTOR_DUTY:*` | class `@DeptRequire` | `TutorDutyService` template scope | OK |
| Bill | CRUD、history、preview、trigger、export | `BILL:*` | class `@DeptRequire` | `BillService` student/course scope | OK |
| Statistic | dashboard query | `STATISTIC:READ` | class `@DeptRequire` | `StatisticService` scoped aggregation | OK |
| SemesterTransfer | dashboard/settings/trigger | `SEMESTER_TRANSFER:TRIGGER` | class `@DeptRequire` | headquarters-only validation | OK |
| FrontendRouteAccess | resolve current context | authenticated only | class `@DeptRequire` | current user/role/dept only | EXEMPT |

## 已確認的缺陷與後續證據

| 編號 | 嚴重度 | 證據 | 修復／驗證 |
|---|---|---|---|
| AUTH-01 | 高 | 多個 401 會各自呼叫 `refreshAccessToken()` | Task 2 並行 refresh 測試 |
| AUTH-02 | 中 | `clearTokens()` 不通知 `FrontendAccessService` 清除狀態 | Task 3 session-change 測試 |
| AUTH-03 | 中 | `PermissionAspect` 未先拒絕 null role，且把完整 permission set 寫到 stdout | Task 4 fail-closed／無輸出測試 |
| SCOPE-01 | 高 | `TutorDuty` 透過 `templateId` 間接屬於部門，但 Controller 與 Service 原先皆未限制部門 | Task 5 空 scope／跨部門拒絕、同部門成功測試 |

部門範圍稽核發現 `TutorDuty` 的間接歸屬缺口：資料列本身沒有 `dept_id`，但 `templateId` 指向具部門歸屬的 Template。修復後 Controller 會建立 `DeptScopeContext`，Service 的新增、單筆、列表、修改、出席更新、刪除與日期查詢都會以 Template 部門再次限制；當請求只提供 `tutorCurriculumId` 時，也會解析其 Template 並驗證兩者一致。`CurriculumService.findByTemplateId`、`findMembersByCurriculumId` 與 `TutorCurriculumService.findByTemplateId` 則是 course generation 的內部 helper；呼叫前已由 `TemplateService.findForGeneration` 驗證 Template scope，未直接暴露為 Controller endpoint。

## Runtime 驗證

- `npm run test:once`：成功，6 個 test files、15 項測試全數通過；涵蓋並行 401 refresh、HTTP error／邏輯失敗 refresh、登入狀態切換後權限快取清除、延遲舊請求隔離，以及 guard fail-closed。
- `npm run build`：成功；保留 3 筆既有 component SCSS budget warning，無 build error。
- `./mvnw -Dtest=PermissionAspectTest,TutorDutyServiceScopeTest test`：成功，11 項測試全數通過；涵蓋無使用者、無角色、缺 permission、合法 permission、空部門 scope、跨部門 ID、跨部門出席學生與合法部門 scope。
- `./mvnw test`：27 項通過、1 項環境錯誤。Mockito 18 項既有阻擋已排除；唯一錯誤為 `TemplateBackendApplicationTests.contextLoads` 的 PostgreSQL socket `Operation not permitted`。
- `./mvnw org.springframework.boot:spring-boot-maven-plugin:4.0.7:run`：應用程式進入 dev profile 並載入 Controller／Repository，但 Liquibase 連 PostgreSQL 時收到 `java.net.SocketException: Operation not permitted`，因此無法在本環境取得可用 HTTP server。
- 因後端未能完成啟動，無 token、缺 permission、合法 scope、跨部門 ID 的真實 HTTP request 未執行；相同行為改由上述 focused unit tests 驗證，未宣稱完成 runtime E2E。
