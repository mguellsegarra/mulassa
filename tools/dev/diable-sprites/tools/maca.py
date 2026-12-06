# usage: maca.py <clean4x.png> <outdir>   The Valls maça as its own piece, straight from the sheet: the mallet head and the
# pole are cut from the sheet's own «MAÇA» panel (where it is drawn upright), the pole run down to the diable's length.
# On top: the thin iron spike through the head and the carretilla impaled on it, drawn in the sheet's chunky style.
# Units are sheet pixels; worked at 4x, saved at 2x like the other pieces.
import sys, os, json, numpy as np, cv2
src, out = sys.argv[1:3]
K, OUT = 4, 2
sheet = cv2.imread(src, cv2.IMREAD_UNCHANGED).astype(np.float32)
INK = np.array([17, 18, 22], np.float32)                  # BGR #161211
HEAD_BOX = (1362, 49, 1430, 87)                            # the panel's mallet head (x0, y0, x1, y1), pole joins at y 82
POLE_X, POLE_ROWS = (1389, 1405), (100, 228)               # a clean stretch of the panel's pole, repeated down
POLE_CX = 1396.5
LENGTH = 486                                               # head centre to the pole's foot, as long as on the figure views
HEAD_CY = 68
SPIKE, CAR_GAP, CAR_W, CAR_H = 34, 6, 14, 26               # spike above the head top; carretilla: gap, width, height
W, H = 84, LENGTH + 14 + SPIKE + 12
ox, oy = W / 2, H - 4                                      # the pole's foot in the image (sheet px)
img = np.zeros((H * K, W * K, 4), np.float32)
def put(part, x, y):                                       # paste a 4x part with its top-left at sheet (x, y) of the image
    X, Y = int(round(x * K)), int(round(y * K)); h, w = part.shape[:2]
    a = part[..., 3:] / 255; reg = img[Y:Y + h, X:X + w]
    reg[..., :3] = reg[..., :3] * (1 - a) + part[..., :3] * a; reg[..., 3:] = np.maximum(reg[..., 3:], part[..., 3:])
# the pole: the panel's stretch from the head down to the foot, its foot rounded
px0, px1 = POLE_X; seg = sheet[POLE_ROWS[0] * K:POLE_ROWS[1] * K, px0 * K:px1 * K]
top = oy - LENGTH + 12   # the stretch drawn out to length (the pole is even along it, so no seam shows)
put(cv2.resize(seg, (seg.shape[1], int((oy - top) * K)), interpolation=cv2.INTER_LINEAR), ox - (POLE_CX - px0), top)
yy, xx = np.mgrid[0:H * K, 0:W * K] / K
r = 4.6; foot = (yy > oy - r) & ((xx - ox) ** 2 + (yy - (oy - r)) ** 2 > r * r)
img[foot, 3] = 0
# the head from the panel
hx0, hy0, hx1, hy1 = HEAD_BOX
put(sheet[hy0 * K:hy1 * K, hx0 * K:hx1 * K], ox - (POLE_CX - hx0), oy - LENGTH - (HEAD_CY - hy0))
head_top = oy - LENGTH - 14
# the spike: a thin tapered iron rod out of the head's top
spike = np.array([(ox - 1.8, head_top + 1), (ox + 1.8, head_top + 1), (ox + .5, head_top - SPIKE), (ox - .5, head_top - SPIKE)])
m = np.zeros(img.shape[:2], np.uint8); cv2.fillPoly(m, [(spike * K).astype(np.int32)], 255, cv2.LINE_AA)
a = m[..., None] / 255.; img[..., :3] = img[..., :3] * (1 - a) + np.array([44, 42, 46], np.float32) * a; img[..., 3:] = np.maximum(img[..., 3:], a * 255)
# the carretilla: a brown-paper tube on the spike, tied with two strings, its mouth charred; the sheet's thick outline
cy1 = head_top - CAR_GAP; cy0 = cy1 - CAR_H                # bottom, top
tube = np.zeros(img.shape[:2], bool)
tube |= (np.abs(xx - ox) <= CAR_W / 2) & (yy >= cy0) & (yy <= cy1)
tube |= ((xx - ox) / (CAR_W / 2)) ** 2 + ((yy - cy1) / 2.6) ** 2 <= 1
t = np.clip((xx - (ox - CAR_W / 2)) / CAR_W, 0, 1)
PAPER, HI, LO = np.array([86, 132, 178.]), np.array([140, 186, 222.]), np.array([52, 82, 118.])   # BGR kraft paper
col = PAPER * (1 - 0) + 0
g = np.clip(1 - np.abs(t - .3) / .3, 0, 1)[..., None]; d = np.clip((t - .62) / .38, 0, 1)[..., None]
col = PAPER * (1 - .7 * g) + HI * .7 * g; col = col * (1 - .6 * d) + LO * .6 * d
for sy in (cy0 + 7, cy1 - 7):                              # string ties
    band = np.abs(yy - sy - (xx - ox) * .08) < .9; col[band] = (40, 52, 74)
dt = cv2.distanceTransform(tube.astype(np.uint8), cv2.DIST_L2, 5) / K
ink = np.clip(2.4 - dt + .5, 0, 1)[..., None]; col = col * (1 - ink) + INK * ink
img[tube, :3] = col[tube]; img[tube, 3] = 255
mouth = ((xx - ox) / (CAR_W / 2)) ** 2 + ((yy - cy0) / 3.2) ** 2 <= 1
img[mouth, :3] = INK; img[mouth, 3] = 255
burn = ((xx - ox) / (CAR_W / 2 - 2.6)) ** 2 + ((yy - cy0) / 1.8) ** 2 <= 1
img[burn, :3] = (30, 58, 110)
coal = ((xx - ox) / (CAR_W / 2 - 4.6)) ** 2 + ((yy - cy0) / 1.0) ** 2 <= 1
img[coal, :3] = (12, 14, 18)
small = cv2.resize(img, (W * OUT, H * OUT), interpolation=cv2.INTER_AREA)
os.makedirs(out, exist_ok=True)
cv2.imwrite(f'{out}/maca.png', np.clip(small, 0, 255).astype(np.uint8))
# foot: the pole's foot in the image; tip: the carretilla's mouth (sparks and the fireball leave from it); head: the mallet's
# centre; all in sheet px of the image. LENGTH: head centre to foot.
json.dump({'w': W * OUT, 'h': H * OUT, 'foot': [ox, oy], 'tip': [ox, cy0], 'head': [ox, oy - LENGTH]}, open(f'{out}/maca.json', 'w'), indent=1)
