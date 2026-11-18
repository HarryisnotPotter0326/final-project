# 更新內部紀錄（2026-11-18 最終修改）：刪除 A 第 4 章與附錄 A、B 附錄 A／B、C 附錄 A、D 附錄 A／B；D 第 5 章改為設計方法；B 泳道圖區分業務規則與註記
# 用法：python3 -I update_records23.py <labels.json>
import json, pathlib, sys
DEL = pathlib.Path('/Users/mai0326/Angular_Project/向品補習班/FinalProject/docs/se-final-delivery')
labels = json.load(open(sys.argv[1], encoding='utf-8'))


def edit(rel, pairs):
    p = DEL / rel; t = p.read_text(encoding='utf-8')
    for old, new in pairs:
        n = t.count(old)
        if n != 1:
            raise SystemExit(f'{rel}: 預期 1 次，實際 {n} 次：{old[:50]}')
        t = t.replace(old, new)
    p.write_text(t, encoding='utf-8'); print(rel, len(pairs))


png_dir = DEL / '03_PlantUML/png'
rows = []
for key, v in labels.items():
    f = v.get('file')
    if not f or not (png_dir / f).exists():
        continue
    stem = f[:-4]
    src = f'{stem}.svg（產生腳本 05_G文件佐證/整編腳本/gen_usecase_swimlane.py）' if stem in ('B01_usecase_overview', 'B04_swimlane_business_flow') else f'{stem}.puml'
    rows.append((stem, src, v['caption'], f"{key.split(':')[0]} 文件{v['label']}"))
rows.sort(key=lambda r: r[0])
p = DEL / '00_交付索引.md'; t = p.read_text(encoding='utf-8')
i = t.index('## 四、PlantUML 圖形與文件圖號對照'); j = t.index('## 五、使用前須知')
t = t[:i] + '## 四、PlantUML 圖形與文件圖號對照\n\n| 原始檔 | 圖名 | 使用位置 |\n|---|---|---|\n' + '\n'.join(f'| {s} | {c} | {u} |' for _, s, c, u in rows) + '\n\n' + t[j:]
p.write_text(t, encoding='utf-8'); print('00 table rows', len(rows))

S = ('依使用者要求：A 刪除第 4 章「組織、限制與部署規劃」與附錄 A（第 1.1 節文件目的同步刪去「專案限制與部署規劃」）；B 刪除附錄 A（範本章節對照表）與附錄 B（跨文件追溯矩陣）；'
     'C 刪除附錄 A；D 刪除附錄 A 與附錄 B（循序圖方法與原始碼對照表），第 3.1 節移除對附錄 B 之引用。'
     'D 第 5 章由「設計層次與設計模式」改為「設計方法」，只寫本系統採用者：5.1 Controller、Service、Repository 三層架構（職責表；Controller 實為 31 個，原文 32 個含 GlobalExceptionHandler，已更正）、'
     '5.2 BCE 物件分類（邊界、控制、領域物件與三層架構之關係）、5.3 採用之設計模式（保留原表與角色類別圖 D41，刪除對應已移除變更情境之欄）、'
     '5.4 非功能需求之細部設計（A 表 2-8 之 NFR-01、03～06、08～14 逐條對應類別與方法；NFR-02、07、15、16 屬測試與部署見 C 第 2 章）；刪除設計層次判定、變更情境、耦合度實驗、舊 J2EE 對照、未採用模式與重構候選，'
     'D37 註記與 UC-17 責任指派之「重構候選第 5 項」改為「三層架構之例外」。'
     'B 泳道圖之橢圓分為業務規則（實線、淡黃底）與註記（虛線），原「含手動開立與自動開立之繳費單」標為註記，另補「即將到期＝繳費期限 3 天內」「須先通知分部才可標記已通知家長」「每年度只能成功執行一次」三條業務規則；'
     'B 第 3.3 節新增「業務規則與註記」一節與對照表。')
edit('00_交付索引.md', [
    ('| 02_PDF預覽/A-軟體專案管理規劃文件.pdf | 20 |', '| 02_PDF預覽/A-軟體專案管理規劃文件.pdf | 16 |'),
    ('| 02_PDF預覽/B-軟體需求分析文件.pdf | 115 |', '| 02_PDF預覽/B-軟體需求分析文件.pdf | 111 |'),
    ('| 02_PDF預覽/C-軟體設計文件.pdf | 24 |', '| 02_PDF預覽/C-軟體設計文件.pdf | 23 |'),
    ('| 02_PDF預覽/D-物件設計文件.pdf | 90 |', '| 02_PDF預覽/D-物件設計文件.pdf | 84 |'),
    ('B 為 115 頁，圖表編號不變。\n', 'B 為 115 頁，圖表編號不變。\n- 2026-11-18（最終修改）' + S + 'A 16 頁、B 111 頁、C 23 頁、D 84 頁。\n'),
])
p = DEL / '04_整編與驗證資料/01_範本章節對照與追溯索引.md'; t = p.read_text(encoding='utf-8')
i = t.index('## 一、'); j = t.index('## 二、')
t = t[:i] + ('## 一、範本章節對照清單\n\nA～D 文件之「範本章節對照表」附錄已於 2026-11-18 依使用者要求自文件刪除（建置腳本之修改紀錄見 05_G文件佐證/整編腳本）；'
             'G 文件仍保留附錄 E 表 E-1。範本來源：docs/se_teacher_answer（學長姐 G2 組 A～G PDF）。\n\n') + t[j:]
p.write_text(t, encoding='utf-8')
edit('04_整編與驗證資料/01_範本章節對照與追溯索引.md', [
    ('| B 文件附錄 B 表 B-1 |', '| B 文件附錄 B 已於 2026-11-18 刪除；功能需求與使用案例、細部循序圖之對照見 D 文件表 4-1 |'),
    ('| 循序圖訊息 → 原始碼宣告行（46 個方法） | D 文件附錄 B 表 B-1 |', '| 循序圖訊息 → 原始碼 | D 文件附錄 B 已於 2026-11-18 刪除；各訊息方法定義於接收類別之檢查見一致性檢核 C9 |'),
])
edit('04_整編與驗證資料/02_文件修訂與驗證清單.md', [
    ('PDF 逐頁縮圖檢視（A 20、B 115、C 24、D 90、G 49 頁）', 'PDF 逐頁縮圖檢視（A 16、B 111、C 23、D 84、G 49 頁）'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n2026-11-18（最終修改）：' + S
             + '重建前確認 A～D 之交付檔與上次建置相同；重建後 Word 交互參照失效 0，一致性檢核失敗 0 項，機密掃描 0 筆。G 未變動。\n', encoding='utf-8')
print('02 ROUND appended')
edit('05_G文件佐證/整編腳本/README.md', [
    ('| update_records22.py ',
     '| patch_final.py                                | 2026-11-18：刪除 A～D 之附錄與 A 第 4 章、D 第 5 章改為設計方法、泳道圖區分業務規則與註記 |\n'
     '| update_records23.py                           | 2026-11-18：最終修改後之交付索引、對照索引與修訂清單更新 |\n'
     '| update_records22.py '),
])
