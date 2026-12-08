# Bakes the game's atlas from the picked art, «B-nb2 Calder de banyes» (../pixel-fire-props/nb): the cauldron with each of
# the four flames, side by side, without glow (the game adds a live one).
# Run from this folder: uv run --with pillow --with numpy --with scipy --with opencv-python-headless python -I braser.py
from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage
import cv2

NB = '../pixel-fire-props/nb/nb-braser-2'
X, Y, W, H, K = -24, -292, 976, 1248, 0.25  # each cell's box in the stand art's px (braser.js's CELL) and atlas px per unit
S, CX, BASE = 1.43, 464, 379                # the flames' scale, middle and bottom on the stand, as in nb-braser-2-full.png
rim = lambda x: 312 - 0.00052 * (x - CX) ** 2  # the mouth's front inner edge: the flame is behind it

stand = Image.open(f'{NB}-stand.png').convert('RGBA')
# the belly: the vents and their frames are inpainted from the iron round them, so the bowl keeps its own shading (owner,
# 8 Dec 2026: a flat painted band left a grey seam); the belt counter sits straight on it at braser.js's BELLY, no plate
LINE = (41, 13, 9)
px = np.asarray(stand).copy()
r, g, b = (px[..., i].astype(int) for i in range(3))
fire = (r > 150) & (r - b > 80)
fire[:460] = fire[700:] = False
dark = (r > b + 5) & (r + g + b < 200) & (px[..., 3] > 128)
lab, n = ndimage.label(dark)
ids = [i for i in np.unique(lab[ndimage.binary_dilation(fire, iterations=4) & dark]) if i and (lab == i).sum() < 20000]
vents = ndimage.binary_dilation(ndimage.binary_fill_holes(np.isin(lab, ids) | fire), iterations=4)
px[..., :3] = cv2.inpaint(np.ascontiguousarray(px[..., :3]), vents.astype(np.uint8) * 255, 15, cv2.INPAINT_TELEA)
stand = Image.fromarray(px)
# no legs (owner, 8 Dec 2026): below row 600 only the bowl's ellipse stays, fitted to its outline; its bottom gets the
# outline the legs hid, and the middle leg's lines in front of the bowl go under the bowl's own iron
A, YC, B, EDGE = 396.6, 535.4, 266.4, 14
px = np.asarray(stand).astype(float)
yy, xx = np.mgrid[:px.shape[0], :px.shape[1]]
e = ((xx - CX) / A) ** 2 + ((yy - YC) / B) ** 2
d = (1 - e) / np.hypot(2 * (xx - CX) / A ** 2, 2 * (yy - YC) / B ** 2)  # px inside the edge
low = yy > 600
px[low & (d >= EDGE) & (abs(xx - CX) < 70) & (yy >= 725), :3] = (50, 42, 55)
px[low & (yy > 690) & (d < EDGE), :3] = LINE
px[low, 3] *= np.clip(d[low] + 0.5, 0, 1)
stand = Image.fromarray(px.astype(np.uint8))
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
