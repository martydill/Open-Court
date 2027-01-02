// Read the play in court space. A help defender coming across the lane
// can sweep a high finish past the backboard and over the baseline.
import { clamp, hyp, mix, sm } from '../math.js';
import { CT } from './court.js';

export function swatAngle(ex, ez, x, y, z, ordinary) {
  const end = Math.sign(z);
  if (y < 2.38 || hyp(x, z - end * CT.HZ) > 2.05) return ordinary;
  const across = x - ex, ahead = (z - ez) * end;
  if (ahead < .06 || Math.abs(across) < .17 || Math.abs(across) > .82) return ordinary;
  // Start on the ball side of the support. Never redirect a swat
  // through the middle of the glass just to send it out.
  const side = Math.sign(across);
  if (x * side + (CT.HZ - Math.abs(z)) * .85 < .59) return ordinary;
  return Math.atan2(side * clamp(.81 + .5 * Math.abs(across), .85, 1.21), end);
}

// Integral of a smooth rise from zero to full impulse. Both players
// exchange the same fraction in a step, even as the step spans contact.
export function impactStep(q, dt) {
  const travel = t => {
    if (t >= q.duration) return t - .5 * q.duration;
    const u = t / q.duration;
    return t * u * u * (1 - .5 * u);
  };
  const before = travel(q.t);
  q.t += dt;
  return travel(q.t) - before;
}

// Only a collision between bodies can put the shooter on the floor.
// A fingertip reaching in from the side leaves his flight untouched.
export function rimBlock(G, p, a, e, b, power) {
  if (a.name !== 'layup' || hyp(b.x, b.z - G.hoop(p.team)) > 2.15) return;
  const end = Math.sign(b.z);
  const outward = end * b.vz > 0 && Math.abs(b.vx) > 3 && b.y > 2.38;
  if (outward && power > .55) {
    const speed = hyp(b.vx, b.vz), boost = 1 + .38 * power;
    b.vx *= boost; b.vz *= boost;
    b.vy = mix(b.vy, .64, sm(5, 9, speed));
  }
  if (!a.dunk) return;
  const dx = e.x - p.x, dz = e.z - p.z, gap = hyp(dx, dz) || 1;
  const nx = dx / gap, nz = dz / gap;
  const vx = a.lx ?? p.vx, vz = a.lz ?? p.vz;
  const closing = (vx - e.vx) * nx + (vz - e.vz) * nz;
  const square = a.ux * nx + a.uz * nz;
  const load = Math.max(0, closing) * sm(.33, .88, square) * (1 - sm(.51, .84, gap));
  const hit = a.denied = { start: a.t, load };
  if (load < 1.8 || a.back || a.down || e.act.down) return;

  // Share the normal impulse. The defender gives ground and the
  // shooter's tangential velocity carries through the collision.
  const share = G.contact.mass(e) / (G.contact.mass(e) + G.contact.mass(p));
  // Bodies yield on impact. Leave only a small separating speed and
  // shorten compression if there is little room between the players.
  const duration = clamp(2 * (gap - .49) / closing, .048, .075);
  const impulse = Math.min(6, load) * 1.17;
  Object.assign(hit, { duration, t: 0, fromX: vx, fromZ: vz });
  hit.vx = vx - nx * impulse * share;
  hit.vz = vz - nz * impulse * share;
  const give = impulse * (1 - share);
  e.act.bump = { x: nx * give, z: nz * give, duration, t: 0 };
  G.contact.jolt(p, -nx, -nz, impulse * share);
  G.contact.jolt(e, nx, nz, give);
  if (load * share < 1.32) return;
  const turn = clamp(Math.atan2(nx * a.uz - nz * a.ux, square), -.56, .56);
  const flat = load * share > 1.72;
  a.down = { x: -nx, z: -nz, kind: flat ? 'flat' : 'seat', turn,
    side: turn > 0 ? -1 : 1, entry: flat ? .24 : .21 };
}
