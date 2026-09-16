# 前後端與資料庫設計提案

日期：2026-09-16。狀態：已盤點、待確認，尚未搬移或實作。

## 已確認的現況

`package.json` 使用 Angular 21；`proxy.conf.json` 將 `/api` 轉送外部後端，`proxy.local.conf.json` 已有本機 8080 設定。前端不是直接連資料庫。未發現原始 SQL schema、後端程式或資料匯出；因此只能依前端契約重建功能，不能證明和原資料庫完全相同。

此目錄沒有 Git repository，CodeGraph MCP 不可用，shell `codegraph` 也不存在；盤點改以直接讀取檔案完成。Java 啟動回報未安裝 runtime，Maven 未在 PATH；有 Docker CLI，但尚未驗證 daemon。實作驗證須先備妥 JDK／Maven Wrapper 或容器環境。

## 資料夾

```text
期末專案/
├── frontend/                 # 原 Angular 專案、public、src、npm、代理與 Dockerfile
├── backend/
│   ├── pom.xml
│   ├── mvnw
│   ├── src/main/java/tw/xiangpin/academy/
│   ├── src/main/resources/db/migration/
│   └── src/test/
├── docs/                     # ERD、API 清單、資料字典與操作说明
├── compose.yaml              # frontend、backend、PostgreSQL 與資料卷
└── README.md
```

根目錄保留 `.github`、代理指引及 BMad 工具。前端相關 `angular.json`、`tsconfig*`、lockfile、靜態資產與 nginx 等一併搬移；更新根目錄說明、ignore、Husky 路徑與既有 workflow 的 Docker build context。不手動編輯 dist 產物。保留目前遠端連線設定作為明確命名的選項，本機啟動預設接新後端。

## 技術選擇

建議採模組化單體：Java Spring Boot + Spring Data JPA + PostgreSQL + Flyway。依 auth、organization、student、teacher、course、template、billing、tuition、semester、statistics 等業務分 package，各模組分 controller、DTO、service、repository、entity。Controller 僅處理 HTTP，service 管理交易與規則；DTO 對接舊前端欄位，entity 專注資料庫，不直接輸出 entity。

替代方案是 Spring Boot + MySQL，適合有課程或部署環境指定 MySQL 時；會調整 migration 與整合測試。另可將模組拆成多個服務，但目前補習班管理範圍採單一後端較容易部署，跨帳單與課程交易也較直接。

Flyway 作為唯一 schema 變更來源，Hibernate 僅 validate。正式與示範資料隔離，不以 `ddl-auto=update` 代替可審查的 SQL。參考 [Spring Boot 資料庫初始化](https://docs.spring.io/spring-boot/how-to/data-initialization.html)。

## 資料模型方向

以下為由前端需求推導的設計，不是原始資料庫 schema。

| 範圍 | 建議資料表及關係 |
|---|---|
| 組織與登入 | departments、roles、users、user_departments、role_permissions、refresh_sessions、password_reset_tokens；帳號唯一、密碼雜湊、token 有到期與撤銷狀態 |
| 學生 | students 連結 schools、grades、tuition_fee_versions、分校；student_contacts 保存多位聯絡人，地址拆成明確欄位 |
| 師資 | teachers、teacher_levels、teacher_subjects；raise_rules 保存教師加薪條件，不與學生升級混用 |
| 基礎字典 | subjects、teaching_methods、numbers_of_week；使用外鍵而不是複製顯示名稱 |
| 課程 | courses、course_students、student_attendance、teacher_attendance、course_tutors；教師與學生點名分表以維持完整外鍵，上課日期與時間區間獨立保存 |
| 範本 | templates、template_curricula、template_curriculum_students、template_tutors、template_generations；產生紀錄防止同範本同週重複產課 |
| 費率 | tuition_fee_versions、tuition_fees；版本／年級／教法／師資級別組合唯一，資料列轉換為前端矩陣 |
| 帳務 | bills、bill_items、bill_item_teacher_levels、bill_revisions、bill_revision_items；帳單歷史保留當時名稱、單價與總額，不隨現行費率變動 |
| 轉學期 | grade_progressions、semester_transfer_settings、semester_transfer_runs、semester_transfer_items；記錄年度、前後年級與操作結果 |

主資料以第三正規化為原則；多對多用關聯表。歷史快照有意保留冗餘，避免舊帳單隨主檔變更。使用 UUID 主鍵、外鍵、NOT NULL、UNIQUE、CHECK；金額採 `numeric(14,2)` / Java BigDecimal，時間戳記統一儲存，課表日與本地時間以 Asia/Taipei 解釋。參考 [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html) 與 [精確數值型別](https://www.postgresql.org/docs/current/datatype-numeric.html)。

依查詢條件建立分校、學生、課程日期、帳單狀態／期限及外鍵索引，避免每個欄位都加索引。基本資料已有引用時禁止直接刪除並回報衝突；有財務或出席紀錄者採封存。交易內寫入帳單及歷史；以唯一限制與鎖定防重複產課及轉學期。對可同時修改的資料使用版本控制，明確處理衝突。

## API 相容與安全

維持 `status/message/data/timestamp` envelope、零起算分頁、`content/totalElements/totalPages`、下拉 `key/value`。`src/shared/config/api.config.ts` 不是完整清單，`src/app/apis/` 還有直接寫出的 `/api/course`、`/api/template` 與學費端點。

前端已有 `addtionalTakeOff`、`numberOfClassesId`、`/file/reciepts` 等特殊拼法；只在 DTO／API 邊界相容，資料庫用正確命名。下載必須回真正的檔案與 content type，不以 JSON 冒充。通知端點的標記功能與實際外送訊息分開；本次工作不向真實收件人寄信或發訊息。

`teacherLevel` 是級別至堂數的 map，不能改成單一級別 ID。課表回應混用 snake_case，包含 `ps1/ps2` 分組；範本詳情的關聯是 nested 物件，實際課程詳情則為 flat IDs/names。出席種類為 `Teacher/Student`，狀態為「出席／曠課／早退」，另有 `registeredHours/isRegistered`。學費矩陣保留 `tuition_fee_ids` 與批次 `teacherLevelFees[]`。轉學期自動執行時間格式為 `MM-ddTHH:mm`。教師加薪身分為「儲備／正式」。學生 `remainingClasses/otherFee/registerDate` 不在新增 DTO 內，必須區分衍生值與可寫入欄位。

前端 refresh 送空 body，提案以同源 HttpOnly refresh cookie 配合 JWT access token，處理 refresh rotation、登出撤銷、cookie 選項與 CSRF／Origin 驗證。前端選單權限不是資料安全邊界；後端仍檢查角色與分校資料範圍。找回密碼走一次性到期驗證碼及本地郵件測試環境，正式 SMTP 設定獨立提供。

## 不能由前端直接還原的內容

1. 真實資料、原資料表命名、索引、trigger 與儲存程序。
2. `POST /api/bills/fee/tuition` 的學費與教材費算法。前端能確認的帳單總額僅為 `Σ(學費 + 教材費) + 代收費 - 訂金 - 額外折抵`，來源為 student-bill-form-page.component.ts。
3. 課程拆分、出席扣堂、教師加薪匹配優先序、畢業年級處理與統計口徑，需明文規則或採經使用者同意的新規則。

若選擇新建相容後端，會使用可辨識的示範資料，先將上述規則寫成測試案例確認，不能將示範費率或推導算法稱為原系統算法。若要求真實資料與算法一致，需要原始資料庫與業務規格才能完成搬遷及比對。

前端允許手動修改學費與教材費，後端須以授權與驗證保障此操作，不得一律用自動試算覆蓋使用者輸入；試算前端檢查堂數大於零且為週堂數的倍數。這些檢查仍不足以還原費率、教材費與四捨五入規則。

部分現有按鈕是 mock／console.warn，例如學生課表匯出與舊範本表单儲存；必須在 API 清單標示前端缺口，不能以建立資料庫宣稱它們已接通。

## 驗證與交付

實作時先建立端點／請求／回應／資料表對照清單，逐一核對服務與畫面呼叫。以 PostgreSQL 整合測試驗證 migration、約束、交易回滾、權限、防重複與資料持久化，再驗證前端登入、CRUD、課表、帳單、歷史、下載與統計。

交付包括完整後端、版本化 SQL、資料字典與 ERD、本機 Compose、示範資料、備份及還原步驟。僅有文件或通過編譯不代表已完成前後端整合；完成報告需列出實際測試結果與仍缺的業務規格。
