// Plan the front rows before the renderer sorts them by model. Keep the
// seats in a party together, even when the figures end up in different draws.
import { dice, len2, sm } from '../math.js';

export const CREW = 4;

// Keep a face out of the three nearest seats in a front section. Use one
// draw per seat as before so the next section gets the same cast.
export function castSection(seats, plans, count, rnd) {
  const by = Array.from({ length: count }, () => []), recent = [];
  for (const seat of seats) {
    const gap = Math.min(count - 1, plans.has(seat) ? 3 : 1);
    if (recent.length > gap) recent.length = gap;
    let model = Math.floor(rnd() * count);
    while (recent.includes(model)) model = (model + 1) % count;
    recent.unshift(model);
    by[model].push(seat);
  }
  return by;
}

export function seated(seats) {
  const next = dice(8317), plans = new Map();
  let last, pose = 0, remaining = 0, delay = 0;
  for (const q of seats) {
    const [x, y, z, yaw, , , team, stands, trip] = q;
    if (team >= CREW || stands || trip != null || y > .75) {
      last = null;
      continue;
    }
    const together = last && Math.abs(last[1] - y) < .1 && len2(x - last[0], z - last[2]) < .85;
    if (!together || !remaining) {
      delay = .06 + .22 * next();
      remaining = next() < .6 ? 2 : 3;
    }
    // Avoid two neighbours in the same pose. A glance should point
    // towards a real neighbour, never into an aisle or through the desk.
    pose = together ? 1 + (pose + Math.floor(3 * next())) % 4 : 1 + Math.floor(2 * next());
    const side = together && pose === 3
      ? Math.sign((last[0] - x) * Math.cos(yaw) - (last[2] - z) * Math.sin(yaw))
      : next() < .5 ? -1 : 1;
    plans.set(q, [side * pose, delay]);
    remaining--;
    last = q;
  }
  return plans;
}

// Hands and knees often overlap in the seated frame. Use the standing
// pose to distinguish them. Store the signed shin weight and the reach
// along the forearm in the spare alpha bytes of the two idle frames.
export function limbWeights(pixels, at, n, lo, size) {
  // The standing figures aren't centred on the same point. Split each
  // stance between its own shoes so both sides of a boot move together.
  let left = 255, right = 0, min = 255, max = 0;
  for (let i = 0; i < n; i++) {
    const a = 4 * (at + i), p = a + 8 * n;
    if (lo[1] + size[1] * pixels[a + 1] / 255 < .15) {
      min = Math.min(min, pixels[a]);
      max = Math.max(max, pixels[a]);
    }
    if (lo[1] + size[1] * pixels[p + 1] / 255 > .24) continue;
    left = Math.min(left, pixels[p]);
    right = Math.max(right, pixels[p]);
  }
  // Several seated scans already have crossed ankles and a skirt that
  // bridges both shins. Leave those legs in their captured pose.
  const apart = (max - min) * size[0] / 255 > .25;
  for (let i = 0; i < n; i++) {
    const a = 4 * (at + i), b = a + 4 * n, standing = b + 4 * n;
    const side = pixels[standing] < (left + right) * .5 ? -1 : 1;
    const height = lo[1] + size[1] * pixels[standing + 1] / 255;
    const y = lo[1] + size[1] * pixels[a + 1] / 255;
    const z = lo[2] + size[2] * pixels[a + 2] / 255;
    const shin = apart ? sm(.45, .12, y) * sm(.68, .40, height) : 0;
    const arm = sm(.73, 1.08, height) * sm(.96, .65, y) * sm(.055, .34, z);
    pixels[a + 3] = 128 + Math.round(127 * shin * side);
    pixels[b + 3] = Math.round(255 * arm);
  }
}
