# Bakes the game's atlas from the picked art, «B-nb2 Calder de banyes» (../pixel-fire-props/nb): the cauldron with each of
# the four flames, side by side, without glow (the game adds a live one).
# Run from this folder: uv run --with pillow --with numpy --with scipy python -I braser.py
from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage

NB = '../pixel-fire-props/nb/nb-braser-2'
X, Y, W, H, K = -24, -292, 976, 1248, 0.25  # each cell's box in the stand art's px (braser.js's CELL) and atlas px per unit
S, CX, BASE = 1.43, 464, 379                # the flames' scale, middle and bottom on the stand, as in nb-braser-2-full.png
rim = lambda x: 312 - 0.00052 * (x - CX) ** 2  # the mouth's front inner edge: the flame is behind it

stand = Image.open(f'{NB}-stand.png').convert('RGBA')
# the belly: the vents are painted over in the body's iron and a plain plate takes the belt counter (owner, 7 Dec 2026);
# PLATE is braser.js's BELLY
PLATE, BODY, LINE = (150, 420, 778, 750), (66, 58, 71), (41, 13, 9)
px = np.asarray(stand).copy()
band = ndimage.binary_erosion(px[..., 3] > 200, iterations=16)
band[:415] = band[755:] = False
px[band, :3] = BODY
stand = Image.fromarray(px)
draw = ImageDraw.Draw(stand)
draw.rounded_rectangle(PLATE, 40, fill=(52, 45, 57), outline=LINE, width=12)
draw.line((PLATE[0] + 40, PLATE[1] + 22, PLATE[2] - 40, PLATE[1] + 22), fill=(92, 82, 100), width=8)
mask = Image.new('L', (W, H), 0)
ImageDraw.Draw(mask).polygon([(0, 0), (W, 0), *[(x - X, rim(x) - Y) for x in range(X + W, X - 1, -4)]], fill=255)
atlas = Image.new('RGBA', (round(4 * W * K), round(H * K)))
for f in range(4):
    flame = Image.open(f'{NB}-flame-{f + 1}.png').convert('RGBA')
    flame = flame.resize((round(flame.width * S), round(flame.height * S)), Image.LANCZOS)
    layer = Image.new('RGBA', (W, H))
    layer.paste(flame, (round(CX - flame.width / 2) - X, round(BASE + 8 * S - flame.height) - Y))  # 8: the art's margin
    layer.putalpha(Image.composite(layer.getchannel('A'), Image.new('L', (W, H)), mask))
    cell = Image.new('RGBA', (W, H))
    cell.paste(stand, (-X, -Y))
    cell.alpha_composite(layer)
    atlas.paste(cell.resize((round(W * K), round(H * K)), Image.LANCZOS), (round(f * W * K), 0))
atlas.save('../../../public/jocs/pixel-fire/sprites/braser.webp', quality=90, alpha_quality=100, method=6)
