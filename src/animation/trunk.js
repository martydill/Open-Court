// How much room a man's trunk takes up, so that his arms and the ball go round it and not through it. Measured on the finished mesh with its shirt on, for every build in the league.
// Plain maths, no three.js.
import { clamp, len, len2, len3, mix, sm } from '../math.js';
import { strain, turned } from './joints.js';
import { WOMEN } from '../mode.js';
import { jerseyFront, jerseySide } from './cloth.js';
/* His outline from the hips to the shoulders. Each row: how high it is on the model, in metres; half his width there and what being broader adds to it; how far out his front is, and what
   being thicker and fatter add; and his back in the same way. Broader is by his hips or his chest, thicker by his belly, his waist or his chest, whichever the row is about */
const ROWS = [
  [.95, .209, .123, .155, .136, .005, -.109, -.086], [1.05, .204, .176, .158, .151, .023, -.126, -.100], [1.10, .176, .169, .163, .152, .028, -.121, -.109], [1.15, .171, .075, .164, .141, .035, -.122, -.098], [1.20, .167, .076, .166, .156, .032, -.116, -.104],
  [1.25, .162, .080, .171, .164, .024, -.115, -.107], [1.30, .165, .100, .172, .171, .014, -.117, -.108], [1.40, .177, .143, .162, .166, .010, -.125, -.111], [1.50, .190, .075, .158, .177, .009, -.135, -.109], [1.60, .175, .040, .132, .142, .002, -.130, -.078], [1.66, .165, .060, .080, .041, .004, -.116, -.080]
];
const PARTS = [['Pelvis', -9, 1.156], ['Spine', 1.156, 1.321], ['Spine1', 1.321, 1.485], ['Spine2', 1.485, 9]], SQUARE = 2.4; // which joint carries which part of it, and how square he is seen from above: 2 is an ellipse
const HEART = .4, ENDS = [.86, .94, 1.66, 1.74]; // where in him the ways out begin, from his back to his front. Nearer his back, so that an arm on its way from one side to the other goes round in front. ENDS: where he begins and ends, not all at once
// half his width at a height on the model, and how far his front and his back are from the middle of it
const mine = [0, 0, 0];
function outline(b, y) {
  const n = ROWS.length; let i = 0; while (i < n - 2 && y > ROWS[i + 1][0]) i++; const P = ROWS[i], Q = ROWS[i + 1], k = clamp((y - P[0]) / (Q[0] - P[0]), 0, 1); mine[0] = mine[1] = mine[2] = 0;
  for (let j = 0; j < 2; j++) { const r = j ? Q : P, q = j ? k : 1 - k, low = r[0] < 1.12, w = (low ? b.hips : b.chest) - 1, d = (low ? b.belly : r[0] > 1.38 ? b.deep : b.waist) - 1; mine[0] += q * (r[1] + r[2] * w); mine[1] += q * (r[3] + r[4] * d + r[5] * b.fat); mine[2] += q * (r[6] + r[7] * d); }
  const ribs = b.barrel * Math.max(0, 1 - ((y - 1.40) / .20) ** 2), seat = b.seat * Math.max(0, 1 - ((y - 1) / .14) ** 2); mine[0] += .008 * ribs + .017 * seat; mine[1] += .021 * ribs; mine[2] -= .010 * ribs + .018 * seat; // as in characters/flesh.js
  if (WOMEN) {
    mine[0] += jerseySide(y);
    mine[1] += jerseyFront(y);
  }
  return mine;
}
/* How deep a place in the world is in his trunk, in metres on the model and nothing if it is outside. The shortest way out that an arm would take goes into way, as a unit vector in the world,
   and how high it is into high. This is asked hundreds of times a frame, so nothing is made on the way. room: how far from him it should be */
const way = [0, 0, 0]; let high = 0;
function depthIn(rig, qx, qy, qz, room) {
  const { P, G, L } = rig, S = rig.s * (L.like ? L.size : 1), T = rig.parts || (rig.parts = PARTS.map(([n, lo, hi]) => [L.C[n] * 3, ...(L.like || L).H[n], lo, hi])), m = T[2][0], fx = qx - P[m], fy = qy - P[m + 1], fz = qz - P[m + 2], far = .58 * S; if (fx * fx + fy * fy + fz * fz > far * far) return 0; let off = 9, x = 0, y = 0, z = 0, o = 0;
  for (let i = 0; i < 4; i++) { const t = T[i], c = t[0], g = c * 3, a = qx - P[c], b = qy - P[c + 1], e = qz - P[c + 2], u = t[2] + (G[g + 1] * a + G[g + 4] * b + G[g + 7] * e) / S, d = u < t[4] ? t[4] - u : u > t[5] ? u - t[5] : 0; if (d < off) { off = d; o = g; y = u; x = t[1] + (G[g] * a + G[g + 3] * b + G[g + 6] * e) / S; z = t[3] + (G[g + 2] * a + G[g + 5] * b + G[g + 8] * e) / S; if (!d) break; } }
  if (y < ENDS[0] || y > ENDS[3] + room * .6) return 0; const O = outline(rig.broad, y), w = O[0], mid = O[2] + (O[1] - O[2]) * HEART, dz = z - mid, deep = dz > 0 ? O[1] - mid : mid - O[2], l = Math.sqrt(x * x + dz * dz); if (Math.abs(x) > w + room || Math.abs(dz) > deep + room) return 0;
  const rho = (Math.abs(x / w) ** SQUARE + Math.abs(dz / deep) ** SQUARE) ** (1 / SQUARE), full = (rho > 1e-3 ? l / rho - l : deep) + room; if (full <= 0) return 0; const u = l > 1e-4 ? x / l : 0, v = l > 1e-4 ? dz / l : 1; for (let k = 0; k < 3; k++) way[k] = G[o + k * 3] * u + G[o + k * 3 + 2] * v; high = y; return full * sm(ENDS[0], ENDS[1], y) * (1 - sm(ENDS[2] + room * .6, ENDS[3] + room * .6, y));
}
// The same for his head, which is an egg
const EGG = [.080, .118, .108], MIDDLE = [0, .105, .015];
function depthInHead(rig, qx, qy, qz, room) {
  const { P, G, s, L } = rig, S = s * (L.like ? L.size : 1), i = L.C.Head, o = i * 9, a = (qx - P[i * 3]) / S, b = (qy - P[i * 3 + 1]) / S, c = (qz - P[i * 3 + 2]) / S, far = .25 + room; if (a * a + b * b + c * c > far * far) return 0;
  const x = G[o] * a + G[o + 3] * b + G[o + 6] * c - MIDDLE[0], y = G[o + 1] * a + G[o + 4] * b + G[o + 7] * c - MIDDLE[1], z = G[o + 2] * a + G[o + 5] * b + G[o + 8] * c - MIDDLE[2], l = Math.sqrt(x * x + y * y + z * z), rho = Math.sqrt((x / (EGG[0] + room)) ** 2 + (y / (EGG[1] + room)) ** 2 + (z / (EGG[2] + room)) ** 2); if (rho >= 1 || l < 1e-4) return 0;
  for (let k = 0; k < 3; k++) way[k] = (G[o + k * 3] * x + G[o + k * 3 + 1] * y + G[o + k * 3 + 2] * z) / l; return l / rho - l;
}
// The same for his legs, from a third of the way down the thigh: how deep in the nearer one, and the way out into way
const THICK = [['Thigh', 'Calf', .3, .07], ['Calf', 'Foot', 0, .045]];
function limbs(rig) {
  const { C } = rig.L;
  return rig.limbs ||= ['L ', 'R '].flatMap(q => THICK.map(([n, m, from, thick]) => [C[q + n] * 3, C[q + m] * 3, from, thick]));
}
function depthInLegs(rig, qx, qy, qz, room) {
  const { P, s } = rig, T = limbs(rig); let most = 0;
  for (let i = 0; i < 4; i++) { const [a, b, from, thick] = T[i], dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], ex = qx - P[a], ey = qy - P[a + 1], ez = qz - P[a + 2], t = clamp((ex * dx + ey * dy + ez * dz) / (dx * dx + dy * dy + dz * dz || 1), from, 1), x = ex - dx * t, y = ey - dy * t, z = ez - dz * t, l = Math.sqrt(x * x + y * y + z * z), d = room + thick - l / s; if (d > most && l > 1e-4) { most = d; way[0] = x / l; way[1] = y / l; way[2] = z / l; } } return most;
}
// All three as { depth, out, y }, or nothing for a place outside him
const told = f => (rig, q, room = 0) => { const depth = f(rig, q[0], q[1], q[2], room); return depth > 0 ? { depth, out: [...way], y: high } : null; };
export const inside = told(depthIn), inHead = told(depthInHead), inLegs = told(depthInLegs);
// How far into him an arm would be with its elbow and wrist there, as a cost to weigh against what it does to his shoulder: 0 is clear of him
const ALONG = [.7, 1, .3, .6, .85];
export function crowd(rig, U, F, W) {
  let e = 0; for (let i = 0; i < 5; i++) { const a = i < 2 ? U : F, b = i < 2 ? F : W, k = ALONG[i], x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, z = a[2] + (b[2] - a[2]) * k, d = depthIn(rig, x, y, z, 0), h = depthInHead(rig, x, y, z, 0); e += (d * d + h * h) * 600; } return e;
}
// How deep his upper arm is in his chest with his shoulder at U and his elbow at F, in metres
export function sunk(rig, U, F) { let d = 0; for (const k of [.4, .6, .8, 1]) d = Math.max(d, depthIn(rig, mix(U[0], F[0], k), mix(U[1], F[1], k), mix(U[2], F[2], k), ROOM[0])); return d * rig.s; }
/* An arm that would go through his trunk goes round it. U, F and W: his shoulder, elbow and wrist, h: from the wrist to the knuckles, l1 and l2: how long his upper arm and forearm are and near: how
   close his hand comes to his shoulder, all in metres. firm: his hand is on the ball, so his elbow gives way and the hand only if that isn't enough. Returns [elbow, wrist], or nothing if the arm is clear of him already */
const UPPER = [.6, .8, 1], FORE = [.2, .4, .6, .8, 1], HAND = [.5, 1], ROOM = [.012, .020, .006], TURN = .1, STAY = .5, TAUT = [.95, .99]; // where along each of them he looks, and how far the bone in it stays from his shirt. Flesh gives, so it is less than an arm is thick. TAUT: how straight an arm is when his elbow can't go anywhere without his hand
// whether any of that touches him at all. Mostly not, and then there is nothing to do but ask his shoulder
function touches(rig, U, F, W, h, low) {
  for (const k of UPPER) if (depthIn(rig, mix(U[0], F[0], k), mix(U[1], F[1], k), mix(U[2], F[2], k), ROOM[0]) > 0) return true;
  for (const k of FORE) { const x = mix(F[0], W[0], k), y = mix(F[1], W[1], k), z = mix(F[2], W[2], k); if (depthIn(rig, x, y, z, ROOM[1]) > 0 || depthInHead(rig, x, y, z, .010) > 0 || low && depthInLegs(rig, x, y, z, 0) > 0) return true; }
  for (const k of HAND) { const x = W[0] + h[0] * k, y = W[1] + h[1] * k, z = W[2] + h[2] * k; if (depthIn(rig, x, y, z, ROOM[2]) > 0 || low && depthInLegs(rig, x, y, z, 0) > 0) return true; } return false;
}
export function around(rig, U, F, W, h, l1, l2, near, firm, side) {
  const S = rig.s, { P, L: { C } } = rig, low = Math.min(W[1], W[1] + h[1]) < Math.max(P[C.Pelvis * 3 + 1], P[C['L Calf'] * 3 + 1] + .08 * S, P[C['R Calf'] * 3 + 1] + .08 * S), f = [...F], w = [...W]; if (!touches(rig, U, F, W, h, low)) return loosen(rig, U, f, w, side, false) ? [f, w] : null; let moved = false, give = 1; const push = (x, y, z, room, a, b, depth = depthIn) => { const d = depth(rig, x, y, z, room); if (d <= 0) return 0; const k = d * S / (a * a + b * b * give); for (let j = 0; j < 3; j++) { f[j] += way[j] * k * a; w[j] += way[j] * k * b * give; } return d; };
  for (let n = 0; n < 10; n++) {
    give = firm ? mix(.06, 1, n / 9) : 1; const taut = sm(...TAUT, len(w.map((v, j) => v - U[j])) / (l1 + l2)); let most = 0; for (const k of UPPER) most = Math.max(most, push(mix(U[0], f[0], k), mix(U[1], f[1], k), mix(U[2], f[2], k), ROOM[0], k, k * taut));
    for (const k of FORE) { const x = mix(f[0], w[0], k), y = mix(f[1], w[1], k), z = mix(f[2], w[2], k); most = Math.max(most, push(x, y, z, ROOM[1], 1 - k, k), push(x, y, z, .010, 1 - k, k, depthInHead), low ? push(x, y, z, 0, 1 - k, k, depthInLegs) : 0); } for (const k of HAND) { const x = w[0] + h[0] * k, y = w[1] + h[1] * k, z = w[2] + h[2] * k; most = Math.max(most, push(x, y, z, ROOM[2], 0, 1), low ? push(x, y, z, 0, 0, 1, depthInLegs) : 0); }
    if (most < .001) break; moved = true; joint(U, f, w, l1, l2, near);
  } return loosen(rig, U, f, w, side, moved) || moved ? [f, w] : null;
}
// A raised hip can sweep past a forearm in a few frames. Cover the whole
// thigh including the shorts, tapering to the knee. Deep inside, favour
// the elbow side so the wrist slides round the leg as the arm folds.
function thigh(rig, qx, qy, qz, room, elbow) {
  const { P, s } = rig, T = limbs(rig);
  let most = 0;
  for (let i = 0; i < T.length; i += THICK.length) {
    const [a, b] = T[i];
    const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
    const x = qx - P[a], y = qy - P[a + 1], z = qz - P[a + 2];
    const inv = 1 / (dx * dx + dy * dy + dz * dz || 1);
    const t = clamp((x * dx + y * dy + z * dz) * inv, 0, 1);
    let nx = x - t * dx, ny = y - t * dy, nz = z - t * dz;
    const radius = mix(.157 * rig.broad.hips, .095, sm(.10, 1, t)) + room;
    const d = radius - len3(nx, ny, nz) / s;
    if (d <= most) continue;
    const h = elbow[0] - qx, k = elbow[1] - qy, l = elbow[2] - qz;
    const along = (h * dx + k * dy + l * dz) * inv;
    const bias = .58 * sm(.01, .085, d);
    nx += (h - dx * along) * bias;
    ny += (k - dy * along) * bias;
    nz += (l - dz * along) * bias;
    const size = len3(nx, ny, nz);
    if (size < 1e-6) continue;
    most = d;
    way[0] = nx / size; way[1] = ny / size; way[2] = nz / size;
  }
  return most;
}

const HIGH = [depthIn, depthInHead], LOW = [...HIGH, thigh];
/* The same for another man, whom he leans on: his arm lies on that man and not in him. rig: the other man's, dx and dz: how far that man has moved since his rig last did, share: how much of the way out he goes.
   Returns [elbow, wrist], or nothing if the arm is clear of him already */
export function offHim(rig, dx, dz, share, U, F, W, h, l1, l2, near) {
  const S = rig.s, u = [U[0] - dx, U[1], U[2] - dz], f = [F[0] - dx, F[1], F[2] - dz], w = [W[0] - dx, W[1], W[2] - dz]; let moved = false;
  const { P, L: { C } } = rig;
  const top = Math.max(P[C.Pelvis * 3 + 1], P[C['L Calf'] * 3 + 1], P[C['R Calf'] * 3 + 1]);
  const low = Math.min(U[1], F[1], W[1], W[1] + h[1]) <= top + .25 * S;
  const elbow = low ? f.slice() : null;
  const surfaces = low ? LOW : HIGH;
  const push = (x, y, z, room, a, b) => { let most = 0; for (const depth of surfaces) { const d = depth(rig, x, y, z, room, elbow); if (d <= 0) continue; const k = d * S * share / (a * a + b * b); most = Math.max(most, d); for (let j = 0; j < 3; j++) { f[j] += way[j] * k * a; w[j] += way[j] * k * b; } } return most; };
  for (let n = 0; n < 8; n++) {
    let most = 0; for (const k of UPPER) most = Math.max(most, push(mix(u[0], f[0], k), mix(u[1], f[1], k), mix(u[2], f[2], k), ROOM[0], k, 0)); for (const k of FORE) most = Math.max(most, push(mix(f[0], w[0], k), mix(f[1], w[1], k), mix(f[2], w[2], k), ROOM[1], 1 - k, k)); most = Math.max(most, push(w[0] + h[0], w[1] + h[1], w[2] + h[2], 0, 0, 1));
    if (most < .002) break; moved = true; joint(u, f, w, l1, l2, near); if (share < 1) break;
  } return moved ? [[f[0] + dx, f[1], f[2] + dz], [w[0] + dx, w[1], w[2] + dz]] : null;
}
/* Round him, but no further than his shoulder likes: his elbow turns about the line from shoulder to wrist until it neither strains him nor lies in him, as far as it can have both */
function loosen(rig, U, f, w, g, moved) {
  const o = rig.L.C.Spine2 * 9, G = rig.G, ax = [0, 1, 2].map(k => [G[o + k], G[o + 3 + k], G[o + 6 + k]]), l = len(w.map((v, j) => v - U[j])) || 1, d = w.map((v, j) => (v - U[j]) / l), e = f.map((v, j) => v - U[j]), at = t => turned(e, d, t), was = rig.swv && rig.swv[g > 0 ? 0 : 1] || 0; // was: how far it is turned already. Where two ways are as good, he keeps to the one he is on
  const cost = (t, best = Infinity) => { const turn = .1 * t * t; if (turn >= best) return turn; /* that alone is too much */ const q = at(t), u = len(q) || 1, v = w.map((x, j) => x - U[j] - q[j]), n = len(v) || 1; const e = strain(...ax, q.map(x => x / u), v.map(x => x / n), g) + .1 * t * t + STAY * (t - was) ** 2; return e >= best ? e : e + crowd(rig, U, q.map((x, j) => x + U[j]), w); };
  let low = cost(0), best = 0; const ease = moved ? 1 : sm(.4, 1.6, low); if (low < .05 || ease <= 0) return false; for (let j = 1; j < 10; j++) for (const t of [j * TURN, -j * TURN]) { const c = cost(t, low); if (c < low) { low = c; best = t; } } const x = cost(best - TURN), y = cost(best + TURN), k = x + y - 2 * low; if (k > 1e-6) best += clamp((x - y) / (2 * k), -.5, .5) * TURN; at(best * ease).forEach((v, j) => { f[j] = U[j] + v; }); return best !== 0;
}
// his elbow and wrist put back where bones of that length let them be, with the elbow on the side it is on
export function joint(U, f, w, l1, l2, near) {
  const d = w.map((v, j) => v - U[j]), l = len(d) || 1, D = clamp(l, near, (l1 + l2) * .995); for (let j = 0; j < 3; j++) { d[j] /= l; w[j] = U[j] + d[j] * D; }
  const a = (l1 * l1 + D * D - l2 * l2) / (2 * D), r = Math.sqrt(Math.max(0, l1 * l1 - a * a)), e = f.map((v, j) => v - U[j]), t = e[0] * d[0] + e[1] * d[1] + e[2] * d[2], o = e.map((v, j) => v - d[j] * t), m = len(o) || 1; for (let j = 0; j < 3; j++) f[j] = U[j] + d[j] * a + o[j] / m * r;
}
// Where a ball in his hands can be: in front of him or beside him, but not in his belly or his chin. A ball gives a little, and so does he. q: where it is to be, p the man, who may have moved since his rig last did, and flat: out to the side only, for a ball that is falling or bouncing
const SOFT = .020;
export function clearBall(rig, p, q, R, flat) {
  const c = Math.cos(p.yaw - rig.yaw), n = Math.sin(p.yaw - rig.yaw), at = [...q], from = v => { const x = v[0] - p.x, z = v[2] - p.z; return [rig.x + c * x - n * z, v[1], rig.z + n * x + c * z]; }; let moved = false; if (len2(q[0] - p.x, q[2] - p.z) > 1) return null;
  for (let i = 0; i < 3; i++) for (const test of [inside, inHead, inLegs]) { const t = test(rig, from(at), (R - SOFT) / rig.s); if (!t || t.depth < 1e-3) continue; const [x, y, z] = t.out, k = t.depth * rig.s; at[0] += (c * x + n * z) * k; if (!flat) at[1] += y * k; at[2] += (c * z - n * x) * k; moved = true; }
  return moved ? at : null;
}
