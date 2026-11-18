# 更新內部紀錄（2026-11-18）：刪除 B 第 1.4 節詞彙表與第 1.5 節識別碼規則後之交付索引、對照索引、修訂清單與腳本說明
# 用法：python3 -I update_records17.py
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


S = ('依使用者要求刪除 B 第 1.4 節詞彙表（原表 1-2）與第 1.5 節識別碼規則與新舊對照（原表 1-3）；'
     '同步修改 B 第 1 章前言（不再提共用詞彙）、刪除 B 附錄 A「（範本無）詞彙表、識別碼」列，A 第 1.1 節「功能與需求編號以 B 文件之識別碼規則為準」改為「與 B 文件一致」。')
edit('00_交付索引.md', [
    ('| 02_PDF預覽/B-軟體需求分析文件.pdf | 75 |', '| 02_PDF預覽/B-軟體需求分析文件.pdf | 74 |'),
    ('C 仍為 24 頁。\n', 'C 仍為 24 頁。\n- 2026-11-18（B 詞彙表與識別碼）' + S + 'B 為 74 頁，第 1 章只剩表 1-1，其餘圖表編號不變。\n'),
])
edit('04_整編與驗證資料/01_範本章節對照與追溯索引.md', [
    ('## 三、共用詞彙與識別碼規則\n', '## 三、使用者角色與需求清單\n'),
    ('| 專案共用詞彙（16 條） | B 文件表 1-2 |\n| 識別碼規則與新舊對照（FR、UC、NFR、TC 等） | B 文件表 1-3 |\n', ''),
])
edit('04_整編與驗證資料/02_文件修訂與驗證清單.md', [
    ('PDF 逐頁縮圖檢視（A 20、B 75、C 24、D 74、G 49 頁）', 'PDF 逐頁縮圖檢視（A 20、B 74、C 24、D 74、G 49 頁）'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n2026-11-18（刪除 B 詞彙表與識別碼規則）：' + S
             + '與前一版逐行比對，差異僅上述內容；A 20 頁、B 74 頁。C、D 未引用這兩節，不需重建。一致性檢核失敗 0 項，機密掃描 0 筆。\n', encoding='utf-8')
print('02 ROUND appended')
edit('05_G文件佐證/整編腳本/README.md', [
    ('| patch_c07.py ',
     '| patch_gloss.py                                | 2026-11-18：刪除 B 第 1.4 節詞彙表與第 1.5 節識別碼規則並修正引用處（docA.js、docB.js） |\n'
     '| update_records17.py                           | 2026-11-18：刪除 B 詞彙表與識別碼規則後之交付索引、對照索引、修訂清單更新 |\n'
     '| patch_c07.py '),
])
