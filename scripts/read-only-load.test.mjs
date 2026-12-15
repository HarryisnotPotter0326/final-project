import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./read-only-load.mjs', import.meta.url));
const fetchFixture = fileURLToPath(new URL('./read-only-load-fetch-fixture.mjs', import.meta.url));

test('requires a base URL and positive request parameters', () => {
  const missing = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /Missing --base-url/);
  const invalid = spawnSync(process.execPath,
    [script, '--base-url', 'http://localhost:8080', '--requests', '0'],
    { encoding: 'utf8' });
  assert.equal(invalid.status, 2);
  assert.match(invalid.stderr, /positive integers/);
});

test('rejects a non-local URL without explicit authorization', () => {
  const result = spawnSync(process.execPath,
    [script, '--base-url', 'https://example.com', '--requests', '1'],
    { encoding: 'utf8' });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Only localhost is allowed/);
});

test('rejects invalid dataset row counts', () => {
  const result = spawnSync(process.execPath,
    [script, '--base-url', 'http://localhost:8080', '--dataset-rows', 'many'],
    { encoding: 'utf8' });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /positive integer or unknown/);
});

test('reports machine-readable totals and latency for a local read-only endpoint', async () => {
    const child = spawn(process.execPath,
      ['--import', fetchFixture, script, '--base-url', 'http://127.0.0.1:8080', '--requests', '4',
        '--concurrency', '2', '--dataset-rows', '2000'],
      { env: { ...process.env, LOAD_TEST_JWT: 'test-token' } });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    const code = await new Promise((resolve) => child.on('close', resolve));
    assert.equal(code, 0, stderr);
    const summary = JSON.parse(stdout);
    assert.equal(summary.datasetRows, '2000');
    assert.equal(summary.concurrency, 2);
    assert.equal(summary.requests, 4);
    assert.equal(summary.success, 4);
    assert.equal(summary.failure, 0);
    assert.equal(summary.successRate, 1);
    assert.ok(summary.throughputPerSecond > 0);
    assert.ok(summary.latencyMs.p50 >= 0);
    assert.ok(summary.latencyMs.p95 >= summary.latencyMs.p50);
    assert.ok(summary.latencyMs.p99 >= summary.latencyMs.p95);
    assert.doesNotMatch(stdout, /test-token/);
});

test('does not follow redirects and excludes failed requests from performance metrics', async () => {
  const child = spawn(process.execPath,
    ['--import', fetchFixture, script, '--base-url', 'http://127.0.0.1:8080',
      '--requests', '3', '--concurrency', '10'],
    { env: { ...process.env, LOAD_TEST_JWT: 'test-token', LOAD_TEST_FIXTURE: 'mixed' } });
  let stdout = '';
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  const code = await new Promise((resolve) => child.on('close', resolve));
  assert.equal(code, 1);
  const summary = JSON.parse(stdout);
  assert.equal(summary.concurrency, 3);
  assert.equal(summary.success, 1);
  assert.equal(summary.failure, 2);
  assert.equal(summary.requests, 3);
  assert.ok(summary.throughputPerSecond > 0);
  assert.ok(Math.abs(summary.throughputPerSecond * summary.durationSeconds - 1) < 0.5);
  assert.equal(summary.latencyMs.p50, summary.latencyMs.p95);
  assert.equal(summary.latencyMs.p95, summary.latencyMs.p99);
});
