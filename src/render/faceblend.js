// The two women on the coaching staff and the player scans use the same
// facial UVs. Blend their features in the player's own complexion, leaving
// the hairline, ears, neck seam, teeth, eyes and relief map alone.
import { tex } from '../assets.js';
import { faces } from '../game/women.js';
import { sm } from '../math.js';

// Whole-head UVs measured from the top. The jaw wraps much farther
// around the map than the brows. Fade before the ears and neck.
export function faceWeight(x, y) {
  const side = Math.abs(x - .5);
  const width = .145 + .083 * sm(.25, .415, y);
  const jaw = .545 - 1.65 * side * side;
  return sm(.17, .225, y) * sm(width, width - .055, side) * sm(jaw, jaw - .052, y);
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
    for (let j = Math.round(.17 * scale) - y; j < .545 * scale - y; j++) {
      const v = (j + y) / scale;
      const coverage = .82 + .15 * sm(.345, .43, v);
      for (let i = start; i < end; i++) {
        const u = (i + x) / scale;
        const a = coverage * faceWeight(u, v);
        if (!a) continue;
        const o = (j * w + i) * 4;
        for (let c = 0; c < 3; c++) skin[o + c] += (donor[o + c] * gain[c] - skin[o + c]) * a;
        // Retain lip contrast when matching a lighter or darker cheek.
        const lip = sm(1, .56, ((u - .5) / .058) ** 2 + ((v - .405) / .021) ** 2);
        skin[o] *= 1 + .045 * lip;
        skin[o + 1] *= 1 - .11 * lip;
        skin[o + 2] *= 1 - .065 * lip;
      }
    }
    g.putImageData(dest, 0, 0);
    t.image = canvas; t.needsUpdate = true;
  }
}
