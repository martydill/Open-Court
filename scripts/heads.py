"""Adds heads to assets/heads/ and assets/data/faces.json.

    python3 scripts/heads.py close <checkout of microsoft/Microsoft-Rocketbox>
    python3 scripts/heads.py scan <checkout of microsoft/Microsoft-Rocketbox> [head id ...]
    python3 scripts/heads.py kin [head id ...]
    python3 scripts/heads.py hair [head id ...]
    python3 scripts/heads.py drop <head id ...>

Needs Pillow and NumPy, and is only run when a head is added. close-ups.py says where each head comes from.

close rebuilds only the close-up maps for all the heads, including composites.

scan takes a head from one of the Rocketbox originals: its picture, graded like the others and with the neck and chest they all share, its shape and the tone of its skin. Run close-ups.py for it afterwards.
Only the head's own mesh and pictures are needed from the checkout, and those of Adults/Male_Adult_12, whose shape is the one the others are measured from.

kin makes a new face out of two that are here already: one man's skin, hair and jaw with another's brows, eyes, nose or mouth. It works because every picture has the same layout. It makes the close-ups too.

hair gives a man the hair and ears of another, where his own picture has none worth showing. Short hair in the game is the hair in the picture. Run it once, after close-ups.py.

drop takes heads out again. a03 and a05 are older, grey men who only lend their features: scan them, run close-ups.py and kin, then drop them.
"""
import base64
import json
import struct
import sys
import zlib
from functools import partial
from importlib import import_module
from multiprocessing import Pool
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image

close = import_module('close-ups')
HEADS, FACES, GAME = close.HEADS, close.HEADS.parent / 'data' / 'faces.json', close.HEADS.parent / 'data' / 'game.json'
BASE = 'hero'  # whose shape is the mesh in game.json
# id: the head whose neck, chest, eyes and teeth it is given
SCANS = {'m06': 'hero', 'm02': 'c08', 'm05': 'D4', 'p03': 'a08', 'a01': 'a08', 'a02': 'a08', 'a09': 'a10', 'a13': 'a08', 'a20': 'a08', 'b04': 'a08', 'd01': 'a08', 'p08': 'a08', 's04': 'a08', 'm03': 'a08', 'b07': 'a08', 'a14': 'a08', 'a03': 'a08', 'a05': 'a08'}
# id: whose skin, hair and jaw it has, and whose eyes with their brows, nose and mouth. None: his own, when he has a beard. Nobody with a beard gives his mouth
KIN = {
    'k01': ('m06', 'O4', 'm01', 'hero'), 'k02': ('hero', 'm06', 'm06', 'O4'), 'k03': ('m01', 'c08', 'hero', 'm06'), 'k04': ('O4', 'm01', 'm06', 'O2'), 'k05': ('m06', 'D4', 'hero', 'm04'), 'k06': ('hero', 'a21', 'm01', 'D2'),
    'k07': ('m04', 'D2', 'm02', 'O2'), 'k08': ('O2', 'm02', 'm04', 'D4'), 'k09': ('D2', 'O2', 'm01', 'm04'), 'k10': ('m02', 'a17', 'O2', 'D4'), 'k11': ('D4', 'm04', 'c08', 'O2'), 'k12': ('c08', 'a15', 'D2', 'hero'),
    'k13': ('a21', 'm04', 'D2', None), 'k14': ('a17', 'D4', 'm02', None), 'k15': ('a15', 'D1', 'O2', None), 'k16': ('D1', 'O2', 'm04', None), 'k17': ('w01', 'm02', 'c08', None), 'k18': ('O5', 'm01', 'hero', None),
    'k19': ('a16', 'a13', 'b03', 'm03'), 'k20': ('a11', 'b07', 'a08', 'a20'), 'k21': ('p06', 'm05', 'a05', 'a02'), 'k22': ('b03', 'D5', 's04', 'a06'), 'k23': ('s04', 'p08', 'a03', 'b06'), 'k24': ('a06', 'b03', 'p06', 'D5'),
    'k25': ('D5', 'a20', 'b01', 'p08'), 'k26': ('m03', 'a16', 'a14', 'O3'), 'k27': ('a20', 'a06', 'a11', 's04'), 'k28': ('b01', 'b06', 'd01', 'a14'), 'k29': ('a02', 'O3', 'm05', 'b07'), 'k30': ('b07', 'p06', 'a13', 'a01'),
    'k31': ('p07', 'a08', 'a02', None), 'k32': ('s01', 'a01', 'b07', None),
}
# heads whose hair was only painted black in the picture, or is as pale as the skin under it, and who lends them his
HAIR = {'O4': 'm06', 'a17': 'O2', 'w01': 'm01', 'a15': 'hero', 'D2': 'm02', 'a21': 'c08', 'b07': 'a08'}
# where those features are. In shares of a head's picture: the middle and half the size of an oval. On the head itself, in metres: its middle, half its width and height
PLACES = {'eyes': ((.5, .262), (.150, .062), 1.882, .060, .030), 'nose': ((.4995, .325), (.056, .054), 1.845, .024, .026), 'mouth': ((.4995, .412), (.088, .040), 1.802, .042, .022)}

# ------------------------------------------------------------------ shapes
def fbx(path):
    """The mesh of a binary FBX file: points, and for each corner of each triangle its point, its place in the picture and its material's name."""
    b = path.read_bytes()
    top = struct.Struct('<QQQB' if struct.unpack_from('<I', b, 23)[0] >= 7500 else '<IIIB')

    def node(o):
        end, count, _, size = top.unpack_from(b, o)
        o += top.size
        if not end:
            return None, o
        name, o, values, inside = b[o:o + size].decode(), o + size, [], []
        for _ in range(count):
            t, o = chr(b[o]), o + 1
            if t in 'fdlib':
                n, packed, size = struct.unpack_from('<III', b, o)
                raw, o = b[o + 12:o + 12 + size], o + 12 + size
                values.append(np.frombuffer(zlib.decompress(raw) if packed else raw, {'f': '<f4', 'd': '<f8', 'l': '<i8', 'i': '<i4', 'b': 'u1'}[t], n))
            elif t in 'SR':
                n = struct.unpack_from('<I', b, o)[0]
                values.append(b[o + 4:o + 4 + n])
                o += 4 + n
            else:
                f = {'Y': '<h', 'C': '<?', 'I': '<i', 'F': '<f', 'D': '<d', 'L': '<q'}[t]
                values.append(struct.unpack_from(f, b, o)[0])
                o += struct.calcsize(f)
        while o < end:
            child, o = node(o)
            if child is None:
                break
            inside.append(child)
        return (name, values, inside), end

    o, root = 27, {}
    while o < len(b):
        n, o = node(o)
        if n is None:
            break
        root[n[0]] = n
    find = lambda n, k: next(c for c in n[2] if c[0] == k)
    mesh = next(c for c in root['Objects'][2] if c[0] == 'Geometry')
    names = [c[1][1].split(b'\0')[0].decode() for c in root['Objects'][2] if c[0] == 'Material']
    points, corners = find(mesh, 'Vertices')[1][0].reshape(-1, 3), find(mesh, 'PolygonVertexIndex')[1][0]
    if np.any(corners[2::3] >= 0) or np.any(corners[0::3] < 0):
        raise ValueError(f'{path}: not made of triangles')
    layer = find(mesh, 'LayerElementUV')
    uv = find(layer, 'UV')[1][0].reshape(-1, 2)[find(layer, 'UVIndex')[1][0]]
    kinds = find(find(mesh, 'LayerElementMaterial'), 'Materials')[1][0]
    return points, np.where(corners < 0, ~corners, corners).reshape(-1, 3), uv.reshape(-1, 3, 2), [names[k] for k in kinds]


def decode(text, kind):
    return np.frombuffer(base64.b64decode(text), kind)


def ramp(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Pack:
    """The head in game.json, and the shapes in faces.json that are measured from it."""
    def __init__(self):
        geo, self.faces = json.loads(GAME.read_text())['geo'], json.loads(FACES.read_text())
        self.at = decode(self.faces['vid'], np.uint16)
        whole = lambda k, n: (decode(geo['data'][k], np.uint16).reshape(-1, n) / 65535 * geo['meta'][k][1] + geo['meta'][k][0])[self.at]
        self.points, self.uv = whole('pos', 3), whole('uv', 2)
        # which points are neighbours; those in the same place count as one
        near = {v: i for i, v in enumerate(self.at)}
        joined = lambda who, most: np.concatenate([(np.abs(self.points[who[i:i + 500], None] - self.points[who]).max(2) < most).argmax(1) for i in range(0, len(who), 500)])
        weld = joined(np.arange(len(self.at)), 2e-4)
        weld = weld[weld]
        t = decode(geo['data']['idx'], np.uint16)[:geo['meta']['groups'][0]].reshape(-1, 3)
        t = np.array([[near[v] for v in f] for f in t if all(v in near for v in f)])
        # the mesh has a few cracks a hair wide, with a point on either side
        sides, n = np.unique(np.sort(np.concatenate([weld[t][:, [0, 1]], weld[t][:, [1, 2]], weld[t][:, [2, 0]]]), 1), axis=0, return_counts=True)
        rim = np.unique(sides[(n == 1) & (sides[:, 0] != sides[:, 1])])
        to = joined(rim, 8e-4)
        weld[rim] = rim[to[to]]
        self.weld = weld[weld]
        t = self.weld[t]
        self.edges = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0)

    def spread(self, d, known=None, rounds=3):
        """Evens out d between neighbours. Only fills in the points that aren't known, if that is given."""
        a, b = self.edges.T
        for _ in range(rounds):
            total, n = np.zeros_like(d), np.zeros(len(d))
            for x, y in ((a, b), (b, a)):
                np.add.at(total, x, d[y])
                np.add.at(n, x, 1)
            new = np.where(n[:, None] > 0, total / np.maximum(n, 1)[:, None], d)
            d = d + (new - d) * .5 if known is None else np.where(known[:, None], d, new)
        return d[self.weld]

    def surface(self, path):
        """Where the surface of a Rocketbox head is at each point of ours, found by its place in the picture, and which of them it doesn't have."""
        points, corners, uv, kinds = fbx(path)
        k = np.array([n.endswith('_head') for n in kinds])
        a, b, c = uv[k].transpose(1, 0, 2)
        size = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])
        ok = np.abs(size) > 1e-12
        a, b, c, size, corners = a[ok], b[ok], c[ok], size[ok], corners[k][ok]
        q = self.uv[:, None]
        v = ((q[..., 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (q[..., 1] - a[:, 1])) / size
        w = ((b[:, 0] - a[:, 0]) * (q[..., 1] - a[:, 1]) - (q[..., 0] - a[:, 0]) * (b[:, 1] - a[:, 1])) / size
        share = np.stack([1 - v - w, v, w], -1)
        place = np.einsum('qtk,tkx->qtx', share, points[corners])[..., [0, 2, 1]] * [1, 1, -1] * .01 * 1.019 + [0, .1532, .0005]
        # both eyes share one spot in the picture, and so do other pairs: of the triangles that fit, the one in the right place
        inside = share.min(-1)
        best = (np.where(inside > -.03, 0, 5 - 3 * inside) + np.linalg.norm(place - self.points[:, None], axis=2)).argmin(1)
        r = np.arange(len(best))
        return place[r, best], inside[r, best] > -.03

    def shape(self, path, base):
        """How a head differs from the one in game.json, in metres."""
        (here, a), (there, b) = self.surface(path), base
        known = a & b & (np.linalg.norm(here - there, axis=1) < .05)
        d = np.where(known[:, None], here - there, 0)
        # his eyes are where everybody's are, because the skeleton says so
        x, y, z = self.points.T
        eye = np.hypot(np.hypot(np.abs(x) - .0325, y - 1.871), z - .105)
        lids, ball = known & (eye > .012) & (eye < .024), (self.uv[:, 0] > .21) & (self.uv[:, 0] < .32) & (self.uv[:, 1] < .12)
        d = np.where(known[:, None], d - np.median(d[lids & ~ball], axis=0), 0)
        d = self.spread(self.spread(d, known, 200))
        d *= (ramp(1.72, 1.83, y) * (.45 + .55 * ramp(.008, .040, eye)))[:, None]
        d[ball] = 0
        return d, int((~known).sum())

    def of(self, head):
        f = self.faces
        if head == BASE:
            return np.zeros_like(self.points)
        i = f['who'].index(head)
        return decode(f['I'], np.int8).reshape(len(f['who']), -1, 3)[i] * f['si'][i]

    def put(self, head, d, tone):
        f, step = self.faces, float(np.abs(d).max() / 127)
        one = np.round(d / step).astype(np.int8)
        all_ = decode(f['I'], np.int8).reshape(len(f['who']), -1, 3).copy()
        if head in f['who']:
            i = f['who'].index(head)
            all_[i], f['si'][i] = one, step
        else:
            all_ = np.concatenate([all_, one[None]])
            f['who'].append(head)
            f['si'].append(step)
        f['I'], f['tones'][head] = base64.b64encode(all_.tobytes()).decode(), tone

    def drop(self, head):
        f = self.faces
        if head in f['who']:
            i = f['who'].index(head)
            f['I'] = base64.b64encode(np.delete(decode(f['I'], np.int8).reshape(len(f['who']), -1), i, 0).tobytes()).decode()
            del f['who'][i], f['si'][i]
        f['tones'].pop(head, None)

    def save(self):
        FACES.write_text(json.dumps(self.faces, separators=(',', ':')))


# ------------------------------------------------------------------ pictures
def soft(a, r):
    """A wide blur. It is smooth, so a small copy will do."""
    k = max(1, r // 4)
    small = np.dstack([np.asarray(Image.fromarray(c.astype(np.float32)).resize((a.shape[1] // k, a.shape[0] // k), Image.BOX)) for c in np.atleast_3d(a).transpose(2, 0, 1)])
    return np.dstack([np.asarray(Image.fromarray(c.astype(np.float32)).resize(a.shape[1::-1], Image.BICUBIC)) for c in close.blur(small, max(1, r // k)).transpose(2, 0, 1)])


def read(path, size=None):
    im = Image.open(path).convert('RGB')
    return np.asarray(im.resize((size, size), Image.LANCZOS) if size and im.width != size else im, np.float32)


def write(a, path, **o):
    Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(path, **o)


def scan(root, head):
    """The picture of one head, 1024 x 1024: the original's above the neck, and below it the neck and chest all heads share, in his colour."""
    folder, stem = close.SOURCE[head].rsplit('/', 1)
    a, b = read(next((root / 'Assets/Avatars' / folder / 'Textures').glob(f'{stem}_head_color*')), 1024) * .95, read(HEADS / f'{SCANS[head]}.jpg', 1024)
    y, x = np.mgrid[0:1024, 0:1024] / 1024
    off = np.abs(x - .5)
    line = .452 + .058 * (1 - ramp(.10, .30, off))
    low = ramp(-.018, .018, y - line)[..., None]
    # his colour against the other man's, on the cheeks and forehead where neither has hair; close to the line, what it is just there
    skin = ((np.abs(off - .10) < .035) & (np.abs(y - .325) < .03) | (off < .07) & (np.abs(y - .19) < .02))
    ours, theirs = np.median(a[skin], 0), np.median(b[skin], 0)
    strip = (y > line - .045) & (y < line - .005) & (off < .46) & (np.abs(np.log((a + 1) / (ours + 1))).max(2) < .45)
    strip = strip[..., None].astype(np.float32)
    here = (soft(a * strip, 40) + .02 * ours) / (soft(b * strip, 40) + .02 * theirs)
    k = ramp(.05, .30, soft(strip, 40)) * (1 - ramp(.0, .07, y - line))[..., None]
    out = a * (1 - low) + b * (here * k + ours / theirs * (1 - k)) * low
    # eyes, teeth and tongue, and what is outside the head, are the other man's; so is the shade inside the lids
    corner = ((x < .36) & (y > .80) | (x < .21) & (y > .67)).astype(np.float32)
    dark = (b.max(2) < 34) & (y > .5)
    keep = np.maximum(corner, close.blur(dark.astype(np.float32)[..., None], 2)[..., 0])[..., None]
    out = out * (1 - keep) + b * keep
    lid = np.maximum(0, 1 - np.hypot((np.abs(x - .5) - .0665) / .030, (y - .2805) / .0125))
    lid = ramp(.10, .45, lid)[..., None]
    grey = out.mean(2, keepdims=True)
    return out * (1 - lid) + (grey + (out - grey) * .45) * .55 * lid


def oval(h, w, box, place, inner=.62):
    """1 in the middle of a feature and 0 outside it. box: the corner and size of the part of the picture that is h by w pixels."""
    (cx, cy), (rx, ry), *_ = PLACES[place]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    x, y = box[0] + (x + .5) / w * box[2], box[1] + (y + .5) / h * box[3]
    r = (np.abs((x - cx) / rx) ** 2.6 + np.abs((y - cy) / ry) ** 2.6) ** (1 / 2.6)
    return (1 - ramp(inner, 1, r))[..., None].astype(np.float32)


def kin(head, heads=HEADS):
    """The pictures of a man with another's features. What they add to the skin round them is carried over, not their colour, so that they suit his."""
    skin, *others = KIN[head]
    near = (close.BOX[0] / 2048, close.BOX[1] / 2048, (close.BOX[2] - close.BOX[0]) / 2048, (close.BOX[3] - close.BOX[1]) / 2048)
    for name, box, o in (('{}.jpg', (0, 0, 1, 1), dict(quality=84, subsampling=2, optimize=True)), ('close/{}.webp', near, close.COLOR), ('close/{}_n.jpg', near, close.RELIEF)):
        size, bumps = 1024 if box[2] == 1 else None, '_n' in name
        a = read(heads / name.format(skin), size)
        h, w = a.shape[:2]
        for place, other in zip(PLACES, others):
            if not other:
                continue
            b, m = read(heads / name.format(other), size), oval(h, w, box, place)
            if bumps:
                a = a * (1 - m) + b * m
                continue
            r = round(.030 * h / box[3])
            low, was = soft(a, r), soft(b, r)
            detail = (b + 2) / (was + 2)
            detail = detail.mean(2, keepdims=True) + (detail - detail.mean(2, keepdims=True)) * .6  # lips a little less red than his skin would have them
            a = a * (1 - m) + (low * detail) * m
        write(a, heads / name.format(head), **o)
    return head


def crop(head, heads=HEADS):
    """The pictures of a man with another's hair and ears. Inside the face, and below the jaw, he stays as he is."""
    donor = HAIR[head]
    y, x = np.mgrid[0:1024, 0:1024].astype(np.float32) / 1024
    off = np.abs(x - .5)
    r = np.where(y < .30, ((off / .150) ** 2.6 + (np.maximum(0, .30 - y) / .118) ** 2.6), (off / .150) ** 2.6) ** (1 / 2.6)
    low = .24 * ramp(.335, .375, y) if head == 'D2' else np.zeros_like(y)  # his painted sideburns reach the jaw
    mine = np.maximum(1 - ramp(.80, 1.02, r + low), ramp(.44, .475, y + np.where(low > 0, -.03, 1.1 * np.maximum(0, .24 - off))))
    mine = np.maximum(mine, (y > .60).astype(np.float32))[..., None].astype(np.float32)
    skin = (np.abs(off - .10) < .035) & (np.abs(y - .325) < .03) | (off < .07) & (np.abs(y - .22) < .015)
    ratio, bright = None, None
    for name, box, o in (('{}.jpg', None, dict(quality=84, subsampling=2, optimize=True)), ('close/{}.webp', close.BOX, close.COLOR), ('close/{}_n.jpg', close.BOX, close.RELIEF)):
        a, b, m = read(heads / name.format(head), None if box else 1024), read(heads / name.format(donor), None if box else 1024), mine
        if box:
            m = np.asarray(Image.fromarray(mine[..., 0]).resize((a.shape[1], a.shape[0]), Image.BICUBIC, box=[v / 2 for v in box]))[..., None]
        if '_n' not in name:
            if ratio is None:
                ratio, bright = np.median(a[skin], 0) / np.median(b[skin], 0), np.median(b[skin], 0).mean()
            # his own colour for the skin; hair takes on less of it
            b = b * (1 + (ratio - 1) * ramp(.25, .75, soft(b, 6).mean(2, keepdims=True) / bright))
        write(a * m + b * (1 - m), heads / name.format(head), **o)
    return head


def blend(pack, head):
    """The shape that goes with it."""
    skin, *others = KIN[head]
    x, y, z = pack.points.T
    out = pack.of(skin)
    for place, other in zip(PLACES, others):
        if not other:
            continue
        _, _, cy, rx, ry = PLACES[place]
        m = (1 - ramp(.5, 1.5, np.hypot(x / rx, (y - cy) / ry))) * ramp(.02, .06, z)
        out = out * (1 - m[:, None]) + pack.of(other) * m[:, None]
    return out


def tone(pack, picture, like):
    """[whether his body is painted with the pale skin, and how far that is from the skin of his neck], going by a head that is right already."""
    part = lambda a: (a[590:760, 470:554] / 255).reshape(-1, 3).astype(np.float64).__pow__(2.2).mean(0)
    pale, *was = pack.faces['tones'][like]
    return [pale, *(round(float(v), 4) for v in np.array(was) * part(picture) / part(read(HEADS / f'{like}.jpg', 1024)))]


def mesh(root, folder):
    return root / 'Assets/Avatars' / folder / 'Export' / f'{folder.split("/")[-1]}.fbx'


def one(pack, root, base, head):
    picture = scan(root, head)
    write(picture, HEADS / f'{head}.jpg', quality=84, subsampling=2, optimize=True)
    return head, pack.shape(mesh(root, close.SOURCE[head].rsplit('/', 1)[0]), base), picture


def closeups(root):
    """Build in dependency order. Hair and kin also write whole heads, so
    work on copies and install only close-ups that belong to the game."""
    import smear
    with TemporaryDirectory() as tmp:
        heads = Path(tmp)
        (heads / 'close').mkdir()
        for name in close.SOURCE:
            path = heads / f'{name}.jpg'
            if name in ('a03', 'a05'):  # only their eyes are used
                write(scan(root, name), path, quality=84, subsampling=2, optimize=True)
            else:
                copyfile(HEADS / path.name, path)
        # A worker holds several uncompressed images at once.
        with Pool(4) as pool:
            for fn, jobs in [(close.make, [(root, h) for h in close.SOURCE]), (crop, HAIR), (smear.head, smear.PLACES), (kin, KIN)]:
                for _ in pool.imap_unordered(partial(fn, heads=heads), jobs):
                    pass
        for name in [*close.SOURCE, *KIN]:
            if (HEADS / f'{name}.jpg').exists():
                for suffix in ('.webp', '_n.jpg'):
                    path = heads / 'close' / (name + suffix)
                    copyfile(path, HEADS / 'close' / path.name)


def main():
    kind, *rest = sys.argv[1:] or ['']
    if kind == 'close' and len(rest) == 1:
        return closeups(Path(rest[0]))
    pack = Pack()
    if kind == 'scan' and rest:
        root = Path(rest[0])
        base = pack.surface(mesh(root, 'Adults/Male_Adult_12'))
        with Pool() as pool:
            for head, (d, missing), picture in pool.imap(partial(one, pack, root, base), rest[1:] or SCANS):
                pack.put(head, d, tone(pack, picture, SCANS[head]))
                print(head, 'filled in', missing, 'points; the most it moves one is %.1f mm' % (np.abs(d).max() * 1000), pack.faces['tones'][head], flush=True)
    elif kind == 'hair':
        for head in rest or HAIR:
            print(crop(head), flush=True)
        return
    elif kind == 'drop' and rest:
        for head in rest:
            pack.drop(head)
            for f in (f'{head}.jpg', f'close/{head}.webp', f'close/{head}_n.jpg'):
                (HEADS / f).unlink(missing_ok=True)
    elif kind == 'kin':
        with Pool() as pool:
            for head in pool.imap(kin, rest or KIN):
                pack.put(head, blend(pack, head), pack.faces['tones'][KIN[head][0]])
                print(head, flush=True)
    else:
        sys.exit(__doc__)
    pack.save()


if __name__ == '__main__':
    main()
