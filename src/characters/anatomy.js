// Fit the visible planes of a dressed head to the registered adult
// template. The same ray reaches the front and underside of the chin
// without a cut across the jaw. Work in the socket frame, in metres.
import { FEATURES, PROFILE, SHAPES } from './profile.js';
import { clamp, sm } from '../math.js';

const STEP = 60 / Math.PI;
function cubic(a, b, c, d, t) {
  const u = (c - a) * .5, v = (d - b) * .5;
  return b + t * (u + t * (3 * (c - b) - 2 * u - v + t * (2 * (b - c) + u + v)));
}

function sample(field, x, y) {
  x = Math.min(x, field[0].length - 2.001);
  y = clamp(y, 1, field.length - 2.001);
  const i = Math.floor(x), j = Math.floor(y);
  const row = r => cubic(r[Math.abs(i-1)], r[i], r[i+1], r[i+2], x-i);
  return .0001 * cubic(row(field[j-1]), row(field[j]), row(field[j+1]), row(field[j+2]), y-j);
}

export function radius(azimuth, elevation) {
  return sample(PROFILE, Math.abs(azimuth) * STEP, elevation * STEP + 27);
}

// Choose independent local shapes once per player, with the same seeded
// draw as the bones. A custom portrait can specify any of the three.
export function features(random, choice) {
  return Object.entries(FEATURES).map(([part, { low, shapes }]) => {
    const index = Math.floor(random() * shapes.length);
    return { part, low, grid: shapes[choice?.[part] ?? index] };
  });
}

// Interpolate a 3D displacement on the shared head, before sealing the
// lips and fitting the blink. Neither the eye spheres nor the teeth
// should follow the shape of a lid fold or the outside of a lip.
export function fitFeatures(d, i, fields, x, y, z) {
  const u = Math.abs(x) * 250, side = Math.sign(x), height = (y - 1.846) * 1000;
  const col = Math.floor(u), j = 3 * col, a = u - col;
  for (const { part, low, grid } of fields) {
    // The reference lip seam is 3 mm lower than the game's.
    const v = (height - low - (part === 'mouth' ? 3 : 0)) / 4;
    if (v < 0 || v >= grid.length - 1 || j + 3 >= grid[0].length) continue;
    const row = Math.floor(v), b = v - row;
    const lip = part === 'mouth';
    const front = lip ? sm(.105, .123, z) : sm(.083, .112, z);
    // The back of the lip must keep its clearance over the incisors.
    // Let the rolls above and below the contact line change in depth.
    const depth = lip ? sm(.4, 4, Math.abs(height + 42.5)) : 1;
    for (let k = 0; k < 3; k++) {
      const p = j + k, bottom = grid[row], top = grid[row + 1];
      const lo = bottom[p] + a * (bottom[p+3] - bottom[p]);
      const hi = top[p] + a * (top[p+3] - top[p]);
      d[i+k] += (lo + b * (hi - lo)) * .00005 * front * (k === 0 ? side : k === 2 ? depth : 1);
    }
  }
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
    const shape = frame.contour && SHAPES[frame.face];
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
      let amount = .73 * blend * sm(.020, .010, Math.abs(d)) * .008 * Math.tanh(d / .008) / r;
      if (shape) {
        // The morph is the difference between two registered surfaces.
        // Transfer it after fitting the scan so the common fit cannot
        // pull the different cheek and jaw shapes back to the mean.
        const offset = sample(shape, az * STEP / 2, el * STEP / 2 + 12.5);
        amount += blend * .006 * Math.tanh(offset / .006) / r;
      }
      const dx = amount * w * x, dy = amount * h * y, dz = amount * z;
      P[i] += dx; P[i+1] += dy; P[i+2] += dz;
      off[i] += dx; off[i+1] += dy; off[i+2] += dz;
    }
  };
}
