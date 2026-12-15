# 依 B 文件三張總覽使用案例圖之關係，產生 33 張「各使用案例圖」（每張以一個使用案例為中心）
# 用法：python3 -I gen_ucd.py fr.json 輸出目錄
import json, sys, pathlib

data = json.load(open(sys.argv[1], encoding='utf-8'))
OUT = pathlib.Path(sys.argv[2])
FR = {f['id']: f for f in data['FR']}
MOD = {int(k): v for k, v in data['MODULES'].items()}

ACTOR_LABEL = {
    '行政人員': '行政人員\\n（含助理，依角色權限）',
    '總部管理者（業務分工）': '總部管理者\\n（業務分工）',
    '總部管理者（系統強制）': '總部管理者\\n（系統強制限總部）',
    '系統排程': '系統排程',
}
# 與總覽圖（B01～B03）相同之關係：inc＝include、ext＝extend 至、pre＝前置條件、dep＝依設定
REL = [
    ('FR-1.1', 'inc', 'FR-1.3', ''), ('FR-1.1', 'inc', 'FR-1.4', ''),
    ('FR-4.2', 'inc', 'FR-5.7', ''), ('FR-5.6', 'inc', 'FR-5.7', ''), ('FR-5.4', 'inc', 'FR-5.7', ''),
    ('FR-4.5', 'inc', 'FR-4.6', '列印收據即標記已繳費'),
    ('FR-4.4', 'ext', 'FR-4.3', ''),
    ('FR-5.2', 'ext', 'FR-5.1', ''), ('FR-5.3', 'ext', 'FR-5.1', ''), ('FR-5.4', 'ext', 'FR-5.1', ''), ('FR-5.5', 'ext', 'FR-5.1', ''),
    ('FR-5.9', 'ext', 'FR-5.6', ''),
    ('FR-6.2', 'pre', 'FR-6.3', '須已通知分部'),
    ('FR-7.4', 'dep', 'FR-7.2', '依其設定時間'),
]
# 總覽圖中有角色直接連線之使用案例
DIRECT = {'FR-1.1', 'FR-2.2', 'FR-3.1', 'FR-3.3', 'FR-4.1', 'FR-4.2', 'FR-4.3', 'FR-4.5', 'FR-4.6', 'FR-5.1', 'FR-5.6', 'FR-5.8',
          'FR-6.1', 'FR-6.2', 'FR-6.4', 'FR-7.1', 'FR-1.2', 'FR-2.1', 'FR-2.3', 'FR-3.2', 'FR-6.3', 'FR-7.2', 'FR-7.3', 'FR-7.4'}


def key(fid):
    return [int(p) for p in fid[3:].split('.')]


def wrap(text, soft=22, hard=30):
    # 以字寬換行（中文 1、英數 0.5）；達 soft 後遇標點即換行，達 hard 強制換行
    out, line, w = [], '', 0.0
    for ch in text:
        line += ch
        w += 0.5 if ord(ch) < 128 else 1
        if (w >= soft and ch in '，、；。）」') or w >= hard:
            out.append(line); line, w = '', 0.0
    if line: out.append(line)
    return '\n'.join('  ' + l for l in out)


def alias(fid):
    return 'U' + fid[3:].replace('.', '')


files = []
for i, fid in enumerate(sorted(FR, key=key)):
    f = FR[fid]
    rels = [r for r in REL if fid in (r[0], r[2])]
    related = sorted(({r[0] for r in rels} | {r[2] for r in rels}) - {fid}, key=key)
    shown = [fid] + related
    actors = {}
    for u in shown:
        if u in DIRECT:
            actors.setdefault(FR[u]['actor'], []).append(u)
    name = f"B{12 + i:02d}_ucd_fr{fid[3:].replace('.', '')}"
    L = [f'@startuml {name}', '!include _style.iuml', 'left to right direction', 'skinparam packageStyle rectangle']
    akeys = {}
    for k, a in enumerate(actors):
        akeys[a] = f'A{k}'
        L.append(f'actor "{ACTOR_LABEL[a]}" as A{k}')
    if '行政人員' in akeys:
        for a in akeys:
            if a.startswith('總部管理者'):
                L.append(f'{akeys[a]} -|> {akeys["行政人員"]}')
    L.append('rectangle "中央補習班內部管理系統" {')
    for m in sorted({FR[u]['m'] for u in shown}):
        L.append(f'  package "{m}.0 {MOD[m]}" {{')
        for u in shown:
            if FR[u]['m'] != m: continue
            style = ' #FFE7B0;line:B07A1E;line.bold' if u == fid else ''
            L.append(f'    usecase "{u} {FR[u]["name"]}" as {alias(u)}{style}')
        L.append('  }')
    L.append('}')
    for a, us in actors.items():
        for u in us:
            L.append(f'{akeys[a]} --> {alias(u)}')
    for s, kind, t, lab in rels:
        if kind == 'inc': L.append(f'{alias(s)} ..> {alias(t)} : <<include>>' + (f'\\n{lab}' if lab else ''))
        elif kind == 'ext': L.append(f'{alias(s)} .> {alias(t)} : <<extend>>')
        elif kind == 'pre': L.append(f'{alias(s)} ..> {alias(t)} : <<前置條件>>\\n{lab}')
        elif kind == 'dep': L.append(f'{alias(s)} ..> {alias(t)} : {lab}')
    SYS_NOTE = {'FR-1.3': '由系統於登入後自動套用，無使用者直接操作。', 'FR-1.4': '每支業務 API 由系統自動檢查，無使用者直接操作。',
                'FR-5.7': '由新增課程、學生課表與由模板建立課程包含，無使用者直接操作。'}
    text = (SYS_NOTE[fid] + f['desc']) if fid in SYS_NOTE else f['desc']
    L.append(f'note bottom of {alias(fid)}\n{wrap(text)}\nend note')
    L.append('@enduml')
    (OUT / f'{name}.puml').write_text('\n'.join(L) + '\n', encoding='utf-8')
    files.append((fid, name))
json.dump(files, open(str(pathlib.Path(sys.argv[1]).with_name('ucd_files.json')), 'w', encoding='utf-8'))
print(len(files), files[0], files[-1])
