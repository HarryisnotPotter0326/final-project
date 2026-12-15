// postprocess.py 之 Node 版（2026-12-07，E、F 文件於 Windows 建置時使用；本機無 Python）
// 將多層章節編號與標題樣式連動：numbering.xml 的 lvl 加 pStyle；styles.xml 的 Heading1-4 加 numPr
// 用法：node postprocess.js 輸入.raw.docx 輸出.docx
const fs = require('fs');
const JSZip = require('jszip');

(async () => {
  const [src, dst] = process.argv.slice(2);
  const zip = await JSZip.loadAsync(fs.readFileSync(src));
  let num = await zip.file('word/numbering.xml').async('string');
  let m = null;
  for (const am of num.matchAll(/<w:abstractNum [^>]*w:abstractNumId="(\d+)"[^>]*>[\s\S]*?<\/w:abstractNum>/g)) {
    if (am[0].includes('%1.%2.%3.%4')) { m = am; break; }
  }
  if (!m) throw new Error('heading abstractNum not found');
  const absId = m[1];
  let block = m[0];
  for (let lv = 0; lv < 4; lv++) {
    const re = new RegExp(`<w:lvl w:ilvl="${lv}"[^>]*>[\\s\\S]*?<\\/w:lvl>`);
    block = block.replace(re, (s) => (s.includes('<w:pStyle') ? s : s.replace(/(<w:numFmt [^>]*\/>)/, (x) => `${x}<w:pStyle w:val="Heading${lv + 1}"/>`)));
  }
  num = num.replace(m[0], () => block);
  const nm = new RegExp(`<w:num w:numId="(\\d+)"[^>]*>\\s*<w:abstractNumId w:val="${absId}"/>`).exec(num);
  if (!nm) throw new Error('num not found');
  const numId = nm[1];
  zip.file('word/numbering.xml', num);

  let sty = await zip.file('word/styles.xml').async('string');
  for (let lv = 0; lv < 4; lv++) {
    const sid = `Heading${lv + 1}`;
    const sm = new RegExp(`<w:style [^>]*w:styleId="${sid}"[^>]*>[\\s\\S]*?<\\/w:style>`).exec(sty);
    if (!sm) throw new Error(sid);
    const s = sm[0];
    const numpr = `<w:numPr><w:ilvl w:val="${lv}"/><w:numId w:val="${numId}"/></w:numPr>`;
    let s2;
    if (s.includes('<w:pPr>')) {
      // numPr 須在 keepNext／keepLines／pageBreakBefore／widowControl 之後
      const ppr = /<w:pPr>([\s\S]*?)<\/w:pPr>/.exec(s)[1];
      const lead = /^((?:<w:(?:keepNext|keepLines|pageBreakBefore|framePr|widowControl)\b[^>]*\/>)*)/.exec(ppr)[1];
      const newPpr = lead + numpr + ppr.slice(lead.length);
      s2 = s.replace(`<w:pPr>${ppr}</w:pPr>`, () => `<w:pPr>${newPpr}</w:pPr>`);
    } else {
      s2 = s.replace(/<w:rPr>/, () => `<w:pPr>${numpr}</w:pPr><w:rPr>`);
    }
    sty = sty.replace(s, () => s2);
  }
  zip.file('word/styles.xml', sty);
  fs.writeFileSync(dst, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log('linked heading numbering: abstractNum', absId, 'numId', numId);
})().catch((e) => { console.error(e); process.exit(1); });
