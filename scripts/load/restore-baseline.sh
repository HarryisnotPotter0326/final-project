#!/usr/bin/env bash
# 《重跑測試任務書》第 6.2 節步驟 1～3：還原基準資料庫 → 清空 Redis → 確認後端回 200，最後印出繳費單筆數（還原有效的佐證）。
# 只操作 xp-test 開頭的容器；不讀取、不印出任何密碼（容器內以本機 socket 連線）。
#
# 用法：scripts/load/restore-baseline.sh <容器內的 dump 路徑，例如 /tmp/xp-load-baseline.dump>
# 環境變數（皆有預設值）：XP_PG_CONTAINER、XP_REDIS_CONTAINER、XP_DB、XP_DB_USER、BASE
set -euo pipefail
# Git Bash（Windows）不要把容器內路徑（/tmp/…）轉成 Windows 路徑：只對 docker 指令關閉轉換
dk() { MSYS_NO_PATHCONV=1 docker "$@"; }
DUMP="${1:?需要容器內的 dump 路徑}"
PG="${XP_PG_CONTAINER:-xp-test-postgres}"
REDIS="${XP_REDIS_CONTAINER:-xp-test-redis}"
DB="${XP_DB:-app_rerun}"
DB_USER="${XP_DB_USER:-xp_test}"
BASE="${BASE:-http://127.0.0.1:18080}"
case "$PG$REDIS" in xp-test-*xp-test-*) ;; *) echo "只允許 xp-test 開頭的容器" >&2; exit 2 ;; esac
case "$BASE" in http://127.0.0.1:*|http://localhost:*) ;; *) echo "只允許本機：$BASE" >&2; exit 2 ;; esac

dk exec "$PG" pg_restore -U "$DB_USER" -d "$DB" --clean --if-exists --no-owner "$DUMP"
# 還原會重建資料表；後端連線池裡的舊連線仍保留舊表的查詢計畫（cached plan must not change result type）。
# 結束這個測試資料庫的其他連線，讓後端（HikariCP）重新連線。
terminated=$(dk exec "$PG" psql -U "$DB_USER" -d postgres -Atc \
  "select count(pg_terminate_backend(pid)) from pg_stat_activity where datname = '$DB' and pid <> pg_backend_pid()")
dk exec "$REDIS" redis-cli FLUSHDB >/dev/null
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/v3/api-docs")
if [ "$code" != 200 ]; then echo "後端 /v3/api-docs 回 $code" >&2; exit 1; fi
bills=$(dk exec "$PG" psql -U "$DB_USER" -d "$DB" -Atc 'select count(*) from bill')
students=$(dk exec "$PG" psql -U "$DB_USER" -d "$DB" -Atc 'select count(*) from student')
echo "{\"restored\":\"$DUMP\",\"terminatedConnections\":$terminated,\"apiDocs\":$code,\"bills\":$bills,\"students\":$students,\"at\":\"$(date -Iseconds)\"}"
