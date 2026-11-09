# 以 matplotlib 繪製正式甘特圖（PNG 300 dpi、PDF 向量），資料與 XLSX 同源（plan.py）
import sys
import datetime as dt
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle, Polygon
from plan import build, days, START, END, STATUS_DATE, DONE, EST, WIP, TODO, WEEKDAY, preds

OUT = sys.argv[1]  # 不含副檔名
plt.rcParams['font.family'] = ['Microsoft JhengHei', 'Heiti TC', 'Arial Unicode MS']
plt.rcParams['pdf.fonttype'] = 42

COL = dict(phase='#1F3864', done='#70AD47', est='#4F81BD', wip='#ED7D31', todo='#A6A6A6',
           weekend='#EDEDED', head='#D9E1F2', headw='#C9D3E6', grid='#E4E4E4', week='#BFBFBF', month='#7F7F7F',
           phase_bg='#E8EEF7', today='#C00000', text='#262626', sub='#595959')
SCOL = {DONE: COL['done'], EST: COL['est'], WIP: COL['wip'], TODO: COL['todo']}

rows = build()
DATES = list(days())
N = len(DATES)
W = 19.0
X0, X1 = 8.45, W - 0.3
DW = (X1 - X0) / N
TOP = 0.95
HR = [0.22, 0.22, 0.2, 0.2]      # 月、週、日、星期
HB = TOP + sum(HR)
RH = 0.205
Y0 = HB
YB = Y0 + RH * len(rows)
H = YB + 1.25

fig = plt.figure(figsize=(W, H))
ax = fig.add_axes([0, 0, 1, 1])
ax.set_xlim(0, W)
ax.set_ylim(H, 0)
ax.axis('off')

xd = lambda d: X0 + (d - START).days * DW          # 日期左緣
yc = lambda i: Y0 + RH * (i + 0.5)                   # 列中心


def rect(x, y, w, h, fc, ec='none', lw=0, z=1):
    ax.add_patch(Rectangle((x, y), w, h, facecolor=fc, edgecolor=ec, linewidth=lw, zorder=z))


def text(x, y, s, size=7.6, **k):
    k.setdefault('va', 'center')
    k.setdefault('color', COL['text'])
    ax.text(x, y, s, fontsize=size, zorder=k.pop('z', 6), **k)


# ── 標題
text(0.3, 0.38, '中央補習班內部管理系統　專案工作時程甘特圖（2026-10-01～2026-11-18）', 15, weight='bold')
text(0.3, 0.68, '重建規劃版｜狀態基準日 2026-11-09｜綠色日期有提交紀錄或交付檔案佐證；藍色為依工作內容推估之重建規劃，並非實際工作紀錄', 8.5, color=COL['sub'])

# ── 左側表頭
LC = [('WBS', 0.3, 0.55, 'center'), ('工作項目', 0.85, 4.2, 'left'), ('開始', 5.05, 0.78, 'center'),
      ('結束', 5.83, 0.78, 'center'), ('天數', 6.61, 0.44, 'center'), ('狀態', 7.05, 1.35, 'left')]
rect(0.3, TOP, X0 - 0.3, sum(HR), COL['head'])
for name, x, w, al in LC:
    text(x + (w / 2 if al == 'center' else 0.08), TOP + sum(HR) / 2, name, 8.2, weight='bold', ha=al)

# ── 時間軸表頭：月份、週次、日期、星期
y = TOP
for level, h in enumerate(HR):
    if level in (0, 1):
        key = (lambda d: d.month) if level == 0 else (lambda d: d.isocalendar()[1])
        j = 0
        while j < N:
            k = j
            while k + 1 < N and key(DATES[k + 1]) == key(DATES[j]):
                k += 1
            rect(xd(DATES[j]), y, DW * (k - j + 1), h, COL['head'] if level == 0 else COL['headw'], ec='white', lw=0.8)
            d = DATES[j]
            wk = d.isocalendar()[1]
            lab = f'{d.year} 年 {d.month} 月' if level == 0 else (f'第{wk - START.isocalendar()[1] + 1}週（W{wk}）' if k - j >= 3 else f'W{wk}')
            text(xd(d) + DW * (k - j + 1) / 2, y + h / 2, lab, 8 if level == 0 else 7, ha='center', weight='bold' if level == 0 else 'normal')
            j = k + 1
    else:
        for d in DATES:
            wkend = d.weekday() >= 5
            today = d == STATUS_DATE
            rect(xd(d), y, DW, h, '#F4B183' if today else ('#D0D0D0' if wkend else COL['head']), ec='white', lw=0.5)
            text(xd(d) + DW / 2, y + h / 2, str(d.day) if level == 2 else WEEKDAY[d.weekday()], 6.6, ha='center')
    y += h

# ── 背景：階段列底色、週末、格線
for i, r in enumerate(rows):
    if r['type'] == 'phase':
        rect(0.3, Y0 + RH * i, W - 0.6, RH, COL['phase_bg'], z=0)
for d in DATES:
    if d.weekday() >= 5:
        rect(xd(d), Y0, DW, YB - Y0, COL['weekend'], z=0.5)
for j, d in enumerate(DATES + [END + dt.timedelta(days=1)]):
    x = X0 + j * DW
    if d.day == 1 and j:
        c, lw = COL['month'], 0.9
    elif d.weekday() == 0:
        c, lw = COL['week'], 0.6
    else:
        c, lw = COL['grid'], 0.3
    ax.plot([x, x], [Y0, YB], color=c, lw=lw, zorder=0.8)
for i in range(len(rows) + 1):
    ax.plot([0.3, W - 0.3], [Y0 + RH * i] * 2, color='#ECECEC', lw=0.35, zorder=0.7)
ax.plot([X0, X0], [TOP, YB], color=COL['month'], lw=0.9, zorder=2)
ax.plot([0.3, W - 0.3], [YB, YB], color=COL['month'], lw=0.8, zorder=2)
ax.plot([0.3, W - 0.3], [HB, HB], color=COL['month'], lw=0.8, zorder=2)

# ── 左側表格內容
for i, r in enumerate(rows):
    y = yc(i)
    kind = r['type']
    bold = kind in ('phase', 'summary')
    color = COL['phase'] if kind == 'phase' else COL['text']
    wt = 'bold' if bold else 'normal'
    text(0.3 + 0.275, y, r['wbs'], 7.4, ha='center', weight=wt, color=color)
    indent = {'phase': 0, 'summary': 0.16, 'milestone': 0.16}.get(kind, 0.34)
    name = f"{r['code']}  {r['name']}" if kind == 'summary' else r['name']
    text(0.93 + indent, y, name, 8 if kind == 'phase' else 7.6, weight=wt, color=color)
    text(5.05 + 0.39, y, r['start'].strftime('%m/%d'), 7.4, ha='center', color=color, weight=wt)
    text(5.83 + 0.39, y, r['end'].strftime('%m/%d'), 7.4, ha='center', color=color, weight=wt)
    dur = 0 if kind == 'milestone' else (r['end'] - r['start']).days + 1
    text(6.61 + 0.22, y, str(dur), 7.4, ha='center', color=color, weight=wt)
    if kind == 'task':
        rect(7.13, y - 0.045, 0.09, 0.09, SCOL[r['status']], z=5)
        text(7.28, y, r['status'], 7.2)
    elif kind == 'milestone':
        ax.plot(7.175, y, marker='D', markersize=4.2, color='black', zorder=5)
        text(7.28, y, r['status'], 7.2)

# ── 長條、摘要列、里程碑
BH = 0.12
for i, r in enumerate(rows):
    y = yc(i)
    x0, x1 = xd(r['start']), xd(r['end'] + dt.timedelta(days=1))
    if r['type'] in ('phase', 'summary'):
        h = 0.095 if r['type'] == 'phase' else 0.06
        top = y - h / 2 - 0.01
        rect(x0, top, x1 - x0, h, COL['phase'], z=3)
        cap = 0.06
        for xe in (x0, x1):
            ax.add_patch(Polygon([(xe - cap, top + h), (xe + cap, top + h), (xe, top + h + cap * 1.1)], closed=True,
                                 facecolor=COL['phase'], edgecolor='none', zorder=3))
    elif r['type'] == 'task':
        rect(x0 + 0.012, y - BH / 2, x1 - x0 - 0.024, BH, SCOL[r['status']], ec='#404040', lw=0.35, z=3)
    else:
        xm = x0 + DW / 2
        ax.plot(xm, y, marker='D', markersize=7.5, color='black', zorder=4)
        lab = r['start'].strftime('%m/%d') + ' ' + r['name']
        near_end = xm + 0.14 + 0.11 * len(lab) > X1
        text(xm - 0.14 if near_end else xm + 0.14, y, lab, 7.2, weight='bold', ha='right' if near_end else 'left')

# ── 相依關係
idx = {r['wbs']: i for i, r in enumerate(rows)}
AR = dict(arrowstyle='-|>', mutation_scale=6, color='#595959', lw=0.5, shrinkA=0, shrinkB=0)
for r in rows:
    for w, t in preds(r):
        p = rows[idx[w]]
        yp, ys = yc(idx[w]), yc(idx[r['wbs']])
        down = ys > yp
        top_s = ys - BH / 2 if down else ys + BH / 2
        if t == 'SS':
            xs = xd(p['start']) + 0.05
            ax.plot([xs, xs], [yp + BH / 2, ys], color='#595959', lw=0.5, zorder=2)
            ax.annotate('', xy=(xd(r['start']), ys), xytext=(xs, ys), arrowprops=AR, zorder=2)
            continue
        pe = xd(p['start']) + DW / 2 + 0.07 if p['type'] == 'milestone' else xd(p['end'] + dt.timedelta(days=1))
        ss = xd(r['start'])
        if ss >= pe - 1e-6 or p['type'] == 'milestone':
            xv = max(ss + 0.05, pe + 0.03)
            ax.plot([pe, xv], [yp, yp], color='#595959', lw=0.5, zorder=2)
            ax.annotate('', xy=(xv, top_s), xytext=(xv, yp), arrowprops=AR, zorder=2)
        else:  # 同日交接
            xv = pe - 0.05
            ax.annotate('', xy=(xv, top_s), xytext=(xv, yp + (BH / 2 if down else -BH / 2)), arrowprops=AR, zorder=2)

# ── 狀態基準日
xt = xd(STATUS_DATE) + DW / 2
ax.plot([xt, xt], [HB, YB], color=COL['today'], lw=1.0, ls=(0, (4, 2)), zorder=4.5)
text(xt, YB + 0.13, '狀態基準日 11/09', 7.2, ha='center', color=COL['today'], weight='bold')

# ── 圖例與說明
ly = YB + 0.45
items = [('bar', COL['phase'], '階段／摘要任務'), ('box', COL['done'], DONE), ('box', COL['est'], EST),
         ('box', COL['wip'], WIP), ('box', COL['todo'], TODO), ('ms', 'black', '里程碑'),
         ('box', COL['weekend'], '週末'), ('line', COL['today'], '狀態基準日'), ('arrow', '#595959', '相依關係')]
x = 0.3
text(x, ly, '圖例', 8.2, weight='bold')
x += 0.5
for kind, c, lab in items:
    if kind == 'box':
        rect(x, ly - 0.06, 0.28, 0.12, c, ec='#404040' if c != COL['weekend'] else '#BFBFBF', lw=0.35, z=5)
    elif kind == 'bar':
        rect(x, ly - 0.035, 0.28, 0.06, c, z=5)
    elif kind == 'ms':
        ax.plot(x + 0.14, ly, marker='D', markersize=6, color=c, zorder=5)
    elif kind == 'line':
        ax.plot([x + 0.14, x + 0.14], [ly - 0.09, ly + 0.09], color=c, lw=1.0, ls=(0, (3, 1.5)), zorder=5)
    else:
        ax.annotate('', xy=(x + 0.28, ly), xytext=(x, ly), arrowprops=AR, zorder=5)
    text(x + 0.36, ly, lab, 7.6)
    x += 0.36 + 0.105 * len(lab) + 0.35
notes = [
    '說明：1. 綠色工作之日期有 Git 提交紀錄（10-01、10-12、11-05）或交付檔案（11-04、11-05）佐證；10-12 之初稿與 11-04 之整編為同日完成之實際紀錄，予以保留。',
    '　　　2. 10-02～10-11、10-13～11-03 期間沒有版本紀錄，該期間之藍色工作為依工作內容與相依關係推估之重建規劃；開始與結束日期均為推估。',
    '　　　3. 相依關係 FS 允許同日交接；週末只安排整理、檢查等輕量工作。T12 依計畫進行中，尚無審查紀錄；T13、T14 為預定工作。',
]
for k, s in enumerate(notes):
    text(0.3, ly + 0.3 + k * 0.19, s, 7.4, color=COL['sub'])

fig.savefig(OUT + '.png', dpi=300)
fig.savefig(OUT + '.pdf')
print('saved', OUT, f'{W}x{H:.2f} in')
