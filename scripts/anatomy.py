"""Sample the outer facial surfaces of CC0 MakeHuman adult female heads.

Usage: python3 scripts/anatomy.py /path/to/makehuman/data
Only needed when changing the registration or angular sampling. Requires
NumPy and SciPy. The output is in the game's eye frame.
"""
from io import StringIO
from pathlib import Path
import sys
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter

ROOT = Path(__file__).resolve().parents[1]
SCALE = np.array([106, 111, 104])


# Each surface starts in the same orbital frame. A jaw can be broad at
# the ear but narrow at the chin. Preserve that distinction in the source
# meshes before sampling any of them onto the game rig.
HEADS = {
    'oval': {'head-oval': .22, 'head-invertedtriangular': .24,
             'cheek-volume-incr': .31, 'cheek-inner-incr': .25,
             'chin-height-incr': .07, 'chin-prominent-decr': .24},
    'long': {'head-rectangular': .23, 'head-invertedtriangular': .48,
             'cheek-volume-incr': .17, 'cheek-trans-up': .28,
             'chin-height-incr': .13, 'chin-width-decr': .33},
    'heart': {'head-invertedtriangular': .37, 'head-round': .18,
              'cheek-volume-incr': .32, 'cheek-trans-up': .41,
              'chin-jaw-drop-incr': .24, 'chin-prominent-decr': .14},
    'square': {'head-square': .27, 'head-round': .24,
               'cheek-volume-incr': .31, 'cheek-inner-incr': .36,
               'chin-bones-decr': .33, 'chin-prominent-decr': .22},
    'round': {'head-round': .49, 'head-triangular': .12,
              'cheek-volume-incr': .44, 'cheek-inner-incr': .18,
              'chin-jaw-drop-decr': .45, 'chin-prominent-decr': .35},
    'diamond': {'head-diamond': .19, 'head-invertedtriangular': .17,
                'cheek-bones-incr': .39, 'cheek-trans-up': .45,
                'cheek-inner-incr': .18, 'chin-height-incr': .04}
}


def base_mesh(folder):
    vertices, faces = [], []
    body = False
    for line in (folder / '3dobjs/base.obj').read_text().splitlines():
        if line.startswith('v '):
            vertices.append(line.split()[1:4])
        elif line.startswith('g '):
            body = line.split()[1] == 'body'
        elif body and line.startswith('f '):
            v = [int(t.split('/')[0]) - 1 for t in line.split()[1:]]
            faces.extend((v[:3], [v[0], v[2], v[3]]))
    p = np.array(vertices, float)
    # Common adult base, retaining the original scale for saved portraits.
    for name in ('african', 'asian', 'caucasian'):
        delta = np.loadtxt(folder / f'targets/macrodetails/{name}-female-young.target')
        p[delta[:, 0].astype(int)] += delta[:, 1:] / 3
    # Align the orbital centres, the base of the chin and the eyelid depth.
    # Origin in game space is [0, 1.846, .034], inside the head.
    p = (p - [0, 6.677, 1.098]) * SCALE + [0, 25.6, 65.4]
    return p, np.array(faces)


def sculpt(folder, points, faces, targets):
    p = points.copy()
    for name, weight in targets.items():
        part = name.split('-')[0]
        for prefix in ('l-', 'r-') if part == 'cheek' else ('',):
            delta = np.loadtxt(folder / 'targets' / part / f'{prefix}{name}.target')
            p[delta[:, 0].astype(int)] += delta[:, 1:] * weight * SCALE
    return p, faces


def sample(mesh):
    p, faces = mesh
    triangles = p[faces]
    # Latitude rather than vertical slices keeps the jaw and its underside
    # in one continuous surface, including the turn under the chin.
    az, el = np.deg2rad(np.meshgrid(np.arange(0, 100, 3), np.arange(-81, 58, 3)))
    c = np.cos(el)
    rays = np.stack([np.sin(az) * c, np.sin(el), np.cos(az) * c], -1)
    radius = np.zeros(az.shape)
    for a, b, d in triangles:
        if max(a[0], b[0], d[0]) < -.1 or max(a[1], b[1], d[1]) < -102:
            continue
        # Intersect each ray with the triangle in barycentric coordinates.
        matrix = np.stack((a, b, d))
        if abs(np.linalg.det(matrix)) < 1.e-7:
            continue
        w = rays @ np.linalg.inv(matrix)
        hit = (w.min(axis=2) > -1.e-8)
        radius[hit] = np.maximum(radius[hit], 1 / w[hit].sum(axis=1))
    # No eyeballs or teeth. Fill the holes only to support interpolation
    # on the outside of the socket and lip masks.
    holes = (radius < 52) | (radius > 128)
    radius = radius[tuple(distance_transform_edt(holes, return_distances=False, return_indices=True))]
    return np.rint(10 * gaussian_filter(radius, 1.05, mode='mirror')).astype(int)


# Local displacements retain all three axes. A radial fit alone cannot
# move the lip peaks apart or turn a nostril upward. Choose these parts
# independently of the skull so teammates can share a scan or a jaw.
FEATURES = {
    'nose': [
        {'point-up': .23, 'width2-decr': .30, 'width3-decr': .24,
         'curve-concave': .45, 'greek-decr': .32},
        {'point-down': .061, 'nostrils-angle-up': .22, 'point-width-decr': .33,
         'nostrils-width-decr': .18, 'width1-decr': .26},
        {'base-up': .20, 'nostrils-width-incr': .06, 'volume-decr': -.21,
         'curve-concave': .28},
        {'nostrils-angle-up': .38, 'point-width-decr': .24,
         'width2-decr': -.35, 'greek-decr': .40}
    ],
    'mouth': [
        {'cupidsbow-incr': .40, 'upperlip-volume-incr': .32,
         'lowerlip-volume-incr': .29, 'angles-up': .21, 'dimples-in': .25},
        {'cupidsbow-decr': .42, 'upperlip-volume-decr': .31,
         'lowerlip-volume-decr': .41, 'lowerlip-ext-up': -.23, 'angles-up': .13},
        {'cupidsbow-width-incr': -.42, 'upperlip-ext-up': .32,
         'lowerlip-volume-incr': .17, 'angles-up': .19, 'laugh-lines-in': .30},
        {'upperlip-middle-down': .37, 'lowerlip-volume-decr': .22,
         'philtrum-volume-incr': .29, 'upperlip-volume-incr': .42, 'angles-up': .08}
    ],
    'eyes': [
        {'eyefold-convex': .7, 'eyefold-up': .5, 'corner1-up': .65, 'bag-decr': .3},
        {'eyefold-concave': .32, 'corner2-up': .26, 'eyefold-angle-up': .30},
        {'eyefold-convex': .46, 'epicanthus-in': .42, 'bag-decr': .50},
        {'corner1-up': .39, 'corner2-up': -.19, 'eyefold-concave': .17}
    ]
}


def features(folder, part, points, triangles):
    # Project the front skin only. A soft neighbourhood in the frontal
    # plane avoids sampling the lining of the mouth or the second lid
    # surface across a fold. The positive half is mirrored at runtime.
    ids = np.unique(triangles)
    x, y, z = points[ids].T
    ids = ids[(z > 57) & (x > -7) & (x < 68) & (y > -83) & (y < 64)]
    width, low, high = {'eyes': (60, 4, 52), 'nose': (36, -32, 40),
                        'mouth': (48, -72, -12)}[part]
    u, v = np.meshgrid(np.arange(0, width + 1, 4), np.arange(low, high + 1, 4))
    x, y, z = points[ids].T
    distance = (u.ravel()[:, None] - x)**2 + (v.ravel()[:, None] - y)**2
    weights = np.exp(-distance / 18 + (z - 100) / 4)
    weights /= weights.sum(axis=1, keepdims=True)
    result = []
    for mix in FEATURES[part]:
        motion = np.zeros_like(points)
        prefix = 'l-eye' if part == 'eyes' else part
        for name, weight in mix.items():
            path = folder / 'targets' / part / f'{prefix}-{name}.target'
            delta = np.loadtxt(path)
            motion[delta[:, 0].astype(int)] += weight * delta[:, 1:]
        grid = (weights @ motion[ids] * SCALE).reshape(*u.shape, 3)
        grid[:, 0, 0] = 0
        grid[[0, -1]] = 0
        grid[:, -1] = 0
        result.append(np.rint(grid * 20).astype(int))
    return low, result


def write_features(folder, out, points, triangles):
    out.write('\n// Local x, y and z offsets in 0.05 mm units on a 4 mm grid.\n')
    out.write('export const FEATURES = {\n')
    for part in FEATURES:
        low, fields = features(folder, part, points, triangles)
        out.write(f'  {part}: {{ low: {low}, shapes: [\n')
        for grid in fields:
            out.write('    [\n')
            for row in grid:
                out.write('      [' + ', '.join(map(str, row.ravel())) + '],\n')
            out.write('    ],\n')
        out.write('  ] },\n')
    out.write('};\n')


if __name__ == '__main__':
    folder = Path(sys.argv[1])
    base = base_mesh(folder)
    values = sample(base)
    name = ROOT / 'src/characters/profile.js'
    with StringIO() as out:
        out.write('// Generated by scripts/anatomy.py from MakeHuman CC0 assets.\n')
        out.write('// Rows from -81 to 57 degrees elevation. Columns from 0 to 99 degrees azimuth.\n')
        out.write('export const PROFILE = [\n')
        for row in values:
            out.write('  [' + ', '.join(map(str, row)) + '],\n')
        out.write('];\n')
        # The difference between the heads only contains broad features.
        # Sample it at half resolution from -75 through +57 degrees.
        out.write('\n// Changes to the neutral radius in tenths of a mm, every 6 degrees.\n')
        out.write('export const SHAPES = {\n')
        for shape, targets in HEADS.items():
            delta = sample(sculpt(folder, *base, targets)) - values
            field = np.rint(gaussian_filter(delta.astype(float), 1.3, mode='mirror'))
            out.write(f'  {shape}: [\n')
            for row in field[2::2, ::2].astype(int):
                out.write('    [' + ', '.join(map(str, row)) + '],\n')
            out.write('  ],\n')
        out.write('};\n')
        write_features(folder, out, *base)
        name.write_text(out.getvalue())
