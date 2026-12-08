#!/usr/bin/env bash
# 《重跑測試任務書》任務 D（第 6.2～6.3 節）：10～1000 VU 壓測，每級 3 次、每次 3 分鐘，最後做恢復測試。
# 每一次執行：
#   1～3. scripts/load/restore-baseline.sh：還原基準資料庫 → Redis FLUSHDB → 確認 /v3/api-docs 回 200（並記下還原後的繳費單筆數）
#   4.    重新登入取得 JWT（Access Token 15 分鐘到期），只放在 k6 行程的環境變數 LOAD_TEST_JWT
#   5.    k6 執行期間每 SAMPLE_SEC 秒記錄 docker stats（xp-test 容器）與後端 java 行程（在主機上執行，不在容器內）的 CPU 與記憶體
#   6.    結束時查一次繳費單筆數，連同 k6 結束碼寫入 <OUT_DIR>/<PREFIX>-runs.jsonl
# 恢復測試：最後一級結束後不還原資料，直接跑 RECOVERY_VUS VU、RECOVERY_DURATION。
#
# 必要環境變數：LOAD_ACCOUNT、LOAD_PASSWORD（基準資料庫內的總部帳號；只在記憶體，不寫檔、不印出）、K6（k6 執行檔）
# 可調整：LEVELS、REPS、DURATION、RECOVERY_VUS、RECOVERY_DURATION（空字串＝不做）、DUMP、OUT_DIR、PREFIX、SAMPLE_SEC、BASE
set -uo pipefail
cd "$(dirname "$0")/../.."
dk() { MSYS_NO_PATHCONV=1 docker "$@"; }
: "${LOAD_ACCOUNT:?}" "${LOAD_PASSWORD:?}" "${K6:?需要 k6 執行檔路徑}"
BASE="${BASE:-http://127.0.0.1:18080}"
LEVELS="${LEVELS:-10 25 50 100 200 400 1000}"
REPS="${REPS:-3}"
DURATION="${DURATION:-3m}"
RECOVERY_VUS="${RECOVERY_VUS:-10}"
RECOVERY_DURATION="${RECOVERY_DURATION-2m}"
DUMP="${DUMP:-/tmp/xp-load-baseline.dump}"
OUT_DIR="${OUT_DIR:-docs/quality/test-results/raw/load}"
PREFIX="${PREFIX:-rerun}"
SAMPLE_SEC="${SAMPLE_SEC:-30}"
PG="${XP_PG_CONTAINER:-xp-test-postgres}"
DB="${XP_DB:-app_rerun}"
DB_USER="${XP_DB_USER:-xp_test}"
case "$BASE" in http://127.0.0.1:*|http://localhost:*) ;; *) echo "只允許本機：$BASE" >&2; exit 2 ;; esac
case "$PG" in xp-test-*) ;; *) echo "只允許 xp-test 開頭的容器" >&2; exit 2 ;; esac
mkdir -p "$OUT_DIR"
RUNS="$OUT_DIR/$PREFIX-runs.jsonl"
PORT="${BASE##*:}"
BACKEND_PID=$(netstat -ano -p tcp | awk -v p=":$PORT" '$4 == "LISTENING" && substr($2, length($2) - length(p) + 1) == p { print $5; exit }')
if [ -z "$BACKEND_PID" ]; then echo "找不到在 $PORT 監聽的後端行程" >&2; exit 1; fi

# 從 k6 啟動起，每 SAMPLE_SEC 秒（固定時間點，不受單次記錄耗時影響）記錄一次，直到 k6 結束
sample() {
  local file="$1" pid="$2" i=0 t0=$SECONDS
  while kill -0 "$pid" 2>/dev/null; do
    {
      echo "=== sample $i t=$((i * SAMPLE_SEC))s at $(date -Iseconds)"
      # shellcheck disable=SC2046
      dk stats --no-stream --format '{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}' $(dk ps --format '{{.Names}}' | grep '^xp-test')
      powershell.exe -NoProfile -Command \
        "\$p = Get-Process -Id $BACKEND_PID; \$h = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average; 'backend-java pid=$BACKEND_PID cpuSeconds={0:F2} workingSetMB={1:F1} privateMB={2:F1} hostCpuLoadPct={3}' -f \$p.TotalProcessorTime.TotalSeconds, (\$p.WorkingSet64 / 1MB), (\$p.PrivateMemorySize64 / 1MB), \$h"
    } >> "$file" 2>&1
    i=$((i + 1))
    while [ $((SECONDS - t0)) -lt $((i * SAMPLE_SEC)) ]; do
      kill -0 "$pid" 2>/dev/null || break
      sleep 1
    done
  done
}

# run_one <VU> <時間> <標籤> <yes=先還原|no=不還原>
run_one() {
  local vus="$1" dur="$2" tag="$3" restore="$4"
  local out="$OUT_DIR/$PREFIX-$tag.json" stats="$OUT_DIR/$PREFIX-$tag-stats.txt" log="$OUT_DIR/$PREFIX-$tag-k6.log"
  local restored='null' code token started ended rc bills k6pid
  if [ "$restore" = yes ]; then
    restored=$(bash scripts/load/restore-baseline.sh "$DUMP") || { echo "還原失敗：$tag" >&2; return 1; }
  else
    code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/v3/api-docs")
    [ "$code" = 200 ] || { echo "後端 /v3/api-docs 回 $code" >&2; return 1; }
    restored="{\"restored\":false,\"apiDocs\":$code}"
  fi
  token=$(node scripts/load/login-token.mjs --base-url "$BASE") || { echo "登入失敗：$tag" >&2; return 1; }
  started=$(date -Iseconds)
  echo "# $PREFIX-$tag：VUS=$vus DURATION=$dur。每 ${SAMPLE_SEC} 秒記錄 docker stats（xp-test 容器；CPU% 以 Docker VM 的 8 核計，最高 800%）與主機上後端 java 行程（PID $BACKEND_PID）的累計 CPU 秒數、記憶體，以及主機整體 CPU 負載" > "$stats"
  LOAD_TEST_JWT="$token" "$K6" run -e BASE="$BASE" -e VUS="$vus" -e DURATION="$dur" -e OUT="$out" \
    scripts/load/k6-mixed.js > "$log" 2>&1 &
  k6pid=$!
  token=''
  sample "$stats" "$k6pid"
  wait "$k6pid"
  rc=$?
  ended=$(date -Iseconds)
  bills=$(dk exec "$PG" psql -U "$DB_USER" -d "$DB" -Atc 'select count(*) from bill')
  echo "{\"tag\":\"$tag\",\"vus\":$vus,\"duration\":\"$dur\",\"before\":$restored,\"k6Exit\":$rc,\"startedAt\":\"$started\",\"endedAt\":\"$ended\",\"billsAfter\":${bills:-null},\"summary\":\"$out\",\"stats\":\"$stats\",\"k6Log\":\"$log\",\"backendPid\":$BACKEND_PID}" >> "$RUNS"
  echo "$(date +%T) $tag k6Exit=$rc billsAfter=$bills $(grep -E '^\{"requests"' "$log" 2>/dev/null | tail -n 1)"
  return "$rc"
}

echo "$(date +%T) 後端 PID $BACKEND_PID；級距 $LEVELS；每級 $REPS 次、每次 $DURATION；輸出 $OUT_DIR/$PREFIX-*"
for n in $LEVELS; do
  for k in $(seq 1 "$REPS"); do
    run_one "$n" "$DURATION" "${n}vu-r${k}" yes
    rc=$?
    # 主機撐不住（k6 異常結束）時，1000 VU 改為只跑 1 次（任務書 6.2）
    if [ "$n" -ge 1000 ] && [ "$rc" -ne 0 ]; then
      echo "$(date +%T) ${n} VU 的 k6 結束碼 $rc：不再重複這一級"
      break
    fi
  done
done
if [ -n "$RECOVERY_DURATION" ]; then
  run_one "$RECOVERY_VUS" "$RECOVERY_DURATION" "recovery-${RECOVERY_VUS}vu" no
fi
echo "$(date +%T) 完成"
