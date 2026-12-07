# E2E 測試（Playwright）

依《AI 測試執行任務書》T-15、T-20 建立。**只連本機**：前端 `http://127.0.0.1:14200`、後端 `http://127.0.0.1:18080`
（本機 4200／8080 已被其他容器占用，因此使用替代連接埠；`playwright.config.ts` 與 `e2e/support/api.ts` 會拒絕非本機網址）。

## 前置

1. 依任務書第 3.3 節啟動 xp-test 環境（PostgreSQL、Redis、Mailpit、後端；後端**不可**在含 `.env` 的目錄啟動），
   後端連接埠 18080，並以 `--app.semester-transfer.schedule-cron=-` 停用學年轉換排程。
2. 前端：`npx ng serve --proxy-config e2e/proxy.e2e.conf.json --port 14200 --host 127.0.0.1`
3. 瀏覽器：`npx playwright install chromium firefox webkit`

## 總部身分

global setup 需要一個總部管理員身分，用來以 API 建立本次執行專用的帳號（密碼隨機、只存在記憶體）：

- 方式 A（任務書原設計）：設定 `E2E_HQ_USER`、`E2E_HQ_PASSWORD` 為**本機測試資料庫**中總部管理員的帳密。
- 方式 B（全新資料庫、沒有可用帳密時）：提供本次本機後端啟動時使用的一次性 JWT 密鑰檔與種子管理員資訊：
  `XP_E2E_JWT_SECRET_FILE`（密鑰檔路徑）、`XP_E2E_ADMIN_ID`、`XP_E2E_ADMIN_ROLE_ID`。

## 執行

```sh
npx playwright test                      # chromium 全部；firefox／webkit 只跑 @compat（E2E-01～03）
npx playwright test --project=chromium   # 只跑 chromium
```

- E2E-07 學年轉換每年只能成功一次，需要「本年度尚未執行」的資料庫，否則自動 skip。
- 測試資料名稱一律以「測試-」「E2E」開頭。
- 產物在 `e2e/.artifacts/`（已加入 .gitignore）；T-20 截圖寫入 `docs/quality/test-results/screenshots/`。
