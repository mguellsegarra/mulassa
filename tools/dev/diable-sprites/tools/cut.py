# usage: cut.py <clean4x.png> <outdir> [overlay]
# Cuts the layers from the re-inked sheet (clean.py), adds the hidden cloth under every joint and outlines each cut edge,
# so no turn of a limb opens a gap. `overlay` writes coloured QA overlays of the claims instead.
# Legs come out as a trouser (bent by the rig as a mesh: thigh, knee, shin) and a foot; arms as a sleeve and a glove.
import sys, os, json, numpy as np, cv2
sys.path.insert(0, os.path.dirname(__file__))
from cuts import VIEWS, EYES
src, out = sys.argv[1:3]; overlay = len(sys.argv) > 3
im = cv2.imread(src, cv2.IMREAD_UNCHANGED).astype(np.float32)   # BGRA, 4 px per sheet px
K, OUT = 4, 2                  # source scale, texture pixels per sheet pixel
LINE = 3.2 * K                 # the sheet's outline width
INK = np.array([17, 18, 22], np.float32)   # BGR of the outline (#161211)
HEM = 489                      # sheet y of the trouser hems' bottom (where the espardenya's black upper begins)

def poly(pts, shape, ox, oy):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.array([((x - ox) * K, (y - oy) * K) for x, y in pts], np.int32)], 255, cv2.LINE_8)
    return m > 0

def spread(rgb, w, s):         # normalised convolution: a smooth continuation of the colours under w
    num = cv2.GaussianBlur(rgb * w[..., None], (0, 0), s); den = cv2.GaussianBlur(w.astype(np.float32), (0, 0), s)[..., None]
    return num / np.maximum(den, 1e-4)

is_red = lambda c: (c[..., 2] > 140) & (c[..., 1] < 90) & (c[..., 0] < 90)
dil = lambda m, r: cv2.dilate(m.astype(np.uint8), np.ones((int(r),) * 2, np.uint8)) > 0

def outline(rgba, edge_ok, width=LINE):    # outline (inside the piece) along the edges in edge_ok
    U = rgba[..., 3] > 127
    dt = cv2.distanceTransform(U.astype(np.uint8), cv2.DIST_L2, 5)
    s = np.clip(width - dt + .5, 0, 1) * U * edge_ok
    rgba[..., :3] = rgba[..., :3] * (1 - s[..., None]) + INK * s[..., None]

def save(rgba, x0, y0, name, view, meta, info, flip=False, dx=0., dy=0., sx=1.):
    a = rgba[..., 3] > 0; ys, xs = np.where(a)
    pad = 8; by0, by1, bx0, bx1 = max(0, ys.min() - pad), ys.max() + pad, max(0, xs.min() - pad), xs.max() + pad
    by0 -= by0 % 2; bx0 -= bx0 % 2
    crop = rgba[by0:by1, bx0:bx1]
    if flip: crop = crop[:, ::-1]
    crop = cv2.resize(crop, (round(crop.shape[1] * OUT * sx / K), crop.shape[0] * OUT // K), interpolation=cv2.INTER_AREA)
    # loose specks (the pole's antialiased edge, paper left by the matte) go: the piece's own blobs and their rim stay
    n_, lab, st, _ = cv2.connectedComponentsWithStats((crop[..., 3] > 24).astype(np.uint8), connectivity=8)
    if n_ > 1:
        keep = np.isin(lab, 1 + np.flatnonzero(st[1:, cv2.CC_STAT_AREA] >= .02 * st[1:, cv2.CC_STAT_AREA].max()))
        crop[~cv2.dilate(keep.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool), 3] = 0
    # faint dust away from the piece's body (a halo of dots on a dark ground) goes too
    body = cv2.dilate((crop[..., 3] > 127).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
    crop[~body & (crop[..., 3] < 60), 3] = 0
    # see-through holes inside the piece (the eyes' catchlights, slits in the jute: keyed out with the paper) are filled
    clear = (crop[..., 3] < 60).astype(np.uint8); ff = np.pad(clear, 1, constant_values=1)
    cv2.floodFill(ff, None, (0, 0), 2); holes = ff[1:-1, 1:-1] == 1
    if holes.any():   # painted from what surrounds them (their own colour is the keyed-out paper)
        crop[..., :3] = cv2.inpaint(np.clip(crop[..., :3], 0, 255).astype(np.uint8), holes.astype(np.uint8), 3, cv2.INPAINT_TELEA).astype(np.float32)
        crop[holes, 3] = 255
    # the rim: the sheet's figure ends in its dark outline, so an edge pixel that is see-through or pale grey (paper mixed
    # in by the matte) takes the ink's colour, and no light halo shows on a dark ground. The jute's beige is kept.
    a_ = crop[..., 3]; outside = cv2.dilate((a_ < 30).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
    c_ = crop[..., :3]; mx, mn = c_.max(2), c_.min(2)
    pale = (mx - mn < 70) & (c_.mean(2) > 95)
    rim = outside & (a_ >= 1) & ((a_ < 200) | pale)
    crop[rim, :3] = INK
    os.makedirs(f'{out}/{view}', exist_ok=True)
    cv2.imwrite(f'{out}/{view}/{name}.png', np.clip(crop, 0, 255).astype(np.uint8))
    if meta is not None:
        meta[name] = {'x': round(x0 + bx0 / K + dx, 2), 'y': y0 + by0 / K + dy, 'w': crop.shape[1], 'h': crop.shape[0], **info}
    return crop

cols = [(0,0,255),(0,200,0),(255,0,0),(0,200,200),(200,0,200),(200,200,0),(0,128,255),(128,0,255)]
meta = {}
for v, d in VIEWS.items():
    x0, y0, x1, y1 = d['box']
    sub = im[y0*K:y1*K, x0*K:x1*K]; H, W = sub.shape[:2]
    fig = sub[..., 3] > 20
    P = lambda pts: poly(pts, (H, W), x0, y0)
    X = lambda x: (x - x0) * K; Y = lambda y: (y - y0) * K
    corridor = np.zeros((H, W), bool)
    if d['pole']:
        ax, ay, bx, by, hw = d['pole']; c = np.zeros((H, W), np.uint8)
        cv2.line(c, (int(X(ax)), int(Y(ay))), (int(X(bx)), int(Y(by))), 255, int(hw * 2 * K))
        corridor = c > 0
    RED = np.median(sub[fig & is_red(sub)][:, :3], axis=0)
    # inside the pole's band only the pole goes: the cloth beside it stays, and its cut edge gets the outline (as air)
    cloth = (sub[..., 2] > 110) & (sub[..., 2] - sub[..., 1] > 50)
    pole = corridor & ~cloth
    taken = pole.copy(); masks = {}
    if overlay: o = sub[..., :3].copy()
    for i, (name, pts) in enumerate(d['claims']):
        m = P(pts) & fig & ~taken
        if name == 'fist' and d['pole']:   # the fist keeps the pole pixels it covers (none: the fingers are in front)
            m = P(pts) & fig & ~(taken & ~pole)
            glove = dil(m & is_red(sub), LINE + 4)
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
            for pts in ps: cv2.polylines(o, [np.array([(X(x), Y(y)) for x, y in pts], np.int32)], True, (255, 255, 0), 3)
        for y in range(y0 - y0 % 10 + 10, y1, 10): cv2.line(o, (0, int(Y(y))), (8 if y % 50 else 24, int(Y(y))), (0, 0, 0), 2)
        cv2.imwrite(f'{out}/ov_{v}.png', cv2.resize(o, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)); continue

    # legs: the trouser above the hem, the espardenya below it
    rows = np.arange(H)[:, None]
    hem = int(Y(HEM))
    for leg in ('leg_a', 'leg_b'):
        if leg not in masks: continue
        m = masks[leg]; masks[leg] = m & (rows < hem); masks['foot' + leg[3:]] = m & (rows >= hem)
    if v == 'side':   # the near trouser: the front of the barrel (the far one is drawn from it, further back)
        cols_ = np.arange(W)[None, :]
        masks['leg_a'] &= cols_ < X(d['near'][1])

    meta[v] = {'box': d['box'], 'grip': d['grip'], 'wrist': d['wrist'], 'shoulder': d['shoulder'], 'pieces': {}}
    others_all = fig & ~pole
    rgbas = {}
    for name, m in masks.items():
        rgba = np.zeros((H, W, 4), np.float32); rgba[..., :3] = sub[..., :3]; rgba[..., 3] = sub[..., 3] * m
        if name != 'head':   # specks of paper left by the pole and the matte (pale and grey: skin and jute are warmer)
            c = sub[..., :3]; paper = (c.min(2) > 165) & (c.max(2) - c.min(2) < 40); rgba[paper, 3] = 0
        if name == 'leg_a' and v == 'side':   # the near trouser above the glove is plain cloth: the clean row below it, run up
            r0, t0 = int(Y(424)), int(Y(372)); rgba[t0:r0] = rgba[r0]; m = m.copy(); m[t0:r0] = m[r0]; masks[name] = m
        own = m & is_red(sub)
        synth = np.zeros((H, W), bool)
        for pts in d['extra'].get(name, []): synth |= P(pts)
        neck = np.zeros((H, W), bool)
        if name == 'torso' and 'head' in masks:   # cloth under the hood too, so a nodding head never shows a gap
            neck = masks['head'] & dil(m, 30 * K) & ~m
            for pts in d.get('no_neck', []): neck &= ~P(pts)   # none behind the bandana's tails (air there)
            synth |= neck
        if name == 'torso':   # and under the free arm where it lies over the jacket, so a swinging arm uncovers jacket, not a seam
            hull = np.zeros((H, W), np.uint8); cv2.fillPoly(hull, [cv2.convexHull(np.argwhere(m)[:, ::-1].astype(np.int32))], 255)
            for a_ in ('arm_free', 'hand'):
                if a_ in masks: synth |= masks[a_] & (hull > 0)
        if name.startswith('leg'):   # a trouser's hidden cloth stays inside its own outline, except the top under the jacket
            hull = np.zeros((H, W), np.uint8); cv2.fillPoly(hull, [cv2.convexHull(np.argwhere(m)[:, ::-1].astype(np.int32))], 255)
            synth &= (hull > 0) | (rows < np.argwhere(m)[:, 0].min() + 8 * K)
            if v == 'side': synth &= np.arange(W)[None, :] < X(d['near'][1])
        synth &= ~m
        if synth.any():
            fill = spread(sub[..., :3], own, 14 * K) if own.any() else np.broadcast_to(RED, (H, W, 3))
            fill = np.where(np.isfinite(fill), fill, RED) * (1. if name == 'torso' else .88)   # hidden cloth is in the shade of what covered it (the jacket under an arm shows when it swings)
            rgba[synth, :3] = fill[synth]; rgba[synth, 3] = 255
            if neck.any():   # the neck in the hood's shadow, darker towards the hood (seen when the head rises)
                sh_ = cv2.GaussianBlur(neck.astype(np.float32), (0, 0), 3 * K)
                rgba[neck, :3] *= (1 - .38 * np.clip(sh_[neck] * 1.6, 0, 1))[:, None]
        if name.startswith('foot'):   # the espardenya's black upper goes on up under the hem, so a rolling foot shows no gap
            ys, xs = np.where(m & (rows < hem + 6 * K))
            if len(xs):
                up = np.zeros((H, W), bool); up[hem - 12 * K:hem + 2 * K, xs.min() + 6 * K:xs.max() - 6 * K] = True
                up &= ~m; black = np.median(sub[m & (sub[..., :3].max(2) < 70)][:, :3], axis=0)
                rgba[up, :3] = black; rgba[up, 3] = 255; synth |= up
        if name == 'torso' and d.get('hem_clone'):   # the hem flames hidden by the arm: the visible ones, repeated, mirrored
            sx0, sy0, sx1, sy1 = d['hem_clone']; tx0, tx1 = d['hem_span']
            src_ = rgba[(sy0-y0)*K:(sy1-y0)*K, (sx0-x0)*K:(sx1-x0)*K].copy(); tw = src_.shape[1]
            for i, tx in enumerate(range((tx0 - x0) * K, (tx1 - x0) * K, tw)):
                t = src_ if i % 2 else src_[:, ::-1]
                reg = rgba[(sy0-y0)*K:(sy1-y0)*K, tx:tx + tw]; t = t[:, :reg.shape[1]]
                ok = synth[(sy0-y0)*K:(sy1-y0)*K, tx:tx + tw] & (t[..., 3] > 200)
                reg[ok] = t[ok]
        if name.startswith('foot'):   # the floor line under the feet is not part of the shoe: only the shoe's own blob stays
            rgba[rows[:, 0] >= int(Y(509.5)), :, 3] = 0
            n_, lab, st, _ = cv2.connectedComponentsWithStats((rgba[..., 3] > 40).astype(np.uint8), connectivity=8)
            if n_ > 2: rgba[lab != 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]), 3] = 0
        # outline every edge that was cut against another part of the figure (a sheet edge already has its own)
        # (a seam inside the figure gets a fold-weight line; where cloth meets the air, the full outline)
        U = rgba[..., 3] > 127
        seam = dil(others_all & ~U, LINE + 3)
        air = dil(~fig, 5) & synth | dil(pole, LINE + 3)   # invented cloth meets air; so does a cut along the pole
        if name == 'leg_a' and v == 'side': air |= dil(others_all & (np.arange(W)[None, :] >= X(d['near'][1])), LINE + 3)
        if name.startswith('leg') or name.startswith('foot'): air |= dil(others_all & ~U, LINE + 3) & ~dil(masks['torso'], 6 * K)   # legs and feet part from each other
        if name in d.get('full', ()): air |= seam
        for pts in d.get('nostroke', {}).get(name, []): seam &= ~P(pts); air &= ~P(pts)
        outline(rgba, (seam & ~air).astype(np.float32), 2.0 * K)
        outline(rgba, air.astype(np.float32))
        rgbas[name] = rgba

    pv, pcs = d['pivots'], meta[v]['pieces']
    def ankle(trouser):   # the trouser's centre just above the hem, at the hem line
        ys, xs = np.where(trouser[hem - 8 * K:hem])
        return [round(x0 + (xs.min() + xs.max()) / 2 / K, 1), HEM]
    def sole(foot):       # toe and heel: the sole's ends
        ys, xs = np.where(foot[int(Y(500)):int(Y(508))])
        return [round(x0 + xs.min() / K, 1), round(x0 + xs.max() / K, 1)]
    legs = {}
    for s in ('a', 'b'):
        if 'leg_' + s in masks: legs[s] = {'root': list(pv['leg_' + s]), 'end': ankle(masks['leg_' + s])}
    if v == 'side':   # the far leg: the near one with its flames mirrored, in shadow, further back
        legs['b'] = {'root': list(pv['leg_b']), 'end': [legs['a']['end'][0] + d['far'], HEM]}
    for s, L in legs.items():
        L['end'][1] = HEM
    for name, rgba in rgbas.items():
        if name.startswith('leg'):
            s = name[-1]
            save(rgba, x0, y0, name, v, pcs, {'pivot': legs[s]['root'], 'root': legs[s]['root'], 'end': legs[s]['end']})
        elif name.startswith('foot'):
            continue
        elif name == 'arm_free':
            save(rgba, x0, y0, name, v, pcs, {'pivot': list(pv['arm_free']), 'root': list(pv['arm_free']), 'end': list(pv['hand'])})
        elif name == 'hand':
            save(rgba, x0, y0, name, v, pcs, {'pivot': list(pv['hand'])})
        elif name == 'sleeve_hold':   # the back view's own sleeve
            save(rgba, x0, y0, name, v, pcs, {'pivot': list(d['shoulder']), 'root': list(d['shoulder']), 'end': list(d['wrist'])})
        elif name == 'fist':
            save(rgba, x0, y0, name, v, pcs, {'pivot': list(d['grip']), 'wrist': list(d['wrist'])})
        else:
            save(rgba, x0, y0, name, v, pcs, {'pivot': list(pv[name])})
        if name == 'head' and EYES[v]:
            b = rgba.copy(); px = b[b[..., 3] > 200][:, :3]
            skin = px[(px[:, 2] > 215) & (px[:, 1] > 150) & (px[:, 1] < 210) & (px[:, 0] > 110) & (px[:, 0] < 190)]
            sk = tuple(float(t) for t in np.median(skin, axis=0))
            for ex, ey, er in EYES[v]:
                c = (int(X(ex)), int(Y(ey))); r = int(er * K)
                cv2.circle(b, c, int(r * .78), sk + (255.,), -1, cv2.LINE_AA)
                cv2.ellipse(b, (c[0], c[1] - int(r * .12)), (int(r * .55), int(r * .3)), 0, 15, 165, (22., 18., 17., 255.), int(r * .2), cv2.LINE_AA)
            save(b, x0, y0, 'head_blink', v, None, None)

    FAR = .6   # the side's far leg and foot, in her own shadow
    shade = lambda r, k: np.concatenate([r[..., :3] * np.array([k, k, k * 1.06], np.float32), r[..., 3:]], 2)
    if v == 'side':
        f = rgbas['leg_a'].copy(); inner = cv2.erode((f[..., 3] > 200).astype(np.uint8), np.ones((int(LINE * 1.6),) * 2, np.uint8)) > 0
        for yy in range(hem - 2 * K):
            xs = np.flatnonzero(inner[yy])
            if len(xs) > 1: a, b2 = xs[0], xs[-1] + 1; f[yy, a:b2, :3] = f[yy, a:b2, :3][::-1]
        # the far leg: deeper in shadow and a little narrower than the near one, round its own centre line
        save(shade(f, FAR), x0, y0, 'leg_b', v, pcs, {'pivot': legs['b']['root'], 'root': legs['b']['root'], 'end': legs['b']['end']}, dx=d['far'], sx=.88)
        q_ = pcs['leg_b']; q_['x'] = round(q_['x'] + q_['w'] / OUT * (1 / .88 - 1) / 2, 2)

    # feet: pivot at the ankle; toe and heel are the sole's ends. A shoe crossed by the pole is the other shoe, copied
    for s in legs:
        name = 'foot_' + s; fm = masks.get(name)
        src_s, how = s, None
        if d.get('shoe') and d['shoe'][0] == 'leg_b' and s == 'a': src_s, how = 'b', d['shoe'][1]
        if v == 'side' and s == 'b': src_s, how = 'a', 'shade'
        rgba = rgbas['foot_' + src_s]; L = legs[s]
        if how is None:
            th = sole(masks[name]); save(rgba, x0, y0, name, v, pcs, {'pivot': L['end'], 'toe': th[0], 'heel': th[1]}, sx=.88 if v == 'side' else 1)
            if v == 'side':   # the side shoe is a little shorter than the sheet's, so a narrower trouser stands on it; toe kept
                p = pcs[name]; t0 = th[0]; p['x'] = round(t0 - (t0 - p['x']) * .88, 2); p['heel'] = round(t0 + (th[1] - t0) * .88, 1)
            continue
        th = sole(masks['foot_' + src_s]); Ls = legs[src_s]
        if how == 'mirror':   # flipped round the source ankle, then moved to this ankle
            save(rgba, x0, y0, name, v, pcs, {}, flip=True)
            p = pcs[name]; ps = None
            wsh = p['w'] / OUT; src_x = p['x']   # x of the unflipped crop
            p['x'] = round(L['end'][0] - (src_x + wsh - Ls['end'][0]), 2)
            p.update(pivot=L['end'], toe=round(L['end'][0] - (th[1] - Ls['end'][0]), 1), heel=round(L['end'][0] + (Ls['end'][0] - th[0]), 1))
        elif how == 'copy':
            save(rgba, x0, y0, name, v, pcs, {}, dx=L['end'][0] - Ls['end'][0])
            pcs[name].update(pivot=L['end'], toe=round(th[0] + L['end'][0] - Ls['end'][0], 1), heel=round(th[1] + L['end'][0] - Ls['end'][0], 1))
        else:   # the far foot, in shadow
            a = pcs['foot_a']; dxf = L['end'][0] - Ls['end'][0]
            save(shade(rgba, FAR), x0, y0, name, v, pcs, {}, dx=dxf, sx=.88)
            pcs[name].update(x=round(a['x'] + dxf, 2), pivot=L['end'], toe=round(a['toe'] + dxf, 1), heel=round(a['heel'] + dxf, 1))

    # The maça goes in her LEFT hand (the owner's call); the sheet holds it in the right. Her left arm is the sheet's free
    # arm (screen-right on front and three-quarter, the near arm on the side), so it becomes the holding arm where it is,
    # and the free arm is that same sleeve and glove at the other shoulder: flipped on front and three-quarter, in shadow
    # behind the body on the side. The fist is the sheet's, flipped to the left hand (front, three-quarter) or moved to
    # where the near hand reaches the pole (side). The back is symmetric: the whole view is mirrored below.
    if v != 'back':
        a, h, f = dict(pcs['arm_free']), dict(pcs['hand']), dict(pcs['fist'])
        R, E, S, G, Wr = a['root'], a['end'], d['shoulder'], d['grip'], d['wrist']
        save(rgbas['arm_free'], x0, y0, 'sleeve_hold', v, pcs, {'pivot': R, 'root': R, 'end': E})
        if v == 'side':
            sh = d['far_shoulder']; o = [sh[0] - R[0], sh[1] - R[1]]; mv = lambda q: [round(q[0] + o[0], 1), round(q[1] + o[1], 1)]
            save(shade(rgbas['arm_free'], .66), x0, y0, 'arm_free', v, pcs, {'pivot': sh, 'root': sh, 'end': mv(E)}, dx=o[0], dy=o[1])
            save(shade(rgbas['hand'], .66), x0, y0, 'hand', v, pcs, {'pivot': mv(h['pivot'])}, dx=o[0], dy=o[1])
            g2 = d['near_grip']; o = [g2[0] - G[0], g2[1] - G[1]]
            save(rgbas['fist'], x0, y0, 'fist', v, pcs, {'pivot': g2, 'wrist': [Wr[0] + o[0], Wr[1] + o[1]]}, dx=o[0], dy=o[1])
            meta[v].update(grip=list(g2), wrist=pcs['fist']['wrist'], shoulder=R)
        else:
            mid, dys = (R[0] + S[0]) / 2, S[1] - R[1]; fx_ = lambda x: round(2 * mid - x, 1)
            def flipped(rgba, name, info, dy):
                save(rgba, x0, y0, name, v, pcs, info, flip=True, dy=dy); q = pcs[name]; q['x'] = round(2 * mid - (q['x'] + q['w'] / OUT), 2)
            flipped(rgbas['arm_free'], 'arm_free', {'pivot': list(S), 'root': list(S), 'end': [fx_(E[0]), E[1] + dys]}, dys)
            flipped(rgbas['hand'], 'hand', {'pivot': [fx_(h['pivot'][0]), h['pivot'][1] + dys]}, dys)
            g2, w2 = [fx_(G[0]), G[1] - dys], [fx_(Wr[0]), Wr[1] - dys]
            o = [a_ - b_ for a_, b_ in zip(d.get('near_grip', g2), g2)]   # three-quarter: the fist lower, so the sleeve hangs nearly straight
            g2, w2 = [g2[0] + o[0], g2[1] + o[1]], [w2[0] + o[0], w2[1] + o[1]]
            flipped(rgbas['fist'], 'fist', {'pivot': g2, 'wrist': w2}, -dys + o[1]); pcs['fist']['x'] = round(pcs['fist']['x'] + o[0], 2)
            meta[v].update(grip=g2, wrist=w2, shoulder=R)
    else:   # mirrored round the hip's centre line; leg and foot a stay the screen-left ones
        A = d['pivots']['torso'][0]; fx_ = lambda x: round(2 * A - x, 2)
        P_ = lambda q: [fx_(q[0]), q[1]]
        new = {}
        for name, q in pcs.items():
            q = dict(q); q['x'] = round(2 * A - (q['x'] + q['w'] / OUT), 2)
            for k_ in ('pivot', 'root', 'end', 'wrist'):
                if k_ in q: q[k_] = P_(q[k_])
            if 'toe' in q: q['toe'], q['heel'] = fx_(q['heel']), fx_(q['toe'])
            to = {'leg_a': 'leg_b', 'leg_b': 'leg_a', 'foot_a': 'foot_b', 'foot_b': 'foot_a'}.get(name, name)
            new[to] = q
            im_ = cv2.imread(f'{out}/{v}/{name}.png', cv2.IMREAD_UNCHANGED)[:, ::-1]
            cv2.imwrite(f'{out}/{v}/{to}.png.tmp.png', im_)
        for to in new: os.replace(f'{out}/{v}/{to}.png.tmp.png', f'{out}/{v}/{to}.png')
        meta[v]['pieces'] = new
        meta[v].update(grip=P_(d['grip']), wrist=P_(d['wrist']), shoulder=P_(d['shoulder']))
if not overlay: json.dump(meta, open(f'{out}/cuts.json', 'w'), indent=1)
