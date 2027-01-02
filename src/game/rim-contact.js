// Landing space is a game decision. Use court positions and action clocks
// here, never the rig, so a replay makes the same decision without poses.
import { clamp, hyp, sm } from '../math.js';
import { CT } from './court.js';

const down = q => q.act?.name === 'fall' || q.act?.name === 'dive';

// Distance to the occupied strip, including the legs of a fallen player.
// A back fall leaves the feet behind as the shoulders slide away.
function room(q, x, z, lead) {
  const b = q.act;
  if (!down(q)) return hyp(x - q.x - q.vx * lead, z - q.z - q.vz * lead);
  const dx = x - q.x, dz = z - q.z;
  const ux = b.ux ?? Math.sin(q.yaw), uz = b.uz ?? Math.cos(q.yaw);
  const reach = b.name === 'fall' ? sm(.08, .45, b.t + lead) : 1;
  const along = clamp(dx * ux + dz * uz, -.83 * reach, .68 * reach);
  return hyp(dx - along * ux, dz - along * uz);
}

// Keep the choice of side through the wind-up. Reversing it every time
// two players cross the centre line would whip the hips across the rim.
function escape(G, p, a, speed) {
  const score = side => {
    const x = p.x + .32 * speed * a.ux + side * .78 * a.uz;
    const z = p.z + .32 * speed * a.uz - side * .78 * a.ux;
    let gap = Math.min(CT.X - Math.abs(x), CT.Z - Math.abs(z));
    for (const q of G.p) if (q !== p && !q.off) gap = Math.min(gap, room(q, x, z, .24));
    return gap;
  };
  const l = score(1), r = score(-1);
  return { side: Math.abs(l - r) < .04 ? (a.hand ? -1 : 1) : l > r ? 1 : -1, gap: Math.max(l, r) };
}

export function traffic(G, p, a, dt) {
  if (a.lost || a.miss || a.late || a.dropped || a.t < a.off0 - .14) return;
  const speed = a.swing?.speed ?? a.gripSpeed ?? G.dunks.speed(a);
  const ahead = a.done ? clamp(speed * .30, -.38, .50) : 0;
  const x = a.done ? p.x + ahead * a.ux : a.ex, z = a.done ? p.z + ahead * a.uz : a.ez;
  let closest = Infinity, under, screen;
  for (const q of G.p) {
    if (p === q || q.off || hyp(q.x - x, q.z - z) > 2.1) continue;
    const dx = q.x - p.x, dz = q.z - p.z;
    if (!a.done && (G.picks.stands(q) || a.screen === q) &&
        dx * a.ux + dz * a.uz > -.48 && Math.abs(dx * a.uz - dz * a.ux) < .61) screen = q;
    const gap = Math.min(room(q, x, z, .16), room(q, x, z, 0));
    if (gap < closest) { closest = gap; under = q; }
  }
  if (screen) a.screen = screen;
  if (!a.done) return;

  const blocked = closest < (a.protect ? .76 : .62);
  if (!blocked && !a.protect) return;
  if (blocked) {
    if (!a.hg) a.rim = null; // Keep his hands on the ring instead of starting a celebration.
    a.under = under;
    a.clearFor = 0;
  } else a.clearFor += dt;
  // Wait for a runner to pass. If he stays, swing out to a clear side.
  // Never extend an unsafe grab indefinitely or grab again after release.
  const wait = down(a.under) ? .58 : .42;
  if (!a.exit && blocked && a.hg >= wait && !(a.user && G.controls.held && a.hg < 1.5)) {
    const route = escape(G, p, a, speed);
    if (route.gap > .56 || a.hg > 1.1) {
      a.exit = { start: a.hg, speed: route.side * clamp(1.72 + (.85 - route.gap), 1.55, 2.15) };
    }
  }
  a.protect = a.exit ? a.hg - a.exit.start < .18 : (a.hg < .26 || a.clearFor < .13) && a.hg < 1.32;
}

// Integrate a smooth sideways push over the last .18 s on the bar.
// Its final velocity is carried into the drop alongside the pendulum.
export function lateral(a) {
  if (!a.exit) return 0;
  const t = a.hg - a.exit.start, u = Math.min(1, t / .18);
  return a.exit.speed * (.18 * u ** 3 * (1 - .5 * u) + Math.max(0, t - .18));
}

export function above(p, q) {
  const a = p.act;
  if (!a?.dunk || a.lost || a.miss || a.ld || a.t < a.off0 + .07) return false;
  if (a.dropped && a.dt > a.fall.duration - .10) return false;
  return down(q) || q === a.screen || a.done && q === a.under;
}
