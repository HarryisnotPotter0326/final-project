---
title: '全系統 Gemini AI 助理'
type: 'feature'
created: '2026-09-23'
status: 'ready-for-dev'
route: 'dispatch'
review_loop_iteration: 0
context:
  - 'docs/superpowers/specs/2026-09-23-ai-assistant-design.md'
  - 'docs/superpowers/plans/2026-09-23-ai-assistant.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem：** 使用者目前無法在系統內以自然語言取得操作協助、查詢其權限範圍內的即時資料，或將對話結果安全地帶入表單。

**Approach：** 在登入後頁面加入可跨裝置保存多對話的右下角聊天室；Spring Boot 以 Gemini function calling 執行白名單唯讀工具，Angular 只接受可預覽、逐欄套用且不會自動送出的表單草稿。

## Boundaries & Constraints

**Always：** Gemini Key 僅存後端環境變數；每次工具執行重新驗證 `AI_ASSISTANT:USE`、領域 `*:READ` 與分部範圍；個資預設遮蔽，完整值須短效單次授權；對話綁定擁有者；每個小批次測試後 commit。

**Never：** AI 不得送出表單、執行新增／修改／刪除／匯入／批次／排程／通知，不得使用通用 SQL、任意 URL 或程式碼執行，也不得記錄 Key、JWT、完整 prompt、聊天本文或未遮蔽工具結果至一般 log。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|---------------|----------------------------|----------------|
| 一般對話 | 已登入且有 AI 權限 | SSE 串流回答並保存訊息 | Gemini 不可用時只停用傳送，不影響原系統 |
| 資料查詢 | 有領域權限且資料位於可管理分部 | 回傳遮蔽後結果與來源標籤 | 無權限、跨分部及不存在皆不洩漏紀錄是否存在 |
| 敏感查詢 | 任務需要電話、地址、Email 或身分識別值 | 先顯示用途並取得一次性授權 | 拒絕、過期、跨對話或重放皆維持遮蔽 |
| 表單草稿 | create/edit 頁且 schema、generation 相符 | 顯示原值→建議值，使用者選取後才套用並重跑 validator | view 模式、未知欄位、舊頁草稿或非法操作皆拒絕 |
| 串流中斷 | provider timeout、取消或網路斷線 | 單一 assistant 訊息標記失敗／取消 | 同一 `clientMessageId` 重試不得重複使用者訊息 |

</frozen-after-approval>

## Code Map

- `src/shared/layout/layout.component.*` -- 僅涵蓋受 `authGuard` 保護頁面的全域掛載點。
- `src/shared/security/auth-session.service.ts` -- fetch/SSE 必須自行附 Bearer 並沿用刷新規則。
- `src/shared/ui/query-filter/query-filter.component.ts` -- 可套用篩選草稿，但不得自動搜尋。
- `src/app/pages/**` -- 14 個 Reactive Forms 與 signal/draft 對話框需分別登記安全介面卡。
- `FinalProject_backend/.../common/Annotation/Permission/*` -- Controller 權限模式；AI 工具直接呼叫 Service 時仍須再次授權。
- `FinalProject_backend/.../common/Annotation/Dept/*`、`app/Student/StudentService.java` -- 分部隔離基準。
- `FinalProject_backend/.../common/OperationLogFilter.java` -- AI 聊天路徑必須排除本文或強制遮蔽。
- `FinalProject_backend/src/main/resources/db/changelogs` -- 對話、訊息、稽核、權限 migration 與 rollback。

## Tasks & Acceptance

**Execution：**
- [ ] 建立對話／訊息／內容安全稽核資料模型、owner-scope API、實體刪除與 `AI_ASSISTANT:USE` 權限。
- [ ] 建立可設定 Gemini Gateway、對話摘要、SSE 狀態機、取消與 idempotent 重試。
- [ ] 建立唯讀工具 registry、明確 permission mapping、分部快照、結果上限、redactor 與 Redis 單次授權。
- [ ] 涵蓋主檔、人員、學生、課程、繳費、統計及系統操作說明工具；所有資料文字以不可信區塊傳給模型。
- [ ] 建立全域聊天室、多對話管理、安全 Markdown token renderer、來源標籤與健康狀態。
- [ ] 建立後端草稿 schema 驗證、前端 page/form registry、差異預覽及 generation 防舊資料覆蓋。
- [ ] 為所有簡單表單、巢狀 FormArray、排課 signal/dialog 與查詢篩選器加入明確介面卡；密碼、token、CAPTCHA 永不進入 schema。
- [ ] 加入 rate/token/tool-loop/timeout 限制、無內容 metrics、部署文件與完整 runtime 驗證。

**Acceptance Criteria：**
- Given 使用者沒有某領域讀取權限或分部範圍，when AI 要求該工具，then Service 不被呼叫且模型取得不到資料。
- Given 資料欄位含 prompt injection 文字，when 送至 Gemini，then 其只存在於不可信資料區塊且不能註冊或執行新工具。
- Given 使用者切換路由或重新載入表單，when 舊草稿稍後抵達，then 草稿因 generation 不符而無法套用。
- Given 使用者接受草稿，when 欄位寫入畫面，then Angular validator 執行且沒有任何業務寫入請求，直到使用者按原頁儲存。
- Given SSE 工作在非同步執行緒，when 工具查詢資料，then 使用請求開始時擷取的 user／role／dept 快照授權，不依賴遺失的 ThreadLocal。
- Given 使用者刪除對話，when 再次查詢，then 訊息內容已實體刪除，僅保留無內容稽核 metadata。

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Design Notes

後端將安全上下文擷取為不可變 `AiToolContext` 後再開始 SSE 非同步工作，避免 `SecurityContextHolder` 與 `DeptScopeContext` 的 ThreadLocal 遺失。工具採明確 enum/switch 連到既有 Service，不用反射或由模型提供 URL。前端 adapter 僅暴露列入白名單的 path、操作與選項，複雜陣列的 `remove-draft` 只能移除尚未保存的列。

## Verification

**Commands：**
- `npm run test:once` -- 前端測試全數通過。
- `npm run build` -- Angular production build 成功。
- `cd FinalProject_backend && ./mvnw test` -- 後端測試全數通過。
- `cd FinalProject_backend && ./mvnw spring-boot:run` -- 實際驗證成功、validation、權限、分部、授權、串流與取消；若 PostgreSQL、Redis、登入資料或 Gemini 網路阻擋，留下具體命令與輸出。
