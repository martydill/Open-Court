"""Repaints the neck in assets/heads/<id>.jpg where the Rocketbox picture has a gap.

    python3 scripts/neck.py <head id> ...           the back of the neck
    python3 scripts/neck.py --collar <head id> ...  the side of the neck, by the collar

Needs Pillow and NumPy, and is only run once, when a head is added. On some heads the skin behind the neck fades to black, or to a dark band, just before it meets the scalp, which shows as a line across the neck. That strip is filled from what lies around it. Done so far: b01, m01, m04, p05, D5.

Every Rocketbox head has a wedge at the side of the neck that is black or holds something else, which shows as dark splinters by the collar. It is filled the same way. Done for every head so far.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HEADS = Path(__file__).resolve().parent.parent / 'assets' / 'heads'
# the strip where scalp and neck meet, in pixels of a 1024 x 1024 picture; every head has the same layout, and the right side mirrors the left
STRIP = [(-1, 467), (80, 470), (112, 491), (150, 520), (222, 544), (222, 552), (160, 554), (110, 548), (-1, 540)]
ROWS, GRAIN = slice(440, 600), slice(116, 156)  # the part worked on, and the rows of it that are always plain skin

# the wedge by the collar, in pixels of a 2048 x 2048 picture
WEDGE = [(36, 1212), (250, 1236), (350, 1240), (424, 1262), (404, 1346), (384, 1346), (300, 1290), (230, 1270), (150, 1262), (36, 1250)]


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


def spread(a, hole):
    """Carries what surrounds the hole inwards until it is even."""
    a = a.copy()
    a[hole] = a[~hole].mean(0)
    for step in (32, 16, 8, 4, 2, 1):
        for _ in range(300):
            p = np.pad(a, ((step, step), (step, step), (0, 0)), 'edge')
            a[hole] = ((p[:-2 * step, step:-step] + p[2 * step:, step:-step] + p[step:-step, :-2 * step] + p[step:-step, 2 * step:]) / 4)[hole]
    return a


def collar(head):
    path = HEADS / f'{head}.jpg'
    im = Image.open(path)
    tables, half, k = im.quantization, im.layer[0][1] == 2, im.width / 2048
    a, mask = np.asarray(im.convert('RGB'), np.float64).copy(), Image.new('L', im.size)
    ImageDraw.Draw(mask).polygon([(x * k, y * k) for x, y in WEDGE], fill=255)
    box = slice(int(1150 * k), int(1400 * k)), slice(0, int(520 * k))
    part, hole = a[box], np.asarray(mask)[box] > 0
    # only skin may spread: what lies outside the neck's part of the picture is nearly black
    light = part.sum(2)
    bare = light < .55 * np.median(light[: int(40 * k)])
    out = spread(part, hole | bare)
    plain = part[: int(50 * k), int(60 * k): int(460 * k)]  # the skin's own grain, from the plain part above
    grain = plain - np.dstack([blur(plain[..., c], 5) for c in range(3)])
    grain = np.tile(np.concatenate([grain, grain[::-1]]), (4, 2, 1))[: part.shape[0], : part.shape[1]]
    soft = blur(hole.astype(float), max(1, round(3 * k)))[..., None]
    a[box] = part * (1 - soft) + (out + grain) * soft
    a[box][bare & ~hole] = part[bare & ~hole]
    Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(path, qtables=tables, subsampling=2 if half else 0, optimize=True)


if __name__ == '__main__':
    for h in [x for x in sys.argv[1:] if not x.startswith('--')]:
        (collar if '--collar' in sys.argv else mend)(h)
        print(h)
