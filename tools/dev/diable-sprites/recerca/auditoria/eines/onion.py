# onion skin (all frames, ghosted, colour per frame) + traces of key points, per view x anim
import json, sys, math, colorsys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
SP, OUT = sys.argv[1], sys.argv[2]
M = json.load(open(f'{SP}/frames/meta.json')); FY = M['FY']
font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 18)
def app(m, p): a, b, c, d, e, f = m; return (a*p[0] + c*p[1] + e, b*p[0] + d*p[1] + f)
def layer(id, n):
    try: return np.array(Image.open(f'{SP}/frames/layers/{id}/{n}.png'))[..., 3] > 40
    except FileNotFoundError: return None
def topmost(mask):
    ys, xs = np.nonzero(mask); i = ys.argmin(); return (xs[ys == ys.min()].mean(), ys.min())
def lowest(mask):
    ys, xs = np.nonzero(mask); return (xs[ys == ys.max()].mean(), ys.max())
by = {}
for f in M['frames']: by.setdefault((f['v'], f['a']), []).append(f)
X0, Y0, X1, Y1 = 170, 200, 630, 900
for (v, a), fs in by.items():
    if a == 'blink': continue
    n = len(fs); W, H = X1 - X0, Y1 - Y0
    on = np.zeros((H, W, 3)); cnt = np.zeros((H, W))
    pts = {k: [] for k in ['cap', 'mà lliure', 'puny', 'punta maça', 'peu A', 'peu B', 'maluc']}
    for i, f in enumerate(fs):
        im = np.array(Image.open(f"{SP}/frames/{f['id']}.png").crop((X0, Y0, X1, Y1))).astype(float)
        al = im[..., 3:] / 255; col = np.array(colorsys.hsv_to_rgb(i / n * .85, .9, .85)) * 255
        lum = im[..., :3].mean(2, keepdims=True) / 255
        on += al * (col * (.35 + .65 * lum)); cnt += al[..., 0]
        hd = layer(f['id'], 'head'); hd = hd if hd is not None else layer(f['id'], 'head_blink')
        x, y = topmost(hd); pts['cap'].append((x, y))
        x, y = lowest(layer(f['id'], 'arm_free')); pts['mà lliure'].append((x, y))
        fm = next(q['m'] for q in f['mats'] if q['n'] == 'fist'); pts['puny'].append(app(fm, M['grip'][v]))
        pts['punta maça'].append(tuple(f['tip']))
        pts['peu A'].append(lowest(layer(f['id'], 'leg_a'))); pts['peu B'].append(lowest(layer(f['id'], 'leg_b')))
        tm = next(q['m'] for q in f['mats'] if q['n'] == 'torso'); pts['maluc'].append(app(tm, M['pieces'][v]['torso']['pivot']))
    on = np.where(cnt[..., None] > 0, on / np.maximum(cnt[..., None], 1), 240)
    bgc = np.array([240, 223, 215.]); a_ = np.clip(cnt / n * 1.0 + (cnt > 0) * .25, 0, 1)[..., None]
    img = Image.fromarray((on * a_ + bgc * (1 - a_)).astype(np.uint8))
    S = 2; img = img.resize((W * S, H * S), Image.LANCZOS); g = ImageDraw.Draw(img)
    g.line([(0, (FY - Y0) * S), (W * S, (FY - Y0) * S)], fill=(42, 111, 219), width=2)
    TC = {'cap': (0, 0, 0), 'mà lliure': (0, 140, 60), 'puny': (200, 0, 160), 'punta maça': (255, 120, 0), 'peu A': (0, 90, 255), 'peu B': (0, 200, 220), 'maluc': (120, 60, 0)}
    for k, P in pts.items():
        Q = [((x - X0) * S, (y - Y0) * S) for x, y in P]
        loop = a in ('walk', 'idle')
        g.line(Q + ([Q[0]] if loop else []), fill=TC[k], width=3)
        for j, q in enumerate(Q): g.ellipse([q[0] - 5, q[1] - 5, q[0] + 5, q[1] + 5], fill=TC[k]); g.text((q[0] + 6, q[1] - 8), str(j + 1), fill=TC[k], font=font)
    yy = 10
    for k, c in TC.items(): g.rectangle([10, yy, 28, yy + 14], fill=c); g.text((34, yy - 3), k, fill='black', font=font); yy += 22
    g.text((10, H * S - 30), f'{v} {a}: pell de ceba ({n} fotogrames, color = ordre) + trajectòries', fill='black', font=font)
    img.save(f'{OUT}/onion_{v}_{a}.png')
    json.dump({k: [[round(float(x), 1), round(float(y), 1)] for x, y in P] for k, P in pts.items()}, open(f'{OUT}/../traces_{v}_{a}.json', 'w'))
print('ok')
