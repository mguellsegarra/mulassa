# composes the 4 canvases of each captured frame into one 2x2 (3x) or 4x1 (game size) frame with labels
import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
d, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
N = ['Frontal', 'Tres quarts', 'Perfil', 'Esquena']; font = ImageFont.load_default(size=20)
n = len(glob.glob(f'{d}/c0_*.png'))
for i in range(n):
    cs = [Image.open(f'{d}/c{j}_{i:04d}.png').convert('RGBA') for j in range(4)]
    w, h = cs[0].size; big = h > 300
    cols = 2 if big else 4; rows = 4 // cols
    im = Image.new('RGB', (w * cols, (h + 26) * rows), (240, 223, 215)); g = ImageDraw.Draw(im)
    for j, c in enumerate(cs):
        ox, oy = (j % cols) * w, (j // cols) * (h + 26)
        bg = Image.new('RGBA', c.size, (240, 223, 215, 255)); bg.alpha_composite(c); im.paste(bg, (ox, oy + 26))
        g.text((ox + 8, oy + 3), f'{N[j]}  (esq. original, dreta sprite)   t={i/60:.2f}s', fill='black', font=font)
    im.crop((0, 0, im.width // 2 * 2, im.height // 2 * 2)).save(f'{out}/f{i:04d}.png')
