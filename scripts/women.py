"""Fit the adult women's Rocketbox heads to the Open Court expression mesh.

    python3 scripts/women.py /path/to/Microsoft-Rocketbox [pictures|shapes]

Requires Pillow and NumPy, like heads.py. Rebuild after changing the common
head, the women's roster head IDs, or the colour of a matching neck.
"""
import base64
import json
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image

from heads import HEADS, Pack, close, mesh, ramp, read, write

OUT = HEADS / 'women'
SOURCES = {i: f'Adults/Female_Adult_{i:02}' for i in (1, 3, 4, 6, 7, 9, 10, 11, 15, 17)}
SOURCES.update({22: 'Adults/Female_Party_02', 14: 'Professions/Business_Female_01', 13: 'Professions/Sports_Female_02'})
# Keep the IDs used by existing leagues. Each head takes a whole face and,
# on related heads, a second scan for the orbital region and brows. Use
# the same mask in all three maps. Never average two sets of features.
CAST = {
    'D3': (14, 11), 'k05': (14, 22), 'k06': (22, 14), 'k01': (11, 14),
    'hero': (14, 14), 'k02': (22, 22), 'c03': (11, 22),
    'D4': (22, 11), 'k07': (14, 10), 'k10': (6, 14), 'k11': (11, 11),
    'k12': (10, 22), 'm02': (14, 7),
    'a01': (7, 7), 'a02': (15, 9), 'a16': (1, 1), 'b03': (15, 15),
    'k24': (4, 4), 'k27': (9, 1), 'k29': (17, 7), 'p08': (7, 4), 's04': (1, 9),
    'a09': (3, 13), 'b02': (13, 13), 'p05': (13, 11)
}


def cheeks(a):
    h = len(a)
    return np.median(np.vstack([a[round(.321*h):round(.355*h), round(x*h):round((x+.036)*h)]
                                for x in (.386, .578)]), axis=(0, 1))


def picture(job):
    root, head = job
    face, eyes = CAST[head]
    # Keep swept hair at the temples. Some originals have bangs across
    # the brows, loose hair covering the ears or an incomplete scalp.
    scalp = 11 if face in (3, 6, 10, 13, 14, 22) else 9
    base = read(HEADS / f'{head}.jpg', 2048)
    tone = cheeks(base)
    y, x = np.ogrid[:2048, :2048]
    y, x = (y.astype(np.float32) + .5) / 2048, np.abs((x.astype(np.float32) + .5) / 2048 - .5)
    # Grade in the full UV chart, then cut both resolutions from it.
    # Preserve the neck join, teeth and rotating eye charts below the chin.
    neck = ramp(.56, .485, y + .068 * ramp(.06, .22, x))
    oval = ((x/.167)**3 + (np.maximum(0, .306-y)/.149)**3)**(1/3)
    front = ramp(1, .76, oval)
    # Loose hair on these two heads crosses the forehead and temples.
    # End the transfer above the brows and inside both side locks.
    if face in (3, 13):
        front *= ramp(.235, .245, y) * ramp(.133, .104, x)
        front *= 1 - ramp(.090, .101, x) * ramp(.264, .245, y)
    orbit = ramp(1, .72, np.hypot((x-.065)/.080, (y-.262)/.062))
    if face == 3:
        orbit = 1 - (1 - orbit) * ramp(.268, .313, y)
    box = np.s_[close.BOX[1]:close.BOX[3], close.BOX[0]:close.BOX[2]]
    colour, relief = np.zeros_like(base), np.zeros((1024, 1216, 3), np.float32)
    for src in {scalp, face, eyes}:
        folder = root / 'Assets/Avatars' / SOURCES[src] / 'Textures'

        def load(kind):
            return read(next(folder.glob(f'*_head_{kind}.tga')), 2048)

        a = load('color')
        # The party scan has a cool wash of light across both brows.
        # Match its forehead and lower lid to the surrounding skin when
        # transferring just the eyes. Cheek grading alone leaves a halo.
        if src == eyes == 22 and face != eyes:
            a *= 1 - ramp(.33, .262, y)[..., None] * np.array([.08, .16, .23], np.float32)
        weight = (1 - front if src == scalp else 0) + (front * (1 - orbit) if src == face else 0) + (front * orbit if src == eyes else 0)
        colour += a * (tone / cheeks(a)) * weight[..., None]
        normal = load('normal')[box]
        shine = load('specular')[box].mean(2)
        normal[..., 2] = shine * (80 / max(8, np.median(shine[380:760, 350:866])))
        relief += normal * weight[box][..., None]
    # The original portraits have baked light under the brow and chin.
    # Ease the socket shadow under the arena's own cast shadows.
    socket = ramp(1, .42, np.hypot((x-.065)/.061, (y-.279)/.038))
    colour *= 1 + .12 * socket[..., None]
    colour = base + (colour - base) * neck[..., None]
    whole = Image.fromarray(np.clip(colour + .5, 0, 255).astype(np.uint8))
    whole.resize((1024, 1024), Image.LANCZOS).save(OUT / f'{head}.jpg', quality=86, optimize=True)
    whole.crop(close.BOX).save(OUT / 'close' / f'{head}.webp', **close.COLOR)
    write(relief, OUT / 'close' / f'{head}_n.jpg', **close.RELIEF)
    return head


def shape(pack, base, path):
    # Register at the two lid rims before rejecting distant matches.
    # The adult rigs have different rest heights and forward offsets.
    here, a = pack.surface(path)
    there, b = base
    x, y, z = pack.points.T
    eye = np.hypot(np.abs(x) - .0326, y - 1.8716)
    skin = (pack.uv[:, 1] > .42) & (z > .012)
    d = here - there
    d -= np.median(d[a & b & skin & (eye < .015)], axis=0)
    known = a & b & skin & (np.linalg.norm(d, axis=1) < .025)
    d = pack.spread(np.where(known[:, None], d, 0), known, 40)
    d = pack.spread(d, rounds=5)
    # The crown and nape differ with the hairstyle. Retain the game's
    # scalp, ear roots and collar. Keep each globe rigid with both lids.
    weight = ramp(.008, .066, z) * ramp(1.725, 1.773, y) * ramp(1.946, 1.895, y)
    weight *= ramp(.015, .030, np.hypot(eye, z - .108))
    # Do not copy the pitch of the forehead or pull the soft tissue
    # around the jaw in twice. The skull fit also tapers at the cheeks.
    d[:, 2] *= 1 - .72 * ramp(1.876, 1.906, y)
    d[:, 0] *= 1 - .80 * ramp(.024, .053, np.abs(x)) * ramp(1.864, 1.809, y)
    # The source scans part their lips by different amounts. Translate
    # both lips and the bite together before the game's final lip seal.
    mouth = ramp(1.4, .64, np.hypot(x/.039, (y-1.803)/.021)) * ramp(.045, .090, z)
    centre = np.median(d[known & (mouth > .95)], axis=0)
    centre[1] *= .42
    d += (centre - d) * mouth[:, None]
    return (d * weight[:, None])[pack.weld]


def shapes(root):
    pack = Pack()
    base = pack.surface(mesh(root, 'Adults/Male_Adult_12'))
    scans = {i: shape(pack, base, mesh(root, folder)) for i, folder in SOURCES.items()}
    # Most of the shape comes from the face, with a smaller contribution
    # from the scan that supplies the eyes.
    data = []
    for face, eyes in CAST.values():
        d = .68 * scans[face] + .14 * scans[eyes]
        data.append(d)
    scale = np.abs(data).max(axis=(1, 2)) / 127
    values = np.rint(data / scale[:, None, None]).astype(np.int8)
    out = dict(who=list(CAST), si=scale.tolist(), I=base64.b64encode(values).decode())
    (HEADS.parent / 'data' / 'women.json').write_text(json.dumps(out, separators=(',', ':')))


if __name__ == '__main__':
    root = Path(sys.argv[1])
    if 'shapes' not in sys.argv:
        (OUT / 'close').mkdir(exist_ok=True, parents=True)
        with Pool(2) as pool:
            for name in pool.imap_unordered(picture, [(root, h) for h in CAST]):
                print(name, flush=True)
    if 'pictures' not in sys.argv:
        shapes(root)
