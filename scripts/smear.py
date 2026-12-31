"""Rebuilds the skin at the edge of some faces, where the Rocketbox picture is only smeared.

    python3 scripts/smear.py [head id ...]

Needs Pillow and NumPy. Some of the originals wear their hair, or a cap, as a separate piece. The face underneath stops at its edge, and beyond that the picture is a row of pixels drawn out into stripes. This fills those places in assets/heads/<id>.jpg and in both close-ups with the colour around them and the grain of the man's own cheek. It is only run once for a head, and again if scripts/close-ups.py has made its close-ups anew.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from neck import blur

HEADS = Path(__file__).resolve().parent.parent / 'assets' / 'heads'
BOX, SIZE, MIDDLE = (432, 96), (1216, 1024), 591  # the close-up's corner in a 2048 x 2048 picture, its size, and the middle of the face in it
# The left half of each place, in pixels of the close-up; the right half mirrors it. skin: filled as above, hair: painted dark, so that hair grows there. grain: a clean patch of cheek: left, top, right, bottom
PLACES = {
    'a21': dict(grain=(300, 560, 400, 660), skin=[
        [(264, 285), (238, 350), (220, 400), (198, 452), (181, 495), (157, 545), (142, 590), (129, 640), (115, 690), (97, 735), (85, 766), (44, 772), (0, 792), (0, 838), (50, 850), (112, 850), (118, 806), (166, 800), (170, 750), (190, 705), (204, 650), (216, 600), (232, 560), (250, 525), (258, 480), (272, 440), (298, 400), (318, 340), (330, 285)],
        [(348, 176), (378, 180), (450, 148), (510, 120), (546, 104), (546, 176), (500, 202), (450, 224), (400, 250), (348, 252)]]),
    'w01': dict(grain=(300, 560, 400, 660), skin=[
        [(296, 292), (350, 275), (400, 263), (450, 253), (500, 246), (550, 249), (592, 256), (592, 332), (550, 330), (500, 336), (450, 338), (400, 348), (350, 360), (318, 358), (296, 350)]],
        hair=[[(0, 0), (168, 0), (232, 60), (264, 165), (270, 220), (272, 298), (212, 366), (180, 376), (100, 302), (62, 220), (0, 192)]]),
    'O4': dict(grain=(330, 580, 430, 680), skin=[
        [(270, 240), (260, 290), (235, 355), (197, 405), (140, 480), (117, 540), (100, 600), (82, 650), (69, 700), (62, 742), (34, 768), (14, 800), (0, 838), (0, 1023), (30, 960), (62, 905), (84, 850), (112, 806), (146, 790), (166, 750), (170, 690), (172, 640), (184, 590), (194, 545), (212, 510), (237, 460), (262, 420), (297, 370), (326, 320), (345, 240)]]),
}


def mask(polygons, w, h):
    im = Image.new('L', SIZE)
    for p in polygons:
        for q in (p, [(2 * MIDDLE - x, y) for x, y in p]):
            ImageDraw.Draw(im).polygon(q, fill=255)
    return np.asarray(im.resize((w, h), Image.BILINEAR)) > 100


def fill(a, hole, known):
    """The colours of what is known, spread evenly over the hole. They are smooth, so a quarter of the size will do."""
    full, small = a.shape[1::-1], (a.shape[1] // 4, a.shape[0] // 4)
    less = lambda m: np.asarray(Image.fromarray(m.astype(np.float32)).resize(small, Image.BOX), np.float64)
    a, hole, known = np.dstack([less(a[..., c]) for c in range(3)]), less(hole) > 0, less(known) > .99
    unknown = hole | ~known
    out, weight = np.where(unknown[..., None], 0, a), (~unknown).astype(float)
    # from coarse to fine: a first guess from wide averages, then evened out
    guess = np.zeros_like(a)
    done = np.zeros(hole.shape)
    for r in (8, 16, 32, 64, 128):
        r = max(2, round(r * a.shape[0] / 1024))
        w = blur(weight, r)
        new = (done == 0) & (w > .02)
        for c in range(3):
            guess[..., c][new] = (blur(out[..., c], r) / np.maximum(w, 1e-6))[new]
        done[new] = 1
    g = np.where(unknown[..., None], guess, a)
    for step in (16, 8, 4, 2, 1):
        for _ in range(250):
            p = np.pad(g, ((step, step), (step, step), (0, 0)), 'edge')
            g[unknown] = ((p[:-2 * step, step:-step] + p[2 * step:, step:-step] + p[step:-step, :-2 * step] + p[step:-step, 2 * step:]) / 4)[unknown]
    return np.dstack([np.asarray(Image.fromarray(g[..., c].astype(np.float32)).resize(full, Image.BICUBIC)) for c in range(3)])


def grain(a, box, k):
    """The fine detail of one patch, laid side by side over the whole picture."""
    x0, y0, x1, y1 = (round(v * k) for v in box)
    r = max(2, round(7 * k))
    p = a[y0 - 3 * r:y1 + 3 * r, x0 - 3 * r:x1 + 3 * r]
    p = (p - np.dstack([blur(p[..., c], r) for c in range(3)]))[3 * r:-3 * r, 3 * r:-3 * r]
    p = np.concatenate([p, p[:, ::-1]], 1)
    p = np.concatenate([p, p[::-1]], 0)
    return np.tile(p, (a.shape[0] // p.shape[0] + 1, a.shape[1] // p.shape[1] + 1, 1))[: a.shape[0], : a.shape[1]]


def mend(a, spec, bumps=False):
    h, w = a.shape[:2]
    k, hole = h / SIZE[1], mask(spec['skin'], w, h)
    # hair and the gaps between the parts of the picture must not spread into the skin
    known = np.ones(hole.shape, bool)
    if not bumps:
        light = blur(a.sum(2), max(1, round(2 * k)))
        known = light > .50 * np.median(light[hole])
    soft = blur(hole.astype(float), max(1, round(5 * k)))[..., None]
    detail = grain(a, spec['grain'], k)
    if bumps:
        detail[..., 2] *= .5
    out = a * (1 - soft) + (fill(a, hole, known) + detail) * soft
    if 'hair' in spec:
        dark = blur(mask(spec['hair'], w, h).astype(float), max(1, round(4 * k)))[..., None]
        plain = np.array([128, 128, 20]) if bumps else np.array([17, 14, 12]) + (a - np.dstack([blur(a[..., c], max(2, round(7 * k))) for c in range(3)])) * .25
        out = out * (1 - dark) + plain * dark
    return out


def pixels(a):
    return Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8))


def head(name, heads=HEADS):
    spec = PLACES[name]
    path = heads / f'{name}.jpg'
    im = Image.open(path)
    tables, half, k = im.quantization, im.layer[0][1] == 2, im.width / 2048
    a = np.asarray(im.convert('RGB'), np.float64).copy()
    x, y, w, h = (round(v * k) for v in BOX + SIZE)
    a[y:y + h, x:x + w] = mend(a[y:y + h, x:x + w], spec)
    pixels(a).save(path, qtables=tables, subsampling=2 if half else 0, optimize=True)
    near = heads / 'close' / f'{name}.webp'
    pixels(mend(np.asarray(Image.open(near).convert('RGB'), np.float64), spec)).save(near, quality=84, method=6)
    rough = heads / 'close' / f'{name}_n.jpg'
    im = Image.open(rough)
    pixels(mend(np.asarray(im.convert('RGB'), np.float64), spec, True)).save(rough, qtables=im.quantization, subsampling=0, optimize=True)


if __name__ == '__main__':
    for name in sys.argv[1:] or PLACES:
        head(name)
        print(name)
