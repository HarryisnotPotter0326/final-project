// 用法：node build_all.js OUTDIR [A,B,C,D,G]
process.env.PNG_DIR = '/Users/mai0326/Angular_Project/向品補習班/FinalProject/docs/se-final-delivery/03_PlantUML/png';
const fs = require('fs');
const { build } = require('./lib');
const out = process.argv[2];
const only = (process.argv[3] || 'A,B,C,D,G').split(',');
const NAMES = { A: 'A-軟體專案管理規劃文件', B: 'B-軟體需求分析文件', C: 'C-軟體設計文件', D: 'D-物件設計文件', G: 'G-AI應用文件' };
const makers = { A: require('./docA'), B: require('./docB'), C: require('./docC'), D: require('./docD') };
if (fs.existsSync(__dirname + '/docG.js')) makers.G = require('./docG');
(async () => {
  const docs = {};
  for (const k of Object.keys(makers)) { docs[k] = makers[k](); docs[k].number(); }
  for (const k of only) {
    if (!docs[k]) continue;
    const f = `${out}/${NAMES[k]}.raw.docx`;
    await build(docs[k], f);
    console.log('built', f);
  }
  // 匯出圖表標籤登錄，供一致性檢核與索引使用
  const reg = {};
  for (const k of Object.keys(docs)) for (const [id, b] of Object.entries(docs[k].labels)) reg[`${k}:${id}`] = { label: b.label, caption: b.caption, file: b.file || null };
  fs.writeFileSync(`${out}/labels.json`, JSON.stringify(reg, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
