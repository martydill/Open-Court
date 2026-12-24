// How high and how bent the body is at each moment of a shot, layup, dunk or block. `a` is a player's current action.
import { clamp, sm } from '../math.js';
// height a man in the air reaches above his standing reach
export function airY(a) { if (a.ft) return 0; const o = { block: [.21, .73, .40], shot: [...(a.arc || [.40, .97]), .34], layup: [.66, 1.36, .62] }[a.name]; if (!o) return 0; const u = (a.t - o[0]) / (o[1] - o[0]); return u > 0 && u < 1 ? 4 * u * (1 - u) * (o[2] + (a.name !== 'layup' && a.lift || 0)) : 0; }
// lift added on top of the captured jump
export function liftAt(a) { const q = a.arc || [.62, 1.40], u = clamp((a.t - q[0]) / (q[1] - q[0]), 0, 1); return (a.lift || 0) * 4 * u * (1 - u); }
// where the legs and trunk are in the captured shot. On a free throw they rise onto the toes, stop short of the jump and settle again.
export function legT(a) { const t = Math.max(0, a.t - a.ph); if (!a.ft) return t; const u = t < .26 ? t : .26 + .125 * (1 - Math.exp(-(t - .26) / .125)); return u - .05 * sm(a.rel + .10, a.end - .12, a.t); }
export function shotLegs(a) { const t = a.t - a.ph, u = sm(.45, .62, t) * (1 - sm(.80, .95, t)) * a.f.amt, k = a.f.kick, A = k === 'tuck' ? [-.12, .62] : k === 'sweep' ? [.27, .14] : [.10, .10], B = k === 'split' ? [-.10, .50] : A, C = k === 'split' ? [.34, .22] : A; return (a.hand ? [...B, ...C] : [...C, ...B]).map(v => v * u); }
export function layupLegs(a) { const u = sm(.62, .86, a.t) * (1 - sm(1.02, 1.30, a.t)), v = sm(.70, .98, a.t) * (1 - sm(1.10, 1.34, a.t)), fl = a.kind === 'float' ? .55 : 1, D = [.95 * u * fl, 1.45 * u * fl], Q = [-.12 * v, .42 * v]; return a.hand ? [...Q, ...D] : [...D, ...Q]; }
