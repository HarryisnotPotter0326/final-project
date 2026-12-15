# 更新內部紀錄（2026-11-18）：C 圖 2-2（C07）修正後之交付索引、修訂清單與腳本說明
# 用法：python3 -I update_records16.py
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


S = ('C 圖 2-2（C07 子系統切割與現成軟體架構圖）修正：應用層標題原寫「依使用案例圖之 7 個套件切割」、C 第 2.1 節說明引用「B 文件第 3.1.1 節使用案例圖總覽之 7 個套件」，'
     '但 B 使用案例圖已改為單張總覽且無第 3.1.1 節，改為「依 B 文件之 7 個功能模組（Epic 1～7）切割」，並以子套件「業務子系統」包住 1.0～7.0；'
     '原只由 5.0 連到 Spring Data JPA（易誤解為只有課程管理使用 JPA；實際 29 個模組之 Repository 皆經 JPA）、只由 2.0 連到 Redis 且與 JPA→PostgreSQL 交叉，'
     '改為由整個業務子系統連出（標示「各子系統之 Repository」「主檔與權限快取、Token」），版面已無交叉線。C 第 2.1 節說明同步修改並補一句 JPA 與 Redis 之用途。')
edit('00_交付索引.md', [
    ('B 仍為 75 頁，圖表編號不變。\n', 'B 仍為 75 頁，圖表編號不變。\n- 2026-11-18（C 圖 2-2）' + S + 'C 仍為 24 頁。\n'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n2026-11-18（C 圖 2-2）：' + S
             + '與前一版逐行比對，差異僅第 2.1 節一段文字與該圖；C 24 頁。一致性檢核失敗 0 項，機密掃描 0 筆。\n', encoding='utf-8')
print('02 ROUND appended')
edit('05_G文件佐證/整編腳本/README.md', [
    ('| patch_swim3.py ',
     '| patch_c07.py                                  | 2026-11-18：C 圖 2-2 改依 7 個功能模組切割後，修改 docC.js 第 2.1 節說明 |\n'
     '| update_records16.py                           | 2026-11-18：C 圖 2-2 修正後之交付索引、修訂清單更新 |\n'
     '| patch_swim3.py '),
])
