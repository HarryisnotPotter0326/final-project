---
title: '修正後端安全設定循環依賴'
type: 'bugfix'
created: '2026-11-24'
status: 'done'
route: 'oneshot'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

啟動後端時，安全設定為了建立 JWT 過濾器，間接依賴自身提供的密碼編碼器，造成 Spring Boot 無法啟動。將 BCrypt 編碼器移至獨立設定，讓 Spring 可先建立它，保留既有密碼與 API 權限行為。

</frozen-after-approval>

## Implementation Notes

- 修正前，`TemplateBackendApplicationTests.contextLoads` 重現同一個 JWT 與密碼編碼器循環。
- 將相同的 `passwordEncoder` Bean 移至 `PasswordEncodingConfig`。既有 BCrypt 建構方式與安全過濾器設定維持一致。
- 修正後執行 `mvnw.cmd -o test`，77 項通過。實際啟動成功，空白登入請求回 400，未登入查詢分部回 401。
- 本機健康端點目前也要求身分驗證並回 401，現有的匿名監控會收到異常回報。改善監控授權另案處理。

## Review Triage Log

- 低：建議增加隔離外部服務的依賴注入測試。現有完整啟動測試已重現循環且在修正後通過，已驗證真實啟動，不新增重複測試。
- 已處理：補上完整測試及實際 HTTP 驗證結果。
