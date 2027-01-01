// The captured jump shot and the captured layup, with the legs and the trunk drawn over again. The man who made them turned his side to the hoop as he went up, and on the layup his back, jumped off
// both feet at once, and came down deep on bent knees with everything twisted. Real players go straight up, hang with their legs long and land where they left, facing what they shot at.
// His arms are still the captured ones, carried along by the new chest, and so is the ball until he lets it go. Plain maths, done once as the clips are loaded.
import { len, sm } from '../math.js';
import { curve } from './dunks.js';
const R = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = len(v) || 1; return v.map(x => x / l); }, sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b) => a.map((v, i) => v + b[i]);
// rotations as [x, y, z, w]
const mul = ([a, b, c, d], [e, f, g, h]) => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g], back = ([x, y, z, w]) => [-x, -y, -z, w];
const about = (k, t) => { const s = Math.sin(t / 2); return [k[0] * s, k[1] * s, k[2] * s, Math.cos(t / 2)]; }, spin = (q, v) => { const t = cross(q, v).map(x => 2 * x), u = cross(q, t); return v.map((x, i) => x + q[3] * t[i] + u[i]); };
export const blend = (a, b, k) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -k : k, q = Array.from(a, (v, i) => v * (1 - k) + b[i] * s), l = Math.hypot(...q); return q.map(v => v / l); };
// the rotation that takes the pair of directions (a, b) to (c, d), as exactly as the first of each and as nearly as the second
function frame(a, b, c, d) { const f = (u, v) => { const x = unit(u), z = unit(cross(x, v)), y = cross(z, x); return [x, y, z]; }, A = f(a, b), C = f(c, d), m = (i, j) => C[0][i] * A[0][j] + C[1][i] * A[1][j] + C[2][i] * A[2][j], t = m(0, 0) + m(1, 1) + m(2, 2), q = t > 0 ? [m(2, 1) - m(1, 2), m(0, 2) - m(2, 0), m(1, 0) - m(0, 1), 1 + t] : m(0, 0) > m(1, 1) && m(0, 0) > m(2, 2) ? [1 + m(0, 0) - m(1, 1) - m(2, 2), m(0, 1) + m(1, 0), m(0, 2) + m(2, 0), m(2, 1) - m(1, 2)] : m(1, 1) > m(2, 2) ? [m(0, 1) + m(1, 0), 1 + m(1, 1) - m(0, 0) - m(2, 2), m(1, 2) + m(2, 1), m(0, 2) - m(2, 0)] : [m(0, 2) + m(2, 0), m(1, 2) + m(2, 1), 1 + m(2, 2) - m(0, 0) - m(1, 1), m(1, 0) - m(0, 1)], l = Math.hypot(...q); return q.map(v => v / l); }
/* What is drawn, for a man who shoots with his right hand. Lengths are metres for a man of scale 1 and times are seconds in the clip.
   hips: [time, how high they are]. Where it stops, or before from, the captured height goes on: the jump itself is as it was, and with it everything the game goes by
   air: when he leaves the floor and when he is back. In between, the feet are written as if he were still standing with his hips at the height they had as he left
   back: [time, his pelvis and then his chest tipped forward, his chest turned to his left and bent to his left, in degrees]
   left, right: [time, how far that foot is out to its own side, how high its ankle is and how far in front of his hips, how far its toes point down in degrees]. A flat foot has its ankle at .11
   hold: his arms stay as they are at this moment, until over: [from, to], in which they come down to his sides
   from, time, dur: a clip of its own, made out of that one. time: [time in it, the captured moment his arms and the height of his jump are taken from], dur: how long it is */
const DRAWN = {
  shot: {
    hips: [[0, .975], [.10, .925], [.21, .885], [.30, .925], [.36, 1.0], [.42, 1.10]], down: [[.93, 1.10], [.97, 1.04], [1.06, .935], [1.18, .965], [1.34, .995], [1.54, 1.0]], air: [.42, .955],
    back: [[0, 5, 12, 0, 0], [.20, 16, 26, 0, 0], [.34, 7, 10, 2, 0], [.46, 0, 0, 4, 0], [.64, -2, -3, 6, 0], [.80, 0, 1, 5, 0], [.96, 3, 6, 2, 0], [1.07, 12, 17, 0, 0], [1.30, 4, 7, 0, 0], [1.54, 2, 4, 0, 0]],
    left: [[0, .165, .11, -.02, 0], [.28, .165, .11, -.03, 0], [.36, .165, .135, -.03, 16], [.42, .16, .205, -.04, 46], [.56, .14, .19, -.045, 46], [.78, .145, .165, -.04, 40], [.90, .16, .16, -.02, 30], [.97, .17, .155, 0, 22], [1.03, .17, .11, 0, 0], [1.54, .17, .11, 0, 0]],
    right: [[0, .165, .11, .05, 0], [.28, .165, .11, .04, 0], [.36, .165, .135, .03, 16], [.42, .16, .205, .02, 46], [.56, .14, .195, 0, 46], [.78, .145, .17, 0, 40], [.90, .16, .16, .03, 30], [.97, .17, .155, .05, 22], [1.03, .17, .11, .05, 0], [1.54, .17, .11, .05, 0]],
    hold: .70, over: [.98, 1.40]
  },
  // Right, left and up: a long step, a shorter one that he brakes over, and off that foot
  layup: {
    hips: [[0, .955], [.10, .93], [.20, .95], [.30, .965], [.40, .925], [.50, .92], [.58, 1.0], [.65, 1.14]], down: [[1.30, 1.22], [1.36, 1.06], [1.47, .925], [1.62, .97], [1.78, 1.0]], air: [.65, 1.345],
    back: [[0, 10, 20, 0, 0], [.20, 12, 20, -4, 0], [.40, 8, 15, 5, 0], [.54, 2, 5, 6, 0], [.68, -2, -3, 6, 0], [1.0, 0, 0, 4, 0], [1.30, 4, 7, 0, 0], [1.46, 14, 20, 0, 0], [1.64, 6, 10, 0, 0], [1.78, 2, 4, 0, 0]],
    right: [[0, .10, .25, .30, -5], [.07, .10, .135, .43, -14], [.12, .10, .11, .27, 0], [.21, .10, .11, -.05, 0], [.28, .10, .17, -.32, 38], [.36, .10, .40, -.45, 60], [.47, .10, .47, -.16, 45], [.57, .10, .47, .20, 25], [.66, .11, .46, .28, 30], [.80, .12, .27, .06, 38], [1.12, .13, .25, .03, 35], [1.28, .15, .25, .03, 28], [1.35, .16, .17, .04, 22], [1.42, .17, .11, .05, 0], [1.78, .17, .11, .05, 0]],
    left: [[0, .10, .19, -.38, 45], [.07, .10, .42, -.46, 60], [.18, .10, .46, -.10, 40], [.28, .09, .28, .36, 0], [.36, .09, .135, .49, -14], [.41, .09, .11, .36, 0], [.51, .09, .11, .07, 0], [.59, .09, .135, -.12, 16], [.65, .09, .22, -.24, 46], [.80, .11, .25, -.10, 44], [1.12, .13, .25, -.05, 38], [1.28, .15, .25, -.02, 28], [1.35, .17, .17, -.02, 22], [1.42, .17, .11, -.02, 0], [1.78, .17, .11, -.02, 0]],
    hold: 1.0, over: [1.10, 1.40]
  }
};
// The layup's flight, for one that leaves the floor so many seconds later
const later = (K, by, from) => K.filter(k => k[0] >= from).map(([t, ...v]) => [+(t + by).toFixed(3), ...v]);
{
  const L = DRAWN.layup, copy = (by, dur, more) => ({ from: 'layup', dur, time: [[0, 0], [.60 + by, .60], [dur, dur - by]], down: later(L.down, by, 0), air: L.air.map(t => t + by), hold: L.hold + by, over: L.over.map(t => t + by), ...more });
  // A running jump off two feet. The long left step lowers the hips. The
  // right foot blocks just ahead of it, then both ankles extend together.
  // Keep the layup flight clock so the same swings still meet the rim.
  DRAWN.twoFoot = copy(0, 1.78, {
    hips: [[0, .955], [.10, .93], [.22, .95], [.32, .96], [.42, .88], [.50, .81], [.55, .86], [.60, .99], [.65, 1.14]],
    back: [[0, 10, 20, 0, 0], [.22, 12, 20, -4, 0], [.40, 15, 25, 4, 0], [.49, 18, 28, 3, 0], [.60, 5, 8, 0, 0], [.68, -2, -3, 0, 0], ...later(L.back, 0, .9)],
    left: [...L.left.slice(0, 3), [.30, .12, .30, .24, 6], [.40, .16, .16, .54, -12], [.44, .17, .11, .46, 0], [.53, .18, .11, .10, 0], [.59, .18, .15, -.10, 23], [.65, .16, .22, -.16, 46], [.79, .15, .21, -.07, 40], ...later(L.left, 0, 1.12)],
    right: [...L.right.slice(0, 5), [.35, .13, .36, -.39, 54], [.44, .17, .25, .12, 10], [.49, .19, .115, .30, -4], [.54, .19, .11, .12, 0], [.59, .18, .15, -.06, 23], [.65, .16, .22, -.12, 46], [.79, .15, .21, .01, 40], ...later(L.right, 0, 1.12)]
  });
  // One long step out to the right, with his weight over it, and a longer one back to the left, off which he goes up. How far he goes to each side is in EURO in moves.js, and the feet here stay where they are on the floor while he does
  DRAWN.euro = copy(.36, 2.12, {
    hips: [[0, .945], [.16, .955], [.30, .885], [.42, .855], [.54, .93], [.64, .955], [.74, .885], [.86, .86], [.95, .96], [1.01, 1.14]],
    back: [[0, 10, 18, 0, 0], [.22, 10, 20, -4, -4], [.40, 12, 24, -12, -9], [.56, 8, 18, 2, 0], [.76, 10, 20, 12, 8], [.92, 4, 8, 8, 5], [1.04, -2, -3, 6, 0], ...later(L.back, .36, .9)],
    right: [[0, .12, .30, -.20, 30], [.12, .20, .34, .10, 5], [.24, .36, .19, .33, -12], [.30, .40, .11, .28, 0], [.41, .22, .11, 0, 0], [.52, .14, .15, -.28, 28], [.62, .12, .36, -.42, 55], [.80, .10, .46, -.18, 45], [.93, .10, .47, .20, 25], ...later(L.right, .36, .66)],
    left: [[0, .11, .11, .10, 0], [.10, .10, .15, -.20, 30], [.24, .10, .38, -.42, 58], [.44, .11, .42, -.10, 40], [.58, .28, .30, .22, 5], [.68, .40, .18, .34, -12], [.74, .40, .11, .28, 0], [.86, .22, .11, 0, 0], [.95, .12, .135, -.18, 18], ...later(L.left, .36, .64)]
  });
  // Down from a pump fake and through on the left foot, long and low, with the right one left behind until he goes up
  DRAWN.under = copy(-.05, 1.70, {
    hips: [[0, .95], [.1, .87], [.24, .84], [.38, .85], [.5, .9], [.6, 1.14]],
    back: [[0, 3, 8, 2, 1], [.12, 12, 26, 8, 4], [.3, 16, 32, 14, 8], [.48, 6, 14, 6, -4], [.62, -2, -3, 6, 0], ...later(L.back, -.05, .9)],
    right: [[0, .17, .13, .02, 13], [.08, .16, .11, -.02, 0], [.22, .14, .15, -.36, 30], [.32, .12, .27, -.48, 58], [.42, .11, .45, -.22, 45], [.52, .1, .47, .18, 25], ...later(L.right, -.05, .66)],
    left: [[0, .17, .13, -.1, 12], [.06, .16, .11, -.12, 0], [.14, .1, .22, -.02, 12], [.24, .04, .17, .36, -14], [.32, .03, .11, .4, 0], [.46, .06, .11, .08, 0], [.54, .09, .135, -.1, 16], ...later(L.left, -.05, .64)]
  });
}
const CHEST = [['Spine', .35], ['Spine1', .7], ['Spine2', 1]], ARM = ['Clavicle', 'UpperArm', 'Forearm', 'Hand'], OUT = 7 * R; // how far each foot is turned out
// The new clips, put behind the others with the captured frames their arms begin from. Returns their names
export function graft(j, lib) {
  const N = j.core.length * 4, made = Object.entries(DRAWN).filter(([, D]) => D.from); let o = lib.R.length / 3; const add = made.reduce((n, [, D]) => n + Math.round(D.dur * 60) + 1, 0), Q = new Float32Array(lib.Q.length + add * N), root = new Float32Array(lib.R.length + add * 3); Q.set(lib.Q); root.set(lib.R);
  for (const [name, D] of made) {
    const c = lib.clips[D.from], from = lib.ball[D.from], n = Math.round(D.dur * 60) + 1, ball = lib.ball[name] = new Float32Array(n * 3); lib.clips[name] = { ...c, o, n, dur: (n - 1) / 60 };
    for (let f = 0; f < n; f++) { const at = Math.max(0, Math.min(c.n - 1.001, line(D.time, f / 60) * 60)), a = Math.floor(at), k = at - a; for (let i = 0; i < N; i += 4) { const g = (c.o + a) * N + i, q = blend(lib.Q.slice(g, g + 4), lib.Q.slice(g + N, g + N + 4), k); Q.set(q, (o + f) * N + i); } for (let i = 0; i < 3; i++) { const g = (c.o + a) * 3 + i; root[(o + f) * 3 + i] = lib.R[g] * (1 - k) + lib.R[g + 3] * k; ball[f * 3 + i] = from[a * 3 + i] * (1 - k) + from[a * 3 + 3 + i] * k; } } o += n;
  } lib.Q = Q; lib.R = root; return made.map(([n]) => n);
}
// straight from one key to the next
function line(K, t) { let k = 1; while (k < K.length - 1 && t > K[k][0]) k++; const [a, x] = K[k - 1], [b, y] = K[k]; return x + (y - x) * Math.max(0, Math.min(1, (t - a) / (b - a))); }
/* The man who stood still for the clips held his arms away from him, as if he had something under them, with his palms flat against nothing. A man at ease lets them hang: closer in, the elbows a little less bent,
   the backs of his hands turned forward. In degrees: in and fore, how far his whole arm and then his forearm come in, straight, how much of the bend goes, and turn, how far his palms turn back */
const HANGING = { in: 3.5, fore: 2.5, straight: 3, turn: 28 }, STILL = ['idle', 'idle2'];
export function ease(j, { clips, Q }) {
  const { core, H } = j, N = core.length, bone = n => core.indexOf(n);
  for (const name of STILL) for (let f = clips[name].o; f < clips[name].o + clips[name].n; f++) for (const [s, e] of [['L ', 1], ['R ', -1]]) {
    const [U, F, W] = ['UpperArm', 'Forearm', 'Hand'].map(n => (f * N + bone(s + n)) * 4), q = i => [Q[i], Q[i + 1], Q[i + 2], Q[i + 3]], put = (i, v) => v.forEach((x, k) => { Q[i + k] = x; }), along = (n, m) => sub(H[s + m], H[s + n]);
    const all = about([0, 0, 1], -e * HANGING.in * R), up = mul(all, q(U)), u = unit(spin(up, along('UpperArm', 'Forearm'))), mid = mul(all, q(F)), v = unit(spin(mid, along('Forearm', 'Hand'))), low = mul(about([0, 0, 1], -e * HANGING.fore * R), about(unit(cross(v, u)), HANGING.straight * R)), w = unit(spin(low, v)), turned = mul(about(w, e * HANGING.turn * R), low);
    put(U, up); put(F, mul(about(w, e * HANGING.turn * .35 * R), mul(low, mid))); put(W, mul(turned, mul(all, q(W))));
  }
}
// j: the file the clips come from. Q, R: all rotations and all places of the hips. ball: where the ball is in each clip
export function redraw(j, { clips, Q, R: root, ball }) {
  const { core, H } = j, N = core.length, C = Object.fromEntries(core.map((n, i) => [n, i])), order = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'R Clavicle', 'R UpperArm', 'R Forearm', 'R Hand'], hang = clips.idle.o;
  const at = (f, n) => { const i = (f * N + C[n]) * 4; return [Q[i], Q[i + 1], Q[i + 2], Q[i + 3]]; }, hand = pose => { let p = [0, 0, 0]; for (let i = 1; i < order.length; i++) p = add(p, spin(pose(order[i - 1]), sub(H[order[i]], H[order[i - 1]]))); return p; }; // from his hips to his right hand
  for (const [name, D] of Object.entries(DRAWN)) {
    const c = clips[name], was = Array.from({ length: c.n }, (_, f) => Object.fromEntries(core.map(n => [n, at(c.o + f, n)]))), high = Array.from({ length: c.n }, (_, f) => root[(c.o + f) * 3 + 1]), [up, down] = D.air, last = D.hips.at(-1)[0], first = D.down[0][0];
    const hips = t => { const f = Math.min(c.n - 1.001, t * 60), a = Math.floor(f), y = high[a] + (high[a + 1] - high[a]) * (f - a); return t < last ? curve(D.hips, t, 1) + (y - curve(D.hips, t, 1)) * sm(last - .06, last, t) : t > first ? y + (curve(D.down, t, 1) - y) * sm(first, D.down[1][0], t) : y; }, off = hips(up), on = hips(down);
    for (let f = 0; f < c.n; f++) {
      const t = f / 60, y = hips(t), base = t > up && t < down ? y - (off + (on - off) * (t - up) / (down - up)) : 0, [, pel, chest, turn, bend] = [0, 1, 2, 3, 4].map(i => curve(D.back, t, i) * R), lean = (a, w, b) => mul(about([0, 1, 0], w), mul(about([0, 0, 1], -b), about([1, 0, 0], a))), pose = { Pelvis: lean(pel, turn * .3, bend * .3) };
      for (const [n, k] of CHEST) pose[n] = lean(pel + (chest - pel) * k, turn * (.3 + .7 * k), bend * (.3 + .7 * k)); pose.Neck = lean(chest * .5, turn * .5, 0); pose.Head = lean(chest * .1, 0, 0);
      const g = Math.min(c.n - 1, Math.round(Math.min(t, D.hold) * 60)), rest = sm(D.over[0], D.over[1], t), arms = (q, k) => mul(mul(pose.Spine2, back(k('Spine2'))), k(q)); for (const s of ['L ', 'R ']) for (const b of ARM) { const q = arms(s + b, n => was[g][n]); pose[s + b] = rest ? blend(q, arms(s + b, n => at(hang, n)), rest) : q; }
      for (const [s, K, e] of [['L ', D.left, 1], ['R ', D.right, -1]]) {
        const T = H[s + 'Thigh'], B = H[s + 'Calf'], F = H[s + 'Foot'], to = [e * curve(K, t, 1), Math.max(.105, curve(K, t, 2) + base) - y, curve(K, t, 3)], from = spin(pose.Pelvis, sub(T, H.Pelvis)), v = sub(to, from), l1 = len(sub(B, T)), l2 = len(sub(F, B)), d = Math.min(len(v), (l1 + l2) * .9985), u = unit(v), ahead = [e * Math.sin(OUT * 1.4), 0, 1], k = dot(ahead, u), p = unit(ahead.map((x, i) => x - u[i] * k)), a = Math.acos(Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), knee = u.map((x, i) => (x * Math.cos(a) + p[i] * Math.sin(a)) * l1), shin = u.map((x, i) => x * d - knee[i]);
        const side = cross(u, p).map(x => -x), was = [1, 0, 0]; pose[s + 'Thigh'] = frame(sub(B, T), was, knee, side); pose[s + 'Calf'] = frame(sub(F, B), was, shin, side); const foot = mul(about([0, 1, 0], e * OUT - e * .17), about([1, 0, 0], curve(K, t, 4) * R)); pose[s + 'Foot'] = foot; pose[s + 'Toe0'] = mul(foot, about([1, 0, 0], base > .02 || y > off - .02 ? 0 : -Math.max(0, curve(K, t, 4)) * R * .8)); // his toes stay flat as the heel comes up
      }
      if (ball[name]) { const o = [0, 1, 2].map(i => ball[name][f * 3 + i]), w = was[f], h = hand(n => w[n]), r = [root[(c.o + f) * 3], high[f], root[(c.o + f) * 3 + 2]], held = spin(mul(pose['R Hand'], back(w['R Hand'])), sub(sub(o, r), h)), q = add(held, hand(n => pose[n])); for (const i of [0, 1, 2]) ball[name][f * 3 + i] = q[i] + (i === 1 ? y : 0); }
      core.forEach((n, i) => { for (let q = 0; q < 4; q++) Q[((c.o + f) * N + i) * 4 + q] = pose[n][q]; }); root[(c.o + f) * 3] = root[(c.o + f) * 3 + 2] = 0; root[(c.o + f) * 3 + 1] = y;
    }
  }
}
