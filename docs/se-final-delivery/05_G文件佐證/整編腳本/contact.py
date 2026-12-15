# 將 PDF 頁面縮圖拼成總覽圖：python3 contact.py file.pdf outprefix [cols] [dpi]
import sys, subprocess, glob, os, math
from PIL import Image
pdf, prefix = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4
dpi = sys.argv[4] if len(sys.argv) > 4 else '40'
tmp = prefix + '_pages'
os.makedirs(tmp, exist_ok=True)
for f in glob.glob(tmp + '/*.png'): os.remove(f)
subprocess.run(['pdftoppm', '-png', '-r', dpi, pdf, tmp + '/p'], check=True)
pages = sorted(glob.glob(tmp + '/p-*.png'))
per = cols * 3
for s in range(0, len(pages), per):
    imgs = [Image.open(p) for p in pages[s:s + per]]
    w = max(i.width for i in imgs); h = max(i.height for i in imgs)
    rows = math.ceil(len(imgs) / cols)
    sheet = Image.new('RGB', (cols * w, rows * h), 'white')
    for k, im in enumerate(imgs):
        sheet.paste(im, ((k % cols) * w, (k // cols) * h))
    sheet.save(f'{prefix}_sheet{s // per + 1}.png')
    print(f'{prefix}_sheet{s // per + 1}.png pages {s + 1}-{s + len(imgs)}')
