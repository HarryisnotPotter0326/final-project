# 將多層章節編號與標題樣式連動：numbering.xml 的 lvl 加 pStyle；styles.xml 的 Heading1-4 加 numPr
import sys, zipfile, re, shutil
src, dst = sys.argv[1], sys.argv[2]
zin = zipfile.ZipFile(src)
files = {n: zin.read(n) for n in zin.namelist()}
num = files['word/numbering.xml'].decode('utf-8')
# 找出含 %1.%2.%3.%4 的 abstractNum
m = None
for am in re.finditer(r'<w:abstractNum [^>]*w:abstractNumId="(\d+)"[^>]*>.*?</w:abstractNum>', num, re.S):
    if '%1.%2.%3.%4' in am.group(0): m = am; break
assert m, 'heading abstractNum not found'
abs_id = m.group(1); block = m.group(0)
def add_pstyle(lv):
    def rep(mm):
        s = mm.group(0)
        if '<w:pStyle' in s: return s
        return re.sub(r'(<w:numFmt [^>]*/>)', r'\1<w:pStyle w:val="Heading%d"/>' % (lv + 1), s, count=1)
    return rep
for lv in range(4):
    block = re.sub(r'<w:lvl w:ilvl="%d"[^>]*>.*?</w:lvl>' % lv, add_pstyle(lv), block, count=1, flags=re.S)
num = num.replace(m.group(0), block)
nm = re.search(r'<w:num w:numId="(\d+)"[^>]*>\s*<w:abstractNumId w:val="%s"/>' % abs_id, num)
assert nm, 'num not found'
num_id = nm.group(1)
files['word/numbering.xml'] = num.encode('utf-8')
sty = files['word/styles.xml'].decode('utf-8')
for lv in range(4):
    sid = 'Heading%d' % (lv + 1)
    sm = re.search(r'<w:style [^>]*w:styleId="%s"[^>]*>.*?</w:style>' % sid, sty, re.S)
    assert sm, sid
    s = sm.group(0)
    numpr = '<w:numPr><w:ilvl w:val="%d"/><w:numId w:val="%s"/></w:numPr>' % (lv, num_id)
    if '<w:pPr>' in s:
        # numPr 須在 keepNext/keepLines/pageBreakBefore/widowControl 之後
        ppr = re.search(r'<w:pPr>(.*?)</w:pPr>', s, re.S).group(1)
        lead = re.match(r'((?:<w:(?:keepNext|keepLines|pageBreakBefore|framePr|widowControl)\b[^>]*/>)*)', ppr).group(1)
        new_ppr = lead + numpr + ppr[len(lead):]
        s2 = s.replace('<w:pPr>' + ppr + '</w:pPr>', '<w:pPr>' + new_ppr + '</w:pPr>')
    else:
        s2 = s.replace('</w:name>', '</w:name>', 1)
        s2 = re.sub(r'(<w:rPr>)', '<w:pPr>' + numpr + r'</w:pPr>\1', s, count=1)
    sty = sty.replace(s, s2)
files['word/styles.xml'] = sty.encode('utf-8')
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as z:
    for n in zin.namelist():
        z.writestr(n, files[n])
print('linked heading numbering: abstractNum', abs_id, 'numId', num_id)
