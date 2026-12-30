// How high and how bent the body is at each moment of a shot, layup, dunk or block. `a` is a player's current action.
import { clamp, sm } from '../math.js';
import { moveOf } from '../animation/moves.js';
import { curve } from '../animation/dunks.js';
import { KICKS, jumperOf } from '../animation/jumpers.js';
// height a man in the air reaches above his standing reach
export function airY(a) { const m = moveOf(a); if (a.ft || !m) return 0; const [up, down] = a.name === 'shot' && a.arc || m.air, u = (a.t - up) / (down - up); return u > 0 && u < 1 ? 4 * u * (1 - u) * (m.air[2] + (a.name !== 'layup' && a.lift || 0)) : 0; }
// lift added on top of the captured jump
export function liftAt(a, t = a.t) { const q = a.arc || [.62, 1.40], u = clamp((t - q[0]) / (q[1] - q[0]), 0, 1); return (a.lift || 0) * 4 * u * (1 - u); }
// How high the hips are above standing in the block clip, including the player's extra spring.
export function blockRise(p, t) {
  const { rig, act } = p, L = rig.L;
  return (rig.lift(L.root('block', t, [0, 0, 0])[1]) - rig.lift(L.stand)) * p.s + liftAt(act, t);
}
// His velocity decays as he jumps. Integrate the same curve for the reach check and the arm swing.
export const BLOCK_DRAG = 2.2;
export function blockTravel(p, seconds) {
  if (!seconds) return [0, 0, 0];
  const a = p.act, rate = a.rate || 1, t = a.t + seconds * rate;
  const by = a.mv ? (Math.exp(-BLOCK_DRAG * a.t) - Math.exp(-BLOCK_DRAG * t)) / (BLOCK_DRAG * rate) : 0;
  return [a.mv ? a.mv[0] * by : p.vx * seconds, blockRise(p, t) - blockRise(p, a.t), a.mv ? a.mv[1] * by : p.vz * seconds];
}
// where the legs and trunk are in the captured shot. On a free throw they rise onto the toes, stop short of the jump and settle again.
export function legT(a) { const t = Math.max(0, a.t - a.ph); if (!a.ft) return t; const u = t < .26 ? t : .26 + .125 * (1 - Math.exp(-(t - .26) / .125)); return u - .05 * sm(a.rel + .10, a.end - .12, a.t); }
// thigh and knee of each leg in the air, how far the toes drop, and how much his knees point at the hoop: drawn for this kind of shot, or his own way
export function shotLegs(a) {
  const t = a.t - a.ph, J = jumperOf(a), K = J ? J.legs : moveOf(a).legs, four = v => (a.hand ? [v[2], v[3], v[0], v[1]] : v).concat(0, a.kind === 'hook' ? 0 : ((J && J.point) ?? 1) * sm(.42, .56, t)); if (K) { const v = [1, 2, 3, 4].map(i => curve(K, t, i)); return four(J && J.sway && a.sway < 0 ? [v[2], v[3], v[0], v[1]] : v); }
  const u = sm(.45, .62, t) * (1 - sm(.80, .95, t)) * a.f.amt; return four((KICKS[a.f.kick] || KICKS.still).map(v => v * u));
}
export function layupLegs(a) { const u = sm(.62, .86, a.t) * (1 - sm(1.02, 1.30, a.t)), v = sm(.70, .98, a.t) * (1 - sm(1.10, 1.34, a.t)), fl = moveOf(a).knee ?? 1, D = [.95 * u * fl, 1.45 * u * fl], Q = [-.12 * v, .42 * v]; return a.hand ? [...Q, ...D] : [...D, ...Q]; }
