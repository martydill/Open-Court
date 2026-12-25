"""Repaints the neck in assets/heads/<id>.jpg where the Rocketbox picture has a gap.

    python3 scripts/neck.py <head id> ...
    python3 scripts/neck.py --side <head id> ...
    python3 scripts/neck.py --mirror

Needs Pillow and NumPy, and is only run once, when a head is added. On some heads the skin behind the neck fades to black, or to a dark band, just before it meets the scalp, which shows as a line across the neck. That strip is filled from what lies around it. Done so far: b01, m01, m04, p05, D5.
--side does the same for a patch low on the right of the neck, black on most heads, which showed as a dark sliver beside the collar. Done for every head.
--mirror takes a streaked strip on the left of the nape from the clean right side, in the two pictures that had it: hero's, and the bumps every head shares (assets/textures/head_normal.jpg). Done.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HEADS = Path(__file__).resolve().parent.parent / 'assets' / 'heads'
# the strip where scalp and neck meet, in pixels of a 1024 x 1024 picture; every head has the same layout, and the right side mirrors the left
STRIP = [(-1, 467), (80, 470), (112, 491), (150, 520), (222, 544), (222, 552), (160, 554), (110, 548), (-1, 540)]
BACK = ([STRIP, [(1023 - x, y) for x, y in STRIP]], slice(440, 600), slice(0, 1024), slice(116, 156))  # what to fill, the rows and columns worked on, and which of those rows are always plain skin
SIDE = ([[(117, 625), (191, 624), (210, 636), (203, 671), (191, 671), (154, 642), (117, 632)]], slice(588, 692), slice(70, 260), slice(0, 30))
HERO = ([[(20, 606), (82, 608), (120, 616), (165, 624), (204, 636), (209, 642), (203, 671), (191, 671), (154, 642), (120, 633), (80, 622), (20, 616)]], slice(556, 692), slice(0, 260), slice(0, 34))  # this head's gap runs on to the back

STREAK = [(40, 1174), (150, 1186), (245, 1206), (318, 1180), (378, 1188), (380, 1248), (422, 1275), (404, 1345), (40, 1345)]  # in pixels of a 2048 x 2048 picture


def blur(a, r):
    w = np.hanning(2 * r + 3)[1:-1]
    for axis in (0, 1):
        a = np.apply_along_axis(lambda c: np.convolve(np.pad(c, r, 'edge'), w / w.sum(), 'valid'), axis, a)
    return a


def mend(head, where=BACK):
    path = HEADS / f'{head}.jpg'
    im = Image.open(path)
    k = im.size[0] // 1024
    assert im.size == (1024 * k, 1024 * k), im.size
    shapes, *area = where
    rows, cols, plain = (slice(q.start * k, q.stop * k) for q in area)
    tables, half = im.quantization, im.layer[0][1] == 2
    im = im.convert('RGB')
    mask = Image.new('L', im.size)
    for shape in shapes:
        ImageDraw.Draw(mask).polygon([(x * k, y * k) for x, y in shape], fill=255)
    a, hole = np.asarray(im, np.float64).copy(), np.asarray(mask)[rows, cols] > 0
    part, known = a[rows, cols], (~hole).astype(float)
    # the colour around the strip, without its fine detail, spread inwards until it is even
    weight = np.maximum(blur(known, 5), 1e-6)
    soft = np.dstack([blur(part[..., c] * known, 5) / weight for c in range(3)])
    fill = soft.copy()
    for step in (16, 8, 4, 2, 1):
        for _ in range(400):
            p = np.pad(fill, ((step, step), (step, step), (0, 0)), 'edge')
            fill[hole] = ((p[:-2 * step, step:-step] + p[2 * step:, step:-step] + p[step:-step, :-2 * step] + p[step:-step, 2 * step:]) / 4)[hole]
    deep = np.concatenate([part[plain]] * 4)[:len(part)]  # the skin's own grain, from the plain part
    grain = deep - np.dstack([blur(deep[..., c], 6) for c in range(3)])
    edge = blur(hole.astype(float), 3)[..., None]
    out = np.where(hole[..., None], fill + grain, part)
    near = (~hole)[..., None] * edge  # ease the join
    a[rows, cols] = out * (1 - near) + soft * near
    Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(path, qtables=tables, subsampling=2 if half else 0, optimize=True)


def mirror(path, bumps):
    im = Image.open(path)
    assert im.size == (2048, 2048), im.size
    tables, half = im.quantization, im.layer[0][1] == 2
    mask = Image.new('L', im.size)
    ImageDraw.Draw(mask).polygon(STREAK, fill=255)
    part = slice(1100, 1420), slice(0, 500)
    a = np.asarray(im.convert('RGB'), np.float64).copy()
    old, new, hole = a[part], a[:, ::-1][part].copy(), np.asarray(mask)[part] > 0
    if bumps:
        new[..., 0] = 255 - new[..., 0]  # a slope to the left is one to the right on the other side
    else:
        rows = slice(20, 70), slice(60, 400)  # clean skin above the strip: the two sides are not quite equally light
        new *= old[rows].mean((0, 1)) / new[rows].mean((0, 1))
    k = np.minimum(1, 2 * blur(hole.astype(float), 9))[..., None]
    out = old * (1 - k) + new * k
    if bumps:
        n = out / 127.5 - 1
        out = np.where(k > 0, (n / np.linalg.norm(n, axis=2, keepdims=True) + 1) * 127.5, old)
    a[part] = out
    Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(path, qtables=tables, subsampling=2 if half else 0, optimize=True)


if __name__ == '__main__':
    if sys.argv[1:] == ['--mirror']:
        mirror(HEADS / 'hero.jpg', False)
        mirror(HEADS.parent / 'textures' / 'head_normal.jpg', True)
        sys.exit()
    side = sys.argv[1:2] == ['--side']
    for h in sys.argv[1 + side:]:
        mend(h, (HERO if h == 'hero' else SIDE) if side else BACK)
        print(h)
