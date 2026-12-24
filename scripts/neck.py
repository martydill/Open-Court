"""Repaints the back of the neck in assets/heads/<id>.jpg where the Rocketbox picture has a gap.

    python3 scripts/neck.py <head id> ...

Needs Pillow and NumPy, and is only run once, when a head is added. On some heads the skin behind the neck fades to black, or to a dark band, just before it meets the scalp, which shows as a line across the neck. That strip is filled from what lies around it. Done so far: b01, m01, m04, p05, D5.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HEADS = Path(__file__).resolve().parent.parent / 'assets' / 'heads'
# the strip where scalp and neck meet, in pixels of a 1024 x 1024 picture; every head has the same layout, and the right side mirrors the left
STRIP = [(-1, 467), (80, 470), (112, 491), (150, 520), (222, 544), (222, 552), (160, 554), (110, 548), (-1, 540)]
ROWS, GRAIN = slice(440, 600), slice(116, 156)  # the part worked on, and the rows of it that are always plain skin


def blur(a, r):
    w = np.hanning(2 * r + 3)[1:-1]
    for axis in (0, 1):
        a = np.apply_along_axis(lambda c: np.convolve(np.pad(c, r, 'edge'), w / w.sum(), 'valid'), axis, a)
    return a


def mend(head):
    path = HEADS / f'{head}.jpg'
    im = Image.open(path)
    assert im.size == (1024, 1024), im.size
    tables, half = im.quantization, im.layer[0][1] == 2
    im = im.convert('RGB')
    mask = Image.new('L', im.size)
    for side in (lambda x: x, lambda x: 1023 - x):
        ImageDraw.Draw(mask).polygon([(side(x), y) for x, y in STRIP], fill=255)
    a, hole = np.asarray(im, np.float64).copy(), np.asarray(mask)[ROWS] > 0
    part, known = a[ROWS], (~hole).astype(float)
    # the colour around the strip, without its fine detail, spread inwards until it is even
    weight = np.maximum(blur(known, 5), 1e-6)
    soft = np.dstack([blur(part[..., k] * known, 5) / weight for k in range(3)])
    fill = soft.copy()
    for step in (16, 8, 4, 2, 1):
        for _ in range(400):
            p = np.pad(fill, ((step, step), (step, step), (0, 0)), 'edge')
            fill[hole] = ((p[:-2 * step, step:-step] + p[2 * step:, step:-step] + p[step:-step, :-2 * step] + p[step:-step, 2 * step:]) / 4)[hole]
    deep = np.concatenate([part[GRAIN]] * 4)  # the skin's own grain, from the plain part below
    grain = deep - np.dstack([blur(deep[..., k], 6) for k in range(3)])
    edge = blur(hole.astype(float), 3)[..., None]
    out = np.where(hole[..., None], fill + grain, part)
    near = (~hole)[..., None] * edge  # ease the join
    a[ROWS] = out * (1 - near) + soft * near
    Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(path, qtables=tables, subsampling=2 if half else 0, optimize=True)


if __name__ == '__main__':
    for h in sys.argv[1:]:
        mend(h)
        print(h)
