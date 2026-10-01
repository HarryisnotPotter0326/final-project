#!/usr/bin/env node
import { performance } from 'node:perf_hooks';

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? fallback : process.argv[index + 1];
}

function fail(message) {
  console.error(message);
  process.exit(2);
}

const base = option('base-url');
const tokenEnv = option('token-env', 'LOAD_TEST_JWT');
const count = Number(option('requests', '100'));
const concurrency = Number(option('concurrency', '5'));
const datasetRows = option('dataset-rows', 'unknown');
const allowedHost = option('allow-host');
if (!base) fail('Missing --base-url');
let url;
try { url = new URL(base); } catch { fail('Invalid --base-url'); }
const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname);
if (!['http:', 'https:'].includes(url.protocol) || (!local && url.hostname !== allowedHost)) {
  fail('Only localhost is allowed unless --allow-host explicitly names an authorized test host');
}
if (!local && url.protocol !== 'https:') fail('Remote test hosts require HTTPS');
if (!Number.isSafeInteger(count) || count < 1 || !Number.isSafeInteger(concurrency) || concurrency < 1) {
  fail('--requests and --concurrency must be positive integers');
}
if (datasetRows !== 'unknown' && (!/^[1-9]\d*$/.test(datasetRows) || !Number.isSafeInteger(Number(datasetRows)))) {
  fail('--dataset-rows must be a positive integer or unknown');
}
const token = process.env[tokenEnv];
if (!token) fail(`Missing test JWT in environment variable ${tokenEnv}`);
const endpoint = new URL('/api/course?page=0&size=10', url);
const timings = [];
const workers = Math.min(count, concurrency);
let next = 0;
let success = 0;
let failure = 0;
const started = performance.now();
await Promise.all(Array.from({ length: workers }, async () => {
  while (next < count) {
    next++;
    const start = performance.now();
    try {
      const response = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${token}` },
        redirect: 'manual',
        signal: AbortSignal.timeout(30000),
      });
      await response.arrayBuffer();
      if (response.ok) {
        success++;
        timings.push(performance.now() - start);
      } else failure++;
    } catch {
      failure++;
    }
  }
}));
const elapsedSeconds = (performance.now() - started) / 1000;
timings.sort((a, b) => a - b);
const percentile = (p) => timings.length
  ? Number(timings[Math.ceil(p * timings.length) - 1].toFixed(2)) : null;
console.log(JSON.stringify({
  scenario: 'GET /api/course?page=0&size=10',
  environment: `${url.protocol}//${url.host}`,
  datasetRows,
  concurrency: workers, requests: count, success, failure,
  successRate: Number((success / count).toFixed(4)),
  throughputPerSecond: Number((success / elapsedSeconds).toFixed(2)),
  durationSeconds: Number(elapsedSeconds.toFixed(2)),
  latencyMs: { p50: percentile(0.5), p95: percentile(0.95), p99: percentile(0.99) },
}, null, 2));
if (failure) process.exitCode = 1;
