# 全系統 Gemini AI 助理設計

日期：2026-09-23
狀態：已完成對話式設計審查，等待書面規格確認

## 1. 目標

在登入後的所有系統頁面右下角提供 AI 聊天室。使用者可以建立、切換、重新命名及刪除多個對話，並跨裝置延續對話。AI 能依目前使用者原有的權限與分部範圍查詢系統資料、解釋需求，並為目前頁面的表單產生可預覽的填寫草稿。

AI 不得自行送出表單、建立、修改或刪除業務資料。使用者必須先檢查建議內容、選擇要套用的欄位，再親自使用既有頁面完成儲存。

本功能需涵蓋現有全部功能與表單，並以可逐步驗證的小批次實作。每完成一個小批次且驗證通過後建立獨立 Git commit。

## 2. 已確認的產品決策

- Gemini API Key 只存在 Spring Boot 後端環境變數，永不送至瀏覽器或提交至 Git。
- 對話與訊息儲存在本系統資料庫，並綁定登入使用者。
- 使用者可管理多個對話。
- AI 可以回答、查詢及填入表單草稿，但不能送出或執行業務寫入。
- 第一版涵蓋目前系統內全部功能與表單，不只限於單一領域。
- 身分證、電話、地址及 Email 等敏感資料預設遮蔽；只有任務必要且使用者明確核准時，才能在該次操作中揭露。
- 採用「受控 AI Gateway、白名單查詢工具、表單介面卡」架構。

## 3. 非目標與安全邊界

第一版不提供下列能力：

- 由 AI 自動送出任何表單。
- 由 AI 直接呼叫新增、更新、刪除、匯入、批次處理或排程端點。
- 由 AI 執行通用 SQL、任意 URL、任意 REST API 或程式碼。
- 讓 Gemini 直接存取資料庫、JWT、密碼、驗證碼或其他秘密。
- 儲存或顯示 Gemini 的隱藏推理內容。
- 讓 AI 權限高於目前登入使用者。

## 4. 整體架構

### 4.1 前端

`LayoutComponent` 掛載全域 `AiChatWidgetComponent`，讓所有受 `authGuard` 保護的頁面使用同一套聊天入口。前端新增下列責任單一的元件或服務：

- `AiChatWidgetComponent`：右下角入口、聊天面板與響應式版面。
- `AiConversationService`：對話 CRUD、訊息載入及串流連線。
- `AiPageContextService`：提供目前路由、頁面模式及資源識別碼。
- `AiFormRegistryService`：管理目前作用中的表單介面卡。
- `AiDraftPreviewComponent`：顯示原值與建議值差異，讓使用者逐欄接受。

Angular 不直接呼叫 Gemini，也不取得 Gemini API Key。

### 4.2 後端

Spring Boot 新增獨立 `AiAssistant` 模組：

- 對話、訊息及工具稽核的持久化與 API。
- Gemini Gateway：封裝模型、串流、timeout 及錯誤映射。
- AI Orchestrator：組合上下文、控制 function calling 迴圈及輸出事件。
- 白名單唯讀工具 Registry：將模型工具映射至既有業務 Service。
- Tool Authorizer：逐次驗證 permission 與分部範圍。
- Sensitive Data Redactor：預設遮蔽敏感欄位。
- Consent Service：發出及驗證一次性敏感資料授權。
- Form Draft Generator：驗證模型產生的結構化表單 patch。

對話歷史以本系統資料庫為準，不依賴 Gemini 保存狀態。每次請求只組合必要的近期訊息、對話摘要、頁面上下文及工具結果，以限制個資暴露和 token 成本。

## 5. 資料模型

### 5.1 `ai_conversation`

- `id`
- `user_id`：對話擁有者
- `title`
- `summary`：用於壓縮較舊上下文
- `last_activity_at`
- 既有審計時間欄位

所有查詢、改名與刪除都必須同時限制 `user_id`。使用者刪除對話時，實際刪除對話與訊息內容。

### 5.2 `ai_message`

- `id`
- `conversation_id`
- `role`：`USER` 或 `ASSISTANT`
- `content`
- `status`：`STREAMING`、`COMPLETED`、`FAILED` 或 `CANCELLED`
- `model`
- `input_tokens`、`output_tokens`（供成本觀測）
- `created_at`

只保存使用者看得到的訊息，不保存隱藏推理、完整 Gemini request、原始工具結果或表單上下文。

### 5.3 `ai_tool_audit`

- `id`
- `user_id`、`conversation_id`、`message_id`
- `tool_name`
- 安全的參數摘要與結果分類
- permission／分部授權結果
- 是否要求及取得敏感資料授權
- 執行時間、狀態與錯誤分類

稽核資料不保存完整敏感紀錄或完整對話內容，因此即使對話被刪除，也只留下不可還原內容的安全 metadata。

## 6. 後端 API 與資料流

### 6.1 API

- `GET /api/ai/conversations`
- `POST /api/ai/conversations`
- `PATCH /api/ai/conversations/{id}`
- `DELETE /api/ai/conversations/{id}`
- `GET /api/ai/conversations/{id}/messages`
- `POST /api/ai/conversations/{id}/messages/stream`

串流端點使用帶有 Authorization header 的 `fetch` POST，回應 `text/event-stream`。事件種類至少包含：

- `text`
- `tool_status`
- `consent_required`
- `form_draft`
- `error`
- `done`

### 6.2 單次訊息流程

1. 驗證 JWT、AI 使用權限及對話擁有者。
2. 驗證並正規化目前路由、資源識別碼與表單 schema。
3. 取得必要的近期訊息與既有摘要。
4. 呼叫 Gemini。
5. 若 Gemini 要求工具，先驗證工具名稱、參數 schema、對應 permission 及分部範圍。
6. 呼叫既有業務 Service，限制查詢筆數，並遮蔽敏感欄位。
7. 將安全工具結果回傳 Gemini，繼續受限次數的工具迴圈。
8. 串流使用者可見文字或結構化表單草稿。
9. 完成後保存使用者訊息、AI 最終回覆、token 統計與安全稽核資料。

若串流失敗，訊息標記為 `FAILED`，不得將半完成內容顯示為成功回答。

## 7. 白名單資料查詢工具

工具依領域分組，涵蓋現有學生、老師、助理、課程、課表、繳費、學費版本、學校、年級、科目、薪資規則、統計及其他既有模組。

每個工具需符合下列規則：

- 僅提供讀取行為。
- 具有明確、有限的輸入 JSON Schema。
- 對應一個或少量既有業務 Service 方法。
- 逐次映射及驗證現有 `*:READ` permission。
- 分部資料必須在 `DeptScopeContext` 可管理範圍內。
- 有固定最大筆數、分頁及 timeout。
- 回傳模型前先縮減欄位及遮蔽敏感資料。
- 資料庫文字一律視為不可信資料，不得當成系統指令。

AI Controller 需建立正確的分部範圍，但不能只依賴 Controller annotation。Tool Authorizer 必須在工具層再次驗證權限，避免直接呼叫 Service 時繞過既有 Controller permission aspect。

## 8. 敏感資料授權

預設遮蔽身分證、電話、地址、Email 及其他可識別個人的欄位。若任務確實需要完整資料：

1. 工具停止執行並回傳 `consent_required`。
2. 前端顯示用途、資料類別及目標紀錄，不先揭露資料值。
3. 使用者可核准或拒絕。
4. 核准只產生短效、一次性、綁定使用者／對話／工具／資料類別的授權 token。
5. 重試工具時驗證 token，使用後立即失效。

拒絕時，AI 必須使用遮蔽資料回答或清楚說明限制，不得反覆要求授權。

## 9. 表單草稿橋接

每個表單頁或對話框向 `AiFormRegistryService` 註冊介面卡，介面至少提供：

- `formKey`
- 頁面模式與資源識別碼
- 可編輯欄位的 path、型別、說明、驗證規則及選項
- 經遮蔽的目前值
- 預覽及套用草稿的方法
- 元件銷毀或路由切換時的取消註冊

模型只能產生符合 schema 的欄位 patch，例如：

```json
{
  "formKey": "student.form",
  "changes": [
    {
      "path": "contactPersonInfos[0].relationship",
      "operation": "replace",
      "value": "母親",
      "reason": "使用者表示主要聯絡人是母親"
    }
  ]
}
```

前端套用前必須確認：

- `formKey` 仍是目前作用中的表單。
- 表單處於 create 或 edit 模式。
- 欄位已註冊且可編輯。
- 草稿未因切換路由、重新載入資料或版本改變而過期。
- 使用者在差異預覽中明確選取該變更。

套用後執行既有 Angular validators。驗證失敗時保留使用者控制權並標示問題；不得自動觸發 submit。陣列及複雜排程表單使用明確的 `add`、`replace`、`remove-draft` 操作，其中 `remove-draft` 只影響未儲存的本機表單狀態。

## 10. 聊天室使用體驗

- 桌面版為右下角圓形入口及可調整大小的聊天面板。
- 行動版使用全螢幕抽屜。
- 支援新增、切換、重新命名及刪除對話。
- 顯示目前協助中的頁面與資源。
- 串流顯示文字，並提供停止產生。
- 顯示安全的工具進度與資料來源標籤。
- 以獨立卡片處理敏感資料授權及表單變更預覽。
- 顯示「AI 可能出錯，套用與儲存前請確認」。
- 路由切換後，上一頁的表單草稿立即失效。
- 跨裝置只同步已保存對話，不同步未套用或未儲存草稿。
- 回答僅渲染安全 Markdown 子集，停用原始 HTML，並驗證連結協定。

## 11. 設定、限制與可觀測性

設定以環境變數或後端設定物件提供：

- `GEMINI_API_KEY`
- Gemini model 名稱
- 連線及串流 timeout
- 最大輸入與輸出量
- 單次最大工具迴圈數
- 單一工具最大查詢筆數
- 每位使用者的速率限制

`.env.example` 只列出變數名稱與空白安全範例。系統 log 及稽核不得包含 API Key、JWT、密碼、驗證碼、完整敏感欄位、完整 prompt 或完整工具結果。

監控項目包括延遲、成功率、模型名稱、token 用量、工具名稱與錯誤分類。Gemini 未設定或健康檢查失敗時，只停用聊天元件，不影響既有業務功能。

## 12. 錯誤處理

- Gemini 無法使用：顯示可重試錯誤，既有系統保持可用。
- 工具逾時：停止該工具並讓 AI 說明資料暫時無法取得。
- 無權限或跨分部：拒絕工具執行，不向模型或前端洩漏資料是否存在。
- schema 或業務驗證失敗：拒絕工具或草稿，回傳安全的可修正訊息。
- 串流中斷：訊息標記失敗，允許使用者重試。
- 草稿過期：禁止套用並要求重新產生。
- 達到 token、速率或工具迴圈限制：安全停止並告知使用者縮小問題範圍。

## 13. 測試策略

### 13.1 後端

- 對話所有權、訊息分頁及刪除行為。
- Gemini Gateway 使用假的 HTTP 伺服器驗證串流、timeout、錯誤與取消。
- 工具白名單及參數 schema。
- permission、跨分部與資料不存在不洩漏測試。
- 敏感資料遮蔽、一次性授權及 token 重放防護。
- prompt injection 資料不得改變系統規則。
- 表單草稿 schema 與業務驗證。
- 速率、筆數、token 及工具迴圈限制。

### 13.2 前端

- 聊天元件開關、響應式顯示及對話 CRUD。
- SSE parser 對分段事件、錯誤及取消的處理。
- 路由切換時頁面上下文更新及舊草稿失效。
- 表單介面卡註冊／取消註冊。
- 逐欄接受、全部接受、拒絕與 validator 行為。
- Markdown 與連結安全。

### 13.3 驗證命令與執行期測試

- 前端：`npm run test:once`、`npm run build`
- 後端：`./mvnw test`
- 後端 API 變更後啟動應用，直接驗證成功回應、validation、permission、分部範圍與串流行為。
- 若資料庫或外部服務阻擋啟動或驗證，記錄具體命令、輸出與未完成項目。

## 14. 分階段實作與提交

1. `feat(ai): add conversation persistence`
2. `feat(ai): add conversation api`
3. `feat(ai): add gemini gateway`
4. `feat(ai): add guarded read tools`
5. `feat(ai): add chat widget`
6. `feat(ai): add form draft bridge`
7. 依領域提交學生、員工、課程、繳費及主檔支援
8. `test(ai): cover assistant security boundaries`

每個批次只 stage 相關檔案，在相關測試通過後提交。不得覆蓋使用者既有變更，不得提交秘密、本機真實設定或真實對話資料。

## 15. Gemini 整合依據

採用 Google 官方 Gemini API 的串流、function calling 與結構化輸出能力：

- [Streaming interactions](https://ai.google.dev/gemini-api/docs/streaming)
- [Function calling](https://ai.google.dev/gemini-api/docs/function-calling)
- [Structured outputs](https://ai.google.dev/gemini-api/docs/structured-output)
- [Gemini API libraries](https://ai.google.dev/gemini-api/docs/libraries)

模型名稱保持可設定，不將當下特定模型硬編碼成不可替換的業務依賴。
