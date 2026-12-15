# 將 gen_newuc.py 之使用案例總覽圖改為依 7 個功能模組分組，UC-01～05 使用案例圖加上所屬模組框
# 用法：python3 -I patch_ucmod.py <gen_newuc.py> <gen_uc_modules.py>
import pathlib, sys

gen = pathlib.Path(sys.argv[1])
mod = pathlib.Path(sys.argv[2])
s = gen.read_text(encoding='utf-8')


def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        sys.exit(f'預期 {count} 處，實際 {n} 處：{old[:60]!r}')
    s = s.replace(old, new)


# 1. core()：使用案例包在模組框內
rep('''def core(name, actor, uc, others, rels):
    body = '\\n'.join(f'  usecase "{t}" as {a}' for a, t in others)
    return f\'\'\'@startuml {name}
{HEAD}left to right direction
actor "{actor}" as A
rectangle "{SYS}" {{
  usecase "{uc}" as C {CORE}
{body}
}}''', '''MODF = '#F7F9FC;line:9AA5B1'


def core(name, actor, uc, others, rels, module):
    body = '\\n'.join(f'    usecase "{t}" as {a}' for a, t in others)
    return f\'\'\'@startuml {name}
{HEAD}left to right direction
actor "{actor}" as A
rectangle "{SYS}" {{
  rectangle "{module}" {MODF} {{
    usecase "{uc}" as C {CORE}
{body}
  }}
}}''')
M4, M5, M7 = "'4　學生與繳費模組'", "'5　課程管理模組'", "'7　首頁與系統設定模組'"
rep("'C ..> I1 : <<include>>\\nC <.. E1 : <<extend>>'),\n    'N03_ucc_uc02'",
    f"'C ..> I1 : <<include>>\\nC <.. E1 : <<extend>>', {M4}),\n    'N03_ucc_uc02'")
rep("'C <|-- G1\\nC <|-- G2'),", f"'C <|-- G1\\nC <|-- G2', {M4}),")
rep("'C ..> I1 : <<include>>\\nC <.. E1 : <<extend>>'),\n    'N05_ucc_uc04'",
    f"'C ..> I1 : <<include>>\\nC <.. E1 : <<extend>>', {M5}),\n    'N05_ucc_uc04'")
rep("'C ..> I1 : <<include>>'),", f"'C ..> I1 : <<include>>', {M5}),")
rep("'C ..> I1 : <<include>>\\nC <.. E1 : <<extend>>'),\n}",
    f"'C ..> I1 : <<include>>\\nC <.. E1 : <<extend>>', {M7}),\n}}")

# 2. 總覽圖 SVG 段落改為依模組分組之版本
marker = '# ---------- 使用案例總覽圖（SVG 自行排版'
i = s.index(marker)
m = mod.read_text(encoding='utf-8')
body = m[m.index('FONT = '):]
body = body.replace("top = y\n", "mtop = y\n").replace("E[key] = oval(col, top + HDR", "E[key] = oval(col, mtop + HDR")
body = body.replace("bottom = top + HDR", "mbot = mtop + HDR").replace("boxes.append((top, bottom, name))", "boxes.append((mtop, mbot, name))")
body = body.replace("y = bottom + MGAP", "y = mbot + MGAP")
body = body.replace("for top, bottom, name in boxes:", "for mtop, mbot, name in boxes:")
body = body.replace('y="{top:.1f}" width="{MX1 - MX0}" height="{bottom - top:.1f}"', 'y="{mtop:.1f}" width="{MX1 - MX0}" height="{mbot - mtop:.1f}"')
body = body.replace("ot((MX0 + MX1) / 2, top + 17, name", "ot((MX0 + MX1) / 2, mtop + 17, name")
body = body.replace("'B01_usecase_overview_modules.svg'", "'N01_usecase_overview.svg'")
for bad in ('top + ', 'bottom', ' top,'):
    if bad in body.replace('mtop', '').replace('mbot', '').replace('SYS_BOTTOM', '').replace('MOD_TOP0', '').replace('SYS_TOP', ''):
        sys.exit(f'殘留變數 {bad!r}')
s = s[:i] + ('# ---------- 使用案例總覽圖（SVG 自行排版；依 B 文件 7 個功能模組分組，'
             '使用案例與 include／extend 與舊版相同） ----------\n'
             '# A 欄：行政人員之使用案例（靠左）；B 欄：被 include／extend 之使用案例（置中）；C 欄：總部管理者之使用案例（靠右）\n'
             + body)
gen.write_text(s, encoding='utf-8')
print('patched', gen)
