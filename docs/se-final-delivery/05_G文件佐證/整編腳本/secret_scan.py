# 機密掃描：取後端設定檔中密碼／金鑰／權杖類設定之實際值，比對交付資料夾全部檔案（不輸出任何值）
# 用法：python3 -I secret_scan.py <後端 resources 目錄> <交付資料夾>
import sys, re, os, zipfile, subprocess

RES, DEL = sys.argv[1], sys.argv[2]
KEY = re.compile(r'(secret|password|passwd|api[-_]?key|token|private[-_]?key|credential)', re.I)
values = set()
for name in os.listdir(RES):
    if not re.match(r'application.*\.ya?ml$', name):
        continue
    for line in open(os.path.join(RES, name), encoding='utf-8', errors='ignore'):
        m = re.match(r'\s*([\w.\-]+)\s*:\s*(.+?)\s*$', line)
        if not m or not KEY.search(m.group(1)):
            continue
        v = m.group(2).strip().strip('"\'')
        d = re.match(r'\$\{[^:}]+:(.*)\}$', v)          # ${ENV:default} 取預設值
        if d:
            v = d.group(1).strip().strip('"\'')
        elif v.startswith('${'):
            continue
        if len(v) >= 6 and not re.fullmatch(r'(true|false|\d+[smhd]?|none|null)', v, re.I):
            values.add(v)


def texts(path):
    low = path.lower()
    if low.endswith(('.docx', '.xlsx', '.xlsm', '.pptx')):
        with zipfile.ZipFile(path) as z:
            for n in z.namelist():
                if n.endswith(('.xml', '.rels')):
                    yield z.read(n).decode('utf-8', 'ignore')
    elif low.endswith('.pdf'):
        r = subprocess.run(['pdftotext', '-q', path, '-'], capture_output=True)
        yield r.stdout.decode('utf-8', 'ignore')
    elif low.endswith(('.png', '.jpg', '.jpeg', '.gif')):
        return
    else:
        yield open(path, 'rb').read().decode('utf-8', 'ignore')


files = hits = 0
for root, _, names in os.walk(DEL):
    for n in names:
        p = os.path.join(root, n)
        files += 1
        try:
            if any(v in t for t in texts(p) for v in values):
                hits += 1
                print('命中檔案：', os.path.relpath(p, DEL))
        except Exception as ex:
            print('無法讀取：', os.path.relpath(p, DEL), type(ex).__name__)
print(f'values={len(values)} files={files} hits={hits}')
