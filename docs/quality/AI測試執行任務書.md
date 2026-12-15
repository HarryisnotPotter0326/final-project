# 向品補習班系統：AI 測試執行任務書

> 給執行本任務的 AI（Claude Code、Codex 等）。請從頭讀完再動手。
> 依據：老師《軟體測試：AI 時代補充》（`docs/se_teacher_answer/10_6_W89_軟體測試_AI時代補充 (1).pptx`）與學長姐 E／F 文件（`docs/se_teacher_answer/E-測試計畫-*.pdf`、`F-專案測試報告-*.pdf`）。

## 0. 任務目標與交付物

為本系統補齊測試，並留下可寫進 E（測試計畫）與 F（專案測試報告）的結果。

| 交付物 | 位置 |
|---|---|
| 新增的測試程式 | 後端 `FinalProject_backend/src/test/java/com/neo_morpheus/template_backend/...`；前端 spec 與被測檔案放同資料夾；E2E 放 `e2e/` |
| 測試結果彙整 | `docs/quality/test-results/測試結果彙整.md`（格式見第 7 節） |
| 原始輸出 | `docs/quality/test-results/raw/`（壓測 JSON、PIT 與 JaCoCo 摘要；不要放整包 HTML 報告） |
| 缺陷與規則疑義清單 | 寫在測試結果彙整的「缺陷清單」與「規則疑義」兩節 |
| 驗收測試矩陣 | `docs/quality/test-results/驗收測試矩陣.md`（T-23） |

## 1. 絕對規則（違反任何一條就停下來）

| # | 規則 | 原因 |
|---|---|---|
| 1 | **不得連線任何遠端主機。** 不要執行 `npm start` 或 `npm run start:dev`，這兩個 proxy 都指向遠端環境。前端只能用 `proxy.local.conf.json`（指向 `127.0.0.1:8080`）。 | 遠端是正式／開發環境，有真實資料 |
| 2 | **後端不得在 `FinalProject_backend/` 目錄內用預設方式啟動。** 該目錄的 `.env` 會把 `spring.profiles.active` 設成 `dev`，而 `dev`、`prod` profile 的資料庫都不在本機；`.env` 也有真實郵件帳密。啟動方式只能照第 3.3 節。 | 會寫入遠端資料庫、寄出真實郵件 |
| 3 | 壓測、弱點掃描只能打 `127.0.0.1`／`localhost`。 | 同上 |
| 4 | 不得讀出、印出、寫進任何檔案或報告：`.env` 的值、JWT 密鑰、郵件帳密、Liquibase 種子管理員的帳密。需要帳密時，請人設成環境變數，程式從環境變數讀取。 | 機密 |
| 5 | 不得 commit、push、打 tag。打 `v*` tag 會觸發部署到正式機器。 | 部署 |
| 6 | 不得修改產品程式（`src/app`、`src/shared`、`FinalProject_backend/src/main`），也不得修改或刪除既有測試。只能新增測試檔、測試設定與測試用依賴。需要改產品程式時，先停下來問人。 | 測試不能為了通過而改程式 |
| 7 | 測試資料一律用假資料，名稱加前綴 `測試-` 或 `E2E-`；不得使用真實學生資料。 | 個資 |
| 8 | 不得停止、刪除不是你建立的 Docker 容器或 volume。你建立的資源一律用 `xp-test` 前綴。 | 不破壞別人的環境 |

## 2. 寫測試的規則（老師第 3、4 部分）

1. **預期值只能依第 4 節的業務規則計算，不能從實作推導。** 可以讀程式來知道怎麼呼叫（方法簽章、DTO、API 路徑），但預期值要寫死，並在註解寫出算式與規則編號。
2. 每個等價類、每個邊界值、每條決策表規則，至少一個案例。
3. 測試名稱帶規則編號或使用案例編號，例如 `BR01_months_3_00_gets_95_percent`、`UC02_confirmPayment_addsPurchasedHours`。
4. 對 Repository、外部服務用 fake 或 stub，檢查**狀態與數值**；只有「呼叫本身就是需求」時才驗證呼叫次數（例如：一定要寄出通知）。不要 mock 被測物件本身。
5. `BigDecimal` 一律用 `compareTo` 比較，不用 `equals`。
6. 不依賴執行順序、系統時間的「現在幾點」、網路或亂數；需要時間邊界時用相對時間，並留至少 1 分鐘的緩衝。
7. 測試失敗時：
   - 如果是測試寫錯，修正測試。
   - 如果是程式與規則不符，保留這個重現測試，並標記 `@Disabled("DEF-xx 說明")`（前端用 `it.skip`）。在缺陷清單記下來後繼續做下一項，**不要修改產品程式**。
   - 如果是規則本身沒講清楚，記在「規則疑義」。
8. 交付前用老師的七個問題自我檢查（第 8 節）。

## 3. 專案速覽與環境

### 3.1 技術與指令

| 項目 | 內容 |
|---|---|
| 前端 | Angular 21、PrimeNG、Vitest（`ng test` 建置器）。專案根目錄就是前端 |
| 後端 | `FinalProject_backend/`：Spring Boot 4.0.7、Java 17、JPA、PostgreSQL 16、Redis 7、Liquibase（76 個 changelog）、springdoc |
| 後端單元測試 | `cd FinalProject_backend && ./mvnw -Dtest='*Test,!TemplateBackendApplicationTests' test`（不需資料庫） |
| 後端完整測試 | `./mvnw test`（`TemplateBackendApplicationTests` 需要本機 PostgreSQL） |
| 前端測試 | `npm run test:once`；連同壓測 CLI 測試：`npm run test:quality` |
| 規範 | 遵守根目錄 `AGENTS.md`：2 空白縮排、Prettier（printWidth 100、單引號）、spec 與被測檔同資料夾 |

### 3.2 目前已有的測試（基準）

- 後端：22 個測試類別、74 個 `@Test`，都是 Mockito 單元測試。
- 前端：16 個 spec。
- `scripts/read-only-load.mjs`：唯讀壓測腳本，只允許 localhost。用法見 `docs/quality/load-test.md`。
- 沒有：覆蓋率、mutation、真資料庫整合測試、E2E、架構測試，CI 也不跑測試。兩個 `deploy.yml` 都只在打 tag 時部署，後端 Dockerfile 還用 `-DskipTests` 跳過測試。
- 可參考：`docs/security/endpoint-access-matrix.md`（API 權限矩陣）、`docs/quality/logic-audit.md`（已修缺陷）、`scripts/audit-controller-access.sh`。

### 3.3 本機測試環境（第 2 階段以後才需要）

前提是 Docker Desktop 已啟動。如果 `docker info` 失敗，請人開啟 Docker Desktop，不要自己處理。

```sh
# 1) 資料庫、快取、假郵件伺服器（只用 xp-test 名稱）
docker compose -p xp-test -f FinalProject_backend/docker-compose.yml up -d postgres redis
docker run -d --name xp-test-mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit
# 5432、6379、1025 若已被占用：停下來問人，不要停掉別人的容器

# 2) 打包後端，並在「沒有 .env 的目錄」啟動，避免載入 dev profile 與真實郵件帳密
(cd FinalProject_backend && ./mvnw -q -DskipTests package)
JAR="$PWD/FinalProject_backend/target/xiangpin-academy-0.0.1-SNAPSHOT.jar"
mkdir -p "$TMPDIR/xp-test-run" && cd "$TMPDIR/xp-test-run"
APP_JWT_SECRET="$(openssl rand -base64 48)" \
MAIL_USERNAME=test MAIL_APP_PASSWORD=test \
MAIL_FROM=noreply@example.test MAIL_SUPPORT=support@example.test \
java -jar "$JAR" \
  --spring.profiles.active=default \
  --spring.mail.host=127.0.0.1 --spring.mail.port=1025 \
  --spring.mail.properties.mail.smtp.auth=false \
  --spring.mail.properties.mail.smtp.starttls.enable=false

# 3) 前端（回到專案根目錄）
npx ng serve --proxy-config proxy.local.conf.json --port 4200
```

**啟動後必做的檢查，任何一項不符就立刻停止後端並回報：**

- 啟動日誌的 active profile 是 `default`，不是 `dev` 或 `prod`。
- 資料庫連線是 `localhost:5432/app`。
- `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/v3/api-docs` 回 200（這個路徑不需登入；`/actuator/health` 在主埠需要登入，會回 401）。
- 前端操作時，後端日誌有收到 `/api` 請求，證明前端打的是本機。

**登入帳號**：本機總部管理員的帳密存在專案根目錄的 `.env.e2e.local`（已列入 `.gitignore`）。需要時用 `source .env.e2e.local` 載入環境變數 `E2E_HQ_USER`、`E2E_HQ_PASSWORD`，測試程式只從環境變數讀取。不得讀出或印出這個檔的內容，也不得把帳密寫進測試程式、報告或其他檔案。如果這組帳密在本機資料庫登入失敗，停下來問人，不要從 changelog 找其他帳號。分部帳號、助理帳號由測試的 global setup 透過 API 建立，密碼用隨機值，只存在記憶體。登入驗證碼預設關閉（`app.auth.captcha-enabled=false`）。

**Spring Boot 測試不會載入 `.env`**（`.env` 只在 `main()` 讀取），所以整合測試可以照常用 `@SpringBootTest`。

## 4. 業務規則（測試規格：預期值只能從這裡算）

| 編號 | 規則 | 程式位置（只用來知道怎麼呼叫） |
|---|---|---|
| BR-01 | **學費試算**<br>• 小計＝Σ（老師級數單價 × 次數）<br>• 折讓＝100 ×（次數總和 − 1）；次數總和 ≤ 0 時拒絕<br>• 月數＝堂數 ÷ 每週堂數 ÷ 4，每次除法都四捨五入到小數 2 位<br>• 月數折扣依月數的**整數部分**決定：< 3 為 1、3～5 為 0.95、≥ 6 為 0.9<br>• 學費＝（小計 − 折讓）× 月數 × 折扣率<br>• 雜費＝月數 × 200<br>• 每週堂數 ≤ 0 時拒絕 | `BillService.calculateTuitionFee`、`POST /api/bills/fee/tuition` |
| BR-02 | 繳費單沒有填繳費期限時，期限預設為建立時間＋7 天 | `Bill` 建構邏輯 |
| BR-03 | 「即將到期」＝狀態為未繳費，且繳費期限介於現在到現在＋3 天之間（含兩端）。「已過期」＝期限早於現在 | `BillService.getStat`、`buildExpirationSpec` |
| BR-04 | **自動開單候選**：續讀學生、已購時數 > 0、剩餘時數 > 0，且剩餘時數 ≤ 已購時數 × 25%。系統每日 22:00 執行，也可手動觸發 | `StudentCourseBalanceRepository.findAutoBillCandidates`、`BillAutoAddScheduler`、`POST /api/bills/auto-add/trigger` |
| BR-05 | 未繳費的繳費單不計入已購時數，確認收款後才增加；已繳費改回未繳費時要扣回。繳費單異動、收款與點名時，額度與流水帳在同一個交易內完成 | `BillService`、`StudentClassBalanceLedgerService`、`StudentCourseBalanceService` |
| BR-06 | 可排時數＝已購 − 已消耗 − 已預約未點名，不足就拒絕排課。編輯課程時不重複計算自己的時數；刪除課程會釋放時數 | `StudentCourseBalanceService.requireSchedulingHours`、`CourseService` |
| BR-07 | 點名時數必須介於 0 和課程時長之間；以秒計時可以是小數小時；批次點名只要有一筆無效，整批都不寫入 | `CourseService.updateAttendance` |
| BR-08 | **通知規則**<br>• 後端：尚未通知分部的繳費單，不得標記為已通知家長（回 400）；舊資料若已標記，仍可編輯<br>• 前端：總部看到「通知分部」按鈕，已通知分部時停用；分部看到「通知家長」按鈕，總部尚未通知分部時停用（提示「總部尚未通知分部」）；更新中的那一列也停用 | `BillService`、`student-bill-query-page.component.ts`、`payment-dashboard-page.component.ts` |
| BR-09 | 學年轉換每個年度只能成功執行一次（手動或排程都一樣）；分部帳號不能查看轉換儀表板 | `SemesterTransferService`、`/api/semester-transfer/trigger` |
| BR-10 | 登入失敗 5 次後鎖定 15 分鐘，鎖定期間即使密碼正確也拒絕；密碼以 BCrypt 儲存，舊的明文密碼在登入成功時升級為雜湊 | `AuthService`（`app.auth.login-fail-max`、`login-fail-ttl-minutes`） |
| BR-11 | 變更密碼時，新密碼長度 8～255 | `AuthPasswordChangeRequest` |
| BR-12 | **存取控制**<br>• 沒帶 Token 或 Token 無效、過期：401<br>• 缺少權限：403<br>• 分部範圍不符：403<br>• 31 個 Controller 中，除了 `AuthController` 與 `FrontendRouteAccessController`，其餘 29 個都用 `@RequirePermission`<br>• 12 個 Controller 用 `@DeptRequire` 檢查分部範圍：TutorDuty、Course、Bill、Curriculum、CurriculumAlert、FrontendRouteAccess、Student、Template、TutorCurriculum、HourlyWage、Statistic、SemesterTransfer | `PermissionAspect`、`DeptScopeAspect`、`SecurityConfig` |
| BR-13 | Refresh Token 以 HttpOnly、SameSite=Strict Cookie 傳遞，每次刷新都輪替，舊的 Refresh Token 失效；前端遇到 401 時只送一次刷新 | `AuthController /refresh`、`auth.interceptor.ts` |
| BR-14 | 所有 `/api/` 請求都寫入 operation_log，密碼與 Token 欄位要遮蔽 | `OperationLogFilter` |
| BR-15 | 加薪規則與時薪試算的 formal 只能是「儲備」或「正式」；基本輔導費 ≥ 0 | 對應 DTO |
| BR-16 | 後端分層：Controller → Service → Repository。已知唯一例外是 `BillController` 直接使用 `UserRepository`（D 文件 5.1 有說明） | 全部 Controller |

使用案例（UC-01～18）的完整規格在 `docs/se-final-delivery/02_PDF預覽/B-軟體需求分析文件.pdf` 第 3.2 節，非功能需求（NFR-01～16）在 A 文件第 2 章。

## 5. 任務清單（依階段執行）

每完成一項，就在測試結果彙整記下：檔案、案例數、通過／失敗、對應的 BR、UC 或 NFR。

### 第 0 階段：基準

- **T-00** 執行後端單元測試與 `npm run test:quality`，記錄目前的通過數。之後每一階段結束都重跑一次，確認沒有改壞既有測試。

### 第 1 階段：不需要 Docker

**T-01 等價分割＋邊界值**（JUnit 5 `@ParameterizedTest`；前端用 Vitest 的 `it.each`）

| 規則 | 必測的值 |
|---|---|
| BR-01 月數 | 每週 1 堂時：11、12、23、24 堂（月數 2.75／3.00／5.75／6.00，折扣率 1／0.95／0.95／0.9）<br>每週 3 堂時：35、36 堂（2.92／3.00），用來驗證四捨五入 |
| BR-01 次數總和 | 0（拒絕）、1（折讓 0）、2（折讓 100）、3（折讓 200） |
| BR-01 完整算式範例 | 單價 1000、次數 1、月數 3.00：學費 1000 × 3 × 0.95 ＝ 2850，雜費 600<br>單價 1000、次數 2、月數 3.00：(2000 − 100) × 3 × 0.95 ＝ 5415 |
| BR-01 每週堂數 | 0、-1：拒絕 |
| BR-10 | 失敗 4 次後輸入正確密碼：成功；失敗 5 次後輸入正確密碼：拒絕；第 6 次：拒絕 |
| BR-11 | 長度 7：400；8：成功；255：成功；256：400 |
| BR-07 | 0、等於課程時長、超過 1 秒、負值 |
| BR-06 | 剛好用完、差 1 堂（已有 `CourseSchedulingQuotaTest`，只補缺的） |

**T-02 決策表**（每條規則一列，測試名稱帶規則列編號）

| 決策表 | 條件 | 組合數 |
|---|---|---|
| BR-08 後端 | 是否已通知分部 × 是否已標記通知家長 × 新增或編輯 | 8 |
| BR-08 前端 | 總部或分部 × 是否已通知分部 × 是否為更新中那一列 | 8 |
| BR-04 | 續讀 × 已購 > 0 × 剩餘 > 0 × 剩餘 ≤ 25%（**查詢條件寫在 JPQL，實際執行放 T-10**，這裡先把決策表與預期結果寫成表格） | 16 |
| BR-09 | 今年是否已執行 × 手動或排程 × 總部或分部 | 8 |

先寫表格並做完整性檢查（組合數加總等於 2 的條件數次方），再寫測試。

**T-03 Property-based**（後端加入 test scope 的 `net.jqwik:jqwik`）

- BR-01：折扣率只可能是 1、0.95、0.9，而且隨月數增加不會變大；雜費恆等於月數 × 200。學費是否可能為負數：結果記在「規則疑義」，不要當成缺陷。
- BR-05：任意一串「開單 → 收款 → 改回未繳」的操作之後，已購時數回到起始值。
- BR-06：任意一串預約操作，成功預約的時數總和 ≤ 已購 − 已消耗。

**T-04 前端單元與元件測試**（Vitest，spec 放在被測檔旁邊）

- `authGuard`：未登入時導向登入頁。
- BR-08 前端決策表：`student-bill-query-page` 與 `payment-dashboard-page` 的按鈕停用規則與提示文字。這也是先前「通知家長」bug 的回歸測試。
- 表單頁依路由 `data.mode` 切換新增、檢視、修改；檢視模式不能編輯。
- 主要 API service（bill、course、student）：用 `HttpTestingController` 驗證 HTTP 方法、網址、送出的欄位。
- 送出期間表單鎖定，不會重複送出（NFR-06）。

**T-05 API 測試**（MockMvc；參考 `SecurityConfigAuthenticationTest` 的寫法）

- 每個 Controller 至少驗證：正常 200、未登入 401、缺權限 403。
- 27 個使用 `@Valid` 的 Controller：各挑一個新增端點送不合法內容，預期 400，並檢查錯誤格式與 `GlobalExceptionHandler` 一致。
- 端點清單用 `bash scripts/audit-controller-access.sh` 產生。

**T-06 架構測試**（test scope 的 `com.tngtech.archunit:archunit-junit5`）

- 名稱以 `Controller` 結尾的類別不得依賴 `*Repository`。唯一允許的例外是 BillController 使用 UserRepository，要明確列出並註明「已知例外，D 文件 5.1」。
- Service 不得依賴 Controller。
- 除了 `AuthController` 與 `FrontendRouteAccessController`，每個 `@RestController` 都要有 `@RequirePermission`（類別或方法層級，先讀程式確認實際放在哪一層）。預期 29 個。

**T-07 覆蓋率**

- 後端：加入 `jacoco-maven-plugin`。**注意**：surefire 的 `argLine` 已經掛了 byte-buddy agent，要改成 `@{argLine} -javaagent:...`，否則 JaCoCo 的 agent 掛不上。
- 前端：加入 `@vitest/coverage-v8`，用 `ng test --watch=false --coverage` 產生報告。
- 記錄各模組的行與分支覆蓋率，並列出「完全沒有測試」的類別。覆蓋率只用來找漏測的地方，**不要為了提高數字而寫沒有斷言的測試**。

**T-08 Mutation testing**（`org.pitest:pitest-maven`＋`pitest-junit5-plugin`）

- `targetClasses` 只放核心規則：`BillService`、`StudentCourseBalanceService`、`StudentClassBalanceLedgerService`、`CourseService`、`AuthService`、`PermissionAspect`。
- 排除 `TemplateBackendApplicationTests`。若 Mockito inline 失敗，在 PIT 的 `jvmArgs` 加上與 surefire 相同的 byte-buddy javaagent。
- 記錄 mutation score。目標 ≥ 80%，未達標不算失敗，但要處理每個存活的突變：補一個能殺死它的測試，預期值照第 4 節計算；或在報告說明為什麼這個突變等價、不必殺。

**T-09 循環複雜度**：用 PMD 或其他不需安裝系統工具的 Maven plugin，列出複雜度最高的 10 個方法（BillService 超過 2,000 行，預期會上榜）。只做報告，不重構。

### 第 2 階段：需要 Docker（Testcontainers 或第 3.3 節的 compose）

建議使用 Testcontainers 搭配 `@ServiceConnection`，套件版本以 Spring Boot 4.0.7 的相依管理為準（先查 BOM 確認 artifactId），不要自己寫死版本。

**T-10 整合測試（真資料庫）**

- Liquibase：全部 changelog 都能在空資料庫跑完（NFR-13）。
- BR-03：在資料庫建立期限為「現在＋3 天−1 分」「現在＋3 天＋1 分」「現在−1 分」的未繳費單，以及一張期限「現在＋1 天」的已繳費單，驗證即將到期與已過期的筆數。
- BR-04：用 T-02 的 16 列決策表建資料，驗證候選清單；再加上剩餘時數剛好 25%、25.01% 兩個邊界。
- BR-05：確認收款後，已購時數與流水帳在同一交易內更新；模擬中途失敗時兩者都不會寫入（NFR-04）。
- NFR-03：年級、科目等查詢第二次命中 Redis 快取；修改資料後快取被清除。

**T-11 泳道流程整合**（學長姐 F 貳的做法：每條流程從 API 進入，最後檢查 API 回應與資料庫狀態）

1. 開單 → 收款 → 已購時數增加 → 排課 → 點名 → 時數扣除（UC-01、02、03、04）
2. 總部通知分部 → 分部查看通知 → 分部通知家長；用 Mailpit 的 API（`http://127.0.0.1:8025`）確認郵件內容（UC-16、17、15）
3. 學年轉換：學生升到下一年級，第二次執行被拒（UC-05、BR-09）

**T-12 併發測試**

- 同一位學生只剩 1 堂可排，兩個執行緒同時排課：只能成功 1 個，可排時數不會變負（NFR-05 悲觀鎖）。
- 兩個執行緒同時觸發學年轉換：只能成功 1 次。

**T-13 排程測試**：用測試屬性把 `app.bill-auto-add.schedule-cron` 設成幾秒後執行，或直接呼叫排程方法，驗證會依 BR-04 開出繳費單。學年轉換排程依設定時間觸發。

**T-14 契約測試**：啟動應用後取得 `/v3/api-docs`，存成快照 `FinalProject_backend/src/test/resources/contract/openapi-snapshot.json`。之後只要欄位改名、刪除或型別改變，測試就要失敗。另外比對前端 `src/app/apis` 中各 service 使用的網址，在快照裡都要找得到。

### 第 3 階段：本機全端（第 3.3 節環境）

**T-15 E2E**（Playwright，在根目錄加入 `@playwright/test`；設定 `baseURL: http://127.0.0.1:4200`）

- 用 `getByRole`、`getByLabel` 找元件，不要用 CSS 位置；不要用 `sleep`。需要 `data-testid` 時先問人，因為這要改產品程式。
- 不同角色用不同的 browser context，例如總部與分部。

| 編號 | 使用者旅程 | 對應 |
|---|---|---|
| E2E-01 | 登入成功、密碼錯誤提示、登出；鎖定流程用一個拋棄式帳號 | UC-06、BR-10 |
| E2E-02 | 新增學生 → 開立繳費單（核對試算金額）→ 確認收款 → 學生已購時數增加 | UC-12、01、02 |
| E2E-03 | 新增課程：時數足夠時成功、不足時出現錯誤 → 點名 → 時數扣除 | UC-03、04 |
| E2E-04 | 建立課表模板 → 產生課程 → 在學生課表看到課程 | UC-14、13 |
| E2E-05 | 總部通知分部 → 分部在通知頁看到 → 分部通知家長 | UC-16、17、15 |
| E2E-06 | 設定加薪規則 → 老師時薪試算結果正確 | UC-10、11 |
| E2E-07 | 執行學年轉換 → 再執行一次被拒 | UC-05 |
| E2E-08 | 維護助理帳號、學校科目年級、分部與學費設定 | UC-07、08、09 |
| E2E-09 | 營運統計頁的數字和 API 回傳一致 | UC-18 |
| E2E-10 | 分部帳號直接輸入總部功能網址會被擋；讀取其他分部的學生得到 403 | BR-12 |

列印收據與匯出檔案：只驗證 API 回傳了檔案，不要開啟系統列印對話框。

**T-16 安全測試**

- 權限矩陣：以 `docs/security/endpoint-access-matrix.md` 作為預期結果，對本機每個端點用不同角色的 Token 呼叫，比對 200／403。
- BR-12：分部範圍（12 個 `@DeptRequire` Controller）；竄改 Token 簽章、過期 Token 都得到 401。
- BR-13：刷新後舊的 Refresh Token 失效；Cookie 有 HttpOnly 與 SameSite=Strict。
- BR-14：登入與變更密碼之後，operation_log 裡找不到明文密碼或 Token。
- 套件弱點：`npm audit --omit=dev`；後端用 OWASP Dependency-Check Maven plugin。沒有 NVD API key 很慢的話，記錄限制即可。
- 弱點掃描：`docker run --rm -t zaproxy/zap-stable zap-baseline.py -t http://host.docker.internal:4200`，只能掃本機。
- 密鑰掃描：gitleaks 需要安裝系統工具，先問人。

**T-17 效能與負載**

- NFR-02：用現有的 `scripts/read-only-load.mjs`，分別以 5、10、50 並行量測，保存 JSON 輸出（`LOAD_TEST_JWT` 由測試帳號登入取得，不要寫進檔案）。
- 寫入情境：k6 或 Locust 需要安裝系統工具，先問人；不能安裝時，仿照 read-only-load.mjs 用 Node 寫，也要限制只能打 localhost。
- 使用者模型參考學長姐：80% 查詢（學生列表、繳費單列表、課表）、20% 寫入（對測試學生開單、排課）。
- 階梯加壓：10 → 25 → 50 → 100 → 200 個並行使用者，每級 3 分鐘、重複 3 次取平均。記錄每支 API 的 RPS、p50／p95／p99、錯誤率，以及機器規格與資料筆數。
- NFR-01：一般操作 p95 是否在 1 秒內。

**T-18 壓力測試**：沿用 T-17 腳本，並行數持續加倍，直到錯誤率超過 5% 或 p95 超過 3 秒。記錄崩潰點、當時的錯誤類型，以及停止加壓後系統能否自行恢復。

**T-19 復原測試**（只能操作 `xp-test` 資源）

1. 用 `pg_dump` 備份，還原到新的資料庫，讓後端連到還原後的資料庫，能登入也能查詢（NFR-16 演練）。記錄備份與還原各花多少時間。
2. 後端執行中停掉 Redis，觀察登入與查詢的行為；重新啟動 Redis 後，後端不重啟能否恢復。
3. 重新啟動後端後，前端是否能刷新 Token 或正常導回登入頁。

**T-20 相容性與無障礙**

- E2E-01～03 用 Playwright 的 chromium、firefox、webkit 各跑一次。
- 主要頁面在 1440 寬與 390 寬（手機）截圖，檢查版面有沒有破掉。
- 用 Lighthouse 量 5 個主要頁面的無障礙分數。

### 第 4 階段：流程與文件

**T-21 CI 品質關卡**：新增 `.github/workflows/test.yml`。

- 觸發：`pull_request`，以及推送到非 tag 的分支。
- **必須 `runs-on: ubuntu-latest`，絕對不能用 `self-hosted`**，那是正式機器。
- 前端：`npm ci`、`npm run test:quality`、`npm run build`。
- 後端：`./mvnw -B test`（Testcontainers 在 GitHub 主機上可用）。
- 套件掃描：`npm audit --omit=dev --audit-level=high`。
- 不要修改既有的 `deploy.yml`。
- 寫好之後在本機用 `act`（如果有安裝）或逐步執行同樣的指令驗證，不要 push。

**T-22 回歸測試原則**：在測試結果彙整說明「每個 bug 先寫重現測試再修」，並列出目前已有的回歸測試，例如 T-04 的通知按鈕、`logic-audit.md` 中已修缺陷對應的測試。

**T-23 驗收測試矩陣**（老師第 3 部分＋學長姐 F 壹的格式）

- 18 個使用案例各做一張測試案例矩陣：每個情境一列，各輸入欄標 V（有效）、I（無效）或 NA（不適用），並寫出預期結果。主要與替代流程都要涵蓋，依據是 B 文件第 3.2 節。
- 每個案例要標出由哪個自動化測試涵蓋（T-xx 或 E2E-xx）；沒有自動化的，寫成手動測試個案（步驟、輸入、預期、結果），並在本機環境截圖。
- 核心使用案例 UC-01～05 的主要情境，用 Given-When-Then 的註解格式寫在對應的自動化測試裡。

**T-24 彙整報告**：照第 7 節格式完成 `測試結果彙整.md`。

## 6. 不做的項目（寫進報告並說明理由）

| 項目（老師投影片） | 理由 |
|---|---|
| 第 6 部分：AI 功能評估、對抗性提示、LLM-as-judge | 系統沒有 LLM 功能 |
| 功能開關、金絲雀發布、自動回滾 | 只有總部機房一台伺服器、一個版本 |
| 監控與 SLO 實測 | 後端已有 Actuator 與 Prometheus，可以在報告中提出 SLO 目標（例如 API 成功率、p95）；但沒有正式流量，不做實測 |
| 零失效法 | 選做：用課本公式和本次測得的失效數算一次，當作觀念示範 |

## 7. 測試結果彙整格式（對應 F 文件章節）

```markdown
# 測試結果彙整
## 測試環境（機器規格、OS、Docker、Java、Node、資料筆數）
## 壹、單元測試（T-01～T-09：案例數、通過數、覆蓋率、mutation score、存活突變的處理）
## 貳、整合測試（T-10～T-14：泳道流程、併發、排程、契約）
## 參、端對端測試（T-15、T-20：每條旅程的結果、截圖位置）
## 肆、效能與壓力測試（T-17、T-18：每級並行的 RPS、p50/p95/p99、錯誤率表格，以及崩潰點）
## 伍、安全測試（T-16）
## 陸、復原測試（T-19）
## 柒、回歸測試與 CI（T-21、T-22）
## 捌、驗收測試矩陣摘要（T-23，完整版見 驗收測試矩陣.md）
## 缺陷清單（DEF-xx：重現步驟、預期、實際、對應測試、嚴重度）
## 規則疑義（規則沒講清楚的地方，以及你的建議）
## 不做的項目與理由（第 6 節）
## 本次新增或修改的檔案清單
```

所有數字都必須來自實際執行的輸出。沒有執行的項目寫「未執行」並說明原因，不得估計或編造。

## 8. 交付前自我檢查（老師的七個問題）

1. 測試名稱說得出是哪一條業務規則（BR、UC 編號）嗎？
2. 預期值來自第 4 節，而且註解寫了算式嗎？
3. 有邊界值與無效輸入嗎？
4. 有失敗路徑嗎（時數不足、未通知分部、權限不足）？
5. 有沒有 mock 掉被測物件本身？
6. 把程式故意改錯一個符號（例如把 `<=` 改成 `<`），測試會變紅嗎？（mutation 報告就是證據）
7. 測試會不會因為時間、執行順序或網路而時好時壞？

## 9. 遇到以下狀況，停下來問人

- 需要修改產品程式，包括注入 Clock、加 `data-testid`、修 bug。
- 需要安裝系統工具（k6、Locust、gitleaks、act）。npm、Maven 的 test scope 依賴，以及第 3.3 節列出的 Docker 映像不用問。
- Docker 沒有啟動、連接埠被占用、啟動檢查發現連到非本機主機。
- 後端啟動時要求其他外部服務（例如 RabbitMQ）。
- 需要帳號密碼。
- 任何會碰到遠端主機、正式資料或部署流程的動作。
