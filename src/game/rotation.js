// Angular speed in radians per second about a world-space unit axis.
import { clamp, hyp, sm } from '../math.js';
import { armOf } from '../animation/jumpers.js';
import { CT } from './court.js';

// Sample the shooting hand on either side of release in clip time. The
// player's tempo and follow-through change the speed of the wrist snap.
// Use the authored motion even in games played without posing the arms.
export function backspin(a) {
  const pace = a.rate ?? 1;
  if (a.dunk) return 0;
  if (a.name === 'tip') return -4 * pace;
  if (a.name === 'layup') return -7 * pace;
  if (a.kind === 'hook' || a.heave) return -10 * pace;
  const t = a.rel ?? .636, dt = .028;
  const before = armOf(t - dt).h, after = armOf(t + dt * (a.f?.hold ?? 1)).h;
  const snap = Math.atan2(before[1] * after[2] - before[2] * after[1], before[1] * after[1] + before[2] * after[2]);
  return -clamp(.60 * pace * snap / (2 * dt), 8, 21);
}

// Slip at the contact patch is the tangential velocity of the centre
// plus omega crossed with -radius * normal. Friction opposes that slip,
// bounded by the normal impulse so a grazing touch can't grab the ball.
// A thin shell has I = 2/3 m r². Never edit an axis shared with a forecast.
export function rebound(b, x, y, z, speed, glass) {
  const r = CT.B, [ax, ay, az] = b.ax || [1, 0, 0], w = b.w || 0;
  const u = b.vx + speed * x + r * w * (y * az - z * ay);
  const v = b.vy + speed * y + r * w * (z * ax - x * az);
  const q = b.vz + speed * z + r * w * (x * ay - y * ax);
  const e = (glass ? .75 : .54) - .08 * sm(2, 9, speed);
  const push = (1 + e) * speed, grip = Math.min(glass ? .13 : .085, .16 * push / (hyp(u, v, q) || 1));
  b.vx += push * x - grip * u;
  b.vy += push * y - grip * v;
  b.vz += push * z - grip * q;
  const k = 1.5 * grip / r;
  const wx = w * ax + k * (y * q - z * v), wy = w * ay + k * (z * u - x * q), wz = w * az + k * (x * v - y * u);
  b.w = hyp(wx, wy, wz);
  b.ax = b.w ? [wx / b.w, wy / b.w, wz / b.w] : [1, 0, 0];
}

// Track the displayed path, including a change of hands during a spin.
// The palm steers the ball until release. The seams keep turning about
// that axis in the air, then the floor turns them towards a forward roll.
export function dribbleTurn(b, p, dt) {
  const x = b.x + (b.lead?.[0] || 0), z = b.z + (b.lead?.[2] || 0);
  const d = b.roll ??= { x, z, wx: 0, wz: 0 };
  if (!(dt > 0)) return;
  const vx = (x - d.x) / dt, vz = (z - d.z) / dt;
  const hand = p.dw, release = d.touch && !hand.touch;
  const floor = b.impact?.age === 0;
  if (hand.touch || release || floor) {
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), n = hand.n;
    const sweep = floor ? 3 : 2, pressure = hand.touch ? 3 : 0;
    const wx = sweep * vz + pressure * (c * n[2] - s * n[0]);
    const wz = -sweep * vx - pressure * (c * n[0] + s * n[2]);
    const k = floor ? .55 : release ? .7 : 1 - Math.exp(-20 * dt);
    const limit = 18 / Math.max(18, hyp(wx, wz));
    d.wx += (wx * limit - d.wx) * k;
    d.wz += (wz * limit - d.wz) * k;
  }
  d.x = x; d.z = z; d.touch = hand.touch;
  b.spin += hyp(d.wx, d.wz) * dt;
}
