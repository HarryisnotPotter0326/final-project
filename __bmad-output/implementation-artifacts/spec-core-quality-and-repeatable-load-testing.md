---
title: '核心流程品質與可重複壓測'
type: 'bugfix'
created: '2026-10-01'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '19d55ecf5845c51fff93bad9163d876b9512e781'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 排課、點名與繳費需具備可靠的業務規則及回歸測試，目前沒有可重複的壓測。已確認兩個點名缺陷：儲存的 0 小時重新開啟會變成整堂時數；後端接受超過課程長度的時數。

**Approach:** 測試先行修正可重現缺陷，稽核相關核心流程；建立安全、只讀、參數化的壓測腳本，記錄效能基準。只根據實測瓶頸做優化，不把 2,000 筆或 2,000 並行當成無條件保證。

## Boundaries & Constraints

**Always:** 保留繳費、排課額度公式、權限與分部範圍；壓測只打本機或明確授權的測試環境；測試與報告標示資料量、並行數、總請求、成功率及環境限制。

**Never:** 不打正式環境、不存密碼／JWT、不繞過業務驗證、不在缺少量測時加入快取或索引、不捏造壓測結果。

## I/O & Edge-Case Matrix

| 情境 | 輸入／狀態 | 預期行為 | 錯誤處理 |
|---|---|---|---|
| 零時數點名 | 儲存後重新開啟 | 仍是 0 | 不適用 |
| 超長點名 | 一小時課輸入兩小時 | 不寫入簽到或餘額 | 明確 400 |
| 合法點名 | 0 到課程長度 | 可保存及再讀取 | 不適用 |
| 壓測 | 本機 URL、測試 JWT、請求數／並行數 | 成功／失敗數、吞吐量、p50/p95/p99 | 缺參數或非本機 URL 安全退出 |

</frozen-after-approval>

## Code Map

- `src/app/pages/{course,student}/*schedule-course-dialog/*.component.ts`：兩個 `findAttendHours` 都把合法 0 當成缺值；需各加回歸測試。
- `FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/app/Course/CourseService.java`：`updateAttendance` 已載入課程，`validateAttendanceItem` 只驗證非負；後端需驗證上限。
- `FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/app/StudentCourseBalance/StudentCourseBalanceService.java`：排課逐筆讀預約課程，是候選瓶頸，僅量測證實後修改。
- `FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/app/Course/CourseRepository.java`：列表含計數與名稱查詢；壓測候選。
- `FinalProject_backend/docker-compose.yml`、`src/main/resources/application.yaml`：Postgres／Redis 與 Actuator；目前 Docker daemon 不可用，不能稱實測通過。

## Tasks & Acceptance

**Execution:**
- [x] 兩個點名對話框及測試——重現並修正 0 小時覆寫。
- [x] `CourseService` 及測試——重現並拒絕超長點名，驗證合法邊界。
- [x] `scripts/`、`docs/quality/`——新增無秘密、唯讀壓測 CLI 與可比較的測試報告格式。
- [x] 排課／繳費核心路徑——記錄稽核證據；只修本次可重現缺陷，效能調整須有前後數據。

**Acceptance Criteria:**
- Given 已存 0 小時，when 重開任一點名視窗，then 仍是 0。
- Given 一小時課程，when API 收到兩小時點名，then 拒絕且餘額不變。
- Given 本機測試服務，when 執行壓測，then 產生可機讀摘要；服務不可用時明確記錄未驗證。

## Implementation Notes

- 前端兩處零時數回歸測試、後端超長／合法邊界測試與壓測 CLI 測試皆已新增並通過。
- 前端 36/36 測試、建置、後端目標測試通過；後端完整測試僅 `TemplateBackendApplicationTests.contextLoads` 因本機 PostgreSQL socket 不可用而無法完成。
- 本機 Docker daemon 與測試 JWT 不可用，因此未執行真實 HTTP 壓測，報告保留「未驗證」；無量測證據故未改查詢、快取或索引。
- Git 索引位於唯讀 `.git`，無法 stage diff；已逐一讀取追蹤及新檔並檢查 `git diff --check`。

## Spec Change Log

## Review Triage Log

- medium／patch：壓測 `fetch` 預設跟隨轉址，可能離開指定測試主機；設定不跟隨轉址並測試。
- medium／patch：延遲及吞吐量混入失敗請求，會把故障服務誤報為快速；僅以成功請求計算效能指標，保留失敗數。
- medium／patch：後端拒絕測試未覆蓋批次先合法後非法及餘額同步；先整批驗證再寫入，補測試。
- medium／patch：合法邊界只有老師案例，未涵蓋學生登錄與餘額流程；補公開入口測試。
- false：實機效能基準未量測屬已揭露的環境限制，規格明定不可捏造，非本次實作偏差。
- medium／patch：Node 壓測測試未在標準驗證流程內；加入正式 npm 驗證命令。
- low／patch：課程長度截斷秒數可拒絕合法的小數時數；改用秒數精度比較並補測試。
- low／patch：並行數大於請求總數時摘要高估實際並行；顯示有效並行數。
- low／patch：`dataset-rows` 可寫入無效字串，損害報告可比性；驗證正整數或 unknown。

## Design Notes

壓測預設低並行，支援 2,000 筆與逐級提高並行數；只讀情境避免污染資料。沒有本機 Docker／測試 JWT 時交付可執行腳本，不宣稱通過壓測。

## Verification

**Commands:** `npm run test:once`、`npm run build`、`cd FinalProject_backend && ./mvnw test`；本機測試 API 可用時執行壓測 CLI。
