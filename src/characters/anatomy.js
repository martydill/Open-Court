// Fit the visible planes of a dressed head to the registered adult
// template. The same ray reaches the front and underside of the chin
// without a cut across the jaw. Work in the socket frame, in metres.
import { PROFILE } from './profile.js';
import { clamp, sm } from '../math.js';

const STEP = 60 / Math.PI;
function cubic(a, b, c, d, t) {
  const u = (c - a) * .5, v = (d - b) * .5;
  return b + t * (u + t * (3 * (c - b) - 2 * u - v + t * (2 * (b - c) + u + v)));
}

export function radius(azimuth, elevation) {
  const x = clamp(Math.abs(azimuth) * STEP, 0, 31.999);
  const y = clamp(elevation * STEP + 27, 1, 43.999);
  const i = Math.floor(x), j = Math.floor(y);
  const row = r => cubic(r[Math.abs(i-1)], r[i], r[i+1], r[i+2], x-i);
  return .0001 * cubic(row(PROFILE[j-1]), row(PROFILE[j]), row(PROFILE[j+1]), row(PROFILE[j+2]), y-j);
}

// The expression rig owns the moving edges. Weight by rest position so
// nearby mouth vertices keep the same freedom even on a very wide smile.
export function registerHead(rest, count) {
  const surface = [];
  for (let i = 0; i < 3 * count; i += 3) {
    const x = Math.abs(rest[i]), y = rest[i+1], z = rest[i+2];
    if (y < 1.735 || y > 1.946 || z < .021) continue;
    const mouth = Math.hypot(x/.032, (y-1.803)/.015);
    const orbit = Math.hypot((x-.033)/.020, (y-1.872)/.011);
    const nose = Math.hypot(x/.018, (y-1.837)/.029);
    const mask = sm(1.735, 1.759, y) * sm(1.946, 1.920, y) * sm(.021, .055, z)
      * sm(.079, .066, x) * sm(.99, 1.6, mouth) * sm(1.04, 1.85, orbit)
      * sm(.88, 1.63, nose);
    if (mask > .0001) surface.push({ i, mask });
  }
  return (P, off, frame) => {
    for (const { i, mask } of surface) {
      const lower = sm(1.859, 1.773, rest[i+1]);
      // Retain differences in skull width, jaw width, length and depth.
      // Use a bounded correction to preserve expression space and keep
      // internal geometry (mouth lining, teeth) out of the fit.
      const w = 1 + .76 * ((1 - lower) * (frame.cheek - .02) + lower * (frame.jaw + .063));
      const h = 1 + lower * (frame.low + .041) * .86;
      const x = P[i] / w, y = (P[i+1] - 1.846) / h, z = P[i+2] - .034;
      const horizontal = Math.hypot(x, z), r = Math.hypot(horizontal, y);
      const az = Math.atan2(Math.abs(x), z), el = Math.atan2(y, horizontal);
      const blend = mask * sm(1.58, 1.21, az) * sm(-1.22, -.98, el) * sm(.88, .68, el);
      if (!blend || r < .049) continue;
      const d = radius(az, el) - r;
      const amount = .73 * blend * sm(.020, .010, Math.abs(d)) * .008 * Math.tanh(d / .008) / r;
      const dx = amount * w * x, dy = amount * h * y, dz = amount * z;
      P[i] += dx; P[i+1] += dy; P[i+2] += dz;
      off[i] += dx; off[i+1] += dy; off[i+2] += dz;
    }
  };
}
