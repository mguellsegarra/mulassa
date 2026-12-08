# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy", "svgpathtools"]
# ///
"""uv run build.py — rebuild pieces-c1 and compare its rest pose with vistes.png."""

import json
from pathlib import Path

import numpy as np
from cuts import PANTS, SILHOUETTES, VIEWS
from PIL import Image, ImageChops, ImageDraw
from scipy import ndimage
from svgpathtools import parse_path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / 'pieces-c1'
A2 = json.loads((OUT.parent / 'pieces-a2/pieces.json').read_text())
SIZE = (480, 690)
BODY_HEIGHT = 689
GROUND = 768
RED = np.array([232, 38, 28])
INK = np.array([43, 14, 6])
RESAMPLE = Image.Resampling.LANCZOS


def isolate(im):
    """Key the paper. Unmix edge ink so its pale matte cannot travel with it."""
    rgb = np.asarray(im.convert('RGB')).astype(float)
    paper = np.median(rgb[:4, :4], axis=(0, 1))
    near = np.min(rgb / paper, axis=2) > 0.88
    labels, _ = ndimage.label(near)
    counts = np.bincount(labels.ravel())
    bg = near & ((counts[labels] > 400) | np.isin(labels, labels[0]))
    # Small enclosed windows between legs and between the shoes are paper too.
    if im.size == SIZE:
        bg[560:] |= near[560:]
    # Include the partially covered pixels adjacent to the paper.
    edge = ndimage.binary_dilation(bg, iterations=2)
    alpha = np.clip(np.median((paper - rgb) / (paper - INK), axis=2), 0, 1)
    alpha[~edge] = 1
    alpha[bg & (alpha < 0.055)] = 0
    rgb[edge] = np.clip((rgb - paper * (1 - alpha[..., None])) / np.maximum(0.001, alpha[..., None]), 0, 255)[edge]
    return Image.fromarray(np.dstack((rgb, alpha * 255)).round().astype('uint8'))


def matte(path):
    if isinstance(path, tuple):
        x, y, r, b = path
        path = f'M{x} {y} H{r} V{b} H{x} Z'
    mask = Image.new('L', (SIZE[0] * 3, SIZE[1] * 3))
    points = []
    for segment in parse_path(path):
        pts = segment.point(np.linspace(0, 1, max(2, round(segment.length() / 2))))
        points.extend((3 * p.real, 3 * p.imag) for p in pts)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    return mask.resize(SIZE, RESAMPLE)


def blank():
    return Image.new('RGBA', SIZE)


def masked(im, alpha):
    im = im.copy()
    im.putalpha(ImageChops.multiply(im.getchannel('A'), alpha))
    return im


def fitted(im, box):
    x, y, right, bottom = box
    canvas = blank()
    canvas.alpha_composite(im.resize((right - x, bottom - y), RESAMPLE), (x, y))
    return canvas


# Each box encloses a single disconnected drawing with white space round it.
BODY = Image.open(HERE / 'originals/peces-cos.png')
HEADS = Image.open(HERE / 'originals/caps-cua.png')


def generated(sheet, col, row, box):
    xcuts, ycuts = (
        ([0, 510, 1020, 1510, 2092], [0, 230, 430, 590, 752])
        if sheet is BODY
        else ([0, 364, 726, 1065, 1448], [0, 384, 785, 1086])
    )
    tile = isolate(sheet.crop((xcuts[col], ycuts[row], xcuts[col + 1], ycuts[row + 1])))
    tile = tile.crop(tile.getchannel('A').point(lambda a: 255 if a > 32 else 0).getbbox())
    px = np.array(tile)
    # The generated red has paper texture. Match the exact red of the approved art.
    r, g, b = px[:, :, :3].astype(float).transpose(2, 0, 1)
    px[(r > 145) & (g < 0.36 * r) & (b < 0.32 * r), :3] = RED
    return fitted(Image.fromarray(px), box)


def largest(im):
    alpha = np.array(im.getchannel('A'))
    labels, _ = ndimage.label(alpha > 12)
    take = labels == (1 + np.bincount(labels.ravel())[1:].argmax())
    im.putalpha(Image.fromarray(alpha * ndimage.binary_dilation(take, iterations=2)))
    return im


def fitted_to_outline(im, shape):
    """Warp each scanline of a complete generated garment to its traced silhouette."""
    box = shape.getbbox()
    cut = im.crop(im.getbbox()).resize((box[2] - box[0], box[3] - box[1]), RESAMPLE)
    pixels = np.array(cut.convert('RGB'))
    source = np.array(cut.getchannel('A'))
    mask = np.array(shape)
    result = np.zeros((*mask.shape, 4), dtype='uint8')
    for y in range(box[1], box[3]):
        edges = np.flatnonzero(mask[y] > 0)
        line = np.flatnonzero(source[y - box[1]] > 96)
        if len(edges) == 0 or len(line) == 0:
            continue
        xs = np.round(np.linspace(line[0], line[-1], len(edges))).astype(int)
        result[y, edges, :3] = pixels[y - box[1], xs]
        result[y, edges, 3] = mask[y, edges]
    return Image.fromarray(result)


def paint(base, ref, mask):
    """Use the turnaround's surface colours while retaining the whole underdrawing."""
    base.alpha_composite(masked(ref, mask))
    return base


def blinking_head(head, col, s):
    blink = head.copy()
    closed = generated(HEADS, col, 1, s['headBox'])
    for ex, ey, rx, ry in s['eyes']:
        patchbox = (ex - rx, ey - ry, ex + rx, ey + ry)
        patch = np.array(closed.crop((ex - rx - 14, ey - ry - 12, ex + rx + 14, ey + ry + 5)))
        dark = (patch[:, :, 0] < 95) & (patch[:, :, 3] > 200)
        lab, _ = ndimage.label(dark)
        candidates = []
        for j, b in enumerate(ndimage.find_objects(lab), 1):
            yy, xx = b
            if xx.start and yy.start and xx.stop < dark.shape[1] and yy.stop < dark.shape[0]:
                candidates.append((np.count_nonzero(lab == j), j))
        region = np.array(blink.crop(patchbox))
        eye = ndimage.binary_fill_holes(ndimage.binary_dilation(region[:, :, 1] < 134, iterations=2))
        skin = np.median(region[~eye, :3], axis=0)
        region[eye, :3] = skin
        blink.paste(Image.fromarray(region), patchbox)
        lid = Image.fromarray(((lab == max(candidates)[1]) * 255).astype('uint8'))
        lid = lid.crop(lid.getbbox()).resize((2 * rx - 3, round(ry * 0.62)), RESAMPLE)
        blink.paste((50, 17, 9, 255), (ex - rx + 1, ey - ry // 4), lid)
    return blink


def build_view(col, v, s, original):
    x = s['pole']
    staff = masked(original, matte((x - 40, 0, x + 40, 111)))
    # The visible shaft is straight. Reconstruct the run hidden by the mitten.
    shaft = original.crop((x - 10, 120, x + 11, 350)).resize((21, 336), RESAMPLE)
    staff.alpha_composite(shaft, (x - 10, 106))
    staff.alpha_composite(masked(original, matte((x - 10, 438, x + 13, 655))))
    layers = {'maca': staff}
    head = largest(masked(original, matte(s['head'])))
    # The inside corner at the back of the hood completes under the ponytail.
    cap = generated(HEADS, col, 0, s['headBox'])
    tie = s['tie']
    under = masked(cap, matte((tie[0] - 18, tie[1] - 10, tie[0] + 18, tie[1] + 13)))
    under.alpha_composite(head)
    layers['head'] = under
    layers['ponytail'] = generated(HEADS, col, 2, s['tailBox'])
    jacket, free, hold = map(matte, SILHOUETTES[v])
    jacket_art = fitted_to_outline(generated(BODY, col, 0, s['jacketBox']), jacket)
    # The near sleeve covers a different part of each jacket. Restore the source
    # hem, buttons and appliqués only where the reference actually shows cloth.
    near = ndimage.binary_dilation(np.array(free) > 50, iterations=5)
    visible = Image.fromarray((~near * 255).astype('uint8'))
    safe = matte((0, 384, 480, 539))
    if v == 'side':
        # The profile generated side seam continues behind the near sleeve.
        safe = matte('M 180 385 H 228 L 217 529 L 145 522 Z')
    region = ImageChops.multiply(ImageChops.multiply(safe, visible), jacket)
    layers['torso'] = paint(jacket_art, original, region)

    sleeve = fitted_to_outline(generated(BODY, col, 1, s['freeBox']), free)
    # The generated sleeve supplies the rounded shoulder hidden under the hood.
    # The original lower sleeve includes all of the cuff and both mitten lobes.
    from_y = {'front': 388, 'q34': 389, 'side': 390, 'back': 389}[v]
    region = ImageChops.multiply(free, matte((0, from_y, 480, 561)))
    glove = masked(original, region)
    # Keep the reference contour where the glove projects beyond the body.
    sleeve.alpha_composite(glove)
    layers['arm_free'] = sleeve

    # The open end of the sleeve nests inside the mitten. Taking the mitt's red
    # interior as a seed prevents the pole above/below it sticking to the hand.
    roi = matte(s['fist'])
    rgb = np.asarray(original)[:, :, :3].astype(int)
    red = (np.max(np.abs(rgb - RED), axis=2) < 10) & (np.array(roi) > 0)
    lab, _ = ndimage.label(red)
    inside = lab == 1 + np.bincount(lab.ravel())[1:].argmax()
    distance = ndimage.distance_transform_edt(~inside)
    fist_mask = Image.fromarray((np.clip(8.7 - distance, 0, 1) * 255).astype('uint8'))
    fist = largest(masked(original, ImageChops.multiply(fist_mask, roi)))
    layers['fingers'] = fist
    raised = fitted_to_outline(generated(BODY, col, 2, s['holdBox']), hold)
    # The generated front sleeve has an extra crease. The source-facing surface
    # is flat cloth under the jacket and is continuous all the way to the cuff.
    if v in ('front', 'q34'):
        boundary = ndimage.distance_transform_edt(np.array(hold) > 100)
        ink = Image.new('RGBA', SIZE, (50, 15, 7, 255))
        ink.putalpha(hold)
        interior = Image.new('RGBA', SIZE, (*RED, 255))
        interior.putalpha(Image.fromarray((np.clip(boundary - 5, 0, 1) * 255).astype('uint8')))
        ink.alpha_composite(interior)
        raised.alpha_composite(ink)
    limits = {
        'front': (339, 351, 387, 446),
        'q34': (302, 350, 367, 446),
        'side': (129, 367, 160, 445),
        'back': (101, 368, 150, 445),
    }
    patch = ImageChops.multiply(hold, matte(limits[v]))
    paint(raised, original, patch)
    gx, gy = s['grip']
    # Under the outer mitten, the palm connects the open sleeve to the pole.
    left = s['hold'][0] < gx
    palm = Image.new('RGBA', SIZE)
    x0, x1 = (gx - 40, gx + 16) if left else (gx - 16, gx + 40)
    ImageDraw.Draw(palm).rounded_rectangle((x0, gy - 18, x1, gy + 19), radius=15, fill=(*RED, 255))
    raised.alpha_composite(palm)
    layers['arm_hold'] = raised

    for i, k in enumerate('ab'):
        leg = fitted_to_outline(generated(BODY, col, 3, s['legs'][i]), matte(PANTS[v][i]))
        # Preserve the approved flat lower hem down to the point where it overlaps the shoe.
        layers['leg_' + k] = leg
        l, t, r, bot = s['feet'][i]
        # Trace the whole rounded leather upper underneath the pants and retain
        # the interlaced jute exactly as drawn. Each shoe has its own closed toe.
        shoe_mask = matte(
            f'M {l + 1} {bot - 17} Q {l} {bot - 44} {l + 25} {t + 11} Q {(r + l) // 2} {t - 8} {r - 23} {t + 10} Q {r} {t + 18} {r - 1} {bot - 18} Q {r - 1} {bot} {r - 18} {bot - 1} Q {(r + l) // 2} {bot + 2} {l + 12} {bot - 2} Q {l} {bot - 3} {l + 1} {bot - 17} Z'
        )
        shoe = Image.new('RGBA', SIZE, (45, 25, 17, 255))
        shoe.putalpha(shoe_mask)
        # Below the trouser hem the original supplies even the shoe's antialiased edge.
        shoe.paste(
            masked(original, ImageChops.multiply(shoe_mask, matte((l, 605, r, bot)))).crop((l, 605, r, bot + 3)),
            (l, 605),
        )
        layers['foot_' + k] = shoe
    if v == 'q34':
        # Complete the hidden heel of the far shoe with its own leather and braid.
        cut = layers['foot_b'].crop((112, 594, 138, 650)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        layers['foot_b'].paste(cut, (180, 594))
    order = [
        'ponytail',
        'foot_b',
        'leg_b',
        'foot_a',
        'leg_a',
        'arm_hold',
        'maca',
        'torso',
        'arm_free',
        'fingers',
        'head',
    ]
    register_visible_paint(layers, order, original)
    if v == 'side':
        for key in ('leg', 'foot'):
            near = layers[key + '_a']
            b = near.getbbox()
            layers[key + '_b'] = fitted(near.crop(b), (b[0] + 3, b[1] - 1, b[2] - 3, b[3] - 3))
    if s['eyes']:
        layers['head_blink'] = blinking_head(layers['head'], col, s)
    return layers, order


def register_visible_paint(layers, order, original):
    """Transfer the approved surface to the complete underdrawings at their rest anchors.

    Assign each visible sample to the frontmost opaque drawing. At an exterior
    contour the nearest painted part owns the fractional coverage. Buried pixels
    retain the whole generated sleeve, shoulder, hip or hood for the next pose.
    """
    src = np.asarray(original)
    alpha = src[:, :, 3]
    owner = np.zeros(alpha.shape, dtype='uint8')
    for i, name in enumerate(order, 1):
        owner[np.array(layers[name].getchannel('A')) > 100] = i
    nearest = ndimage.distance_transform_edt(owner == 0, return_distances=False, return_indices=True)
    owner = owner[tuple(nearest)]
    for i, name in enumerate(order, 1):
        im = np.array(layers[name])
        visible = owner == i
        im[visible] = src[visible]
        # Partial-alpha edges on a single outer contour should blend only once.
        im[~visible & (alpha < 225), 3] = 0
        layers[name] = largest(Image.fromarray(im))


def suit(im):
    px = np.asarray(im).astype(float)
    # Only pixels connected to the flat cloth can contribute, including ink-edge
    # antialiasing. This excludes the warm highlights in the lenses and hair.
    rgb = px[:, :, :3]
    core = np.max(np.abs(rgb - RED), axis=2) < 8
    near = ndimage.binary_dilation(core, iterations=4)
    blend = np.clip((rgb[:, :, 0] - INK[0]) / (RED[0] - INK[0]), 0, 1)
    expected = INK + blend[:, :, None] * (RED - INK)
    cloth = np.max(np.abs(rgb - expected), axis=2) < 19
    return Image.fromarray((near * cloth * blend * px[:, :, 3]).round().astype('uint8'))


def rig_scale(layers):
    # Match the opaque horn-to-sole span on the actual output grid. At this
    # resolution rounding either tip can add or lose a pixel between views.
    def bounds(name, size=None):
        art = layers[name]
        if size:
            art = art.resize(size, RESAMPLE)
        return art.getchannel('A').point(lambda a: 255 if a > 127 else 0).getbbox()

    def extent(size=None):
        return bounds('head', size)[1], max(bounds(k, size)[3] for k in ('foot_a', 'foot_b'))

    top, bottom = extent()
    nominal = round(SIZE[1] * BODY_HEIGHT / (bottom - top))
    for height in (nominal, nominal - 1, nominal + 1):
        scale = height / SIZE[1]
        size = (round(SIZE[0] * scale), height)
        top, bottom = extent(size)
        if bottom - top == BODY_HEIGHT:
            return size, scale, GROUND - bottom
    raise ValueError('Cannot fit the opaque figure to the A2 rig height')


def export_view(source, col, v, s):
    original = source.crop((480 * col, 0, 480 * (col + 1), 690))
    ref = isolate(original)
    layers, order = build_view(col, v, s, ref)
    size, scale, top = rig_scale(layers)
    centre = A2['views'][v]['pieces']['torso']['pivot'][0]

    def point(p):
        return [round(centre + (p[0] - s['centre']) * scale), round(top + p[1] * scale)]

    pivot = {
        'head': s['neck'],
        'head_blink': s['neck'],
        'ponytail': s['tie'],
        'torso': s['hip'],
        'arm_free': s['free'],
        'arm_hold': s['hold'],
        'maca': s['grip'],
        'fingers': s['grip'],
    }
    for i, k in enumerate('ab'):
        l, t, r, _ = s['legs'][i]
        pivot['leg_' + k] = ((l + r) / 2, t + 15)
        pivot['foot_' + k] = s['ankles'][i]
    info = {
        'order': order,
        'spike': point((s['pole'], 14)),
        'grip': point(s['grip']),
        # A pixel of outward slant on the upright staff retains the rig's signed
        # clearance at the hood (prepare uses sign(tilt) to choose the side).
        'tilt': 0.1 if s['pole'] > s['centre'] else -0.1,
        'belly': point(s['belly']),
        'pieces': {},
    }
    path = OUT / v
    (path / 'mask').mkdir(parents=True, exist_ok=True)
    for key, im in layers.items():
        # Resample every piece on one pixel grid before trimming its borders.
        scaled = im.resize(size, RESAMPLE)
        box = scaled.getchannel('A').getbbox()
        ox, oy = point((0, 0))
        # The rig rolls each espardenya about its bitmap's bottom. Discard the
        # resampler's subpixel fringe below the common floor.
        if key.startswith('foot'):
            box = (*box[:3], min(box[3], GROUND - oy))
        xy = [ox + box[0], oy + box[1]]
        img = scaled.crop(box)
        img.save(path / (key + '.png'))
        p = {'x': xy[0], 'y': xy[1], 'w': img.width, 'h': img.height, 'pivot': point(pivot[key])}
        if key.startswith('head'):
            p['horns'] = [point(q) for q in s['horns']]
        if key == 'torso':
            p['belly'] = info['belly']
        if key in ('arm_hold', 'fingers'):
            p['grip'] = info['grip']
        info['pieces'][key] = p
        if key != 'maca' and not key.startswith('foot'):
            suit(img).save(path / 'mask' / (key + '.png'))
    # Read back the shipped PNGs at the shipped anchors.
    rest = Image.new('RGBA', (670, 792))
    for key in order:
        p = info['pieces'][key]
        rest.alpha_composite(Image.open(path / (key + '.png')), (p['x'], p['y']))
    exp = Image.new('RGBA', rest.size)
    exp.paste(original.resize(size, RESAMPLE), point((0, 0)))
    paper = (255, 248, 238)

    def flatten(im):
        bg = Image.new('RGB', im.size, paper)
        bg.paste(im, mask=im.getchannel('A'))
        return np.array(bg).astype(float)

    active = (np.array(rest.getchannel('A')) > 64) | (np.max(np.abs(flatten(exp) - paper), axis=2) > 28)
    print(f'{v}: rest RGB mean absolute error {np.abs(flatten(rest) - flatten(exp))[active].mean():.2f}/255')
    return info


def main():
    source = Image.open(HERE / 'vistes.png')
    spec = {
        'cell': [670, 792],
        'note': 'C1, from redisseny/kawaii-c1/build.py. Anchors are in cell pixels.',
        'views': {},
    }
    for col, (v, s) in enumerate(VIEWS.items()):
        spec['views'][v] = export_view(source, col, v, s)
    (OUT / 'pieces.json').write_text(json.dumps(spec, indent=1) + '\n')


if __name__ == '__main__':
    main()
