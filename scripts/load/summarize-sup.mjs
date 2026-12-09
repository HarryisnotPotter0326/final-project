#!/usr/bin/env node
// 《補充測試任務書》任務 D（6.3～6.5）：彙整 sup-breakpoint.sh 的原始檔，產生每一級的表格與失效點說明的數字。
// 輸入：<dir>/<prefix>-runs.jsonl，以及每一次的 <tag>.json（k6 摘要）、<tag>-stats.txt（每 30 秒資源紀錄）、<tag>-timeline.json
// 輸出：<dir>/<prefix>-summary.json，並在終端機印出 Markdown 表格（給結果檔使用）。所有數字都可回溯到 raw/ 的原始檔。
// 用法：node scripts/load/summarize-sup.mjs [--dir docs/quality/test-results/raw/load] [--prefix sup] [--cores 8]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const dir = arg('dir', 'docs/quality/test-results/raw/load');
const prefix = arg('prefix', 'sup');
const CORES = Number(arg('cores', 8));

const runs = readFileSync(path.join(dir, `${prefix}-runs.jsonl`), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

const kv = (line) => Object.fromEntries([...line.matchAll(/(\w+)=([^\s]+)/g)].map((m) => [m[1], m[2]]));
const num = (v) => (v === undefined || v === 'NA' || Number.isNaN(Number(v)) ? null : Number(v));
const max = (xs) => (xs.filter((x) => x !== null).length ? Math.max(...xs.filter((x) => x !== null)) : null);
const min = (xs) => (xs.filter((x) => x !== null).length ? Math.min(...xs.filter((x) => x !== null)) : null);
const r1 = (x) => (x === null ? null : Math.round(x * 10) / 10);

/** 解析 stats 檔：每個 sample 的 docker stats、後端／k6 行程、主機、TCP、Actuator。 */
function parseStats(file) {
  const samples = [];
  let cur = null;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const head = /^=== sample (\d+) t=(\d+)s at (\S+)/.exec(line);
    if (head) {
      cur = { t: Number(head[2]), at: new Date(head[3]).getTime(), containers: {} };
      samples.push(cur);
      continue;
    }
    if (!cur) continue;
    if (line.startsWith('backend-java ')) cur.backend = kv(line);
    else if (line.startsWith('k6 ')) cur.k6 = kv(line);
    else if (line.startsWith('host ')) cur.host = kv(line);
    else if (line.startsWith('tcp ')) cur.tcp = kv(line);
    else if (line.startsWith('actuator ')) cur.actuator = kv(line);
    else if (line.startsWith('xp-test-')) {
      const [name, cpu, mem] = line.split('\t');
      cur.containers[name] = { cpu: Number(String(cpu).replace('%', '')), mem: String(mem ?? '').split(' / ')[0] };
    }
  }
  return samples;
}

/** 行程 CPU 使用率（% of 全部核心）：相鄰兩個 sample 的累計 CPU 秒數差 ÷ 經過秒數 ÷ 核心數。 */
function cpuPeak(samples, key) {
  const pcts = [];
  for (let i = 1; i < samples.length; i++) {
    const a = num(samples[i - 1][key]?.cpuSeconds);
    const b = num(samples[i][key]?.cpuSeconds);
    const dt = (samples[i].at - samples[i - 1].at) / 1000;
    if (a !== null && b !== null && dt > 0 && b >= a) pcts.push(((b - a) / dt / CORES) * 100);
  }
  return { peak: r1(max(pcts)), avg: pcts.length ? r1(pcts.reduce((x, y) => x + y, 0) / pcts.length) : null };
}

const rows = runs.map((r) => {
  const summary = existsSync(r.summary) ? JSON.parse(readFileSync(r.summary, 'utf8')) : null;
  const timeline = existsSync(r.timelineFile) ? JSON.parse(readFileSync(r.timelineFile, 'utf8')) : null;
  const samples = existsSync(r.stats) ? parseStats(r.stats) : [];
  const act = (k) => max(samples.map((s) => num(s.actuator?.[k])));
  const k6cpu = cpuPeak(samples, 'k6');
  const becpu = cpuPeak(samples, 'backend');
  return {
    tag: r.tag,
    vus: r.vus,
    duration: r.duration,
    startedAt: r.startedAt,
    endedAt: r.endedAt,
    restoreAttempts: r.before?.attempts ?? null,
    k6Exit: r.k6Exit,
    requests: summary?.total.requests ?? null,
    rps: summary?.total.rps ?? null,
    errorRate: summary?.total.errorRate ?? null,
    p50: summary?.total.p50 ?? null,
    p95: summary?.total.p95 ?? null,
    p99: summary?.total.p99 ?? null,
    outcomes: summary?.outcomes ?? null,
    byClass: timeline?.byClass ?? null,
    serverSide: timeline?.serverSideErrors ?? null,
    clientSide: timeline?.clientSideErrors ?? null,
    otherErrors: timeline?.otherErrors ?? null,
    firstError: timeline?.firstError ?? null,
    lastErrorBucket: timeline ? (timeline.timeline.filter((b) => b.requests > (b.ok ?? 0)).at(-1)?.t ?? null) : null,
    topErrorMessages: timeline?.topErrorMessages ?? [],
    backendAlive: r.backendAlive,
    apiDocsFirstAfter: r.apiDocsFirstAfter,
    apiDocsOkAfterSec: r.apiDocsOkAfterSec,
    billsAfter: r.billsAfter,
    timeWait: r.timeWait,
    k6: {
      cpuPeakPct: k6cpu.peak,
      cpuAvgPct: k6cpu.avg,
      workingSetPeakMB: r1(max(samples.map((s) => num(s.k6?.workingSetMB)))),
      privatePeakMB: r1(max(samples.map((s) => num(s.k6?.privateMB)))),
    },
    backend: {
      cpuPeakPct: becpu.peak,
      workingSetPeakMB: r1(max(samples.map((s) => num(s.backend?.workingSetMB)))),
    },
    host: {
      cpuLoadPeakPct: max(samples.map((s) => num(s.host?.cpuLoadPct))),
      freeMemMinMB: min(samples.map((s) => num(s.host?.freeMemMB))),
    },
    postgresCpuPeakPct: max(samples.map((s) => num(s.containers['xp-test-postgres']?.cpu))),
    tcp: {
      clientEstablishedPeak: max(samples.map((s) => num(s.tcp?.clientEstablished))),
      timeWaitPeak: max(samples.map((s) => num(s.tcp?.timeWait))),
      synSentPeak: max(samples.map((s) => num(s.tcp?.synSent))),
    },
    actuator: {
      requestsActivePeak: act('requestsActive'),
      hikariActivePeak: act('hikariActive'),
      hikariPendingPeak: act('hikariPending'),
      hikariMax: act('hikariMax'),
      hikariTimeoutsEnd: num(samples.at(-1)?.actuator?.hikariTimeouts),
      threadsLivePeak: act('threadsLive'),
      heapUsedPeakMB: r1(act('heapUsedMB')),
      heapMaxMB: r1(act('heapMaxMB')),
      processCpuPeak: act('processCpu'),
    },
    samples: samples.length,
  };
});

writeFileSync(path.join(dir, `${prefix}-summary.json`), JSON.stringify({ generatedFrom: `${prefix}-runs.jsonl`, cores: CORES, rows }, null, 2));

const s = (x) => (x === null || x === undefined ? '—' : String(x));
const pct = (x) => (x === null || x === undefined ? '—' : `${(x * 100).toFixed(2)}%`);
const sec = (ms) => (ms === null || ms === undefined ? '—' : (ms / 1000).toFixed(1));
console.log('| 次 | VU | 請求數 | RPS | 錯誤率 | 伺服器端／壓測端／其他 | 第一筆錯誤（秒、類別） | p50 / p95 / p99（秒） | 後端存活 | api-docs 200（結束後秒數） |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) {
  console.log(
    `| ${r.tag} | ${r.vus} | ${s(r.requests)} | ${s(r.rps)} | ${pct(r.errorRate)} | ${s(r.serverSide)}／${s(r.clientSide)}／${s(r.otherErrors)} | ` +
      `${r.firstError ? `${r.firstError.second}、${r.firstError.class}` : '—'} | ${sec(r.p50)} / ${sec(r.p95)} / ${sec(r.p99)} | ` +
      `${r.backendAlive ? '是' : '否'} | ${s(r.apiDocsOkAfterSec)} |`,
  );
}
console.log('');
console.log('| 次 | k6 CPU 峰值／平均（% of 8 核） | k6 記憶體峰值（MB） | 後端 CPU 峰值 | 後端記憶體峰值（MB） | 主機 CPU 峰值 | 主機可用記憶體最低（MB） | PostgreSQL CPU 峰值（% of 800） | 處理中請求峰值 | Hikari active／pending 峰值 | Hikari 逾時累計 | JVM 執行緒峰值 | Heap 峰值（MB） |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) {
  console.log(
    `| ${r.tag} | ${s(r.k6.cpuPeakPct)}／${s(r.k6.cpuAvgPct)} | ${s(r.k6.workingSetPeakMB)} | ${s(r.backend.cpuPeakPct)} | ${s(r.backend.workingSetPeakMB)} | ` +
      `${s(r.host.cpuLoadPeakPct)} | ${s(r.host.freeMemMinMB)} | ${s(r.postgresCpuPeakPct)} | ${s(r.actuator.requestsActivePeak)} | ` +
      `${s(r.actuator.hikariActivePeak)}／${s(r.actuator.hikariPendingPeak)} | ${s(r.actuator.hikariTimeoutsEnd)} | ${s(r.actuator.threadsLivePeak)} | ${s(r.actuator.heapUsedPeakMB)} |`,
  );
}
