"""The approved mechanic art (nb3/, nb4/) → public/jocs/pixel-fire/sprites/mecaniques/*.webp, sized for a phone.
uv run --with pillow --with numpy --with scipy tools/dev/pixel-fire-props/mecaniques/to-webp.py"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = Path(__file__).parent
OUT = SRC.parents[3] / 'public/jocs/pixel-fire/sprites/mecaniques'
OUT.mkdir(parents=True, exist_ok=True)


def read(p):
    return Image.open(SRC / p).convert('RGBA')


def fit(im, side):
    k = side / max(im.size)
    return im if k >= 1 else im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)


def save(name, im, **kw):
    im.save(OUT / f'{name}.webp', **({'quality': 88, 'method': 6, 'alpha_quality': 95} | kw))


# the new-mechanic card's and the level path's icons
for key, src in dict(hooded='nb3/hooded', link='nb3/link', gate='nb3/gate', lock='nb3/lock', surprise='nb3/surprise',
                     snake='nb3/snake', egg='nb3/egg', mouth='nb3/mouth', ice='nb3/ice', frozen='nb3/frozen', pipe='nb4/pipe').items():
    save(f'icon-{key}', fit(read(f'{src}/icon.png'), 384))
save('icon-big', fit(read('nb3/big/icon-clean.png'), 384))
save('icon-wood', fit(read('nb4/wood/medallion-icon.png'), 384))

for name, src, side in [('cloud', 'nb3/hooded/cloud-blank.png', 192), ('rope', 'nb3/link/prop2-rope.png', 256),
                        ('padlock', 'nb3/lock/prop1-padlock.png', 192), ('key', 'nb3/lock/key-thick.png', 192),
                        ('ash', 'nb3/surprise/block-blank.png', 96), ('crate', 'nb4/egg/prop1-crate-r5.png', 512),
                        ('nest', 'nb4/snake/nest.png', 192), ('ice', 'nb4/ice/prop1-slab.png', 361),
                        ('plank', 'nb4/wood/plank.png', 256), ('mallet', 'nb4/wood/ceptrot-dark.png', 384),
                        ('badge', 'nb4/frozen/badge-blank.png', 128)]:
    save(name, fit(read(src), side))
for c in ('black', 'orange', 'red', 'yellow'):
    save(f'powder-{c}', fit(read(f'nb4/pipe/polvori-{c}.png'), 192))
# the tail's strip repeats and meets its tip pixel for pixel: lossless (nb4's corner tile is not needed, the ribbon bends the strip)
for name, src in [('tail-body', 'nb4/snake/seg-straight.png'), ('tail-tip', 'nb4/snake/tail-tip.png')]:
    save(name, read(src).resize((128, 128), Image.LANCZOS), lossless=True)

# the frozen block's window lets the diable through, as on the approved sheet (nb4/_build_part1.py)
ice = fit(read('nb4/frozen/prop1.png'), 192)
a = np.asarray(ice, dtype=np.float32).copy()
h, w = a.shape[:2]
y, x = np.mgrid[0:h, 0:w]
inner = ndimage.gaussian_filter(((x > .25 * w) & (x < .75 * w) & (y > .21 * h) & (y < .79 * h)).astype(np.float32), sigma=4.5 * w / 128)
lum = a[..., :3] @ [.299, .587, .114]
a[..., 3] *= 1 - .6 * inner * np.clip((lum - 120) / 40, 0, 1)
save('frozen', Image.fromarray(a.astype(np.uint8), 'RGBA'))

# the mouth's four flames side by side, and the front lip of each, drawn over the diable standing in it (nb4/_build_mouth.py)
frames = [read(f'nb4/mouth/fire-ring-f{i}.png') for i in (1, 2, 3, 4)]
y, x = np.mgrid[0:384, 0:512]
lip = np.clip((y - (280 - 42 * np.clip(((x - 256) / (512 * .34)) ** 2, 0, 1.5))) / 4, 0, 1)
for name, front in [('ring', False), ('ring-lip', True)]:
    strip = Image.new('RGBA', (768, 144))
    for i, f in enumerate(frames):
        if front:
            a = np.asarray(f).copy()
            a[..., 3] = np.round(a[..., 3] * lip)
            f = Image.fromarray(a, 'RGBA')
        strip.paste(f.resize((192, 144), Image.LANCZOS), (192 * i, 0))
    save(name, strip)
