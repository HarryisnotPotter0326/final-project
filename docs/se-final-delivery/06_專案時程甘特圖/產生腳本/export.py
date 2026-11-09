# 匯出統一 WBS 與 G 文件內容為 JSON（供 docA.js、docG.js 使用），並計算交叉驗證結果
import sys, json
from wbs import build, check, PHASES, CONFIRMED
from ai import AI, R, TOOLS

OUT = sys.argv[1]
rows = build()
daily, deps = check(rows)
tasks = [r for r in rows if r['type'] == 'task']
FR = [f'FR-{m}.{i}' for m, n in [(1, 4), (2, 3), (3, 3), (4, 6), (5, 9), (6, 4), (7, 4)] for i in range(1, n + 1)]
BX = [f'BX-{i:02d}' for i in range(1, 12)]

# 需求涵蓋：FR／BX → WBS → AI → 實際紀錄
cover = []
for q in FR + BX:
    ws = [r for r in rows if q in r['req']]
    ais = sorted({a for r in ws for a in r['ai']})
    recs = sorted({x for a in ais for x in AI[a][7]})
    cover.append(dict(req=q, wbs=[r['wbs'] for r in ws], names=[r['name'] for r in ws], ai=ais, records=recs))
ai_used = {a for r in rows for a in r['ai']}
rec_refs = {x for e in AI.values() for x in e[7]}
cont = {'4.10.1', '5.1.1'}
checks = dict(
    tasks=len(tasks), milestones=sum(r['type'] == 'milestone' for r in rows), summaries=sum(r['type'] == 'summary' for r in rows),
    multi_day=sum(r['end'] > r['start'] for r in tasks), human_only=[r['wbs'] for r in tasks if not r['ai']],
    req_missing=[c['req'] for c in cover if not c['wbs']], ai_unused=sorted(set(AI) - ai_used), ai_undefined=sorted(ai_used - set(AI)),
    rec_unreferenced=sorted(set(R) - rec_refs), rec_undefined=sorted(rec_refs - set(R)),
    deps=len(deps), dep_violations=[d[:3] for d in deps if not d[3]],
    empty_days=[d.isoformat() for d, a, m in daily if not a and not m],
    max_daily=max(len(a) for d, a, m in daily),
    max_daily_main=max(len([x for x in a if x['wbs'] not in cont]) for d, a, m in daily),
    weekday_avg=round(sum(len(a) for d, a, m in daily if d.weekday() < 5) / sum(1 for d, a, m in daily if d.weekday() < 5), 2),
    weekend_avg=round(sum(len(a) for d, a, m in daily if d.weekday() >= 5) / sum(1 for d, a, m in daily if d.weekday() >= 5), 2),
    m2=next(r for r in rows if r['wbs'] == 'M2')['start'].isoformat(), m9=next(r for r in rows if r['wbs'] == 'M9')['start'].isoformat(),
    start=min(r['start'] for r in rows).isoformat(), end=max(r['end'] for r in rows).isoformat(),
)
ser = lambda r: {**{k: v for k, v in r.items() if k not in ('start', 'end')}, 'start': r['start'].isoformat(), 'end': r['end'].isoformat(),
                 'days': 0 if r['type'] == 'milestone' else (r['end'] - r['start']).days + 1}
ai = {}
for k, e in AI.items():
    ws = [r for r in rows if k in r['ai']]
    ai[k] = dict(title=e[0], goal=e[1], tools=e[2], prompt=e[3], help=e[4], human=e[5], verify=e[6], records=e[7],
                 wbs=[r['wbs'] for r in ws], tasks=[f"{r['wbs']} {r['name']}" for r in ws], phase=ws[0]['phase'],
                 start=min(r['start'] for r in ws).isoformat(), end=max(r['end'] for r in ws).isoformat())
rec = {k: dict(zip(['title', 'phase', 'when', 'tools', 'goal', 'how', 'help', 'human', 'verify', 'ai'], v)) for k, v in R.items()}
json.dump(dict(rows=[ser(r) for r in rows], phases=PHASES, confirmed=CONFIRMED, ai=ai, records=rec, tools=TOOLS,
               checks=checks, cover=cover), open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps(checks, ensure_ascii=False))
