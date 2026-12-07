"""Bake mouth poses from the portraits used for the approved videos."""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

from tracked_lips import render

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('character', choices=['adam', 'noura'])
character = parser.parse_args().character

here = Path(__file__).resolve().parent
assets = here.parents[1] / 'front' / 'mentor' / 'assets'
size = 720
scale = size / 880
left, top, width, height = 298, 276, 160, 100
region = np.s_[top:top + height, left:left + width]
source = np.asarray(Image.open(assets / f'{character}.webp').convert('RGB').resize((size, size)))
speaking = np.asarray(Image.open(here / f'{character}-expression.webp').convert('RGB').resize((size, size)))
poses = np.load(here / f'{character}-lip-motion.npz')['poses']
neutral, opened, _ = poses
y, x = np.mgrid[top:top + height, left:left + width] / scale
mask = np.clip((1 - ((x - 460) / 80)**4 - ((y - 391) / 47)**4) * 3, 0, 1)


def sample(xx, yy, texture):
    xx = np.clip(xx * scale, 0, size - 1.001)
    yy = np.clip(yy * scale, 0, size - 1.001)
    ix, iy = xx.astype(int), yy.astype(int)
    dx, dy = (xx - ix)[..., None], (yy - iy)[..., None]
    upper = texture[iy, ix] * (1 - dx) + texture[iy, ix + 1] * dx
    lower = texture[iy + 1, ix] * (1 - dx) + texture[iy + 1, ix + 1] * dx
    return upper * (1 - dy) + lower * dy


atlas = Image.new('RGB', (width * 11, height * 15))
for rounded in range(5):
    for level in range(33):
        opening = level / 32
        target = neutral + (opened - neutral) * opening
        center = (target[7, 0] + target[13, 0]) / 2
        target[:, 0] = center + (target[:, 0] - center) * (1 - .053 * rounded)
        frame = source.astype('float32')
        if level:
            # Use one set of teeth. Ease back into the neutral texture near the seal.
            render(frame, region, x, y, poses, target, (source, speaking, source), sample,
                   mask * min(1, opening * 8), single_plate=True)
        index = rounded * 33 + level
        atlas.paste(Image.fromarray(frame[region].round().clip(0, 255).astype('uint8')),
                    (index % 11 * width, index // 11 * height))
atlas.save(assets / f'{character}-mouth.webp', lossless=True)
