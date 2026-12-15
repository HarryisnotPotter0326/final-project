#!/usr/bin/env node
// 《補充測試任務書》第 1 節第 3 條：逐格檢查助理表單密碼欄的「密碼已遮蔽」遮罩。
// 讀取錄影清單（e2e 寫出的 videos-*.json）中帶有 masks 的影片，對每一段表單時間執行 video-tool leakcheck，
// 結果寫成 JSON（每 0.1 秒一格；leaks 必須是空陣列）。
//
// 用法（專案根目錄）：node scripts/video/check-masks.mjs <manifest.json> <out.json>
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [manifest, output] = process.argv.slice(2);
if (!manifest || !output) {
  console.error('用法：node scripts/video/check-masks.mjs <manifest.json> <out.json>');
  process.exit(2);
}
const entries = JSON.parse(readFileSync(manifest, 'utf8')).filter((e) => Array.isArray(e.masks) && e.masks.length);
const results = [];
for (const entry of entries) {
  for (const [i, m] of entry.masks.entries()) {
    const args = [
      'scripts/video/video-tool.mjs',
      'leakcheck',
      entry.file,
      [m.field.x, m.field.y, m.field.w, m.field.h].join(','),
      [m.title.x, m.title.y, m.title.w, m.title.h].join(','),
      [m.from, m.to].join(','),
    ];
    const out = execFileSync(process.execPath, args, { encoding: 'utf8' }).trim().split('\n').at(-1);
    const r = JSON.parse(out);
    results.push({ file: entry.file, form: i + 1, window: [m.from, m.to], field: m.field, ...r, ok: r.leaks.length === 0 && r.formFrames > 0 });
    console.log(JSON.stringify(results.at(-1)));
  }
}
writeFileSync(output, JSON.stringify(results, null, 2));
const bad = results.filter((r) => !r.ok);
console.log(bad.length ? `有 ${bad.length} 段沒有通過` : `全部 ${results.length} 段通過（沒有露出）`);
process.exit(bad.length ? 1 : 0);
