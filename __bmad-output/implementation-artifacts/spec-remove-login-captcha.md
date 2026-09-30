---
title: '移除登入圖形驗證碼'
type: 'bugfix'
created: '2026-09-30'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context:
  - 'AGENTS.md'
  - 'FinalProject_backend/AGENTS.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 登入畫面出現使用者原本不需要的圖形驗證碼；若只隱藏前端欄位，正式環境仍要求驗證碼而使登入失敗。

**Approach:** 移除登入流程的圖形驗證碼欄位、取得與驗證邏輯，登入只提交帳號密碼，並停用正式環境的圖形驗證碼要求。忘記密碼使用的 Email 驗證碼保持不變。

</frozen-after-approval>

## Implementation Notes

- 登入頁移除圖形驗證碼輸入、圖片、刷新與檢查；登入失敗訊息只提帳號密碼。忘記密碼 Email 驗證流程未動。
- 登入 API 改只傳 `account`、`password`，並移除前端已無用途的驗證碼端點與攔截器例外。
- `application-prod.yaml` 的圖形驗證碼開關改為 `false`；開發環境原已關閉。新增 HTTP 請求內容回歸測試，已觀察修正前失敗、修正後通過。

## Review Triage Log

- `maybe-false`：後端仍有可由外部設定重新啟用的驗證碼檢查；目前兩份專案環境設定均為停用，需查實際部署是否覆寫 `app.auth.captcha-enabled` 才能確認是否會拒絕登入。
- `low`：後端登入 DTO 仍列出可選的舊驗證碼欄位，但不影響目前只傳帳密的請求；完整清除後端驗證碼屬另一項 API 清理。
- `low`：後端保留未使用的驗證碼端點；本次停用設定後會回應未啟用，不影響登入，完整刪除需同步 API 清理。
- `medium`：前端測試驗證登入 payload，尚未有真實後端登入整合測試；目前測試環境缺資料庫服務，需部署環境驗證。
- `false`：忘記密碼 Email 驗證碼程式未在此變更修改，缺測試是既有覆蓋缺口，不是本次移除登入圖形驗證碼造成的功能錯誤。
