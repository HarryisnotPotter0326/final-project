// E、F 文件建置（2026-12-07，Windows）。與 build_all.js 相同之兩階段：先編號、後輸出。
// 用法：NODE_PATH=<docx 與 jszip 所在 node_modules> node build_ef.js 輸出目錄 [E,F]
// 之後：node postprocess.js 輸出目錄/名稱.raw.docx 名稱.docx；powershell -File word_update_win.ps1 名稱.docx 名稱.pdf
const { build } = require('./lib');
const out = process.argv[2];
const only = (process.argv[3] || 'E,F').split(',');
const NAMES = { E: 'E-測試計畫', F: 'F-專案測試報告' };
const makers = { E: require('./docE'), F: require('./docF') };
(async () => {
  const docs = {};
  for (const k of Object.keys(makers)) { docs[k] = makers[k](); docs[k].number(); }
  for (const k of only) {
    if (!docs[k]) continue;
    const f = `${out}/${NAMES[k]}.raw.docx`;
    await build(docs[k], f);
    console.log('built', f);
  }
})().catch((e) => { console.error(e); process.exit(1); });
