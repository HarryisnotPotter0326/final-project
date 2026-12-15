# 更新內部紀錄（2026-11-17）：B 之使用案例圖總覽（三張改一張）、UC-01～UC-05 使用案例圖與泳道圖換成新版
# 用法：python3 -I update_records12.py <build/out/labels.json>
import json, pathlib, re, sys

DEL = pathlib.Path('/Users/mai0326/Angular_Project/向品補習班/FinalProject/docs/se-final-delivery')
labels = json.load(open(sys.argv[1], encoding='utf-8'))
by_file = {pathlib.Path(v['file']).name: v['label'] for k, v in labels.items() if k.startswith('B:') and v.get('file')}
GEN = '產生腳本 05_G文件佐證/整編腳本/gen_usecase_swimlane.py'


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


# 00 交付索引：圖號對照
p = DEL / '00_交付索引.md'
out, renum = [], 0
OLD = {'B01_usecase_account_master_teacher': f'| B01_usecase_overview.svg（{GEN}） | 中央補習班內部管理系統使用案例圖 | B 文件{by_file["B01_usecase_overview.png"]} |',
       'B02_usecase_student_course': None, 'B03_usecase_notify_system': None,
       'B04_activity_business_flow': f'| B04_swimlane_business_flow.svg（{GEN}） | 補習班營運主流程泳道活動圖 | B 文件{by_file["B04_swimlane_business_flow.png"]} |'}
seen = set()
for line in p.read_text(encoding='utf-8').split('\n'):
    m = re.match(r'^\| (B\d\d_[^ |]+)\.puml \|(.*)\| B 文件圖 (3-\d+) \|$', line)
    if m:
        name = m.group(1)
        if name in OLD:
            seen.add(name)
            if OLD[name]:
                out.append(OLD[name])
            continue
        new = by_file.get(name + '.png')
        if not new:
            raise SystemExit(f'找不到 {name} 之新圖號')
        line = f'| {name}.puml |{m.group(2)}| B 文件{new} |'
        renum += 1
    out.append(line)
assert seen == set(OLD), seen
p.write_text('\n'.join(out), encoding='utf-8')
print('00 rows replaced 4→2, renumbered', renum)

edit('00_交付索引.md', [
    ('| 02_PDF預覽/B-軟體需求分析文件.pdf | 74 |', '| 02_PDF預覽/B-軟體需求分析文件.pdf | 72 |'),
    ('03_PlantUML/src、png、svg（75 個；', '03_PlantUML/src、png、svg（71 個；B01 使用案例圖總覽與 B04 泳道圖另由 05_G文件佐證/整編腳本/gen_usecase_swimlane.py 產生 SVG 與 PNG；'),
    ('原 B 文件第 3.1.2 節之 33 張各使用案例圖存於 03_PlantUML/舊版_各使用案例圖，均未插入文件）',
     '原 B 文件第 3.1.2 節之 33 張各使用案例圖存於 03_PlantUML/舊版_各使用案例圖、舊版三張使用案例圖總覽與泳道活動圖存於 03_PlantUML/舊版_總覽與泳道，均未插入文件）'),
    ('原 3.1.1 小標題一併取消。B 為 74 頁，',
     '原 3.1.1 小標題一併取消。B 當時為 74 頁，'),
])
p = DEL / '00_交付索引.md'
t = p.read_text(encoding='utf-8')
anchor = '33 張圖之原始檔與渲染檔移至 03_PlantUML/舊版_各使用案例圖，未刪除。\n'
assert t.count(anchor) == 1
t = t.replace(anchor, anchor + '- 2026-11-17 依使用者確認之新圖，B 之使用案例圖總覽由三張改為一張（含 include／extend、核心使用案例以底色標示，系統排程之自動作業不畫入）、UC-01～UC-05 使用案例圖（B45～B49）與泳道圖（含五個階段，圖中不標 FR、UC 編號）換成新版；只修改直接描述或引用舊圖之句子，其他內容未改。B 為 72 頁，第 3 章其後圖號前移 2 號。\n')
p.write_text(t, encoding='utf-8')
print('00 bullet added')

# 08 系統畫面截圖：B 圖號
p = DEL / '08_系統畫面截圖/說明.md'
t = p.read_text(encoding='utf-8')
n = 0
for f, lab in by_file.items():
    if f.startswith('B_scr'):
        t, k = re.subn(r'(\| ' + re.escape(f) + r' \| )圖 3-\d+( \|)', r'\g<1>' + lab + r'\g<2>', t)
        n += k
assert n == 5, n
p.write_text(t, encoding='utf-8')
print('08 screenshots renumbered', n)

# 02 修訂與驗證清單
edit('04_整編與驗證資料/02_文件修訂與驗證清單.md', [
    ('PDF 逐頁縮圖檢視（A 24、B 74、C 24、D 73、G 49 頁）', 'PDF 逐頁縮圖檢視（A 24、B 72、C 24、D 73、G 49 頁）'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n'
             + '2026-11-17（換新版使用案例圖與泳道圖）：依使用者確認之圖稿（參考使用者提供之使用案例圖與泳道圖範例），'
             'B 第 3.1 節之使用案例圖總覽由三張改為一張：角色只有行政人員與總部管理者（總部管理者為行政人員之一般化），'
             '系統框內為使用者目標層級之使用案例並標示 include／extend，核心使用案例以底色標示；自動開立續費繳費單與學年轉換自動執行無使用者參與，不畫入。'
             'UC-01～UC-05 使用案例圖（B45～B49）只畫角色、核心使用案例與其 include／extend／一般化之使用案例，名稱不加 FR，原前置／後置條件註記移除（已見規格表）。'
             '泳道圖依範例重繪為含五個階段之泳道圖，圖中只寫誰做什麼，不標 FR、UC 編號；B01 與 B04 改由 gen_usecase_swimlane.py 產生 SVG。'
             '依使用者要求「其他不動」，只修改直接描述或引用舊圖之句子：第 3.1 節兩段說明、第 3.2 節前言、第 3.2.6、3.2.7 節標題與前言、系統循序圖之一段說明、泳道圖說明末句、'
             '各核心使用案例「■ 商業流程編號」所引之泳道步驟名稱、附錄 A 兩列處理方式，以及 D 表 4-1 使用案例圖欄改指向新總覽圖。'
             '與交付版逐行比對，差異僅上述內容與圖號；B 72 頁、D 73 頁，第 3 章其後圖號前移 2 號。舊圖移至 03_PlantUML/舊版_總覽與泳道。'
             '一致性檢核失敗 0 項（C8 原始檔 71），機密掃描 0 筆。\n', encoding='utf-8')
print('02 ROUND appended')

edit('05_G文件佐證/整編腳本/README.md', [
    ('| update_records11.py ',
     '| gen_usecase_swimlane.py                       | 2026-11-17：產生 B01 使用案例圖總覽與 B04 泳道圖（SVG），及 UC-01～UC-05 使用案例圖之 PlantUML 原始碼 |\n'
     '| update_records12.py                           | 2026-11-17：換新版使用案例圖與泳道圖後之交付索引、截圖說明與修訂清單更新 |\n'
     '| update_records11.py '),
])
