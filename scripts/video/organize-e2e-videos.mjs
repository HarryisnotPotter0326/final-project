#!/usr/bin/env node
// 《重跑測試任務書》任務 C：把 playwright.video.config.ts 錄到的 E2E 影片整理到 docs/quality/test-results/videos/ch3/，
// 依 F 第 3 章情境 A～F 命名，並寫出清單 docs/quality/test-results/raw/videos-ch3.json。
//
// 用法（專案根目錄）：node scripts/video/organize-e2e-videos.mjs
// - 每個 test 的影片取自 e2e/.artifacts/video-results.json 的 video 附件。
// - 測試自己以 browser.newContext() 建立的 context（E2E-05 的分部與總部）錄在 e2e/.artifacts/video-raw/，
//   依建立時間先後對應 RAW_ROLES 的角色順序（E2E-05 先建分部、再建總部）。
// - 純 API 的測試（沒有開瀏覽器）沒有影片；略過的測試也沒有影片。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const RESULTS = 'e2e/.artifacts/video-results.json';
const RAW_DIR = 'e2e/.artifacts/video-raw';
const OUT = 'docs/quality/test-results/videos/ch3';
const MANIFEST = 'docs/quality/test-results/raw/videos-ch3.json';

const SCENARIO = {
  'e2e-01-auth.e2e.ts': 'A',
  'e2e-08-master-data.e2e.ts': 'A',
  'e2e-02-student-bill.e2e.ts': 'B',
  'e2e-03-course.e2e.ts': 'C',
  'e2e-04-template.e2e.ts': 'C',
  'e2e-05-notification.e2e.ts': 'D',
  'e2e-06-raise-rule-wage.e2e.ts': 'E',
  'e2e-07-semester-transfer.e2e.ts': 'E',
  'e2e-09-statistics.e2e.ts': 'E',
  'e2e-10-access-control.e2e.ts': 'F',
};
const RAW_ROLES = { 'e2e-05-notification.e2e.ts': ['branch', 'hq'] };

const report = JSON.parse(fs.readFileSync(RESULTS, 'utf8'));
const tests = [];
const walk = (suite, file) => {
  for (const s of suite.suites ?? []) walk(s, s.file ?? file);
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests) {
      for (const r of t.results) {
        tests.push({
          spec: spec.file ?? file,
          title: spec.title,
          line: spec.line,
          status: r.status,
          durationMs: r.duration,
          videos: (r.attachments ?? []).filter((a) => a.name === 'video').map((a) => a.path),
        });
      }
    }
  }
};
for (const s of report.suites) walk(s, s.file);

const rawVideos = fs.existsSync(RAW_DIR)
  ? fs
      .readdirSync(RAW_DIR)
      .filter((f) => f.endsWith('.webm'))
      .map((f) => path.join(RAW_DIR, f))
      .sort((a, b) => fs.statSync(a).birthtimeMs - fs.statSync(b).birthtimeMs)
  : [];

fs.mkdirSync(OUT, { recursive: true });
const entries = [];
const bySpec = new Map();
for (const t of tests) {
  if (!SCENARIO[t.spec]) continue;
  bySpec.set(t.spec, [...(bySpec.get(t.spec) ?? []), t]);
}
for (const [spec, list] of bySpec) {
  const [, num, slug] = spec.match(/^e2e-(\d+)-(.+)\.e2e\.ts$/);
  const base = `E2E-${SCENARIO[spec]}-${num}-${slug}`;
  const withVideo = list.filter((t) => t.videos.length || RAW_ROLES[spec]);
  withVideo.forEach((t, i) => {
    const suffix = withVideo.length > 1 ? `-${i + 1}` : '';
    const sources = t.videos.length
      ? t.videos.map((v) => ({ v, role: '' }))
      : RAW_ROLES[spec].map((role, k) => ({ v: rawVideos[k], role }));
    for (const { v, role } of sources) {
      if (!v) continue;
      const file = path.posix.join(OUT, `${base}${suffix}${role ? '-' + role : ''}.webm`);
      fs.copyFileSync(v, file);
      entries.push({ scenario: SCENARIO[spec], spec, title: t.title, status: t.status, durationMs: t.durationMs, file, role: role || undefined });
    }
  });
  for (const t of list.filter((x) => !withVideo.includes(x))) {
    entries.push({
      scenario: SCENARIO[spec], spec, title: t.title, status: t.status, durationMs: t.durationMs, file: null,
      note: t.status === 'skipped' ? '略過（test.skip）' : '純 API 測試，沒有開啟瀏覽器',
    });
  }
}

const files = entries.filter((e) => e.file).map((e) => e.file);
if (files.length) {
  const out = execFileSync(process.execPath, ['scripts/video/video-tool.mjs', 'probe', ...files], { encoding: 'utf8' });
  const seconds = new Map(out.trim().split('\n').map((l) => JSON.parse(l)).map((o) => [o.file, o.seconds]));
  for (const e of entries) if (e.file) e.seconds = seconds.get(e.file);
}
fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
fs.writeFileSync(MANIFEST, JSON.stringify({ generatedAt: new Date().toISOString(), stats: report.stats, entries }, null, 2));
for (const e of entries) console.log(`${e.scenario} ${e.status.padEnd(7)} ${(e.seconds ?? '-').toString().padStart(5)}s ${e.file ?? '(無影片) ' + e.note}`);
