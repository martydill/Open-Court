// Keep a running finish on its takeoff line until a collision or the floor
// can redirect it. Times below are in seconds, velocities in court space.
import { CT } from './court.js';
import { clamp, hyp, sm } from '../math.js';

export function releaseStride(a) {
  const x = a.lx || 0, z = a.lz || 0;
  const h = a.body, normal = h ? Math.max(0, x * h.x + z * h.z) : 0;
  // Remove only the component into the defender. A stronger finisher
  // gives up less speed on the same collision.
  const impulse = h ? Math.min(normal, h.v) * (.86 - .48 * h.k) : 0;
  const vx = x - (h ? h.x * impulse : 0), vz = z - (h ? h.z * impulse : 0);
  const pace = hyp(vx, vz);
  const load = h ? h.v * (1 - .68 * h.k) : 0;
  const side = h ? Math.sign(h.x * Math.cos(a.ea) - h.z * Math.sin(a.ea)) : 0;
  const square = h && load > 3.15 && Math.abs(h.turn) < .68;
  a.stride = { vx, vz, pace, load, square, side: side || (a.hand ? 1 : -1),
    air: (a.land - a.rel) / a.rate, plant: a.kind === 'power' || a.kind === 'under' };
  return a.stride;
}

// Keep the original shot decision and the scorer's record of the attempt.
// Under pressure a miss can die under the rim, glance wide, or sail long.
export function missedFinish(a, aim) {
  const r = a.stride, h = a.body;
  if (!r || aim.make || !h) return aim;
  const c = Math.cos(a.ea), s = Math.sin(a.ea);
  if (r.square) {
    r.miss = 'slip';
  } else if (Math.abs(h.turn) > .55) {
    r.miss = 'wide';
    return { make: false, x: -.39 * c * r.side, z: .39 * s * r.side };
  } else if (r.load > 1.55) {
    r.miss = 'short';
    return { make: false, x: -.30 * s, z: -.30 * c };
  }
  return aim;
}

export function offBalance(a, b) {
  const r = a.stride;
  r.failed = a.blocked || !!(b.shot && !b.shot.make);
  if (r.miss === 'slip' && !a.blocked) {
    // The ball slips off the fingertips on the way up. Keep the live
    // attempt and its spin axis, with much less backspin than a clean roll.
    b.vx = .38 * r.vx - r.side * 1.22 * Math.cos(a.ea);
    b.vz = .38 * r.vz + r.side * 1.22 * Math.sin(a.ea);
    b.vy = Math.min(b.vy, 1.12);
    b.w *= .32;
  }
  // A clean swat never knocks a player over. The heels come forward
  // only on a square body blow or an existing hard-foul fall.
  if (!a.body || !(a.down || r.failed && r.square)) return;
  const h = a.body, hard = r.load > 4.45;
  a.ux = Math.sin(a.ea); a.uz = Math.cos(a.ea);
  a.down = { x: -h.x, z: -h.z, kind: hard ? 'flat' : 'seat', side: -r.side,
    turn: clamp(h.turn * .65, -.50, .50), entry: hard ? .24 : .21 };
}

// Integrate over the portion of this step past release. A running plant
// carries into the next stride, while a jump stop absorbs almost all of it.
export function coast(p, a, dt) {
  const r = a.stride, t = (a.t - a.rel) / a.rate;
  const brake = r.plant ? .15 : .22, loss = r.plant ? .96 : .58 + .26 * sm(1, 3, r.load);
  const distance = u => {
    const v = clamp(u - r.air, 0, brake);
    return a.down ? u : u - loss * (v * v / (2 * brake) + Math.max(0, u - r.air - brake));
  };
  const step = distance(t) - distance(Math.max(0, t - dt));
  p.x += r.vx * step;
  p.z += r.vz * step;
}

export function absorbStride(a, pose) {
  const r = a.stride;
  if (!r || a.down) return;
  const t = (a.t - a.land) / a.rate, age = (a.t - a.rel) / a.rate;
  const impact = sm(.75, 3.2, r.load), run = sm(1.2, 4.8, r.pace);
  const brace = sm(0, .18, age) * (1 - sm(-.04, .14, t));
  const flex = sm(-.095, .045, t) * (1 - sm(.06, .24, t));
  const side = r.side;
  // Let the hips pass under the net first. Project the approach across
  // the ring so the shoulders stay on the same side throughout the lean.
  if (r.pace && age < r.air) {
    const x = r.vx / r.pace, z = r.vz / r.pace;
    const dz = a.ez - Math.sign(a.ez) * CT.HZ;
    const across = a.ex * z - dz * x, along = -a.ex * x - dz * z;
    const gap = hyp(across, Math.max(0, along - .72 * r.air * r.pace));
    // Let the swatting forearm pass before leaning across its path.
    const start = a.blocked ? .065 : 0;
    const clear = (1 - sm(.08, .49, gap)) * sm(start, start + .15, age) * (1 - sm(.69, 1, age / r.air));
    if (along > 0 && clear > 0) {
      const lean = .50 * clear, tilt = .41 * clear * (Math.sign(across) || side);
      const [jx, jz] = pose.jolt || [0, 0];
      pose.jolt = [jx - lean * x + tilt * z, jz - lean * z - tilt * x];
    }
  }
  // Extend the outside leg to catch a sideways stumble. On a clean
  // run-through the trailing heel folds before it swings past the hips.
  pose.twist -= side * (.27 * impact + (r.failed ? .10 : 0)) * brace;
  pose.shift -= side * .096 * impact * brace;
  pose.turn -= side * (.18 * impact + .08 * run) * brace;
  pose.bow += (.16 * impact + .10 * run) * flex;
  pose.seat += (r.plant ? .078 : .034 * impact) * flex;
  pose.landing = (pose.landing || 0) + (r.plant ? .065 : .028 * impact) * flex;
  if (r.plant || !pose.legs) return;
  const i = side > 0 ? 0 : 2;
  const swing = run * sm(0, .15, age) * (1 - sm(-.10, .06, t));
  pose.legs[i] += .36 * swing;
  pose.legs[i + 1] += .54 * swing;
  pose.legs[2 - i] -= .24 * swing;
  pose.legs[3 - i] += .48 * swing;
  if (impact && t > -.08) {
    pose.recovery = { side: -side, k: impact, t: t + .08, nx: -a.body.x, nz: -a.body.z };
  }
}
