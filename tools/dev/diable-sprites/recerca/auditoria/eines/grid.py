import json, sys
from PIL import Image, ImageDraw, ImageFont
SP, AUD = sys.argv[1], sys.argv[2]
M = json.load(open(f'{SP}/frames/meta.json')); G = M['FY']
font = ImageFont.load_default(size=26)
by = {}
for f in M['frames']: by.setdefault((f['v'], f['a']), []).append(f)
X0, Y0, X1, Y1 = 170, 230, 630, 900
cw, ch = X1 - X0, Y1 - Y0
for (v, a), fs in by.items():
    if a == 'blink': continue
    cols = 6; rows = (len(fs) + cols - 1) // cols
    im = Image.new('RGB', (cw * cols, (ch + 34) * rows), '#f0dfd7'); d = ImageDraw.Draw(im)
    for i, f in enumerate(fs):
        ox, oy = (i % cols) * cw, (i // cols) * (ch + 34)
        for gy in range(0, ch, 50): d.line([(ox, oy + gy), (ox + cw, oy + gy)], fill='#e8d3c9')
        d.line([(ox + 230, oy), (ox + 230, oy + ch)], fill='#e8d3c9')
        fr = Image.open(f"{SP}/frames/{f['id']}.png").crop((X0, Y0, X1, Y1)); im.paste(fr, (ox, oy), fr)
        d.line([(ox, oy + G - Y0), (ox + cw, oy + G - Y0)], fill='#2a6fdb', width=2)
        d.rectangle([ox, oy, ox + cw - 1, oy + ch + 33], outline='#999')
        d.text((ox + 8, oy + ch + 3), f"{v} {a} {f['k']+1}/{len(fs)}", fill='#000', font=font)
    im.save(f'{AUD}/grid_{v}_{a}.png')
print('ok')
