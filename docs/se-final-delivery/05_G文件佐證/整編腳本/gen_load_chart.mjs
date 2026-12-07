// F 文件圖：混合負載（T-17）各級並行之整體 p95（3 次重複）與 NFR-01 門檻。2026-12-07。
// 數值直接讀 docs/quality/test-results/raw/load/t17-rep{1,2,3}-vus{10,25,50,100,200}.json 之 total.p95。
// 以本機 Playwright chromium 繪製（不連網），輸出 PNG。
// 用法：node gen_load_chart.mjs <輸出 PNG>
// 色彩：同一色相（藍）之序數色階，淺→深對應第 1→3 次（繳費單筆數遞增），已以 dataviz 驗證器 --ordinal 檢查。
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../../..');
const rawDir = path.join(repo, 'docs/quality/test-results/raw/load');
const out = process.argv[2];
const { chromium } = createRequire(path.join(repo, 'package.json'))('playwright');

const VUS = [10, 25, 50, 100, 200];
const SERIES = [
  { rep: 1, name: '第 1 次（約 1,000～8,000 張）', color: '#6aabf1' },
  { rep: 2, name: '第 2 次（約 8,000～12,400 張）', color: '#2370cd' },
  { rep: 3, name: '第 3 次（約 12,800～16,300 張）', color: '#0e3d7e' },
].map((s) => ({ ...s, values: VUS.map((v) => JSON.parse(fs.readFileSync(path.join(rawDir, `t17-rep${s.rep}-vus${v}.json`), 'utf8')).total.p95) }));

// 版面（CSS px，輸出時 deviceScaleFactor 2）
const W = 820, H = 470, M = { top: 56, right: 210, bottom: 62, left: 74 };
const pw = W - M.left - M.right, ph = H - M.top - M.bottom;
const yMin = 100, yMax = 10000; // 對數刻度 0.1～10 秒
const x = (i) => M.left + (pw * i) / (VUS.length - 1);
const y = (ms) => M.top + ph * (1 - (Math.log10(ms) - Math.log10(yMin)) / (Math.log10(yMax) - Math.log10(yMin)));
const TICKS = [100, 200, 500, 1000, 2000, 5000, 10000];
const fmtS = (ms) => (ms >= 1000 ? `${ms / 1000}` : `${ms / 1000}`) + ' 秒';

let svg = '';
for (const t of TICKS) {
  svg += `<line x1="${M.left}" x2="${M.left + pw}" y1="${y(t)}" y2="${y(t)}" stroke="#e7e7e7" stroke-width="1"/>`;
  svg += `<text x="${M.left - 10}" y="${y(t) + 4}" text-anchor="end" class="tick">${fmtS(t)}</text>`;
}
svg += `<line x1="${M.left}" x2="${M.left + pw}" y1="${M.top + ph}" y2="${M.top + ph}" stroke="#c2c2c2" stroke-width="1"/>`;
VUS.forEach((v, i) => { svg += `<text x="${x(i)}" y="${M.top + ph + 22}" text-anchor="middle" class="tick">${v}</text>`; });
svg += `<text x="${M.left + pw / 2}" y="${H - 14}" text-anchor="middle" class="axis">並行使用者數（VU）</text>`;
svg += `<text transform="translate(18 ${M.top + ph / 2}) rotate(-90)" text-anchor="middle" class="axis">整體 p95 回應時間（對數刻度）</text>`;
// NFR-01 門檻
svg += `<line x1="${M.left}" x2="${M.left + pw}" y1="${y(1000)}" y2="${y(1000)}" stroke="#191919" stroke-width="1.5" stroke-dasharray="6 4"/>`;
svg += `<text x="${M.left + 8}" y="${y(1000) - 8}" class="label">NFR-01 門檻：p95 ≤ 1 秒</text>`;
for (const s of SERIES) {
  const pts = s.values.map((ms, i) => `${x(i)},${y(ms)}`).join(' ');
  svg += `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  s.values.forEach((ms, i) => { svg += `<circle cx="${x(i)}" cy="${y(ms)}" r="4.5" fill="${s.color}" stroke="#ffffff" stroke-width="2"/>`; });
}
// 線尾直接標示（依末端值排序並避免重疊）
const ends = SERIES.map((s) => ({ s, yy: y(s.values[s.values.length - 1]) })).sort((a, b) => a.yy - b.yy);
for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 34) ends[i].yy = ends[i - 1].yy + 34;
for (const e of ends) {
  const last = e.s.values[e.s.values.length - 1];
  svg += `<text x="${M.left + pw + 12}" y="${e.yy - 2}" class="label">第 ${e.s.rep} 次 ${(last / 1000).toFixed(1)} 秒</text>`;
  svg += `<text x="${M.left + pw + 12}" y="${e.yy + 14}" class="sub">${e.s.name.replace(/^第 \d 次/, '').replace(/[（）]/g, '')}</text>`;
}
// 圖例（2 個以上序列一律附圖例）
let lx = M.left;
SERIES.forEach((s) => {
  svg += `<line x1="${lx}" x2="${lx + 22}" y1="24" y2="24" stroke="${s.color}" stroke-width="2"/><circle cx="${lx + 11}" cy="24" r="4.5" fill="${s.color}" stroke="#fff" stroke-width="2"/>`;
  svg += `<text x="${lx + 30}" y="28" class="legend">第 ${s.rep} 次</text>`;
  lx += 110;
});

const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#fff}
text{font-family:"Microsoft JhengHei","Segoe UI",system-ui,sans-serif;fill:#191919}
.tick{font-size:12px;fill:#666666;font-variant-numeric:tabular-nums}
.axis{font-size:13px;fill:#666666}
.legend{font-size:12px;fill:#191919}
.label{font-size:12.5px;fill:#191919}
.sub{font-size:11px;fill:#666666}
</style><svg id="c" xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${svg}</svg>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await page.setContent(html);
  await page.locator('#c').screenshot({ path: out });
  console.log('wrote', out, JSON.stringify(SERIES.map((s) => [s.rep, s.values])));
} finally {
  await browser.close();
}
