// A repeating six-metre patch of lacquer. Red catches light along scratches,
// green holds rubber from a skid and blue tracks the heel around a planted
// forefoot. All three channels are linear.
import * as THREE from 'three';
import { dice, TAU } from '../math.js';
import { canvas } from './canvas.js';

export function floorWear(phone) {
  const size = phone ? 1024 : 2048;
  const t = new THREE.CanvasTexture(canvas(size, size, drawWear));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

// Follow the same path across a tile edge, including at corners.
function repeat(g, x, y, angle, draw) {
  for (const dx of [0, x < 3 ? 6 : -6]) for (const dy of [0, y < 3 ? 6 : -6]) {
    if (Math.abs(x + dx - 3) > 3.3 || Math.abs(y + dy - 3) > 3.3) continue;
    g.save(); g.translate(x + dx, y + dy); g.rotate(angle);
    draw();
    g.restore();
  }
}

export function drawWear(g, size) {
  const r = dice(371);
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  g.scale(size / 6, size / 6);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 1800; i++) {
    const x = r() * 6, y = r() * 6, angle = r() * TAU, skid = i < 155;
    const length = .035 + .24 * r() ** 2, bend = skid ? (r() - .5) * length : 0;
    // Draw the same strokes across tile boundaries.
    const strokes = Array.from({ length: skid ? 12 : 1 }, () => ({
      offset: skid ? (r() - .5) * .046 : 0, width: skid ? .002 + .006 * r() : .0006 + .0014 * r(),
      start: r() * .35, end: .65 + r() * .35, opacity: skid ? .06 + r() * .16 : .25 + r() * .65
    }));
    g.strokeStyle = skid ? '#0f0' : '#f00';
    repeat(g, x, y, angle, () => {
      for (const s of strokes) {
        g.globalAlpha = s.opacity; g.lineWidth = s.width; g.beginPath();
        g.moveTo(length * s.start, s.offset);
        g.quadraticCurveTo(length * .5, s.offset + bend, length * s.end, s.offset);
        g.stroke();
      }
    });
  }
  // Only the raised parts of the tread rub the polish. Give them a
  // common pivot but let them lift off at slightly different angles.
  g.strokeStyle = '#00f';
  for (let i = 0; i < 76; i++) {
    const radius = .10 + r() * .10, turn = .32 + r() * 1.05;
    const tread = Array.from({ length: 8 }, () => ({
      radius: radius + .056 * (r() - .5), start: turn * r() * .28, end: turn * (.58 + r() * .42),
      width: .003 + .009 * r(), opacity: .04 + .11 * r()
    }));
    repeat(g, 6 * r(), 6 * r(), TAU * r(), () => {
      for (const s of tread) {
        g.globalAlpha = s.opacity; g.lineWidth = s.width;
        g.beginPath(); g.arc(0, 0, s.radius, s.start, s.end); g.stroke();
      }
    });
  }
}
