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
  usecase "新增課程" as U03 {CORE}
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

MODF = '#F7F9FC;line:9AA5B1'


def core(name, actor, uc, others, rels, module, color=CORE):
    body = '\n'.join(f'    usecase "{t}" as {a}' for a, t in others)
    return f'''@startuml {name}
{HEAD}left to right direction
actor "{actor}" as A
rectangle "{SYS}" {{
  rectangle "{module}" {MODF} {{
    usecase "{uc}" as C {color}
{body}
  }}
}}
A -- C
{rels}
@enduml
'''

cores = {
    'N02_ucc_uc01': core('N02_ucc_uc01', '行政人員', '開立繳費單', [('I1', '試算學費'), ('E1', '匯入歷史繳費單')],
                         'C ..> I1 : <<include>>\nC <.. E1 : <<extend>>', '4.0 學生與繳費模組'),
    'N03_ucc_uc02': core('N03_ucc_uc02', '行政人員', '確認收款', [('G1', '列印收據並標記已繳費'), ('G2', '修改繳費狀態')],
                         'C <|-- G1\nC <|-- G2', '4.0 學生與繳費模組'),
    'N04_ucc_uc03': core('N04_ucc_uc03', '行政人員', '新增課程', [('I1', '檢查排課額度'), ('E1', '拆課')],
                         'C ..> I1 : <<include>>\nC <.. E1 : <<extend>>', '5.0 課程管理模組'),
    'N05_ucc_uc04': core('N05_ucc_uc04', '行政人員', '課程點名', [('I1', '更新已上課時數')],
                         'C ..> I1 : <<include>>', '5.0 課程管理模組'),
    'N06_ucc_uc05': core('N06_ucc_uc05', '總部管理者', '學年轉換', [('I1', '預覽升級規則與影響人數'), ('E1', '設定自動執行時間')],
                         'C ..> I1 : <<include>>\nC <.. E1 : <<extend>>', '7.0 首頁與系統設定模組'),
    'U06_ucc_uc06': core('U06_ucc_uc06', '行政人員', '登入與登出', [], '', '1.0 帳號與權限模組', ''),
    'U07_ucc_uc07': core('U07_ucc_uc07', '總部管理者', '管理助理帳號', [], '', '1.0 帳號與權限模組', ''),
    'U08_ucc_uc08': core('U08_ucc_uc08', '行政人員', '維護學校、科目與年級', [], '', '2.0 主檔維護模組', ''),
    'U09_ucc_uc09': core('U09_ucc_uc09', '總部管理者', '維護分部與學費設定', [], '', '2.0 主檔維護模組', ''),
    'U10_ucc_uc10': core('U10_ucc_uc10', '行政人員', '管理老師與試算時薪', [], '', '3.0 老師管理模組', ''),
    'U11_ucc_uc11': core('U11_ucc_uc11', '總部管理者', '設定加薪規則', [], '', '3.0 老師管理模組', ''),
    'U12_ucc_uc12': core('U12_ucc_uc12', '行政人員', '管理學生', [], '', '4.0 學生與繳費模組', ''),
    'U13_ucc_uc13': core('U13_ucc_uc13', '行政人員', '查看學生課表', [], '', '4.0 學生與繳費模組', ''),
    'U14_ucc_uc14': core('U14_ucc_uc14', '行政人員', '管理課表模板並產生課程', [], '', '5.0 課程管理模組', ''),
    'U15_ucc_uc15': core('U15_ucc_uc15', '行政人員', '查詢繳費狀況並通知家長', [], '', '6.0 通知與警訊模組', ''),
    'U16_ucc_uc16': core('U16_ucc_uc16', '總部管理者', '通知分部繳費', [], '', '6.0 通知與警訊模組', ''),
    'U17_ucc_uc17': core('U17_ucc_uc17', '行政人員', '查看分部繳費通知', [], '', '6.0 通知與警訊模組', ''),
    'U18_ucc_uc18': core('U18_ucc_uc18', '行政人員', '查看營運統計', [], '', '7.0 首頁與系統設定模組', ''),
}
(OUT / 'N01_usecase_overview.puml').write_text(overview, encoding='utf-8')
for k, v in cores.items():
    (OUT / f'{k}.puml').write_text(v, encoding='utf-8')

# ---------- 泳道圖（SVG，含橫向階段） ----------
LANES = ['行政人員', '系統', '系統排程', '總部管理者']
PHASES = [('階段0　系統設定', 0, 5), ('階段1　建檔', 6, 7), ('階段2　開單與收款', 8, 11), ('階段3　排課與點名', 12, 17),
          ('階段4　繳費追蹤與通知', 18, 23), ('階段5　學年轉換', 24, 26)]
TITLE_H, HEAD_H, PH_W, LANE_W, RH = 44, 38, 40, 220, 66
BW, BH, DW, DH = 172, 44, 160, 58
W = PH_W + LANE_W * len(LANES)
NROWS = 27
H = TITLE_H + HEAD_H + RH * NROWS
FONT = "Microsoft JhengHei UI"
FILL, STROKE, TERM, NOTE = '#EAF1F8', '#2F3B4C', '#FFF2B3', '#FFFFFF'

def cx(col): return PH_W + LANE_W * col + LANE_W / 2
def cy(row): return TITLE_H + HEAD_H + RH * row + RH / 2

N = {}
def node(i, kind, col, row, text): N[i] = (kind, col, row, text)
node('s', 'term', 3, 0, '開始')
node('h1', 'box', 3, 1, '登入後維護\n分部與學費設定')
node('h2', 'box', 3, 2, '建立助理帳號')
node('h3', 'box', 3, 3, '設定加薪規則')
node('a1', 'box', 0, 4, '登入並查看\n首頁統計')
node('a2', 'box', 0, 5, '維護學校、\n科目與年級')
node('n1', 'box', 0, 6, '建立學生與老師資料')
node('n2', 'box', 0, 7, '建立課表模板並安排課程')
node('n3', 'box', 0, 8, '開立繳費單')
node('n4', 'box', 1, 9, '試算學費\n存成「未繳費」')
node('n5', 'box', 0, 10, '收款後列印收據\n或改為已繳費')
node('n6', 'box', 1, 11, '標記已繳費\n增加已購時數')
node('n7', 'box', 0, 12, '新增課程')
node('d1', 'dia', 1, 13, '可排時數足夠？')
node('n8', 'box', 0, 13, '先開立繳費單\n並完成收款')
node('n9', 'box', 1, 14, '建立課程\n與出席紀錄')
node('u13', 'box', 0, 15, '於學生課表\n確認課程')
node('n10', 'box', 0, 16, '上課後點名')
node('n11', 'box', 1, 17, '扣除已上課時數')
node('n12', 'box', 2, 18, '找出剩餘時數\n≤ 已購 25% 的學生')
node('n13', 'box', 2, 19, '自動開立\n續費繳費單')
node('q1', 'box', 3, 20, '查詢未繳費或\n即將到期之繳費單')
node('n14', 'box', 3, 21, '通知分部繳費')
node('u17', 'box', 0, 22, '查看分部\n繳費通知')
node('n15', 'box', 0, 23, '通知家長\n並標記已通知')
node('n16', 'box', 3, 24, '設定或手動執行\n學年轉換')
node('n17', 'box', 1, 25, '學生升級\n至下一年級')
node('e', 'term', 1, 26, '結束')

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

for a, b in [('s', 'h1'), ('h1', 'h2'), ('h2', 'h3'), ('h3', 'a1'), ('a1', 'a2'), ('a2', 'n1'),
             ('n1', 'n2'), ('n2', 'n3'), ('n3', 'n4'), ('n4', 'n5'), ('n5', 'n6'), ('n6', 'n7'), ('n7', 'd1'),
             ('n9', 'u13'), ('u13', 'n10'), ('n10', 'n11'), ('n11', 'n12'), ('n12', 'n13'), ('n13', 'q1'), ('q1', 'n14'),
             ('n14', 'u17'), ('u17', 'n15'), ('n15', 'n16'), ('n16', 'n17'), ('n17', 'e')]:
    flow(a, b)
flow('d1', 'n9', '是')
y8 = cy(N['d1'][2])
line([(cx(1) - DW / 2, y8), (cx(0) + BW / 2, y8)], '否', ((cx(1) - DW / 2 + cx(0) + BW / 2) / 2, y8 - 10))
xl = PH_W + 12
line([(cx(0) - BW / 2, y8), (xl, y8), (xl, cy(N['n3'][2])), (cx(0) - BW / 2, cy(N['n3'][2]))])

for i, (k, c, r, t) in N.items():
    x, y = cx(c), cy(r)
    if k == 'box':
        add(f'<rect x="{x - BW / 2}" y="{y - BH / 2}" width="{BW}" height="{BH}" rx="4" fill="{FILL}" stroke="{STROKE}" stroke-width="1.3"/>')
    elif k == 'term':
        add(f'<rect x="{x - 60}" y="{y - BH / 2 + 4}" width="120" height="{BH - 8}" rx="18" fill="{TERM}" stroke="{STROKE}" stroke-width="1.3"/>')
    else:
        add(f'<polygon points="{x},{y - DH / 2} {x + DW / 2},{y} {x},{y + DH / 2} {x - DW / 2},{y}" fill="#FFFFFF" stroke="{STROKE}" stroke-width="1.3"/>')
    text(x, y, t, 13)

# 對應之使用案例編號（B 文件第 3.2 節）：標於活動框右上角；系統排程之自動開單沒有使用者，不屬於任何使用案例
UCTAG = {'h1': 'UC-06、UC-09', 'h2': 'UC-07', 'h3': 'UC-11', 'a1': 'UC-06、UC-18', 'a2': 'UC-08', 'u13': 'UC-13', 'u17': 'UC-17',
         'n1': 'UC-12、UC-10', 'n2': 'UC-14', 'n3': 'UC-01', 'n4': 'UC-01', 'n5': 'UC-02', 'n6': 'UC-02', 'n7': 'UC-03',
         'n8': 'UC-01、UC-02', 'n9': 'UC-03', 'n10': 'UC-04', 'n11': 'UC-04', 'q1': 'UC-15', 'n14': 'UC-16', 'n15': 'UC-15',
         'n16': 'UC-05', 'n17': 'UC-05'}
for i, tag in UCTAG.items():
    k, c, r, _ = N[i]
    bw = len(tag) * 6.6 + 12
    bx, by = cx(c) + BW / 2 + 6 - bw, cy(r) - BH / 2 - 13
    add(f'<rect x="{bx:.1f}" y="{by:.1f}" width="{bw:.1f}" height="17" rx="8" fill="#FFFFFF" stroke="{STROKE}" stroke-width="1"/>')
    text(bx + bw / 2, by + 8.5, tag, 10.5, 'bold')
text(W - 14, TITLE_H / 2, '活動右上角為使用案例編號；實線橢圓為業務規則，虛線橢圓為註記', 12, 'normal', 'end')

def note(col, row, t, target, kind='note'):
    # kind='rule'：業務規則（實線、淡黃底）；kind='note'：註記（虛線、白底）
    x, y = cx(col), cy(row)
    if kind == 'rule':
        add(f'<ellipse cx="{x}" cy="{y}" rx="98" ry="27" fill="#FFF8E1" stroke="#8A6D1F" stroke-width="1.3"/>')
    else:
        add(f'<ellipse cx="{x}" cy="{y}" rx="98" ry="27" fill="{NOTE}" stroke="#6B7785" stroke-width="1.2" stroke-dasharray="5,4"/>')
    lines = t.split('\n')
    text(x, y - 7.5 * len(lines) - 1, '業務規則' if kind == 'rule' else '註記', 10.5, 'bold')
    text(x, y + 7.5, t, 11.5)
    k, c, r, _ = N[target]
    half = DW / 2 if k == 'dia' else BW / 2
    if col > c:   # 註記在右：由註記左緣連到節點右緣
        x1, x2 = x - 98, cx(c) + half
    else:         # 註記在左：由註記右緣連到節點左緣
        x1, x2 = x + 98, cx(c) - half
    add(f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{cy(r)}" stroke="#6B7785" stroke-width="1" stroke-dasharray="4,3"/>')
note(2, 9, '未繳費的繳費單\n不計入已購時數', 'n4', 'rule')
note(2, 13, '可排時數＝已購 − 已消耗\n− 已預約未點名', 'd1', 'rule')
note(3, 18, '每日 22:00\n自動檢查', 'n12', 'note')
note(2, 20, '含手動開立與\n自動開立之繳費單', 'q1', 'note')
note(2, 21, '即將到期＝繳費期限\n3 天內之未繳費單', 'q1', 'rule')
note(1, 23, '須先通知分部\n才可標記已通知家長', 'n15', 'rule')
note(2, 24, '也可由系統排程\n在設定時間自動執行', 'n16', 'note')
note(2, 25, '每年度只能\n成功執行一次', 'n17', 'rule')
add('</svg>')
(OUT / 'N07_swimlane_business_flow.svg').write_text('\n'.join(svg), encoding='utf-8')
print('written', sorted(p.name for p in OUT.iterdir()))

# ---------- 使用案例總覽圖（SVG 自行排版；依 B 文件 7 個功能模組分組，使用案例與 include／extend 與舊版相同） ----------
# A 欄：行政人員之使用案例（靠左）；B 欄：被 include／extend 之使用案例（置中）；C 欄：總部管理者之使用案例（靠右）
FONT = "Microsoft JhengHei UI"
STROKE, COREF, MODF, MODS = '#2F3B4C', '#F8A398', '#F7F9FC', '#9AA5B1'
GAP, HDR, PADB, MGAP = 58, 30, 10, 10
OW = 1180
BX0, BX1 = 200, 980          # 系統框
MX0, MX1 = BX0 + 18, BX1 - 18  # 模組框
AX0, BXC, CX1 = 270, 655, 930  # A 欄靠左起點、B 欄中心、C 欄靠右終點
SYS_TOP = 70
MOD_TOP0 = SYS_TOP + 52

# (模組名稱, [(欄, 列, 名稱(*＝核心), 鍵, 是否連角色)])
MODULES = [
    ('1.0 帳號與權限模組', [('A', 0, '登入與登出', 'login', 1), ('C', 0, '管理助理帳號', 'acct', 1)]),
    ('2.0 主檔維護模組', [('A', 0, '維護學校、科目與年級', 'school', 1), ('C', 0, '維護分部與學費設定', 'dept', 1)]),
    ('3.0 老師管理模組', [('A', 0, '管理老師與試算時薪', 'teacher', 1), ('C', 0, '設定加薪規則', 'raise', 1)]),
    ('4.0 學生與繳費模組', [('A', 0, '管理學生', 'student', 1), ('A', 1, '查看學生課表', 'sched', 1), ('A', 2, '開立繳費單*', 'bill', 1),
                         ('A', 3, '確認收款*', 'pay', 1),
                         ('B', 1.45, '試算學費', 'tuition', 0), ('B', 2.55, '匯入歷史繳費單', 'history', 0)]),
    ('5.0 課程管理模組', [('A', 0, '管理課表模板並產生課程', 'tpl', 1), ('A', 1, '新增課程*', 'course', 1),
                       ('A', 2, '課程點名*', 'attend', 1),
                       ('B', 0.5, '檢查排課額度', 'quota', 0), ('B', 1.5, '拆課', 'split', 0),
                       ('B', 2.45, '更新已上課時數', 'hours', 0)]),
    ('6.0 通知與警訊模組', [('A', 0, '查詢繳費狀況並通知家長', 'parent', 1), ('A', 1, '查看分部繳費通知', 'inbox', 1),
                         ('C', 0, '通知分部繳費', 'branch', 1)]),
    ('7.0 首頁與系統設定模組', [('A', 0, '查看營運統計', 'stat', 1), ('C', 0, '學年轉換*', 'sem', 1),
                           ('B', 0.85, '設定自動執行時間', 'autotime', 0),
                           ('C', 1.7, '預覽升級規則與影響人數', 'preview', 0)]),
]
DEPS = [('bill', 'tuition', 'include'), ('history', 'bill', 'extend'),
        ('tpl', 'quota', 'include'), ('course', 'quota', 'include'), ('split', 'course', 'extend'),
        ('attend', 'hours', 'include'),
        ('sem', 'preview', 'include'), ('autotime', 'sem', 'extend')]

o, boxes, lines, shapes = [], [], [], []
E, ASSOC = {}, []


def ot(x, y, t, size=15, weight='normal', anchor='middle', target=o):
    target.append(f'<text x="{x:.1f}" y="{y:.1f}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" '
                  f'text-anchor="{anchor}" dominant-baseline="central" fill="{STROKE}">{t}</text>')


def oval(col, y, t):
    core = t.endswith('*'); t = t.rstrip('*')
    rx, ry = max(62, len(t) * 8.4 + 26), 24
    x = AX0 + rx if col == 'A' else CX1 - rx if col == 'C' else BXC
    shapes.append((x, y, rx, ry, core, t))
    return (x, y, rx, ry)


y = MOD_TOP0
for name, items in MODULES:
    mtop = y
    maxrow = max(r for _, r, *_ in items)
    for col, r, t, key, link in items:
        E[key] = oval(col, mtop + HDR + 24 + GAP * r, t)
        if link:
            ASSOC.append((col, key))
    mbot = mtop + HDR + 24 + GAP * maxrow + 24 + PADB
    boxes.append((mtop, mbot, name))
    y = mbot + MGAP
SYS_BOTTOM = y + 6
OH = SYS_BOTTOM + 30
MID = (MOD_TOP0 + SYS_BOTTOM) / 2
BRx, BRy = 100, MID
HQx, HQy = 1090, MID


def edge(e, tx, ty):
    ox, oy_, rx, ry = e; dx, dy = tx - ox, ty - oy_
    k = 1 / ((dx / rx) ** 2 + (dy / ry) ** 2) ** 0.5
    return ox + dx * k, oy_ + dy * k


for col, key in ASSOC:
    ox, oy_, rx, ry = E[key]
    ax, ay = (BRx + 24, BRy - 12) if col == 'A' else (HQx - 24, HQy - 12)
    px = ox - rx if col == 'A' else ox + rx
    lines.append(f'<line x1="{ax:.1f}" y1="{ay:.1f}" x2="{px:.1f}" y2="{oy_:.1f}" stroke="{STROKE}" stroke-width="1.2"/>')

deps = []
for s, d, label in DEPS:
    src, dst = E[s], E[d]
    x1, y1 = edge(src, dst[0], dst[1]); x2, y2 = edge(dst, src[0], src[1])
    deps.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{STROKE}" stroke-width="1.2" '
                f'stroke-dasharray="7,5" marker-end="url(#open)"/>')
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    deps.append(f'<rect x="{mx - 34}" y="{my - 9}" width="68" height="18" fill="{MODF}"/>')
    ot(mx, my, f'«{label}»', 12, target=deps)

o.append(f'<svg xmlns="http://www.w3.org/2000/svg" width="{OW}" height="{OH:.0f}" viewBox="0 0 {OW} {OH:.0f}">')
o.append('<defs><marker id="open" markerWidth="12" markerHeight="10" refX="11" refY="5" orient="auto">'
         '<path d="M0,0 L11,5 L0,10" fill="none" stroke="#2F3B4C" stroke-width="1.3"/></marker></defs>')
o.append(f'<rect x="0" y="0" width="{OW}" height="{OH:.0f}" fill="#FFFFFF"/>')
o.append(f'<rect x="{BX0}" y="{SYS_TOP}" width="{BX1 - BX0}" height="{SYS_BOTTOM - SYS_TOP:.0f}" rx="8" fill="#FFFFFF" '
         f'stroke="#6B7785" stroke-width="1.5"/>')
ot((BX0 + BX1) / 2, SYS_TOP + 28, '中央補習班內部管理系統', 18, 'bold')
for mtop, mbot, name in boxes:
    o.append(f'<rect x="{MX0}" y="{mtop:.1f}" width="{MX1 - MX0}" height="{mbot - mtop:.1f}" rx="6" fill="{MODF}" '
             f'stroke="{MODS}" stroke-width="1.2"/>')
    ot((MX0 + MX1) / 2, mtop + 15, name, 15, 'bold')
o.extend(lines)
o.extend(deps)
for x, y_, rx, ry, core, t in shapes:
    o.append(f'<ellipse cx="{x:.1f}" cy="{y_:.1f}" rx="{rx:.1f}" ry="{ry}" fill="{COREF if core else "#FFFFFF"}" '
             f'stroke="{STROKE}" stroke-width="1.3"/>')
    ot(x, y_, t, 15)


def actor(x, y_, name):
    o.append(f'<circle cx="{x}" cy="{y_ - 40:.1f}" r="13" fill="#FFFFFF" stroke="{STROKE}" stroke-width="1.5"/>')
    o.append(f'<line x1="{x}" y1="{y_ - 27:.1f}" x2="{x}" y2="{y_ + 8:.1f}" stroke="{STROKE}" stroke-width="1.5"/>')
    o.append(f'<line x1="{x - 22}" y1="{y_ - 15:.1f}" x2="{x + 22}" y2="{y_ - 15:.1f}" stroke="{STROKE}" stroke-width="1.5"/>')
    o.append(f'<line x1="{x}" y1="{y_ + 8:.1f}" x2="{x - 17}" y2="{y_ + 34:.1f}" stroke="{STROKE}" stroke-width="1.5"/>')
    o.append(f'<line x1="{x}" y1="{y_ + 8:.1f}" x2="{x + 17}" y2="{y_ + 34:.1f}" stroke="{STROKE}" stroke-width="1.5"/>')
    ot(x, y_ + 52, name, 15)


actor(BRx, BRy, '行政人員'); actor(HQx, HQy, '總部管理者')
gy = 40; tip = BRy - 55
o.append(f'<path d="M{HQx},{HQy - 55:.1f} L{HQx},{gy} L{BRx},{gy} L{BRx},{tip - 16:.1f}" fill="none" stroke="{STROKE}" stroke-width="1.3"/>')
o.append(f'<polygon points="{BRx},{tip:.1f} {BRx - 10},{tip - 17:.1f} {BRx + 10},{tip - 17:.1f}" fill="#FFFFFF" '
         f'stroke="{STROKE}" stroke-width="1.3"/>')
o.append('</svg>')
(OUT / 'N01_usecase_overview.svg').write_text('\n'.join(o), encoding='utf-8')
print('written', OUT / 'N01_usecase_overview.svg', f'{OW}x{OH:.0f}')
