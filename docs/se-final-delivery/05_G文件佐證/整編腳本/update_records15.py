# 更新內部紀錄（2026-11-18）：泳道圖階段 4 改為「繳費追蹤與通知」後之交付索引、修訂清單與腳本說明
# 用法：python3 -I update_records15.py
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


S = ('泳道圖（B04）依使用者確認之改法調整：「通知分部繳費」原直接接在「自動開立續費繳費單」之後，易誤解為只有自動開立之繳費單需要通知；'
     '經查程式，總部投遞分部通知（BillDepartmentNotificationService.deliver）只檢查總部身分與分部範圍，適用所有繳費單，自動開單排程亦不會觸發通知。'
     '故階段 4 改名為「繳費追蹤與通知」，於總部管理者泳道新增「查詢未繳費或即將到期之繳費單」並加註「含手動開立與自動開立之繳費單」；'
     '「通知分部 → 通知家長」之順序為程式強制（FR-6.2），予以保留。B 第 3.3 節說明同步修改（階段名稱、3.3.1 第 6 點、3.3.3 第 2 點、3.3.4 第 1、2 點、3.3.5 第 1 點）。')

edit('00_交付索引.md', [
    ('頁數不變（A 20、B 75、C 24、D 74），圖表編號不變。\n',
     '頁數不變（A 20、B 75、C 24、D 74），圖表編號不變。\n- 2026-11-18（泳道圖）' + S + 'B 仍為 75 頁，圖表編號不變。\n'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n2026-11-18（泳道圖階段 4）：' + S
             + '與前一版逐行比對，差異僅上述 5 處文字與泳道圖；B 75 頁。一致性檢核失敗 0 項，機密掃描 0 筆。\n', encoding='utf-8')
print('02 ROUND appended')
edit('05_G文件佐證/整編腳本/README.md', [
    ('| patch_req2.py ',
     '| patch_swim3.py                                | 2026-11-18：泳道圖階段 4 改為「繳費追蹤與通知」後，修改 docB.js 第 3.3 節說明 |\n'
     '| update_records15.py                           | 2026-11-18：泳道圖階段 4 調整後之交付索引、修訂清單更新 |\n'
     '| patch_req2.py '),
])
