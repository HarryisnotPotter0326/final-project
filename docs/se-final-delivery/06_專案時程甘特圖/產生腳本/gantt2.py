# 從零開發參考計畫之甘特圖：XLSX（可編輯）、PNG／PDF（詳細與摘要），資料來源 wbs.py、ai.py
import sys, datetime as dt
from wbs import build, check, days, preds, PHASES, CONFIRMED, START, END, WEEKDAY
from ai import AI, R

OUT = sys.argv[1]      # 輸出資料夾
MODE = sys.argv[2]     # xlsx | png
rows = build()
daily, deps = check(rows)
DATES = list(days())
PCOL = {p: c for p, _, c in PHASES}
TITLE = '中央補習班內部管理系統　從零開發參考計畫甘特圖（2026-10-01～2026-12-15）'
SUB = '開發流程示例（規劃）｜依最終系統功能反向拆解之從零開發計畫，並非實際執行紀錄；M2、M9、M11 為已確認之課程日期'
TYPE = {'phase': '階段', 'summary': '摘要', 'task': '工作', 'milestone': '里程碑'}


def xlsx():
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.formatting.rule import FormulaRule
    from openpyxl.utils import get_column_letter as col
    FONT = 'Microsoft JhengHei'
    fill = lambda h: PatternFill('solid', start_color=h.strip('#'), end_color=h.strip('#'))
    f = lambda size=9, bold=False, color='000000': Font(name=FONT, size=size, bold=bold, color=color)
    hair = Side(style='hair', color='D9D9D9')
    HEAD = 'D9E1F2'
    wb = Workbook()
    ws = wb.active
    ws.title = '甘特圖'
    FIRST, DC0 = 7, 11
    LAST = FIRST + len(rows) - 1
    DC1 = DC0 + len(DATES) - 1
    ws['A1'] = TITLE
    ws['A1'].font = f(14, True)
    ws['A2'] = SUB
    ws['A2'].font = f(8, False, 'C00000')
    for k, (pid, pname, c) in enumerate(PHASES):
        c0 = DC0 + k * 8
        ws.cell(2, c0).fill = fill(c)
        ws.merge_cells(start_row=2, start_column=c0 + 1, end_row=2, end_column=c0 + 7)
        ws.cell(2, c0 + 1, f'{pid} {pname}').font = f(8)
    HD = ['WBS', '工作項目', '階段', '類型', '開始', '結束', '天數', '前置任務', 'AI 協作', '對應需求']
    WD = [7, 40, 6, 6, 10.5, 10.5, 5, 14, 9, 22]
    for i, (h, w) in enumerate(zip(HD, WD), start=1):
        ws.merge_cells(start_row=3, start_column=i, end_row=6, end_column=i)
        c = ws.cell(3, i, h)
        c.font = f(9, True)
        c.fill = fill(HEAD)
        c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        ws.column_dimensions[col(i)].width = w

    def runs(row, key, label):
        j = 0
        while j < len(DATES):
            k = j
            while k + 1 < len(DATES) and key(DATES[k + 1]) == key(DATES[j]):
                k += 1
            ws.merge_cells(start_row=row, start_column=DC0 + j, end_row=row, end_column=DC0 + k)
            c = ws.cell(row, DC0 + j, label(DATES[j]))
            c.font = f(9 if row == 3 else 8, row == 3)
            c.alignment = Alignment(horizontal='center')
            c.fill = fill(HEAD)
            j = k + 1
    wk = lambda d: d.isocalendar()[1]
    runs(3, lambda d: d.month, lambda d: f'{d.year} 年 {d.month} 月')
    runs(4, wk, lambda d: f'第{wk(d) - wk(START) + 1}週 W{wk(d)}')
    for j, d in enumerate(DATES):
        cc = DC0 + j
        ws.column_dimensions[col(cc)].width = 3.3
        ws.cell(5, cc, d).number_format = 'd'
        ws.cell(6, cc, f'=MID("{WEEKDAY}",WEEKDAY({col(cc)}5,2),1)')
        for r_ in (5, 6):
            c = ws.cell(r_, cc)
            c.font = f(8)
            c.alignment = Alignment(horizontal='center')
            c.fill = fill(HEAD)
    for i, r in enumerate(rows):
        n = FIRST + i
        for k, v in enumerate([r['wbs'], r['name'], r['phase'], TYPE[r['type']]], start=1):
            ws.cell(n, k, v).number_format = '@'
        if r['kids']:
            a, b = FIRST + r['kids'][0], FIRST + r['kids'][-1]
            ws.cell(n, 5, f'=MIN(E{a}:E{b})')
            ws.cell(n, 6, f'=MAX(F{a}:F{b})')
        else:
            ws.cell(n, 5, r['start'])
            ws.cell(n, 6, r['end'])
            ws.cell(n, 8, r['preds'].replace(';', '、'))
            ws.cell(n, 9, '、'.join(r['ai']) or ('—' if r['type'] == 'milestone' else '人工'))
            ws.cell(n, 10, '、'.join(r['req']) + ('；' + CONFIRMED[r['wbs']] if r['wbs'] in CONFIRMED else ''))
        ws.cell(n, 7, f'=IF(D{n}="里程碑",0,F{n}-E{n}+1)')
        for k in (5, 6):
            ws.cell(n, k).number_format = 'yyyy-mm-dd'
        bold = r['type'] in ('phase', 'summary')
        for k in range(1, 11):
            c = ws.cell(n, k)
            c.font = f(8 if k >= 8 else 9, bold, 'FFFFFF' if r['type'] == 'phase' else '000000')
            if r['type'] == 'phase':
                c.fill = fill(PCOL[r['phase']])
            if k == 2:
                c.alignment = Alignment(indent={'phase': 0, 'summary': 1, 'milestone': 1}.get(r['type'], 2), vertical='center')
            else:
                c.alignment = Alignment(horizontal='center' if k in (1, 3, 4, 5, 6, 7, 9) else 'left', vertical='center')
            c.border = Border(bottom=hair)
        for j in range(len(DATES)):
            c = ws.cell(n, DC0 + j)
            c.border = Border(left=hair, right=hair, bottom=hair)
            if r['type'] == 'milestone':
                c.value = f'=IF({col(DC0 + j)}$5=$E{n},"◆","")'
                c.font = f(11)
                c.alignment = Alignment(horizontal='center', vertical='center')
        ws.row_dimensions[n].height = 17
    rng = f'{col(DC0)}{FIRST}:{col(DC1)}{LAST}'
    K = f'{col(DC0)}$5'
    inbar = f'{K}>=$E{FIRST},{K}<=$F{FIRST}'
    ws.conditional_formatting.add(rng, FormulaRule(formula=[f'AND(OR($D{FIRST}="階段",$D{FIRST}="摘要"),{inbar})'], fill=fill('#404040'), stopIfTrue=True))
    for pid, _, c in PHASES:
        ws.conditional_formatting.add(rng, FormulaRule(formula=[f'AND($D{FIRST}="工作",$C{FIRST}="{pid}",{inbar})'], fill=fill(c), stopIfTrue=True))
    ws.conditional_formatting.add(rng, FormulaRule(formula=[f'WEEKDAY({K},2)>5'], fill=fill('#EDEDED'), stopIfTrue=True))
    ws.conditional_formatting.add(f'{col(DC0)}5:{col(DC1)}6', FormulaRule(formula=[f'WEEKDAY({col(DC0)}$5,2)>5'], fill=fill('#D0D0D0'), stopIfTrue=True))
    ws.freeze_panes = ws.cell(FIRST, DC0)
    ws.page_setup.orientation = 'landscape'
    ws.page_setup.paperSize = ws.PAPERSIZE_A3
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.print_title_rows = '3:6'
    G = "'甘特圖'"
    GA, GC, GD, GE, GF = (f"{G}!${x}${FIRST}:${x}${LAST}" for x in 'ACDEF')

    # 每日工作檢查
    dw = wb.create_sheet('每日工作檢查')
    hd = ['日期', '星期', '平日／週末'] + [p for p, _, _ in PHASES] + ['工作數', '里程碑', '檢查', '當日工作（本版排程）']
    for k, h in enumerate(hd, start=1):
        c = dw.cell(1, k, h)
        c.font = f(9, True)
        c.fill = fill(HEAD)
        c.alignment = Alignment(horizontal='center')
        dw.column_dimensions[col(k)].width = 80 if k == len(hd) else (11 if k == 1 else 7)
    for j, (d, act, ms) in enumerate(daily):
        n = 2 + j
        dw.cell(n, 1, d).number_format = 'yyyy-mm-dd'
        dw.cell(n, 2, f'=MID("{WEEKDAY}",WEEKDAY(A{n},2),1)')
        dw.cell(n, 3, f'=IF(WEEKDAY(A{n},2)>5,"週末","平日")')
        for k, (pid, _, _) in enumerate(PHASES):
            dw.cell(n, 4 + k, f'=COUNTIFS({GD},"工作",{GC},"{pid}",{GE},"<="&A{n},{GF},">="&A{n})')
        dw.cell(n, 10, f'=SUM(D{n}:I{n})')
        dw.cell(n, 11, f'=COUNTIFS({GD},"里程碑",{GE},A{n})')
        dw.cell(n, 12, f'=IF(J{n}+K{n}=0,"空白","正常")')
        dw.cell(n, 13, '；'.join(f"{a['wbs']} {a['name']}" for a in act) + ''.join(f"；{m['wbs']} {m['name']}" for m in ms))
        for k in range(1, 14):
            c = dw.cell(n, k)
            c.font = f(9)
            if k <= 12:
                c.alignment = Alignment(horizontal='center')
            if d.weekday() >= 5:
                c.fill = fill('#F2F2F2')
    L = 1 + len(DATES)
    for k, (lbl, fm) in enumerate([('空白天數', f'=COUNTIF(L2:L{L},"空白")'), ('最大同日工作數', f'=MAX(J2:J{L})'),
                                   ('平日平均工作數', f'=ROUND(AVERAGEIF(C2:C{L},"平日",J2:J{L}),2)'),
                                   ('週末平均工作數', f'=ROUND(AVERAGEIF(C2:C{L},"週末",J2:J{L}),2)')]):
        dw.cell(L + 2 + k, 1, lbl).font = f(9, True)
        dw.cell(L + 2 + k, 10, fm).font = f(9, True)

    # AI 協作對應
    aw = wb.create_sheet('AI協作對應')
    for k, (h, w) in enumerate(zip(['編號', 'AI 協作項目', '對應 WBS', '開始', '結束', '對應實際紀錄', '標示'], [8, 34, 28, 11, 11, 20, 22]), start=1):
        c = aw.cell(1, k, h)
        c.font = f(9, True)
        c.fill = fill(HEAD)
        aw.column_dimensions[col(k)].width = w
    for i, (aid, e) in enumerate(AI.items()):
        n = 2 + i
        ws_ = [r for r in rows if aid in r['ai']]
        vals = [aid, e[0], '、'.join(r['wbs'] for r in ws_), min(r['start'] for r in ws_), max(r['end'] for r in ws_), '、'.join(e[7]) or '—', '開發流程示例（規劃）']
        for k, v in enumerate(vals, start=1):
            c = aw.cell(n, k, v)
            c.font = f(9)
            if k in (4, 5):
                c.number_format = 'yyyy-mm-dd'

    # 實際紀錄對照
    rw = wb.create_sheet('實際紀錄對照')
    for k, (h, w) in enumerate(zip(['編號', '實際紀錄', '階段', '日期與證據', '使用工具', '對應 AI 協作'], [8, 30, 6, 70, 36, 26]), start=1):
        c = rw.cell(1, k, h)
        c.font = f(9, True)
        c.fill = fill(HEAD)
        rw.column_dimensions[col(k)].width = w
    for i, (rid, e) in enumerate(R.items()):
        for k, v in enumerate([rid, e[0], e[1], e[2], e[3], e[9]], start=1):
            rw.cell(2 + i, k, v).font = f(9)
    rw.cell(len(R) + 3, 1, '實際紀錄為本專案確實發生且有證據之 AI 協作（於既有系統上進行）；甘特圖之工作為從零開發之參考計畫，兩者不可視為同一歷程。').font = f(8, False, 'C00000')

    # 驗證
    vw = wb.create_sheet('驗證')
    for k, w in zip('ABCDEFGH', [9, 9, 6, 12, 12, 12, 2, 10]):
        vw.column_dimensions[k].width = w
    vw.cell(1, 1, '一、相依關係（FS：前置結束後開始，允許同日交接；SS：前置開始後即可開始）').font = f(11, True)
    for k, h in enumerate(['前置', '後續', '類型', '前置開始', '前置結束', '後續開始', '', '結果'], start=1):
        if h:
            vw.cell(2, k, h).font = f(9, True)
    for i, (pw, sw, t, ok) in enumerate(deps):
        n = 3 + i
        vw.cell(n, 1, pw).number_format = '@'
        vw.cell(n, 2, sw).number_format = '@'
        vw.cell(n, 3, t)
        vw.cell(n, 4, f'=INDEX({GE},MATCH(A{n},{GA},0))').number_format = 'yyyy-mm-dd'
        vw.cell(n, 5, f'=INDEX({GF},MATCH(A{n},{GA},0))').number_format = 'yyyy-mm-dd'
        vw.cell(n, 6, f'=INDEX({GE},MATCH(B{n},{GA},0))').number_format = 'yyyy-mm-dd'
        vw.cell(n, 8, f'=IF(IF(C{n}="SS",F{n}>=D{n},F{n}>=E{n}),"符合","違反")')
    de = 2 + len(deps)
    r1 = de + 2
    vw.cell(r1, 1, '二、期間、課程日期與涵蓋').font = f(11, True)
    DS = "'每日工作檢查'"
    chk = [
        ('最早開始為 2026-10-01', f'=IF(MIN({GE})=DATE(2026,10,1),"符合","不符")'),
        ('最晚結束為 2026-12-15', f'=IF(MAX({GF})=DATE(2026,12,15),"符合","不符")'),
        ('M2 A～D 初稿提交為 2026-10-12（已確認）', f'=IF(INDEX({GE},MATCH("M2",{GA},0))=DATE(2026,10,12),"符合","不符")'),
        ('M9 A～D、G 文件繳交為 2026-11-18（已確認）', f'=IF(INDEX({GE},MATCH("M9",{GA},0))=DATE(2026,11,18),"符合","不符")'),
        ('M11 期末繳交為 2026-12-15（已確認）', f'=IF(INDEX({GE},MATCH("M11",{GA},0))=DATE(2026,12,15),"符合","不符")'),
        ('每日至少一項工作或里程碑', f'=IF(COUNTIF({DS}!L2:L{L},"空白")=0,"符合","不符")'),
    ]
    for k, (lbl, fm) in enumerate(chk):
        n = r1 + 1 + k
        vw.merge_cells(start_row=n, start_column=1, end_row=n, end_column=6)
        vw.cell(n, 1, lbl)
        vw.cell(n, 8, fm)
    na = r1 + len(chk) + 2
    vw.cell(na, 1, '總結').font = f(11, True)
    vw.cell(na, 8, f'=IF(AND(COUNTIF(H3:H{de},"違反")=0,COUNTIF(H{r1 + 1}:H{r1 + len(chk)},"不符")=0),"全部通過","有問題")').font = f(10, True, 'C00000')

    # 說明與圖例
    lw = wb.create_sheet('說明與圖例')
    lw.column_dimensions['A'].width = 4
    lw.column_dimensions['B'].width = 26
    lw.column_dimensions['C'].width = 96
    lines = [('h', '定位'), (None, '性質', '依最終系統功能反向拆解之「從零開發」參考計畫（開發流程示例），並非實際執行紀錄；實際 AI 協作紀錄見「實際紀錄對照」與 G 文件'),
             (None, '已確認日期', 'M2 A～D 初稿提交（2026-10-12 實際提交）、M9 A～D、G 文件繳交（2026-11-18，使用者確認）、M11 期末繳交（2026-12-15，使用者確認）'), ('h', '圖例（顏色代表 SDLC 階段）')]
    lines += [(c, f'{p} {n}', '本階段之工作長條') for p, n, c in PHASES]
    lines += [('#404040', '階段／摘要', '起訖由子項目自動計算'), ('◆', '里程碑', '黑色菱形'), ('#EDEDED', '週末', '週六、週日只安排輕量工作'),
              ('h', '使用方式'), (None, '可修改欄位', '工作與里程碑列之 E（開始）、F（結束）、H（前置）；長條、天數、每日檢查與驗證自動更新'),
              (None, 'AI 協作欄', '對應 G 文件之 AI 協作項目編號；「人工」表示由人執行、不委託 AI')]
    r_ = 1
    for it in lines:
        if it[0] == 'h':
            r_ += 1
            lw.cell(r_, 2, it[1]).font = f(11, True)
        else:
            h, a, b = it
            if h == '◆':
                lw.cell(r_, 1, '◆')
            elif h:
                lw.cell(r_, 1).fill = fill(h)
            lw.cell(r_, 2, a).font = f(9, True)
            lw.cell(r_, 3, b).font = f(9)
        r_ += 1
    p = f'{OUT}/從零開發參考計畫甘特圖.xlsx'
    wb.save(p)
    print('saved', p)


def png():
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.patches import Rectangle, Polygon
    from matplotlib.backends.backend_pdf import PdfPages
    plt.rcParams['font.family'] = ['Microsoft JhengHei', 'Heiti TC']
    plt.rcParams['pdf.fonttype'] = 42

    def draw(sub, title, detail, W, RH, fs, deps_on=True, namew=None, lphases=None):
        LCOLS = [('WBS', 0.55, 'center'), ('工作項目', namew or (4.3 if detail else 3.6), 'left'), ('開始', 0.72, 'center'), ('結束', 0.72, 'center'),
                 ('天數', 0.45, 'center')] + ([('前置', 1.15, 'left'), ('AI 協作', 0.85, 'center')] if detail else [])
        X0 = 0.3 + sum(w for _, w, _ in LCOLS) + 0.1
        X1 = W - 0.3
        N = len(DATES)
        DW = (X1 - X0) / N
        TOP = 0.95
        HR = [0.22, 0.22, 0.2, 0.2]
        HB = TOP + sum(HR)
        YB = HB + RH * len(sub)
        H = YB + 1.05
        fig = plt.figure(figsize=(W, H))
        ax = fig.add_axes([0, 0, 1, 1])
        ax.set_xlim(0, W)
        ax.set_ylim(H, 0)
        ax.axis('off')
        xd = lambda d: X0 + (d - START).days * DW
        yc = lambda i: HB + RH * (i + 0.5)

        def rect(x, y, w, h, fc, ec='none', lw=0, z=1):
            ax.add_patch(Rectangle((x, y), w, h, facecolor=fc, edgecolor=ec, linewidth=lw, zorder=z))

        def text(x, y, s, size=fs, **k):
            k.setdefault('va', 'center')
            k.setdefault('color', '#262626')
            ax.text(x, y, s, fontsize=size, zorder=6, **k)
        text(0.3, 0.38, title, fs + 7, weight='bold')
        text(0.3, 0.68, SUB, fs + 0.6, color='#C00000')
        rect(0.3, TOP, X0 - 0.3, sum(HR), '#D9E1F2')
        x = 0.3
        for name, w, al in LCOLS:
            text(x + (w / 2 if al == 'center' else 0.06), TOP + sum(HR) / 2, name, fs + 0.4, weight='bold', ha=al)
            x += w
        y = TOP
        for level, h in enumerate(HR):
            if level < 2:
                key = (lambda d: d.month) if level == 0 else (lambda d: d.isocalendar()[1])
                j = 0
                while j < N:
                    k = j
                    while k + 1 < N and key(DATES[k + 1]) == key(DATES[j]):
                        k += 1
                    d = DATES[j]
                    wk = d.isocalendar()[1]
                    rect(xd(d), y, DW * (k - j + 1), h, '#D9E1F2' if level == 0 else '#C9D3E6', ec='white', lw=0.8)
                    lab = f'{d.year} 年 {d.month} 月' if level == 0 else (f'第{wk - START.isocalendar()[1] + 1}週（W{wk}）' if DW * (k - j + 1) >= 1.1 else f'W{wk}')
                    text(xd(d) + DW * (k - j + 1) / 2, y + h / 2, lab, fs if level == 0 else fs - 0.8, ha='center', weight='bold' if level == 0 else 'normal')
                    j = k + 1
            else:
                for d in DATES:
                    rect(xd(d), y, DW, h, '#D0D0D0' if d.weekday() >= 5 else '#D9E1F2', ec='white', lw=0.5)
                    text(xd(d) + DW / 2, y + h / 2, str(d.day) if level == 2 else WEEKDAY[d.weekday()], min(fs - 1.2, DW * 72 / 1.45), ha='center')
            y += h
        for i, r in enumerate(sub):
            if r['type'] == 'phase':
                rect(0.3, HB + RH * i, W - 0.6, RH, '#EEF2F8', z=0)
        for d in DATES:
            if d.weekday() >= 5:
                rect(xd(d), HB, DW, YB - HB, '#EDEDED', z=0.5)
        for j, d in enumerate(DATES + [END + dt.timedelta(days=1)]):
            c, lw = ('#7F7F7F', 0.9) if (d.day == 1 and j) else (('#BFBFBF', 0.6) if d.weekday() == 0 else ('#E4E4E4', 0.3))
            ax.plot([X0 + j * DW] * 2, [HB, YB], color=c, lw=lw, zorder=0.8)
        for i in range(len(sub) + 1):
            ax.plot([0.3, W - 0.3], [HB + RH * i] * 2, color='#ECECEC', lw=0.35, zorder=0.7)
        for yy in (HB, YB):
            ax.plot([0.3, W - 0.3], [yy, yy], color='#7F7F7F', lw=0.8, zorder=2)
        ax.plot([X0, X0], [TOP, YB], color='#7F7F7F', lw=0.9, zorder=2)
        BH = RH * 0.58
        for i, r in enumerate(sub):
            yy = yc(i)
            kind = r['type']
            bold = 'bold' if kind in ('phase', 'summary') else 'normal'
            col_ = PCOL[r['phase']] if kind == 'phase' else '#262626'
            x = 0.3
            dur = 0 if kind == 'milestone' else (r['end'] - r['start']).days + 1
            cells = [r['wbs'], r['name'], r['start'].strftime('%m/%d'), r['end'].strftime('%m/%d'), str(dur)]
            if detail:
                cells += [r['preds'].replace(';', '、').replace(':SS', '(SS)') if kind in ('task', 'milestone') else '',
                          '、'.join(r['ai']) if kind == 'task' else '']
            for (name, w, al), v in zip(LCOLS, cells):
                if name == '工作項目':
                    ind = {'phase': 0, 'summary': 0.14, 'milestone': 0.14}.get(kind, 0.3)
                    text(x + 0.06 + ind, yy, v, fs + (0.4 if kind == 'phase' else 0), weight=bold, color=col_)
                else:
                    text(x + (w / 2 if al == 'center' else 0.06), yy, v, fs - (1.2 if name in ('前置', 'AI 協作') else 0.2), ha=al, weight=bold, color=col_)
                x += w
            x0, x1 = xd(r['start']), xd(r['end'] + dt.timedelta(days=1))
            if kind in ('phase', 'summary'):
                h = RH * (0.46 if kind == 'phase' else 0.3)
                top = yy - h / 2 - RH * 0.05
                c = PCOL[r['phase']] if kind == 'phase' else '#404040'
                rect(x0, top, x1 - x0, h, c, z=3)
                cap = min(0.06, DW * 0.35)
                for xe in (x0, x1):
                    ax.add_patch(Polygon([(xe - cap, top + h), (xe + cap, top + h), (xe, top + h + cap * 1.1)], closed=True, facecolor=c, edgecolor='none', zorder=3))
            elif kind == 'task':
                rect(x0 + 0.012, yy - BH / 2, x1 - x0 - 0.024, BH, PCOL[r['phase']], ec='#404040', lw=0.35, z=3)
            else:
                xm = x0 + DW / 2
                ax.plot(xm, yy, marker='D', markersize=fs + 0.5, color='black', zorder=4)
                lab = r['start'].strftime('%m/%d') + ' ' + r['name'] + ('（課程日期）' if r['wbs'] in CONFIRMED else '')
                near = xm + 0.15 + 0.105 * len(lab) * fs / 7.6 > X1
                text(xm - 0.14 if near else xm + 0.14, yy, lab, fs - 0.4, weight='bold', ha='right' if near else 'left',
                     color='#C00000' if r['wbs'] in CONFIRMED else '#262626')
        if deps_on:
            idx = {r['wbs']: i for i, r in enumerate(sub)}
            AR = dict(arrowstyle='-|>', mutation_scale=5, color='#7F7F7F', lw=0.45, shrinkA=0, shrinkB=0)
            for r in sub:
                for w, t in preds(r):
                    if w not in idx:
                        continue
                    p = sub[idx[w]]
                    yp, ys = yc(idx[w]), yc(idx[r['wbs']])
                    down = ys > yp
                    tops = ys - BH / 2 if down else ys + BH / 2
                    if t == 'SS':
                        xs = xd(p['start']) + 0.05
                        ax.plot([xs, xs], [yp + (BH / 2 if down else -BH / 2), ys], color='#7F7F7F', lw=0.45, zorder=2)
                        ax.annotate('', xy=(xd(r['start']), ys), xytext=(xs, ys), arrowprops=AR, zorder=2)
                        continue
                    pe = xd(p['start']) + DW / 2 + 0.06 if p['type'] == 'milestone' else xd(p['end'] + dt.timedelta(days=1))
                    ss = xd(r['start'])
                    if ss >= pe - 1e-6 or p['type'] == 'milestone':
                        xv = max(ss + 0.05, pe + 0.03)
                        ax.plot([pe, xv], [yp, yp], color='#7F7F7F', lw=0.45, zorder=2)
                        ax.annotate('', xy=(xv, tops), xytext=(xv, yp), arrowprops=AR, zorder=2)
                    else:
                        xv = pe - 0.05
                        ax.annotate('', xy=(xv, tops), xytext=(xv, yp + (BH / 2 if down else -BH / 2)), arrowprops=AR, zorder=2)
        ly = YB + 0.35
        x = 0.3
        text(x, ly, '圖例', fs + 0.4, weight='bold')
        x += 0.5
        for pid, pname, c in [p for p in PHASES if not lphases or p[0] in lphases]:
            rect(x, ly - 0.055, 0.26, 0.11, c, ec='#404040', lw=0.3, z=5)
            lab = f'{pid} {pname}'
            text(x + 0.33, ly, lab, fs)
            x += 0.33 + 0.1 * len(lab) * fs / 7.6 + 0.25
        rect(x, ly - 0.03, 0.26, 0.05, '#404040', z=5)
        text(x + 0.33, ly, '摘要', fs)
        x += 0.85
        ax.plot(x + 0.1, ly, marker='D', markersize=fs, color='black', zorder=5)
        text(x + 0.25, ly, '里程碑（紅字為已確認之課程日期）', fs)
        notes = ['說明：本圖為依最終系統功能反向拆解之從零開發參考計畫（開發流程示例），各工作之日期為規劃，並非實際執行紀錄；本專案實際之 AI 協作紀錄（2026-09-23～11-09）見 G 文件。',
                 '　　　週末（灰底）只安排整理、檢查等輕量工作；箭頭為前置關係（FS：前置完成後開始，允許同日交接；SS：前置開始後即可開始）。'] if W > 15 else ['說明：開發流程示例（規劃），並非實際執行紀錄；詳細工作、前置關係與 AI 協作編號見 G 文件表 2-2 與 06_專案時程甘特圖。', '　　　灰底為週末；紅字里程碑為已確認之課程日期。']
        for k, s in enumerate(notes):
            text(0.3, ly + 0.27 + k * 0.18, s, fs - 0.3, color='#595959')
        return fig

    sel = lambda ps: [r for r in rows if r['phase'] in ps]
    summ = [r for r in rows if r['type'] in ('phase', 'summary', 'milestone')]
    figs = [
        ('從零開發參考計畫甘特圖_詳細_P1至P3', draw(sel({'P1', 'P2', 'P3'}), TITLE + '　詳細（P1～P3）', True, 23.4, 0.2, 7.6)),
        ('從零開發參考計畫甘特圖_詳細_P4至P6', draw(sel({'P4', 'P5', 'P6'}), TITLE + '　詳細（P4～P6）', True, 23.4, 0.2, 7.6)),
        ('從零開發參考計畫甘特圖_摘要', draw(summ, TITLE + '　摘要', False, 16.5, 0.235, 8.6, deps_on=False)),
        ('從零開發參考計畫甘特圖_全部', draw(rows, TITLE, True, 23.4, 0.2, 7.6)),
        ('甘特圖_文件用_P1至P3', draw([r for r in summ if r['phase'] in ('P1', 'P2', 'P3')], '從零開發參考計畫甘特圖（摘要，P1～P3）', False, 11.5, 0.21, 8, False, 2.9, ('P1', 'P2', 'P3'))),
        ('甘特圖_文件用_P4至P6', draw([r for r in summ if r['phase'] in ('P4', 'P5', 'P6')], '從零開發參考計畫甘特圖（摘要，P4～P6）', False, 11.5, 0.21, 8, False, 2.9, ('P4', 'P5', 'P6'))),
    ]
    with PdfPages(f'{OUT}/從零開發參考計畫甘特圖.pdf') as pdf:
        for name, fig in figs[:3]:
            pdf.savefig(fig)
    for name, fig in figs:
        fig.savefig(f'{OUT}/{name}.png', dpi=250 if '全部' in name else 300)
        plt.close(fig)
        print('saved', name)


xlsx() if MODE == 'xlsx' else png()
