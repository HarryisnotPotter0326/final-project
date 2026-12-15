# 更新內部紀錄（2026-11-18）：使用案例擴充為 UC-01～UC-18（B 規格、使用案例圖、系統循序圖、系統畫面；D 第 3 章情境表與細部設計、第 4 章改為共用機制與系統排程）
# 用法：python3 -I update_records20.py <labels.json>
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


# 一、第四節圖號對照表：依建置後之 labels.json 重產
png_dir = DEL / '03_PlantUML/png'
rows = []
for key, v in labels.items():
    f = v.get('file')
    if not f or not (png_dir / f).exists():
        continue
    doc = key.split(':')[0]
    stem = f[:-4]
    src = f'{stem}.svg（產生腳本 05_G文件佐證/整編腳本/gen_usecase_swimlane.py）' if stem in ('B01_usecase_overview', 'B04_swimlane_business_flow') else f'{stem}.puml'
    rows.append((stem, src, v['caption'], f"{doc} 文件{v['label']}"))
rows.sort(key=lambda r: r[0])
table = '| 原始檔 | 圖名 | 使用位置 |\n|---|---|---|\n' + '\n'.join(f'| {s} | {c} | {u} |' for _, s, c, u in rows) + '\n'
p = DEL / '00_交付索引.md'; t = p.read_text(encoding='utf-8')
i = t.index('## 四、PlantUML 圖形與文件圖號對照'); j = t.index('## 五、使用前須知')
t = t[:i] + '## 四、PlantUML 圖形與文件圖號對照\n\n' + table + '\n' + t[j:]
p.write_text(t, encoding='utf-8'); print('00 table rows', len(rows))

S = ('依老師要求，使用案例圖總覽中與角色直接連線之使用案例皆須有規格、系統循序圖與細部設計：保留核心 UC-01～UC-05，新增 UC-06～UC-18'
     '（登入與登出、管理助理帳號、維護學校科目與年級、維護分部與學費設定、管理老師與試算時薪、設定加薪規則、管理學生、查看學生課表、管理課表模板並產生課程、'
     '查詢繳費狀況並通知家長、通知分部繳費、查看分部繳費通知、查看營運統計），其中「查看學生課表」（FR-4.2）與「查看分部繳費通知」（FR-6.4）為原總覽圖遺漏而補入。'
     'B 文件：第 3.2 節改為 18 個使用案例之敘述式規格（各附使用案例圖 B45～B49、B59～B71，系統畫面 B_scr01～B_scr18 與資料元素表），刪除原第 3.2.6、3.2.7 節之合併規格表；'
     '第 3.7 節改為每個使用案例一張系統循序圖（B10、B11、B50～B52、B72～B84），原 6 張依模組合併之系統循序圖（B53～B58）移至 03_PlantUML/舊版_依模組系統循序圖；'
     'include／extend 之使用案例併入主使用案例說明（UC-01 匯入歷史繳費單、UC-03 拆課）。'
     'D 文件：第 3 章改為 UC-01～UC-18 各自之情境表、細部循序圖與責任指派（原第 4 章之細部循序圖依使用案例歸入，UC-01 加入匯入歷史繳費單、UC-02 加入列印繳費單、UC-03 加入拆課）；'
     '第 4 章改為「共用機制與系統排程之細部設計」，含功能需求與使用案例對照表、共用機制（FR-1.3、FR-1.4）與系統排程（FR-7.3、FR-7.4）。'
     'B 表 2-8 與追溯矩陣之使用案例欄改依新對應（只有 FR-1.3、1.4、7.3、7.4 無使用案例）。'
     '另修正兩處與程式不符之圖：D14 登入畫面已無「記住我」，D24 學生表單無分部與續讀欄位。'
     '檢查過程發現繳費儀表板與學生繳費單列表之「通知家長」按鈕對所有分部帳號停用（2026-09-30 提交 d4e6035 誤改），經使用者同意已改回「總部：已通知分部時停用；分部：總部尚未通知分部時停用」（payment-dashboard-page、student-bill-query-page 兩檔，未提交）。')
edit('00_交付索引.md', [
    ('| 02_PDF預覽/B-軟體需求分析文件.pdf | 74 |', '| 02_PDF預覽/B-軟體需求分析文件.pdf | 114 |'),
    ('| 02_PDF預覽/D-物件設計文件.pdf | 74 |', '| 02_PDF預覽/D-物件設計文件.pdf | 91 |'),
    ('03_PlantUML/src、png、svg（71 個；', '03_PlantUML/src、png、svg（91 個；'),
    ('D 仍為 74 頁，圖表編號與頁面位置不變。\n',
     'D 仍為 74 頁，圖表編號與頁面位置不變。\n- 2026-11-18（使用案例擴充為 18 個）' + S
     + 'B 為 114 頁、D 為 91 頁。交付時 D-物件設計文件.docx 正於 Word 開啟，新版暫存為 01_Word文件/D-物件設計文件_新版.docx，原檔維持開啟時之內容；關閉 Word 後以新版取代。\n'),
])
edit('04_整編與驗證資料/01_範本章節對照與追溯索引.md', [
    ('| 使用案例 → 情境表 → 細部循序圖 | D 文件第 3.2～3.6 節（UC-01～UC-05） |', '| 使用案例 → 情境表 → 細部循序圖 | D 文件第 3.2～3.19 節（UC-01～UC-18）；無使用案例之共用機制與系統排程見第 4 章 |'),
])
edit('04_整編與驗證資料/02_文件修訂與驗證清單.md', [
    ('PDF 逐頁縮圖檢視（A 20、B 74、C 24、D 74、G 49 頁）', 'PDF 逐頁縮圖檢視（A 20、B 114、C 24、D 91、G 49 頁）'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n2026-11-18（使用案例擴充為 18 個）：' + S
             + '新增之敘述、訊息與欄位皆對照前端頁面與後端程式；B 為 114 頁、D 為 91 頁，D 引用 B 之 18 組使用案例圖、畫面、資料元素與系統循序圖編號皆正確帶出，Word 交互參照失效 0。'
             'A、C、G 引用之 B、D 章節未變動，不需重建。一致性檢核失敗 0 項（PlantUML 原始檔 91 個皆已插入文件），機密掃描 0 筆。\n', encoding='utf-8')
print('02 ROUND appended')
scr = [
    ('B_scr06_uc06_login.png', '開啟系統（未登入）'),
    ('B_scr07_uc07_assistant_form.png', '主檔維護 → 助理查詢 → 新增助理'),
    ('B_scr08_uc08_school_form.png', '主檔維護 → 學校查詢 → 新增學校'),
    ('B_scr09_uc09_tuition_draft.png', '主檔維護 → 學費工作底稿查詢 → 版本內容'),
    ('B_scr10_uc10_teacher_form.png', '老師管理 → 老師查詢 → 新增教師'),
    ('B_scr11_uc11_raise_rule_form.png', '老師管理 → 加薪規則查詢 → 新增加薪規則'),
    ('B_scr12_uc12_student_form.png', '學生管理 → 學生查詢 → 新增學生'),
    ('B_scr13_uc13_student_schedule.png', '學生管理 → 學生查詢 → 課表'),
    ('B_scr14_uc14_template_schedule.png', '課程管理 → 課表模板查詢 → 查看課表'),
    ('B_scr15_uc15_parent_notice.png', '通知與警訊 → 繳費狀況查詢'),
    ('B_scr16_uc16_branch_notice.png', '通知與警訊 → 繳費狀況查詢 → 通知分部'),
    ('B_scr17_uc17_branch_inbox.png', '通知與警訊 → 分部繳費通知'),
    ('B_scr18_uc18_home.png', '登入後之首頁'),
]
p = DEL / '08_系統畫面截圖/說明.md'; t = p.read_text(encoding='utf-8')
old_intro = 'B 文件第 3.2.1～3.2.5 節 UC-01～UC-05「■ 系統畫面」所用之截圖。'
if t.count(old_intro) != 1: raise SystemExit('說明.md intro not found')
t = t.replace(old_intro, 'B 文件第 3.2 節 UC-01～UC-18「■ 系統畫面」所用之截圖（UC-06～UC-18 於 2026-11-18 補擷取）。')
anchor = '| B_scr05_uc05_semester_transfer.png |'
i = t.index(anchor); j = t.index('\n', i) + 1
add = ''
for f, path in scr:
    v = next(v for v in labels.values() if v.get('file') == f)
    add += f"| {f} | {v['label']} | {v['caption']} | {path} |\n"
t = t[:j] + add + t[j:]
t = t.rstrip('\n') + ('\n\n## UC-06～UC-18 補擷取（2026-11-18）\n\n'
     '- 環境與方式同上：使用者本機以 npm start 執行之前端，連線使用者提供之後端，以總部帳號瀏覽；Chrome 檢視區 1440 × 1220、2 倍解析度擷取後縮為 1920 像素寬；擷取前隱藏「Dev Settings」浮動按鈕。\n'
     '- 只瀏覽頁面與開啟視窗，未按「儲存」「確認通知」「複製」「列印」「建立選取的週」等會寫入資料之按鈕；UC-16 開啟「通知分部」視窗擷取後以「取消」關閉。UC-06 以未登入之獨立瀏覽內容擷取登入頁。\n'
     '- UC-15 因以總部帳號擷取，列表顯示「分部通知」欄與「通知分部」按鈕；分部帳號之列表顯示「家長通知」欄與「通知家長」按鈕（見 B 文件 UC-15 輔助說明）。\n')
p.write_text(t, encoding='utf-8'); print('08 說明 updated')
edit('05_G文件佐證/整編腳本/README.md', [
    ('| bce_convert.py ',
     '| ucmore.js                                     | 2026-11-18：UC-06～UC-18 之使用案例敘述、資料元素（B）與情境表、細部循序圖、責任指派（D） |\n'
     '| gen_ssd_more.py                               | 2026-11-18：產生 UC-06～UC-18 之系統循序圖 B72～B84 |\n'
     '| update_records20.py                           | 2026-11-18：使用案例擴充為 18 個後之交付索引（含重產圖號對照表）、對照索引、修訂清單與截圖說明更新 |\n'
     '| bce_convert.py '),
])
