# 將既有細部循序圖之 participant 改為 boundary／control，並套用指定之文字修改（加入 entity 生命線與訊息）
import sys, pathlib, re
SRC = pathlib.Path('/Users/mai0326/Angular_Project/向品補習班/FinalProject/docs/se-final-delivery/03_PlantUML/src')
DST = pathlib.Path(__file__).parent / 'new'
def conv(name, stereo, edits):
    s = (SRC / f'{name}.puml').read_text(encoding='utf-8')
    for old, new in edits:
        if s.count(old) != 1: sys.exit(f'{name}: {s.count(old)} x {old[:60]}')
        s = s.replace(old, new)
    for alias, kind in stereo.items():
        pat = re.compile(r'^participant (".*?") as ' + alias + r'$', re.M)
        if len(pat.findall(s)) != 1: sys.exit(f'{name}: alias {alias}')
        s = pat.sub(lambda m: f'{kind} {m.group(1)} as {alias}', s)
    (DST / f'{name}.puml').write_text(s, encoding='utf-8'); print('written', name)
