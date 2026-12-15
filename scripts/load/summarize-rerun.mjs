#!/usr/bin/env node
// 《重跑測試任務書》任務 D 第 6.4 節：彙整 rerun-load.sh 的原始檔，每一級取 3 次的中位數與範圍。
// 輸入：<dir>/<prefix>-runs.jsonl、<prefix>-<n>vu-r<k>.json（k6 摘要）、<prefix>-<n>vu-r<k>-stats.txt（每 30 秒的資源紀錄）
// 輸出：<dir>/<prefix>-summary.json，並在終端機印出 Markdown 表格（給結果檔使用）。
// 用法：node scripts/load/summarize-rerun.mjs [--dir docs/quality/test-results/raw/load] [--prefix rerun]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const dir = arg('dir', 'docs/quality/test-results/raw/load');
const prefix = arg('prefix', 'rerun');
const CORES = Number(arg('cores', 8));
const OUTCOMES = [
  'outcome_2xx',
  'outcome_4xx',
  'outcome_5xx',
  'outcome_timeout_1050',
  'outcome_dial_121x',
  'outcome_reset_1220',
  'outcome_other_network',
];

const runs = readFileSync(path.join(dir, `${prefix}-runs.jsonl`), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

/** MiB／GiB／MB／kB 轉成 MiB */
function mib(text) {
  const m = /([\d.]+)\s*([KMG]i?B|B)/i.exec(text);
  if (!m) return null;
  const v = Number(m[1]);
  const unit = m[2].toUpperCase();
  if (unit.startsWith('G')) return v * 1024;
  if (unit.startsWith('M')) return v;
  if (unit.startsWith('K')) return v / 1024;
  return v / 1024 / 1024;
}

function parseStats(file) {
  const samples = [];
  let cur = null;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const head = /^=== sample (\d+) t=(\d+)s at (\S+)/.exec(line);
    if (head) {
      cur = { i: Number(head[1]), at: new Date(head[3]).getTime(), containers: {} };
      samples.push(cur);
      continue;
    }
    if (!cur) continue;
    const be = /^backend-java pid=\d+ cpuSeconds=([\d.]+) workingSetMB=([\d.]+) privateMB=([\d.]+) hostCpuLoadPct=([\d.]*)/.exec(line);
    if (be) {
      cur.backend = { cpuSeconds: Number(be[1]), workingSetMB: Number(be[2]), privateMB: Number(be[3]) };
      cur.hostCpu = be[4] === '' ? null : Number(be[4]);
      continue;
    }
    const parts = line.split('\t');
    if (parts.length >= 4 && parts[0].startsWith('xp-test')) {
      cur.containers[parts[0]] = { cpuPct: Number(parts[1].replace('%', '')), memMiB: mib(parts[2].split('/')[0]) };
    }
  }
  // 後端 CPU：相鄰兩次紀錄的累計 CPU 秒數差 ÷ 經過秒數（100% = 1 核）
  const backendCpu = [];
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    if (a.backend && b.backend && b.at > a.at) {
      backendCpu.push(((b.backend.cpuSeconds - a.backend.cpuSeconds) / ((b.at - a.at) / 1000)) * 100);
    }
  }
  const max = (xs) => (xs.length ? Math.max(...xs) : null);
  const pg = samples.map((s) => s.containers['xp-test-postgres']).filter(Boolean);
  const redis = samples.map((s) => s.containers['xp-test-redis']).filter(Boolean);
  return {
    samples: samples.length,
    backendCpuPeakPct: round(max(backendCpu), 1),
    backendCpuPeakHostPct: round(max(backendCpu) / CORES, 1),
    backendWorkingSetPeakMB: round(max(samples.filter((s) => s.backend).map((s) => s.backend.workingSetMB)), 1),
    backendPrivatePeakMB: round(max(samples.filter((s) => s.backend).map((s) => s.backend.privateMB)), 1),
    postgresCpuPeakPct: round(max(pg.map((c) => c.cpuPct)), 1),
    postgresMemPeakMiB: round(max(pg.map((c) => c.memMiB)), 1),
    redisCpuPeakPct: round(max(redis.map((c) => c.cpuPct)), 1),
    hostCpuPeakPct: max(samples.map((s) => s.hostCpu).filter((x) => x !== null)),
  };
}

function round(x, d = 2) {
  if (x === null || x === undefined || Number.isNaN(x)) return null;
  const f = 10 ** d;
  return Math.round(x * f) / f;
}
function median(xs) {
  const v = xs.filter((x) => x !== null && x !== undefined).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
const stat = (xs) => ({
  median: round(median(xs), 4),
  min: round(Math.min(...xs.filter((x) => x !== null)), 4),
  max: round(Math.max(...xs.filter((x) => x !== null)), 4),
  values: xs,
});

const perRun = runs.map((r) => {
  const summaryFile = path.join(dir, path.basename(r.summary));
  const statsFile = path.join(dir, path.basename(r.stats));
  const s = existsSync(summaryFile) ? JSON.parse(readFileSync(summaryFile, 'utf8')) : null;
  return {
    tag: r.tag,
    vus: r.vus,
    duration: r.duration,
    k6Exit: r.k6Exit,
    startedAt: r.startedAt,
    endedAt: r.endedAt,
    billsBefore: r.before?.bills ?? null,
    billsAfter: r.billsAfter,
    restored: r.before?.restored !== false,
    total: s?.total ?? null,
    endpoints: s?.endpoints ?? null,
    outcomes: s?.outcomes ?? null,
    resources: existsSync(statsFile) ? parseStats(statsFile) : null,
    summaryFile: path.posix.join(dir.replaceAll('\\', '/'), path.basename(r.summary)),
  };
});

const levels = {};
for (const r of perRun.filter((x) => x.restored && x.total)) {
  (levels[r.vus] ??= []).push(r);
}
const byLevel = Object.fromEntries(
  Object.entries(levels).map(([vus, rs]) => {
    const pick = (f) => stat(rs.map(f));
    return [
      vus,
      {
        runs: rs.length,
        tags: rs.map((r) => r.tag),
        requests: pick((r) => r.total.requests),
        rps: pick((r) => r.total.rps),
        p50: pick((r) => r.total.p50),
        p95: pick((r) => r.total.p95),
        p99: pick((r) => r.total.p99),
        errorRate: pick((r) => r.total.errorRate),
        outcomes: Object.fromEntries(OUTCOMES.map((o) => [o, pick((r) => r.outcomes?.[o] ?? 0)])),
        endpointsP95: Object.fromEntries(
          Object.keys(rs[0].endpoints ?? {}).map((e) => [e, pick((r) => r.endpoints[e].p95)]),
        ),
        billsBefore: pick((r) => r.billsBefore),
        billsAfter: pick((r) => r.billsAfter),
        backendCpuPeakPct: pick((r) => r.resources?.backendCpuPeakPct ?? null),
        backendWorkingSetPeakMB: pick((r) => r.resources?.backendWorkingSetPeakMB ?? null),
        postgresCpuPeakPct: pick((r) => r.resources?.postgresCpuPeakPct ?? null),
        postgresMemPeakMiB: pick((r) => r.resources?.postgresMemPeakMiB ?? null),
        hostCpuPeakPct: pick((r) => r.resources?.hostCpuPeakPct ?? null),
        k6Exit: rs.map((r) => r.k6Exit),
      },
    ];
  }),
);
const sortedLevels = Object.keys(byLevel).map(Number).sort((a, b) => a - b);
const crash = sortedLevels.find((v) => byLevel[v].errorRate.median > 0.01 || byLevel[v].p95.median > 3000) ?? null;
const recovery = perRun.find((r) => !r.restored) ?? null;

// 12/6（T-17／T-18）結果，供比較；當時每次執行之間沒有還原資料庫
const t17File = path.join(dir, 't17-t18-summary.json');
const previous = existsSync(t17File) ? JSON.parse(readFileSync(t17File, 'utf8')) : null;
const t18File = path.join(dir, 't18-stress-vus400.json');
const t18 = existsSync(t18File) ? JSON.parse(readFileSync(t18File, 'utf8')) : null;

const result = {
  generatedAt: new Date().toISOString(),
  source: { dir, prefix, runsFile: `${prefix}-runs.jsonl` },
  crashPoint: crash === null ? null : { vus: crash, rule: '錯誤率中位數 > 1% 或 p95 中位數 > 3000 ms 的第一級' },
  levels: byLevel,
  recovery,
  previous: previous
    ? {
        note: '12/6 T-17（每級 3 次的平均，次與次之間未還原資料庫）與 T-18（400 VU、2 分鐘、1 次）',
        t17: Object.fromEntries(Object.entries(previous.t17).map(([v, x]) => [v, x.total])),
        t18vus400: t18?.total ?? null,
        recovery: previous.recovery,
      }
    : null,
  runs: perRun,
};
writeFileSync(path.join(dir, `${prefix}-summary.json`), JSON.stringify(result, null, 2));

// ---- Markdown ----
const f = (x, d = 1) => (x === null || x === undefined ? '—' : Number(x).toFixed(d));
const pct = (x) => (x === null || x === undefined ? '—' : `${(x * 100).toFixed(2)}%`);
const range = (s, d = 1, fmt = (x) => f(x, d)) => `${fmt(s.median)}（${fmt(s.min)}～${fmt(s.max)}）`;
const lines = [];
lines.push('| VU | 次數 | RPS | p50 (ms) | p95 (ms) | p99 (ms) | 錯誤率 |');
lines.push('|---|---|---|---|---|---|---|');
for (const v of sortedLevels) {
  const L = byLevel[v];
  lines.push(
    `| ${v} | ${L.runs} | ${range(L.rps, 2)} | ${range(L.p50)} | ${range(L.p95)} | ${range(L.p99)} | ${range(L.errorRate, 4, pct)} |`,
  );
}
lines.push('');
lines.push('| VU | 2xx | 4xx | 5xx | 逾時 1050 | 連線失敗 121x | 連線重設 1220 | 其他網路錯誤 |');
lines.push('|---|---|---|---|---|---|---|---|');
for (const v of sortedLevels) {
  const o = byLevel[v].outcomes;
  lines.push(`| ${v} | ${OUTCOMES.map((k) => range(o[k], 0)).join(' | ')} |`);
}
lines.push('');
lines.push('| VU | 繳費單（還原後） | 繳費單（結束時） | 後端 CPU 峰值（1 核＝100%） | 後端記憶體峰值 (MB) | PostgreSQL CPU 峰值 | PostgreSQL 記憶體峰值 (MiB) | 主機 CPU 峰值 |');
lines.push('|---|---|---|---|---|---|---|---|');
for (const v of sortedLevels) {
  const L = byLevel[v];
  lines.push(
    `| ${v} | ${range(L.billsBefore, 0)} | ${range(L.billsAfter, 0)} | ${range(L.backendCpuPeakPct, 0, (x) => `${f(x, 0)}%`)} | ${range(L.backendWorkingSetPeakMB, 0)} | ${range(L.postgresCpuPeakPct, 0, (x) => `${f(x, 0)}%`)} | ${range(L.postgresMemPeakMiB, 0)} | ${range(L.hostCpuPeakPct, 0, (x) => `${f(x, 0)}%`)} |`,
  );
}
lines.push('');
lines.push('| VU | 學生列表 p95 | 繳費單列表 p95 | 課表 p95 | 開立繳費單 p95 |');
lines.push('|---|---|---|---|---|');
for (const v of sortedLevels) {
  const e = byLevel[v].endpointsP95;
  lines.push(`| ${v} | ${['students', 'bills', 'schedule', 'create_bill'].map((k) => (e[k] ? range(e[k], 0) : '—')).join(' | ')} |`);
}
lines.push('');
lines.push('| 執行 | k6 結束碼 | 請求數 | RPS | p95 (ms) | 錯誤率 | 繳費單 前→後 |');
lines.push('|---|---|---|---|---|---|---|');
for (const r of perRun) {
  lines.push(
    `| ${r.tag} | ${r.k6Exit} | ${r.total?.requests ?? '—'} | ${f(r.total?.rps, 2)} | ${f(r.total?.p95)} | ${pct(r.total?.errorRate)} | ${r.billsBefore ?? '未還原'}→${r.billsAfter} |`,
  );
}
lines.push('');
lines.push(`崩潰點：${crash === null ? '沒有任何一級超過門檻' : `${crash} VU`}`);
console.log(lines.join('\n'));
