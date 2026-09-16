---
title: '前後端分離與相容現有前端的 Spring Boot 後端'
type: 'feature'
created: '2026-09-16'
status: 'draft'
route: 'dispatch'
review_loop_iteration: 0
context: ['docs/backend-design.md']
---

<frozen-after-approval reason="使用者確認後鎖定需求">

## Intent

現有 Angular 前端依賴外部 API；建立相容後端及關聯式資料庫，並將專案分為 `frontend/`、`backend/`。

## Boundaries & Constraints

保留既有畫面與 API 契約；依業務分模組，資料表正規化。外鍵、唯一限制、金額精度、權限及歷史資料由後端保障。不得宣稱已還原未知的原始 schema、資料與計價公式。不得操作原遠端資料庫或部署。

## I/O & Edge-Case Matrix

| 情境 | 輸入 | 結果 | 失敗處理 |
|---|---|---|---|
| 查詢 | 篩選與分頁 | 原有 envelope 與頁碼 | 非法參數回 400 |
| 寫入 | 有效關聯 ID | 完整交易落庫 | 不存在回 404、衝突回 409 |
| 權限 | 無登入或跨分校 | 禁止存取 | 回 401／403 |
| 帳單 | 修改明細 | 總額與歷史一致 | 失敗全部回滾 |
| 批次 | 重複產課／轉學期 | 不重複處理 | 並行也受資料庫限制 |

</frozen-after-approval>

## Open Questions

1. 重建範圍：相容 API、示範資料與明文新計價規則；或要求原始資料及算法一致，需原 schema、資料匯出與計價規格才能完成驗證。

## Code Map

- `src/shared/config/api.config.ts`：集中端點；另須涵蓋 `src/app/apis/` 直接寫出的課程、範本、學費路徑。
- `src/shared/security/`：JWT、空 body 的 refresh、選單與分校權限。
- `src/app/apis/`：13 個服務內的 DTO、查詢與下載契約。
- `src/app/pages/student/student-bill-form/`：帳單總額公式。
- `Dockerfile`、`nginx.conf`、`.github/workflows/deploy.yml`：搬移後建置路徑。

## Tasks & Acceptance

- [ ] `frontend/`：搬移 Angular 原始碼、資產、npm 與建置設定，更新啟動代理。
- [ ] `backend/pom.xml`、`backend/src/main/`：建立 Spring Boot 與共用 API、錯誤、驗證機制。
- [ ] `backend/src/main/resources/db/migration/`：依設計建立資料表、限制、索引；隔離示範資料。
- [ ] `backend/src/main/java/tw/xiangpin/academy/`：完成認證、基本資料、課程、範本、帳務、統計與轉學期模組。
- [ ] `backend/src/test/`：驗證上表、API 契約及 PostgreSQL 持久化。
- [ ] `compose.yaml`、`README.md`、`.github/workflows/deploy.yml`：建立本機啟動與備份說明、修正前端建置上下文。
- Given 空資料庫，When 啟動，Then migration 可重複執行且保留既有資料。
- Given 前後端啟動，When 完成登入、建學生、排課與帳單，Then 重啟仍能查到資料。
- Given 搬移完成，When 建置前端及執行後端測試，Then 全數通過。

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Design Notes

建議 PostgreSQL、Spring Data JPA、Flyway；細節與已知限制見 `docs/backend-design.md`。目前未進入實作。

## Verification

- `npm --prefix frontend run build`：前端建置。
- `cd backend && ./mvnw verify`：單元與真實 PostgreSQL 整合測試。
- `docker compose config`：設定檢查；啟動後驗證登入、CRUD、下載及資料持久化。
