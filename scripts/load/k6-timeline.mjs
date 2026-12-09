// 《補充測試任務書》任務 D（6.3、6.5）：把 k6 的 CSV 輸出（--out csv=<檔名>，可為 .gz）整理成時間軸與錯誤分類。
// - 每 10 秒一格：請求數、2xx、各類錯誤數、p50／p95 延遲
// - 第一筆錯誤出現在第幾秒（以第一個 vus > 0 的樣本為第 0 秒）
// - 錯誤分類：伺服器端（5xx、逾時 1050、連線被拒或被重設、連線逾時）與壓測端（Windows 動態連接埠用盡、bind 失敗）
// - 代表性的錯誤訊息（數字化的本機連接埠改成 <port>；不含 Token：k6 的錯誤訊息與 URL 都不含標頭）
//
// 用法：node scripts/load/k6-timeline.mjs <k6 CSV 或 .csv.gz> <輸出 JSON>
// stdout 印一行摘要（給驅動腳本判斷是否失效、錯誤是否主要來自壓測端）。
import { createReadStream, writeFileSync } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { PassThrough } from 'node:stream';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('用法：node scripts/load/k6-timeline.mjs <csv[.gz]> <out.json>');
  process.exit(2);
}
const BUCKET = 10;
const CLIENT_SIDE = /Only one usage of each socket address|bind: |address already in use|too many open files/i;

/** 解析一行 CSV（欄位可能以雙引號包住並含逗號）。 */
function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        cur += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out;
}

/** 依錯誤碼與訊息分類一個 http_reqs 樣本。 */
function classify(status, errorCode, error) {
  if (status >= 200 && status < 300) return 'ok';
  if (error && CLIENT_SIDE.test(error)) return 'clientBind';
  if (status >= 500) return 'server5xx';
  if (status >= 400) return 'http4xx';
  if (errorCode === 1050) return 'timeout1050';
  if (errorCode === 1212 || /actively refused|connection refused/i.test(error)) return 'refused';
  if (errorCode === 1220 || /reset by peer|forcibly closed/i.test(error)) return 'reset';
  if (errorCode === 1211 || /i\/o timeout|dial.*timeout/i.test(error)) return 'dialTimeout';
  if (errorCode >= 1200 && errorCode < 1300) return 'otherTcp';
  return 'other';
}
const SERVER_SIDE = ['server5xx', 'timeout1050', 'refused', 'reset', 'dialTimeout'];

function percentile(sorted, p) {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(1));
}

const stream = createReadStream(input).pipe(input.endsWith('.gz') ? createGunzip() : new PassThrough());
const rl = createInterface({ input: stream, crlfDelay: Infinity });
let header = null;
let t0 = null;
let firstSampleTs = null;
const buckets = new Map();
const totals = {};
const messages = new Map();
let firstError = null;
let maxVus = 0;
const pendingReqs = [];

const bucketOf = (sec) => {
  const key = Math.floor(sec / BUCKET) * BUCKET;
  if (!buckets.has(key)) buckets.set(key, { t: key, requests: 0, durations: [], vus: 0, byClass: {} });
  return buckets.get(key);
};

for await (const line of rl) {
  if (!line) continue;
  if (!header) {
    header = Object.fromEntries(parseCsvLine(line).map((h, i) => [h, i]));
    continue;
  }
  const f = parseCsvLine(line);
  const metric = f[header.metric_name];
  const ts = Number(f[header.timestamp]);
  if (firstSampleTs === null) firstSampleTs = ts;
  if (metric === 'vus') {
    const v = Number(f[header.metric_value]);
    // 第 0 秒：第一個 vus > 0 的樣本與在它之前已送出的請求，取較早者
    if (t0 === null && v > 0) t0 = Math.min(ts, ...pendingReqs.map((p) => p[1]));
    if (t0 !== null) {
      const b = bucketOf(ts - t0);
      b.vus = Math.max(b.vus, v);
    }
    maxVus = Math.max(maxVus, v);
    continue;
  }
  if (metric !== 'http_reqs' && metric !== 'http_req_duration') continue;
  // setup() 的請求沒有 name 標籤（或在 vus 出現之前）：不列入時間軸
  const name = f[header.name];
  if (!['students', 'bills', 'schedule', 'create_bill'].includes(name)) continue;
  if (t0 === null) {
    pendingReqs.push([metric, ts, f]);
  } else {
    handle(metric, ts, f);
  }
}
if (t0 === null) t0 = firstSampleTs ?? 0;
for (const [metric, ts, f] of pendingReqs) handle(metric, ts, f);

function handle(metric, ts, f) {
  const sec = ts - t0;
  const b = bucketOf(sec);
  if (metric === 'http_req_duration') {
    b.durations.push(Number(f[header.metric_value]));
    return;
  }
  const status = Number(f[header.status] || 0);
  const errorCode = Number(f[header.error_code] || 0);
  const error = f[header.error] || '';
  const cls = classify(status, errorCode, error);
  b.requests++;
  b.byClass[cls] = (b.byClass[cls] ?? 0) + 1;
  totals[cls] = (totals[cls] ?? 0) + 1;
  if (cls !== 'ok') {
    if (firstError === null || sec < firstError.second) {
      firstError = { second: sec, class: cls, status, errorCode };
    }
    const normalized = (error || `HTTP ${status}`)
      .replace(/127\.0\.0\.1:(?!18080\b)\d+/g, '127.0.0.1:<port>')
      .replace(/\[::1\]:\d+/g, '[::1]:<port>')
      .slice(0, 240);
    const key = `${cls}｜${errorCode || '-'}｜${normalized}`;
    messages.set(key, (messages.get(key) ?? 0) + 1);
  }
}

const timeline = [...buckets.values()]
  .sort((a, b) => a.t - b.t)
  .map((b) => {
    const sorted = b.durations.sort((x, y) => x - y);
    return { t: b.t, vus: b.vus, requests: b.requests, ...b.byClass, p50: percentile(sorted, 50), p95: percentile(sorted, 95) };
  });
const requests = Object.values(totals).reduce((a, b) => a + b, 0);
const errors = requests - (totals.ok ?? 0);
const serverSide = SERVER_SIDE.reduce((a, k) => a + (totals[k] ?? 0), 0);
const clientSide = totals.clientBind ?? 0;
const result = {
  source: input.replace(/^.*[\\/]/, ''),
  bucketSeconds: BUCKET,
  maxVus,
  requests,
  errors,
  errorRate: requests ? Number((errors / requests).toFixed(4)) : 0,
  byClass: totals,
  serverSideErrors: serverSide,
  clientSideErrors: clientSide,
  otherErrors: errors - serverSide - clientSide,
  firstError,
  topErrorMessages: [...messages.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([key, count]) => {
      const [cls, code, message] = key.split('｜');
      return { class: cls, errorCode: code, message, count };
    }),
  timeline,
};
writeFileSync(output, JSON.stringify(result, null, 2));
console.log(
  JSON.stringify({
    requests,
    errors,
    errorRate: result.errorRate,
    serverSide,
    clientSide,
    other: result.otherErrors,
    firstErrorSec: firstError?.second ?? null,
    firstErrorClass: firstError?.class ?? null,
  }),
);
