"""Makes the close-up face pictures in assets/heads/close/ from the Microsoft Rocketbox originals.

    python3 scripts/close-ups.py <checkout of microsoft/Microsoft-Rocketbox> [head id ...]

Needs Pillow and NumPy, and is only run when a head is added or changed. For each head it writes the face at full resolution:
<id>.webp is its colour, graded like assets/heads/<id>.jpg, and <id>_n.jpg holds the normal's x and y in red and green and the shine in blue. Both maps keep every sample across the face.
"""
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image

HEADS = Path(__file__).resolve().parent.parent / 'assets' / 'heads'
PORTRAITS = {'hero', 'O3', 'a10'}  # keep the original three showcase encodings
COLOR = dict(quality=86, method=6)
RELIEF = dict(quality=80, subsampling=0, optimize=True)
BOX = (432, 96, 1648, 1120)  # the face and ears, in pixels of the 2048 x 2048 original; CLOSE in src/shaders.js is the same box
A, P = 'Adults/Male_Adult_', 'Professions/'
SOURCE = {
    'D1': P + 'Police_Male_01/m220', 'D2': P + 'Sports_Male_03/m300', 'D3': A + '12/m007', 'D4': A + '07/m013', 'D5': P + 'Police_Male_04/m173',
    'O2': P + 'Business_Male_05/m016', 'O3': P + 'Sports_Male_04/m026', 'O4': A + '18/m023', 'O5': A + '04/m006',
    'a06': A + '06/m011', 'a08': A + '08/m014', 'a10': A + '10/m024', 'a11': A + '11/m001', 'a15': A + '15/m204', 'a16': A + '16/m019',
    'a17': A + '17/m022', 'a21': A + '21/m251', 'b01': P + 'Business_Male_01/m005', 'b02': P + 'Business_Male_02/m008',
    'b03': P + 'Business_Male_03/m020', 'b06': P + 'Business_Male_06/m025', 'c03': P + 'Construction_Male_03/m102',
    'c08': P + 'Construction_Male_08/m108', 'hero': A + '12/m007', 'm01': P + 'Military_Male_01/sm002', 'm04': P + 'Military_Male_04/sm005',
    'p05': P + 'Police_Male_05/m169', 'p06': P + 'Police_Male_06/m175', 'p07': P + 'Police_Male_07/m176', 's01': P + 'Sports_Male_01/m021', 'w01': P + 'Wood_Male_01/m110',
    'm06': P + 'Military_Male_06/sm021', 'm02': P + 'Military_Male_02/sm024', 'm05': P + 'Military_Male_05/sm022', 'm03': P + 'Military_Male_03/sm004', 'p03': P + 'Pilot_Male_03/m167',
    'a01': A + '01/m002', 'a02': A + '02/m003', 'a09': A + '09/m017', 'a13': A + '13/m010', 'a20': A + '20/m027', 'b04': P + 'Business_Male_04/m015',
    'd01': P + 'Medical_Male_01/m152', 'p08': P + 'Police_Male_03/m172', 's04': P + 'Sports_Male_02/m301',
    'b07': P + 'Business_Male_07/m018', 'a14': A + '14/m012', 'a03': A + '03/m004', 'a05': A + '05/m009',
}


def blur(a, r):
    x = np.arange(-3 * r, 3 * r + 1)
    w = np.exp(-x * x / (2 * r * r)).astype(np.float32)
    for axis in (0, 1):
        n, p = a.shape[axis], np.pad(a, [(3 * r, 3 * r) if k == axis else (0, 0) for k in range(3)], 'edge')
        a = sum(q * p.take(range(i, i + n), axis) for i, q in enumerate(w / w.sum()))
    return a


def picture(path):
    return np.asarray(Image.open(path).convert('RGB').resize((2048, 2048), Image.BICUBIC).crop(BOX), np.float32)


def make(job, heads=HEADS):
    root, head = job
    folder, stem = SOURCE[head].rsplit('/', 1)
    src = lambda kind: next((root / 'Assets/Avatars' / folder / 'Textures').glob(f'{stem}_head_{kind}*.tga'))
    # the original's detail with the game's grading; where the game's picture was repainted, the game's picture
    old, new = picture(heads / f'{head}.jpg'), picture(src('color'))
    out = new * (blur(old, 7) + 1) / (blur(new, 7) + 1)
    off = np.abs(blur(out, 3) - blur(old, 3)).max(2, keepdims=True)
    k = blur(np.clip((off - 14) / 14, 0, 1), 5)
    out = out * (1 - k) + old * k
    showcase = head in PORTRAITS
    Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8)).save(heads / 'close' / f'{head}.webp', **(dict(quality=94, method=6) if showcase else COLOR))
    # shine is scaled so that every face has the same typical value, since the originals differ a lot in exposure
    n, s = picture(src('normal')), picture(src('specular')).mean(2)
    s = np.clip(s * 80 / max(8, np.median(s[380:760, 350:866])), 0, 255)
    relief = Image.fromarray(np.dstack([n[..., 0], n[..., 1], s]).astype(np.uint8))
    relief.save(heads / 'close' / f'{head}_n.jpg', **(dict(RELIEF, quality=94) if showcase else RELIEF))
    return head


if __name__ == '__main__':
    (HEADS / 'close').mkdir(exist_ok=True)
    root = Path(sys.argv[1])
    with Pool() as pool:
        for done in pool.imap_unordered(make, [(root, h) for h in sys.argv[2:] or SOURCE]):
            print(done)
