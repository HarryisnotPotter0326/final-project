# 產生新版使用案例圖（總覽＋UC-01～05）與泳道圖之草稿，供使用者確認；不寫入交付資料夾
# 用法：python3 -I gen_newuc.py <輸出資料夾>
import pathlib, sys

OUT = pathlib.Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)

HEAD = '''!include _style.iuml
skinparam packageStyle rectangle
skinparam UsecaseBackgroundColor #FFFFFF
skinparam UsecaseBorderColor #2F3B4C
skinparam UsecaseFontSize 13
skinparam ActorFontSize 13
skinparam RectangleFontSize 15
skinparam RectangleFontStyle bold
skinparam ArrowFontSize 11
'''
CORE = '#F8A398'
SYS = '中央補習班內部管理系統'

# ---------- 使用案例總覽圖 ----------
overview = f'''@startuml N01_usecase_overview
{HEAD}left to right direction
actor "行政人員" as BR
actor "總部管理者" as HQ
actor "時間" as T
rectangle "{SYS}" {{
  usecase "登入與登出" as U06
  usecase "維護學校、科目與年級" as U09
  usecase "管理老師與試算時薪" as U10
  usecase "管理學生" as U12
  usecase "開立繳費單" as U01 {CORE}
  usecase "確認收款" as U02 {CORE}
  usecase "管理課表模板並產生課程" as U13
  usecase "安排課程" as U03 {CORE}
  usecase "課程點名" as U04 {CORE}
  usecase "查詢繳費狀況並通知家長" as U14
  usecase "查看營運統計" as U16
  usecase "管理助理帳號" as U07
  usecase "維護分部與學費設定" as U08
  usecase "設定加薪規則" as U11
  usecase "通知分部繳費" as U15
  usecase "學年轉換" as U05 {CORE}
  usecase "自動開立續費繳費單" as U17
  usecase "自動執行學年轉換" as U18
}}
HQ -up-|> BR
BR -- U06
BR -- U09
BR -- U10
BR -- U12
BR -- U01
BR -- U02
BR -- U13
BR -- U03
BR -- U04
BR -- U14
BR -- U16
HQ -- U07
HQ -- U08
HQ -- U11
HQ -- U15
HQ -- U05
U17 -- T
U18 -- T
@enduml
'''

def core(name, actor, uc, others, rels):
    body = '\n'.join(f'  usecase "{t}" as {a}' for a, t in others)
    return f'''@startuml {name}
{HEAD}left to right direction
actor "{actor}" as A
rectangle "{SYS}" {{
  usecase "{uc}" as C {CORE}
{body}
}}
A -- C
{rels}
@enduml
'''

cores = {
    'N02_ucc_uc01': core('N02_ucc_uc01', '行政人員', '開立繳費單', [('I1', '試算學費'), ('E1', '匯入歷史繳費單')],
                         'C ..> I1 : <<include>>\nC <.. E1 : <<extend>>'),
    'N03_ucc_uc02': core('N03_ucc_uc02', '行政人員', '確認收款', [('G1', '列印收據並標記已繳費'), ('G2', '修改繳費狀態')],
                         'C <|-- G1\nC <|-- G2'),
    'N04_ucc_uc03': core('N04_ucc_uc03', '行政人員', '安排課程', [('I1', '檢查排課額度'), ('E1', '拆課')],
                         'C ..> I1 : <<include>>\nC <.. E1 : <<extend>>'),
    'N05_ucc_uc04': core('N05_ucc_uc04', '行政人員', '課程點名', [('I1', '更新已上課時數')],
                         'C ..> I1 : <<include>>'),
    'N06_ucc_uc05': core('N06_ucc_uc05', '總部管理者', '學年轉換', [('I1', '預覽升級規則與影響人數'), ('E1', '設定自動執行時間')],
                         'C ..> I1 : <<include>>\nC <.. E1 : <<extend>>'),
}
(OUT / 'N01_usecase_overview.puml').write_text(overview, encoding='utf-8')
for k, v in cores.items():
    (OUT / f'{k}.puml').write_text(v, encoding='utf-8')

# ---------- 泳道圖（SVG，含橫向階段） ----------
LANES = ['行政人員', '系統', '系統排程', '總部管理者']
PHASES = [('階段1　建檔', 0, 2), ('階段2　開單與收款', 3, 6), ('階段3　排課與點名', 7, 11),
          ('階段4　續費與通知', 12, 15), ('階段5　學年轉換', 16, 18)]
TITLE_H, HEAD_H, PH_W, LANE_W, RH = 44, 38, 40, 220, 74
BW, BH, DW, DH = 172, 44, 160, 58
W = PH_W + LANE_W * len(LANES)
NROWS = 19
H = TITLE_H + HEAD_H + RH * NROWS
FONT = "Microsoft JhengHei UI"
FILL, STROKE, TERM, NOTE = '#EAF1F8', '#2F3B4C', '#FFF2B3', '#FFFFFF'

def cx(col): return PH_W + LANE_W * col + LANE_W / 2
def cy(row): return TITLE_H + HEAD_H + RH * row + RH / 2

N = {}
def node(i, kind, col, row, text): N[i] = (kind, col, row, text)
node('s', 'term', 0, 0, '開始')
node('n1', 'box', 0, 1, '建立學生與老師資料')
node('n2', 'box', 0, 2, '建立課表模板並安排課程')
node('n3', 'box', 0, 3, '開立繳費單')
node('n4', 'box', 1, 4, '試算學費\n存成「未繳費」')
node('n5', 'box', 0, 5, '收款後列印收據\n或改為已繳費')
node('n6', 'box', 1, 6, '標記已繳費\n增加已購時數')
node('n7', 'box', 0, 7, '新增課程')
node('d1', 'dia', 1, 8, '可排時數足夠？')
node('n8', 'box', 0, 8, '先開立繳費單\n並完成收款')
node('n9', 'box', 1, 9, '建立課程\n與出席紀錄')
node('n10', 'box', 0, 10, '上課後點名')
node('n11', 'box', 1, 11, '扣除已上課時數')
node('n12', 'box', 2, 12, '找出剩餘時數\n≤ 已購 25% 的學生')
node('n13', 'box', 2, 13, '自動開立\n續費繳費單')
node('n14', 'box', 3, 14, '通知分部繳費')
node('n15', 'box', 0, 15, '通知家長\n並標記已通知')
node('n16', 'box', 3, 16, '設定或手動執行\n學年轉換')
node('n17', 'box', 1, 17, '學生升級\n至下一年級')
node('e', 'term', 1, 18, '結束')

def top(i):
    k, c, r, _ = N[i]; return cx(c), cy(r) - (DH / 2 if k == 'dia' else BH / 2)
def bottom(i):
    k, c, r, _ = N[i]; return cx(c), cy(r) + (DH / 2 if k == 'dia' else BH / 2)

svg = []
def add(s): svg.append(s)
def text(x, y, t, size=13, weight='normal', anchor='middle', extra=''):
    lines = t.split('\n'); lh = size * 1.3; y0 = y - lh * (len(lines) - 1) / 2
    for j, ln in enumerate(lines):
        add(f'<text x="{x:.1f}" y="{y0 + j * lh:.1f}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" '
            f'text-anchor="{anchor}" dominant-baseline="central" fill="{STROKE}" {extra}>{ln}</text>')

add(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">')
add('<defs><marker id="ah" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto"><path d="M0,0 L10,4 L0,8 z" fill="#2F3B4C"/></marker></defs>')
add(f'<rect x="0" y="0" width="{W}" height="{H}" fill="#FFFFFF" stroke="{STROKE}" stroke-width="1.5"/>')
add(f'<rect x="0" y="0" width="{W}" height="{TITLE_H}" fill="#D9E6F2" stroke="{STROKE}"/>')
text(14, TITLE_H / 2, '補習班營運主流程', 16, 'bold', 'start')
for i, ln in enumerate(LANES):
    x = PH_W + LANE_W * i
    add(f'<rect x="{x}" y="{TITLE_H}" width="{LANE_W}" height="{HEAD_H}" fill="#EAF1F8" stroke="{STROKE}"/>')
    text(x + LANE_W / 2, TITLE_H + HEAD_H / 2, ln, 14, 'bold')
    add(f'<line x1="{x}" y1="{TITLE_H}" x2="{x}" y2="{H}" stroke="{STROKE}" stroke-width="1"/>')
add(f'<rect x="0" y="{TITLE_H}" width="{PH_W}" height="{HEAD_H}" fill="#EAF1F8" stroke="{STROKE}"/>')
for name, r0, r1 in PHASES:
    y0 = TITLE_H + HEAD_H + RH * r0; y1 = TITLE_H + HEAD_H + RH * (r1 + 1)
    add(f'<rect x="0" y="{y0}" width="{PH_W}" height="{y1 - y0}" fill="#F3F6FA" stroke="{STROKE}"/>')
    add(f'<line x1="0" y1="{y1}" x2="{W}" y2="{y1}" stroke="{STROKE}" stroke-width="1"/>')
    my = (y0 + y1) / 2
    add(f'<text x="{PH_W / 2}" y="{my}" font-family="{FONT}" font-size="13" font-weight="bold" fill="{STROKE}" '
        f'text-anchor="middle" dominant-baseline="central" transform="rotate(-90 {PH_W / 2} {my})">{name}</text>')

def line(pts, label=None, lpos=None):
    d = 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts)
    add(f'<path d="{d}" fill="none" stroke="{STROKE}" stroke-width="1.3" marker-end="url(#ah)"/>')
    if label:
        text(lpos[0], lpos[1], label, 12, 'bold')
def flow(a, b, label=None):
    x1, y1 = bottom(a); x2, y2 = top(b)
    if abs(x1 - x2) < 1:
        line([(x1, y1), (x2, y2)], label, (x1 + 12, (y1 + y2) / 2))
    else:
        ra, rb = N[a][2], N[b][2]
        crosses = any(ra <= e < rb for _, _, e in PHASES)
        ym = y1 + 9 if crosses else (y1 + y2) / 2   # 跨階段時，水平段留在原階段內，不與階段線重疊
        line([(x1, y1), (x1, ym), (x2, ym), (x2, y2)], label, (x1 + 12, ym - 9))

for a, b in [('s', 'n1'), ('n1', 'n2'), ('n2', 'n3'), ('n3', 'n4'), ('n4', 'n5'), ('n5', 'n6'), ('n6', 'n7'), ('n7', 'd1'),
             ('n9', 'n10'), ('n10', 'n11'), ('n11', 'n12'), ('n12', 'n13'), ('n13', 'n14'), ('n14', 'n15'),
             ('n15', 'n16'), ('n16', 'n17'), ('n17', 'e')]:
    flow(a, b)
flow('d1', 'n9', '是')
y8 = cy(8)
line([(cx(1) - DW / 2, y8), (cx(0) + BW / 2, y8)], '否', ((cx(1) - DW / 2 + cx(0) + BW / 2) / 2, y8 - 10))
xl = PH_W + 12
line([(cx(0) - BW / 2, y8), (xl, y8), (xl, cy(3)), (cx(0) - BW / 2, cy(3))])

for i, (k, c, r, t) in N.items():
    x, y = cx(c), cy(r)
    if k == 'box':
        add(f'<rect x="{x - BW / 2}" y="{y - BH / 2}" width="{BW}" height="{BH}" rx="4" fill="{FILL}" stroke="{STROKE}" stroke-width="1.3"/>')
    elif k == 'term':
        add(f'<rect x="{x - 60}" y="{y - BH / 2 + 4}" width="120" height="{BH - 8}" rx="18" fill="{TERM}" stroke="{STROKE}" stroke-width="1.3"/>')
    else:
        add(f'<polygon points="{x},{y - DH / 2} {x + DW / 2},{y} {x},{y + DH / 2} {x - DW / 2},{y}" fill="#FFFFFF" stroke="{STROKE}" stroke-width="1.3"/>')
    text(x, y, t, 13)

def note(col, row, t, target):
    x, y = cx(col), cy(row)
    add(f'<ellipse cx="{x}" cy="{y}" rx="98" ry="27" fill="{NOTE}" stroke="#6B7785" stroke-width="1.2" stroke-dasharray="5,4"/>')
    text(x, y, t, 11.5)
    k, c, r, _ = N[target]
    half = DW / 2 if k == 'dia' else BW / 2
    if col > c:   # 註記在右：由註記左緣連到節點右緣
        x1, x2 = x - 98, cx(c) + half
    else:         # 註記在左：由註記右緣連到節點左緣
        x1, x2 = x + 98, cx(c) - half
    add(f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{cy(r)}" stroke="#6B7785" stroke-width="1" stroke-dasharray="4,3"/>')
note(2, 4, '未繳費的繳費單\n不計入已購時數', 'n4')
note(2, 8, '可排時數＝已購 − 已消耗\n− 已預約未點名', 'd1')
note(3, 12, '每日 22:00\n自動檢查', 'n12')
note(2, 16, '也可由系統排程\n在設定時間自動執行', 'n16')
add('</svg>')
(OUT / 'N07_swimlane_business_flow.svg').write_text('\n'.join(svg), encoding='utf-8')
print('written', sorted(p.name for p in OUT.iterdir()))

# ---------- 使用案例總覽圖（SVG 自行排版：含 include／extend；一般化線繞過系統框上方） ----------
# A 欄：行政人員之使用案例（靠左）；B 欄：被 include／extend 之使用案例（置中）；C 欄：總部管理者之使用案例（靠右）
A = {0: '登入與登出', 1: '維護學校、科目與年級', 2: '管理老師與試算時薪', 3: '管理學生', 4: '開立繳費單*', 5: '確認收款*',
     6: '查詢繳費狀況並通知家長', 7: '管理課表模板並產生課程', 8: '安排課程*', 9: '課程點名*', 10: '查看營運統計'}
B = {'tuition': (3.4, '試算學費'), 'history': (4.6, '匯入歷史繳費單'), 'quota': (7.5, '檢查排課額度'),
     'split': (8.7, '拆課'), 'hours': (9.8, '更新已上課時數')}
C = {1: '管理助理帳號', 2: '維護分部與學費設定', 3: '設定加薪規則', 4: '通知分部繳費', 5: '學年轉換*'}
CSUB = {'preview': (6.7, '預覽升級規則與影響人數')}
B['autotime'] = (5.9, '設定自動執行時間')
GAP, TOP0 = 70, 150
BX0, BX1, AX0, BXC, CX1, OW = 200, 980, 270, 655, 930, 1180
OH = TOP0 + GAP * 11 + 10
COREF = '#F8A398'
o = []
def ot(x, y, t, size=15, weight='normal', anchor='middle'):
    o.append(f'<text x="{x:.1f}" y="{y:.1f}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" '
             f'text-anchor="{anchor}" dominant-baseline="central" fill="{STROKE}">{t}</text>')
def oy(row): return TOP0 + GAP * row + GAP / 2 - 30
def actor(x, y, name):
    o.append(f'<circle cx="{x}" cy="{y - 40}" r="13" fill="#FFFFFF" stroke="{STROKE}" stroke-width="1.5"/>')
    o.append(f'<line x1="{x}" y1="{y - 27}" x2="{x}" y2="{y + 8}" stroke="{STROKE}" stroke-width="1.5"/>')
    o.append(f'<line x1="{x - 22}" y1="{y - 15}" x2="{x + 22}" y2="{y - 15}" stroke="{STROKE}" stroke-width="1.5"/>')
    o.append(f'<line x1="{x}" y1="{y + 8}" x2="{x - 17}" y2="{y + 34}" stroke="{STROKE}" stroke-width="1.5"/>')
    o.append(f'<line x1="{x}" y1="{y + 8}" x2="{x + 17}" y2="{y + 34}" stroke="{STROKE}" stroke-width="1.5"/>')
    ot(x, y + 52, name, 15)
shapes = []
def oval(x, y, t, align):
    core = t.endswith('*'); t = t.rstrip('*')
    rx, ry = max(62, len(t) * 8.4 + 26), 24
    x = x + rx if align == 'L' else x - rx if align == 'R' else x
    shapes.append((x, y, rx, ry, core, t))
    return (x, y, rx, ry)
def edge(e, tx, ty):
    ox, oy_, rx, ry = e; dx, dy = tx - ox, ty - oy_; k = 1 / ((dx / rx) ** 2 + (dy / ry) ** 2) ** 0.5
    return ox + dx * k, oy_ + dy * k
lines = []
def assoc(e, ax, ay):
    ox, oy_, rx, ry = e
    px, py = (ox - rx, oy_) if ax < ox else (ox + rx, oy_)
    lines.append(f'<line x1="{ax:.1f}" y1="{ay:.1f}" x2="{px:.1f}" y2="{py:.1f}" stroke="{STROKE}" stroke-width="1.2"/>')
def dep(src, dst, label):
    x1, y1 = edge(src, dst[0], dst[1]); x2, y2 = edge(dst, src[0], src[1])
    lines.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{STROKE}" stroke-width="1.2" stroke-dasharray="7,5" marker-end="url(#open)"/>')
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    lines.append(f'<rect x="{mx - 34}" y="{my - 9}" width="68" height="18" fill="#FFFFFF"/>')
    lines.append(f'<text x="{mx:.1f}" y="{my:.1f}" font-family="{FONT}" font-size="12" text-anchor="middle" dominant-baseline="central" fill="{STROKE}">«{label}»</text>')

Ae = {r: oval(AX0, oy(r), t, 'L') for r, t in A.items()}
Be = {k: oval(BXC, oy(r), t, 'M') for k, (r, t) in B.items()}
Ce = {r: oval(CX1, oy(r), t, 'R') for r, t in C.items()}
Se = {k: oval(CX1, oy(r), t, 'R') for k, (r, t) in CSUB.items()}
BRx, BRy = 100, oy(5)
HQx, HQy = 1090, oy(3)
for e in Ae.values(): assoc(e, BRx + 24, BRy - 12)
for e in Ce.values(): assoc(e, HQx - 24, HQy - 12)
dep(Ae[4], Be['tuition'], 'include')
dep(Be['history'], Ae[4], 'extend')
dep(Ae[7], Be['quota'], 'include')
dep(Ae[8], Be['quota'], 'include')
dep(Be['split'], Ae[8], 'extend')
dep(Ae[9], Be['hours'], 'include')
dep(Ce[5], Se['preview'], 'include')
dep(Be['autotime'], Ce[5], 'extend')

o.append(f'<svg xmlns="http://www.w3.org/2000/svg" width="{OW}" height="{OH}" viewBox="0 0 {OW} {OH}">')
o.append('<defs><marker id="open" markerWidth="12" markerHeight="10" refX="11" refY="5" orient="auto"><path d="M0,0 L11,5 L0,10" fill="none" stroke="#2F3B4C" stroke-width="1.3"/></marker></defs>')
o.append(f'<rect x="0" y="0" width="{OW}" height="{OH}" fill="#FFFFFF"/>')
o.append(f'<rect x="{BX0}" y="{TOP0 - 70}" width="{BX1 - BX0}" height="{OH - TOP0 + 60}" rx="8" fill="#FFFFFF" stroke="#6B7785" stroke-width="1.5"/>')
ot((BX0 + BX1) / 2, TOP0 - 45, '中央補習班內部管理系統', 18, 'bold')
o.extend(lines)
for x, y, rx, ry, core, t in shapes:
    o.append(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{COREF if core else "#FFFFFF"}" stroke="{STROKE}" stroke-width="1.3"/>')
    ot(x, y, t, 15)
actor(BRx, BRy, '行政人員'); actor(HQx, HQy, '總部管理者')
gy = 40; tip = BRy - 55
o.append(f'<path d="M{HQx},{HQy - 55} L{HQx},{gy} L{BRx},{gy} L{BRx},{tip - 16}" fill="none" stroke="{STROKE}" stroke-width="1.3"/>')
o.append(f'<polygon points="{BRx},{tip} {BRx - 10},{tip - 17} {BRx + 10},{tip - 17}" fill="#FFFFFF" stroke="{STROKE}" stroke-width="1.3"/>')
o.append('</svg>')
(OUT / 'N01_usecase_overview.svg').write_text('\n'.join(o), encoding='utf-8')
print('overview svg written')
