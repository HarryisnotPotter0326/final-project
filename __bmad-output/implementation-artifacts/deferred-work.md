- source_spec: `__bmad-output/implementation-artifacts/spec-course-billing-notification-wage-dashboard.md`
  summary: 退款或帳單調整後，既有未來排課若超過剩餘額度，需要決定拒絕退款、人工改課或自動取消的產品規則。
  evidence: 排課新增入口會拒絕超額，但退款流程不會改動既有預約；自動處置會影響已安排的師生課程。
- source_spec: `__bmad-output/implementation-artifacts/spec-course-billing-notification-wage-dashboard.md`
  summary: 用真實 PostgreSQL 驗證併發排課、通知失敗紀錄持久化與 HTTP 回應。
  evidence: 本機 PostgreSQL 連線被拒絕且 Docker daemon 未啟動；目前只有單元測試與建置驗證。
- source_spec: `__bmad-output/implementation-artifacts/spec-course-billing-notification-wage-dashboard.md`
  summary: 改善選生 API，依欲排時長篩選並為通知收件匣加入分頁。
  evidence: 目前選生 API 僅篩選可用額度大於零，儲存時仍由後端阻擋不足；收件匣一次載入全部紀錄。
