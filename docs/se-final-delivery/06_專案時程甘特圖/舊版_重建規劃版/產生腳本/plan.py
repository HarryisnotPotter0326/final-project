# 專案時程重建規劃：單一資料來源（XLSX、PNG、PDF、說明皆由此產生）
import datetime as dt

D = lambda m, d: dt.date(2026, m, d)
START, END = D(10, 1), D(11, 18)
STATUS_DATE = D(11, 9)  # 狀態基準日（製表日）

DONE = '已完成（有證據）'
EST = '重建規劃（推估）'
WIP = '進行中／待確認'
TODO = '未開始'
MS_DONE = '已達成（有證據）'
MS_PLAN = '預定'

EST_BASIS = '推估：依工作內容與相依關係排定，無工作紀錄'
REVIEW_BASIS = '計畫：審查期間 11-05～11-09；尚無審查紀錄'
PLAN_BASIS = '計畫（A 文件表 3-2）'

# 欄位：wbs, 原任務, 名稱, 類型(phase/summary/task/milestone), 開始, 結束, 狀態, 前置任務, 日期依據
# 前置任務以 ; 分隔；預設 FS（前置完成後開始，允許同日交接），加 :SS 表示前置開始後即可開始
ROWS = [
    ('1', '', '系統修正與品質強化', 'phase', None, None, '', '', ''),
    ('1.1', 'T01', '繳費儀表板與分部通知介面修正', 'summary', None, None, '', '', ''),
    ('1.1.1', 'T01', '介面修正與提交', 'task', D(10, 1), D(10, 1), DONE, '', '提交 4d77ff8（10-01 09:52）、19d55ec（10-01 10:38）'),
    ('1.1.2', 'T01', '修正後畫面回歸檢查與延後項目追蹤', 'task', D(10, 2), D(10, 5), EST, '1.1.1', EST_BASIS),
    ('1.2', 'T02', '點名驗證強化與唯讀壓測腳本', 'summary', None, None, '', '', ''),
    ('1.2.1', 'T02', '點名修正、壓測腳本與提交', 'task', D(10, 1), D(10, 1), DONE, '', '提交 f273ac4（10-01 11:41）'),
    ('1.2.2', 'T02', '回歸測試結果整理與壓測執行條件確認', 'task', D(10, 5), D(10, 7), EST, '1.2.1', EST_BASIS),

    ('2', '', 'A～D 文件初稿與階段性交付', 'phase', None, None, '', '', ''),
    ('2.1', 'T03', 'A 文件初稿與程式逐項核對', 'summary', None, None, '', '', ''),
    ('2.1.1', 'T03', '課程文件要求研讀與章節規劃', 'task', D(10, 5), D(10, 7), EST, '', EST_BASIS),
    ('2.1.2', 'T03', '系統功能盤點（前端路由、後端 API）', 'task', D(10, 7), D(10, 9), EST, '2.1.1', EST_BASIS),
    ('2.1.3', 'T03', 'A 初稿產出與程式逐項核對', 'task', D(10, 12), D(10, 12), DONE, '2.1.2', '提交 217ca7c、5bbada3、b9634ff（10-12）'),
    ('2.2', 'T04', 'C 文件初稿', 'summary', None, None, '', '', ''),
    ('2.2.1', 'T04', '架構、部署與技術選型資料整理', 'task', D(10, 8), D(10, 10), EST, '2.1.1', EST_BASIS),
    ('2.2.2', 'T04', 'C 初稿產出', 'task', D(10, 12), D(10, 12), DONE, '2.2.1', '提交 2775b50（10-12 18:14）'),
    ('2.3', 'T05', 'B、D 文件初稿', 'summary', None, None, '', '', ''),
    ('2.3.1', 'T05', '資料庫、使用案例與類別素材整理', 'task', D(10, 9), D(10, 11), EST, '2.1.2', EST_BASIS),
    ('2.3.2', 'T05', 'B、D 初稿產出', 'task', D(10, 12), D(10, 12), DONE, '2.3.1', '提交 8d8d2f9（10-12 23:41）'),
    ('M1', 'M1', 'A–D 初稿提交', 'milestone', D(10, 12), D(10, 12), MS_DONE, '2.1.3;2.2.2;2.3.2', '提交 8d8d2f9（10-12）'),

    ('3', '', '文件補充、程式檢核、圖表整理與規則修正', 'phase', None, None, '', '', ''),
    ('3.1', 'T06', '資料盤點、範本與簡報對照', 'summary', None, None, '', '', ''),
    ('3.1.1', 'T06', '初稿自我檢查與待改清單', 'task', D(10, 13), D(10, 16), EST, 'M1', EST_BASIS),
    ('3.1.2', 'T06', '範本章節與初稿缺漏對照', 'task', D(10, 25), D(10, 28), EST, '3.1.1', EST_BASIS),
    ('3.1.3', 'T06', '整編需求彙整與任務說明定稿', 'task', D(11, 2), D(11, 3), EST, '3.1.2;3.2.2;3.3.1', EST_BASIS),
    ('3.1.4', 'T06', '資料盤點、範本與老師簡報對照', 'task', D(11, 4), D(11, 4), DONE, '3.1.3', '本次交付檔案（11-04 產出）；簡報檔日期 11-04'),
    ('3.2', 'T07', '程式證據核對與修訂清單', 'summary', None, None, '', '', ''),
    ('3.2.1', 'T07', '核心流程程式追蹤（介面→API→Service→Repository）', 'task', D(10, 19), D(10, 24), EST, '3.1.1', EST_BASIS),
    ('3.2.2', 'T07', '初稿與程式差異初步清單', 'task', D(10, 26), D(10, 29), EST, '3.2.1', EST_BASIS),
    ('3.2.3', 'T07', '程式證據核對與修訂清單', 'task', D(11, 4), D(11, 4), DONE, '3.1.3', '各文件修訂清單（11-04 產出）'),
    ('3.3', 'T08', 'PlantUML 圖形重繪與渲染檢查', 'summary', None, None, '', '', ''),
    ('3.3.1', 'T08', '圖形清單與繪圖樣式規劃', 'task', D(10, 29), D(10, 30), EST, '3.2.2:SS', EST_BASIS),
    ('3.3.2', 'T08', '圖形重繪與渲染檢查', 'task', D(11, 4), D(11, 4), DONE, '3.1.3', '03_PlantUML（11-04 產出）'),
    ('3.4', 'T09', 'A–D Word 整編', 'summary', None, None, '', '', ''),
    ('3.4.1', 'T09', 'Word 格式要求整理（目錄、題注、三線表）', 'task', D(10, 30), D(11, 2), EST, '3.3.1:SS', EST_BASIS),
    ('3.4.2', 'T09', 'A–D Word 整編', 'task', D(11, 4), D(11, 4), DONE, '3.4.1', '01_Word文件 v1.0（11-04 產出）'),
    ('3.5', 'T10', 'G 文件與佐證整理', 'summary', None, None, '', '', ''),
    ('3.5.1', 'T10', 'G 文件素材蒐集（BMAD 規格、稽核紀錄、提示詞）', 'task', D(10, 17), D(10, 22), EST, '3.1.1', EST_BASIS),
    ('3.5.2', 'T10', 'G 文件與佐證整理', 'task', D(11, 4), D(11, 4), DONE, '3.5.1', '05_G文件佐證（11-04 產出）'),
    ('3.6', 'T11', '依使用者決議修正繳費單規則並更新文件', 'task', D(11, 4), D(11, 5), DONE, '3.4.2;3.5.2', '測試紀錄（11-04 23:53）；v1.1 文件（11-05）；提交 c21fd93（11-05 14:48）'),

    ('4', '', '文件審查、意見修訂、最終品質檢查與交付', 'phase', None, None, '', '', ''),
    ('4.1', 'T12', '文件提交人審查', 'summary', None, None, '', '', ''),
    ('4.1.1', 'T12', 'A、B 文件審查', 'task', D(11, 5), D(11, 6), WIP, '3.6', REVIEW_BASIS),
    ('4.1.2', 'T12', 'C、D 文件審查', 'task', D(11, 6), D(11, 8), WIP, '4.1.1:SS', REVIEW_BASIS),
    ('4.1.3', 'T12', 'G 文件與佐證審查、彙整審查意見', 'task', D(11, 8), D(11, 9), WIP, '4.1.2', REVIEW_BASIS),
    ('4.2', 'T13', '依審查意見修訂 A–D、G', 'summary', None, None, '', '', ''),
    ('4.2.1', 'T13', '依審查意見修訂文件內容', 'task', D(11, 10), D(11, 12), TODO, '4.1.3', PLAN_BASIS),
    ('4.2.2', 'T13', '重新建置 Word 與圖形、一致性檢核', 'task', D(11, 12), D(11, 13), TODO, '4.2.1', PLAN_BASIS),
    ('4.3', 'T14', 'Word 欄位更新與最終排版檢查', 'summary', None, None, '', '', ''),
    ('4.3.1', 'T14', 'Word 欄位更新與 PDF 匯出', 'task', D(11, 14), D(11, 15), TODO, '4.2.2', PLAN_BASIS),
    ('4.3.2', 'T14', '逐頁排版與 Windows 版 Word 檢查', 'task', D(11, 16), D(11, 16), TODO, '4.3.1', PLAN_BASIS),
    ('4.3.3', 'T14', '繳交前最終確認與檔案封裝', 'task', D(11, 17), D(11, 17), TODO, '4.3.2', PLAN_BASIS),
    ('M2', 'M2', '文件定稿繳交', 'milestone', D(11, 18), D(11, 18), MS_PLAN, '4.3.3', '使用者確認之繳交日（2026-11-04）'),
]

# 原圖（A 文件 v1.1 圖 3-1）之任務與日期，供分析比對
ORIGINAL = [
    ('T01', '繳費儀表板與分部通知介面修正', D(10, 1), D(10, 1)),
    ('T02', '點名驗證強化與唯讀壓測腳本', D(10, 1), D(10, 1)),
    ('T03', 'A 文件初稿與程式逐項核對', D(10, 12), D(10, 12)),
    ('T04', 'C 文件初稿', D(10, 12), D(10, 12)),
    ('T05', 'B、D 文件初稿', D(10, 12), D(10, 12)),
    ('M1', 'A–D 初稿提交', D(10, 12), D(10, 12)),
    ('T06', '資料盤點、範本與簡報對照', D(11, 4), D(11, 4)),
    ('T07', '程式證據核對與修訂清單', D(11, 4), D(11, 4)),
    ('T08', 'PlantUML 圖形重繪與渲染檢查', D(11, 4), D(11, 4)),
    ('T09', 'A–D Word 整編', D(11, 4), D(11, 4)),
    ('T10', 'G 文件與佐證整理', D(11, 4), D(11, 4)),
    ('T11', '依使用者決議修正繳費單規則並更新文件', D(11, 4), D(11, 5)),
    ('T12', '文件提交人審查', D(11, 5), D(11, 9)),
    ('T13', '依審查意見修訂 A–D、G', D(11, 10), D(11, 13)),
    ('T14', 'Word 欄位更新與最終排版檢查', D(11, 14), D(11, 17)),
    ('M2', '文件定稿繳交', D(11, 18), D(11, 18)),
]

# 必須保留之證據與已確認節點（驗證用）：wbs, 開始, 結束, 說明
FIXED = [
    ('1.1.1', D(10, 1), D(10, 1), 'T01 提交紀錄'),
    ('1.2.1', D(10, 1), D(10, 1), 'T02 提交紀錄'),
    ('2.1.3', D(10, 12), D(10, 12), 'T03 提交紀錄'),
    ('2.2.2', D(10, 12), D(10, 12), 'T04 提交紀錄'),
    ('2.3.2', D(10, 12), D(10, 12), 'T05 提交紀錄'),
    ('M1', D(10, 12), D(10, 12), 'M1 初稿提交'),
    ('3.1.4', D(11, 4), D(11, 4), 'T06 交付紀錄'),
    ('3.2.3', D(11, 4), D(11, 4), 'T07 交付紀錄'),
    ('3.3.2', D(11, 4), D(11, 4), 'T08 交付紀錄'),
    ('3.4.2', D(11, 4), D(11, 4), 'T09 交付紀錄'),
    ('3.5.2', D(11, 4), D(11, 4), 'T10 交付紀錄'),
    ('3.6', D(11, 4), D(11, 5), 'T11 交付與提交紀錄'),
    ('4.1', D(11, 5), D(11, 9), 'T12 預定期間'),
    ('4.2', D(11, 10), D(11, 13), 'T13 預定期間'),
    ('4.3', D(11, 14), D(11, 17), 'T14 預定期間'),
    ('M2', D(11, 18), D(11, 18), 'M2 繳交日'),
]


def build():
    """回傳完整列資料；摘要列（階段、原任務）之起訖由子列計算，並記錄子列索引。"""
    rows = [dict(zip(['wbs', 'code', 'name', 'type', 'start', 'end', 'status', 'preds', 'basis'], r)) for r in ROWS]
    phase_idx = [i for i, r in enumerate(rows) if r['type'] == 'phase'] + [len(rows)]
    for i, r in enumerate(rows):
        if r['type'] == 'phase':
            nxt = next(p for p in phase_idx if p > i)
            r['kids'] = list(range(i + 1, nxt))
        elif r['type'] == 'summary':
            r['kids'] = [j for j in range(i + 1, len(rows)) if rows[j]['wbs'].startswith(r['wbs'] + '.')]
        else:
            r['kids'] = []
        r['level'] = {'phase': 0, 'summary': 1, 'milestone': 1}.get(r['type'], 2)
    for r in rows:
        if r['kids']:
            leaves = [rows[k] for k in r['kids'] if rows[k]['type'] in ('task', 'milestone')]
            r['start'] = min(x['start'] for x in leaves)
            r['end'] = max(x['end'] for x in leaves)
    return rows


def preds(r):
    out = []
    for p in filter(None, r['preds'].split(';')):
        w, _, t = p.partition(':')
        out.append((w, t or 'FS'))
    return out


def days():
    d = START
    while d <= END:
        yield d
        d += dt.timedelta(days=1)


WEEKDAY = '一二三四五六日'


def check(rows):
    """回傳驗證結果：每日覆蓋、相依、固定節點、單日任務比例。"""
    by = {r['wbs']: r for r in rows}
    leaf = [r for r in rows if r['type'] == 'task']
    daily = []
    for d in days():
        act = [r for r in leaf if r['start'] <= d <= r['end']]
        ms = [r for r in rows if r['type'] == 'milestone' and r['start'] == d]
        daily.append((d, act, ms))
    deps = []
    for r in rows:
        for w, t in preds(r):
            p = by[w]
            ok = r['start'] >= (p['start'] if t == 'SS' else p['end'])
            deps.append((w, r['wbs'], t, p, r, ok))
    fixed = [(w, s, e, note, by[w]['start'] == s and by[w]['end'] == e) for w, s, e, note in FIXED]
    return daily, deps, fixed
