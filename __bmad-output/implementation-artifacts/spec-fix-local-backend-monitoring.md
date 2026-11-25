---
title: '修正本機後端健康監控'
type: 'bugfix'
created: '2026-11-25'
status: 'done'
route: 'oneshot'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

Windows 排程的匿名健康檢查收到 401，因而將可正常提供業務服務的後端回報為失敗。提供僅允許本機 IPv4 loopback 讀取的監控健康群組，檢查 Spring 就緒狀態、PostgreSQL 與 Redis，並讓現有排程讀取該群組。未登入的業務請求及其他管理端點仍須經過原有驗證。

</frozen-after-approval>

## Implementation Notes

- 本機實測現有匿名健康請求回 401，新增的安全回歸測試在修正前同樣得到 401。
- 監控只讀取獨立群組。一般 Actuator 診斷可繼續包含郵件等其他指標，且仍要求驗證。
- Maven 後端測試 81 項通過。獨立埠實測新端點回 200／UP，Redis 無法連線時回 503／DOWN，回應只含總狀態。原健康端點、metrics 與業務 API 均維持 401。
- 已更新 Lab 本機已安裝的排程程式，保留原先的排程與回報網址。原本執行中的後端需重新載入新版設定。

## Review Triage Log

- 已處理：檢查排程實際執行的安裝檔案，並直接更新該檔案。
- 已處理：實測真正的管理埠與 Actuator 成功及 Redis 失敗兩種回應。
- 已處理：分別驗證連線來源和目的位址各自必須是 loopback。
- 已處理：用模擬 HTTP 驗證排程在 UP、DOWN、503 與連線失敗時送到正確的回報路徑。
