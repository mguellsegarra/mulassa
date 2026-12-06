# likeness.py <frames dir> <out.png> [anim k]   per view: the sheet's figure | the rig at rest | both silhouettes
# (blue = only the sheet, red = only the rig, dark = both). Same scale and floor (frames are sheet px, feet at FX, FY).
import sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
SP, out = sys.argv[1], sys.argv[2]; anim, k = (sys.argv[3], int(sys.argv[4])) if len(sys.argv) > 4 else ('idle', 0)
M = json.load(open(f'{SP}/meta.json')); FX, FY = M['FX'], M['FY']
AX = {'front': 384, 'q34': 646, 'side': 918, 'back': 1182}; G = 508
sheet = Image.open(__file__.rsplit('/recerca/', 1)[0] + '/original.png').convert('RGB')
font = ImageFont.load_default(size=18)
cols = []
for v, ax in AX.items():
    x0, x1, y0, y1 = ax - 190, ax + 190, 0, 525
    o = np.asarray(sheet.crop((x0, y0, x1, y1))).astype(float)
    paper = np.array([240, 223, 215.]); so = np.linalg.norm(o - paper, axis=2) > 40
    r = Image.open(f'{SP}/{v}_{anim}_{k:02d}.png').crop((FX - 190, FY - G, FX + 190, FY - G + 525))
    ra = np.asarray(r)[..., 3] > 100
    bg = Image.new('RGBA', r.size, (240, 223, 215, 255)); bg.alpha_composite(r)
    x = np.full(so.shape + (3,), 255, np.uint8); x[so & ~ra] = (40, 110, 230); x[ra & ~so] = (230, 50, 40); x[so & ra] = (60, 60, 60)
    row = Image.new('RGB', (380 * 3, 525 + 26), 'white'); row.paste(sheet.crop((x0, y0, x1, y1)), (0, 26)); row.paste(bg.convert('RGB'), (380, 26)); row.paste(Image.fromarray(x), (760, 26))
    ImageDraw.Draw(row).text((6, 4), f'{v}: original | rig ({anim} {k + 1}) | siluetes (blau = només original, vermell = només rig)', fill='black', font=font)
    cols.append(row)
im = Image.new('RGB', (cols[0].width * 2, cols[0].height * 2), 'white')
for i, c in enumerate(cols): im.paste(c, ((i % 2) * c.width, (i // 2) * c.height))
im.save(out)
