# python scripts/preview.py out  - renders each print file into one strip PNG for checking
import sys, pymupdf
from PIL import Image
d0 = sys.argv[1]
for name in ['side1-fronts', 'side2-backs', 'test-side1', 'test-side2']:
    d = pymupdf.open(f'{d0}/{name}.pdf'); ims = []
    for p in d:
        pix = p.get_pixmap(dpi=55); ims.append(Image.frombytes('RGB', (pix.width, pix.height), pix.samples))
    W = sum(i.width for i in ims) + 12 * len(ims); H = ims[0].height
    s = Image.new('RGB', (W, H), (110, 110, 110)); x = 0
    for i in ims: s.paste(i, (x, 0)); x += i.width + 12
    s.save(f'{d0}/{name}.png')
print('ok')
