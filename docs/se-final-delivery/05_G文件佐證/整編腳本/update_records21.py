# 更新內部紀錄（2026-11-18）：泳道圖加上使用案例編號；D 改用使用者於 Word 修改後之版本（刪除表 5-1「簡報之特徵」欄與耦合度實驗段首），已同步回 docD.js
# 用法：python3 -I update_records21.py
import pathlib
DEL = pathlib.Path('/Users/mai0326/Angular_Project/向品補習班/FinalProject/docs/se-final-delivery')


def edit(rel, pairs):
    p = DEL / rel; t = p.read_text(encoding='utf-8')
    for old, new in pairs:
        n = t.count(old)
        if n != 1:
            raise SystemExit(f'{rel}: 預期 1 次，實際 {n} 次：{old[:50]}')
        t = t.replace(old, new)
    p.write_text(t, encoding='utf-8'); print(rel, len(pairs))


S = ('依老師要求於泳道圖（B04，B 文件第 3.3 節）各活動右上角標示所屬之使用案例編號（建立學生與老師資料 UC-12、UC-10；建立課表模板並安排課程 UC-14；'
     '開立繳費單與試算學費 UC-01；收款與標記已繳費 UC-02；新增課程與建立課程 UC-03；先開立繳費單並完成收款 UC-01、UC-02；點名與扣除時數 UC-04；'
     '查詢未繳費或即將到期之繳費單 UC-15；通知分部繳費 UC-16；通知家長 UC-15；學年轉換 UC-05），系統排程之自動開單（FR-7.3）不屬於任何使用案例故不標示；'
     'B 第 3.3 節說明補充一句。另 D 改用使用者於 Word 修改後之版本：刪除設計層次判定表之「簡報之特徵」欄，並刪除耦合度實驗段首之「依簡報第 65 頁之耦合度實驗，」，'
     '兩處已同步回 docD.js，重建後與使用者之檔案逐行比對無差異；D 為 90 頁，PDF 預覽隨之更新。')
edit('00_交付索引.md', [
    ('| 02_PDF預覽/D-物件設計文件.pdf | 91 |', '| 02_PDF預覽/D-物件設計文件.pdf | 90 |'),
    ('B 為 114 頁、D 為 91 頁。交付時 D-物件設計文件.docx 正於 Word 開啟，新版暫存為 01_Word文件/D-物件設計文件_新版.docx，原檔維持開啟時之內容；關閉 Word 後以新版取代。\n',
     'B 為 114 頁、D 為 91 頁（D 之新版由使用者於 Word 中換上）。\n- 2026-11-18（泳道圖使用案例編號）' + S + '\n'),
])
edit('04_整編與驗證資料/02_文件修訂與驗證清單.md', [
    ('PDF 逐頁縮圖檢視（A 20、B 114、C 24、D 91、G 49 頁）', 'PDF 逐頁縮圖檢視（A 20、B 114、C 24、D 90、G 49 頁）'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n2026-11-18（泳道圖使用案例編號）：' + S
             + 'B 與前一版逐行比對，差異僅第 3.3 節之一句說明，B 仍為 114 頁。一致性檢核失敗 0 項，機密掃描 0 筆。\n', encoding='utf-8')
print('02 ROUND appended')
edit('05_G文件佐證/整編腳本/README.md', [
    ('；2026-11-18 起使用案例圖依 7 個功能模組分組', '；2026-11-18 起使用案例圖依 7 個功能模組分組，泳道圖各活動標示使用案例編號'),
    ('| ucmore.js ',
     '| update_records21.py                           | 2026-11-18：泳道圖加上使用案例編號、D 同步使用者於 Word 之修改後之交付索引與修訂清單更新 |\n'
     '| ucmore.js '),
])
