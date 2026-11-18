# 更新內部紀錄（2026-11-18）：泳道圖納入全部 18 個使用案例（新增階段 0 系統設定、UC-13、UC-17），B 第 3.3 節與各使用案例之商業流程編號同步
# 用法：python3 -I update_records22.py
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


S = ('依使用者決定，泳道圖（B04）納入全部 18 個使用案例：新增「階段 0　系統設定」（總部管理者：登入後維護分部與學費設定 UC-06、UC-09，建立助理帳號 UC-07，設定加薪規則 UC-11；'
     '行政人員：登入並查看首頁統計 UC-06、UC-18，維護學校、科目與年級 UC-08），於「建立課程與出席紀錄」後新增「於學生課表確認課程」（UC-13），'
     '於「通知分部繳費」後新增「查看分部繳費通知」（UC-17）；列高由 74 改為 66。B 第 3.3 節改為六個階段，各泳道之步驟加註使用案例編號，'
     'UC-06、07、08、09、11、13、17、18 之「商業流程編號」由「未列於泳道圖」改為對應之泳道活動，UC-15 另加「查詢未繳費或即將到期之繳費單」。')
edit('00_交付索引.md', [
    ('| 02_PDF預覽/B-軟體需求分析文件.pdf | 114 |', '| 02_PDF預覽/B-軟體需求分析文件.pdf | 115 |'),
    ('兩處已同步回 docD.js，重建後與使用者之檔案逐行比對無差異；D 為 90 頁，PDF 預覽隨之更新。\n',
     '兩處已同步回 docD.js，重建後與使用者之檔案逐行比對無差異；D 為 90 頁，PDF 預覽隨之更新。\n- 2026-11-18（泳道圖納入全部使用案例）' + S + 'B 為 115 頁，圖表編號不變。\n'),
])
edit('04_整編與驗證資料/02_文件修訂與驗證清單.md', [
    ('PDF 逐頁縮圖檢視（A 20、B 114、C 24、D 90、G 49 頁）', 'PDF 逐頁縮圖檢視（A 20、B 115、C 24、D 90、G 49 頁）'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n2026-11-18（泳道圖納入全部使用案例）：' + S
             + 'B 與前一版逐行比對，差異僅上述第 3.3 節與商業流程編號；B 為 115 頁，圖表編號不變，D 不需重建。一致性檢核失敗 0 項，機密掃描 0 筆。\n', encoding='utf-8')
print('02 ROUND appended')
edit('05_G文件佐證/整編腳本/README.md', [
    ('，泳道圖各活動標示使用案例編號', '，泳道圖各活動標示使用案例編號並納入全部 18 個使用案例（含階段 0 系統設定）'),
    ('| update_records21.py ',
     '| update_records22.py                           | 2026-11-18：泳道圖納入全部使用案例後之交付索引與修訂清單更新 |\n'
     '| update_records21.py '),
])
