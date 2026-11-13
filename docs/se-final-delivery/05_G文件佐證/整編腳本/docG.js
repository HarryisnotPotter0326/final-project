// G 文件（AI 應用文件）：採用組員修正版內容（壹、系統設計；貳、程式設計），套用 A～D 之版面格式
// 內容來源：g_content.txt（由組員修正版 PDF 經 g_extract.py 轉出並逐頁核對）
// 標記：H1|H2|H3 標題、LBL 粗體小標、P 內文、Q Prompt 原文、NOTE 註記、TBL/R/END 表格、CODE/C/END 程式碼節錄
const fs = require('fs');
const path = require('path');
const { Doc } = require('./lib');
const { base } = require('./common');

// 欄寬：依各欄最長內容估算（中文字寬 1、英數 0.55，另加儲存格留白），限制在 4.5～28 之間；
// 程式碼名稱（反引號內）不可斷開，欄寬至少容納最長的程式碼名稱（等寬字寬約 0.62）
function colWeights(rows) {
  const n = rows[0].length;
  const w = Array(n).fill(0);
  const code = Array(n).fill(0);
  for (const r of rows) {
    r.forEach((c, i) => {
      const len = [...c.replace(/`/g, '')].reduce((a, ch) => a + (ch.charCodeAt(0) < 128 ? 0.55 : 1), 0) + 2;
      w[i] = Math.max(w[i], len);
      for (const m of c.matchAll(/`([^`]+)`/g)) code[i] = Math.max(code[i], m[1].length * 0.62 + 1.2);
    });
  }
  return w.map((x, i) => Math.max(Math.min(28, Math.max(4.5, x)), code[i]));
}

module.exports = () => {
  const meta = base('G', 'AI 應用文件', 'AI Application Document');
  meta.rocDate = '中華民國 115 年 11 月 9 日';
  meta.compactLists = true;
  const d = new Doc(meta);
  const lines = fs.readFileSync(path.join(__dirname, 'g_content.txt'), 'utf-8').split('\n');
  let tn = 0, cn = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim()) continue;
    const bar = l.indexOf('|');
    const tag = bar < 0 ? l : l.slice(0, bar);
    const text = bar < 0 ? '' : l.slice(bar + 1);
    if (tag === 'H1') d.h1(text);
    else if (tag === 'H2') d.h2(text);
    else if (tag === 'H3') d.h3(text);
    else if (tag === 'LBL') d.p(text, { style: 'Label' });
    else if (tag === 'P') d.p(text);
    else if (tag === 'Q') d.quote(text);
    else if (tag === 'NOTE') d.note(text);
    else if (tag === 'TBL') {
      const rows = [];
      while (lines[++i] !== 'END') rows.push(lines[i].slice(2).split('¦'));
      const [head, ...body] = rows;
      const w = colWeights(rows);
      d.table(`t${++tn}`, text, head.map((h, k) => ({ h, w: w[k] })), body);
    } else if (tag === 'CODE') {
      const code = [];
      while (lines[++i] !== 'END') code.push(lines[i].slice(2));
      d.code(`c${++cn}`, text, code);
    } else throw new Error(`g_content.txt 第 ${i + 1} 行無法辨識：${l.slice(0, 40)}`);
  }
  return d;
};
