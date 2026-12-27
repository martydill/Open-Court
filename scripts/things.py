#!/usr/bin/env python3
"""Makes the pictures that go with assets/outside/things.json: python3 scripts/things.py <folder for downloads>, after scripts/things.js has been run with the same one.

Colours are in <name>.webp and bumps in <name>_n.webp. Things made of several materials have them side by side.
"""
import json, os, sys
from PIL import Image
import numpy as np

tmp, out = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'outside'); pics = json.load(open(os.path.join(tmp, 'pics.json'))); f = os.path.join(out, 'things.json'); things = json.load(open(f))
for name, p in pics.items():
    px, C, N = p['px'], [], []; load = lambda u, mode: Image.open(os.path.join(tmp, p['id'], u)).convert(mode).resize((px, px), Image.LANCZOS)
    for i, m in enumerate(p['mats']):
        c = load(m['color'], 'RGBA') if m['soft'] else load(m['color'], 'RGB'); arm = np.asarray(load(m['arm'], 'RGB')).astype(float) / 255 if m.get('arm') else np.array([[[1, .7, 0]]]); C.append(c.convert('RGBA')); N.append(load(m['bumps'], 'RGB') if m.get('bumps') else Image.new('RGB', (px, px), (128, 128, 255)))
        if m['soft'] and not m['glass']:  # colours run on under the edge of a leaf
            a = np.asarray(c).astype(np.float32); al = a[..., 3:] / 255; full = np.where(al > .5, a[..., :3], 0); have = (al > .5).astype(np.float32)
            for r in (2, 4, 8, 16, 32, 64):
                bl = lambda z: np.stack([np.asarray(Image.fromarray(z[..., k]).resize((px // r,) * 2, Image.BOX).resize((px, px), Image.BILINEAR)) for k in range(z.shape[2])], 2); s, t = bl((a[..., :3] * al).astype(np.float32)), bl(al.astype(np.float32)); full = np.where(have > 0, full, np.where(t > .02, s / np.maximum(t, 1e-3), 0)); have = np.maximum(have, (t > .02).astype(np.float32))
            C[-1] = Image.fromarray(np.concatenate([np.clip(full, 0, 255), a[..., 3:]], 2).astype(np.uint8))
        things[name]['mats'][i].update(rough=round(float(arm[..., 1].mean()), 2), metal=round(float(arm[..., 2].mean()), 2), glass=m['glass'])
    n = len(C); soft = any(m['soft'] and not m['glass'] for m in p['mats']); sheet = lambda l, mode: [s := Image.new(mode, (px * n, px)), [s.paste(im.convert(mode), (i * px, 0)) for i, im in enumerate(l)]][0]
    sheet(C, 'RGBA' if soft else 'RGB').save(os.path.join(out, name + '.webp'), quality=80, method=6, exact=True); sheet(N, 'RGB').resize((px * n, px)).save(os.path.join(out, name + '_n.webp'), quality=82, method=6)
json.dump(things, open(f, 'w'), separators=(',', ':'))
