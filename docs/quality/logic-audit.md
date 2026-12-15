# 應用程式邏輯稽核

## 驗證基準（2026-09-24）

- 前端：`npm run test:once` 7 個 test files／17 項測試通過；`npm run build` 成功，僅 3 筆 SCSS budget warning。
- 後端：Mockito Java agent 已修復；31 項測試中 30 項通過，僅 `TemplateBackendApplicationTests` 因環境禁止 PostgreSQL socket 而無法啟動 context。
- 靜態盤點：檢查 374 筆 broad catch、subscription、cache annotation、`findAll` 與 `findById` 高風險用法。

## 確認缺陷

| 編號 | 嚴重度 | 觀察與重現 | 預期 | 修復範圍 | 狀態 |
|---|---|---|---|---|---|
| ERR-01 | 中 | 多個 Service 的 update 在 broad `catch (Exception)` 內呼叫 `findOrThrow`，不存在 ID 的 `EntityNotFoundException` 被轉成 500；同樣會破壞 `SecurityException`／`IllegalArgumentException` 的 403／400 契約 | 已知 domain／security／validation 例外維持原型別 | Service exception orchestration；不改公式 | 已修，`GradeServiceTest` 驗證通過 |
| UI-01 | 中 | 多個表單在送出後才設定 loading，但 submit 開頭不檢查 loading；慢回應期間再次觸發 submit 會送出第二次 create/update | 每個表單同時最多一個寫入請求 | Angular form page submit guard | 已修，前端測試通過 |
| AUTH-04 | 中 | refresh API 回 HTTP 200 但 `status:false` 時，已移除 caller redirect 的流程只回 null 且保留憑證 | 所有 refresh 失敗都清除憑證並只導頁一次 | `AuthSessionService` | 已修，測試通過 |
| AUTH-05 | 中 | token 切換期間舊 FrontendAccess request 可延遲回寫上一角色 | stale request 不可改寫新 session | `FrontendAccessService` | 已修，測試通過 |
| SCOPE-02 | 高 | TutorDuty attendance 原先可加入其他部門 Student ID | Student attendance 必須在可管理部門 | `TutorDutyService` | 已修，測試通過 |

## 已排除候選

- Cache：Grade、Subject、TeachingMethod、TeacherLevel、NumbersOfWeek 的 by-id 與 selection/list mutation annotation 已涵蓋 create/update/delete；既有 `GradeCacheTest` 通過，未確認缺失，不製造變更。
- Query page subscription：大量頁面採直接 subscribe，但目前沒有足夠重現證據證明使用者可讓舊請求覆蓋新條件；保留觀察，不列為缺陷。
- JWT/filter/report 的 broad catch 位於解析或 I/O 邊界，會轉成明確的 authentication／report failure，非本次 domain exception 語意缺陷。

## 保護區域

- `BillService` 與帳單項目計算：**NO FORMULA CHANGE**。
- `TuitionFeeService`、`BasicGuidanceFeeService` 與版本內容：**NO FORMULA CHANGE**。
- `RaiseRuleService` 與薪資調整規則：**NO FORMULA CHANGE**。
- Course／Template 排課生成與衝突選擇：**NO FORMULA CHANGE**。
- 以上模組僅允許例外傳遞、權限、輸入驗證與快取生命週期修正；不得改數值公式或排課決策。

## Runtime 限制

PostgreSQL socket 在目前沙箱回傳 `java.net.SocketException: Operation not permitted`，因此需資料庫的 context test 與真實 HTTP 驗證未執行；不得將單元測試結果描述為 runtime E2E。

## 最終驗證

- 前端品牌字串掃描：`src/`、`public/`、`angular.json`、`package.json` 均無「向品」或 `xiangpin` 殘留。
- 登入頁已在 Chrome 實際確認：分頁標題、頁面名稱與 Logo 均為中央補習班，版面正常。
- `git diff --check` 通過。
- 後端 production diff 未包含 `BillService`、`TuitionFeeService`、`BasicGuidanceFeeService`、`RaiseRuleService` 或 Course／Template 排課 Service；保護區域底層公式未變更。
