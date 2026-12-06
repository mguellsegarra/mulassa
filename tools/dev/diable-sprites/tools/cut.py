# usage: cut.py <clean4x.png> <outdir> [overlay]
# Cuts the layers from the re-inked sheet (clean.py), adds the hidden cloth under every joint and outlines each cut edge,
# so no turn of a limb opens a gap. `overlay` writes coloured QA overlays of the claims instead.
import sys, os, json, numpy as np, cv2
sys.path.insert(0, os.path.dirname(__file__))
from cuts import VIEWS, EYES
src, out = sys.argv[1:3]; overlay = len(sys.argv) > 3
im = cv2.imread(src, cv2.IMREAD_UNCHANGED).astype(np.float32)   # BGRA, 4 px per sheet px
K, OUT = 4, 2                  # source scale, texture pixels per sheet pixel
LINE = 3.2 * K                 # the sheet's outline width
INK = np.array([17, 18, 22], np.float32)   # BGR of the outline (#161211)

def poly(pts, shape, ox, oy):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.array([((x - ox) * K, (y - oy) * K) for x, y in pts], np.int32)], 255, cv2.LINE_8)
    return m > 0

def spread(rgb, w, s):         # normalised convolution: a smooth continuation of the colours under w
    num = cv2.GaussianBlur(rgb * w[..., None], (0, 0), s); den = cv2.GaussianBlur(w.astype(np.float32), (0, 0), s)[..., None]
    return num / np.maximum(den, 1e-4)

is_red = lambda c: (c[..., 2] > 140) & (c[..., 1] < 90) & (c[..., 0] < 90)

def outline(rgba, edge_ok, width=LINE):    # outline (inside the piece) along the edges in edge_ok
    U = rgba[..., 3] > 127
    dt = cv2.distanceTransform(U.astype(np.uint8), cv2.DIST_L2, 5)
    s = np.clip(width - dt + .5, 0, 1) * U * edge_ok
    rgba[..., :3] = rgba[..., :3] * (1 - s[..., None]) + INK * s[..., None]

def save(rgba, x0, y0, name, view, meta, pivot, extra=None):
    a = rgba[..., 3] > 0; ys, xs = np.where(a)
    pad = 8; by0, by1, bx0, bx1 = max(0, ys.min() - pad), ys.max() + pad, max(0, xs.min() - pad), xs.max() + pad
    by0 -= by0 % 2; bx0 -= bx0 % 2
    crop = rgba[by0:by1, bx0:bx1]
    crop = cv2.resize(crop, (crop.shape[1] * OUT // K, crop.shape[0] * OUT // K), interpolation=cv2.INTER_AREA)
    os.makedirs(f'{out}/{view}', exist_ok=True)
    cv2.imwrite(f'{out}/{view}/{name}.png', np.clip(crop, 0, 255).astype(np.uint8))
    if meta is not None:
        meta[name] = {'x': x0 + bx0 / K, 'y': y0 + by0 / K, 'w': crop.shape[1], 'h': crop.shape[0], 'pivot': pivot, **(extra or {})}
    return crop

cols = [(0,0,255),(0,200,0),(255,0,0),(0,200,200),(200,0,200),(200,200,0),(0,128,255)]
meta = {}
for v, d in VIEWS.items():
    x0, y0, x1, y1 = d['box']
    sub = im[y0*K:y1*K, x0*K:x1*K]; H, W = sub.shape[:2]
    fig = sub[..., 3] > 20
    P = lambda pts: poly(pts, (H, W), x0, y0)
    corridor = np.zeros((H, W), bool)
    if d['pole']:
        ax, ay, bx, by, hw = d['pole']; c = np.zeros((H, W), np.uint8)
        cv2.line(c, (int((ax-x0)*K), int((ay-y0)*K)), (int((bx-x0)*K), int((by-y0)*K)), 255, int(hw * 2 * K))
        corridor = c > 0
    RED = np.median(sub[fig & is_red(sub)][:, :3], axis=0)
    taken = corridor.copy(); masks = {}
    if overlay: o = sub[..., :3].copy()
    for i, (name, pts) in enumerate(d['claims']):
        m = P(pts) & fig & ~taken
        if name == 'fist' and d['pole']:   # the fist keeps the pole pixels it covers (none: the fingers are in front)
            m = P(pts) & fig & ~(taken & ~corridor)
            glove = cv2.dilate((m & is_red(sub)).astype(np.uint8), np.ones((int(LINE) + 4,) * 2, np.uint8)) > 0
            m &= ~corridor | glove   # the pole above and below the fist goes; the fist's own outline stays
        n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8)
        if n > 2 and name != 'torso': m = lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
        elif n > 2: m = np.isin(lab, 1 + np.flatnonzero(st[1:, cv2.CC_STAT_AREA] > 400))   # no specks
        taken |= m
        if name: masks[name] = m
        if overlay:
            c = np.array(cols[i % len(cols)], np.float32); o[m] = o[m] * .5 + c * .5
    if overlay:
        for name, ps in d['extra'].items():
            for pts in ps: cv2.polylines(o, [np.array([((x - x0) * K, (y - y0) * K) for x, y in pts], np.int32)], True, (255, 255, 0), 3)
        cv2.imwrite(f'{out}/ov_{v}.png', cv2.resize(o, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)); continue
    meta[v] = {'box': d['box'], 'grip': d['grip'], 'pieces': {}}
    others_all = fig & ~corridor
    for name, m in masks.items():
        rgba = np.zeros((H, W, 4), np.float32); rgba[..., :3] = sub[..., :3]; rgba[..., 3] = sub[..., 3] * m
        own = m & is_red(sub)
        synth = np.zeros((H, W), bool)
        for pts in d['extra'].get(name, []): synth |= P(pts)
        if name in d.get('caps', {}):
            c = np.zeros((H, W), np.uint8); px, py = d['pivots'][name]
            cv2.circle(c, (int((px - x0) * K), int((py - y0) * K)), int(d['caps'][name] * K), 255, -1); synth |= c > 0
        if name == 'torso' and 'head' in masks:   # cloth under the hood too, so a nodding head never shows a gap
            synth |= masks['head'] & (cv2.dilate(m.astype(np.uint8), np.ones((40, 40), np.uint8)) > 0)
        if name.startswith('leg'):   # a trouser's hidden cloth stays inside its own outline, except the top under the jacket
            hull = np.zeros((H, W), np.uint8); cv2.fillPoly(hull, [cv2.convexHull(np.argwhere(m)[:, ::-1].astype(np.int32))], 255)
            synth &= (hull > 0) | (np.arange(H)[:, None] < np.argwhere(m)[:, 0].min() + 8 * K)
        synth &= ~m
        if synth.any():
            fill = spread(sub[..., :3], own, 14 * K) if own.any() else np.broadcast_to(RED, (H, W, 3))
            fill = np.where(np.isfinite(fill), fill, RED) * .88   # hidden cloth is in the shade of what covered it
            rgba[synth, :3] = fill[synth]; rgba[synth, 3] = 255
        if name == 'torso' and d.get('hem_clone'):   # the hem flames hidden by the arm: the visible ones, repeated, mirrored
            sx0, sy0, sx1, sy1 = d['hem_clone']; tx0, tx1 = d['hem_span']
            src_ = rgba[(sy0-y0)*K:(sy1-y0)*K, (sx0-x0)*K:(sx1-x0)*K].copy(); tw = src_.shape[1]
            for i, tx in enumerate(range((tx0 - x0) * K, (tx1 - x0) * K, tw)):
                t = src_ if i % 2 else src_[:, ::-1]
                reg = rgba[(sy0-y0)*K:(sy1-y0)*K, tx:tx + tw]; t = t[:, :reg.shape[1]]
                ok = synth[(sy0-y0)*K:(sy1-y0)*K, tx:tx + tw] & (t[..., 3] > 200)
                reg[ok] = t[ok]
        if name.startswith('leg'):   # the floor line under the feet is not part of the shoe
            fl = np.zeros((H, W), bool); fl[int((509 - y0) * K):] = True
            rgba[fl, 3] = 0
        # outline every edge that was cut against another part of the figure (a sheet edge already has its own)
        # (a seam inside the figure gets a fold-weight line; where cloth meets the air, the full outline)
        U = rgba[..., 3] > 127
        seam = cv2.dilate((others_all & ~U).astype(np.uint8), np.ones((int(LINE) + 3,) * 2, np.uint8)) > 0
        air = cv2.dilate((~fig).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & synth   # invented cloth meets air
        if name in d.get('caps', {}): air |= synth   # the cap is hidden at rest: outline all of it for when it shows
        for pts in d.get('nostroke', {}).get(name, []): seam &= ~P(pts); air &= ~P(pts)
        outline(rgba, (seam & ~air).astype(np.float32), 2.0 * K)
        outline(rgba, air.astype(np.float32))
        crop = save(rgba, x0, y0, name, v, meta[v]['pieces'], d['pivots'].get(name, d['grip']))
        if name == 'head' and EYES[v]:
            b = rgba.copy(); px = b[b[..., 3] > 200][:, :3]
            skin = px[(px[:, 2] > 215) & (px[:, 1] > 150) & (px[:, 1] < 210) & (px[:, 0] > 110) & (px[:, 0] < 190)]
            sk = tuple(float(t) for t in np.median(skin, axis=0))
            for ex, ey, er in EYES[v]:
                c = (int((ex - x0) * K), int((ey - y0) * K)); r = int(er * K)
                cv2.circle(b, c, int(r * .78), sk + (255.,), -1, cv2.LINE_AA)
                cv2.ellipse(b, (c[0], c[1] - int(r * .12)), (int(r * .55), int(r * .3)), 0, 15, 165, (22., 18., 17., 255.), int(r * .2), cv2.LINE_AA)
            save(b, x0, y0, 'head_blink', v, None, None)
        if name == 'leg_a' and v == 'side':   # the far leg: the near one with its flames mirrored, in shadow
            f = rgba.copy(); inner = cv2.erode((f[..., 3] > 200).astype(np.uint8), np.ones((int(LINE * 1.6),) * 2, np.uint8)) > 0
            shoe = int((488 - y0) * K)
            for yy in range(shoe):
                xs = np.flatnonzero(inner[yy])
                if len(xs) > 1:
                    a, b2 = xs[0], xs[-1] + 1; f[yy, a:b2, :3] = f[yy, a:b2, :3][::-1]
            f[..., :3] *= np.array([.74, .74, .8], np.float32)   # in shadow, a touch cooler
            p = meta[v]['pieces']['leg_a']
            save(f, x0, y0, 'leg_b', v, meta[v]['pieces'], p['pivot'])
    # the holding arm's sleeve when the sheet hides it: a tube from the shoulder to the grip, cuff band and flame at the wrist
    if 'sleeve' in d:
        sx, sy = d['sleeve']['shoulder']; gx, gy = d['grip']; w = d['sleeve']['w']
        rgba = np.zeros((H, W, 4), np.float32)
        S = np.array([(sx - x0) * K, (sy - y0) * K]); G = np.array([(gx - x0) * K, (gy - y0) * K])
        tube = np.zeros((H, W), np.uint8); cv2.line(tube, tuple(S.astype(int)), tuple(G.astype(int)), 255, int(w * K)); cv2.circle(tube, tuple(S.astype(int)), int(w * K / 2), 255, -1)
        tube = tube > 0
        ax_ = (G - S) / np.linalg.norm(G - S); nrm = np.array([-ax_[1], ax_[0]])
        yy, xx = np.mgrid[0:H, 0:W]; along = (xx - S[0]) * ax_[0] + (yy - S[1]) * ax_[1]; across = (xx - S[0]) * nrm[0] + (yy - S[1]) * nrm[1]
        L = np.linalg.norm(G - S)
        shade = np.clip(1 + .18 * np.sign(nrm[0] or 1) * across / (w * K / 2) * -1, .8, 1.15)   # lit from the upper left like the sheet
        rgba[tube, :3] = RED * shade[tube][:, None]; rgba[tube, 3] = 255
        cuff = tube & (along > L - 10 * K) & (along < L - 2 * K)
        rgba[cuff, :3] = np.array([26, 30, 42], np.float32)
        outline(rgba, np.ones((H, W), np.float32))
        save(rgba, x0, y0, 'sleeve_hold', v, meta[v]['pieces'], [sx, sy], {'end': [gx, gy]})
    if v == 'back':   # the front fist, mirrored, grips the maça on the back view
        fg = VIEWS['front']['grip']; p = meta['front']['pieces']['fist']
        bx = d['grip'][0] - (p['x'] + p['w'] / OUT - fg[0])
        by = d['grip'][1] - (fg[1] - p['y'])
        os.makedirs(f'{out}/back', exist_ok=True)
        img = cv2.imread(f'{out}/front/fist.png', cv2.IMREAD_UNCHANGED)[:, ::-1]
        cv2.imwrite(f'{out}/back/fist.png', img)
        meta[v]['pieces']['fist'] = {'x': bx, 'y': by, 'w': p['w'], 'h': p['h'], 'pivot': d['grip']}
if not overlay: json.dump(meta, open(f'{out}/cuts.json', 'w'), indent=1)
