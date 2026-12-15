# 將同學修正版 G 文件 PDF（pdftohtml -xml 輸出）轉為中間標記檔，供人工逐頁核對後產生 Word
# 用法：python3 -I g_extract.py new.xml out.txt
# 標記：H1|H2|H3|LBL|P|Q（Prompt 原文）|NOTE|TBL caption / R cells(¦ 分隔) / END|CODE caption / C line / END
import sys, re, xml.etree.ElementTree as ET

root = ET.parse(sys.argv[1]).getroot()
FONTS = {f.get('id'): (int(f.get('size')), f.get('family').split('+')[1]) for f in root.iter('fontspec')}


def is_ascii_word(ch):
    return ch.isascii() and (ch.isalnum() or ch in '_)]}>"\'.,:;!?%')


def load_pages():
    pages = []
    for pg in root.iter('page'):
        pn = int(pg.get('number'))
        k = 842 / float(pg.get('height'))
        items = []
        for t in pg.iter('text'):
            s = ''.join(t.itertext())
            if not s.strip():
                continue
            size, fam = FONTS[t.get('font')]
            y = float(t.get('top')) * k
            if y > 785:  # 頁尾
                continue
            items.append(dict(y=y, x=float(t.get('left')) * k, w=float(t.get('width')) * k, s=s, size=size, mono='Mono' in fam))
        pages.append((pn, items))
    return pages


def build_lines(items):
    # 行內程式碼之基線較內文低約 3.3pt，容許 4.6pt；表格多行儲存格之垂直置中差約 6pt，不合併
    items = sorted(items, key=lambda a: (a['y'], a['x']))
    lines = []
    for it in items:
        best = None
        for ln in lines:
            if abs(ln['y'] - it['y']) < 4.6:
                best = ln
                break
        if best:
            best['items'].append(it)
            if not it['mono'] and best['ymono']:
                best['y'], best['ymono'] = it['y'], False
        else:
            lines.append(dict(y=it['y'], ymono=it['mono'], items=[it]))
    for ln in lines:
        ln['items'].sort(key=lambda a: a['x'])
        its = ln['items']
        ln['x'] = its[0]['x']
        body = [i for i in its if not i['mono']]
        ln['size'] = max((i['size'] for i in body), default=its[0]['size'])
        n = sum(len(i['s']) for i in its)
        ln['monor'] = sum(len(i['s']) for i in its if i['mono']) / max(n, 1)
    return sorted(lines, key=lambda l: l['y'])


def join_text(its, code_marks=True):
    # 保留文字項目本身之空白；項目間有可見空隙且一側為英數或程式碼時補一個空白
    out = ''
    prev = None
    for it in its:
        s = it['s']
        lead, trail = s[:1] == ' ', s[-1:] == ' '
        if code_marks and it['mono']:
            s = (' ' if lead else '') + '`' + s.strip() + '`' + (' ' if trail else '')
        if prev is not None:
            gap = it['x'] - (prev['x'] + prev['w'])
            a, b = out.rstrip()[-1:], s.lstrip()[:1]
            if not out.endswith(' ') and not s.startswith(' ') and gap > 2.0 and (a.isascii() or b.isascii() or '`' in (a, b)) \
                    and a not in '（「' and b not in '）」，。、；：':
                out += ' '
        out += s
        prev = it
    out = re.sub(r' {2,}', ' ', out)
    return out.replace('``', '')


def code_text(its):
    # 程式碼行：依等寬字元寬度還原項目間之空白
    out, prev = '', None
    cw = None
    for it in its:
        if it['mono'] and it['s'].strip():
            cw = it['w'] / len(it['s'])
            break
    cw = cw or 5.6
    for it in its:
        if prev is not None:
            gap = it['x'] - (prev['x'] + prev['w'])
            if gap > cw * 0.5:
                out += ' ' * max(1, round(gap / cw))
        out += it['s']
        prev = it
    return out.rstrip()


def joinlines(a, b, a_raw_space):
    if not a:
        return b
    if a.endswith(' '):
        return a + b.lstrip()
    x, y = a[-1], b[:1]
    if a_raw_space and (x.isascii() or y.isascii()):
        return a + ' ' + b
    if (is_ascii_word(x) or x == '`') and (is_ascii_word(y) or y == '`'):
        return a + ' ' + b
    return a + b


CJK = r'[\u4e00-\u9fff]'


def norm(s):
    parts = re.split(r'(`[^`]+`)', s)
    for i, seg in enumerate(parts):
        if i % 2 == 0:
            seg = re.sub(f'({CJK})([A-Za-z0-9])', r'\1 \2', seg)
            seg = re.sub(f'([A-Za-z0-9])({CJK})', r'\1 \2', seg)
            seg = re.sub(r'([，。、；：！？（「）」])\s+', r'\1', seg)
            seg = re.sub(r'\s+([，。、；：！？）」])', r'\1', seg)
            parts[i] = seg
    s = ''.join(parts)
    s = re.sub(r'([-/._])` ?`', r'\1', s)            # 換行切斷之程式碼名稱接回
    s = re.sub(f'({CJK})(`)', r'\1 \2', s)          # 中文後接程式碼
    s = re.sub(f'(`[^`]+`)({CJK})', r'\1 \2', s)      # 程式碼後接中文
    return re.sub(r' {2,}', ' ', s).strip()


def near(v, t, tol=4):
    return abs(v - t) <= tol


out = []
state = None  # None | 'table' | 'code'
para = None
tbl = None
code = None


def flush_para():
    global para
    if para:
        t = para['text'].strip()
        kind = para['kind']
        if kind == 'P' and para['nlines'] == 1 and len(t) <= 30 and not re.search(r'[。；：！？」）]$', t):
            kind = 'LBL'
        out.append(f'{kind}|{norm(t)}')
        para = None


def flush_table():
    global tbl
    if not tbl:
        return
    cols = tbl['cols']
    out.append(f'TBL|{tbl["caption"]}')
    header_txt = None
    for ri, row in enumerate(tbl['rows']):
        cells = [[] for _ in cols]
        for ln in row:
            for it in ln['items']:
                ci = max([i for i, cx in enumerate(cols) if it['x'] >= cx - 8] or [0])
                cells[ci].append((ln['y'], it))
        texts = []
        for c in cells:
            c.sort(key=lambda a: (round(a[0], 0), a[1]['x']))
            txt, last_y, group = '', None, []
            for y, it in c:
                if last_y is not None and abs(y - last_y) > 2:
                    txt = joinlines(txt, join_text(group), group[-1]['s'].endswith(' '))
                    group = []
                group.append(it)
                last_y = y
            if group:
                txt = joinlines(txt, join_text(group), False)
            # 窄欄內長識別字被硬切換行：相鄰程式碼片段直接接回
            texts.append(re.sub(r'([A-Za-z0-9_:."(])` ?`([A-Za-z0-9_.()"])', r'\1\2', norm(txt)))
        line = '¦'.join(texts)
        if ri == 0:
            header_txt = line
        elif line == header_txt:
            continue  # 跨頁重複表頭
        out.append('R|' + line)
    out.append('END')
    tbl = None


def flush_code():
    global code
    if code:
        out.append(f'CODE|{code["caption"]}')
        merged = []
        for l in code['lines']:
            # PDF 自動換行：續行自第 0 欄開始，且前一行未以 ; { } ) 結束
            if merged and l and not l.startswith((' ', ')', '}', ']')) and merged[-1].rstrip()[-1:] not in ';{})' and len(merged[-1]) >= 36:
                merged[-1] = merged[-1].rstrip() + ' ' + l
            else:
                merged.append(l)
        out.extend('C|' + l for l in merged)
        out.append('END')
        code = None


for pn, items in load_pages():
    if pn <= 3:
        continue  # 封面、目錄
    for ln in build_lines(items):
        txt = join_text(ln['items'])
        raw = ''.join(i['s'] for i in ln['items'])
        x, size = ln['x'], ln['size']
        mcap = re.match(r'^(表|程式)\s*(\d+)[\s\u3000]*(.*)$', txt)
        if size == 17 and mcap and not near(x, 90.7, 3):
            flush_para(); flush_table(); flush_code()
            if mcap.group(1) == '表':
                tbl = dict(caption=mcap.group(3).strip(), rows=[], cols=None, last_y=None, page=pn)
                state = 'table'
            else:
                code = dict(caption=mcap.group(3).strip(), lines=[])
                state = 'code'
            continue
        if state == 'table':
            if size <= 14 and x >= 84:
                if tbl['cols'] is None:
                    cols, prev_end = [], None
                    for i in ln['items']:
                        if prev_end is None or i['x'] - prev_end > 3:
                            cols.append(i['x'])
                        prev_end = i['x'] + i['w']
                    tbl['cols'] = cols
                    tbl['rows'].append([ln])
                elif tbl['last_y'] is None or tbl['page'] != pn or ln['y'] - tbl['last_y'] > 16:
                    tbl['rows'].append([ln])
                else:
                    tbl['rows'][-1].append(ln)
                tbl['last_y'], tbl['page'] = ln['y'], pn
                continue
            flush_table(); state = None
        if state == 'code':
            if (ln['monor'] > 0.3 and near(x, 83.4, 6)) or (ln['monor'] > 0 and 83 <= x < 100 and size <= 14):
                code['lines'].append(code_text(ln['items']))
                continue
            flush_code(); state = None
        if size == 24 and re.match(r'^[壹貳參肆伍]、', txt):
            flush_para(); out.append('H1|' + txt.split('、', 1)[1]); continue
        if size == 21 and re.match(r'^[一二三四五六七八九十]+、', txt):
            flush_para(); out.append('H2|' + txt.split('、', 1)[1]); continue
        if size == 20 and re.match(r'^（[一二三四五六七八九十]+）', txt):
            flush_para(); out.append('H3|' + re.sub(r'^（[一二三四五六七八九十]+）', '', txt)); continue
        if size == 17 and near(x, 90.7, 3):
            if para and para['kind'] == 'Q' and (para['page'] != pn or ln['y'] - para['last_y'] < 30):
                para['text'] = joinlines(para['text'], txt, para['raw'].endswith(' '))
                para['last_y'], para['page'], para['raw'] = ln['y'], pn, raw
                para['nlines'] += 1
            else:
                flush_para(); para = dict(kind='Q', text=txt, last_y=ln['y'], page=pn, nlines=1, raw=raw)
            continue
        if size == 15:
            if para and para['kind'] == 'NOTE':
                para['text'] = joinlines(para['text'], txt, para['raw'].endswith(' '))
                para['raw'] = raw; para['nlines'] += 1
            else:
                flush_para(); para = dict(kind='NOTE', text=txt, last_y=ln['y'], page=pn, nlines=1, raw=raw)
            continue
        if near(x, 103.4, 6):
            flush_para(); para = dict(kind='P', text=txt, last_y=ln['y'], page=pn, nlines=1, raw=raw)
            continue
        if x < 100 and para and para['kind'] == 'P' and (para['page'] != pn or ln['y'] - para['last_y'] < 30):
            para['text'] = joinlines(para['text'], txt, para['raw'].endswith(' '))
            para['last_y'], para['page'], para['raw'] = ln['y'], pn, raw
            para['nlines'] += 1
            continue
        flush_para()
        out.append(f'??|p{pn} x{x:.0f} s{size}|{txt}')
flush_para(); flush_table(); flush_code()
open(sys.argv[2], 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print(len(out), 'lines;', sum(1 for l in out if l.startswith('TBL')), 'tables;', sum(1 for l in out if l.startswith('CODE')), 'code;',
      sum(1 for l in out if l.startswith('??')), 'unknown')
