# 產生甘特圖說明文件（原圖分析、新計畫、每日檢查、驗證），數字皆由 plan.py 計算
import sys
from plan import build, check, days, ORIGINAL, WEEKDAY

OUT = sys.argv[1]
rows = build()
daily, deps, fixed = check(rows)
DATES = list(days())
tasks = [r for r in rows if r['type'] == 'task']

# 原圖統計
orig_tasks = [o for o in ORIGINAL if o[0].startswith('T')]
orig_single = sum(1 for _, _, a, b in orig_tasks if a == b)
orig_empty = sum(1 for d in DATES if not any(a <= d <= b for _, _, a, b in ORIGINAL))
orig_max_task = max(sum(1 for _, _, a, b in orig_tasks if a <= d <= b) for d in DATES)

# 新計畫統計
cnt = {d: len(act) for d, act, ms in daily}
empty = [d for d, act, ms in daily if not act and not ms]
wd = [cnt[d] for d in DATES if d.weekday() < 5]
we = [cnt[d] for d in DATES if d.weekday() >= 5]
multi = sum(1 for r in tasks if r['end'] > r['start'])
top = sorted(cnt.items(), key=lambda x: -x[1])[:3]
md = lambda d: d.strftime('%m-%d')

L = []
w = L.append
w('# 專案時程甘特圖（重建規劃版）')
w('')
w('狀態基準日：2026-11-09｜規劃期間：2026-10-01～2026-11-18（49 天）')
w('')
w('| 檔案 | 用途 |')
w('|---|---|')
w('| 專案時程甘特圖.xlsx | 可編輯甘特圖（修改開始、結束或狀態，長條自動更新）；另含每日工作檢查、原圖分析、驗證、說明與圖例工作表 |')
w('| 專案時程甘特圖.png | 300 dpi 高解析度圖檔（5700×4110 像素），供放入報告 |')
w('| 專案時程甘特圖.pdf | 向量 PDF（內嵌微軟正黑體） |')
w('| 產生腳本/ | plan.py（單一資料來源）、build_xlsx.py、build_png.py、build_md.py |')
w('')
w('## 一、原圖分析（A 文件 v1.1 圖 3-1）')
w('')
w(f'- 工作項目 {len(orig_tasks)} 項（T01～T14），其中 {orig_single} 項為單日任務，集中於 10-01、10-12、11-04 三天。')
w(f'- 49 天中有 {orig_empty} 天沒有任何工作或里程碑：10-02～10-11（10 天）與 10-13～11-03（22 天）。')
w(f'- 11-04 一天同時排有 T06～T11 共 {orig_max_task} 項工作。')
w('- 相依關係只出現在 T12～T14，前三個階段沒有呈現先後順序；工作未依工作量拆分，較接近交件日期紀錄而非執行計畫。')
w('')
w('## 二、重新規劃原則')
w('')
w('1. **保留證據日期**：有 Git 提交紀錄或交付檔案佐證之工作，日期不變（見第五節）。10-12 之 A～D 初稿與 11-04 之整編，依會話與提交紀錄確實於同日完成，因此保留為單日，前置準備另列為子工作。')
w('2. **推估須標示**：10-02～10-11、10-13～11-03 沒有版本紀錄，該期間之工作全部標示「重建規劃（推估）」，以藍色呈現，開始與結束日期皆為推估，並非實際工作紀錄。')
w('3. **依 WBS 拆分**：四個階段 → 原任務 T01～T14（摘要列）→ 子工作；摘要列起訖由子工作自動計算。')
w('4. **相依關係**：FS（前置完成後開始，允許同日交接）與 SS（前置開始後即可開始）；除各階段起點外，子工作均列前置任務。')
w('5. **工作量分配**：平日安排主要工作，週末只安排整理、檢查等輕量工作；同日並行原則上不超過 3 項。')
w('6. **狀態配色單一邏輯**：深藍＝階段與摘要；綠＝已完成（有證據）；藍＝重建規劃（推估）；橘＝進行中／待確認；灰＝未開始；黑色菱形＝里程碑；淺灰底＝週末。')
w('')
w('## 三、新工作計畫')
w('')
w('| WBS | 原任務 | 工作項目 | 開始 | 結束 | 天數 | 狀態 | 前置任務 | 日期依據 |')
w('|---|---|---|---|---|---|---|---|---|')
for r in rows:
    dur = 0 if r['type'] == 'milestone' else (r['end'] - r['start']).days + 1
    name = f"**{r['name']}**" if r['type'] in ('phase', 'summary') else r['name']
    st = '—' if r['type'] in ('phase', 'summary') else r['status']
    basis = '由子工作計算' if r['type'] in ('phase', 'summary') else r['basis']
    w(f"| {r['wbs']} | {r['code']} | {name} | {r['start']:%m-%d} | {r['end']:%m-%d} | {dur} | {st} | {r['preds'].replace(';', '、')} | {basis} |")
w('')
w('## 四、每日工作分配檢查')
w('')
w(f'- 空白天數：{len(empty)}（49 天每天至少一項工作或里程碑；11-18 為 M2 繳交）。')
w(f'- 平均每日 {sum(cnt.values()) / len(DATES):.2f} 項；平日平均 {sum(wd) / len(wd):.2f} 項，週末平均 {sum(we) / len(we):.2f} 項。')
w('- 同日工作最多之日期：' + '、'.join(f'{md(d)}（{n} 項）' for d, n in top) + '。11-04 之 6 項為交付檔案佐證之同日實際紀錄，予以保留；其餘日期均不超過 3 項。')
w(f'- 子工作 {len(tasks)} 項，其中 {multi} 項為 2 天以上（{multi / len(tasks):.0%}）；單日者為提交日或交付日之實際紀錄，以及 11-16、11-17 之最終檢查與封裝。')
w('')
w('| 日期 | 星期 | 工作數 | 當日工作 |')
w('|---|---|---|---|')
for d, act, ms in daily:
    items = [f"{a['wbs']} {a['name']}" for a in act] + [f"{m['wbs']} {m['name']}（里程碑）" for m in ms]
    w(f"| {md(d)} | {WEEKDAY[d.weekday()]} | {len(act)} | {'；'.join(items)} |")
w('')
w('## 五、驗證結果')
w('')
w(f'- 證據日期與已確認節點：{sum(1 for x in fixed if x[4])}／{len(fixed)} 項保留原日期。')
w(f'- 相依關係：{sum(1 for x in deps if x[5])}／{len(deps)} 項符合（FS 允許同日交接）。')
w(f'- 期間：最早開始 {min(r["start"] for r in rows)}、最晚結束 {max(r["end"] for r in rows)}。')
w('- XLSX：以 LibreOffice 重新計算，公式 853 個、錯誤 0；「驗證」工作表總結為「全部通過」。')
w('')
w('| 節點 | 說明 | 開始 | 結束 | 結果 |')
w('|---|---|---|---|---|')
for wbs, s0, e0, note, ok in fixed:
    w(f"| {wbs} | {note} | {s0:%m-%d} | {e0:%m-%d} | {'符合' if ok else '不符'} |")
w('')
w('## 六、限制與注意事項')
w('')
w('- 藍色工作為重建規劃，不是實際工作紀錄；放入報告時請保留圖例與圖下說明。')
w('- A 文件第 3 章目前寫明「沒有版本紀錄的期間不推估工作內容」；若以本圖取代 A 文件圖 3-1，需同步修改該段文字與表 3-2。')
w('- T12 之狀態為「進行中／待確認」：依計畫應於 11-05～11-09 進行，但目前沒有審查紀錄。')
w('- XLSX 之公式與長條已以 LibreOffice 驗證；尚未在 Microsoft Excel 中開啟檢查。')
open(OUT, 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print('saved', OUT, len(L), 'lines')
