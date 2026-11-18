# 更新內部紀錄（2026-11-18）：D 全部 33 張細部循序圖改為 BCE 標示（邊界、控制、領域物件）後之交付索引、對照索引、修訂清單與腳本說明
# 用法：python3 -I update_records19.py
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


S = ('依使用者要求，D 全部 33 張細部循序圖（D09a～D40）改為依 BCE 分類標示之版本：前端畫面元件、後端 Controller、排程器、JwtAuthenticationFilter 與 GlobalExceptionHandler 標為 «boundary»；'
     'Service、權限切面與前端路由守衛（含 FrontendAccessService）標為 «control»；每張圖加入該流程實際讀寫之領域物件（JPA 實體）生命線，標為 «entity»，'
     '例如 UC-01 之 :Bill 由 billMapper.toEntity 建立後依序 setStudent、setTuitionFeeVersionId、replaceItems、setTotalFee，儲存時由 JPA 呼叫 prePersistBillDefaults，'
     'UC-04 之 :Course、:CourseAttend 與 :StudentClassBalanceLedger；前端 API 服務、Repository、Mapper、JwtUtils 等技術元件維持不標類別。每則新增訊息皆依原始碼核對。'
     'D 第 3.1 節補充 BCE 圖示說明（並註明此為物件角色之分類，設計層次判定見第 5.2 節），第 4 章前言補充「依 BCE 分類以圖示區分」，'
     '附錄 B 表 B-1 新增 Bill.replaceItems、Bill.prePersistBillDefaults 兩列（共 46 個方法），表註說明 Lombok 產生之 getter／setter 不另列。'
     '一致性檢核 C9 改為可辨識 boundary／control／entity 宣告，並以欄位宣告確認 Lombok @Getter／@Setter 產生之方法（含父類別與同一行之欄位註記）。')
edit('00_交付索引.md', [
    ('產生腳本 gen_usecase_swimlane.py 同步更新。\n',
     '產生腳本 gen_usecase_swimlane.py 同步更新。\n- 2026-11-18（細部循序圖 BCE 標示）' + S
     + 'D 仍為 74 頁，圖表編號與頁面位置不變。\n'),
])
edit('04_整編與驗證資料/01_範本章節對照與追溯索引.md', [
    ('| 循序圖訊息 → 原始碼宣告行（44 個方法） |', '| 循序圖訊息 → 原始碼宣告行（46 個方法） |'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n2026-11-18（細部循序圖 BCE 標示）：' + S
             + '與前一版逐行比對，文字差異僅上述三處說明與附錄 B 兩列；各標題與圖表題注之頁碼皆不變，D 仍為 74 頁。C9 檢查 33 張細部循序圖、567 個訊息方法（原 406 個），不一致 0；'
             'A、B、C、G 未使用這些圖，不需重建（B 之系統循序圖共用 _seq_style.iuml，但未使用 boundary／control／entity，外觀不變）。一致性檢核失敗 0 項，機密掃描 0 筆。\n', encoding='utf-8')
print('02 ROUND appended')
edit('05_G文件佐證/整編腳本/README.md', [
    ('| check_consistency.py                          | 一致性檢核 C1～C9（C9：循序圖方法屬於接收端類別；',
     '| check_consistency.py                          | 一致性檢核 C1～C9（C9：循序圖方法屬於接收端類別，2026-11-18 起可辨識 boundary／control／entity 與 Lombok 產生之 getter／setter；'),
    ('| patch_ucmod.py ',
     '| bce_convert.py                                | 2026-11-18：細部循序圖之參與者改為 boundary／control 並插入 entity 訊息之轉換函式；各圖修改後之內容以 03_PlantUML/src 為準 |\n'
     '| update_records19.py                           | 2026-11-18：細部循序圖 BCE 標示後之交付索引、對照索引、修訂清單更新 |\n'
     '| patch_ucmod.py '),
])
