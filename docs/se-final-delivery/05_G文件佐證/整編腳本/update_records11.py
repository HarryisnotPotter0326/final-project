# 更新內部紀錄（2026-11-17）：依使用者要求移除 B 文件第 3.1.2 節「各使用案例圖」（33 張），B 之後續圖號前移
# 用法：python3 -I update_records11.py <build/out/labels.json>
import json, pathlib, re, sys

DEL = pathlib.Path('/Users/mai0326/Angular_Project/向品補習班/FinalProject/docs/se-final-delivery')
labels = json.load(open(sys.argv[1], encoding='utf-8'))
by_file = {pathlib.Path(v['file']).name: v['label'] for k, v in labels.items() if k.startswith('B:') and v.get('file')}
UCD = re.compile(r'^B(1[2-9]|[2-4][0-9])_ucd_fr\d+$')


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


# 00 交付索引：圖號對照（移除 33 列、其餘 B 圖號依新編號）、頁數、圖檔數、說明
p = DEL / '00_交付索引.md'
out, dropped, renum = [], 0, 0
for line in p.read_text(encoding='utf-8').split('\n'):
    m = re.match(r'^\| (B\d\d_[^ |]+)\.puml \|(.*)\| B 文件圖 (3-\d+) \|$', line)
    if m:
        name = m.group(1)
        if UCD.match(name):
            dropped += 1
            continue
        new = by_file.get(name + '.png')
        if not new:
            raise SystemExit(f'找不到 {name} 之新圖號')
        line = f'| {name}.puml |{m.group(2)}| B 文件{new} |'
        renum += 1
    out.append(line)
assert dropped == 33, dropped
p.write_text('\n'.join(out), encoding='utf-8')
print('00 rows dropped', dropped, 'renumbered', renum)

edit('00_交付索引.md', [
    ('| 02_PDF預覽/B-軟體需求分析文件.pdf | 84 |', '| 02_PDF預覽/B-軟體需求分析文件.pdf | 74 |'),
    ('03_PlantUML/src、png、svg（107 個；', '03_PlantUML/src、png、svg（75 個；'),
    ('舊版 G 文件用圖 G01～G03 存於 03_PlantUML/舊版_G文件v2.0，均未插入文件）',
     '舊版 G 文件用圖 G01～G03 存於 03_PlantUML/舊版_G文件v2.0、原 B 文件第 3.1.2 節之 33 張各使用案例圖存於 03_PlantUML/舊版_各使用案例圖，均未插入文件）'),
    ('截圖擷取自使用者提供之系統（測試資料），擷取時未寫入任何資料。\n',
     '截圖擷取自使用者提供之系統（測試資料），擷取時未寫入任何資料。\n'
     '- 2026-11-17 依使用者要求移除 B 文件第 3.1.2 節「各使用案例圖」（33 張以單一使用案例為中心之圖），使用案例圖只保留第 3.1 節三張總覽圖與第 3.2 節五張核心使用案例圖；原 3.1.1 小標題一併取消。B 為 74 頁，其後圖號前移 33 號；D 第 4 章說明與表 4-1「使用案例圖」欄改指向 B 之總覽圖。33 張圖之原始檔與渲染檔移至 03_PlantUML/舊版_各使用案例圖，未刪除。\n'),
])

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
    ('PDF 逐頁縮圖檢視（A 24、B 84、C 24、D 73、G 49 頁）', 'PDF 逐頁縮圖檢視（A 24、B 74、C 24、D 73、G 49 頁）'),
])
p = DEL / '04_整編與驗證資料/02_文件修訂與驗證清單.md'
p.write_text(p.read_text(encoding='utf-8').rstrip('\n') + '\n\n'
             + '2026-11-17（移除各使用案例圖）：使用者認為以單一使用案例為中心之「各使用案例圖」不屬於一般軟體工程之圖形，要求移除 B 第 3.1.2 節。'
             '已刪除該節之標題、說明與 33 張圖，並取消只剩一個子節之 3.1.1 小標題；附錄 A 對照表改為「拆為三張總覽圖」。'
             'D 第 4 章刪除「各有一張使用案例圖（B 文件第 3.1.2 節）」，表 4-1 之使用案例圖欄改為該使用案例所在之 B 總覽圖。'
             '與交付版逐行比對：B 僅刪除上述內容且其後圖號前移 33 號；D 僅該句與 33 處 B 圖號引用改變，D 本身圖表編號未變。'
             'B 74 頁、D 73 頁；33 張圖之原始檔與渲染檔移至 03_PlantUML/舊版_各使用案例圖。交付索引之圖號對照與 08 截圖說明之 B 圖號已依新編號更新。'
             '一致性檢核失敗 0 項（C8 原始檔 75），機密掃描 0 筆。\n', encoding='utf-8')
print('02 ROUND appended')

edit('05_G文件佐證/整編腳本/README.md', [
    ('| update_records10.py ',
     '| update_records11.py                           | 2026-11-17：移除 B 第 3.1.2 節各使用案例圖後之交付索引、截圖說明與修訂清單更新 |\n'
     '| update_records10.py '),
])
