// The two women on the coaching staff and the player scans use the same
// facial UVs. Blend their features in the player's own complexion, leaving
// the hairline, ears, neck seam, teeth, eyes and relief map alone.
import { tex } from '../assets.js';
import { faces } from '../game/women.js';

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
    const start = Math.round(.32 * scale) - x, end = Math.round(.68 * scale) - x;
    // Match the two cheeks over small patches to avoid individual freckles.
    const gain = [0, 1, 2].map(c => {
      let a = 0, b = 0;
      for (const side of [-1, 1]) for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
        const o = ((Math.round(.344 * scale) - y + j) * w + Math.round((.5 + side * .093) * scale) - x + i) * 4 + c;
        a += skin[o]; b += donor[o];
      }
      return a / Math.max(1, b);
    });
    for (let j = Math.round(.175 * scale) - y; j < .49 * scale - y; j++) {
      const dy = ((j + y) / scale - .332) / .155;
      for (let i = start; i < end; i++) {
        const dx = ((i + x) / scale - .5) / .17;
        const a = .88 * Math.min(1, Math.max(0, (1 - dx * dx - dy * dy) * 2.5));
        const o = (j * w + i) * 4;
        for (let c = 0; c < 3; c++) skin[o + c] += (donor[o + c] * gain[c] - skin[o + c]) * a;
        // Preserve the colour of the lips when matching cheek tones.
        // The contact line curves down slightly towards both corners.
        const u = ((i + x) / scale - .5) / .054;
        const v = ((j + y) / scale - .405 - .004 * u * u) / .019;
        const lip = Math.min(1, Math.max(0, (1 - u * u - v * v) * 2));
        skin[o] *= 1 + .07 * lip;
        skin[o + 1] *= 1 - .19 * lip;
        skin[o + 2] *= 1 - .035 * lip;
      }
    }
    g.putImageData(dest, 0, 0);
    t.image = canvas; t.needsUpdate = true;
  }
}
