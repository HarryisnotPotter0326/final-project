# API 權限與部門範圍矩陣

## 基準（2026-09-23）

- 清冊命令：`bash scripts/audit-controller-access.sh`
- 清冊結果：31 個 Controller、389 筆 mapping／permission／dept annotation 記錄。
- 前端測試：失敗（3 個 spec、6 個測試）；共同原因為 Vitest 未呼叫 Angular `TestBed.initTestEnvironment()`，屬既有測試環境問題。
- 前端 production build：成功；既有 3 筆 SCSS budget warning。
- 後端測試：失敗（19 errors）；18 筆因目前 JDK 無法讓 Mockito inline Byte Buddy self-attach，1 筆 `TemplateBackendApplicationTests` 因 PostgreSQL 連線被環境阻擋。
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
| BillController | 17 | 17 | class | BillService 由學生／課程關聯解析 scope；不檢查金額公式 | REVIEW |
| CourseController | 8 | 8 | class | CourseService 使用 `DeptScopeContext` 與 `course.dept_id` | REVIEW |
| CurriculumAlertController | 1 | 1 | class | 由 Template/Curriculum 部門範圍產生提醒 | REVIEW |
| CurriculumController | 5 | 5 | class | CurriculumService 由 Template 部門範圍限制 | REVIEW |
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
| SemesterTransferController | 3 | 3 | class | SemesterTransferService 讀取 scope 並要求總部 | REVIEW |
| StatisticController | 1 | 1 | class | StatisticService 依可管理部門彙總 | REVIEW |
| StudentController | 7 | 7 | 每 method | StudentService 以 `findByIdAndDeptIdIn`／scoped specification 限制 | REVIEW |
| SubjectController | 6 | 6 | 0 | 全域主檔 | OK |
| TeacherController | 7 | 7 | 0 | Teacher entity 不含 `dept_id` | OK |
| TeacherLevelController | 7 | 7 | 0 | 全域主檔 | OK |
| TeachingMethodController | 6 | 6 | 0 | 全域主檔 | OK |
| TemplateController | 11 | 11 | class | TemplateService 使用 `template.dept_id` 與 scope | REVIEW |
| TuitionFeeController | 6 | 6 | 0 | 全域版本內容；不修改費用公式 | OK |
| TuitionFeeVersionController | 5 | 5 | 0 | 全域版本主檔；不修改費用公式 | OK |
| TutorCurriculumController | 5 | 5 | class | TutorCurriculumService 透過 Template scope 限制 | REVIEW |
| TutorDutyController | 6 | 6 | 0 | 全域輔導職務主檔 | OK |
| UserController | 17 | 17 | 0 | 帳號／角色／部門關聯由 `USER:*` 管理權限限制 | REVIEW |

## 高風險 endpoint 群組逐項覆蓋

原始 mapping 的完整逐行清冊由 `scripts/audit-controller-access.sh` 產生；下列群組對應所有具部門範圍的 mapping，後續測試逐群驗證。

| Controller | Endpoint 群組 | Permission | Scope 入口 | Service 最終限制 | 結果 |
|---|---|---|---|---|---|
| Student | create/get/list/selections/course-selection/update/delete | `STUDENT:CREATE/READ/UPDATE/DELETE` | 每 method `@DeptRequire` | `StudentService` scoped CRUD/list | REVIEW |
| Course | schedule CRUD、calendar/query | `COURSE:*` | class `@DeptRequire` | `CourseService` scope + deptId | REVIEW |
| Template | CRUD、duplicate、generate、preview、schedule、selection、alert | `TEMPLATE:*` | class `@DeptRequire` | `TemplateService` scope + deptId | REVIEW |
| Curriculum | CRUD／list | `CURRICULUM:*` | class `@DeptRequire` | `CurriculumService` template scope | REVIEW |
| CurriculumAlert | alert query | `CURRICULUM:READ` | class `@DeptRequire` | `CurriculumService` template scope | REVIEW |
| TutorCurriculum | CRUD／list | `TUTOR_CURRICULUM:*` | class `@DeptRequire` | `TutorCurriculumService` template scope | REVIEW |
| Bill | CRUD、history、preview、trigger、export | `BILL:*` | class `@DeptRequire` | `BillService` student/course scope | REVIEW |
| Statistic | dashboard query | `STATISTIC:READ` | class `@DeptRequire` | `StatisticService` scoped aggregation | REVIEW |
| SemesterTransfer | dashboard/settings/trigger | `SEMESTER_TRANSFER:TRIGGER` | class `@DeptRequire` | headquarters-only validation | REVIEW |
| FrontendRouteAccess | resolve current context | authenticated only | class `@DeptRequire` | current user/role/dept only | EXEMPT |

## 已確認的缺陷與後續證據

| 編號 | 嚴重度 | 證據 | 修復／驗證 |
|---|---|---|---|
| AUTH-01 | 高 | 多個 401 會各自呼叫 `refreshAccessToken()` | Task 2 並行 refresh 測試 |
| AUTH-02 | 中 | `clearTokens()` 不通知 `FrontendAccessService` 清除狀態 | Task 3 session-change 測試 |
| AUTH-03 | 中 | `PermissionAspect` 未先拒絕 null role，且把完整 permission set 寫到 stdout | Task 4 fail-closed／無輸出測試 |

## Runtime 驗證

尚未執行。最終任務會記錄啟動結果，以及無 token、缺 permission、合法 scope、跨部門 ID 四種請求證據；若外部 PostgreSQL／Redis／帳號不可用，保留具體阻擋訊息。
