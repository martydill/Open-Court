// How hard his biceps and calves work, so that they swell as his elbows bend and as he goes up on his toes. It goes by the pose he is in and only shows. The shape
// it gives them is `pump` in characters/flesh.js, and patchSurface in shaders.js puts it on him. Plain maths, no three.js.
import { clamp, sm } from '../math.js';
export const EFFORT = 11; // where the four numbers go behind the bones: after the weights of the expressions, NE in face.js
export const FULL = 1.25, TIGHT = 3; // an arm he tenses for show goes on from FULL, the most a bent elbow gives, to TIGHT. The shader takes the two apart again
const BEND = [.45, 2.1], TOES = [.55, .95], SHOWN = [.3, 1.05]; // how far an elbow is bent, in radians, and how much a foot points along the shin, when it begins and when it is all there. SHOWN: the same as BEND for an arm he tenses, which takes less
const away = (P, a, b, c) => { let d = 0, l = 0, m = 0; for (let k = 0; k < 3; k++) { const u = P[b * 3 + k] - P[a * 3 + k], v = P[c * 3 + k] - P[b * 3 + k]; d += u * v; l += u * u; m += v * v; } return clamp(d / Math.sqrt(l * m || 1), -1, 1); }; // the cosine of the angle between two bones
// How much more a man with muscles that stand out swells. b: from game/physique.js
export const brawn = b => clamp(.8 + .5 * b.mus, .5, 1.25);
// rig: anim.js, k: his brawn. Writes left and right biceps, then left and right calf, at o
export function effort(rig, k, bm, o) {
  const { P, L: { arm, C } } = rig; for (let i = 0; i < 2; i++) { const A = arm[i], s = i ? 'R ' : 'L '; const a = Math.acos(away(P, A.U, A.F, A.Ha)), e = sm(...BEND, a), t = rig.sh[i].tight * sm(...SHOWN, a); bm[o + EFFORT + i] = k * e + (FULL + (TIGHT - FULL) * k / FULL - k * e) * t; bm[o + EFFORT + 2 + i] = k * sm(...TOES, away(P, C[s + 'Calf'], C[s + 'Foot'], C[s + 'Toe0'])); }
}
