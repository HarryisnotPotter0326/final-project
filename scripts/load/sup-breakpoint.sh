#!/usr/bin/env bash
# 《補充測試任務書》任務 D：從 1000 VU 往上加，找出失效點（第 6 節）。
#
# 每一次執行（與《重跑測試任務書》6.2 相同，另加第 6.3 節的紀錄）：
#   0. 等本機 TIME_WAIT 連線降到 TW_MAX 以下（最多 TW_WAIT_MAX 秒），避免上一級留下的連線佔用動態連接埠，
#      讓下一級一開始就因壓測端連接埠不足而出錯（等待的時間與前後筆數寫入 runs.jsonl）
#   1～3. 先等後端處理完上一級殘留的請求（Actuator：處理中請求 ≤ 1、HikariCP 使用中 0，最多 IDLE_WAIT_MAX 秒），
#      再以 scripts/load/restore-baseline.sh 還原基準 → Redis FLUSHDB → 確認 /v3/api-docs 回 200。
#      後端仍在處理時還原會與它的查詢互鎖（deadlock），所以先等；還原失敗時等 30 秒重試，最多 3 次。
#   4. 重新登入取得 JWT（只放在 k6 與取樣程式的環境變數）
#   5. k6 run scripts/load/k6-mixed.js（腳本不修改；逾時 60 秒、思考 1 秒維持不變），另以 --out csv 記錄每個請求，
#      CSV 存在 RAW_DIR（工作暫存目錄，檔案大，不放進 repo），結束後整理成 <PREFIX>-<tag>-timeline.json
#   6. 每 SAMPLE_SEC 秒記錄：docker stats（xp-test 容器）、後端與 k6 行程的累計 CPU 秒數與記憶體、主機 CPU 與可用記憶體、
#      本機 TCP 連線狀態（:18080 的 ESTABLISHED、全部 TIME_WAIT）、Actuator（處理中請求、HikariCP、JVM）
#   7. 結束後確認：後端行程是否還在；每 10 秒呼叫 /v3/api-docs（每次 30 秒逾時），記錄 k6 結束後第幾秒回 200
#      （最多等 API_WAIT_MAX 秒）；繳費單筆數
#
# 失效（第 6.1 節）：錯誤率 > 5%，或後端行程結束，或 k6 結束後 API_WAIT_MAX 秒內 /v3/api-docs 都不回 200。
# 何時停（第 6.2 節）：
#   - 某一級失效：錯誤主要來自壓測端（Windows 動態連接埠用盡、bind 失敗）→ 不算失效點，結束碼 3，停下來問人
#   - 後端行程結束 → 結束碼 4（需要人工重啟，再補做重複與恢復測試）
#   - 伺服器端失效 → 同一級再跑 2 次（共 3 次）；之後後端仍在且 api-docs 回 200 → 再往上跑一級，然後停
#   - 跑完 LEVELS 仍未失效 → 結束碼 5，停下來回報（不做恢復測試）
# 恢復測試（第 6.4 節）：最高一級結束後不還原，RECOVERY_VUS VU 跑 RECOVERY_DURATION。
# 補跑模式：ONLY_TAGS="4000vu-r2 4000vu-r3" 只跑指定的次數（每次都先還原基準），不做失效後的加跑與恢復測試；
#   輸出檔已存在時拒絕執行，不覆寫。
#
# 必要環境變數：LOAD_ACCOUNT、LOAD_PASSWORD（基準資料庫內的總部帳號；只在記憶體）、K6、RAW_DIR
set -uo pipefail
cd "$(dirname "$0")/../.."
dk() { MSYS_NO_PATHCONV=1 docker "$@"; }
: "${LOAD_ACCOUNT:?}" "${LOAD_PASSWORD:?}" "${K6:?需要 k6 執行檔路徑}" "${RAW_DIR:?需要放 k6 CSV 的工作目錄}"
BASE="${BASE:-http://127.0.0.1:18080}"
MGMT="${MGMT:-http://127.0.0.1:18081}"
LEVELS="${LEVELS:-1000 1500 2000 3000 4000 5000 6000 8000 10000}"
DURATION="${DURATION:-3m}"
RECOVERY_VUS="${RECOVERY_VUS:-10}"
RECOVERY_DURATION="${RECOVERY_DURATION-2m}"
DUMP="${DUMP:-/tmp/xp-sup-load-baseline.dump}"
OUT_DIR="${OUT_DIR:-docs/quality/test-results/raw/load}"
PREFIX="${PREFIX:-sup}"
SAMPLE_SEC="${SAMPLE_SEC:-30}"
ERROR_LIMIT="${ERROR_LIMIT:-0.05}"
TW_MAX="${TW_MAX:-1000}"
TW_WAIT_MAX="${TW_WAIT_MAX:-300}"
IDLE_WAIT_MAX="${IDLE_WAIT_MAX:-300}"
API_WAIT_MAX="${API_WAIT_MAX:-180}"
PG="${XP_PG_CONTAINER:-xp-test-postgres}"
export XP_DB="${XP_DB:-app_sup_load}"
DB_USER="${XP_DB_USER:-xp_test}"
case "$BASE$MGMT" in http://127.0.0.1:*http://127.0.0.1:*) ;; *) echo "只允許本機：$BASE $MGMT" >&2; exit 2 ;; esac
case "$PG" in xp-test-*) ;; *) echo "只允許 xp-test 開頭的容器" >&2; exit 2 ;; esac
mkdir -p "$OUT_DIR" "$RAW_DIR"
RUNS="$OUT_DIR/$PREFIX-runs.jsonl"
PORT="${BASE##*:}"
BACKEND_PID=$(netstat -ano -p tcp | awk -v p=":$PORT" '$4 == "LISTENING" && substr($2, length($2) - length(p) + 1) == p { print $5; exit }')
if [ -z "$BACKEND_PID" ]; then echo "找不到在 $PORT 監聽的後端行程" >&2; exit 1; fi

alive() { tasklist //FI "PID eq $1" //NH 2>/dev/null | grep -q " $1 "; }
# 等後端處理完殘留的請求，印出「等待秒數 處理中請求 HikariCP使用中」；還沒有 Token（第一次執行）時不等
wait_idle() {
  local waited=0 line active='' hikari=''
  if [ -z "${ACT_TOKEN:-}" ]; then echo "0 NA NA"; return; fi
  while :; do
    line=$(ACTUATOR_JWT="$ACT_TOKEN" node scripts/load/sample-actuator.mjs --base-url "$MGMT" 2>/dev/null)
    case "$line" in *http401*) echo "$waited tokenExpired tokenExpired"; return ;; esac
    active=$(sed -n 's/.*requestsActive=\([^ ]*\).*/\1/p' <<< "$line")
    hikari=$(sed -n 's/.*hikariActive=\([^ ]*\).*/\1/p' <<< "$line")
    if [ "${active%.*}" -le 1 ] 2>/dev/null && [ "${hikari%.*}" -eq 0 ] 2>/dev/null; then break; fi
    [ "$waited" -ge "$IDLE_WAIT_MAX" ] && break
    sleep 5
    waited=$((waited + 5))
  done
  echo "$waited ${active:-NA} ${hikari:-NA}"
}
time_wait() { netstat -ano -p tcp | awk '$4 == "TIME_WAIT" { n++ } END { print n + 0 }'; }

# 從 k6 啟動起，每 SAMPLE_SEC 秒（固定時間點）記錄一次，直到 k6 結束
sample() {
  local file="$1" pid="$2" k6win="$3" i=0 t0=$SECONDS
  while kill -0 "$pid" 2>/dev/null; do
    {
      echo "=== sample $i t=$((i * SAMPLE_SEC))s at $(date -Iseconds)"
      # shellcheck disable=SC2046
      dk stats --no-stream --format '{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}' $(dk ps --format '{{.Names}}' | grep '^xp-test')
      powershell.exe -NoProfile -Command "
        \$fmt = '{0} pid={1} cpuSeconds={2:F2} workingSetMB={3:F1} privateMB={4:F1}';
        foreach (\$x in @(@('backend-java', $BACKEND_PID), @('k6', $k6win))) {
          \$p = if ([int]\$x[1] -gt 0) { Get-Process -Id \$x[1] -ErrorAction SilentlyContinue } else { \$null };
          if (\$p) { \$fmt -f \$x[0], \$x[1], \$p.TotalProcessorTime.TotalSeconds, (\$p.WorkingSet64 / 1MB), (\$p.PrivateMemorySize64 / 1MB) }
          else { '{0} pid={1} gone' -f \$x[0], \$x[1] }
        };
        \$h = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average;
        \$os = Get-CimInstance Win32_OperatingSystem;
        'host cpuLoadPct={0} freeMemMB={1:F0}' -f \$h, (\$os.FreePhysicalMemory / 1KB)"
      netstat -ano -p tcp | awk -v p=":$PORT" '
        $4 == "ESTABLISHED" && substr($3, length($3) - length(p) + 1) == p { c++ }
        $4 == "ESTABLISHED" && substr($2, length($2) - length(p) + 1) == p { s++ }
        $4 == "TIME_WAIT" { tw++ }
        $4 == "SYN_SENT" { syn++ }
        END { printf "tcp clientEstablished=%d serverEstablished=%d timeWait=%d synSent=%d\n", c, s, tw, syn }'
      ACTUATOR_JWT="$ACT_TOKEN" node scripts/load/sample-actuator.mjs --base-url "$MGMT"
    } >> "$file" 2>&1
    i=$((i + 1))
    while [ $((SECONDS - t0)) -lt $((i * SAMPLE_SEC)) ]; do
      kill -0 "$pid" 2>/dev/null || break
      sleep 1
    done
  done
}

LAST_FAILED=no LAST_CLASS=none LAST_ALIVE=yes LAST_API=200
# run_one <VU> <時間> <標籤> <yes=先還原|no=不還原>
run_one() {
  local vus="$1" dur="$2" tag="$3" restore="$4"
  local out="$OUT_DIR/$PREFIX-$tag.json" stats="$OUT_DIR/$PREFIX-$tag-stats.txt" log="$OUT_DIR/$PREFIX-$tag-k6.log"
  local csv="$RAW_DIR/$PREFIX-$tag.csv.gz" tl="$OUT_DIR/$PREFIX-$tag-timeline.json"
  local restored='null' code token started ended rc bills k6pid k6win tw0 tw1 waited=0 alive_after api1='' api_ok='null' tlsum
  local attempt idle_s idle_a idle_h idle_json='null' t_end
  tw0=$(time_wait)
  if [ "$restore" = yes ]; then
    while [ "$(time_wait)" -ge "$TW_MAX" ] && [ "$waited" -lt "$TW_WAIT_MAX" ]; do sleep 5; waited=$((waited + 5)); done
    for attempt in 1 2 3; do
      read -r idle_s idle_a idle_h <<< "$(wait_idle)"
      idle_json="{\"waitedSec\":$idle_s,\"requestsActive\":\"$idle_a\",\"hikariActive\":\"$idle_h\"}"
      if restored=$(bash scripts/load/restore-baseline.sh "$DUMP" 2>>"$OUT_DIR/$PREFIX-restore-errors.log"); then break; fi
      echo "$(date -Iseconds) $tag 還原失敗（第 $attempt 次），30 秒後重試" | tee -a "$OUT_DIR/$PREFIX-restore-errors.log" >&2
      restored=''
      sleep 30
    done
    [ -n "$restored" ] || { echo "還原失敗：$tag" >&2; return 1; }
    restored="${restored%\}},\"attempts\":$attempt,\"idleBeforeRestore\":$idle_json}"
  else
    code=$(curl -s -m 30 -o /dev/null -w '%{http_code}' "$BASE/v3/api-docs")
    [ "$code" = 200 ] || { echo "後端 /v3/api-docs 回 $code" >&2; return 1; }
    restored="{\"restored\":false,\"apiDocs\":$code}"
  fi
  tw1=$(time_wait)
  token=$(node scripts/load/login-token.mjs --base-url "$BASE") || { echo "登入失敗：$tag" >&2; return 1; }
  ACT_TOKEN="$token"
  started=$(date -Iseconds)
  echo "# $PREFIX-$tag：VUS=$vus DURATION=$dur。每 ${SAMPLE_SEC} 秒記錄 docker stats（xp-test 容器；CPU% 以 Docker VM 的 8 核計，最高 800%）、主機上後端 java（PID $BACKEND_PID）與 k6 行程的累計 CPU 秒數與記憶體、主機 CPU 與可用記憶體、TCP 連線狀態、Actuator 指標" > "$stats"
  LOAD_TEST_JWT="$token" "$K6" run --out "csv=$csv" -e BASE="$BASE" -e VUS="$vus" -e DURATION="$dur" -e OUT="$out" \
    scripts/load/k6-mixed.js > "$log" 2>&1 &
  k6pid=$!
  token=''
  k6win=$(cat "/proc/$k6pid/winpid" 2>/dev/null || echo 0)
  sample "$stats" "$k6pid" "$k6win"
  wait "$k6pid"
  rc=$?
  ended=$(date -Iseconds)
  t_end=$SECONDS
  if alive "$BACKEND_PID"; then alive_after=true; else alive_after=false; fi
  # ACT_TOKEN 留給下一次執行「等後端閒置」用（只在記憶體；Access Token 15 分鐘到期）
  while [ "$alive_after" = true ]; do
    code=$(curl -s -m 30 -o /dev/null -w '%{http_code}' "$BASE/v3/api-docs")
    # curl 沒有收到回應時輸出 000：轉成數字 0，避免 runs.jsonl 出現不合法的 JSON（4000vu-r1 曾發生）
    [ -n "$api1" ] || api1=$((10#${code:-0}))
    if [ "$code" = 200 ]; then api_ok=$((SECONDS - t_end)); break; fi
    [ $((SECONDS - t_end)) -ge "$API_WAIT_MAX" ] && break
    sleep 10
  done
  bills=$(dk exec "$PG" psql -U "$DB_USER" -d "$XP_DB" -Atc 'select count(*) from bill' 2>/dev/null)
  tlsum=$(node scripts/load/k6-timeline.mjs "$csv" "$tl" 2>/dev/null) || tlsum='null'
  [ -n "$tlsum" ] || tlsum='null'
  echo "{\"tag\":\"$tag\",\"vus\":$vus,\"duration\":\"$dur\",\"before\":$restored,\"timeWait\":{\"atStart\":$tw0,\"beforeK6\":$tw1,\"waitedSec\":$waited},\"k6Exit\":$rc,\"startedAt\":\"$started\",\"endedAt\":\"$ended\",\"backendAlive\":$alive_after,\"apiDocsFirstAfter\":${api1:-0},\"apiDocsOkAfterSec\":$api_ok,\"billsAfter\":${bills:-null},\"timeline\":$tlsum,\"summary\":\"$out\",\"stats\":\"$stats\",\"k6Log\":\"$log\",\"timelineFile\":\"$tl\",\"backendPid\":$BACKEND_PID,\"k6Pid\":$k6win}" >> "$RUNS"

  # 判斷是否失效與錯誤來源
  local verdict
  verdict=$(node -e '
    const [line, limit] = [process.argv[1], Number(process.argv[2])];
    const r = JSON.parse(line);
    const fs = require("fs");
    let errorRate = r.timeline?.errorRate ?? null;
    try { errorRate = JSON.parse(fs.readFileSync(r.summary, "utf8")).total.errorRate; } catch {}
    const failed = (errorRate ?? 0) > limit || !r.backendAlive || r.apiDocsOkAfterSec === null;
    const t = r.timeline || {};
    const cls = !r.backendAlive ? "backend-dead" : (t.clientSide ?? 0) > (t.serverSide ?? 0) ? "client" : "server";
    console.log(`${failed ? "yes" : "no"} ${failed ? cls : "none"} ${errorRate}`);
  ' "$(tail -n 1 "$RUNS")" "$ERROR_LIMIT")
  read -r LAST_FAILED LAST_CLASS _rate <<< "$verdict"
  LAST_ALIVE=$alive_after
  if [ "$api_ok" != null ]; then LAST_API=200; else LAST_API="${api1:-0}"; fi
  echo "$(date +%T) $tag k6Exit=$rc alive=$alive_after apiDocs=first:${api1:-none},okAfter:${api_ok}s billsAfter=$bills failed=$LAST_FAILED($LAST_CLASS) errorRate=$_rate tw=$tw0→$tw1(waited ${waited}s) $(grep -E '^\{"requests"' "$log" 2>/dev/null | tail -n 1) timeline=$tlsum"
  return 0
}

echo "$(date +%T) 後端 PID $BACKEND_PID；資料庫 $XP_DB；級距 $LEVELS；每次 $DURATION；失效門檻：錯誤率 > $ERROR_LIMIT、後端行程結束、api-docs 不是 200；輸出 $OUT_DIR/$PREFIX-*"
if [ -n "${ONLY_TAGS:-}" ]; then
  for tag in $ONLY_TAGS; do
    case "$tag" in [0-9]*vu-r[0-9]*) ;; *) echo "標籤格式應為 <n>vu-r<k>：$tag" >&2; exit 2 ;; esac
    if [ -e "$OUT_DIR/$PREFIX-$tag.json" ]; then echo "已存在，不覆寫：$OUT_DIR/$PREFIX-$tag.json" >&2; exit 2; fi
  done
  echo "$(date +%T) 補跑模式：$ONLY_TAGS（每次先還原 $DUMP；不做恢復測試）"
  for tag in $ONLY_TAGS; do
    run_one "${tag%%vu-*}" "$DURATION" "$tag" yes || exit 1
    if [ "$LAST_ALIVE" != true ]; then echo "$(date +%T) $tag 後端行程結束：需要人工重啟"; exit 4; fi
  done
  echo "$(date +%T) 補跑完成：$ONLY_TAGS"
  exit 0
fi
set -- $LEVELS
failure_level=''
while [ $# -gt 0 ]; do
  n="$1"; shift
  run_one "$n" "$DURATION" "${n}vu-r1" yes || exit 1
  [ "$LAST_FAILED" = yes ] || continue
  case "$LAST_CLASS" in
    client) echo "$(date +%T) ${n} VU 失效，但錯誤主要來自壓測端：不算失效點，停下來問人"; exit 3 ;;
    backend-dead) echo "$(date +%T) ${n} VU 後端行程結束：需要人工重啟後補做"; exit 4 ;;
  esac
  failure_level="$n"
  echo "$(date +%T) ${n} VU 達到失效條件（伺服器端）：同一級再跑 2 次"
  for k in 2 3; do
    run_one "$n" "$DURATION" "${n}vu-r${k}" yes || exit 1
    if [ "$LAST_ALIVE" != true ]; then echo "$(date +%T) ${n}vu-r${k} 後端行程結束：需要人工重啟後補做"; exit 4; fi
  done
  if [ $# -gt 0 ] && [ "$LAST_ALIVE" = true ] && [ "$LAST_API" = 200 ]; then
    echo "$(date +%T) 主機與後端仍穩定：再往上跑一級（$1 VU）觀察崩潰型態"
    run_one "$1" "$DURATION" "${1}vu-r1" yes || exit 1
    if [ "$LAST_ALIVE" != true ]; then echo "$(date +%T) ${1} VU 後端行程結束：需要人工重啟後補做恢復測試"; exit 4; fi
  fi
  break
done
if [ -z "$failure_level" ]; then
  echo "$(date +%T) 跑到最後一級仍未失效：停下來回報主機資源狀況，由人決定是否再往上加"
  exit 5
fi
if [ -n "$RECOVERY_DURATION" ]; then
  run_one "$RECOVERY_VUS" "$RECOVERY_DURATION" "recovery-${RECOVERY_VUS}vu" no || exit 1
fi
echo "$(date +%T) 完成；失效點 ${failure_level} VU"
