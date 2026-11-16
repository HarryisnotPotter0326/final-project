# 更新內部紀錄（2026-11-16）：D 新增第 5 章「設計層次與設計模式」（依老師〈AI 時代的細部設計〉簡報第 1、3、6 部分）
# 用法：python3 -I update_records10.py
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


ROUND = ('2026-11-16（設計層次與設計模式）：依使用者要求，照老師〈AI 時代的細部設計〉簡報（docs/project-management/89_W567_細部設計_AI時代補充.pptx）第 1、3、6 部分之架構，'
         '於 D 新增第 5 章「設計層次與設計模式」：5.1 設計方法（解耦與內聚之操作型定義，只用簡報第 5 頁所列課上教過之 pattern）；'
         '5.2 設計層次判定（表 5-1，依五層特徵對照，判定為層次 3，與 C 第 2.2 節一致）與變更情境 C1a～C6（表 5-2，仿簡報第 10、16 頁）；'
         '5.3 耦合度實驗（表 5-3，以 2026-11-04 繳費單三條規則、2026-11-09 未登入回 401、2026-11-11 BCrypt 三次實際變更之提交修改檔統計，不含測試檔）；'
         '5.4 採用之設計模式（表 5-4：Controller、Expert（部分）、Proxy（Guard、Cache）、Template Method、Strategy；新增 PlantUML D41 設計模式角色類別圖，圖 5-1）；'
         '5.5 舊 J2EE pattern 對照（表 5-5，對應簡報第 101 頁）；5.6 未採用之設計模式與理由（表 5-6，依簡報第 104 頁）；5.7 重構候選（表 5-7，皆未實作）。'
         '數量皆依原始碼統計：Controller 32、Repository 38（其中 Specification 19）、Entity 41、使用 @Transactional 之類別 36、@RequirePermission 186 處（29 個 Controller）、'
         '@DeptRequire 12 個 Controller、MapStruct Mapper 24、DTO 117、前端 API 服務 14、測試檔 22（Mockito 17）、原生 SQL 6 段（4 個 Repository）、含原生 SQL 之 Liquibase 變更檔 19。'
         '查核時發現多師折扣（每多一位 100 元）、月數折扣率（滿 3 個月 95 折、滿 6 個月 9 折）與教材補充費（每月 200 元）為 BillService 之常數、BillController 直接查詢 UserRepository、'
         'BillService.create 與 createSystemBill 重複相同之步驟順序，皆列為重構候選，程式未修改。A 交付項目表之 D 內容、C 表 2-5 之證據欄同步補上第 5 章，D 附錄 A 新增一列；'
         '與交付版逐行比對，A、C 僅上述兩處差異。A 24、C 24、D 73 頁；第 5 章起之圖表編號為新增，既有圖表編號均未改變。'
         '使用者於 2026-11-16 在 Word 中刪除 B 第 3.2.1～3.2.5 節之「■ 填表人」，已同步至 docB.js（不再輸出），B 未重建。'
         '一致性檢核失敗 0 項（C8 原始檔 108、C9 406 個方法一致），機密掃描 437 個檔案 0 筆。\n')

edit('00_交付索引.md', [
    ('| D 物件設計文件 | 01_Word文件/D-物件設計文件.docx | 02_PDF預覽/D-物件設計文件.pdf | 65 |',
     '| D 物件設計文件 | 01_Word文件/D-物件設計文件.docx | 02_PDF預覽/D-物件設計文件.pdf | 73 |'),
    ('| D40_seq_fr74_semester_auto.puml | FR-7.4 學年轉換自動執行細部循序圖 | D 文件圖 4-27 |\n',
     '| D40_seq_fr74_semester_auto.puml | FR-7.4 學年轉換自動執行細部循序圖 | D 文件圖 4-27 |\n'
     '| D41_class_design_patterns.puml | 設計模式角色類別圖 | D 文件圖 5-1 |\n'),
    ('截圖擷取自使用者提供之系統（測試資料），擷取時未寫入任何資料。\n',
     '截圖擷取自使用者提供之系統（測試資料），擷取時未寫入任何資料。\n'
     '- 2026-11-16 依老師〈AI 時代的細部設計〉簡報之架構，D 新增第 5 章「設計層次與設計模式」（表 5-1～5-7、圖 5-1，PlantUML D41）；D 為 73 頁，A、C 各補一處對第 5 章之說明。重構候選（表 5-7）皆未實作，程式未修改。\n'),
])

edit('04_整編與驗證資料/02_文件修訂與驗證清單.md', [
    ('PDF 逐頁縮圖檢視（A 24、B 84、C 24、D 65、G 49 頁）', 'PDF 逐頁縮圖檢視（A 24、B 84、C 24、D 73、G 49 頁）'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n' + ROUND, encoding='utf-8')
print('02 ROUND appended')

edit('04_整編與驗證資料/03_待填與待確認事項.md', [
    ('欄位說明見表 3-2 |\n',
     '欄位說明見表 3-2 |\n'
     '| 21 | D 表 5-7 重構候選是否實作 | 5 項皆未實作；第 1～4 項涉及金額與開單流程，實作前須先補特徵測試；第 4 項（折扣與補充費改為主檔設定）需使用者確認業務上是否會調整 |\n'),
])

edit('05_G文件佐證/整編腳本/README.md', [
    ('| update_records9.py ',
     '| update_records10.py                           | 2026-11-16：D 第 5 章（設計層次與設計模式）之交付索引、修訂清單與待確認事項更新 |\n'
     '| update_records9.py '),
])
