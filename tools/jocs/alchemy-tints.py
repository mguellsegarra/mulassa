"""Read the icon colours once, offline. The discovery animation needs no canvas readback.
Run from the root after changing any cards: uv run --with pillow --with numpy python tools/jocs/alchemy-tints.py
"""
from pathlib import Path
import json

import numpy as np
from PIL import Image


def tint(path):
    # The canvas downsampled premultiplied colours in 2x2 blocks before reading the pixels.
    with Image.open(path) as source:
        if source.size != (256, 256):
            raise ValueError(f"{path}: expected a 256×256 card")
        pixels = np.array(source.convert("RGBA"), dtype=np.int32)
    pixels[:, :, :3] = (pixels[:, :, :3] * pixels[:, :, 3:] + 127) // 255
    h, w, _ = pixels.shape
    while h > 32 and w > 32:
        h, w = h // 2, w // 2
        pixels = pixels.reshape(h, 2, w, 2, 4).sum(axis=(1, 3)) // 4
    alpha = pixels[:, :, 3:]
    rgba = pixels.astype(np.float32) * np.float32(1 / 255)
    rgb = np.rint(rgba[:, :, :3] / np.maximum(1 / 255, rgba[:, :, 3:]) * 255)
    # Weight by opacity, brightness and saturation. Keep the light pale on grey and white art.
    peak = rgb.max(axis=2, keepdims=True)
    sat = (peak - rgb.min(axis=2, keepdims=True)) / np.maximum(1, peak)
    weights = alpha * sat**2 * peak / 255
    if weights.sum() <= alpha.sum() * .08:
        return "#dfe8f2"
    color = (weights * rgb).sum(axis=(0, 1))
    return "#" + "".join(f"{round(c * 255 / color.max()):02x}" for c in color)


if __name__ == "__main__":
    cards = sorted(Path("public/jocs/alchemy/cards").glob("*.png"))
    if not cards:
        raise SystemExit("Run from the repo root")
    colors = {p.stem: tint(p) for p in cards}
    target = Path("src/jocs/games/alquimia/tints.json")
    target.write_text(json.dumps(colors, indent=2) + "\n", encoding="utf-8")
