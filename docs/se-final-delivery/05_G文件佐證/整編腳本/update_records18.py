# 更新內部紀錄（2026-11-18）：使用案例圖（B01 總覽與 UC-01～UC-05）改為依 7 個功能模組分組後之交付索引、修訂清單與腳本說明
# 用法：python3 -I update_records18.py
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


S = ('依使用者要求將使用案例圖改為依 7 個功能模組分組：B 圖 3-1（B01 使用案例圖總覽）之使用案例、角色連線與 include／extend 不變，'
     '加上「1.0 帳號與權限模組」～「7.0 首頁與系統設定模組」7 個模組框（名稱同 B 表 2-8 之模組欄）；'
     'UC-01～UC-05 之使用案例圖（B45～B49）加上所屬模組框（UC-01、UC-02 為 4.0 學生與繳費模組，UC-03、UC-04 為 5.0 課程管理模組，'
     'UC-05 為 7.0 首頁與系統設定模組）；B 第 3.1 節說明補充「使用案例依表 2-8 之 7 個功能模組分組，與 C 文件之子系統切割一致」，'
     '第 3.2 節前言改為「呈現其角色、所屬功能模組與相關之使用案例」。')
edit('00_交付索引.md', [
    ('B 為 74 頁，第 1 章只剩表 1-1，其餘圖表編號不變。\n',
     'B 為 74 頁，第 1 章只剩表 1-1，其餘圖表編號不變。\n- 2026-11-18（使用案例圖依模組分組）' + S
     + 'B 仍為 74 頁，圖表編號不變；產生腳本 gen_usecase_swimlane.py 同步更新。\n'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n2026-11-18（使用案例圖依模組分組）：' + S
             + '與前一版逐行比對，文字差異僅上述兩段；各標題與圖表題注之頁碼除「3.2 核心使用案例規格」由第 12 頁移至第 13 頁外皆不變，B 仍為 74 頁。'
             'A、C、D、G 未使用這些圖，不需重建。一致性檢核失敗 0 項，機密掃描 0 筆。\n', encoding='utf-8')
print('02 ROUND appended')
edit('05_G文件佐證/整編腳本/README.md', [
    ('2026-11-17：產生 B01 使用案例圖總覽與 B04 泳道圖（SVG），及 UC-01～UC-05 使用案例圖之 PlantUML 原始碼',
     '2026-11-17：產生 B01 使用案例圖總覽與 B04 泳道圖（SVG），及 UC-01～UC-05 使用案例圖之 PlantUML 原始碼；2026-11-18 起使用案例圖依 7 個功能模組分組'),
    ('| patch_gloss.py ',
     '| patch_ucmod.py                                | 2026-11-18：使用案例圖總覽與 UC-01～UC-05 使用案例圖改為依 7 個功能模組分組（gen_usecase_swimlane.py） |\n'
     '| update_records18.py                           | 2026-11-18：使用案例圖依模組分組後之交付索引、修訂清單更新 |\n'
     '| patch_gloss.py '),
])
