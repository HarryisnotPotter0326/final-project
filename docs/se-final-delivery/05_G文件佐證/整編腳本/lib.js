// 共用 Word 產生程式庫：兩階段（先編號、後輸出）
const fs = require('fs');
const path = require('path');
const d = require('docx');
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell,
  WidthType, BorderStyle, ImageRun, TableOfContents, SimpleField, Bookmark, Header, Footer,
  PageNumber, NumberFormat, PageOrientation, LevelFormat, LevelSuffix, VerticalAlign, SectionType,
  TableLayoutType,
} = d;

const FONT = { ascii: 'Times New Roman', hAnsi: 'Times New Roman', eastAsia: '標楷體', cs: 'Times New Roman' };
const MONO = { ascii: 'Consolas', hAnsi: 'Consolas', eastAsia: '標楷體', cs: 'Consolas' };
const PORTRAIT = { w: 11906, h: 16838, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440, header: 720, footer: 720 } };
const LANDSCAPE = { w: 16838, h: 11906, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134, header: 567, footer: 567 } };
const TEXT_W = { portrait: PORTRAIT.w - 2880, landscape: LANDSCAPE.w - 2268 }; // twips
const PNG_DIR = process.env.PNG_DIR;

// 全域標籤登錄（跨文件引用）
const REGISTRY = {};
let BM_SEQ = 0;

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

class Doc {
  constructor(meta) {
    this.meta = meta;
    this.blocks = [];
    this.labels = {};
  }
  h1(t) { this.blocks.push({ type: 'h', level: 1, text: t }); return this; }
  h2(t) { this.blocks.push({ type: 'h', level: 2, text: t }); return this; }
  h3(t) { this.blocks.push({ type: 'h', level: 3, text: t }); return this; }
  h4(t) { this.blocks.push({ type: 'h', level: 4, text: t }); return this; }
  appendix(letter, t) { this.blocks.push({ type: 'appx', letter, text: t }); return this; }
  p(t, o = {}) { this.blocks.push({ type: 'p', text: t, o }); return this; }
  bullets(items, o = {}) { this.blocks.push({ type: 'list', ordered: false, items, o }); return this; }
  num(items, o = {}) { this.blocks.push({ type: 'list', ordered: true, items, o }); return this; }
  table(id, caption, cols, rows, o = {}) { this.blocks.push({ type: 'table', id, caption, cols, rows, o }); return this; }
  fig(id, caption, file, o = {}) { this.blocks.push({ type: 'fig', id, caption, file, o }); return this; }
  note(t) { this.blocks.push({ type: 'note', text: t }); return this; }
  landscape() { this.blocks.push({ type: 'orient', value: 'landscape' }); return this; }
  portrait() { this.blocks.push({ type: 'orient', value: 'portrait' }); return this; }
  pageBreak() { this.blocks.push({ type: 'pb' }); return this; }

  // 第一階段：計算章號與圖表編號，登錄至 REGISTRY
  number() {
    let ch = 0, appx = null; const fc = {}, tc = {};
    for (const b of this.blocks) {
      if (b.type === 'h' && b.level === 1) { ch++; appx = null; }
      if (b.type === 'appx') { appx = b.letter; }
      if (b.type === 'table' || b.type === 'fig') {
        const kind = b.type === 'table' ? '表' : '圖';
        const key = appx || String(ch);
        const counter = b.type === 'table' ? tc : fc;
        counter[key] = (counter[key] || 0) + 1;
        b.chapter = key; b.n = counter[key]; b.kind = kind; b.inAppx = !!appx;
        b.label = `${kind} ${key}-${b.n}`;
        b.bm = `_Ref${this.meta.code}${String(++BM_SEQ).padStart(5, '0')}`;
        if (b.id) {
          if (this.labels[b.id]) throw new Error(`重複的圖表 id：${this.meta.code}:${b.id}`);
          this.labels[b.id] = b;
          REGISTRY[`${this.meta.code}:${b.id}`] = { label: b.label, caption: b.caption, doc: this.meta.code, file: b.file };
        }
      }
    }
    return this;
  }
}

// 行內標記：**粗體**、`程式碼`、{{ref:id}}（同文件 REF 欄位）、{{xref:C:id}}（跨文件文字）
function inline(doc, text, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\{\{ref:[^}]+\}\}|\{\{xref:[^}]+\}\})/g;
  let last = 0, m;
  const push = (t, extra = {}) => { if (t) out.push(new TextRun({ text: t, font: FONT, ...base, ...extra })); };
  while ((m = re.exec(text))) {
    push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('**')) push(tok.slice(2, -2), { bold: true });
    else if (tok.startsWith('`')) out.push(new TextRun({ text: tok.slice(1, -1), font: MONO, size: (base.size || 24) - 2 }));
    else if (tok.startsWith('{{ref:')) {
      const id = tok.slice(6, -2); const b = doc.labels[id];
      if (!b) throw new Error(`找不到引用：${doc.meta.code}:${id}`);
      out.push(new SimpleField(`REF ${b.bm} \\h`, b.label));
    } else if (tok.startsWith('{{xref:')) {
      const key = tok.slice(7, -2); const r = REGISTRY[key];
      if (!r) throw new Error(`找不到跨文件引用：${key}`);
      push(`${r.doc} 文件${r.label}`);
    }
    last = m.index + tok.length;
  }
  push(text.slice(last));
  return out;
}

function styles() {
  const hp = (size, before, after, extra = {}) => ({
    run: { font: FONT, size, bold: true, color: '000000' },
    paragraph: { spacing: { before, after, line: 360 }, keepNext: true, keepLines: true, ...extra },
  });
  return {
    default: {
      document: { run: { font: FONT, size: 24 }, paragraph: { spacing: { line: 360 } } },
      heading1: hp(32, 240, 240, { pageBreakBefore: true, outlineLevel: 0 }),
      heading2: hp(28, 240, 120, { outlineLevel: 1 }),
      heading3: hp(26, 180, 100, { outlineLevel: 2 }),
      heading4: hp(24, 120, 80, { outlineLevel: 3 }),
    },
    paragraphStyles: [
      { id: 'Caption', name: 'caption', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 22, bold: true }, paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 60, after: 160, line: 276 } } },
      { id: 'BodyText', name: 'Body Text Indent CJK', basedOn: 'Normal', quickFormat: true,
        run: { font: FONT, size: 24 }, paragraph: { indent: { firstLine: 480 }, spacing: { after: 60, line: 360 }, alignment: AlignmentType.JUSTIFIED } },
      { id: 'TableText', name: 'Table Text', basedOn: 'Normal', quickFormat: true,
        run: { font: FONT, size: 20 }, paragraph: { spacing: { before: 20, after: 20, line: 260 } } },
      { id: 'TableNote', name: 'Table Note', basedOn: 'Normal', quickFormat: true,
        run: { font: FONT, size: 18 }, paragraph: { spacing: { before: 40, after: 160, line: 260 } } },
      { id: 'AppendixHeading', name: 'Appendix Heading', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 32, bold: true }, paragraph: { spacing: { before: 240, after: 240, line: 360 }, keepNext: true, pageBreakBefore: true, outlineLevel: 0 } },
      { id: 'FrontTitle', name: 'Front Matter Title', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 32, bold: true }, paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 120, after: 240 }, keepNext: true } },
    ],
  };
}

function numberingConfig() {
  return [
    { reference: 'hnum', levels: [0, 1, 2, 3].map((lv) => ({
      level: lv, format: LevelFormat.DECIMAL, text: ['%1', '%1.%2', '%1.%2.%3', '%1.%2.%3.%4'][lv],
      alignment: AlignmentType.LEFT, suffix: LevelSuffix.SPACE,
      style: { paragraph: { indent: { left: 0, hanging: 0 } } },
    })) },
    { reference: 'bul', levels: [
      { level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 300 } } } },
      { level: 1, format: LevelFormat.BULLET, text: '◦', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1200, hanging: 300 } } } },
    ] },
    { reference: 'ol', levels: [
      { level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } },
      { level: 1, format: LevelFormat.LOWER_LETTER, text: '%2.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1200, hanging: 360 } } } },
    ] },
  ];
}

function heading(doc, b) {
  const lv = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4][b.level - 1];
  return new Paragraph({ heading: lv, numbering: { reference: 'hnum', level: b.level - 1 }, children: inline(doc, b.text, { bold: true }) });
}

function captionPara(b) {
  const num = b.inAppx
    ? [new TextRun({ text: `${b.kind} ${b.chapter}-`, font: FONT }), new SimpleField(`SEQ ${b.kind} \\* ARABIC \\r ${b.n}`, String(b.n))]
    : [new TextRun({ text: `${b.kind} `, font: FONT }), new SimpleField('STYLEREF 1 \\s', String(b.chapter)), new TextRun({ text: '-', font: FONT }), new SimpleField(`SEQ ${b.kind} \\* ARABIC \\s 1`, String(b.n))];
  return new Paragraph({ style: 'Caption', keepNext: b.type === 'table', children: [new Bookmark({ id: b.bm, children: num }), new TextRun({ text: `　${b.caption}`, font: FONT })] });
}

const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const RULE = (size) => ({ style: BorderStyle.SINGLE, size, color: '000000' });
function table3(doc, b, orient, withCaption = true) {
  const totalW = b.o.width || TEXT_W[orient];
  const raw = b.cols.map((c) => c.w || 1);
  const sum = raw.reduce((a, x) => a + x, 0);
  const widths = raw.map((x) => Math.floor((x / sum) * totalW));
  widths[widths.length - 1] += totalW - widths.reduce((a, x) => a + x, 0);
  const fsz = b.o.fontSize || 20;
  // o.split：允許短表跨頁（列內容很長時，整表同頁會在前頁留下大片空白）
  const together = !b.o.split && b.rows.length <= 15;
  const cellPara = (txt, bold, align, keep) => String(txt ?? '').split('\n').map((line) => new Paragraph({
    style: 'TableText', alignment: align || AlignmentType.LEFT, keepNext: !!keep,
    children: inline(doc, line, { size: fsz, ...(bold ? { bold: true } : {}) }),
  }));
  const header = new TableRow({
    tableHeader: true, cantSplit: true,
    children: b.cols.map((c, i) => new TableCell({
      width: { size: widths[i], type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER,
      borders: { top: RULE(12), bottom: RULE(6), left: NONE, right: NONE },
      children: cellPara(c.h, true, c.align, true),
    })),
  });
  const rows = b.rows.map((r, ri) => new TableRow({
    cantSplit: true,
    children: r.map((cell, i) => new TableCell({
      width: { size: widths[i], type: WidthType.DXA },
      borders: { top: NONE, left: NONE, right: NONE, bottom: ri === b.rows.length - 1 ? RULE(12) : NONE },
      children: cellPara(cell, false, b.cols[i].align, together && ri < b.rows.length - 1),
    })),
  }));
  const t = new Table({
    width: { size: totalW, type: WidthType.DXA }, columnWidths: widths, layout: TableLayoutType.FIXED,
    alignment: AlignmentType.CENTER,
    borders: { top: RULE(12), bottom: RULE(12), left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
    margins: { top: 50, bottom: 50, left: 90, right: 90 },
    rows: [header, ...rows],
  });
  const out = withCaption ? [captionPara(b), t] : [t];
  if (b.o.note) out.push(new Paragraph({ style: 'TableNote', children: inline(doc, b.o.note, { size: 18 }) }));
  else out.push(new Paragraph({ spacing: { after: 120, line: 240 }, children: [] }));
  return out;
}

function figure(doc, b, orient) {
  const file = path.join(PNG_DIR, b.file);
  const { w, h } = pngSize(file);
  const maxWcm = b.o.maxWcm || (orient === 'landscape' ? 25.0 : 15.9);
  const maxHcm = b.o.maxHcm || (orient === 'landscape' ? 14.2 : 20.5);
  const s = Math.min(maxWcm / w, maxHcm / h);
  const wpx = Math.round((w * s) / 2.54 * 96), hpx = Math.round((h * s) / 2.54 * 96);
  const img = new Paragraph({
    alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 0, line: 240 },
    children: [new ImageRun({ type: 'png', data: fs.readFileSync(file), transformation: { width: wpx, height: hpx },
      altText: { title: b.caption, description: `${b.label} ${b.caption}（PlantUML 原始檔：${b.file.replace('.png', '.puml')}）`, name: b.file } })],
  });
  const out = [img, captionPara(b)];
  if (b.o.note) out.push(new Paragraph({ style: 'TableNote', alignment: AlignmentType.CENTER, children: inline(doc, b.o.note, { size: 18 }) }));
  return out;
}

function listParas(doc, b) {
  const out = [];
  const inst = b.ordered ? (doc._olInst = (doc._olInst || 0) + 1) : 0;
  for (const it of b.items) {
    const [txt, lvl] = Array.isArray(it) ? it : [it, 0];
    out.push(new Paragraph({
      numbering: b.ordered ? { reference: 'ol', level: lvl, instance: inst } : { reference: 'bul', level: lvl },
      spacing: { after: 40, line: 340 }, alignment: AlignmentType.JUSTIFIED,
      children: inline(doc, txt),
    }));
  }
  return out;
}

function headerFooter(doc) {
  const header = new Header({ children: [new Paragraph({
    alignment: AlignmentType.RIGHT, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: '7F7F7F', space: 4 } },
    children: [new TextRun({ text: `中央補習班內部管理系統｜${doc.meta.code} ${doc.meta.title}`, font: FONT, size: 18, color: '595959' })],
  })] });
  const footer = new Footer({ children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ font: FONT, size: 18, children: ['第 ', PageNumber.CURRENT, ' 頁'] })],
  })] });
  return { headers: { default: header }, footers: { default: footer } };
}

function cover(doc) {
  const m = doc.meta, c = m.cover;
  const P = (t, size, bold, after = 0) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after, line: 300 },
    children: [new TextRun({ text: t, font: FONT, size, bold })] });
  const cell = (w, t, align) => new TableCell({ width: { size: w, type: WidthType.DXA }, borders: { top: NONE, bottom: NONE, left: NONE, right: NONE },
    children: [new Paragraph({ alignment: align || AlignmentType.LEFT, spacing: { after: 80 }, children: [new TextRun({ text: t, font: FONT, size: 30, bold: true })] })] });
  const kv = (k, v) => new TableRow({ children: [cell(2000, k, k ? AlignmentType.DISTRIBUTE : AlignmentType.LEFT), cell(400, k ? '：' : ''), cell(4600, v)] });
  const rows = [kv('題目', c.topic), kv('指導教授', c.advisor), kv('組長', c.leader)];
  c.members.forEach((mm, i) => rows.push(kv(i === 0 ? '組員' : '', mm)));
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 400, after: 120 }, children: [new ImageRun({ type: 'png', data: fs.readFileSync(m.logo), transformation: { width: 96, height: 96 }, altText: { title: '國立中央大學校徽', description: '國立中央大學校徽', name: 'logo' } })] }),
    P('國　立　中　央　大　學', 44, true, 120), P('National Central University', 26, false, 600),
    P('資　訊　管　理　所', 36, false, 160), P(m.courseLine, 32, false, 800),
    P(m.title, 52, true, 160), P(m.titleEn, 32, true, 900),
    new Table({ alignment: AlignmentType.CENTER, width: { size: 7000, type: WidthType.DXA }, columnWidths: [2000, 400, 4600], layout: TableLayoutType.FIXED,
      borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE }, rows }),
    new Paragraph({ spacing: { before: 700 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: m.rocDate, font: FONT, size: 30, bold: true })] }),
  ];
}

function frontMatter(doc) {
  const out = [];
  const plain = (rows) => ({ type: 'table', cols: [{ h: '項目', w: 2 }, { h: '內容', w: 6 }], rows, o: {} });
  out.push(new Paragraph({ style: 'FrontTitle', children: [new TextRun({ text: '文件資訊', font: FONT })] }));
  out.push(...table3(doc, plain(doc.meta.info), 'portrait', false));
  out.push(new Paragraph({ style: 'FrontTitle', spacing: { before: 360 }, children: [new TextRun({ text: '修訂紀錄', font: FONT })] }));
  out.push(...table3(doc, { type: 'table', cols: [{ h: '版本', w: 1 }, { h: '日期', w: 1.6 }, { h: '說明', w: 5 }, { h: '依據', w: 2.4 }], rows: doc.meta.revisions, o: {} }, 'portrait', false));
  out.push(new Paragraph({ style: 'FrontTitle', pageBreakBefore: true, children: [new TextRun({ text: '目　錄', font: FONT })] }));
  out.push(new TableOfContents('目錄', { hyperlink: true, headingStyleRange: '1-3', useAppliedParagraphOutlineLevel: true }));
  out.push(new Paragraph({ style: 'FrontTitle', pageBreakBefore: true, children: [new TextRun({ text: '圖目錄', font: FONT })] }));
  out.push(new TableOfContents('圖目錄', { hyperlink: true, captionLabelIncludingNumbers: '圖' }));
  out.push(new Paragraph({ style: 'FrontTitle', pageBreakBefore: !doc.meta.compactLists, spacing: doc.meta.compactLists ? { before: 600 } : undefined, children: [new TextRun({ text: '表目錄', font: FONT })] }));
  out.push(new TableOfContents('表目錄', { hyperlink: true, captionLabelIncludingNumbers: '表' }));
  return out;
}

function sectionProps(orient, startNumber, fmt) {
  const pg = orient === 'landscape' ? LANDSCAPE : PORTRAIT;
  const page = { size: { width: PORTRAIT.w, height: PORTRAIT.h, orientation: orient === 'landscape' ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT }, margin: pg.margin };
  if (startNumber) page.pageNumbers = { start: startNumber, formatType: fmt || NumberFormat.DECIMAL };
  return { type: SectionType.NEXT_PAGE, page };
}

async function build(doc, outFile) {
  const sections = [];
  sections.push({ properties: { page: { size: { width: PORTRAIT.w, height: PORTRAIT.h }, margin: PORTRAIT.margin } }, children: cover(doc) });
  sections.push({ properties: sectionProps('portrait', 1, NumberFormat.LOWER_ROMAN), ...headerFooter(doc), children: frontMatter(doc) });
  let orient = 'portrait', children = [], first = true;
  const flush = () => {
    if (!children.length) return;
    sections.push({ properties: sectionProps(orient, first ? 1 : null), ...headerFooter(doc), children });
    first = false; children = [];
  };
  for (const b of doc.blocks) {
    if (b.type === 'orient') { if (b.value !== orient) { flush(); orient = b.value; } continue; }
    if (b.type === 'h') children.push(heading(doc, b));
    else if (b.type === 'appx') children.push(new Paragraph({ style: 'AppendixHeading', children: [new TextRun({ text: `附錄 ${b.letter}  ${b.text}`, font: FONT, bold: true })] }));
    else if (b.type === 'p') children.push(new Paragraph({ style: b.o.style || 'BodyText', keepNext: !!b.o.keepNext, children: inline(doc, b.text) }));
    else if (b.type === 'note') children.push(new Paragraph({ style: 'TableNote', children: inline(doc, b.text, { size: 18 }) }));
    else if (b.type === 'list') children.push(...listParas(doc, b));
    else if (b.type === 'table') children.push(...table3(doc, b, orient));
    else if (b.type === 'fig') children.push(...figure(doc, b, orient));
    else if (b.type === 'pb') children.push(new Paragraph({ children: [new d.PageBreak()] }));
  }
  flush();
  const document = new Document({
    creator: '中央補習班內部管理系統專案團隊',
    title: `${doc.meta.code}-${doc.meta.title}`,
    description: doc.meta.title,
    styles: styles(),
    numbering: { config: numberingConfig() },
    sections,
  });
  fs.writeFileSync(outFile, await Packer.toBuffer(document));
  return outFile;
}

module.exports = { Doc, build, REGISTRY, TEXT_W };
