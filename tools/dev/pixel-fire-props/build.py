# Packs the barrier (nb2/nb2-prop-tanca.png, owner's pick of 7 Dec 2026) into a small webp for props.js. Its feet were
# charcoal and vanished on the night floor: their fill turns light steel, the outline stays.
# Run from this folder: uv run --with pillow --with numpy python -I build.py
from PIL import Image
import numpy as np

px = np.asarray(Image.open('nb2/nb2-prop-tanca.png').convert('RGBA')).astype(float)
red = (px[..., 3] > 200) & (px[..., 0] > 150) & (px[..., 1] < 90)
below = np.zeros(red.shape, bool); below[np.nonzero(red)[0].max() + 1:] = True
lum = px[..., :3].mean(2)
fill = below & (px[..., 3] > 200) & (lum > 28)
px[fill, :3] = np.array([150, 146, 160]) * np.clip(lum[fill] / 50, 0.75, 1.35)[:, None]
im = Image.fromarray(np.clip(px, 0, 255).astype(np.uint8))
im.resize((192, round(im.height * 192 / im.width)), Image.LANCZOS).save(
    '../../../public/jocs/pixel-fire/sprites/prop-tanca.webp', quality=88, alpha_quality=100, method=6)
