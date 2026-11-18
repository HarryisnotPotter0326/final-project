# 一致性檢核：讀取最終 Word 檔、PlantUML 原始檔與原始碼，輸出檢核紀錄
import re, os, sys, glob, zipfile, json, subprocess, datetime
ROOT = '/Users/mai0326/Angular_Project/向品補習班/FinalProject'
DEL = ROOT + '/docs/se-final-delivery'
SRC = DEL + '/03_PlantUML/src'
out = []
def log(s=''): out.append(s)
def docx_xml(name):
    with zipfile.ZipFile(f'{DEL}/01_Word文件/{name}.docx') as z: return z.read('word/document.xml').decode('utf-8')
def plain(xml): return re.sub(r'<[^>]+>', '', re.sub(r'</w:p>', '\n', xml))
names = [os.path.basename(f)[:-5] for f in sorted(glob.glob(DEL + '/01_Word文件/*.docx')) if not os.path.basename(f).startswith('~$')]
log(f'一致性檢核紀錄　執行時間：{datetime.datetime.now():%Y-%m-%d %H:%M:%S}')
log(f'檢核對象：{", ".join(names)}')
fails = 0
# C1 循序圖方法存在於原始碼
log('\n[C1] 細部循序圖訊息之方法名稱是否存在於原始碼')
code_files = [f for f in glob.glob(ROOT + '/src/**/*.ts', recursive=True) if not f.endswith('.spec.ts')] + glob.glob(ROOT + '/FinalProject_backend/src/main/java/**/*.java', recursive=True)
code = '\n'.join(open(f, encoding='utf-8').read() for f in code_files)
ids = set()
for f in sorted(glob.glob(SRC + '/D[0-9]*_seq_*.puml') + glob.glob(SRC + '/C04*.puml') + glob.glob(SRC + '/C06*.puml')):
    for m in re.finditer(r'(?:->|-->)\s*\w+\s*:\s*([^\n]*)', open(f, encoding='utf-8').read().replace('\\n', ' ')):
        for ident in re.findall(r'\b([a-z][A-Za-z0-9]+)\(', m.group(1)):
            ids.add((os.path.basename(f), ident))
missing = sorted({i for f, i in ids if not re.search(r'\b' + i + r'\s*\(', code) and not re.search(r'export\s+const\s+' + i + r'\b', code)})
log(f'  訊息中的方法識別字共 {len({i for _, i in ids})} 個；原始碼找不到者：{missing if missing else "無"}')
fails += bool(missing)
# C2 ERD 資料表存在
log('\n[C2] 實體關聯圖之資料表是否存在於實體或 Liquibase')
tables = set(re.findall(r'@Table\(name\s*=\s*"([^"]+)"', '\n'.join(open(f, encoding='utf-8').read() for f in glob.glob(ROOT + '/FinalProject_backend/src/main/java/**/*.java', recursive=True))))
tables.add('group_permission')
erd = set()
for f in glob.glob(SRC + '/B0[678]*.puml'):
    erd |= set(re.findall(r'^entity "([a-z_]+)', open(f, encoding='utf-8').read(), re.M))
erd_missing = sorted(t for t in erd if t not in tables and not t.startswith('subject'))
log(f'  資料庫資料表 {len(tables)} 張；ERD 實體 {len(erd)} 個；不存在者：{erd_missing if erd_missing else "無"}')
fails += bool(erd_missing)
# C3 FR／UC 識別碼一致
log('\n[C3] 功能需求與使用案例識別碼跨文件一致性')
common = open(os.path.dirname(__file__) + '/common.js', encoding='utf-8').read()
frs = re.findall(r"id: '(FR-\d\.\d)'", common)
texts = {n: plain(docx_xml(n)) for n in names}
for n in names:
    if n.startswith('A-') or n.startswith('B-'):
        miss = [f for f in frs if f not in texts[n]]
        log(f'  {n}：FR {len(frs)} 項，缺漏 {miss if miss else "無"}'); fails += bool(miss)
for n in names:
    if n.startswith('B-') or n.startswith('D-'):
        miss = [u for u in ['UC-01', 'UC-02', 'UC-03', 'UC-04', 'UC-05'] if u not in texts[n]]
        log(f'  {n}：UC-01～UC-05 缺漏 {miss if miss else "無"}'); fails += bool(miss)
# C4 題注、交互參照與目錄欄位
log('\n[C4] 題注、交互參照與目錄欄位')
for n in names:
    x = docx_xml(n)
    bms = set(re.findall(r'<w:bookmarkStart [^>]*w:name="([^"]+)"', x))
    instr = ''.join(re.findall(r'<w:instrText[^>]*>([^<]*)</w:instrText>', x)) + ''.join(re.findall(r'w:instr="([^"]*)"', x))
    refs = re.findall(r'REF (_Ref\w+)', instr)
    bad = [r for r in refs if r not in bms]
    seq = len(re.findall(r'SEQ\s*(圖|表)', instr)); toc = len(re.findall(r'TOC \\', instr))
    # 應有目錄欄位數：目錄 1 個，加上文件中實際有的圖、表題注各 1 個清單
    toc_need = 1 + bool(re.search(r'SEQ\s*圖', instr)) + bool(re.search(r'SEQ\s*表', instr))
    log(f'  {n}：SEQ 題注 {seq}、REF 交互參照 {len(refs)}（失效 {len(bad)}）、TOC 欄位 {toc}（應有 {toc_need}）')
    fails += bool(bad) or toc < toc_need
# C5 三線表
log('\n[C5] 表格框線（三線表：不得有垂直框線）')
for n in names:
    x = docx_xml(n)
    tbls = re.findall(r'<w:tbl>.*?</w:tbl>', x, re.S)
    vert = sum(1 for t in tbls if re.search(r'<w:(insideV|left|right|start|end) w:val="(single|thick|double)"', t))
    log(f'  {n}：表格 {len(tbls)} 個（含封面版面表），出現垂直框線者 {vert}')
    fails += bool(vert)
# C6 機密資訊
log('\n[C6] 機密資訊（以設定檔實際值比對，不輸出其值）')
yaml = open(ROOT + '/FinalProject_backend/src/main/resources/application.yaml', encoding='utf-8').read()
secrets = [s for s in re.findall(r'\$\{[A-Z_]+:([^}]{6,})\}', yaml) if not s.isdigit()]
hit = [n for n in names for s in secrets if s in texts[n]]
log(f'  比對設定檔預設值 {len(secrets)} 項，出現於文件者：{hit if hit else "無"}')
fails += bool(hit)
# C7 用語檢核（列出需人工判讀之位置）
log('\n[C7] 需人工判讀之用語出現次數（應僅出現在「不屬系統」「已移除」「未使用」等說明脈絡）')
for term in ['Mock', 'SMTP', 'role_permission', 'permission_seed', '已通知', '已退費', '忘記密碼', 'RabbitMQ']:
    log('  ' + term + '：' + '、'.join(f'{n[:1]}={texts[n].count(term)}' for n in names))
# C8 圖檔使用
log('\n[C8] PlantUML 原始檔與渲染檔對應')
pumls = sorted(os.path.basename(f)[:-5] for f in glob.glob(SRC + '/[A-Z]*.puml'))
nopng = [p for p in pumls if not os.path.exists(f'{DEL}/03_PlantUML/png/{p}.png')]
nosvg = [p for p in pumls if not os.path.exists(f'{DEL}/03_PlantUML/svg/{p}.svg')]
labels = json.load(open(os.path.dirname(__file__) + '/out/labels.json', encoding='utf-8'))
used = {v['file'][:-4] for v in labels.values() if v.get('file')}
unused = [p for p in pumls if p not in used]
log(f'  原始檔 {len(pumls)}；缺 PNG {nopng if nopng else "無"}；缺 SVG {nosvg if nosvg else "無"}；未插入任何文件 {unused if unused else "無"}')
fails += bool(nopng or nosvg)
# C9 細部循序圖訊息之方法定義於接收端類別（參與者標示之檔名）
log('\n[C9] 細部循序圖訊息之方法是否定義於接收訊息之類別')
by_name = {}
for cf in code_files: by_name.setdefault(os.path.basename(cf), []).append(cf)
JPA = {'save', 'saveAll', 'findById', 'findAll', 'findAllById', 'delete', 'deleteAll', 'deleteById', 'existsById', 'count', 'flush', 'saveAndFlush', 'deleteAllInBatch', 'getReferenceById'}
_src_cache = {}
def _defined(ident, paths):
    for cp in paths:
        tx = _src_cache.setdefault(cp, open(cp, encoding='utf-8').read())
        if cp.endswith('.java'):
            if re.search(r'^\s*(?:@\w+(?:\([^)]*\))?\s*)*(?:public|private|protected|static|final|default|synchronized|abstract|\s)*[\w<>\[\], ?.]+\s+' + ident + r'\s*\(', tx, re.M): return True
            if 'Repository' in os.path.basename(cp) and ident in JPA: return True
            if _lombok(ident, cp): return True
        elif re.search(r'^\s*(?:export\s+)?(?:public |private |protected |static |async |readonly |override )*' + ident + r'\s*(?:\(|<|=|:)', tx, re.M) or re.search(r'export\s+(?:const|function)\s+' + ident + r'\b', tx):
            return True
    return False
def _lombok(ident, cp, depth=0):
    # Lombok @Getter／@Setter／@Data 產生之存取方法：以欄位宣告判斷（含父類別）
    tx = _src_cache.setdefault(cp, open(cp, encoding='utf-8').read())
    m = re.match(r'(get|set|is)([A-Z]\w*)$', ident)
    if m:
        kind, field = m.group(1), m.group(2)[0].lower() + m.group(2)[1:]
        ann = ('@Setter', '@Data') if kind == 'set' else ('@Getter', '@Data')
        if any(a in tx for a in ann) and re.search(r'^\s*(?:@\w+(?:\([^)]*\))?\s*)*(?:private|protected)\s+[\w<>\[\], ?.]+\s+' + field + r'\s*[;=]', tx, re.M):
            return True
    sup = re.search(r'class\s+\w+(?:<[^>]*>)?\s+extends\s+(\w+)', tx)
    if sup and depth < 3:
        return any(_lombok(ident, sp, depth + 1) for sp in by_name.get(sup.group(1) + '.java', []))
    return False
c9_bad, c9_msgs, c9_files = [], 0, sorted(glob.glob(SRC + '/D[0-9]*_seq_*.puml'))
for pf in c9_files:
    tx = open(pf, encoding='utf-8').read()
    parts = {}
    for m in re.finditer(r'^(participant|actor|database|boundary|control|entity)\s+"([^"]+)"\s+as\s+(\w+)', tx, re.M):
        lab = m.group(2).replace('\\n', '')
        fm = re.search(r'\(([\w.-]+\.(?:ts|java))\)', lab)
        cls = re.sub(r'\(.*?\)', '', lab).strip().lstrip(':').split(':')[-1].strip()
        paths = by_name.get(fm.group(1), []) if fm else []
        if not paths and re.match(r'^[A-Z]\w+$', cls): paths = by_name.get(cls + '.java', [])
        parts[m.group(3)] = paths
    for m in re.finditer(r'^\s*(\w+)\s*->\s*(\w+)\s*:\s*(.*)$', tx, re.M):
        dst, msg = m.group(2), m.group(3).replace('\\n', ' ')
        if dst not in parts or not parts[dst]: continue
        for q in re.finditer(r'(?:(\b[A-Za-z_]\w*)\.)?\b([a-z][A-Za-z0-9]*)\(', msg):
            qual, ident = q.groups()
            if qual:
                if not qual[0].isupper(): continue
                pp = by_name.get(qual + '.java', []) or by_name.get(qual + '.ts', [])
            else:
                pp = parts[dst]
            c9_msgs += 1
            if not pp or not _defined(ident, pp): c9_bad.append(f'{os.path.basename(pf)}:{ident}')
log(f'  檢查 {len(c9_files)} 張細部循序圖、{c9_msgs} 個訊息方法；不一致：{c9_bad if c9_bad else "無"}')
fails += bool(c9_bad)
log(f'\n結論：自動檢核失敗項目 {fails} 個（C7 為人工判讀項，不計入）。')
os.makedirs(DEL + '/05_G文件佐證/檢核紀錄', exist_ok=True)
fn = DEL + '/05_G文件佐證/檢核紀錄/一致性檢核紀錄.txt'
open(fn, 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print('\n'.join(out))
