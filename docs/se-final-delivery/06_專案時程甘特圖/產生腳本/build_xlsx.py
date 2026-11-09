# 產生可編輯之 Excel 甘特圖：長條以條件式格式依開始、結束與狀態欄位自動繪製
import sys
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.formatting.rule import FormulaRule
from openpyxl.utils import get_column_letter as col
from openpyxl.worksheet.datavalidation import DataValidation
from plan import (build, check, days, ORIGINAL, FIXED, START, STATUS_DATE, DONE, EST, WIP, TODO,
                  MS_DONE, MS_PLAN, WEEKDAY)

OUT = sys.argv[1]
FONT = 'Microsoft JhengHei'
C = dict(phase='1F3864', done='70AD47', est='4F81BD', wip='ED7D31', todo='A6A6A6', weekend='EDEDED',
         today='FFF2CC', head='D9E1F2', line='BFBFBF')
fill = lambda h: PatternFill('solid', start_color=h, end_color=h)
thin = Side(style='thin', color=C['line'])
hair = Side(style='hair', color='D9D9D9')


def f(size=9, bold=False, color='000000'):
    return Font(name=FONT, size=size, bold=bold, color=color)


TYPE = {'phase': '階段', 'summary': '摘要', 'task': '工作', 'milestone': '里程碑'}

rows = build()
daily, deps, fixed = check(rows)
DATES = list(days())
FIRST = 7                      # 第一列資料
LAST = FIRST + len(rows) - 1
DC0 = 11                       # 日期欄起點（K）
DC1 = DC0 + len(DATES) - 1     # 日期欄終點（BG）
G = "'甘特圖'"
GA, GD, GE, GF, GG, GH = (f"{G}!${x}${FIRST}:${x}${LAST}" for x in 'ADEFGH')

wb = Workbook()
ws = wb.active
ws.title = '甘特圖'

# ── 標題、狀態基準日與圖例
ws['A1'] = '中央補習班內部管理系統　專案工作時程甘特圖（2026-10-01～2026-11-18）'
ws['A1'].font = f(14, True)
ws['A2'] = '狀態基準日'
ws['A2'].font = f(9, True)
ws['C2'] = STATUS_DATE
ws['C2'].number_format = 'yyyy-mm-dd'
ws['C2'].font = f(9, True, 'C00000')
ws['C2'].alignment = Alignment(horizontal='left')
ws['D2'] = '修改 E、F 欄日期或 H 欄狀態，右側長條會自動更新；摘要列日期由子項目計算'
ws['D2'].font = f(8, False, '595959')
legend = [(C['phase'], '階段／摘要'), (C['done'], DONE), (C['est'], EST), (C['wip'], WIP), (C['todo'], TODO),
          (None, '里程碑'), (C['weekend'], '週末')]
for k, (h, t) in enumerate(legend):
    c0 = DC0 + k * 7
    sw = ws.cell(2, c0)
    if h:
        sw.fill = fill(h)
    else:
        sw.value = '◆'
        sw.font = f(10)
        sw.alignment = Alignment(horizontal='center')
    ws.merge_cells(start_row=2, start_column=c0 + 1, end_row=2, end_column=c0 + 6)
    ws.cell(2, c0 + 1, t).font = f(8)

# ── 表頭：左側欄位
HEAD = ['WBS', '原任務', '工作項目', '類型', '開始', '結束', '天數', '狀態', '前置任務', '日期依據']
WIDTH = [7, 6, 40, 6, 10.5, 10.5, 5, 15, 13, 36]
for i, (h, w) in enumerate(zip(HEAD, WIDTH), start=1):
    ws.merge_cells(start_row=3, start_column=i, end_row=6, end_column=i)
    c = ws.cell(3, i, h)
    c.font = f(9, True)
    c.fill = fill(C['head'])
    c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    ws.column_dimensions[col(i)].width = w

# ── 表頭：月份、週次、日期、星期
for j, d in enumerate(DATES):
    cc = DC0 + j
    ws.column_dimensions[col(cc)].width = 3.3
    dc = ws.cell(5, cc, d)
    dc.number_format = 'd'
    wc = ws.cell(6, cc, f'=MID("{WEEKDAY}",WEEKDAY({col(cc)}5,2),1)')
    for c in (dc, wc):
        c.font = f(8)
        c.alignment = Alignment(horizontal='center')
        c.fill = fill(C['head'])
        c.border = Border(left=hair, right=hair, bottom=thin)


def merge_runs(row, key, label):
    j = 0
    while j < len(DATES):
        k = j
        while k + 1 < len(DATES) and key(DATES[k + 1]) == key(DATES[j]):
            k += 1
        ws.merge_cells(start_row=row, start_column=DC0 + j, end_row=row, end_column=DC0 + k)
        c = ws.cell(row, DC0 + j, label(DATES[j]))
        c.font = f(9 if row == 3 else 8, row == 3)
        c.alignment = Alignment(horizontal='center')
        c.fill = fill(C['head'])
        for x in range(DC0 + j, DC0 + k + 1):
            ws.cell(row, x).border = Border(left=thin if x == DC0 + j else None, right=thin if x == DC0 + k else None, top=thin, bottom=thin)
        j = k + 1


wk = lambda d: d.isocalendar()[1]
merge_runs(3, lambda d: d.month, lambda d: f'{d.year} 年 {d.month} 月')
merge_runs(4, wk, lambda d: f'第{wk(d) - wk(START) + 1}週 W{wk(d)}')

# ── 資料列
dv_type = DataValidation(type='list', formula1='"階段,摘要,工作,里程碑"', allow_blank=False)
dv_stat = DataValidation(type='list', formula1=f'"{DONE},{EST},{WIP},{TODO},{MS_DONE},{MS_PLAN},—"', allow_blank=True)
ws.add_data_validation(dv_type)
ws.add_data_validation(dv_stat)
for i, r in enumerate(rows):
    n = FIRST + i
    bold = r['type'] in ('phase', 'summary')
    for k, v in enumerate([r['wbs'], r['code'], r['name'], TYPE[r['type']]], start=1):
        ws.cell(n, k, v).number_format = '@'
    if r['kids']:
        a, b = FIRST + r['kids'][0], FIRST + r['kids'][-1]
        ws.cell(n, 5, f'=MIN(E{a}:E{b})')
        ws.cell(n, 6, f'=MAX(F{a}:F{b})')
        ws.cell(n, 8, '—')
        ws.cell(n, 10, '由子項目計算')
    else:
        ws.cell(n, 5, r['start'])
        ws.cell(n, 6, r['end'])
        ws.cell(n, 8, r['status'])
        ws.cell(n, 9, r['preds'].replace(';', '、'))
        ws.cell(n, 10, r['basis'])
        dv_stat.add(f'H{n}')
    dv_type.add(f'D{n}')
    ws.cell(n, 7, f'=IF(D{n}="里程碑",0,F{n}-E{n}+1)')
    for k in (5, 6):
        ws.cell(n, k).number_format = 'yyyy-mm-dd'
    txt = 'FFFFFF' if r['type'] == 'phase' else '000000'
    for k in range(1, 11):
        c = ws.cell(n, k)
        c.font = f(8 if k in (9, 10) else 9, bold, txt if k not in (9, 10) or r['type'] == 'phase' else '404040')
        if r['type'] == 'phase':
            c.fill = fill(C['phase'])
        if k == 3:
            c.alignment = Alignment(indent={'phase': 0, 'summary': 1, 'milestone': 1}.get(r['type'], 2), vertical='center')
        elif k in (9, 10):
            c.alignment = Alignment(vertical='center')
        else:
            c.alignment = Alignment(horizontal='center', vertical='center')
        c.border = Border(bottom=hair, right=thin if k == 10 else None)
    for j in range(len(DATES)):
        c = ws.cell(n, DC0 + j)
        c.border = Border(left=hair, right=hair, bottom=hair)
        if r['type'] == 'milestone':
            c.value = f'=IF({col(DC0 + j)}$5=$E{n},"◆","")'
            c.font = f(11)
            c.alignment = Alignment(horizontal='center', vertical='center')
    ws.row_dimensions[n].height = 18

# ── 條件式格式：長條（依狀態）、狀態基準日、週末
rng = f'{col(DC0)}{FIRST}:{col(DC1)}{LAST}'
K = f'{col(DC0)}$5'
inbar = f'{K}>=$E{FIRST},{K}<=$F{FIRST}'
rules = [
    (f'AND(OR($D{FIRST}="階段",$D{FIRST}="摘要"),{inbar})', C['phase']),
    (f'AND($D{FIRST}="工作",$H{FIRST}="{DONE}",{inbar})', C['done']),
    (f'AND($D{FIRST}="工作",$H{FIRST}="{EST}",{inbar})', C['est']),
    (f'AND($D{FIRST}="工作",$H{FIRST}="{WIP}",{inbar})', C['wip']),
    (f'AND($D{FIRST}="工作",$H{FIRST}="{TODO}",{inbar})', C['todo']),
    (f'{K}=$C$2', C['today']),
    (f'WEEKDAY({K},2)>5', C['weekend']),
]
for formula, h in rules:
    ws.conditional_formatting.add(rng, FormulaRule(formula=[formula], fill=fill(h), stopIfTrue=True))
hdr = f'{col(DC0)}5:{col(DC1)}6'
ws.conditional_formatting.add(hdr, FormulaRule(formula=[f'{col(DC0)}$5=$C$2'], fill=fill('F4B183'), stopIfTrue=True))
ws.conditional_formatting.add(hdr, FormulaRule(formula=[f'WEEKDAY({col(DC0)}$5,2)>5'], fill=fill('D9D9D9'), stopIfTrue=True))

ws.freeze_panes = ws.cell(FIRST, DC0)
ws.sheet_view.zoomScale = 90
ws.page_setup.orientation = 'landscape'
ws.page_setup.paperSize = ws.PAPERSIZE_A3
ws.page_setup.fitToWidth = 1
ws.page_setup.fitToHeight = 0
ws.sheet_properties.pageSetUpPr.fitToPage = True
ws.print_title_rows = '3:6'
ws.row_dimensions[1].height = 24

# ── 每日工作檢查
dw = wb.create_sheet('每日工作檢查')
dh = ['日期', '星期', '平日／週末', '進行中工作數', '其中有證據', '其中重建規劃', '里程碑', '檢查', '當日工作（本版排程）', '說明']
for k, (h, w) in enumerate(zip(dh, [11, 6, 10, 11, 10, 11, 7, 8, 70, 50]), start=1):
    c = dw.cell(1, k, h)
    c.font = f(9, True)
    c.fill = fill(C['head'])
    c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    dw.column_dimensions[col(k)].width = w
NOTE = {
    '2026-10-01': '專案開始；T01、T02 提交紀錄（同日完成）',
    '2026-10-12': 'A～D 初稿於同日提交（提交紀錄），保留原日期；前置準備排於 10-05～10-11',
    '2026-11-04': 'T06～T11 於同一 AI 輔助會話進行（交付檔案佐證），保留原日期；前置準備已分散至 10-13～11-03',
    '2026-11-09': '狀態基準日（製表日）',
    '2026-11-18': 'M2 文件定稿繳交',
}
for d, act, ms in daily:
    n = 2 + DATES.index(d)
    dw.cell(n, 1, d).number_format = 'yyyy-mm-dd'
    dw.cell(n, 2, f'=MID("{WEEKDAY}",WEEKDAY(A{n},2),1)')
    dw.cell(n, 3, f'=IF(WEEKDAY(A{n},2)>5,"週末","平日")')
    dw.cell(n, 4, f'=COUNTIFS({GD},"工作",{GE},"<="&A{n},{GF},">="&A{n})')
    dw.cell(n, 5, f'=COUNTIFS({GD},"工作",{GH},"{DONE}",{GE},"<="&A{n},{GF},">="&A{n})')
    dw.cell(n, 6, f'=COUNTIFS({GD},"工作",{GH},"{EST}",{GE},"<="&A{n},{GF},">="&A{n})')
    dw.cell(n, 7, f'=COUNTIFS({GD},"里程碑",{GE},A{n})')
    dw.cell(n, 8, f'=IF(D{n}+G{n}=0,"空白",IF(D{n}>=4,"集中","正常"))')
    items = [f"{a['wbs']} {a['name']}" for a in act] + [f"{m['wbs']} {m['name']}（里程碑）" for m in ms]
    dw.cell(n, 9, '；'.join(items))
    note = NOTE.get(d.isoformat(), '週末：安排整理、檢查等輕量工作' if d.weekday() >= 5 else '')
    dw.cell(n, 10, note)
    for k in range(1, 11):
        c = dw.cell(n, k)
        c.font = f(9)
        if k <= 8:
            c.alignment = Alignment(horizontal='center')
        if d.weekday() >= 5:
            c.fill = fill('F2F2F2')
last_d = 1 + len(DATES)
s = last_d + 2
summary = [
    ('空白天數（無工作且無里程碑）', f'=COUNTIF(H2:H{last_d},"空白")'),
    ('工作集中日數（同日 4 項以上）', f'=COUNTIF(H2:H{last_d},"集中")'),
    ('最大同日工作數', f'=MAX(D2:D{last_d})'),
    ('平均每日工作數', f'=ROUND(AVERAGE(D2:D{last_d}),2)'),
    ('平日平均工作數', f'=ROUND(AVERAGEIF(C2:C{last_d},"平日",D2:D{last_d}),2)'),
    ('週末平均工作數', f'=ROUND(AVERAGEIF(C2:C{last_d},"週末",D2:D{last_d}),2)'),
]
for k, (lbl, fm) in enumerate(summary):
    dw.merge_cells(start_row=s + k, start_column=1, end_row=s + k, end_column=3)
    dw.cell(s + k, 1, lbl).font = f(9, True)
    dw.cell(s + k, 4, fm).font = f(9, True)
    dw.cell(s + k, 4).alignment = Alignment(horizontal='center')
dw.cell(s + len(summary), 1, '「當日工作」欄為本版排程之文字快照；修改甘特圖日期後，數量欄會自動重算，文字欄不會。').font = f(8, False, '595959')
dw.freeze_panes = 'A2'

# ── 原圖分析
ow = wb.create_sheet('原圖分析')
for k, (h, w) in enumerate(zip(['原任務', '工作項目', '原開始', '原結束', '原天數', '問題'], [8, 34, 11, 11, 7, 52]), start=1):
    c = ow.cell(1, k, h)
    c.font = f(9, True)
    c.fill = fill(C['head'])
    ow.column_dimensions[col(k)].width = w
PROBLEM = {
    'T01': '單日；修正後之回歸檢查未排入', 'T02': '單日；回歸測試整理與壓測條件確認未排入',
    'T03': '單日；初稿之前置研讀與功能盤點未排入', 'T04': '單日；架構資料整理未排入', 'T05': '單日；資料庫與類別素材整理未排入',
    'M1': '—', 'T06': '單日；10-13～11-03 之自我檢查、範本對照未排入', 'T07': '單日；程式追蹤與差異清單未排入',
    'T08': '單日；圖形規劃未排入', 'T09': '單日；格式要求整理未排入', 'T10': '單日；G 文件素材蒐集未排入',
    'T11': '兩日；保留', 'T12': '五日；未拆分審查對象', 'T13': '四日；未區分修訂與重新建置', 'T14': '四日；未區分欄位更新、排版檢查與封裝',
    'M2': '—',
}
for i, (code, name, a, b) in enumerate(ORIGINAL):
    n = 2 + i
    ow.cell(n, 1, code)
    ow.cell(n, 2, name)
    ow.cell(n, 3, a).number_format = 'yyyy-mm-dd'
    ow.cell(n, 4, b).number_format = 'yyyy-mm-dd'
    ow.cell(n, 5, f'=IF(LEFT(A{n},1)="M",0,D{n}-C{n}+1)')
    ow.cell(n, 6, PROBLEM[code])
    for k in range(1, 7):
        ow.cell(n, k).font = f(9)
olast = 1 + len(ORIGINAL)
for k, h in ((8, '日期'), (9, '原圖當日項目數')):
    c = ow.cell(1, k, h)
    c.font = f(9, True)
    c.fill = fill(C['head'])
ow.column_dimensions['H'].width = 11
ow.column_dimensions['I'].width = 14
for j, d in enumerate(DATES):
    n = 2 + j
    ow.cell(n, 8, d).number_format = 'yyyy-mm-dd'
    ow.cell(n, 9, f'=COUNTIFS($C$2:$C${olast},"<="&H{n},$D$2:$D${olast},">="&H{n})')
    for k in (8, 9):
        ow.cell(n, k).font = f(9)
dl = 1 + len(DATES)
ostat = olast + 2
ostats = [
    ('原圖任務數（T01～T14）', f'=COUNTIF(A2:A{olast},"T*")'),
    ('其中單日任務數', f'=COUNTIFS(A2:A{olast},"T*",E2:E{olast},1)'),
    ('期間總日數', f'=COUNT(H2:H{dl})'),
    ('原圖空白日數（無任務也無里程碑）', f'=COUNTIF(I2:I{dl},0)'),
    ('原圖最大同日項目數（含里程碑）', f'=MAX(I2:I{dl})'),
]
for k, (lbl, fm) in enumerate(ostats):
    ow.merge_cells(start_row=ostat + k, start_column=1, end_row=ostat + k, end_column=2)
    ow.cell(ostat + k, 1, lbl).font = f(9, True)
    ow.cell(ostat + k, 3, fm).font = f(9, True)
issues = [
    '主要問題：',
    '1. 14 項工作中 10 項為單日任務，集中於 10-01、10-12、11-04 三天。',
    '2. 10-02～10-11（10 天）與 10-13～11-03（22 天）沒有任何工作。',
    '3. 11-04 一天同時排有 T06～T11 六項工作。',
    '4. 相依關係只出現在 T12～T14，前三個階段沒有呈現先後順序。',
    '5. 工作未依工作量拆分，圖表較接近交件日期紀錄，而非執行計畫。',
]
for k, t in enumerate(issues):
    ow.cell(ostat + len(ostats) + 1 + k, 1, t).font = f(9, k == 0)

# ── 驗證
vw = wb.create_sheet('驗證')
for k, w in zip('ABCDEFGH', [9, 24, 12, 12, 12, 12, 2, 10]):
    vw.column_dimensions[k].width = w


def head(r, labels):
    for k, h in enumerate(labels, start=1):
        if h:
            c = vw.cell(r, k, h)
            c.font = f(9, True)
            c.fill = fill(C['head'])


vw.cell(1, 1, '一、證據日期與已確認節點是否保留').font = f(11, True)
head(2, ['WBS', '說明', '應為開始', '應為結束', '實際開始', '實際結束', '', '結果'])
for i, (w, s0, e0, note) in enumerate(FIXED):
    n = 3 + i
    vw.cell(n, 1, w).number_format = '@'
    vw.cell(n, 2, note)
    vw.cell(n, 3, s0)
    vw.cell(n, 4, e0)
    vw.cell(n, 5, f'=INDEX({GE},MATCH(A{n},{GA},0))')
    vw.cell(n, 6, f'=INDEX({GF},MATCH(A{n},{GA},0))')
    vw.cell(n, 8, f'=IF(AND(E{n}=C{n},F{n}=D{n}),"符合","不符")')
f_end = 2 + len(FIXED)
r0 = f_end + 2
vw.cell(r0, 1, '二、相依關係（FS：前置結束後開始，允許同日交接；SS：前置開始後即可開始）').font = f(11, True)
head(r0 + 1, ['前置', '後續', '類型', '前置開始', '前置結束', '後續開始', '', '結果'])
for i, (pw, sw_, t, p, r, ok) in enumerate(deps):
    n = r0 + 2 + i
    vw.cell(n, 1, pw).number_format = '@'
    vw.cell(n, 2, sw_).number_format = '@'
    vw.cell(n, 3, t)
    vw.cell(n, 4, f'=INDEX({GE},MATCH(A{n},{GA},0))')
    vw.cell(n, 5, f'=INDEX({GF},MATCH(A{n},{GA},0))')
    vw.cell(n, 6, f'=INDEX({GE},MATCH(B{n},{GA},0))')
    vw.cell(n, 8, f'=IF(IF(C{n}="SS",F{n}>=D{n},F{n}>=E{n}),"符合","違反")')
d_end = r0 + 1 + len(deps)
r1 = d_end + 2
vw.cell(r1, 1, '三、期間、涵蓋與工作分配').font = f(11, True)
DS = "'每日工作檢查'"
checks3 = [
    ('專案開始日為 2026-10-01', f'=IF(MIN({GE})=DATE(2026,10,1),"符合","不符")'),
    ('專案結束日為 2026-11-18', f'=IF(MAX({GF})=DATE(2026,11,18),"符合","不符")'),
    ('每日至少一項工作或里程碑', f'=IF(COUNTIF({DS}!H2:H{last_d},"空白")=0,"符合","不符")'),
    ('多日工作（2 天以上）占工作項目比例', f'=TEXT(COUNTIFS({GD},"工作",{GG},">1")/COUNTIF({GD},"工作"),"0%")'),
]
for k, (lbl, fm) in enumerate(checks3):
    n = r1 + 1 + k
    vw.merge_cells(start_row=n, start_column=1, end_row=n, end_column=6)
    vw.cell(n, 1, lbl)
    vw.cell(n, 8, fm)
n_all = r1 + 1 + len(checks3) + 1
vw.cell(n_all, 1, '總結').font = f(11, True)
vw.cell(n_all, 8, f'=IF(AND(COUNTIF(H3:H{f_end},"不符")=0,COUNTIF(H{r0 + 2}:H{d_end},"違反")=0,COUNTIF(H{r1 + 1}:H{r1 + 3},"不符")=0),"全部通過","有問題")')
for row in vw.iter_rows(min_row=3, max_row=n_all):
    for c in row:
        if c.row in (r0, r0 + 1, r1):
            continue
        c.font = f(9, c.row == n_all)
        if c.column in (3, 4, 5, 6) and c.row != n_all and not (r1 < c.row < n_all):
            c.number_format = 'yyyy-mm-dd'
        if c.column in (1, 3, 4, 5, 6, 8):
            c.alignment = Alignment(horizontal='center')
vw.cell(n_all, 8).font = f(10, True, 'C00000')

# ── 說明與圖例
lw = wb.create_sheet('說明與圖例')
lw.column_dimensions['A'].width = 4
lw.column_dimensions['B'].width = 18
lw.column_dimensions['C'].width = 96
lines = [
    ('h', '圖例（顏色依任務狀態；階段與摘要列固定為深藍色）'),
    (C['phase'], '階段／摘要', '主要專案階段（1～4）與原任務 T01～T14 之摘要列；起訖由子項目自動計算'),
    (C['done'], DONE, '日期有提交紀錄或交付檔案佐證之完成工作'),
    (C['est'], EST, '依工作內容與相依關係推估之排程，並非實際工作紀錄；開始與結束日期皆為推估'),
    (C['wip'], WIP, '依計畫應於狀態基準日前後進行，但尚無完成紀錄（T12 文件提交人審查）'),
    (C['todo'], TODO, '狀態基準日之後的預定工作'),
    ('◆', '里程碑', 'M1 初稿提交（已達成，有提交紀錄）、M2 文件定稿繳交（預定）'),
    (C['weekend'], '週末', '週六、週日；只安排整理、檢查等輕量工作'),
    (C['today'], '狀態基準日', '2026-11-09（製表日），可於「甘特圖」C2 修改'),
    ('h', '使用方式'),
    (None, '可修改欄位', '「甘特圖」工作與里程碑列之 E（開始）、F（結束）、H（狀態，下拉選單）、I（前置任務）、J（日期依據）'),
    (None, '自動計算', '摘要列之開始與結束；所有列之天數；右側長條；「每日工作檢查」之數量；「驗證」之結果'),
    (None, '新增工作', '於所屬摘要列範圍內插入一列，D 欄選「工作」，填入日期與狀態即可顯示長條'),
    ('h', '日期依據'),
    (None, '提交紀錄', '4d77ff8、19d55ec、f273ac4（10-01）；217ca7c、5bbada3、b9634ff、2775b50、8d8d2f9（10-12）；c21fd93（11-05）'),
    (None, '交付檔案', 'docs/se-final-delivery（11-04 產出 v1.0、11-05 產出 v1.1）；後端測試紀錄（11-04 23:53）'),
    (None, '使用者確認', '繳交日 2026-11-18；T12～T14 之預定期間（A 文件表 3-2）'),
    (None, '推估', '10-02～10-11、10-13～11-03 之工作沒有版本紀錄，均為重建規劃；10-12 之初稿與 11-04 之整編為同日完成之實際紀錄，其前置準備依工作內容推估'),
]
r = 1
for item in lines:
    if item[0] == 'h':
        r += 1
        lw.cell(r, 2, item[1]).font = f(11, True)
    else:
        h, a, b = item
        if h == '◆':
            lw.cell(r, 1, '◆').alignment = Alignment(horizontal='center')
        elif h:
            lw.cell(r, 1).fill = fill(h)
        lw.cell(r, 2, a).font = f(9, True)
        lw.cell(r, 3, b).font = f(9)
    r += 1

wb.save(OUT)
print('saved', OUT, 'rows', len(rows), 'deps', len(deps))
