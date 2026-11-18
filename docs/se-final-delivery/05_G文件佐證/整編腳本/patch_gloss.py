# 2026-11-18：依使用者要求刪除 B 第 1.4 節詞彙表與第 1.5 節識別碼規則與新舊對照，並修正引用處
# 用法：python3 -I patch_gloss.py <work/build>
import sys, pathlib
B = pathlib.Path(sys.argv[1])


def patch(name, pairs):
    p = B / name; t = p.read_text(encoding='utf-8')
    for a, b in pairs:
        assert t.count(a) == 1, (name, t.count(a), a[:60])
        t = t.replace(a, b)
    p.write_text(t, encoding='utf-8'); print(name, len(pairs))


pb = B / 'docB.js'; t = pb.read_text(encoding='utf-8')
i0 = t.index("d.h2('詞彙表');\n"); i1 = t.index("], { fontSize: 18 });\n", i0) + len("], { fontSize: 18 });\n")
seg = t[i0:i1]
assert t.count("d.h2('詞彙表');\n") == 1 and "d.h2('識別碼規則與新舊對照');" in seg and "d.h1(" not in seg
pb.write_text(t[:i0] + t[i1:], encoding='utf-8'); print('docB.js 刪除第 1.4、1.5 節')

patch('docB.js', [
    ("const { bump, base, FR, MODULES, BX, UC, GLOSSARY } = require('./common');", "const { bump, base, FR, MODULES, BX, UC } = require('./common');"),
    ('之定位、使用者構成、系統邊界與共用詞彙。專案目標', '之定位、使用者構成與系統邊界。專案目標'),
    ("  ['（範本無）詞彙表、識別碼', '無', '詞彙、識別碼新舊對照', '老師要求之詞彙表', '新增第 1.4、1.5 節'],\n", ''),
])
patch('docA.js', [
    ('互相對應，功能與需求編號以 B 文件之識別碼規則為準。', '互相對應，功能與需求編號與 B 文件一致。'),
])
