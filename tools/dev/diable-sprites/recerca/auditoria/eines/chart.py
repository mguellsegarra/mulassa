# head height and contact-foot penetration per frame (two loops of the walk), side / q34 / front
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
SP = sys.argv[1]; F = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 18)
M = json.load(open(f'{SP}/frames/meta.json')); FY = M['FY']
W, H, L = 1100, 620, 70
im = Image.new('RGB', (W, H), 'white'); g = ImageDraw.Draw(im)
g.text((L, 8), 'Camina: alçada del cap (a dalt) i peu ficat sota terra (a baix), 2 cicles, px del full (cos ≈ 455 px)', fill='black', font=F)
cols = {'side': (220, 40, 30), 'q34': (30, 110, 220), 'front': (30, 150, 60)}
def pen(id):
    lows = []
    for n in ('leg_a', 'leg_b'):
        a = np.array(Image.open(f'{SP}/frames/layers/{id}/{n}.png'))[..., 3] > 40; lows.append(np.nonzero(a.any(1))[0][-1])
    return max(lows) - FY
xs = lambda i: L + i * (W - L - 30) / 23
for v, c in cols.items():
    fs = [f for f in M['frames'] if f['v'] == v and f['a'] == 'walk'] * 2
    hy = []; pe = []
    for f in fs:
        hd = np.array(Image.open(f"{SP}/frames/layers/{f['id']}/head.png"))[..., 3] > 40; hy.append(np.nonzero(hd.any(1))[0][0]); pe.append(pen(f['id']))
    P = [(xs(i), 60 + (y - 400) * 4) for i, y in enumerate(hy)]; g.line(P, fill=c, width=3)
    for p in P: g.ellipse([p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4], fill=c)
    Q = [(xs(i), 420 + e * 6) for i, e in enumerate(pe)]; g.line(Q, fill=c, width=3)
    for i, q in enumerate(Q): g.ellipse([q[0] - 4, q[1] - 4, q[0] + 4, q[1] + 4], fill=c)
    g.text((W - 180, 40 + list(cols).index(v) * 24), {'side': 'perfil', 'q34': 'tres quarts', 'front': 'frontal'}[v], fill=c, font=F)
g.line([(L, 420), (W - 20, 420)], fill='black', width=1); g.text((5, 410), 'terra', fill='black', font=F)
for y in (0, 10, 20):
    g.text((5, 420 + y * 6 - 9), f'+{y}', fill='gray', font=F)
for i in range(24):
    g.text((xs(i) - 5, H - 30), str(i % 12 + 1), fill='black', font=F)
    if i % 6 == 0: g.line([(xs(i), 40), (xs(i), H - 40)], fill=(200, 200, 200))
g.text((L, 330), 'cap: amunt = més alt. Cada línia gris = aterratge (fotogrames 1 i 7): el cap cau 25-27 px en 1 fotograma', fill='black', font=F)
im.save(f'{SP}/aud/grafic_camina_cap_i_peus.png')
