# 更新內部紀錄（2026-11-15）：B UC-01～UC-05 改為課程範例之敘述式並附系統畫面與資料元素表
# 用法：python3 -I update_records9.py <labels.json>
import json, pathlib, re, sys

DEL = pathlib.Path('/Users/mai0326/Angular_Project/向品補習班/FinalProject/docs/se-final-delivery')
LABELS = json.load(open(sys.argv[1], encoding='utf-8'))
B_BY_FILE = {v['file']: v['label'] for k, v in LABELS.items() if k.startswith('B:') and v.get('file')}


def edit(rel, pairs):
    p = DEL / rel
    t = p.read_text(encoding='utf-8')
    for old, new in pairs:
        n = t.count(old)
        if n != 1:
            raise SystemExit(f'{rel}: 預期 1 次，實際 {n} 次：{old[:50]}')
        t = t.replace(old, new)
    p.write_text(t, encoding='utf-8')
    print(rel, len(pairs))


ROUND = ('2026-11-15（核心使用案例改為課程範例格式）：依使用者提供之課程範例（使用案例 1.1 書展資料瀏覽），B 第 3.2.1～3.2.5 節 UC-01～UC-05 由規格表改為「■ 項目：內容」之敘述式，'
         '項目為填表人（依使用者指定為組長羅傳勛）、商業流程編號（對應泳道圖之活動）、行為者、關聯需求、內容概述、先決條件、後置條件、主要流程、替代流程、例外流程、輔助說明、系統畫面與資料元素；'
         '依使用者決定保留例外流程與關聯需求，第 3.2.6、3.2.7 節完整使用案例維持規格表。主要流程改以畫面操作（選單、按鈕與欄位名稱）敘述，每一步驟、訊息與欄位規則均對照前端頁面與後端程式；'
         '原規格表之系統內部處理（鎖定資料列、版本快照、流水帳）保留於主要流程之系統步驟與 D 文件第 3 章。系統畫面為使用者本機前端（npm start）連線使用者提供之後端、以總部帳號登入後擷取之 5 張截圖'
         '（圖 3-38、3-40、3-42、3-44、3-46，存於 08_系統畫面截圖），擷取時僅瀏覽與開啟視窗，未按儲存、列印收據或確認執行；畫面資料經使用者確認為測試資料。'
         '資料元素表（表 3-1～3-5，取代原規格表之表號）列出各欄位之類型（長度）、預設值、限制與統一編碼（資料表.欄位，依 Entity 之 @Column 核對）。'
         'B10、B11、B50、B51、B52 系統循序圖之訊息編號改對應新主要流程之步驟，B11 之前端頁面改為新增課程頁（course-schedule-course-form-page.component.ts，與行事曆呼叫相同 API）；第 3.7 節說明同步修改。'
         '側邊選單「主黨維護」錯字已於前端程式修正為「主檔維護」（layout-side-menu.constant.ts，僅顯示文字）。B 為 84 頁；新增 5 張截圖使其後圖號加 5（泳道圖 3-47、UC 系統循序圖 3-52～3-56、圖 3-1～3-3 系統循序圖 3-57～3-62），'
         'D 第 3 章引用改指向 B 第 3.2.n 節之系統畫面與資料元素表並已重建（65 頁），期中簡報第 5、9、10 頁之 B 圖號同步更新。A、C、G 之圖表編號不受影響，未重建。'
         '一致性檢核失敗 0 項（C8 原始檔 107、C9 406 個方法一致），機密掃描 431 個檔案 0 筆。\n')

# 00 交付索引：頁數、交付項目、PlantUML 對照表之 B 圖號、使用前須知
p = DEL / '00_交付索引.md'
t = p.read_text(encoding='utf-8')
rows = 0
def fix_row(m):
    global rows
    png = m.group(1) + '.png'
    if png in B_BY_FILE:
        rows += 1
        return f'| {m.group(1)}.puml | {m.group(2)} | B 文件{B_BY_FILE[png]} |'
    return m.group(0)
t = re.sub(r'^\| (B\d+_[^|]+?)\.puml \| (.+?) \| B 文件圖 [^|]+ \|$', fix_row, t, flags=re.M)
p.write_text(t, encoding='utf-8')
print('00 PlantUML 對照列（B）', rows)

edit('00_交付索引.md', [
    ('| B 軟體需求分析文件 | 01_Word文件/B-軟體需求分析文件.docx | 02_PDF預覽/B-軟體需求分析文件.pdf | 68 |',
     '| B 軟體需求分析文件 | 01_Word文件/B-軟體需求分析文件.docx | 02_PDF預覽/B-軟體需求分析文件.pdf | 84 |'),
    ('；圖片皆取自 03_PlantUML 之報告用圖 |\n',
     '；圖片皆取自 03_PlantUML 之報告用圖 |\n'
     '| 10 | B 文件核心使用案例之系統畫面截圖 | 08_系統畫面截圖/（5 張 PNG 與說明.md；B 圖 3-38、3-40、3-42、3-44、3-46） |\n'),
    ('並重建 B、D 文件（B 58、D 65 頁）。\n',
     '並重建 B、D 文件（B 58、D 65 頁）。\n'
     '- 2026-11-15 依使用者提供之課程範例，B 第 3.2.1～3.2.5 節 UC-01～UC-05 改為「■ 項目：內容」之敘述式，附系統畫面截圖（08_系統畫面截圖）與資料元素表；B10、B11、B50、B51、B52 之訊息編號改對應新主要流程。B 為 84 頁，其後圖號加 5；D、期中簡報之 B 圖號已同步更新。截圖擷取自使用者提供之系統（測試資料），擷取時未寫入任何資料。\n'),
])

edit('04_整編與驗證資料/02_文件修訂與驗證清單.md', [
    ('PDF 逐頁縮圖檢視（A 24、B 58、C 24、D 65、G 49 頁）', 'PDF 逐頁縮圖檢視（A 24、B 84、C 24、D 65、G 49 頁）'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n' + ROUND, encoding='utf-8')
print('02 ROUND appended')

edit('04_整編與驗證資料/03_待填與待確認事項.md', [
    ('| 17 | Windows 版 Word 之字型與版面 | 僅在 Mac 版 Word 16.114.4 更新與匯出 |\n',
     '| 17 | Windows 版 Word 之字型與版面 | 僅在 Mac 版 Word 16.114.4 更新與匯出 |\n'
     '| 20 | B 文件系統畫面截圖之時效 | 截圖擷取自 2026-11-15 之測試資料（使用者確認為假資料）；畫面或資料改版後須重新擷取。UC-02 截圖因視窗寬度，繳費儀表板之總堂數至分部通知欄位被固定之操作按鈕遮住，欄位說明見表 3-2 |\n'),
])

edit('05_G文件佐證/整編腳本/README.md', [
    ('| apply_reset_removal.py ',
     '| ucnarr.js                                     | 2026-11-15：B UC-01～UC-05 敘述式內容（主要／替代／例外流程、輔助說明、系統畫面、資料元素） |\n'
     '| apply_uc_narrative.py                         | 2026-11-15：docB.js 改用 ucnarr.js、D 第 3 章引用、B10／B11／B50／B51／B52 訊息編號對應新主要流程 |\n'
     '| update_records9.py                            | 2026-11-15：本輪交付索引、修訂清單、待確認事項與截圖說明之更新 |\n'
     '| apply_reset_removal.py '),
])

(DEL / '08_系統畫面截圖').mkdir(exist_ok=True)
(DEL / '08_系統畫面截圖/說明.md').write_text('''# 系統畫面截圖

B 文件第 3.2.1～3.2.5 節 UC-01～UC-05「■ 系統畫面」所用之截圖。

| 檔案 | B 文件圖號 | 畫面 | 操作路徑 |
|---|---|---|---|
| B_scr01_uc01_bill_form.png | 圖 3-38 | 新增繳費單 | 學生管理 → 學生查詢 → 繳費 → 新增繳費單 |
| B_scr02_uc02_payment_dashboard.png | 圖 3-40 | 學生繳費儀表板（篩選尚未繳費並勾選一筆） | 通知與警訊 → 繳費狀況查詢 |
| B_scr03_uc03_course_form.png | 圖 3-42 | 新增課程 | 課程管理 → 課程查詢 → 新增課程 |
| B_scr04_uc04_attendance.png | 圖 3-44 | 課程點名視窗 | 課程管理 → 課程查詢 → 點選課程 → 點名 |
| B_scr05_uc05_semester_transfer.png | 圖 3-46 | 學年轉換設定 | 系統設定 → 學年轉換設定 |

## 擷取方式

- 日期：2026-11-15。
- 環境：使用者本機以 npm start 執行之前端，連線使用者提供之後端，以總部帳號登入。
- 畫面大小：Chrome 檢視區 1440 × 1220，以 2 倍解析度擷取後縮為 1920 像素寬。
- 畫面資料為測試資料（使用者確認）。
- 擷取前隱藏開發用之「Dev Settings」浮動按鈕。側邊選單原為「主黨維護」之錯字，已於前端程式修正為「主檔維護」後再擷取。

## 未寫入任何資料

- 擷取時只瀏覽頁面與開啟視窗，未按「儲存」「列印收據」「確認執行」。
- UC-01、UC-03、UC-04 畫面中之欄位值為擷取前於畫面上輸入、未送出之示範值；UC-01 之學費與教材補充費為系統試算結果。
- UC-05 擷取時本年度已完成轉換，手動執行按鈕為停用狀態。

## 已知限制

UC-02 因視窗寬度，儀表板之總堂數至分部通知欄位被固定之操作按鈕遮住，欄位說明見 B 文件表 3-2。
''', encoding='utf-8')
print('08 說明.md written')
