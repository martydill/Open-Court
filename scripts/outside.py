#!/usr/bin/env python3
"""Makes the pictures for the courts outside, assets/outside/: tiling surfaces, skies and sprigs of leaves.

    python3 scripts/outside.py <folder for downloads> [surfaces] [skies] [leaves=<folder of EZ-Tree's leaf pictures>]

Surfaces and skies come from Poly Haven (polyhaven.com, CC0). It needs Pillow and NumPy. scripts/things.js makes the objects and scripts/trees.js the trees.
"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'outside')
# name: Poly Haven's id, pixels across of the colours and of the bumps. How many metres each covers is in src/venue/practice/open/surfaces.js
SURFACES = {
    'brick': ('brick_wall_09', 1024, 1024), 'brick2': ('brick_wall_001', 1024, 1024), 'plaster': ('painted_plaster_wall', 512, 512), 'asphalt': ('asphalt_04', 1024, 1024), 'road': ('asphalt_02', 1024, 1024),
    'concrete': ('brushed_concrete', 1024, 512), 'hex': ('hexagonal_concrete_paving', 1024, 1024), 'grass': ('leafy_grass', 1024, 1024), 'path': ('grass_path_3', 1024, 512), 'sand': ('dense_sand', 512, 1024),
    'planks': ('weathered_brown_planks', 1024, 1024), 'tar': ('bitumen', 1024, 512), 'bark': ('bark_brown_01', 512, 512), 'palm': ('palm_tree_bark', 512, 512)}
# name: id, and the brightest a cloud may be next to the middle of the sky, which is 1. The sun itself is cut out: the shader draws it
SKIES = {'day': ('kloofendal_48d_partly_cloudy_puresky', 9), 'sunset': ('kloppenheim_06_puresky', 14), 'night': ('kloppenheim_07_puresky', 9)}
LOW = -4  # degrees below the horizon that a sky picture reaches


def files(k): return json.loads(subprocess.run(['curl', '-sf', '--retry', '3', 'https://api.polyhaven.com/files/' + k], capture_output=True, check=True).stdout)


def fetch(url, folder):
    f = os.path.join(folder, os.path.basename(url))
    if not os.path.exists(f): subprocess.run(['curl', '-sf', '--retry', '3', '-o', f, url], check=True)
    return f


def radiance(f):
    b = open(f, 'rb').read(); p = b.index(b'\n\n') + 2; q = b.index(b'\n', p); _, h, _, w = b[p:q].split(); h, w = int(h), int(w)
    d = np.frombuffer(b, np.uint8, offset=q + 1); o = np.zeros((h, w, 4), np.uint8); i = 0
    for y in range(h):
        i += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(d[i]); i += 1
                if n > 128: o[y, x:x + n - 128, c] = d[i]; i += 1; x += n - 128
                else: o[y, x:x + n, c] = d[i:i + n]; i += n; x += n
    e = o[..., 3].astype(np.float32); return o[..., :3].astype(np.float32) * np.where(e > 0, np.exp2(e - 136), 0)[..., None]


def surfaces(tmp):
    for name, (k, a, b) in SURFACES.items():
        f = files(k)
        for kind, size, end, q in (('Diffuse', a, '', 78), ('nor_gl', b, '_n', 84)): Image.open(fetch(f[kind]['1k']['jpg']['url'], tmp)).convert('RGB').resize((size, size), Image.LANCZOS).save(os.path.join(ROOT, f'{name}{end}.webp'), quality=q, method=6)


def skies(tmp):
    for name, (k, most) in SKIES.items():
        a = radiance(fetch(files(k)['hdri']['4k']['hdr']['url'], tmp)); h, w, _ = a.shape; a = a[:round(h * (90 - LOW) / 180)]; a = a / np.median(a[:h // 2].mean(2)); l = a.mean(2); y, x = np.unravel_index(l.argmax(), l.shape)
        a *= np.minimum(1, most / np.maximum(l, 1e-6))[..., None]; v = a / (1 + a); v = np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-6) ** (1 / 2.4) - .055)
        Image.fromarray((v * 255 + .5).astype(np.uint8)).save(os.path.join(ROOT, f'sky_{name}.webp'), quality=93, method=6); print(name, 'the sun is', round(x / w * 360, 1), 'degrees from the left and', round(90 - y / h * 180, 1), 'up')


def leaves(folder):
    # colours run on under the edge of each leaf, so that small copies don't get a pale rim
    for n in ('oak', 'ash'):
        im = Image.open(os.path.join(folder, n + '_color.png' if os.path.exists(os.path.join(folder, n + '_color.png')) else n + '.png')).convert('RGBA').resize((512, 512), Image.LANCZOS); a = np.asarray(im).astype(np.float32); al = a[..., 3:] / 255; c, m = a[..., :3] * al, al.copy(); full = np.where(al > .5, a[..., :3], 0); have = (al > .5).astype(np.float32)
        for r in (2, 4, 8, 16, 32, 64):
            bl = lambda z: np.stack([np.asarray(Image.fromarray(z[..., i]).resize((512 // r,) * 2, Image.BOX).resize((512, 512), Image.BILINEAR)) for i in range(z.shape[2])], 2); s, t = bl(c), bl(m); full = np.where(have > 0, full, np.where(t > .02, s / np.maximum(t, 1e-3), 0)); have = np.maximum(have, (t > .02).astype(np.float32))
        Image.fromarray(np.concatenate([np.clip(full, 0, 255), a[..., 3:]], 2).astype(np.uint8)).save(os.path.join(ROOT, f'leaf_{n}.webp'), quality=80, method=6, exact=True)


if __name__ == '__main__':
    tmp, what = sys.argv[1], sys.argv[2:] or ['surfaces', 'skies']; os.makedirs(tmp, exist_ok=True); os.makedirs(ROOT, exist_ok=True)
    if 'surfaces' in what: surfaces(tmp)
    if 'skies' in what: skies(tmp)
    for w in what:
        if w.startswith('leaves='): leaves(w[7:])
