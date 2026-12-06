# Paint-over of the reference captures for the ambient proposal (not game code).
# uv run --python 3.11 --with numpy --with pillow tools/dev/ambient/fable/mockup.py
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).parent
REF = HERE.parent / 'ref'
W, H = 786, 1704
SQ = 0.707  # a circle on the ground is an ellipse this flat under the 45° camera
rng = np.random.default_rng(7)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def pool(cx, cy, r, power=2.0):
    d = np.hypot((xx - cx) / r, (yy - cy) / (r * SQ))
    return np.exp(-(d ** power) * 2.2)


def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255


def cobbles():
    # llambordes seen from the camera: offset rows, dark joints, each stone its own tone
    cw, ch = 66, 46
    row = np.floor(yy / ch)
    x2 = xx + ((np.sin(row * 91.7) * 9973.1) % 1) * cw + 15 * np.sin(xx / 41 + row * 5.3)   # uneven widths, so it is paving and not a brick wall
    col = np.floor(x2 / cw)
    tone = (np.sin(col * 12.9898 + row * 78.233) * 43758.5453) % 1
    fx, fy = (x2 % cw) / cw, (yy % ch) / ch
    joint = np.minimum(np.minimum(fx, 1 - fx) * cw, np.minimum(fy, 1 - fy) * ch)
    bevel = smooth(0.5, 5.0, joint)
    return (0.78 + 0.22 * tone) * (0.55 + 0.45 * bevel) * (0.94 + 0.12 * fy)


def crowd():
    # the public at the bottom edge: black heads, hats and scarves, a rim of fire light on top
    s = 2
    im = Image.new('RGBA', (W * s, H * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for base, x, rim in ((H - 62, -20, (190, 96, 40, 255)), (H - 20, 22, (255, 150, 60, 255))):
      while x < W + 40:
        r = int(rng.integers(22, 28)); cy = base - int(rng.integers(0, 12)); dark = (6, 4, 9, 255)
        hat = rng.random() < .4
        for dy, c in ((0, rim), (4, dark)):
            d.rounded_rectangle([(x - r * 1.8) * s, (cy + r * 1.1 + dy) * s, (x + r * 1.8) * s, (cy + r * 7) * s], radius=r * s, fill=c)
            d.ellipse([(x - r) * s, (cy - r + dy) * s, (x + r) * s, (cy + r + dy) * s], fill=c)
            if hat: d.ellipse([(x - r * 1.75) * s, (cy - r * .9 + dy) * s, (x + r * 1.75) * s, (cy - r * .2 + dy) * s], fill=c)   # straw hat
        x += int(rng.integers(66, 86))
    return np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255


def render(name, out, diables, burst=None):
    src = np.asarray(Image.open(REF / name).convert('RGB'), np.float32) / 255
    mx, mn = src.max(2), src.min(2)
    sat = (mx - mn) / np.maximum(mx, 1e-3)
    lum = src @ np.array([.299, .587, .114], np.float32)

    # what must stay as it is: blocks, diables, sparks (saturated) and the white counts; closed so their outlines stay too
    obj = np.maximum(smooth(.26, .40, sat) * smooth(.12, .2, mx), smooth(.80, .92, mx))
    m = Image.fromarray((obj * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9))
    obj = np.maximum(obj, blur(np.asarray(m, np.float32) / 255, 1.2))
    obj = np.maximum(obj, np.hypot(xx - 710, yy - 76) < 47)  # restart button
    env = 1 - np.clip(obj, 0, 1)

    # stone albedo: the rotllana and slots keep their drawing, the flat ground gets llambordes
    belt = smooth(.27, .36, lum)
    ground = cobbles() * (0.55 + 1.6 * np.clip(lum - .12, 0, .2))   # block shadows stay darker
    albedo = ground * (1 - belt) * .62 + belt * np.clip(lum * 1.75, 0, .78)

    # light map: every carretilla throws a pool on the ground, the plaça has one hanging lamp, doors spill from the top
    flick = lambda: rng.uniform(.85, 1.1)
    light = .30 * pool(393, 600, 430) + .16 * pool(393, 1230, 380)
    for cx, cy, k in diables:
        light += k * flick() * pool(cx, cy + 30, 175) + .5 * k * pool(cx, cy + 20, 70)
    for cx in (130, 393, 656):   # arcade openings
        w = 62 + (yy / 230) * 70
        light += .55 * np.exp(-((xx - cx) / w) ** 4) * np.exp(-(yy / 190) ** 2)
    if burst:
        bx, by, k = burst
        light = light * 1.25 + k * pool(bx, by, 260) + 1.4 * k * pool(bx, by, 90)
    vig = 1 - .82 * smooth(.45, 1.15, np.hypot((xx - 393) / 520, (yy - 640) / 1000))
    light *= vig

    cool = np.array([.085, .08, .135], np.float32)    # moonless blue-violet in the shadows
    warm = np.array([1.00, .50, .17], np.float32)      # ~1900 K
    hot = np.array([1.00, .86, .58], np.float32)       # the core of a pool goes to straw, not to orange
    col = albedo[..., None] * (cool * ((.75 + .5 * vig) * (1 + 1.5 * belt))[..., None] + warm * light[..., None] * 1.35 + hot * (np.clip(light - .75, 0, 2) * .55)[..., None])

    # smoke: lit from inside, under the pieces only
    n = rng.random((H // 48 + 2, W // 48 + 2)).astype(np.float32)
    haze = np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255
    haze = smooth(.42, .9, haze) * (0.25 + light) * .16
    col += haze[..., None] * np.array([1.0, .62, .34], np.float32)

    # embers rising all over, sparks that landed round each carretilla (fewer over the drawing)
    em = np.zeros((H, W, 3), np.float32)
    pts = [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(.3, .9)) for _ in range(130)]
    for cx, cy, _ in diables:
        pts += [(cx + rng.normal(0, 85), cy + 35 + rng.normal(0, 55), rng.uniform(.5, 1)) for _ in range(34)]
    for px, py, a in pts:
        if 170 < px < 620 and 320 < py < 860 and rng.random() < .85: continue
        x0, y0 = int(px), int(py)
        if 1 <= x0 < W - 2 and 1 <= y0 < H - 2:
            em[y0:y0 + 2, x0:x0 + 2] += a * np.array([1, rng.uniform(.35, .7), .12], np.float32)
    glow = np.stack([blur(em[..., i], 3) for i in range(3)], 2) * 3
    col = np.clip(col, 0, 1) + (em + glow) * env[..., None]

    # the arcade's pillars across the top: the village is there by what stands in the light
    wall = np.clip((58 - yy) / 2, 0, 1)
    door = sum(np.clip((40 - np.abs(xx - cx)) / 3, 0, 1) for cx in (130, 393, 656)) * np.clip((yy - 4) / 3, 0, 1)
    lit = np.array([1.0, .58, .22], np.float32) * (.18 + .82 * (yy / 58) ** 2)[..., None]   # a doorway: dark inside, bright on the threshold
    stone = np.array([.10, .07, .075], np.float32) * (.6 + .5 * cobbles())[..., None]
    col = col * (1 - wall[..., None]) + wall[..., None] * (stone * (1 - door[..., None]) + lit * door[..., None])

    out_img = col * env[..., None] + src * (1 - env[..., None])
    c = crowd()
    c[..., 3] *= (1 - .7 * blur(np.clip(obj, 0, 1), 6))   # the queue wins over the public
    out_img = out_img * (1 - c[..., 3:]) + c[..., :3] * c[..., 3:]
    Image.fromarray((np.clip(out_img, 0, 1) * 255).astype(np.uint8)).save(HERE / out)


render('joc-inici.png', 'mockup-nit.png', [(278, 950, 1.0), (515, 950, 1.0), (720, 690, .9), (720, 915, .9)])
render('joc-volta.png', 'mockup-esclat.png', [(85, 160, .9), (310, 150, .9), (722, 465, 1.0), (722, 710, 1.0)], burst=(560, 515, 1.1))
