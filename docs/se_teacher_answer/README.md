# 醫院預約系統

這是一個醫院預約系統，允許病患預約門診、醫生查看排程，以及管理員管理整個系統。

## 先決條件

在您開始之前，請確保您的系統上已安裝以下軟體：

- Docker
- Docker Compose

## 環境設定與安裝

本專案使用 Docker 進行容器化部署，所有服務（後端、前端、資料庫）都會在 Docker 容器中運行。

### 1. 建立環境變數檔案

專案的設定是透過根目錄的 `.env` 檔案來管理的。您需要從 `.env.example` (如果有的話，如果沒有就手動建立) 複製一份並命名為 `.env`。

在專案根目錄下，建立一個名為 `.env` 的檔案，並填入以下內容。請務必替換 `your-very-strong-and-secret-key` 為一個隨機且安全的金鑰。

```env
### 複製到 .env 並根據您的本機開發環境進行編輯
POSTGRES_USER=appuser
POSTGRES_PASSWORD=password
POSTGRES_DB=hospital
DATABASE_URL=postgresql://appuser:password@db:5432/hospital

RABBITMQ_DEFAULT_USER=guest
RABBITMQ_DEFAULT_PASS=guest
RABBITMQ_URL=amqp://guest:guest@mq:5672/

REDIS_URL=redis://redis:6379/0

# App settings
SECRET_KEY=your-very-strong-and-secret-key-that-is-at-least-32-characters-long-and-randomly-generated
ENV=development

# 用於 OTP 驗證的電子郵件設定(因email密碼安全問題，故這邊拔除，若需測試相關功能，要另外去設定)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USERNAME=
EMAIL_PASSWORD=
EMAIL_FROM_ADDRESS=
EMAIL_USE_TLS=True
```

### 2. 啟動應用程式

在專案根目錄下，執行以下指令來啟動所有服務：

```bash
docker compose up -d
```

此指令會以後端模式啟動後端伺服器、前端開發伺服器、PostgreSQL 資料庫、RabbitMQ 和 Redis。

- **後端 API** 將會在 `http://localhost:8000` 上運行。
- **前端應用程式** 將會在 `http://localhost:3000` 上運行。

## 資料庫初始化與資料填充

當您第一次啟動應用程式時，您需要手動執行資料庫遷移和資料填充。

### 1. 執行資料庫遷移

在容器啟動後，執行以下指令來建立資料庫表格：

```bash
docker compose exec backend alembic upgrade head
```

### 2. 執行資料庫填充

執行以下指令來新增一個預設的超級管理員帳號：

```bash
docker compose exec backend python -m app.seed_super_admin
```

- **預設帳號**: `admin`
- **預設密碼**: `admin123`

## 停止應用程式

若要停止所有正在運行的服務，請在專案根目錄下執行以下指令：

```bash
docker compose down
```

## 執行測試

若要執行測試，您可以在 `backend` 服務的容器中運行 `pytest`。

```bash
pytest
```

## 備註

因email寄送服務密碼安全問題，故這邊拔除，若需測試相關功能，要另外去設定，才能測試其結果
