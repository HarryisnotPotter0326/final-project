# 取出 docx 段落文字（略過欄位結果），供新舊版比對
import re, sys, zipfile
x = zipfile.ZipFile(sys.argv[1]).read('word/document.xml').decode('utf-8')
x = re.sub(r'<w:fldChar w:fldCharType="separate"/>.*?<w:fldChar w:fldCharType="end"/>', '', x, flags=re.S)  # 欄位結果
for p in re.findall(r'<w:p[ >].*?</w:p>', x, flags=re.S):
    t = ''.join(re.findall(r'<w:t[^>]*>([^<]*)</w:t>', p)).strip()
    if t: print(t)
