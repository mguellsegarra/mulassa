# zoom.py out.png scale x0 y0 x1 y1 id1 id2 ...  (crops the same box from several frames side by side, with the floor)
import sys, json
from PIL import Image, ImageDraw, ImageFont
SP = sys.argv[1]; out = sys.argv[2]; s = float(sys.argv[3]); x0, y0, x1, y1 = map(int, sys.argv[4:8]); ids = sys.argv[8:]
M = json.load(open(f'{SP}/frames/meta.json')); G = M['FY']
font = ImageFont.load_default(size=22)
w, h = int((x1 - x0) * s), int((y1 - y0) * s)
im = Image.new('RGB', (w * len(ids), h + 30), '#f0dfd7'); d = ImageDraw.Draw(im)
for i, idn in enumerate(ids):
    fr = Image.open(f'{SP}/frames/{idn}.png').crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS)
    im.paste(fr, (i * w, 0), fr)
    if y0 <= G <= y1: d.line([(i * w, (G - y0) * s), ((i + 1) * w, (G - y0) * s)], fill='#2a6fdb', width=2)
    d.line([(i * w, 0), (i * w, h + 30)], fill='#888'); d.text((i * w + 6, h + 3), idn, fill='#000', font=font)
im.save(out)
