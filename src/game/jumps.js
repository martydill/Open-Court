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
  const t = a.t - a.ph, J = jumperOf(a), K = J ? J.legs : moveOf(a).legs;
  // Point both feet on the way up and bring them level before landing.
  const point = a.kind === 'quick' ? .10 : a.kind === 'over' ? .29 : .21;
  const toe = a.fake || a.ft ? 0 : point * sm(.46, .61, t) * (1 - sm(.74, .92, t));
  const four = v => (a.hand ? [v[2], v[3], v[0], v[1]] : v).concat(toe, a.kind === 'hook' ? 0 : ((J && J.point) ?? 1) * sm(.42, .56, t)); if (K) { const v = [1, 2, 3, 4].map(i => curve(K, t, i)); return four(J && J.sway && a.sway < 0 ? [v[2], v[3], v[0], v[1]] : v); }
  const u = sm(.45, .62, t) * (1 - sm(.80, .95, t)) * a.f.amt; return four((KICKS[a.f.kick] || KICKS.still).map(v => v * u));
}
// On the captured layup the knee leads the reach. The heel folds up a little
// later, then the takeoff foot swings through. A floater has a shorter stride.
export function layupLegs(a) {
  const t = a.t, scale = moveOf(a).knee ?? 1;
  const drive = sm(.62, .81, t) * (1 - sm(.88, 1.27, t));
  const fold = sm(.65, .90, t) * (1 - sm(.98, 1.31, t));
  const trail = sm(.66, .86, t) * (1 - sm(.94, 1.22, t));
  const through = sm(.97, 1.15, t) * (1 - sm(1.15, 1.33, t));
  const knee = [1.08 * drive * scale, 1.25 * fold * scale];
  // On a runner the takeoff heel folds early and swings down under
  // the hips before the lead knee drops.
  const plant = a.kind === 'float'
    ? [.15 * through - .21 * trail, .78 * sm(.63, .81, t) * (1 - sm(.91, 1.16, t))]
    : [(.18 * through - .26 * trail) * scale, .55 * fold];
  return a.hand ? [...plant, ...knee] : [...knee, ...plant];
}
