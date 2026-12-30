// A repeating six-metre patch of lacquer. Red catches light along scratches,
// green dulls it where a sole slid or turned. Keep both channels linear.
import * as THREE from 'three';
import { dice, TAU } from '../math.js';
import { canvas } from './canvas.js';

export function floorWear(phone) {
  const size = phone ? 1024 : 2048, r = dice(371);
  const image = canvas(size, size, g => {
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
      for (const dx of [0, x < 3 ? 6 : -6]) for (const dy of [0, y < 3 ? 6 : -6]) {
        if (Math.abs(x + dx - 3) > 3.3 || Math.abs(y + dy - 3) > 3.3) continue;
        g.save(); g.translate(x + dx, y + dy); g.rotate(angle);
        for (const s of strokes) {
          g.globalAlpha = s.opacity; g.lineWidth = s.width; g.beginPath();
          g.moveTo(length * s.start, s.offset);
          g.quadraticCurveTo(length * .5, s.offset + bend, length * s.end, s.offset);
          g.stroke();
        }
        g.restore();
      }
    }
  });
  const t = new THREE.CanvasTexture(image);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
