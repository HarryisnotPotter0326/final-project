# 中央補習班內部管理系統

軟體工程期末專案 · 第 11 組

總部統一維護分部、師資與學費版本，分部負責學生建檔、開單收款、排課與點名。系統依點名結果更新剩餘時數，達到續費條件後由排程產生續費單，再由總部通知分部接手收款。

[期末 Demo](https://youtu.be/fc0XdC7yTuM) · [期末簡報](docs/se-final-delivery/09_期末報告簡報/) · [A～G 文件 PDF](docs/se-final-delivery/02_PDF預覽/) · [測試計畫](docs/se-final-delivery/02_PDF預覽/E-測試計畫.pdf) · [測試報告](docs/se-final-delivery/02_PDF預覽/F-專案測試報告.pdf)

## 跟著一位學生看營運流程

1. **設定學費**。總部建立新版單價，分部新增學生時可沿用指定版本。開單時依學生適用的版本試算學費。
2. **收款與排課**。分部確認收款後，學生取得可用時數。排課時檢查額度，點名後扣除已使用的時數。
3. **續費與核對**。在[端對端測試影片的續費片段](https://youtu.be/e3vNx5WVlVU?t=230)中，學生還有 1.5 小時。分部收到同一張續費單的款項後，系統增加 6 小時，學生列表顯示 7.5 小時。

## 在本機啟動

準備 Node.js 24（24.15 以上）、npm、Docker 與 Docker Compose v2。開啟兩個終端機，皆從專案根目錄開始。

### 1. 啟動後端與資料庫

```bash
cd FinalProject_backend
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d
docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f backend
```

Compose 會啟動 PostgreSQL 16、Redis 7 和 Spring Boot 4。首次啟動需要下載 Maven 相依套件，Liquibase 會在啟動時更新資料庫結構。等後端啟動完成後，可開啟 [Swagger UI](http://localhost:8080/swagger-ui.html) 查看 API。若連接埠衝突，先檢查 8080 和 8081 是否已被占用。

### 2. 啟動前端

```bash
npm ci
npm run start:dev
```

開啟 [http://localhost:4200](http://localhost:4200)，使用本機資料庫的帳號登入。請向專案成員取得開發帳號，勿將密碼或金鑰提交到 Git。

**本機開發請用 `npm run start:dev`**。它透過 [proxy.dev.conf.json](proxy.dev.conf.json) 將 `/api` 轉送至本機 8080。`npm start` 會使用遠端後端，修改資料前請先確認連線環境。

要停止服務，在前端終端機按 Ctrl+C，並在後端目錄執行以下指令，保留資料庫磁碟區。

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml down
```

## 執行測試與建置

| 工作                                 | 執行目錄                | 指令                   |
| ------------------------------------ | ----------------------- | ---------------------- |
| 前端單元測試（Vitest）               | 根目錄                  | `npm run test:once`    |
| 前端單元測試與負載工具測試           | 根目錄                  | `npm run test:quality` |
| 前端正式建置                         | 根目錄                  | `npm run build`        |
| 後端測試（JUnit）                    | `FinalProject_backend/` | `./mvnw test`          |
| 後端測試含整合案例（Testcontainers） | `FinalProject_backend/` | `./mvnw verify`        |
| 瀏覽器端對端測試（Playwright）       | 根目錄                  | `npx playwright test`  |

後端在本機執行 Maven Wrapper 需要 JDK 17。請先準備獨立的 PostgreSQL、Redis 測試環境，執行整合測試時需啟動 Docker。可參考 [CI 測試設定](.github/workflows/test.yml)。

Playwright 會建立及修改測試資料。請先依照 [E2E 操作說明](e2e/README.md) 準備獨立測試環境、登入身分與瀏覽器。預設測試前端使用 14200，後端使用 18080，與一般開發環境分開。

## 專案導覽

| 路徑                                                    | 內容                                          |
| ------------------------------------------------------- | --------------------------------------------- |
| [src/app](src/app/)                                     | Angular 22、PrimeNG 介面、功能頁面與 API 服務 |
| [FinalProject_backend](FinalProject_backend/)           | Spring Boot 後端、業務規則、資料庫異動與測試  |
| [e2e](e2e/)                                             | 瀏覽器操作情境與相容性測試                    |
| [docs/quality/test-results](docs/quality/test-results/) | 測試紀錄與佐證資料                            |
| [docs/se-final-delivery](docs/se-final-delivery/)       | 期末報告、設計圖、簡報與展示資料              |
