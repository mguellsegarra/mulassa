# usage: clean.py <original.png> <out_clean4x.png>
# Re-inks the approved sheet at 4x without an AI upscaler: the colours (soft, low-frequency shading) are a cubic upscale
# of the sheet itself; the dark ink (outlines, decals) is laid over them as a threshold of the upscaled darkness, so it is
# crisp and smooth. The red cloth is lightly flattened. The paper (and its grain) becomes transparency, edges kept sharp.
import sys, numpy as np, cv2
from scipy import ndimage as ndi
src, out = sys.argv[1:3]
K = 4
im = cv2.imread(src).astype(np.float32)
H, W = im.shape[:2]
V = im.max(axis=2)                                   # the ink is dark in every channel; red, skin, jute and gold are not
paper = np.median(im[560:580, 250:300].reshape(-1, 3), axis=0)
dist = np.linalg.norm(im - paper, axis=2)

ink = np.clip((92 - V) / 34, 0, 1)                   # 1 = ink, 0 = colour (soft at 1x); goggle browns stay colour
ink_core = ink > .5
col = im.copy()
red_at = lambda c: (c[..., 2] > 140) & (c[..., 1] < 90) & (c[..., 0] < 90)
def spread(img, w, s):
    num = cv2.GaussianBlur(img * w[..., None], (0, 0), s); den = cv2.GaussianBlur(w.astype(np.float32), (0, 0), s)[..., None]
    return num / np.maximum(den, 1e-4), den[..., 0]
bil = cv2.bilateralFilter(col, 7, 18, 3); rm = red_at(col) & ~ink_core; col[rm] = bil[rm]
# the ink's own colour (outline black vs decal brown), spread the same way
inkc, _ = spread(im, ink_core & (V < 70), 1.5)

up = lambda a, it=cv2.INTER_CUBIC: cv2.resize(a, (W * K, H * K), interpolation=it)
ink4 = up(ink); col4 = up(col); inkc4 = up(inkc)
a_ink = np.clip((ink4 - .5) / .3 + .5, 0, 1)         # ~2 px antialias band at 4x; faint fold lines stay faint, not dotted
# silhouette: the paper connected to the border, found on the upscaled distance, edge kept sharp the same way
dist4 = up(dist)
bg = dist4 < 30
lbl, n = ndi.label(bg)
edge = np.unique(np.r_[lbl[0], lbl[-1], lbl[:, 0], lbl[:, -1]]); edge = edge[edge > 0]
sizes = ndi.sum(bg, lbl, range(1, n + 1))
pockets = np.flatnonzero(sizes > 1600) + 1           # closed paper pockets (between legs, pole and arm)
bgm = np.isin(lbl, np.union1d(edge, pockets))
# small pockets too (a notch of paper at a collar), but only of the paper's own colour: skin and eye glints are not paper
small = bg & ~bgm & (dist4 < 16)
lbl2, n2 = ndi.label(small); s2 = ndi.sum(small, lbl2, range(1, n2 + 1))
bgm |= np.isin(lbl2, np.flatnonzero(s2 > 40) + 1)
band = cv2.dilate(bgm.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
# every edge of the figure is outline, so where the paper is near the silhouette is the outline's own outer edge
alpha = np.where(band, np.clip((cv2.GaussianBlur(ink4, (0, 0), 1.5) - .42) / .2 + .5, 0, 1), 1.0)
alpha[bgm & ~band] = 0
rgb = col4 * (1 - a_ink[..., None]) + inkc4 * a_ink[..., None]
rgb = np.where(band[..., None], inkc4, rgb)
outim = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
cv2.imwrite(out, outim)
print('ok', outim.shape)
