import json, sys, math
import numpy as np
from PIL import Image
from scipy import ndimage
SP = sys.argv[1]
M = json.load(open(f'{SP}/frames/meta.json')); FY = M['FY']; GROUND = M['GROUND']
def A(id, n):
    try: return np.array(Image.open(f'{SP}/frames/layers/{id}/{n}.png'))[..., 3] > 40
    except FileNotFoundError: return None
def full(id): return np.array(Image.open(f'{SP}/frames/{id}.png'))
def app(m, p): a, b, c, d, e, f = m; return (a*p[0] + c*p[1] + e, b*p[0] + d*p[1] + f)
def mat(fr, n):
    for q in fr['mats']:
        if q['n'] == n: return q['m']
rows = []
by = {}
for f in M['frames']: by.setdefault((f['v'], f['a']), []).append(f)
WS = {'front': 0, 'q34': 73.9, 'side': 146, 'back': 0}
for (v, a), fs in by.items():
    P = M['pieces'][v]
    print(f'\n=== {v} {a} ===')
    print(' k  headTop  hipY  soleA(x,y)      soleB(x,y)    lowLegY gnd  tip(x,y)      fist-sleeve gap  sleeveRot  armF  comps holes  diff')
    prev = None; first = None
    for fr in fs:
        id = fr['id']; im = full(id); al = im[..., 3] > 40
        head = A(id, 'head') if A(id, 'head') is not None else A(id, 'head_blink')
        ys = np.where(head.any(1))[0]; htop = ys[0]
        hip = app(mat(fr, 'torso'), P['torso']['pivot'])
        legs = [A(id, 'leg_a'), A(id, 'leg_b')]
        low = [np.where(L.any(1))[0][-1] for L in legs]
        # sleeve end vs fist pivot
        sm = mat(fr, 'sleeve_hold'); fm = mat(fr, 'fist')
        se = app(sm, M['grip'][v]); fp = app(fm, M['grip'][v])
        gap = math.dist(se, fp)
        srot = math.degrees(math.atan2(sm[1], sm[0]))
        lab, nc = ndimage.label(al)
        sizes = ndimage.sum(al, lab, range(1, nc + 1)); ncomp = int((sizes > 30).sum())
        filled = ndimage.binary_fill_holes(al); holes = filled & ~al; hl, nh = ndimage.label(holes)
        hs = ndimage.sum(holes, hl, range(1, nh + 1)) if nh else []
        nholes = int((np.array(hs) > 20).sum()) if nh else 0
        d = '' if prev is None else f'{np.abs(im.astype(float) - prev).mean():.2f}'
        if first is None: first = im.astype(float)
        prev = im.astype(float)
        sa, sb = fr['soles']
        print(f"{fr['k']:2d}  {htop:5d}  {hip[1]:6.1f}  ({sa[0]:6.1f},{sa[1]:6.1f}) ({sb[0]:6.1f},{sb[1]:6.1f})  {max(low):4d}-{FY}  ({fr['tip'][0]:6.1f},{fr['tip'][1]:6.1f})  {gap:6.1f}  {srot:7.1f}  {fr['pose'].get('armF',0):5.2f}  {ncomp}  {nholes}  {d}  contact={fr['pose']['contact']} air={fr['pose']['air']:.1f}")
    if len(fs) > 1: print('  loop seam diff last->first', f'{np.abs(prev - first).mean():.2f}')
