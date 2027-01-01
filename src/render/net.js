// The net clip has nine rows of twelve points, starting at the hooks.
// Each row runs clockwise when seen from above, half a step out of phase
// with its neighbours. The recorded shot travelled towards the glass.
import { CT } from '../game/court.js';
import { clamp, len2, mix, sm, TAU } from '../math.js';

export const HOOKS = 12, POINTS = 9 * HOOKS, SIZE = 3 * POINTS;
const STEP = TAU / HOOKS, CLEAR = CT.B + .015;

// Use the same pose at a given time whether playing forwards, cutting
// between replay angles or dragging the animation viewer backwards.
export function netPose(out, frames, frame, rimZ, sign, tilt, entry, ball) {
  const last = frames.length / SIZE - 1;
  const f = clamp(frame, 0, last), a = Math.floor(f) * SIZE, b = Math.min(a + SIZE, last * SIZE), t = f % 1;
  const pivot = rimZ + sign * .36, sin = Math.sin(tilt) * sign, cos = Math.cos(tilt);
  // Turn the displacement by whole hook spacings. Re-index the source
  // around each row so a shot from the wing never twists the top loose.
  let turn = 0, kick = 1, pull = 0, x = 0, z = 0;
  if (entry && f > 0) {
    const dx = entry.x + .065 * entry.vx, dz = entry.z + .065 * entry.vz;
    const travel = len2(dx, dz);
    if (travel > .001) turn = Math.round(Math.atan2(sign * dx, sign * dz) / STEP);
    kick = .30 + .30 * sm(2, 7, -entry.vy) + .22 * sm(0, .24, travel);
    // While the ball is inside, the mouth follows its actual position.
    // Let the recorded recoil take over as the ball clears the hem.
    const drop = CT.RIM - ball.y, release = .52 + .08 * clamp(-entry.vy, 2.5, 9);
    pull = sm(0, .16, drop) * sm(release, .52, drop) * sm(28, 20, f);
    x = ball.x;
    z = ball.z - rimZ;
    const limit = .22 / Math.max(.22, len2(x, z));
    x *= limit;
    z *= limit;
  }
  const c = Math.cos(turn * STEP), s = Math.sin(turn * STEP);
  const amount = kick * (1 - pull) * sm(last, last - 8, f);
  for (let i = 0; i < POINTS; i++) {
    const p = 3 * i, column = i % HOOKS;
    const j = p + 3 * ((column + HOOKS - turn) % HOOKS - column);
    const dx = mix(frames[a + j], frames[b + j], t) - frames[j];
    const dy = mix(frames[a + j + 1], frames[b + j + 1], t) - frames[j + 1];
    const dz = mix(frames[a + j + 2], frames[b + j + 2], t) - frames[j + 2];
    const depth = CT.RIM - frames[p + 1], follow = pull * sm(.012, .23, depth);
    const rise = frames[p + 1] - 3 + amount * dy - .024 * follow;
    const reach = frames[p + 2] - pivot + amount * (c * dz - s * dx) + z * follow;
    out[p] = frames[p] + amount * (c * dx + s * dz) + x * follow;
    out[p + 1] = 3 + rise * cos + reach * sin;
    // The hooks rotate about the hinge. Below them the weight of the
    // cords keeps the hem hanging down as the rim tips under a dunk.
    const lever = mix(rise, .036, sm(.012, .20, depth));
    out[p + 2] = pivot + reach * cos - lever * sin;
    // Spread the free rows over the leather. Leave room for the straight
    // cord between two knots to cut inside their circle.
    if (pull && i >= HOOKS) {
      const h = out[p + 1] - ball.y, u = out[p] - ball.x, v = out[p + 2] - ball.z;
      const radius2 = CLEAR * CLEAR - h * h, d2 = u * u + v * v;
      if (d2 < radius2 && d2 > 0) {
        const scale = Math.sqrt(radius2 / d2);
        out[p] = ball.x + u * scale;
        out[p + 2] = ball.z + v * scale;
      }
    }
  }
}
