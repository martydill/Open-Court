// The two women on the coaching staff and the player scans use the same
// facial UVs. Blend their features in the player's own complexion, leaving
// the hairline, ears, neck seam, teeth, eyes and relief map alone.
import { tex } from '../assets.js';
import { faces } from '../game/women.js';
import { sm } from '../math.js';

// Coordinates on the full head, down from the top. Keep individual
// detail around the eyes and nose. Some scans have photographed stubble
// under the chin and up the sides of the jaw, beyond the face oval.
export function faceWeight(x, y) {
  const side = Math.abs(x - .5), dx = side / .17, dy = (y - .332) / .155;
  // The smaller donor photograph loses the fine contours of the lids
  // and nostrils. Keep more of the player's scan at these landmarks.
  const eye = sm(.045, .012, Math.abs(y - .28)) * sm(.065, .024, Math.abs(side - .066));
  const nose = sm(.045, .012, Math.abs(y - .356)) * sm(.061, .025, side);
  const face = (.68 - .34 * Math.max(eye, nose)) * sm(1, .55, dx * dx + dy * dy);
  if (y < .33) return face;
  const edge = sm(.07, .19, side);
  const jaw = sm(.416 - .086 * edge, .453 - .052 * edge, y) *
    sm(.585 - .063 * edge, .538 - .064 * edge, y) * sm(.23, .178, side);
  return face + (1 - face) * jaw;
}

const sources = new Map();
export async function blendFace(k, map, near) {
  const id = faces.light.includes(k) || faces.east.includes(k) ? 'f2' : 'f1';
  if (!sources.has(id)) sources.set(id, tex(`assets/coaches/${id}/head.jpg`, 1));
  const { image } = await sources.get(id);
  for (const t of [map, near]) {
    if (!t) continue;
    const canvas = document.createElement('canvas');
    const w = canvas.width = t.image.width, h = canvas.height = t.image.height;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    // The close-up is the rectangle CLOSE in shaders.js, measured from
    // the bottom. Use whole-head coordinates for the same mask on both.
    const scale = t === map ? w : 2048;
    const x = t === map ? 0 : 432, y = t === map ? 0 : 96;
    g.drawImage(image, -x, -y, scale, scale);
    const donor = g.getImageData(0, 0, w, h).data;
    g.drawImage(t.image, 0, 0);
    const dest = g.getImageData(0, 0, w, h), skin = dest.data;
    const start = Math.round(.27 * scale) - x, end = Math.round(.73 * scale) - x;
    // Match the two cheeks over small patches to avoid individual freckles.
    const gain = [0, 1, 2].map(c => {
      let a = 0, b = 0;
      for (const side of [-1, 1]) for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
        const o = ((Math.round(.344 * scale) - y + j) * w + Math.round((.5 + side * .093) * scale) - x + i) * 4 + c;
        a += skin[o]; b += donor[o];
      }
      return a / Math.max(1, b);
    });
    for (let j = Math.round(.175 * scale) - y; j < Math.min(h, .585 * scale - y); j++) {
      const v = (j + y) / scale;
      for (let i = start; i < end; i++) {
        const u = (i + x) / scale, a = faceWeight(u, v);
        if (!a) continue;
        const o = (j * w + i) * 4;
        for (let c = 0; c < 3; c++) skin[o + c] += (donor[o + c] * gain[c] - skin[o + c]) * a;
        // Preserve the colour of the lips when matching cheek tones.
        // The contact line curves down slightly towards both corners.
        if (v < .386 || v > .428 || Math.abs(u - .5) > .054) continue;
        const dx = (u - .5) / .054, dy = (v - .405 - .004 * dx * dx) / .019;
        const lip = sm(1, .5, dx * dx + dy * dy);
        skin[o] *= 1 + .035 * lip;
        skin[o + 1] *= 1 - .115 * lip;
        skin[o + 2] *= 1 - .020 * lip;
      }
    }
    g.putImageData(dest, 0, 0);
    t.image = canvas; t.needsUpdate = true;
  }
}
