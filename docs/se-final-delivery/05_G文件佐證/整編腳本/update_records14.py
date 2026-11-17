# 更新內部紀錄（2026-11-18 第二輪）：A～D 交叉檢核 8 項問題修正後之交付索引、修訂清單與待確認事項
# 用法：python3 -I update_records14.py
import pathlib

DEL = pathlib.Path('/Users/mai0326/Angular_Project/向品補習班/FinalProject/docs/se-final-delivery')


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


SUMMARY = ('修正 A～D 交叉檢核發現之 8 項問題：B 附錄 B 追溯矩陣之「C 2.3.x」改為 C 第 2.1.x 節；B 表 1-3 TC-nn 之使用文件改為「追溯矩陣」；'
           'A 第 2.1 節流程順序改為「建檔 → 開單 → 收款確認 → 排課 → 點名 → 通知 → 學年轉換」；'
           'US-1.3、1.4、5.7、7.3、7.4 之 As a 與 B 表 2-8 主要角色改為行政人員或總部管理者（自動作業註明由系統排程執行），B 第 3.2.7 節次要角色改為「系統（含系統排程）」；'
           'Tailscale 統一為已建置（前端開發環境之代理已經 Tailscale 內部網址連線後端），NAS 備份仍為部署規劃（B 第 1.3.2 節、B 詞彙表、C 表 2-4、2-5、2-6、D 第 1.2.2 節）；'
           'UC-03 名稱統一為「新增課程」（B01 使用案例圖總覽與 B47 改圖，B、D 之標題與題注隨之更新）；D 第 4.2 節改為白話敘述；D 表 4-1 刪除使用案例圖欄。')

edit('00_交付索引.md', [
    ('| B11_ssd_uc03_create_course.puml | UC-03 新增課程（排課額度檢查）系統循序圖 |', '| B11_ssd_uc03_create_course.puml | UC-03 新增課程系統循序圖 |'),
    ('| B47_ucc_uc03.puml | UC-03 新增課程（排課額度檢查）使用案例圖 |', '| B47_ucc_uc03.puml | UC-03 新增課程使用案例圖 |'),
    ('A 為 20 頁、B 為 75 頁、D 為 74 頁；圖號不變，A 表 2-9～2-11 刪除。\n',
     'A 為 20 頁、B 為 75 頁、D 為 74 頁；圖號不變，A 表 2-9～2-11 刪除。\n- 2026-11-18（第二輪）' + SUMMARY + '頁數不變（A 20、B 75、C 24、D 74），圖表編號不變。\n'),
])

p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n'
             + '2026-11-18（交叉檢核問題修正）：依使用者「請你都修正」，' + SUMMARY
             + 'A、B、C、D 重建；與前一版逐行比對，差異僅上述內容；B01 與 B47 只改使用案例名稱，其餘圖形內容不變。'
             '一致性檢核失敗 0 項（C8 原始檔 71、C9 406 個方法），機密掃描 0 筆。\n', encoding='utf-8')
print('02 ROUND appended')

p = DEL / '04_整編與驗證資料/03_待填與待確認事項.md'
t = p.read_text(encoding='utf-8')
old = '| 22 | A～D 交叉檢核（2026-11-18）發現、待使用者確認之事項 | '
assert t.count(old) == 1
t = t.replace(old, '| 22 | A～D 交叉檢核（2026-11-18）發現之事項 | 已處理（2026-11-18，使用者：「請你都修正」，見 02 清單）：')
p.write_text(t, encoding='utf-8')
print('03 row 22 closed')

edit('05_G文件佐證/整編腳本/README.md', [
    ('| update_records13.py ',
     '| patch_req2.py                                 | 2026-11-18：修正 A～D 交叉檢核發現之 8 項問題（docA～docD、common.js、gen_usecase_swimlane.py） |\n'
     '| update_records14.py                           | 2026-11-18：第二輪修正後之交付索引、修訂清單與待確認事項更新 |\n'
     '| update_records13.py '),
])
