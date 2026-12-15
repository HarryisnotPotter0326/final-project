# C7 用語上下文：列出每個需判讀用語前後 25 字
import re, glob, os, zipfile, datetime
DEL = '/Users/mai0326/Angular_Project/向品補習班/FinalProject/docs/se-final-delivery'
TERMS = ['Mock', 'SMTP', 'role_permission', 'permission_seed', '已通知', '已退費', '忘記密碼', 'RabbitMQ']
def text(name):
    with zipfile.ZipFile(f'{DEL}/01_Word文件/{name}.docx') as z: xml = z.read('word/document.xml').decode('utf-8')
    t = re.sub(r'<[^>]+>', '', re.sub(r'</w:p>', ' ', xml))
    return re.sub(r'\s+', ' ', t)
names = [os.path.basename(f)[:-5] for f in sorted(glob.glob(DEL + '/01_Word文件/*.docx')) if not os.path.basename(f).startswith('~$')]
out = [f'用語上下文檢視紀錄（一致性檢核 C7 之人工判讀依據）　產生時間：{datetime.datetime.now():%Y-%m-%d %H:%M}',
       '判讀方式：列出每個需判讀用語前後 25 字，由 AI 逐筆確認是否僅出現在「已移除／未使用／不屬系統」、通知旗標或引用原文等說明脈絡；結果待文件提交人複核。', '']
n = 0
for name in names:
    t = text(name)
    for term in TERMS:
        for m in re.finditer(re.escape(term), t):
            out.append(f'{name} ｜ {term} ｜ {t[max(0, m.start()-25):m.end()+25]}'); n += 1
out += ['', f'共 {n} 筆。']
open(DEL + '/05_G文件佐證/檢核紀錄/用語上下文檢視紀錄.txt', 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print(n)
