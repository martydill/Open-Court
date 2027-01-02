// Loose rebounds stay with the original miss until somebody controls the ball.
import { clamp, hyp, sm } from '../math.js';
import { CT, GRAVITY } from './court.js';
import { airY } from './jumps.js';

const airborne = a => a?.name === 'block' && a.both && !a.tipped && airY(a) > .16;

// A jump normally follows the launch velocity for the whole clip. Let
// two rebounders meeting in flight share the closing speed once instead.
export function clash(p, e, nx, nz, speed, mp, me) {
  const a = p.act, b = e.act;
  if (speed < .45 || !airborne(a) || !airborne(b) || a.bump || b.bump) return;
  const impulse = 1.08 * speed / (1 / mp + 1 / me);
  const recoil = (v, t) => ({ x: nx * v, z: nz * v, t: 0, duration: .06, start: t });
  a.bump = recoil(-impulse / mp, a.t);
  b.bump = recoil(impulse / me, b.t);
}

// Can a teammate reach the tip first? Aim ahead of his stride and
// favour room to catch over the shortest pass through a crowd.
function outlet(G, p, b, rival) {
  let best, value = 0;
  for (const q of G.team(p.team)) {
    if (q === p || q.off || q.act || q.stun > 0) continue;
    const x = clamp(q.x + q.vx * .35, .6 - CT.X, CT.X - .6);
    const z = clamp(q.z + q.vz * .35, .6 - CT.Z, CT.Z - .6);
    const d = hyp(x - b.x, z - b.z);
    if (d < 1.7 || d > 5.2 || Math.abs(z) > Math.abs(b.z) + .4) continue;
    let space = 3;
    for (const e of G.team(1 - p.team)) if (!e.off) space = Math.min(space, hyp(x - e.x, z - e.z));
    const score = space - .22 * d - .65;
    if (score > value) { best = [x - b.x, z - b.z]; value = score; }
  }
  // Without an outlet, flick it away from the other jumper into the lane.
  return best || [clamp(2.4 * (p.x - rival.x), -2, 2), -(Math.sign(b.z) || 1) * 2.4];
}

export function tipOut(G, p, b) {
  const a = p.act;
  if (!airborne(a) || !G.scramble.missed || b.shot.done || b.y < 2.42 || G.toGo <= 0) return false;
  // A ball above the chest can be secured. At full extension under
  // pressure only the fingertips get there. Better rebounders reach farther.
  const safe = .52 * p.s + .0015 * (p.a.reb - 70);
  if (hyp(b.x - p.x, b.z - p.z) < safe || hyp(b.x, Math.abs(b.z) - CT.HZ) < .68) return false;
  const rival = G.team(1 - p.team).find(e => !e.off && airborne(e.act) &&
    hyp(e.x - b.x, e.z - b.z) < .82 && b.y < 2.53 * e.s + 1.15 * airY(e.act));
  if (!rival) return false;
  const [dx, dz] = outlet(G, p, b, rival);
  const T = .43 + .055 * hyp(dx, dz);
  const vx = dx / T, vz = dz / T, vy = (1.48 - b.y) / T + .5 * GRAVITY * T;
  a.tipped = true;
  a.tap = { t: a.t, at: [b.x, b.y, b.z], vx, vz };
  b.hand = { p, a, off: null };
  b.shot.done = true;
  const speed = hyp(vx, vz);
  Object.assign(b, { vx, vy, vz, t: 0, last: p.team, w: speed, ax: [vz / speed, 0, -vx / speed] });
  G.emit('tap', { by: p.id });
  return true;
}

// The outside leg takes the load. The torso follows the collision
// before the heel lands, then rolls back upright over the planted foot.
export function landRebound(pose, a, side) {
  const hit = a.bump, t = a.t - a.land;
  const load = sm(0, .11, a.t - hit.start) * sm(.2, 1.65, hyp(hit.x, hit.z));
  const rock = load * (1 - sm(.08, .35, t));
  const plant = load * sm(-.10, .04, t) * (1 - sm(.05, .28, t));
  pose.shift -= side * (.073 * rock + .05 * plant);
  pose.twist -= side * (.19 * rock - .26 * plant);
  pose.turn -= side * .21 * rock;
  if (t > -.05 && t < .44 && load > .05) {
    const v = hyp(hit.x, hit.z);
    pose.recovery = { side: -side, t: (t + .05) * 1.12, k: Math.sqrt(load), nx: hit.x / v, nz: hit.z / v };
  }
  pose.sink += .102 * plant;
  pose.bow += .15 * plant;
}
