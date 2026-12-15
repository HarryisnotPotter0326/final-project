- source_spec: `__bmad-output/implementation-artifacts/spec-course-billing-notification-wage-dashboard.md`
  summary: 退款或帳單調整後，既有未來排課若超過剩餘額度，需要決定拒絕退款、人工改課或自動取消的產品規則。
  evidence: 排課新增入口會拒絕超額，但退款流程不會改動既有預約；自動處置會影響已安排的師生課程。
- source_spec: `__bmad-output/implementation-artifacts/spec-course-billing-notification-wage-dashboard.md`
  summary: 用真實 PostgreSQL 驗證併發排課、通知失敗紀錄持久化與 HTTP 回應。
  evidence: 本機 PostgreSQL 連線被拒絕且 Docker daemon 未啟動；目前只有單元測試與建置驗證。
- source_spec: `__bmad-output/implementation-artifacts/spec-course-billing-notification-wage-dashboard.md`
  summary: 改善選生 API，依欲排時長篩選並為通知收件匣加入分頁。
  evidence: 目前選生 API 僅篩選可用額度大於零，儲存時仍由後端阻擋不足；收件匣一次載入全部紀錄。
- source_spec: `__bmad-output/implementation-artifacts/spec-remove-login-captcha.md`
  summary: 若要徹底退役後端圖形驗證碼，需刪除設定覆寫風險、舊登入 DTO 欄位、驗證碼端點與產生器。
  evidence: 本次兩份環境設定已停用，但後端仍保留可由外部設定重新啟用的驗證碼流程。
- source_spec: `__bmad-output/implementation-artifacts/spec-remove-login-captcha.md`
  summary: 以實際後端環境驗證只送帳密的登入，並補忘記密碼 Email 驗證碼測試。
  evidence: 前端 HTTP 請求測試已通過；目前無可用資料庫進行真實登入整合測試，忘記密碼流程未在此變更。
- source_spec: `__bmad-output/implementation-artifacts/spec-payment-title-notification-labels.md`
  summary: 為通知操作者建立投遞當下的姓名快照，避免帳號改名影響歷史紀錄的顯示。
  evidence: 目前通知資料僅有 sentBy UUID，查詢時會讀取使用者現名；需要新增持久化欄位及遷移策略。
