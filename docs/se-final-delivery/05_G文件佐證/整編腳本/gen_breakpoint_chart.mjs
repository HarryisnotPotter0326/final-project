// 由 4,000 VU 第一次執行的 10 秒區間紀錄繪製延遲與請求結果。
import fs from 'node:fs';
import assert from 'node:assert/strict';

const input = new URL('../../../quality/test-results/raw/load/sup-4000vu-r1-timeline.json', import.meta.url);
const { timeline, bucketSeconds } = JSON.parse(fs.readFileSync(input, 'utf8'));
assert.equal(bucketSeconds, 10);
assert.ok(timeline.length && timeline.every((b) => b.requests === (b.ok ?? 0) + (b.timeout1050 ?? 0)));

const width = 920;
const height = 505;
const left = 90;
const right = 895;
const upper = { top: 48, bottom: 212 };
const lower = { top: 291, bottom: 447 };
const lastSecond = timeline.at(-1).t + bucketSeconds;
const x = (seconds) => left + ((right - left) * seconds) / lastSecond;
const y = (panel, value, max) => panel.bottom - ((panel.bottom - panel.top) * value) / max;
const requestMax = Math.ceil(Math.max(...timeline.map((b) => b.requests)) / 250) * 250;
const blue = '#195f93';
const dark = '#5f3a79';
const red = '#a53929';
const gray = '#e2e7eb';
const elements = [];

function label(px, py, content, options = '') {
  elements.push(`<text x="${px}" y="${py}" ${options}>${content}</text>`);
}
function line(x1, y1, x2, y2, options) {
  elements.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${options}/>`);
}
function grid(panel, ticks, max) {
  for (const tick of ticks) {
    const py = y(panel, tick, max);
    line(left, py, right, py, `stroke="${gray}"`);
    label(left - 12, py + 6, tick.toLocaleString('en-US'), 'text-anchor="end"');
  }
  line(left, panel.bottom, right, panel.bottom, 'stroke="#3b4852"');
}

label(left, 25, '回應時間（秒）', 'font-weight="bold"');
grid(upper, [0, 15, 30, 45, 60], 65);
const timeoutY = y(upper, 60, 65);
line(left, timeoutY, right, timeoutY, `stroke="${red}" stroke-dasharray="6 5"`);
label(right, timeoutY - 9, '60 秒逾時門檻', `text-anchor="end" fill="${red}"`);

for (const [key, color, dash, legendX] of [
  ['p50', blue, '', 400],
  ['p95', dark, 'stroke-dasharray="7 4"', 540],
]) {
  line(legendX, 19, legendX + 29, 19, `stroke="${color}" stroke-width="3" ${dash}`);
  label(legendX + 37, 25, key);
  const points = timeline.map((b) => `${x(b.t)},${y(upper, b[key] / 1000, 65)}`).join(' ');
  elements.push(`<polyline points="${points}" fill="none" stroke="${color}" stroke-width="3" ${dash}/>`);
}

label(left, 271, '請求數（每 10 秒）', 'font-weight="bold"');
grid(lower, Array.from({ length: requestMax / 250 + 1 }, (_, i) => i * 250), requestMax);
for (const [color, title, legendX] of [[blue, '成功', 400], [red, '逾時', 540]]) {
  elements.push(`<rect x="${legendX}" y="253" width="25" height="18" fill="${color}"/>`);
  label(legendX + 36, 269, title);
}
for (const b of timeline) {
  const okY = y(lower, b.ok ?? 0, requestMax);
  const totalY = y(lower, b.requests, requestMax);
  const barX = x(b.t) + 2;
  const barWidth = x(bucketSeconds) - x(0) - 4;
  elements.push(`<rect x="${barX}" y="${okY}" width="${barWidth}" height="${lower.bottom - okY}" fill="${blue}"/>`);
  elements.push(`<rect x="${barX}" y="${totalY}" width="${barWidth}" height="${okY - totalY}" fill="${red}"/>`);
}
for (const seconds of [0, 30, 60, 90, 120, 150, 180, 210]) {
  label(x(seconds), upper.bottom + 23, seconds, 'text-anchor="middle"');
  label(x(seconds), lower.bottom + 23, seconds, 'text-anchor="middle"');
}
for (const panel of [upper, lower]) {
  line(x(180), panel.top, x(180), panel.bottom, 'stroke="#56636d" stroke-dasharray="5 5"');
}
label((left + right) / 2, height - 10, '經過時間（秒）', 'text-anchor="middle"');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<title>4,000 VU 第一次執行的延遲與請求結果</title>
<rect width="100%" height="100%" fill="white"/>
<g font-family="Microsoft JhengHei, PingFang TC, sans-serif" font-size="19" fill="#17212a">
${elements.join('\n')}
</g>
</svg>\n`;
fs.writeFileSync(process.argv[2], svg, 'utf8');
