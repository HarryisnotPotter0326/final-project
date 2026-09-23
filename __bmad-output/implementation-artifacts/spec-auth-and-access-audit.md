---
title: '認證與權限稽核修復'
type: 'bugfix'
created: '2026-09-23'
status: 'in-review'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: 'a3e95fb5b99d2073fc0aa50c71bcecda81d2bc21'
context:
  - 'AGENTS.md'
  - 'FinalProject_backend/AGENTS.md'
  - 'docs/superpowers/specs/2026-09-23-security-and-logic-audit-design.md'
  - 'docs/superpowers/plans/2026-09-23-auth-and-access-audit.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem：** 專案已有 JWT、角色權限與部門範圍機制，但仍需確認並修正並行 token refresh、角色切換後前端存取快取、後端缺少角色時的 fail-closed 行為，以及各部門資料 API 是否可能繞過範圍限制。

**Approach：** 先建立端點權限矩陣與基準測試，以後端作為最終安全邊界；每個確認缺陷先寫失敗測試，再做最小修復，最後執行前後端完整測試與可行的 runtime API 驗證。

## Boundaries & Constraints

**Always：** 未登入、缺少目前角色、缺少權限、空部門範圍或跨部門識別碼一律拒絕；前端顯示限制不得取代後端授權；保留既有 `ApiResponse` 與正常 API 契約；不得記錄 token、密碼、個資或完整權限內容。

**Never：** 不修改排課、調薪、學費、繳費單或費用底層計算公式；不為測試通過而放寬權限；不做與已證實缺陷無關的重構；本規格不處理一般邏輯稽核與品牌替換。

## I/O & Edge-Case Matrix

| 情境 | 輸入／狀態 | 預期行為 | 錯誤處理 |
|---|---|---|---|
| 並行 401 | 多個受保護請求同時收到 401 | 只送出一次 refresh，全部以同一新 token 重試 | refresh 失敗時清除憑證且只導向登入一次 |
| 角色／token 改變 | 登入、refresh、切換角色或登出 | 清除舊 `FrontendAccess` 並重新解析 | 解析失敗採拒絕預設值 |
| 缺少安全內容 | userId 或 roleId 為空 | 權限檢查直接拒絕 | 回傳既有 401／403 契約，不查詢無限制資料 |
| 部門資料存取 | 有功能權限但目標 ID 不在可管理部門 | Service／Repository 層拒絕 | `SecurityException` 映射為 403 |
| 正常授權 | token、角色、permission 與部門範圍皆有效 | 維持既有成功回應 | 不改變回應資料結構 |

</frozen-after-approval>

## Code Map

- `src/shared/security/auth-session.service.ts` — token 儲存、有效期檢查與 refresh；需共享 in-flight refresh 並發出安全內容變更事件。
- `src/shared/security/auth.interceptor.ts` — 401 refresh 與重試；需避免並行 refresh、重複 redirect 與 refresh loop。
- `src/shared/security/frontend-access.service.ts` — 依 access token 快取前端存取設定；需在角色／token／登出時失效。
- `src/shared/security/auth.guard.ts`、`headquarters.guard.ts` — 路由安全預設值與導向行為。
- `src/shared/security/auth-api.service.ts` — 登入與角色切換後寫入新 token，應觸發快取失效。
- `FinalProject_backend/.../PermissionAspect.java` — 功能權限執行點；目前會輸出完整權限且未明確拒絕 null role。
- `FinalProject_backend/.../DeptScopeAspect.java`、`DeptScopeContext.java` — request 級部門範圍生命週期，保留 `finally` 清理。
- `FinalProject_backend/.../*Controller.java` — 盤點 mapping、`@RequirePermission` 與 `@DeptRequire` 覆蓋。
- `FinalProject_backend/.../*Service.java`、`*Repository.java` — 部門資料依 ID 與列表的最終範圍限制。
- `FinalProject_backend/.../SecurityConfig.java`、`JwtAuthenticationFilter.java` — JWT 入口與匿名／無效 token 行為；只在測試證實缺陷時修改。

## Tasks & Acceptance

**Execution：**
- [x] 建立 `scripts/audit-controller-access.sh` 與 `docs/security/endpoint-access-matrix.md`，記錄所有 endpoint 的 permission、部門屬性與 Service enforcement。
- [x] 為 `AuthSessionService`／interceptor 新增並行 refresh 與失敗測試，實作單一共享 refresh lifecycle。
- [x] 為 `FrontendAccessService` 新增 token／角色變更與登出失效測試，使用無循環依賴的 session-change 介面。
- [x] 為 `PermissionAspect` 新增 null user、null role、空權限、允許與拒絕測試，移除 stdout 權限輸出。
- [x] 依端點矩陣對每個已證實的 scope 缺口補測試與最小 Controller／Service／Repository 修正。
- [x] 執行 Angular 測試與 build、Spring 測試，以及環境允許時的受影響 API runtime 驗證。

**Acceptance Criteria：**
- Given 多個請求同時觸發 token refresh，when refresh 成功或失敗，then 後端 refresh 僅被呼叫一次且所有等待者得到一致結果。
- Given token、角色或登入狀態改變，when 下一次解析前端存取設定，then 不沿用上一個安全內容。
- Given userId／roleId／permission／部門範圍任一缺失，when 呼叫受保護 API，then 系統拒絕且不執行無限制查詢。
- Given 具有模組權限但目標資料屬於不可管理部門，when 依 ID 讀寫或列表篩選，then 後端回應 403。
- Given 合法 token、角色、權限與部門範圍，when 執行既有操作，then 成功回應契約維持不變。

## Implementation Notes

- 前端 refresh 改為共享單一 in-flight Observable；session 變更會同步清除前端權限內容。
- 後端 permission 在缺 user／role 時 fail closed，且不再輸出完整 permission set。
- 修復 TutorDuty 經 Template 間接歸屬部門卻未 scoped 的缺口，涵蓋 CRUD、列表與出席更新。
- 修復 Angular 測試入口與 Mockito Java agent，使 13 項前端測試及 27 項後端單元測試可執行。
- PostgreSQL socket 受執行環境限制，context test 與真實 HTTP runtime 驗證未完成；細節記於權限矩陣。

## Spec Change Log

## Review Triage Log

| Verdict | Route | Finding and evidence |
|---|---|---|
| medium | patch | `AuthSessionService.refreshAccessToken` 對 HTTP 200／`status:false` 或缺 token 僅回傳 null，而 guard/interceptor 已不再導頁；測試證實憑證未清。已在共享 refresh pipeline 統一清除並導頁。 |
| medium | patch | `TutorDutyService.create/update` 的廣泛 catch 會把新增的 `SecurityException` 包成 `RuntimeException`，破壞既有 403 契約；測試證實空 scope 變成錯誤型別。已保留安全例外。 |
| high | patch | `updateAttendance` 雖驗證 duty 的 Template scope，新增／更新 Student attendance 仍可使用任意部門 student ID。已改用 `findByIdAndDeptIdIn` 並以跨部門測試驗證。 |
| medium | patch | token 切換時，舊的 FrontendAccess HTTP 請求仍可延遲完成並覆寫新 session 狀態；測試證實 stale role 被寫入。已用請求所屬 token 比對隔離 stale success/error。 |
| false | reject | 審查懷疑 scoped TutorDuty 列表 JPQL 可能無法解析；focused repository 所在模組已成功編譯，Hibernate 支援 entity join 語法，未發現呼叫契約錯誤。 |
| false | reject | 審查懷疑 `finalize` 會在每個訂閱者結束時提早清掉共享 refresh；`finalize` 位於 `shareReplay` 上游，只隨共享來源結束執行，並行測試證實單一請求。 |
| false | reject | 審查懷疑 session-change Subject 造成循環注入；依賴方向只有 `FrontendAccessService` 注入 `AuthSessionService`，反向僅為 Observable 事件，沒有 DI cycle。 |
| false | reject | 審查懷疑 PermissionAspect 的空 publisher 會放行；實作將空結果轉成空集合，既有缺 permission 測試確認拒絕。 |
| false | reject | 審查懷疑 role/token 改變未涵蓋 storage mode；`setTokens`、`setStorageMode`、`clearTokens` 都發出 session change，15 項完整前端測試通過。 |
| low | reject | Maven Java agent 路徑依賴 local repository layout；這是 Maven 標準 `${settings.localRepository}` 路徑且已在目前 JDK 執行全部 Mockito 單元測試，另加 abstraction 的收益很低。 |

## Design Notes

前端安全內容變更採事件／signal 通知，避免 `AuthSessionService` 反向注入 `FrontendAccessService` 形成循環依賴。後端所有部門資料以 Service scoped lookup 為必要條件，Controller annotation 僅負責建立 scope context，不視為唯一防線。

## Verification

**Commands：**
- `npm run test:once` — 所有 Angular/Vitest 測試通過。
- `npm run build` — production build 成功。
- `cd FinalProject_backend && ./mvnw test` — 27 項通過；唯一 context test 因 PostgreSQL socket 被環境阻擋。
- `bash scripts/audit-controller-access.sh` — 所有 mapping 可在權限矩陣找到且沒有未處理缺口。

**Manual checks：**
- 若資料庫、Redis 與測試帳號可用，驗證無 token、缺權限、合法範圍與跨部門 ID 四種 API 結果；環境阻擋時記錄具體錯誤。
