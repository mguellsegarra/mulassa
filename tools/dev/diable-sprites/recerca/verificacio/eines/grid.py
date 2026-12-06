# grid.py <frames dir> <out dir> [scale]   every frame of each view x anim side by side, with the floor line
import sys, json, os
from PIL import Image, ImageDraw, ImageFont
SP, AUD = sys.argv[1], sys.argv[2]; S = float(sys.argv[3]) if len(sys.argv) > 3 else .5
M = json.load(open(f'{SP}/meta.json')); G = M['FY']; os.makedirs(AUD, exist_ok=True)
font = ImageFont.load_default(size=20)
by = {}
for f in M['frames']: by.setdefault((f['v'], f['a']), []).append(f)
X0, Y0, X1, Y1 = 160, 150, 640, 900
cw, ch = int((X1 - X0) * S), int((Y1 - Y0) * S)
for (v, a), fs in by.items():
    cols = min(8, len(fs)); rows = (len(fs) + cols - 1) // cols
    im = Image.new('RGB', (cw * cols, (ch + 26) * rows), '#f0dfd7'); d = ImageDraw.Draw(im)
    for i, f in enumerate(fs):
        ox, oy = (i % cols) * cw, (i // cols) * (ch + 26)
        fr = Image.open(f"{SP}/{f['id']}.png").crop((X0, Y0, X1, Y1)).resize((cw, ch), Image.LANCZOS); im.paste(fr, (ox, oy), fr)
        d.line([(ox, oy + (G - Y0) * S), (ox + cw, oy + (G - Y0) * S)], fill='#2a6fdb', width=1)
        d.rectangle([ox, oy, ox + cw - 1, oy + ch + 25], outline='#999')
        d.text((ox + 6, oy + ch + 2), f"{v} {a} {f['k']+1}/{len(fs)}", fill='#000', font=font)
    im.save(f'{AUD}/grid_{v}_{a}.png')
print('ok')
