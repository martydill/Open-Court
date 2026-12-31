// Each straight aisle gets one passenger, picked from the actual end seats. Positions
// are absolute so that leaving the camera's view doesn't interrupt a round trip.
import { LINES, STAIR, along, treadHalf, treadStart } from './bowl.js';
import { clamp, mix, sm, wrap } from '../math.js';

const FLIGHTS = LINES.filter(l => !l.tunnel && (!l.nx || !l.nz));
export const LANES = FLIGHTS.length;
const center = row => (treadStart(row) + treadHalf(row)) * .5;

export function routes(rows, seats, zc, reach) {
  const trips = [];
  FLIGHTS.forEach((l, i) => {
    const first = 1 + i % 2, row = rows[first], end = first + 4 + i % 3;
    let seat, offset = 1.52;
    for (const s of seats) {
      if (Math.abs(s[1] - row.y) > .05) continue;
      const dx = s[0] - l.x, dz = s[2] - zc - l.z;
      if (Math.abs(dx * l.nx + dz * l.nz - row.d - .3) > .06) continue;
      const w = dz * l.nx - dx * l.nz;
      if (Math.abs(w) < Math.abs(offset)) { seat = s; offset = w; }
    }
    if (!seat) return;
    // Stay between the centre rail and the seats, on the side of the chosen seat.
    const side = Math.sign(offset), [x, z] = along(l, center(row), side * STAIR * .28);
    const steps = [];
    for (let j = first; j <= end; j++) {
      const r = rows[j], next = rows[j + 1];
      steps.push({ d: center(r), y: r.y, light: reach(j) });
      if (j < end) steps.push({ d: (treadHalf(r) + treadStart(next)) / 2, y: (r.y + next.y) / 2, light: (reach(j) + reach(j + 1)) / 2 });
    }
    const last = steps.at(-1), distance = last.d - steps[0].d;
    seat[8] = trips.length;
    seat[9] = [x + l.nx * distance, last.y, z + zc + l.nz * distance]; // include the landing in the culling bounds
    trips.push({ seat, steps, x, z: z + zc, l, side, pace: .44 + (i * 7 % 5) * .025, delay: (i * 17 + 3) % 43, period: 43 + i * 1.37 });
  });
  return trips;
}

// Store four floats per traveller in each uniform. Feet are offsets relative to
// the pelvis, in metres along the flight and above the interpolated floor.
export function walk(trip, time, at, gait, feet) {
  const { seat, steps, x, z, l, side, pace, delay, period } = trip;
  const i = seat[8] * 4, n = steps.length - 1, turn = 2 + (n + 1) * pace;
  const t = (time + delay) % period, back = t > turn + 1;
  const a = back ? 2 * turn + 2 - t : t;
  const stand = sm(0, .76, a), out = sm(.8, 1.91, a), across = Math.sin(out * Math.PI);
  const uphill = Math.atan2(l.nx, l.nz), aisle = uphill + side * Math.PI / 2 * (back ? -1 : 1);
  const yaw = seat[3] + wrap(aisle - seat[3]) * sm(.48, 1.22, a)
    - side * Math.PI / 2 * sm(1.42, 2.15, a);
  const u = clamp((a - 2) / pace, 0, n + 1), j = Math.min(n, Math.floor(u)), f = u - j;
  const low = steps[Math.max(0, j - 1)], mid = steps[j], high = steps[Math.min(n, j + 1)];
  // One foot stays planted. The other first clears the riser, then settles.
  const d = mix(low.d, high.d, sm(.08, .95, f)), h = mix(low.y, high.y, sm(0, .75, f)) + .085 * Math.sin(f * Math.PI);
  const depth = (d + mid.d) * .5 - steps[0].d;
  const floor = (mix(low.y, high.y, sm(0, 1, f)) + mid.y) * .5;
  const stride = (d - mid.d) * .5 * (back ? -1 : 1);
  const sway = .025 * Math.sin(u * Math.PI), shuffle = across * Math.sin(out * Math.PI * 2);
  at[i] = mix(seat[0], x, out) + l.nx * depth - l.nz * sway;
  at[i + 1] = mix(seat[1], floor + .008, stand);
  at[i + 2] = mix(seat[2], z, out) + l.nz * depth + l.nx * sway;
  at[i + 3] = yaw + side * Math.PI * (sm(turn, turn + 2, t) - Number(back));
  gait[i] = stand; gait[i + 1] = (mix(low.light, high.light, f) + mid.light) * .5 / seat[4];
  gait[i + 2] = Math.sin(u * Math.PI) + shuffle; gait[i + 3] = back ? -1 : 1;
  const swing = i + (j % 2) * 2, plant = i + 2 - (j % 2) * 2;
  feet[swing] = stride + .14 * shuffle; feet[swing + 1] = h - floor + .09 * Math.max(0, shuffle);
  feet[plant] = -stride - .14 * shuffle; feet[plant + 1] = mid.y - floor + .09 * Math.max(0, -shuffle);
}
