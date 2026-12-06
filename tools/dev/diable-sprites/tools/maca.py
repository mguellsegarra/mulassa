# usage: maca.py <outdir>   Draws the Valls maça as its own piece, in the sheet's style (thick dark outline, flat colours,
# soft shading): a long dark wooden pole as tall as the diable, a chunky charred mallet head across it near the top,
# and the carretilla on a thin spike on top. Units are sheet pixels; drawn at 8x, saved at 2x like the other pieces.
import sys, os, json, numpy as np, cv2
out = sys.argv[1]
S, OUT = 8, 2
INK = (17, 18, 22)                                   # BGR #161211
WOOD, WOOD_HI, CHAR = (26, 31, 42), (52, 64, 86), (16, 18, 24)   # #2a1f1a dark wood, its light side, char
GOLD, GOLD_HI, GOLD_LO = (58, 162, 212), (110, 200, 236), (40, 112, 160)   # #d4a23a
LINE = 3.0
# geometry, origin at the pole's foot, y up (negative in image space)
POLE_W, POLE_TOP = 11, 470                            # the pole runs from the ground to the head
HEAD_W, HEAD_H, HEAD_Y = 62, 28, 470                 # mallet head centre height
SPIKE_W, SPIKE_TOP = 3.6, 532
CAR_W, CAR_H, CAR_Y0 = 17, 34, 500                   # the carretilla tube sits on the spike from y0 up
W, H = 84, 560
ox, oy = W / 2, H - 6                                # pole foot in the image (sheet px)
img = np.zeros((H * S, W * S, 4), np.float32)
P = lambda x, y: (int(round((ox + x) * S)), int(round((oy - y) * S)))

def shape(draw):                                     # a filled shape mask at 8x
    m = np.zeros(img.shape[:2], np.uint8); draw(m); return m > 0

def paint(mask, col, hi=None, lo=None, axis='x', line=LINE):    # flat fill with soft side shading and the thick outline
    ys, xs = np.where(mask)
    if not len(xs): return
    rgb = np.zeros(img.shape[:2] + (3,), np.float32); rgb[:] = col
    if hi is not None:
        t = (np.arange(img.shape[1]) - xs.min()) / max(1, xs.max() - xs.min()) if axis == 'x' else None
        if axis == 'x':
            g = np.clip(1 - np.abs(t - .3) / .3, 0, 1)[None, :, None]; rgb = rgb * (1 - .7 * g) + np.array(hi) * .7 * g
            if lo is not None: d = np.clip((t - .65) / .35, 0, 1)[None, :, None]; rgb = rgb * (1 - .6 * d) + np.array(lo) * .6 * d
        else:
            t = (np.arange(img.shape[0]) - ys.min()) / max(1, ys.max() - ys.min())
            g = np.clip(1 - np.abs(t - .28) / .25, 0, 1)[:, None, None]; rgb = rgb * (1 - .6 * g) + np.array(hi) * .6 * g
            if lo is not None: d = np.clip((t - .6) / .4, 0, 1)[:, None, None]; rgb = rgb * (1 - .5 * d) + np.array(lo) * .5 * d
    dt = cv2.distanceTransform(mask.astype(np.uint8), cv2.DIST_L2, 5)
    ink = np.clip(line * S - dt + .5, 0, 1)[..., None]
    rgb = rgb * (1 - ink) + np.array(INK) * ink
    img[mask, :3] = rgb[mask]; img[mask, 3] = 255

# pole (the foot rounded), then a metal collar under the head
paint(shape(lambda m: (cv2.rectangle(m, P(-POLE_W / 2, POLE_TOP), P(POLE_W / 2, 2), 255, -1), cv2.circle(m, P(0, POLE_W / 2 - 1), int(POLE_W / 2 * S), 255, -1))), WOOD, WOOD_HI)
paint(shape(lambda m: cv2.rectangle(m, P(-POLE_W / 2 - 2.5, HEAD_Y - HEAD_H / 2 + 1), P(POLE_W / 2 + 2.5, HEAD_Y - HEAD_H / 2 - 7), 255, -1)), (70, 80, 92), (130, 140, 150))
# spike: a thin tapered iron rod through the head
spike = np.array([P(-SPIKE_W / 2, HEAD_Y), P(SPIKE_W / 2, HEAD_Y), P(.6, SPIKE_TOP), P(-.6, SPIKE_TOP)], np.int32)
paint(shape(lambda m: cv2.fillPoly(m, [spike], 255)), (60, 62, 66), (120, 120, 124), line=1.2)
# mallet head: a chunky cylinder across the pole, rounded ends, charred towards the ends
hx, hy = HEAD_W / 2, HEAD_H / 2
head = shape(lambda m: (cv2.rectangle(m, P(-hx + 5, HEAD_Y + hy), P(hx - 5, HEAD_Y - hy), 255, -1),
                        cv2.ellipse(m, P(-hx + 5, HEAD_Y), (int(5 * S), int(hy * S)), 0, 0, 360, 255, -1),
                        cv2.ellipse(m, P(hx - 5, HEAD_Y), (int(5 * S), int(hy * S)), 0, 0, 360, 255, -1)))
paint(head, WOOD, WOOD_HI, CHAR, axis='y')
xs = (np.arange(img.shape[1]) / S - ox) / hx                           # charring: darker towards both ends
char = np.clip((np.abs(xs) - .45) / .55, 0, 1)[None, :] * head
img[..., :3] = img[..., :3] * (1 - .55 * char[..., None]) + np.array(CHAR) * .55 * char[..., None]
for x in (-hx + 6, hx - 6):                                            # the end faces' rim
    cv2.ellipse(img, P(x, HEAD_Y), (int(3.4 * S), int((hy - 3) * S)), 0, 0, 360, INK + (255,), int(1.6 * S), cv2.LINE_AA)
for y, x0, x1 in ((HEAD_Y + 5, -18, 10), (HEAD_Y - 4, -8, 20)):         # a little wood grain
    cv2.line(img, P(x0, y), P(x1, y), (14, 16, 20, 255), int(1.2 * S), cv2.LINE_AA)
outline_head = cv2.distanceTransform(head.astype(np.uint8), cv2.DIST_L2, 5)
o = np.clip(LINE * S - outline_head + .5, 0, 1) * head
img[..., :3] = img[..., :3] * (1 - o[..., None]) + np.array(INK) * o[..., None]
# carretilla: a paper tube impaled on the spike, two string ties, a charred mouth on top
cx0, cy0, cy1 = -CAR_W / 2, CAR_Y0, CAR_Y0 + CAR_H
tube = shape(lambda m: (cv2.rectangle(m, P(cx0, cy1), P(-cx0, cy0 + 2), 255, -1),
                        cv2.ellipse(m, P(0, cy0 + 2), (int(CAR_W / 2 * S), int(2.5 * S)), 0, 0, 360, 255, -1)))
paint(tube, GOLD, GOLD_HI, GOLD_LO, line=2.2)
for y in (cy0 + 9, cy1 - 9):
    cv2.line(img, P(cx0 + 1.5, y), P(-cx0 - 1.5, y + 1.2), (30, 52, 92, 255), int(2.2 * S), cv2.LINE_AA)
cv2.ellipse(img, P(0, cy1), (int(CAR_W / 2 * S), int(3.4 * S)), 0, 0, 360, INK + (255,), -1, cv2.LINE_AA)
cv2.ellipse(img, P(0, cy1), (int((CAR_W / 2 - 2.4) * S), int(1.9 * S)), 0, 0, 360, (36, 70, 120, 255), -1, cv2.LINE_AA)
cv2.ellipse(img, P(0, cy1), (int((CAR_W / 2 - 4.2) * S), int(1.1 * S)), 0, 0, 360, (12, 14, 18, 255), -1, cv2.LINE_AA)
small = cv2.resize(img, (W * OUT, H * OUT), interpolation=cv2.INTER_AREA)
os.makedirs(out, exist_ok=True)
cv2.imwrite(f'{out}/maca.png', np.clip(small, 0, 255).astype(np.uint8))
# foot: the pole's foot in the image; tip: the carretilla's mouth (sparks and the fireball leave from it); sheet px
json.dump({'w': W * OUT, 'h': H * OUT, 'foot': [ox, oy], 'tip': [ox, oy - cy1], 'head': [ox, oy - HEAD_Y]},
          open(f'{out}/maca.json', 'w'), indent=1)
