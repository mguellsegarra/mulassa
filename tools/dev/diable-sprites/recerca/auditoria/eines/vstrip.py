# vstrip.py dir out x0 y0 x1 y1 start end step cols
import sys
from PIL import Image, ImageDraw, ImageFont
d, out = sys.argv[1], sys.argv[2]; x0, y0, x1, y1, a, b, s, cols = map(int, sys.argv[3:11])
fr = list(range(a, b, s)); w, h = x1 - x0, y1 - y0; rows = (len(fr) + cols - 1) // cols
im = Image.new('RGB', (w * cols, (h + 22) * rows), 'white'); g = ImageDraw.Draw(im); font = ImageFont.load_default(size=16)
for i, f in enumerate(fr):
    c = Image.open(f'{d}/f{f:04d}.png').convert('RGB').crop((x0, y0, x1, y1)); ox, oy = (i % cols) * w, (i // cols) * (h + 22)
    im.paste(c, (ox, oy)); g.text((ox + 4, oy + h + 2), f'{f} ({f/60:.2f}s)', fill='black', font=font); g.line([(ox, oy), (ox, oy + h + 22)], fill='#aaa')
im.save(out)
