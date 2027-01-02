// Live character animation: phase-matched gait blending, action clips, look-at, hand-to-ball IK, twist joints.
// Plain maths only, so the same code runs in the browser and in the headless test games.
import { WOMEN } from '../mode.js';
import { PUSH } from './push.js';
import { clamp, gap, len, len2, len3, sm, wrap } from '../math.js';
import { FOLD, KNEE, shouldered, square, strain, wristed } from './joints.js';
import { around, crowd, joint, offHim, sunk } from './trunk.js';
import { blend, ease, graft, redraw } from './redraw.js';
const D2R = Math.PI / 180, SPLAY = .17; // how far the model's shoes turn out by themselves, in radians
const PROTRACT = .5; // how far a shoulder comes forward, in radians about the breastbone
// He stays square at shuffle speed, then opens his hips to run.
const breakIntoRun = sp => sm(2.9, 3.9, sp);
const isShot = name => name === 'shot' || name === 'shot~';
const GATHER = .11; // time for a moving shooter to square up and bring his guide hand to a low bounce
const REST = new Set(['idle', 'idle2', 'idle2~']); // the clips he stands about in
const HOIST = 26 * D2R, INWARD = .03, RAISED = [0, 1.40]; // how far a collarbone slopes up from the breastbone to the shoulder with the arm straight up, how much nearer the neck that takes the joint, in metres, and how high the upper arm is, in radians over level, when that begins and when it is all done
const JUMP = .4, CUT = 1.6, FLING = 11; // a drawn path that moves this far aside in one frame, in metres, is another path, and he has to get there, but further than CUT he has been put somewhere else; how fast he sends a hand anywhere, in metres a second
const SCUFF = .022, LOW = .06, SURGE = 190, WHIRL = 12, SWEEP = 4; // how low a hand swings by itself; how quickly it picks up that speed, in metres a second, each second; and the most a joint, in radians a second, and a hand, in metres a second, keep of the speed they had when another movement takes over
const HEAVE = 2.5; // most hip speed carried into another clip, in metres a second at the reference height
const ASIDE = 4; // how fast a leg gets out of the way of the other, in radians a second
const SWING = 22, HALF = 2.2; // how fast an elbow gets out of the way, in radians a second; from how much of a turn, in radians, he thinks about which way to go round
const TURNED = 16, EASE = 4, GRIP_EASE = 5, FLOW = 2, SENT = .9, HEADWAY = .05; // a shoulder that has been stopped goes round to where it is wanted at TURNED radians a second. An elbow or a hand moves by EASE (GRIP_EASE while holding the ball) metres a second more than was asked for, and no more than FLOW of what was, unless the hand is all but there (SENT). HEADWAY: the least it has to get on, as a part of that
const UNWRAP = 12; // wrist rotation as the fingers leave the rim, in radians a second
const ROLL = 24, GRIPPED = 32, KNEEL = 20; // how fast a wrist turns against the forearm, with nothing in the hand and with the ball in it, and a thigh about its own length, in radians a second
const SOFT = .08; // how near to straight a knee starts to slow down, in radians
const FOREARMS = .055; // how close the middles of two crossed forearms come, in metres
const sub = (a, b) => a.map((v, k) => v - b[k]);
const SHINS = [.080, .095]; // how close the middle of one shin comes to the other, and to the other knee and the thigh above it, in metres
// from the nearest place on the line c-d to the nearest on a-b, and that place
function nearest(a, b, c, d) {
  const u = b.map((v, i) => v - a[i]), v = d.map((x, i) => x - c[i]), w = a.map((x, i) => x - c[i]), A = dt3(u, u), B = dt3(u, v), D = dt3(v, v), E = dt3(u, w), F = dt3(v, w), den = A * D - B * B; let s = den > 1e-9 ? clamp((B * F - D * E) / den, 0, 1) : 0; const t = clamp((B * s + F) / D, 0, 1); s = clamp((B * t - E) / A, 0, 1); const p = a.map((x, i) => x + u[i] * s); return [p.map((x, i) => x - c[i] - v[i] * t), p];
}
// The skin round a shoulder belongs partly to the collarbone and partly to the arm. With the arm up the two are turned so far from each other that the skin between them caves in, just where a real shoulder bunches up.
// BUNCHED: how high the arm points, as a share of straight up, when that begins and when it is over. The bones leave its root broad one way and flat the other then, 8 cm where a hanging arm has 18, so FULLER is how much thicker it gets across the flat way, and how far it moves that way, in metres; HOLLOW: how far round from the top of the arm, towards the front, that way is, in radians; LESS: the share of it further down the arm. The skin under the strap of his shirt is at that end, so it moves the other way a little
const BUNCHED = [.05, .75], HOLLOW = .6, LESS = .3, FULLER = [.70, -.008];
function fuller(u) { const y = nz(V().map((_, k) => (k === 1 ? 1 : 0) - u[k] * u[1])), a = y.map((v, k) => Math.sin(HOLLOW) * ((k === 2 ? 1 : 0) - u[k] * u[2]) + Math.cos(HOLLOW) * v); return [Float32Array.from({ length: 9 }, (_, i) => a[i / 3 | 0] * a[i % 3] * FULLER[0]), a.map(v => v * FULLER[1])]; }
export const RIM_GRIP = [.030, .100]; // where a bar lies in a hand that hangs from it
// Clearance at the pads as the ball rolls off the hand, thumb first.
const PEEL = [.015, .001, 0, .006, .012];
const BALL = .12; // how big the ball is, from its middle
const CLEAR = .16; // how near its middle a wrist comes
const ROUND = .018, RING = .2376; // from the middle of the rim's steel to the middle of a finger on it, and the radius of the ring, in metres
export function unpack(b64, shape) { const T = { int16: Int16Array, uint16: Uint16Array, uint8: Uint8Array, int8: Int8Array, float32: Float32Array }, s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new T[shape[0]](a.buffer); }
// ---- small vector / matrix kit (row-major 3x3 in Float32Array, offset o)
const V = () => new Float32Array(3), M3 = () => new Float32Array(9);
const nz = v => { const l = 1 / Math.max(1e-9, len3(v[0], v[1], v[2])); v[0] *= l; v[1] *= l; v[2] *= l; return v; }, cr = (a, b, o) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; }, dt3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mv = (m, i, v, o) => { const x = v[0], y = v[1], z = v[2]; o[0] = m[i] * x + m[i + 1] * y + m[i + 2] * z; o[1] = m[i + 3] * x + m[i + 4] * y + m[i + 5] * z; o[2] = m[i + 6] * x + m[i + 7] * y + m[i + 8] * z; return o; };
// o may be a or b, so all of both is read before anything is written
const mm = (a, ai, b, bi, o, oi) => {
  const b0 = b[bi], b1 = b[bi + 1], b2 = b[bi + 2], b3 = b[bi + 3], b4 = b[bi + 4], b5 = b[bi + 5], b6 = b[bi + 6], b7 = b[bi + 7], b8 = b[bi + 8], x0 = a[ai], y0 = a[ai + 1], z0 = a[ai + 2], x1 = a[ai + 3], y1 = a[ai + 4], z1 = a[ai + 5], x2 = a[ai + 6], y2 = a[ai + 7], z2 = a[ai + 8];
  o[oi] = x0 * b0 + y0 * b3 + z0 * b6; o[oi + 1] = x0 * b1 + y0 * b4 + z0 * b7; o[oi + 2] = x0 * b2 + y0 * b5 + z0 * b8; o[oi + 3] = x1 * b0 + y1 * b3 + z1 * b6; o[oi + 4] = x1 * b1 + y1 * b4 + z1 * b7; o[oi + 5] = x1 * b2 + y1 * b5 + z1 * b8; o[oi + 6] = x2 * b0 + y2 * b3 + z2 * b6; o[oi + 7] = x2 * b1 + y2 * b4 + z2 * b7; o[oi + 8] = x2 * b2 + y2 * b5 + z2 * b8;
};
const mT = (a, ai, o) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[ai + j * 3 + i]; return o; };
const q2m = (q, i, m, o) => { const x = q[i], y = q[i + 1], z = q[i + 2], w = q[i + 3]; m[o] = 1 - 2 * (y * y + z * z); m[o + 1] = 2 * (x * y - z * w); m[o + 2] = 2 * (x * z + y * w); m[o + 3] = 2 * (x * y + z * w); m[o + 4] = 1 - 2 * (x * x + z * z); m[o + 5] = 2 * (y * z - x * w); m[o + 6] = 2 * (x * z - y * w); m[o + 7] = 2 * (y * z + x * w); m[o + 8] = 1 - 2 * (x * x + y * y); };
const axm = (a, t, m) => { const c = Math.cos(t), s = Math.sin(t), k = 1 - c, x = a[0], y = a[1], z = a[2]; m[0] = c + x * x * k; m[1] = x * y * k - z * s; m[2] = x * z * k + y * s; m[3] = y * x * k + z * s; m[4] = c + y * y * k; m[5] = y * z * k - x * s; m[6] = z * x * k - y * s; m[7] = z * y * k + x * s; m[8] = c + z * z * k; return m; };
const fr = (a, b, m) => { nz(a); const d = dt3(a, b), t = fr.t, u = fr.u; t[0] = b[0] - a[0] * d; t[1] = b[1] - a[1] * d; t[2] = b[2] - a[2] * d; nz(t); cr(a, t, u); for (let i = 0; i < 3; i++) { m[i * 3] = a[i]; m[i * 3 + 1] = t[i]; m[i * 3 + 2] = u[i]; } return m; }; fr.t = V(); fr.u = V();
const between = (a, b, m) => { const x = cr(a, b, between.t), s = len3(x[0], x[1], x[2]), c = dt3(a, b); if (s < 1e-6) { m.fill(0); m[0] = m[4] = m[8] = 1; return m; } x[0] /= s; x[1] /= s; x[2] /= s; return axm(x, Math.atan2(s, c), m); }; between.t = V();
const melt = (w, t) => (1 + w * t) * Math.exp(-w * t); // what is left after t seconds of something that eases away: 1, then slowly less, then nothing
const glide = (w, t) => t * Math.exp(-w * t); // the same for the speed it had as it began: what that adds, for each unit of speed
// Takes o[k] to `to`, gathering speed first instead of setting off at full tilt, and without going past it: a spring that is damped just enough. It takes as long about it, on average, as easing off at the rate r would. o.going[k]: how fast it goes.
// close: he only eases off, as for a dribble, whose way is drawn and smooth already: he would be late for the ball
function follow(o, k, to, r, dt, close = false, speed = o.going) { if (close) { const by = (to - o[k]) * (1 - Math.exp(-r * dt)); o[k] += by; if (dt > 0) speed[k] = by / dt; return; } const w = 2 * r, x = o[k] - to, v = speed[k], e = Math.exp(-w * dt), q = (v + w * x) * dt; speed[k] = (v - w * q) * e; o[k] = to + (x + q) * e; }
// The turn d as a vector: about which line, and as long as it is wide, in radians
function turnOf(ax, ay, az, aw, out, o) { const g = aw < 0 ? -1 : 1, l = len3(ax, ay, az), k = l > 1e-6 ? g * 2 * Math.atan2(l, Math.abs(aw)) / l : 2 * g; out[o] = ax * k; out[o + 1] = ay * k; out[o + 2] = az * k; }
export const kit = { V, M3, nz, mv, mm, mT, q2m, axm, fr };

export class MoveLib {
  constructor(j) {
    this.clips = { ...j.clips }; const D = {}; for (const k in j.data) D[k] = unpack(j.data[k], j.shape[k]); this.Q = new Float32Array(D.q.length); for (let i = 0; i < D.q.length; i++) this.Q[i] = D.q[i] / 32767; this.R = D.r; this.ball = {}; for (const k in D) if (k.endsWith('Ball')) this.ball[k.slice(0, -4)] = D[k]; for (const k in this.clips) this.clips[k].dr = /^d[bl][ABM]$/.test(k); this.fing = D.fing; this.fist(j); this.wrap(j); this.point(j); this.shapes(j); const more = [...this.extend(j), ...graft(j, this)]; ease(j, this); redraw(j, this); this.mirror(j, [...more, 'ready', 'holdB', 'idle2', 'dribA', 'dribB', 'dbA', 'dbB', 'dlA', 'dlB', 'dbM', 'stance', 'fake', 'fake2', 'pivot', 'layup', 'shot']);
    this.core = j.core; const C = this.C = Object.fromEntries(j.core.map((n, i) => [n, i])); this.n = j.core.length; this.H = j.H; const P = this.par = j.core.map(n => { let p = j.par[n]; return p ? C[p] : -1; });
    this.off = new Float32Array(this.n * 3); j.core.forEach((n, i) => { if (P[i] >= 0) for (let k = 0; k < 3; k++) this.off[i * 3 + k] = j.H[n][k] - j.H[j.core[P[i]]][k]; }); this.upper = j.core.map(n => /Clavicle|UpperArm|Forearm|Hand|Neck|Head|Spine2/.test(n) ? 1 : n === 'Spine1' ? .7 : n === 'Spine' ? .35 : 0); { const m = L => j.core.map(n => { const o = n[1] === ' ' ? (n[0] === 'L') === L : null; return o === true ? 1 : o === false ? .12 : /Spine2/.test(n) ? .50 : /Spine1/.test(n) ? .32 : /Spine/.test(n) ? .15 : /Neck|Head/.test(n) ? .25 : 0; }); this.dmL = m(true); this.dmR = m(false); } this.order = []; const add = i => { this.order.push(i); P.forEach((p, k) => p === i && add(k)); }; add(C.Pelvis);
    this.hipOff = [0, 1, 2].map(k => (j.H['L Thigh'][k] + j.H['R Thigh'][k]) / 2 - j.H.Pelvis[k]); this.stand = (j.H['L Thigh'][1] + j.H['R Thigh'][1]) / 2;
    const F = ['0', '01', '02', '1', '11', '12', '2', '21', '22', '3', '31', '32', '4', '41', '42'];
    this.bones = j.bones.map(n => { const o = { n, H: j.H[n] }; if (n in C) return { ...o, k: 0, c: C[n] }; const m = /^([LR]) (.*)$/.exec(n); if (m && m[2].startsWith('Finger')) return { ...o, k: 1, s: m[1] === 'L' ? 0 : 1, f: F.indexOf(m[2].slice(6)) }; if (m && /^ForeTwist/.test(m[2])) return { ...o, k: 2, s: m[1] === 'L' ? 0 : 1, r: { ForeTwist: 1 / 3, ForeTwist2: 2 / 3, ForeTwist3: .96 }[m[2]] }; if (m && /^ArmRoot/.test(m[2])) return { ...o, k: 3, s: m[1] === 'L' ? 0 : 1, r: m[2] === 'ArmRoot' ? 1 : .5 }; return { ...o, k: 4, eye: /^[LR]Eye$/.test(n) }; });
    this.fpar = F.map((f, i) => i % 3 ? i - 1 : -1); this.fH = ['L', 'R'].map(s => F.map(f => j.H[`${s} Finger${f}`])); this.arm = ['L', 'R'].map(s => { const a = j.arm[s], T = (x, y) => { const m = M3(); fr(new Float32Array(x), new Float32Array(y), m); return mT(m, 0, M3()); }; return { u: a.u, f: a.f, h: a.h, hd: a.hd, pn: a.pn, Ru: T(a.u, a.h), Rf: T(a.f, a.h), Rh: T(a.hd, a.pn), full: fuller(a.u), c: C[`${s} Clavicle`], U: C[`${s} UpperArm`], F: C[`${s} Forearm`], Ha: C[`${s} Hand`], l1: len([0, 1, 2].map(k => j.H[`${s} Forearm`][k] - j.H[`${s} UpperArm`][k])), l2: len([0, 1, 2].map(k => j.H[`${s} Hand`][k] - j.H[`${s} Forearm`][k])) }; });
  }
  // a loose fist: each joint folds toward the palm
  fist(j) { this.hookQ = new Float32Array(120); for (let s = 0; s < 2; s++) { const S = s ? 'R' : 'L', a = j.arm[S], hd = a.hd, pn = a.pn, ax = [hd[1] * pn[2] - hd[2] * pn[1], hd[2] * pn[0] - hd[0] * pn[2], hd[0] * pn[1] - hd[1] * pn[0]], l = len(ax); for (let i = 0; i < 15; i++) { const o = (s * 15 + i) * 4; if (i < 3) { for (let k = 0; k < 4; k++) this.hookQ[o + k] = this.fing[o + k]; continue; } const f = Math.floor(i / 3), t = [62, 148, 188][i % 3] + (f - 2.5) * 5, h = t * D2R / 2, n = Math.sin(h) / l; this.hookQ[o] = ax[0] * n; this.hookQ[o + 1] = ax[1] * n; this.hookQ[o + 2] = ax[2] * n; this.hookQ[o + 3] = Math.cos(h); } } }
  // Fingers over a bar such as the rim, and round it. The bar lies across the palm, RIM_GRIP from the wrist: [out of the palm, along the fingers] for a man
  // of scale 1. Every finger starts from its own knuckle, so each is laid against the bar by itself: a bone leaves its joint along the line that just clears the far side.
  wrap(j) {
    this.rimAngles = [[], []]; this.palms = []; const [out, along] = RIM_GRIP, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (let s = 0; s < 2; s++) {
      const S = s ? 'R' : 'L', hd = nz(Array.from(j.arm[S].hd)), pn = square(j.arm[S].pn, hd), ax = cr(hd, pn, [0, 0, 0]), w = j.H[S + ' Hand'], at = n => { const v = j.H[`${S} Finger${n}`].map((x, k) => x - w[k]); return [dot(v, hd), dot(v, pn), dot(v, ax)]; };
      this.palms.push({ hd, pn, ax });
      for (let f = 1; f < 5; f++) {
        const J = ['', '1', '2'].map(k => at(f + k)), by = out + J[0][2] ** 2 / (2 * RING); let [x, y] = J[0], was = 0; // by: the ring curves away from the fingers at the edges of the hand
        for (let k = 0; k < 3; k++) {
          const m = Math.min(k, 1), dx = J[m + 1][0] - J[m][0], dy = J[m + 1][1] - J[m][1], rest = Math.atan2(dy, dx), l = len2(dx, dy), D = len2(along - x, by - y); let to = Math.atan2(by - y, along - x); if (to < -.5) to += 2 * Math.PI;
          to = clamp(to - Math.asin(Math.min(1, ROUND / D)), was, was + 1.75); was = to; x += l * Math.cos(to); y += l * Math.sin(to);
          this.rimAngles[s][f * 3 + k] = to - rest;
        }
      }
    }
  }
  // The index finger straight and the others curled, to spin a ball on. tip: where its end is, from the wrist: [along the fingers, out of the palm, across], for a man of scale 1.
  point(j) {
    this.tipQ = Float32Array.from(this.hookQ); this.tip = []; const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (let s = 0; s < 2; s++) {
      const S = s ? 'R' : 'L', hd = nz(Array.from(j.arm[S].hd)), pn = square(j.arm[S].pn, hd), ax = cr(hd, pn, [0, 0, 0]), w = j.H[S + ' Hand'], at = n => { const v = j.H[`${S} Finger${n}`].map((x, k) => x - w[k]); return [dot(v, hd), dot(v, pn), dot(v, ax)]; }, J = ['1', '11', '12'].map(at), p = [...J[0]];
      for (let k = 0; k < 3; k++) { const m = Math.min(k, 1), d = J[m + 1].map((v, i) => v - J[m][i]), h = -Math.atan2(d[1], d[0]) / 2, l = len2(d[0], d[1]) * (k < 2 ? 1 : .85), n = Math.sin(h), o = (s * 15 + 3 + k) * 4; for (let q = 0; q < 3; q++) this.tipQ[o + q] = ax[q] * n; this.tipQ[o + 3] = Math.cos(h); p[0] += l; p[2] += k < 2 ? d[2] : d[2] * .85; } this.tip.push(p);
    }
  }
  // Hand shapes for celebrations, in shapeQ by name. three: the sign for a three, the tip of the thumb on the tip of the index finger and the others straight and a little apart. fist: closed tight, with the thumb across the fingers.
  // rest: a hand that hangs with nothing to do, half closed, the more so toward the little finger, with the thumb lying in front of it.
  // ring: the middle of that ring of thumb and finger, from the wrist: [along the fingers, out of the palm, across], for a man of scale 1.
  shapes(j) {
    this.shapeQ = { three: this.fing.slice(0, 120), fist: Float32Array.from(this.hookQ), rest: this.fing.slice(0, 120) }; this.ring = []; const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = len(v) || 1; return v.map(x => x / l); };
    for (let s = 0; s < 2; s++) {
      const S = s ? 'R' : 'L', hd = nz(Array.from(j.arm[S].hd)), pn = square(j.arm[S].pn, hd), ax = cr(hd, pn, [0, 0, 0]), w = j.H[S + ' Hand'], at = n => { const v = j.H[`${S} Finger${n}`].map((x, k) => x - w[k]); return [dot(v, hd), dot(v, pn), dot(v, ax)]; }, joints = f => (f ? [`${f}`, `${f}1`, `${f}2`] : ['0', '01', '02']).map(at);
      const put = (Q, f, k, from, to) => { const m = [0, 1, 2].map(q => hd[q] * from[0] + pn[q] * from[1] + ax[q] * from[2]), n = [0, 1, 2].map(q => hd[q] * to[0] + pn[q] * to[1] + ax[q] * to[2]), a = unit(m), b = unit(n), x = cr(a, b, [0, 0, 0]), c = Math.sqrt(Math.max(0, (1 + dot(a, b)) / 2)), o = (s * 15 + f * 3 + k) * 4; for (let q = 0; q < 3; q++) Q[o + q] = x[q] / (2 * c || 1); Q[o + 3] = c; };
      // lays finger f along the angles given, in degrees toward the palm, and out to the side by so much; returns where its joints and its tip come to
      const lay = (Q, f, bend, out = 0) => { const J = joints(f); let p = J[0]; const l = [p]; for (let k = 0; k < 3; k++) { const m = Math.min(k, 1), d = sub(J[m + 1], J[m]), long = len(d) * (k < 2 ? 1 : .85), t = bend[k] * D2R, to = unit([Math.cos(t), Math.sin(t), out]); put(Q, f, k, d, to); p = p.map((v, q) => v + to[q] * long); l.push(p); } return l; };
      // the thumb goes to the place `to` in an even curve that bulges toward `by`
      const thumb = (Q, to, by) => { const J = joints(0), L = [len(sub(J[1], J[0])), len(sub(J[2], J[1])), len(sub(J[2], J[1])) * .85], way = sub(to, J[0]), D = len(way), u = unit(way), b = unit(sub(by, u.map(v => v * dot(by, u)))); let t = 0; const reach = t => L[0] * Math.cos(t) + L[1] + L[2] * Math.cos(t); while (t < 1.2 && reach(t) > D) t += .01; for (const [k, a] of [[0, t], [1, 0], [2, -t]]) put(Q, 0, k, sub(J[Math.min(k, 1) + 1], J[Math.min(k, 1)]), u.map((v, q) => v * Math.cos(a) + b[q] * Math.sin(a))); };
      const T = this.shapeQ.three, F = this.shapeQ.fist, side = Math.sign(at('1')[2] - at('4')[2]); const I = lay(T, 1, [34, 88, 122], .10 * side); lay(T, 2, [4, 9, 12], .03 * side); lay(T, 3, [2, 7, 10], -.10 * side); lay(T, 4, [0, 6, 9], -.24 * side);
      const pad = I[3].map((v, q) => v + [-.010, .009, 0][q]); thumb(T, pad, [-.2, 1, 0]); this.ring.push([0, 1, 2].map(q => (I[0][q] + I[2][q] + pad[q] + joints(0)[1][q]) / 4));
      for (let f = 1; f < 5; f++) lay(F, f, [72, 158, 208], 0); const M = joints(2); thumb(F, [M[0][0] + .012, M[0][1] + .062, (joints(1)[0][2] + M[0][2]) / 2], [.2, 1, side * .4]);
      const E = this.shapeQ.rest; for (let f = 1; f < 5; f++) lay(E, f, [18 + 5 * f, 48 + 7 * f, 66 + 8 * f], (2.4 - f) * .035 * side); const N = joints(1); thumb(E, [N[0][0] + .006, N[0][1] + .040, N[0][2] + .012 * side], [.1, .3, side]);
    }
  }
  // the clips in moves.json, each with its own data
  extend(j) { const N = Object.entries(j.moves || {}); if (!N.length) return []; const Q = [this.Q], R = [this.R]; let o = this.R.length / 3; for (const [n, { q, r, ball, ...c }] of N) { this.clips[n] = { ...c, o }; Q.push(Float32Array.from(unpack(q, ['int16']), v => v / 32767)); R.push(unpack(r, ['float32'])); if (ball) this.ball[n] = unpack(ball, ['float32']); o += c.n; } const join = l => { const a = new Float32Array(l.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of l) { a.set(x, i); i += x.length; } return a; }; this.Q = join(Q); this.R = join(R); return N.map(([n]) => n); }
  // left-handed versions: swap the sides and reflect every rotation
  mirror(j, names) { const N = j.core.length, sw = j.core.map(n => { const m = /^([LR]) (.*)$/.exec(n); return m ? j.core.indexOf((m[1] === 'L' ? 'R ' : 'L ') + m[2]) : j.core.indexOf(n); }); let o = this.Q.length / N / 4, add = 0; for (const n of names) add += this.clips[n].n; const Q = new Float32Array(this.Q.length + add * N * 4), R = new Float32Array(this.R.length + add * 3); Q.set(this.Q); R.set(this.R);
    for (const n of names) { const c = this.clips[n]; for (let f = 0; f < c.n; f++) { for (let i = 0; i < N; i++) { const a = ((c.o + f) * N + sw[i]) * 4, b = ((o + f) * N + i) * 4; Q[b] = Q[a]; Q[b + 1] = -Q[a + 1]; Q[b + 2] = -Q[a + 2]; Q[b + 3] = Q[a + 3]; } R[(o + f) * 3] = -R[(c.o + f) * 3]; R[(o + f) * 3 + 1] = R[(c.o + f) * 3 + 1]; R[(o + f) * 3 + 2] = R[(c.o + f) * 3 + 2]; } this.clips[n + '~'] = { ...c, o, ...(c.hold ? { hold: c.hold.map(([h, a, b]) => [h === 'L' ? 'R' : 'L', a, b]) } : {}) }; if (this.ball[n]) this.ball[n + '~'] = this.ball[n].map((v, i) => i % 3 ? v : -v); o += c.n; } this.Q = Q; this.R = R; }
  // add clip pose (time in seconds, or phase 0..1 for loops) with weight w into accumulator
  add(acc, name, t, w, phase) { if (w <= 1e-4) return; const c = this.clips[name]; let f = phase ? t * c.n : c.loop ? (t / c.dur % 1) * c.n : clamp(t / c.dur, 0, 1) * (c.n - 1); let a = Math.floor(f), k = f - a, b = a + 1; if (c.loop) { a %= c.n; b %= c.n; } else b = Math.min(b, c.n - 1); const Q = this.Q, N = this.n, q = acc.q, A = (c.o + a) * N * 4, B = (c.o + b) * N * 4; const h = 1 - k, R4 = Math.fround; for (let p = 0; p < N * 4; p += 4) { const x = A + p, y = B + p, a0 = Q[x], a1 = Q[x + 1], a2 = Q[x + 2], a3 = Q[x + 3], b0 = Q[y], b1 = Q[y + 1], b2 = Q[y + 2], b3 = Q[y + 3], s = a0 * b0 + a1 * b1 + a2 * b2 + a3 * b3 < 0 ? -k : k, e0 = R4(a0 * h + b0 * s), e1 = R4(a1 * h + b1 * s), e2 = R4(a2 * h + b2 * s), e3 = R4(a3 * h + b3 * s), q0 = q[p], q1 = q[p + 1], q2 = q[p + 2], q3 = q[p + 3], v = e0 * q0 + e1 * q1 + e2 * q2 + e3 * q3 < 0 ? -w : w; q[p] = q0 + e0 * v; q[p + 1] = q1 + e1 * v; q[p + 2] = q2 + e2 * v; q[p + 3] = q3 + e3 * v; } for (let j = 0; j < 3; j++) acc.r[j] += (this.R[(c.o + a) * 3 + j] * (1 - k) + this.R[(c.o + b) * 3 + j] * k) * w; acc.w += w; }
  shotTable(clip = 'shot') { const all = this.st || (this.st = {}); if (all[clip]) return all[clip]; const N = this.clips[clip].n, R = new Rig(this, 1, null), T = [], C = this.C, bn = n => { const i = C[n] * 3; return [0, 1, 2].map(k => R.P[i + k]); }, dr = (n, a) => { const i = C[n] * 9; return [0, 1, 2].map(k => R.G[i + k * 3] * a[0] + R.G[i + k * 3 + 1] * a[1] + R.G[i + k * 3 + 2] * a[2]); }, o = [0, 0, 0], q = [0, 0, 0], sb = (a, b) => a.map((v, i) => v - b[i]); R.plain = true; // as captured
    for (let f = 0; f < N; f++) { const t = f / 60; R.update({ x: 0, z: 0, yaw: 0, vf: 0, vl: 0, mode: 'idle', act: { name: clip, t, fade: .001 }, lift: 0 }, 1 / 60); this.ballAt(clip, t, o); this.root(clip, t, q); const L = bn('L UpperArm'), S = bn('R UpperArm'), M = L.map((v, i) => (v + S[i]) / 2), B = [o[0] - q[0], o[1], o[2] - q[2]], H = bn('R Hand'), G = bn('L Hand'); T.push([...M, bn('Pelvis')[1], ...sb(S, M), ...sb(H, M), ...sb(bn('R Forearm'), S), ...dr('R Hand', this.arm[1].hd), ...dr('R Hand', this.arm[1].pn), ...sb(G, B), ...dr('L Hand', this.arm[0].hd), ...dr('L Hand', this.arm[0].pn), ...sb(B, M)]); } return all[clip] = T; }
  shotRow(t, o, clip) { const T = this.shotTable(clip), f = clamp(t * 60, 0, T.length - 1.001), a = f | 0, k = f - a; for (let i = 0; i < T[0].length; i++) o[i] = T[a][i] * (1 - k) + T[a + 1][i] * k; return o; }
  root(name, t, o) { const c = this.clips[name], f = clamp(t / c.dur, 0, 1) * (c.n - 1), a = Math.floor(f), b = Math.min(a + 1, c.n - 1), k = f - a; for (let j = 0; j < 3; j++) o[j] = this.R[(c.o + a) * 3 + j] * (1 - k) + this.R[(c.o + b) * 3 + j] * k; return o; }
  // which way the hips face in a clip, in radians to his left
  facing(name, t) { const c = this.clips[name], f = clamp(t / c.dur, 0, 1) * (c.n - 1), a = Math.floor(f), b = Math.min(a + 1, c.n - 1), m = this.fm || (this.fm = M3()), at = i => { q2m(this.Q, ((c.o + i) * this.n + this.C.Pelvis) * 4, m, 0); return Math.atan2(m[2], m[8]); }, A = at(a); return wrap(A + wrap(at(b) - A) * (f - a)); }
  // which way a hand points in a clip: f along the fingers, n out of the palm
  grip(name, t, i) {
    // Match the fractional frame and shortest rotation used by add().
    const c = this.clips[name], A = this.arm[i], f = clamp(t / c.dur, 0, 1) * (c.n - 1);
    const at = j => { const o = ((c.o + j) * this.n + A.Ha) * 4; return this.Q.subarray(o, o + 4); };
    const j = Math.floor(f), q = blend(at(j), at(Math.min(j + 1, c.n - 1)), f - j);
    const m = M3(); q2m(q, 0, m, 0);
    return { f: Array.from(mv(m, 0, A.hd, V())), n: Array.from(mv(m, 0, A.pn, V())) };
  }
  ballAt(name, t, o) { const c = this.clips[name], B = this.ball[name], f = clamp(t / c.dur, 0, 1) * (c.n - 1), a = Math.floor(f), b = Math.min(a + 1, c.n - 1), k = f - a; for (let j = 0; j < 3; j++) o[j] = B[a * 3 + j] * (1 - k) + B[b * 3 + j] * k; return o; }
}

// how much of an arched back each joint takes, and how thick he is in front of each joint that can touch the floor, in metres
const ARCH = [['Spine', .4], ['Spine1', .75], ['Spine2', 1], ['Neck', 1], ['Head', 1], ['L Clavicle', 1], ['R Clavicle', 1], ['L UpperArm', 1], ['R UpperArm', 1], ['L Forearm', 1], ['R Forearm', 1], ['L Hand', 1], ['R Hand', 1]], LIES = [['Pelvis', .115], ['Spine1', .13], ['Spine2', .15], ['Head', .10], ['L Calf', .062], ['R Calf', .062], ['L UpperArm', .06], ['R UpperArm', .06]];
// how much each joint takes of the shoulders squared to the target, a trunk pitched forward, a chest twisted and a lean from contact
const both = (n, k) => [['L ' + n, k], ['R ' + n, k]], arms = k => [...both('UpperArm', k), ...both('Forearm', k), ...both('Hand', k)];
const SQUARED = [['Pelvis', .55], ['Spine', .75], ['Spine1', .9], ['Spine2', .96], ['Neck', .8], ...both('Clavicle', .96)], PITCHED = [['Spine', .4], ['Spine1', .75], ['Spine2', 1], ['Neck', .8], ['Head', .45], ...both('Clavicle', 1), ...arms(.7)];
const TWISTED = [['Pelvis', .15], ['Spine', .4], ['Spine1', .7], ['Spine2', 1], ['Neck', .7], ['Head', .4], ...both('Clavicle', 1), ...arms(1)], JOLTED = [['Pelvis', .28], ['Spine', .5], ['Spine1', .8], ['Spine2', 1], ['Neck', .75], ['Head', .5], ...both('Clavicle', 1), ...arms(.8)];
const TALL = .38; // how far a man who has straightened up still leans forward, in radians
const joined = (to, l1, l2) => { const o = [0, 0, 0], f = to.slice(0, 3), w = to.slice(3); joint(o, f, w, l1, l2, Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(FOLD))); for (let k = 0; k < 3; k++) to[k + 3] = w[k]; return f; }; // an elbow and a wrist, both from the shoulder, as far apart as the bones are long
export class Rig {
  constructor(lib, scale = 1, build = null) {
    this.L = lib; this.s = scale; this.declare(); const n = lib.n; this.go = [0, 0]; this.going = { lean: 0, tws: 0, bw: 0, sk: 0, gw: 0, gz: 0, hips: 0, shr: 0, rnd: 0, tal: 0, look: [0, 0], nod: [0, 0, 0] }; this.drawn = [null, null]; this.eye = [0, 0]; this.shape(build); this.acc = { q: new Float32Array(n * 4), r: V(), w: 0 }; this.old = null; this.G = new Float32Array(n * 9); this.P = new Float32Array(n * 3); this.phase = Math.random(); this.bm = null; this.idleT = Math.random() * 4; this.F = new Float32Array(2 * 15 * 9); this.wm = 0; this.lean = this.free = 0; /* free: the same without what another man's body does to it, for the game to go by */ this.side = 0; this.ik = [0, 0]; this.hsv = [0, 0]; this.gr = [0, 0]; this.hw = [0, 0]; this.pt = [0, 0]; this.sh = [{ three: 0, fist: 0, rest: 0, tight: 0 }, { three: 0, fist: 0, rest: 0, tight: 0 }]; this.cw = [0, 0]; this.cb = [V(), V()]; this.ball = null; this.aside = [0, 0]; this.cj = V(); this.cc = V(); this.cd = V(); this.cv = V(); this.cx = V(); this.cz = M3(); this.nod = [0, 0, 0]; this.fw = [0, 0]; this.look = [0, 0]; this.gw = 0; this.gn = null; this.gt = 0; this.w = { stroll: 0, walk2: 0, jog2: 0, walk: 0, jog: 0, run: 0, back: 0, left: 0, right: 0 }; this.sp = 0; this.stW = { idle: 1, ready: 0, stance: 0 }; this.aw = 0; this.act = null; this.yaw = 0; this.x = 0; this.z = 0; this.y = 0; this.hp = [V(), V()]; this.pole = [V(), V()]; this.sl = [null, null];
  }
  // Everything that only gets a value once it is needed. Named here, or each man would come by these in an order of his own, and a browser that finds ten kinds of rig instead of one reads all of them the slow way.
  // A new one works without being in the list, but belongs in it. test/shapes.js checks
  declare() {
    this.pivot = this.takeoff = this.jab = this.pump = this.shuffle = this.parts = this.limbs = this.dt = this.yaw0 = this.lag = this.ahead = this.hips = this.pyaw = this.yr = this.dip = this.dw = this.dm = this.dph = this.kept = this.jumped = this.kin = this.kin2 = this.kt = this.melts = this.turn = this.tl = this.gup = this.sq = this.tws = this.bw = this.shr = this.rnd = this.rise = this.br = this.bz = this.bm0 = this.b = this.hsm = undefined;
    this.ra = this.apart = this.ft = this.ftOn = this.sx = this.sz = this.bv = this.lx = this.lz0 = this.sb = this.xd = this.pr = this.sk = this.seated = this.shf = this.pd = this.hl = this.ht = this.hk = this.ho = this.slid = this.eb = this.wq = this.pvx = this.pvz = this.sj = this.yl = this.swv = this.stops = this.stopped = this.tal = this.offs = this.hi = this.hst = this.rs = this.more = this.plain = undefined;
    this.Y = this.Yt = this.tm = this.ax = this.sm = this.gm = this.gm2 = this.t0 = this.t1 = this.v0 = this.v1 = this.ru0 = this.ru1 = this.rz = this.rd0 = this.rd1 = this.lt = this.ld = this.lp = this.lu0 = this.lu1 = this.lw0 = this.lw1 = this.lz = this.rt = this.rd = this.rp = this.re = this.ru = this.rf = this.rh = this.rm = this.rm2 = this.hf = this.hn = this.hm = this.wa = this.wb = this.wc = undefined; // to work in
    this.motion = this.armDrive = this.gz = this.twn = this.twl = this.hng = this.lay = this.py = this.vy = this.vyaw = undefined;
    this.wv = this.wx = this.wy = this.wz = this.FP = this.fq = this.hh = this.p1 = this.p2 = this.sw = undefined; // the same, for write()
  }
  // body proportions: longer or shorter limbs change the skeleton, girth stretches the skin around each bone
  shape(b) { // b: from game/physique.js
    const L = this.L, H = L.H, C = L.C; this.leg = b ? b.leg : 1; this.armL = b ? b.arm : 1; this.hd = b ? b.hd * (WOMEN ? 1.054 : 1) : 1; this.broad = b ? { chest: b.ch, deep: b.cz, hips: b.hp, belly: Math.max(b.wz, b.hp), waist: b.wz, fat: b.fat || 0, barrel: b.barrel || 0, seat: b.seat || 0 } : { chest: 1, deep: 1, hips: 1, belly: 1, waist: 1, fat: 0, barrel: 0, seat: 0 }; this.off = new Float32Array(L.off); this.std = this.lift(L.stand); this.st = null; if (!b) return; const o = this.off, k = (n, x, y, z) => { const i = C[n] * 3; o[i] *= x; o[i + 1] *= y; o[i + 2] *= z; };
    for (const q of ['L ', 'R ']) { k(q + 'Thigh', b.hp, 1, 1); k(q + 'Calf', b.leg, b.leg, b.leg); k(q + 'Foot', b.leg, b.leg, b.leg); k(q + 'Clavicle', b.ch, 1, b.cz); k(q + 'UpperArm', b.sh, b.sh, b.sh); k(q + 'Forearm', b.arm, b.arm, b.arm); k(q + 'Hand', b.arm, b.arm, b.arm); }
    this.st = L.bones.map(q => { const n = q.n, s = n[1] === ' ' ? n[0] : '', e = s ? n.slice(2) : n, S = new Float32Array(9), dg = (x, y, z) => { S[0] = x; S[4] = y; S[8] = z; return S; }, ax = (a, t, l) => { const m = len3(a[0], a[1], a[2]); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) S[i * 3 + j] = (i === j ? t : 0) + (l - t) * a[i] * a[j] / m / m; return S; }, d = (x, y) => [0, 1, 2].map(i => H[s + ' ' + y][i] - H[s + ' ' + x][i]), A = s ? L.arm[s === 'L' ? 0 : 1] : null;
      if (q.k === 4 || e === 'Head') return dg(this.hd, this.hd, this.hd); if (e === 'UpperArm' || /^ArmRoot/.test(e)) return ax(A.u, b.ar, b.arm); if (e === 'Forearm' || /^ForeTwist/.test(e)) return ax(A.f, b.fa, b.arm); if (e === 'Clavicle') return ax(d('Clavicle', 'UpperArm'), 1 + (b.ch - 1) * .5 + (b.ar - 1) * .3, b.sh); if (e === 'Thigh') return ax(d('Thigh', 'Calf'), b.th, b.leg); if (e === 'Calf') return ax(d('Calf', 'Foot'), b.ca, b.leg);
      if (e === 'Pelvis') return dg(b.hp, 1, b.hp); if (e === 'Spine') return dg(b.wa, 1, b.wz); if (e === 'Spine1') return dg((b.wa + b.ch) / 2, 1, (b.wz + b.cz) / 2); if (e === 'Spine2') return dg(b.ch, 1, b.cz); if (e === 'Neck') return dg(b.nk, 1, b.nk); return null; }); }
  lift(y) { return .105 + (y - .105) * this.leg; }
  /* s: {x,z,yaw, vf, vl (local forward/left speed), mode:'idle'|'ready'|'stance', loose: how quickly his body follows yaw, or 0 for at once, act:{name,t,fade,low}|null, lift, look:[x,y,z], hands:[{p,f,n,w,on}|null ×2], fing:[a,b], pitch, turn (the action clip turned to his left, in radians),
     bow: how far he bends from the hips, in radians, tall: 0 to 1, how much he straightens to reach up, sink: how far his hips drop over his feet, in metres, shift: how far they move to his left over feet that stay where they are, in metres, brake: 0 to 1, how much his running stride has given way to the steps that stop him, halt: those steps, see stepping, lie: how he lies on the floor, see dives.js} — hands are world space */
  update(s, dt) {
    // Sample after the previous ball correction, before overwriting P.
    if (dt > 0 && this.dt > 0 && len2(s.x - this.x, s.z - this.z) < .6) this.remember(this.dt);
    else this.motion = null;
    for (let i = 0; i < 2 && this.x != null; i++) { const c = this.L.arm[i].Ha * 3, x = this.P[c] - this.x, z = this.P[c + 2] - this.z, a = Math.cos(this.yaw), b = Math.sin(this.yaw); this.drawn[i] = [a * x - b * z, this.P[c + 1], b * x + a * z]; } // where his wrists were drawn last, as seen from him
    this.stopped = dt > 0 ? this.stops : null; this.stops = [null, null]; this.twl = dt > 0 ? this.twn : null; this.twn = [null, null]; this.dt = dt; s = this.heading(s, dt); const L = this.L, C = L.C, acc = this.acc, W = this.w, K = 1 - Math.exp(-dt * 11), sp = len2(s.vf, s.vl) / this.s; this.sp = sp; this.x = s.x; this.z = s.z; this.yaw = s.yaw;
    // gait weights by direction and speed
    const a = Math.atan2(s.vl, s.vf) - this.sidle(s, sp, dt), cf = Math.cos(a), sf = Math.sin(a); let f = Math.max(0, cf) ** 2, bk = Math.max(0, -cf) ** 2, l = Math.max(0, sf) ** 2, r = Math.max(0, -sf) ** 2; if (sp > 3.6) { const k = sm(3.6, 4.6, sp); l *= 1 - k; r *= 1 - k; f = 1 - bk - l - r; }
    const run = sm(3.3, 5.2, sp), wk = 1 - sm(1.2, 2.9, sp), sty = s.sty || {}, wA = f * wk, jA = f * (1 - wk) * (1 - run), so = s.stroll || 0, w2 = sty.walk2 || 0, j2 = sty.jog2 || 0, T = { stroll: wA * so, walk2: wA * (1 - so) * w2, walk: wA * (1 - so) * (1 - w2), jog2: jA * j2, jog: jA * (1 - j2), run: f * run, back: bk, left: l, right: r }; let sum = 0; for (const k in W) { W[k] += (T[k] - W[k]) * K; sum += W[k]; }
    // The two captured side steps have different lengths. Match their cadence and
    // mix in the defensive stance so the trailing foot stops short of the lead foot.
    const side = !s.drib && !s.act ? (W.left + W.right) * (1 - breakIntoRun(sp)) : 0;
    this.shuffle = (this.shuffle || 0) + (side - (this.shuffle || 0)) * K;
    const shuffle = this.shuffle * this.wm, stance = .55 * shuffle;
    let stride = 0; for (const k in W) { W[k] /= sum || 1; stride += W[k] * L.clips[k].stride; } stride += (1.23 - stride) * shuffle; stride *= this.s * this.leg * (1 + .16 * sm(5, 6.5, sp)); let yr = s.yaw - (this.pyaw ?? s.yaw); yr = Math.atan2(Math.sin(yr), Math.cos(yr)) / dt; this.pyaw = s.yaw; this.yr = (this.yr || 0) + (Math.abs(yr) - (this.yr || 0)) * (1 - Math.exp(-dt * 12)); const spin = s.act ? 0 : sm(.8, 3, this.yr) * (1 - sm(.4, 1, sp)); const was = this.phase; this.phase = (this.phase + (sp * this.s / Math.max(.6, stride) * (this.pr || 1) + spin * 1.9) * dt) % 1; if (s.cut) this.phase = this.keepStep(s.cut, was, dt); const braking = s.brake || 0; this.wm += (Math.max(sm(.12, .95, sp), spin * .62) * (1 - braking) - this.wm) * (1 - Math.exp(-dt * (9 + 13 * braking))); this.idleT += dt; // steps in place when turning
    const md = typeof s.mode === 'string' ? { [s.mode]: 1 } : s.mode; if (braking && this.wm > .9) this.stW = { ...md }; for (const k in md) if (!(k in this.stW)) this.stW[k] = 0; for (const k in this.stW) { this.stW[k] += ((md[k] || 0) - this.stW[k]) * (1 - Math.exp(-dt * 4.2)); if (this.stW[k] < .002 && !md[k]) delete this.stW[k]; }
    acc.q.fill(0); acc.r.fill(0); acc.w = 0; for (const k in W) L.add(acc, k, this.phase, W[k] * this.wm * (1 - stance), true); if (stance) L.add(acc, 'stance', this.idleT, stance * this.wm); let is = 0; for (const k in this.stW) is += this.stW[k]; for (const k in this.stW) if (L.clips[k].dr) L.add(acc, k, (s.drib ? s.drib.ph : this.dph || 0), this.stW[k] / is * (1 - this.wm), true); else L.add(acc, k, this.idleT, this.stW[k] / is * (1 - this.wm)); if (s.drib) this.dph = s.drib.ph; this.norm(acc);
    this.dip = (this.dip || 0) + ((s.crouch || 0) - (this.dip || 0)) * (1 - Math.exp(-dt * 9)); acc.r[1] -= this.dip * this.wm;
    // the captured dribbling body: all of it above the hips when standing, mostly the working arm and shoulder on the run
    this.dw = (this.dw || 0) + ((s.drib ? s.drib.w : 0) - (this.dw || 0)) * (1 - Math.exp(-dt * 11)); if (s.drib) this.dm = s.drib; if (this.dw > .01 && this.dm) { const q = acc.q, b = this.b || (this.b = { q: new Float32Array(L.n * 4), r: V(), w: 0 }), D = this.dm; b.q.fill(0); b.r.fill(0); b.w = 0; for (const k in D.mix) if (D.mix[k] > .01) L.add(b, k, D.ph, D.mix[k], true); this.norm(b); const { dmL, dmR } = L, left = +D.left; for (let i = 0; i < L.n; i++) { const st = L.upper[i] ? 1 : 0; if (!st) continue; const w = this.dw * (st + (dmR[i] + (dmL[i] - dmR[i]) * left - st) * this.wm); let d = 0; for (let j = 0; j < 4; j++) d += q[i * 4 + j] * b.q[i * 4 + j]; const g = d < 0 ? -w : w; for (let j = 0; j < 4; j++) q[i * 4 + j] = q[i * 4 + j] * (1 - w) + b.q[i * 4 + j] * g; } this.norm({ q, w: 0, r: acc.r }, true); }
    // small movements and reactions: whole body when standing, upper body only while the legs are busy
    const gs = s.gest; if (gs && gs.clip) { if (this.gn !== gs.clip || gs.t < this.gt - .05) { if (this.gw > .05) { this.jumped = true; this.melts = 13; } if (this.gw > .25 && this.gn !== gs.clip) this.gw = .25; this.gn = gs.clip; } this.gt = gs.t; this.gup = gs.up; const left = gs.len - gs.t; follow(this, 'gw', left < .28 ? 0 : 1, left < .28 ? 9 : 7.5, dt); } else follow(this, 'gw', 0, 8, dt);
    if (this.gw > .01 && this.gn) { const q = acc.q, b = this.b || (this.b = { q: new Float32Array(L.n * 4), r: V(), w: 0 }); b.q.fill(0); b.r.fill(0); b.w = 0; L.add(b, this.gn, this.gt, 1); this.norm(b); const low = this.gup ? Math.max(0, 1 - this.wm * 1.6) : 1; for (let i = 0; i < L.n; i++) { const w = this.gw * (L.upper[i] === 1 ? 1 : L.upper[i] ? low + (1 - low) * L.upper[i] : low); if (w < .004) continue; let d = 0; for (let j = 0; j < 4; j++) d += q[i * 4 + j] * b.q[i * 4 + j]; const g = d < 0 ? -w : w; for (let j = 0; j < 4; j++) q[i * 4 + j] = q[i * 4 + j] * (1 - w) + b.q[i * 4 + j] * g; } const w = this.gw * low; for (let j = 0; j < 3; j++) acc.r[j] = acc.r[j] * (1 - w) + b.r[j] * w; this.norm({ q, w: 0, r: acc.r }, true); }
    // action clip on top, all of it at once: what is left of the pose before it melts away in carry(). A fade from one to the other would send an arm that goes from over his head to his side now one way round and now the other. low: how much of it the hips and legs take
    const A = s.act, upperOnly = this.action(A, s.turn || 0, dt);
    let lift = 0; if (this.act && this.aw > 0) { const w = this.aw * this.aw * (3 - 2 * this.aw), q = acc.q, b = this.b || (this.b = { q: new Float32Array(L.n * 4), r: V(), w: 0 }); b.q.fill(0); b.r.fill(0); b.w = 0; L.add(b, this.act.name, this.act.t, 1); this.norm(b); const lo = this.act.low, wl = A ? lo : 0; for (let i = 0; A && i < L.n; i++) { const w = wl + (1 - wl) * L.upper[i]; let d = 0; for (let j = 0; j < 4; j++) d += q[i * 4 + j] * b.q[i * 4 + j]; const g = d < 0 ? -w : w; for (let j = 0; j < 4; j++) q[i * 4 + j] = q[i * 4 + j] * (1 - w) + b.q[i * 4 + j] * g; } acc.r[1] = acc.r[1] * (1 - wl) + b.r[1] * wl; acc.r[0] *= 1 - wl; acc.r[2] *= 1 - wl; this.norm({ q, w: 0, r: acc.r }, true); lift = (s.lift || 0) * w; } else this.act = null;
    // Include extra jump height in the carried pose so an interrupted
    // finish comes down from its actual height. Plant still needs the lift.
    acc.r[1] = this.lift(acc.r[1]) + lift / this.s;
    this.carry(acc, dt, upperOnly, s);
    // to world matrices
    const G = this.G, Y = this.Y || (this.Y = M3()), tm = this.tm || (this.tm = M3()), ax = this.ax || (this.ax = V()), Yy = axm([0, 1, 0], s.yaw, Y), Yt = this.turn ? axm([0, 1, 0], s.yaw + this.turn, this.Yt || (this.Yt = M3())) : Yy; for (let i = 0; i < L.n; i++) { q2m(acc.q, i * 4, tm, 0); mm(Yt, 0, tm, 0, G, i * 9); } this.twist();
    // The first strides still have a walk's long arms. Fold the elbows early
    // on push-off and a little at full speed, adding shoulder swing opposite the driving knee.
    this.pump = (this.pump || 0) + ((s.push || 0) - (this.pump || 0)) * (1 - Math.exp(-dt * 23));
    this.armDrive ??= 1;
    this.armDrive += ((s.armDrive ?? 1) - this.armDrive) * (1 - Math.exp(-dt * 12));
    const drive = this.armDrive * (.80 * this.pump * (1 - W.run) + .26 * W.run * this.wm) * (1 - this.aw) * (1 - this.dw) * (1 - this.gw);
    if (drive > .004) {
      ax[0] = Math.cos(s.yaw); ax[1] = 0; ax[2] = -Math.sin(s.yaw);
      const swing = (.47 * this.pump + .42 * W.run) * drive * Math.cos(2 * Math.PI * (this.phase - .41));
      for (const q of ['L ', 'R ']) {
        axm(ax, q === 'L ' ? -swing : swing, tm);
        for (const part of ['UpperArm', 'Forearm', 'Hand']) mm(tm, 0, G, C[q + part] * 9, G, C[q + part] * 9);
      }
      axm(ax, -drive, tm);
      for (const b of ['L Forearm', 'L Hand', 'R Forearm', 'R Hand']) mm(tm, 0, G, C[b] * 9, G, C[b] * 9);
    }
    // square the shoulders to the target: two hands on the ball or the rim need both arms in reach
    this.sq = (this.sq || 0) + ((s.square || 0) - (this.sq || 0)) * (1 - Math.exp(-dt * (s.act ? 14 : 7))); if (this.sq > .01) { const a = this.t0 || (this.t0 = V()), d = this.t1 || (this.t1 = V()), m = this.sm || (this.sm = M3()); for (const [b, k] of SQUARED) { const w = this.sq * k, i = C[b] * 9; for (let j = 0; j < 9; j++) m[j] = G[i + j] * (1 - w) + Y[j] * w; a[0] = m[0]; a[1] = m[3]; a[2] = m[6]; d[0] = m[1]; d[1] = m[4]; d[2] = m[7]; fr(a, d, tm); for (let j = 0; j < 9; j++) G[i + j] = tm[j]; } }
    // forward pitch of the trunk (sprint, drive, defensive crouch) shared by three spine joints
    // A shooter carries the last stride into the gather. Only the clip's
    // own lean feeds the release calculation through free.
    const lt = (s.pitch || 0) * (1 - this.aw) + (s.actLean || 0) * this.aw;
    follow(this, 'lean', lt + (s.strideLean || 0) * (1 - this.aw) + (s.gatherLean || 0) * this.aw, s.quick || 8, dt, !!s.drib);
    this.free += (lt - (s.lent || 0) * (1 - this.aw) - this.free) * (1 - Math.exp(-dt * (s.lent == null && s.quick || 8))); if (Math.abs(this.lean) > .004) { ax[0] = Math.cos(s.yaw); ax[1] = 0; ax[2] = -Math.sin(s.yaw); for (const [b, k] of PITCHED) { axm(ax, this.lean * k, tm); mm(tm, 0, G, C[b] * 9, G, C[b] * 9); } }
    // his chest turned out of line with his hips, to throw or to catch: s.twist, to his left, in radians
    this.tws ||= 0; follow(this, 'tws', (s.twist || 0) * (1 - this.aw) + (s.contactTurn || 0), s.quick || 9, dt, !!s.drib); if (Math.abs(this.tws) > .004) { ax[0] = ax[2] = 0; ax[1] = 1; for (const [b, k] of TWISTED) { axm(ax, this.tws * k, tm); mm(tm, 0, G, C[b] * 9, G, C[b] * 9); } }
    // a bend from the hips: they tip with everything above them, and the back stays as it was
    this.bw ||= 0; follow(this, 'bw', (s.bow || 0) * (1 - this.aw), 7, dt, !!s.drib); if (Math.abs(this.bw) > .004) { ax[0] = Math.cos(s.yaw); ax[1] = 0; ax[2] = -Math.sin(s.yaw); axm(ax, this.bw, tm); for (let i = 0; i < L.n; i++) if (L.upper[i] || i === C.Pelvis) mm(tm, 0, G, i * 9, G, i * 9); }
    // weight and contact: the trunk leans into cuts and gives way when someone hits it. s.jolt is a lean in world directions, in radians
    if (s.jolt && (Math.abs(s.jolt[0]) > .004 || Math.abs(s.jolt[1]) > .004)) { const j = len2(s.jolt[0], s.jolt[1]); ax[0] = s.jolt[1] / j; ax[1] = 0; ax[2] = -s.jolt[0] / j; for (const [b, k] of JOLTED) { axm(ax, j * k, tm); mm(tm, 0, G, C[b] * 9, G, C[b] * 9); } }
    // reaching up for something he straightens, however deep he was crouched on his way there. s.tall: how much, 0 to 1
    this.tal ??= 0; follow(this, 'tal', s.tall || 0, 12, dt); if (this.tal > .01) { const o = C.Spine2 * 9, f = G[o + 2], g = G[o + 8], l = len2(f, g), e = Math.atan2(-G[o + 5], l) - TALL; if (e > .004 && l > .01) { ax[0] = g / l; ax[1] = 0; ax[2] = -f / l; for (const [b, k] of PITCHED) { axm(ax, -e * this.tal * k, tm); mm(tm, 0, G, C[b] * 9, G, C[b] * 9); } } }
    // shoulders ride up toward the ears when reaching or hanging
    this.shr ??= 0; follow(this, 'shr', s.shrug || 0, 12, dt); if (this.shr > .01) { ax[0] = Math.sin(s.yaw); ax[1] = 0; ax[2] = Math.cos(s.yaw); axm(ax, .42 * this.shr, tm); mm(tm, 0, G, C['L Clavicle'] * 9, G, C['L Clavicle'] * 9); axm(ax, -.42 * this.shr, tm); mm(tm, 0, G, C['R Clavicle'] * 9, G, C['R Clavicle'] * 9); }
    // shoulders drawn forward round the chest when his arms are folded over it, in radians
    this.rnd ??= 0; follow(this, 'rnd', s.round || 0, 12, dt); if (this.rnd > .004) for (const [i, q] of [[0, 'L Clavicle'], [1, 'R Clavicle']]) { const o = C.Spine2 * 9; ax[0] = G[o + 1]; ax[1] = G[o + 4]; ax[2] = G[o + 7]; axm(ax, i ? this.rnd : -this.rnd, tm); mm(tm, 0, G, C[q] * 9, G, C[q] * 9); }
    // A rebounder can start dribbling before he lands. The extra knee bend
    // is applied after carry(), so fade it out with the block clip too.
    const block = this.act?.name === 'block' ? this.act : null;
    if (block && !block.over) block.legs = s.legs;
    const legs = s.legs || (block?.over && block.legs);
    if (legs && this.aw > .01) this.bendLegs(legs, this.aw);
    if (s.openLegs) {
      ax[0] = Math.sin(s.yaw); ax[1] = 0; ax[2] = Math.cos(s.yaw);
      for (let i = 0; i < 2; i++) {
        const q = i ? 'R ' : 'L ';
        axm(ax, (i ? -1 : 1) * s.openLegs[i] * this.aw, tm);
        for (const joint of ['Thigh', 'Calf', 'Foot', 'Toe0']) {
          const j = C[q + joint] * 9;
          mm(tm, 0, G, j, G, j);
        }
      }
    }
    if (s.tilt) { ax[0] = Math.cos(s.yaw); ax[1] = 0; ax[2] = -Math.sin(s.yaw); axm(ax, s.tilt, tm); for (let i = 0; i < L.n; i++) mm(tm, 0, G, i * 9, G, i * 9); }
    // An airborne fall shares the floor pose but keeps the jump's height.
    if (s.lie || s.falling) this.tip(s.lie || s.falling, s.yaw);
    this.gaze(s, dt); this.bowHead(s, dt);
    this.fk(acc.r, s); this.straight();
    if (s.lie) {
      this.settle(s.lie);
      // The fall releases a loaded foot. Let it come off the floor
      // over the first few poses as the ordinary foot lock lets go.
      if (this.lay.t < .08) this.easeStride(7 + 7 * sm(0, .08, this.lay.t));
      if (s.lie.tip < 0) this.part();
      this.toes();
    } else {
      if (this.lay) this.lay.on = false;
      this.brace(s, dt); this.plant(s, dt, lift);
      this.easeStride(); this.forward(); this.stepClearance(s, dt); this.part(!s.act);
    }
    this.hinge();
    let still = 0; if (!s.act) { for (const k in this.stW) if (REST.has(k)) still += this.stW[k] / is; still *= 1 - this.wm; } else if (REST.has(s.act.name)) still = 1; // how much he just stands there, for the fingers of a hand with nothing to do
    // Close a fist on the way up, before the arm reaches the first beat.
    for (let i = 0; i < 2; i++) { const h = s.hands && s.hands[i], tw = h ? h.w : 0; this.ik[i] += this.pace(i, h, (tw - this.ik[i]) * (1 - Math.exp(-dt * (h && h.rate || (this.hk && this.hk[i] && this.hk[i].arc ? 9 : 16))))); if (h && !h.soft && this.hsm) { this.hsm[i] = [h.p[0] - s.x, h.p[1], h.p[2] - s.z]; this.hsv[i] = 0; } if (h && h.soft) { const q = this.hsm || (this.hsm = [null, null]), l = [h.p[0] - s.x, h.p[1], h.p[2] - s.z]; if (!q[i] || this.ik[i] < .05) { q[i] = l; this.hsv[i] = 0; } else { /* a calm one gathers speed first */ const D = gap(l, q[i]) || 1, k = Math.min(1 - Math.exp(-dt * h.soft), h.calm ? (this.hsv[i] + SURGE * dt) * dt / D : 1); for (let j = 0; j < 3; j++) q[i][j] += (l[j] - q[i][j]) * k; this.hsv[i] = dt > 0 ? D * k / dt : 0; } h.p = [q[i][0] + s.x, q[i][1], q[i][2] + s.z]; } const ball = h && h.on && h.wrap == null; /* and not the rim */ if (ball && !h.c) h.c = this.held(h); this.handover(i, h, s, dt); this.hoist(i, h); if (this.hk && this.hk[i] && (this.ik[i] > .02 || ball && this.inside(i, h.c))) { this.reach(i, this.hk[i], this.ik[i]); } else { this.sl[i] = null; if (this.eb) this.eb[i] = null; } const fg = s.fing ? s.fing[i] : 0; this.wrist(i, s, dt); { const on = h && (h.on || h.c) && h.wrap == null ? h.w * (h.cup ?? 1) * (1 - (h.tip || 0) ** 4) : 0; this.cw[i] += (on - this.cw[i]) * (1 - Math.exp(-dt * (on > this.cw[i] ? 22 : 30))); } this.fw[i] += (fg - this.fw[i]) * (1 - Math.exp(-dt * 14)); this.gr[i] += ((s.grip ? s.grip[i] : 0) - this.gr[i]) * (1 - Math.exp(-dt * 28)); this.hw[i] += ((h && h.wrap || 0) - this.hw[i]) * (1 - Math.exp(-dt * 28)); this.pt[i] += ((h && h.tip || 0) - this.pt[i]) * (1 - Math.exp(-dt * 16)); for (const n in this.sh[i]) this.sh[i][n] += ((n === 'rest' ? fg ? 0 : still * (1 - this.ik[i]) : n === 'tight' ? h && h.tight || 0 : h && h.shape === n ? (n === 'fist' ? sm(0, .32, h.w) : h.w) : 0) - this.sh[i][n]) * (1 - Math.exp(-dt * 14)); if (!s.on?.paired) this.offHim(i, s.on); this.easeArm(i, h, s.act?.dunk, s.afterBlock); this.clear(i, h); this.limit(i); if (s.on?.paired) this.offHim(i, s.on.skip === i ? null : s.on); } this.cross(s.hands); this.raised(0); this.raised(1); if (dt > 0) { this.vy = this.py == null ? 0 : (this.P[1] - this.py) / dt; this.py = this.P[1]; }
    return this;
  }
  // A man turns with some weight, at the rate s.loose, unless an act, a spin or a drop step says exactly where he is: he may be told to look one way in one frame and another in the next, and his body doesn't shake for it, nor does he spin at full speed from one frame to the next. vyaw: how fast he turns, in radians a second.
  // Returns s with the way he faces, and his speed as seen from there. lag: how far that is behind, in radians. A tight one, as with the ball in his hands, is only for small turns: the ball goes round with a big one at once, and so does he
  heading(s, dt) {
    // Keep the dribbler's turn through the gather. His last step can point
    // away from the hoop for a frame before the shot sets his heading.
    if (s.act?.gather && s.act.t < GATHER && isShot(s.act.name)) s = { ...s, loose: 50 };
    const was = this.lag || 0, yr = wrap(s.yaw - (this.yaw0 ?? s.yaw)); this.yaw0 = s.yaw; let o = wrap(was - yr); if (s.loose && dt > 0 && Math.abs(o) < (s.loose > 40 ? .25 : 1)) { const w = 2 * s.loose, v = this.vyaw || 0, e = Math.exp(-w * dt), q = (v + w * o) * dt; this.vyaw = (v - w * q) * e; o = (o + q) * e; } else { o = was * Math.exp(-dt * 20); this.vyaw = 0; } if (Math.abs(o) < 1e-4) o = 0; this.lag = o; if (!o) return s; const c = Math.cos(o), n = Math.sin(o); return { ...s, yaw: s.yaw + o, vf: s.vf * c + s.vl * n, vl: s.vl * c - s.vf * n };
  }
  // Going sideways faster than a man can shuffle, he turns his hips the way he is going and runs, and his chest stays with whoever he is watching. Backing off at a slant, he turns them
  // straight away from it instead; ahead: which of the two. Returns how far they are turned to his left, in radians, which is also what the stride goes by. Not with the ball, which needs him square to it.
  sidle(s, sp, dt) {
    const a = Math.atan2(s.vl, s.vf), m = Math.abs(a), on = s.act || s.drib || s.still ? 0 : breakIntoRun(sp); this.ahead = m < (this.ahead === false ? 2.1 : 2.4); const to = Math.sign(a) * (this.ahead ? Math.min(m, 1.75) * sm(.35, .8, m) : m - Math.PI) * on, was = this.hips ?? 0;
    // Far from the target, ease up to seven radians a second. Integrate the speed
    // over the frame so a long frame covers the same ground as several short ones.
    // At this distance the spring below gives the same acceleration (2 * rate * distance = 2 * speed).
    const rate = 12, speed = 7, d = to - was;
    this.hips = was;
    if (Math.abs(d) > speed / rate) {
      const limit = Math.sign(d) * speed, v = this.going.hips, k = 1 - Math.exp(-4 * rate * dt);
      this.going.hips += (limit - v) * k;
      this.hips += limit * dt + (v - limit) * k / (4 * rate);
    } else follow(this, 'hips', to, rate, dt);
    return this.hips;
  }
  // the hips and legs turned by that much, and the spine between them and the chest, which comes along once they are further round than a waist goes
  twist() {
    const t = this.hips; if (Math.abs(t) < .004) return; const L = this.L, C = L.C, m = this.tm, up = [0, 1, 0], chest = t - clamp(t, -.85, .85); for (let i = 0; i < L.n; i++) { const k = i === C.Spine ? .65 : i === C.Spine1 ? .3 : L.upper[i] ? 0 : 1; axm(up, chest + (t - chest) * k, m); mm(m, 0, this.G, i * 9, this.G, i * 9); }
  }
  // Start or release an action. Return true when only the upper body
  // changes clips, so carry can leave the running stride alone.
  action(a, turn, dt) {
    const last = this.act;
    let upperOnly = false;
    if (a) {
      const fade = a.fade || .13;
      this.aw = Math.min(1, this.aw + dt / fade);
      const angle = turn * sm(0, 1, this.aw);
      if (!last || last.over || last.name !== a.name || a.t < last.t - .05) {
        upperOnly = !this.jumped && a.low === 0 && !last?.low;
        this.jumped = true;
        this.melts = 3.2 / fade;
        // An interrupted action may still have full weight. Start at the
        // angle actually shown and take the short way to the new facing.
        this.act = { name: a.name, offset: last ? wrap(this.turn - angle) : 0, elapsed: 0 };
      } else last.elapsed += dt;
      this.act.t = a.t;
      this.act.low = a.low ?? 1;
      this.turn = angle + this.act.offset * (1 - sm(0, fade, this.act.elapsed));
    } else if (last) {
      if (!last.over) {
        upperOnly = !this.jumped && last.low === 0;
        last.over = this.jumped = true;
        this.melts = 12;
        last.turn = this.turn / sm(0, 1, this.aw);
      }
      this.aw = Math.max(0, this.aw - dt / .22);
      this.turn = last.turn * sm(0, 1, this.aw);
    }
    return upperOnly;
  }
  // A push, stop or pivot can change the gait mixture in a single step.
  // Take the last two local poses through the turn, before planting the
  // feet or reaching for the ball. A clip handoff already does this in carry.
  stride(acc, s, dt, blending) {
    const K = this.kept, ready = K.ready;
    K.ready = dt > 0 && !blending && !this.aw && !s.lie && !s.falling && len2(s.x - this.sx, s.z - this.sz) <= .6;
    if (!K.ready || !ready || !K.h) {
      K.stride = 0;
      return;
    }
    if (s.cut || s.halt || s.gest?.n?.startsWith('pivot')) {
      // On a straight start or stop, get the arms driving on the first
      // step and the hips down in time for the braking foot to land.
      K.stride = s.cut?.stay || s.halt ? .6 : 1;
      K.room = s.cut?.room ?? 1; // A straight reversal leaves no room to carry the hips.
    } else K.stride = Math.max(0, K.stride - dt / .11);
    if (!K.stride) return;

    // Critically damped spring sampled at -h, 0 and dt. For equal steps the
    // last two poses have weights 2u and -u², with u = exp(-rate * dt).
    // The legs catch up much sooner so the next plant stays on time.
    const { q, r } = acc, { q: last, o: old, h, room } = K;
    const body = 30 / K.stride, leg = 185 / K.stride, ratio = dt / h;
    const top = Math.exp(-body * dt), bottom = Math.exp(-leg * dt);
    const speed = ratio * top * Math.exp(-body * h), hold = (1 + ratio) * top - speed;
    const stepSpeed = ratio * bottom * Math.exp(-leg * h), stepHold = (1 + ratio) * bottom - stepSpeed;
    for (let j = 0; j < 3; j++) r[j] += room * (hold * (K.r[j] - r[j]) + speed * (K.r[j] - K.prev[j]));
    for (let i = 0; i < q.length; i += 4) {
      const upper = this.L.upper[i / 4], lower = (1 - upper) * room;
      const a = upper * hold + lower * stepHold, b = upper * speed + lower * stepSpeed;
      // Both samples must lie on the same quaternion hemisphere as the last pose.
      let to = 0, from = 0;
      for (let j = i; j < i + 4; j++) {
        to += last[j] * q[j];
        from += last[j] * old[j];
      }
      const next = to < 0 ? a - 1 : 1 - a, prior = from < 0 ? b : -b;
      for (let j = i; j < i + 4; j++) q[j] = next * q[j] + (a + b) * last[j] + prior * old[j];
    }
    this.norm(acc);
  }
  // When one captured movement takes over from another at once, he goes on from the pose he was in, and at the speed he was moving: the difference in both is kept, and melts away. jumped: that has just happened.
  // How fast the new movement goes shows only a frame later (K.fresh), so for these two frames he simply goes on as he was. q and o: how he was in the last frame and the one before, h: the time between them, e and v: how far off he is, and how fast that grows
  carry(acc, dt, upperOnly, s) {
    const { q, r } = acc, n = q.length, m = n / 4 * 3, K = this.kept || (this.kept = { q: new Float32Array(n), o: new Float32Array(n), r: V(), h: 0, e: new Float32Array(m), v: new Float32Array(m), prev: V(), dr: V(), dv: V(), lower: false, ready: false, stride: 0, room: 1, t: 9, fresh: false }), { e, v } = K, { upper } = this.L;
    if (dt > 0) {
      const leap = this.jumped && this.kin;
      // A change of dribbling hand leaves the stride alone. Finish blending
      // the legs too if the previous full-body transition is still visible.
      if (leap) K.lower = !upperOnly || K.lower;
      K.t = leap ? 0 : K.t + dt;
      if (leap || K.fresh) this.coast(K, q, r, dt, leap);
      K.fresh = !!leap;
      this.jumped = false;
      this.kin = true;
    }
    const w = this.melts, k = melt(w, K.t), g = glide(w, K.t), blending = k > .004;
    if (blending) {
      for (let i = 0, j = 0; i < n; i += 4, j += 3) { const X = e[j] * k + v[j] * g, Y = e[j + 1] * k + v[j + 1] * g, Z = e[j + 2] * k + v[j + 2] * g, l = len3(X, Y, Z); if (l < 1e-5) continue; const leg = !upper[i / 4], o = leg ? len3(e[j], e[j + 1], e[j + 2]) : l, u = Math.sin(o / 2) / l * (leg ? k : 1), a = X * u, b = Y * u, c = Z * u, d = leg ? 1 + (Math.cos(o / 2) - 1) * k : Math.cos(l / 2) /* a leg goes straight from the one pose to the other: how it bends decides when his foot leaves the floor */, x = q[i], y = q[i + 1], z = q[i + 2], f = q[i + 3]; q[i] = d * x + a * f + b * z - c * y; q[i + 1] = d * y - a * z + b * f + c * x; q[i + 2] = d * z + a * y - b * x + c * f; q[i + 3] = d * f - a * x - b * y - c * z; }
      this.norm(acc);
      if (K.lower) for (let j = 0; j < 3; j++) r[j] += K.dr[j] * k + K.dv[j] * g;
    } else K.lower = false;
    this.stride(acc, s, dt, blending);
    if (dt > 0) { K.o.set(K.q); K.prev.set(K.r); K.h = this.kin2 ? dt : 0; this.kin2 = true; } K.q.set(q); K.r.set(r);
  }
  // how far the pose q is from where he would be if he had gone on as he was, and, a frame after the change, how fast that grows
  coast(K, q, r, dt, leap) {
    const { q: Q, o: O, e, v } = K, { upper } = this.L, T = this.kt || (this.kt = new Float32Array(3)), ahead = K.h > 0 ? dt / K.h : 0;
    for (let i = 0, j = 0; i < q.length; i += 4, j += 3) {
      if (!K.lower && !upper[i / 4]) {
        e[j] = e[j + 1] = e[j + 2] = 0;
        continue;
      }
      const on = upper[i / 4] ? ahead : 0; // his legs have the floor and each other to mind, so they and his hips go no further than they are told
      const a = Q[i], b = Q[i + 1], c = Q[i + 2], d = Q[i + 3], x = -O[i], y = -O[i + 1], z = -O[i + 2], w = O[i + 3]; turnOf(d * x + a * w + b * z - c * y, d * y - a * z + b * w + c * x, d * z + a * y - b * x + c * w, d * w - a * x - b * y - c * z, T, 0);
      const l = len3(T[0], T[1], T[2]) * on, most = WHIRL * dt, u = l > 1e-6 ? Math.sin(Math.min(l, most) / 2) / l * on : 0, X = T[0] * u, Y = T[1] * u, Z = T[2] * u, W = Math.sqrt(Math.max(0, 1 - X * X - Y * Y - Z * Z)); // his turn in one more frame
      const A = W * a + X * d + Y * c - Z * b, B = W * b - X * c + Y * d + Z * a, C = W * c + X * b - Y * a + Z * d, D = W * d - X * a - Y * b - Z * c, p = -q[i], f = -q[i + 1], g = -q[i + 2], h = q[i + 3]; turnOf(D * p + A * h + B * g - C * f, D * f - A * g + B * h + C * p, D * g + A * f - B * p + C * h, D * h - A * p - B * f - C * g, T, 0);
      if (leap) { for (let s = 0; s < 3; s++) { e[j + s] = T[s]; v[j + s] = 0; } continue; } const s0 = T[0] - e[j], s1 = T[1] - e[j + 1], s2 = T[2] - e[j + 2], s = len3(s0, s1, s2), k = s > 1 || !on ? 0 : Math.min(1, WHIRL * dt / (s || 1)) / dt; v[j] = s0 * k; v[j + 1] = s1 * k; v[j + 2] = s2 * k; // s > 1: the other way round, now that it is more than half a turn
    }
    // Keep the hips moving in the player's frame. Dampen the outgoing
    // velocity over the first step, then subtract the incoming clip speed
    // as soon as two samples are available. Limit the carry on hard landings.
    if (!K.lower) return;
    const w = this.melts, decay = Math.exp(-w * dt);
    for (let j = 0; j < 3; j++) {
      if (leap) {
        const speed = K.h > 0 ? clamp((K.r[j] - K.prev[j]) / K.h, -HEAVE, HEAVE) : 0;
        K.dr[j] = K.r[j] - r[j] + speed * dt * decay;
        K.dv[j] = speed * (1 - w * dt) * decay;
      } else {
        const incoming = (r[j] - (K.r[j] - K.dr[j])) / dt;
        K.dv[j] -= clamp(incoming, -HEAVE, HEAVE);
      }
    }
  }
  // Where a hand is to go can change from one moment to the next: from a rebound to his chest, from one man he points at to another. When it leaps, the hand sets out from where it is, and
  // the difference melts away. All in his own frame, so that running and turning don't count as leaps, and a hand that is let go stays with him and not with the place he has left. h.exact: the way there has been drawn, and he keeps to it. Nor with a low h.soft, which has eased it already. fresh: it has just leapt, and there is no telling yet how fast it goes
  handover(i, h, s, dt) {
    const T = this.hk || (this.hk = [null, null]), all = this.ho || (this.ho = [null, null]), c = Math.cos(s.yaw), n = Math.sin(s.yaw), to = v => [c * v[0] - n * v[2], v[1], n * v[0] + c * v[2]], back = v => [c * v[0] + n * v[2], v[1], -n * v[0] + c * v[2]], place = v => { const w = back(v); return [w[0] + s.x, w[1], w[2] + s.z]; };
    const o = all[i]; if (!h) { if (T[i] && o) T[i] = { ...T[i], p: place(o.p), f: back(o.f), n: back(o.n) }; return; }
    const a = this.act;
    const shooting = a && !a.over && isShot(a.name);
    // When the last bounce is still low, the guide hand meets the ball
    // on the way up. It doesn't have to chase it down to the floor.
    if (shooting && s.act?.gather && h.c && !h.on && a.elapsed < GATHER) {
      if (!a.elapsed && h.c[1] < .75 * this.s && this.drawn[i]) a.guide = { i, from: this.drawn[i] };
      if (a.guide?.i === i) {
        const start = place(a.guide.from), w = sm(0, GATHER, a.elapsed);
        h = { ...h, join: false, p: start.map((x, j) => x + w * (h.p[j] - x)) };
      }
    }
    // Roll the shooting hand around the ball from its previous grip.
    // Blending wrist positions directly would cut through the ball.
    if (shooting && a.elapsed < .09 && h.on && h.c && !h.wrap) {
      if (!a.elapsed && o?.on && !T[i].wrap && this.ik[i] > .9) a.grip = { i, f: o.f, n: o.n, pole: T[i].pole, on: T[i].on };
      const from = a.grip;
      if (from?.i === i) {
        const w = sm(0, .09, a.elapsed + dt);
        const blend = (x, y) => x.map((v, j) => v + (y[j] - v) * w);
        const f = nz(blend(back(from.f), h.f)), normal = square(blend(back(from.n), h.n), f);
        const on = blend(from.on, h.on), pole = from.pole && h.pole ? blend(from.pole, h.pole) : h.pole;
        h = { ...h, on, pole, f, n: normal, p: h.c.map((x, j) => x - on[0] * normal[j] - on[1] * f[j]) };
      }
    }
    const at = to([h.p[0] - s.x, h.p[1], h.p[2] - s.z]), f = to(h.f), m = to(h.n); if (!o || this.ik[i] < .05 || !(dt > 0)) { all[i] = { at, v: [0, 0, 0], p: at, pv: [0, 0, 0], f, n: m, t: 9, fresh: true, d: null, dv: null, exact: h.exact, on: !!h.on }; T[i] = h; return; }
    const v = at.map((x, k) => (x - o.at[k]) / dt), off = len(v.map((x, k) => (x - (o.fresh ? 0 : o.v[k])) * dt)) / this.s, free = o.on && !h.on && !s.drib && !s.hands[1 - i]?.on && this.ik[i] > .9 && this.drawn[i], loose = free && len(sub(free, o.p)) < .4 * this.s /* the ball has left his hands, which something may have kept from where it was sent */, leap = loose || h.begin || !(h.exact && !h.join) && !(h.soft < 30) && off > (h.exact ? o.exact ? JUMP : .2 : o.fresh ? .15 : h.on ? .12 : .08) && off < CUT;
    let { d, t, dv } = o; t += dt; const go = len(o.pv), pv = go > SWEEP ? o.pv.map(x => x * SWEEP / go) : o.pv, next = (loose ? free : o.p).map((x, k) => x + pv[k] * dt); // where his hand would be if it went on as it was
    if (leap) { t = h.exact && !h.begin ? Math.max(dt, .045) /* with no time to lose, he is on his way already */ : h.quick ? dt : 0; dv = null; d = [sub(next, at), f.map((x, k) => o.f[k] - x), m.map((x, k) => o.n[k] - x)]; } else if (d && o.fresh) { dv = next.map((x, k) => (x - at[k] - d[0][k]) / dt); const l = len(dv); if (l > SWEEP) dv = dv.map(x => x * SWEEP / l); }
    if (h.exact && !o.leapt && !leap) d = null; const w = h.quick || (h.on || h.exact ? 24 : clamp(h.rate || 16, 9, 22)), k = d ? melt(w, t) : 0, g = dv ? glide(w, t) : 0, by = (x, j) => k > .004 ? x.map((y, l) => y + d[j][l] * k + (j || !dv ? 0 : dv[l] * g)) : x, p = by(at, 0); if (dv) p[1] = Math.max(p[1], Math.min(at[1], o.p[1], LOW * this.s)); /* and not into the floor */ const q = { at, v, p, pv: p.map((x, l) => (x - (loose ? free : o.p)[l]) / dt), f: by(f, 1), n: by(m, 2), t, d: k > .004 ? d : null, dv, fresh: leap, leapt: k > .004 && (leap || o.leapt), exact: h.exact, on: !!h.on }; all[i] = q; T[i] = k > .004 ? { ...h, p: place(q.p), f: back(q.f), n: back(q.n) } : h;
  }
  // Thigh and knee added to the pose, the same for both legs or, with four numbers, his left and then his right; a fifth drops the toes of both, and a sixth, 0 to 1, first turns each leg at the hip until its knee points the way he faces, or a bent one would kick out sideways. A leg swings and bends about its own
  // hinge, whichever way the clip has turned his hips: about any other line the shin folds out sideways.
  bendLegs(lg, w) {
    const C = this.L.C, G = this.G, m = this.tm, x = this.t0 || (this.t0 = V()); for (const q of ['L ', 'R ']) {
      const four = lg.length > 2, o = four && q === 'R ' ? 2 : 0, f = lg[o] * w * (four ? 1 : q === 'L ' ? 1.08 : .92), k = lg[o + 1] * w * (four ? 1 : q === 'L ' ? .94 : 1.06); if (!f && !k && !lg[5]) continue; const T = C[q + 'Thigh'] * 9, K = C[q + 'Calf'] * 9; if (lg[5]) this.aimLeg(q, lg[5] * w); x[0] = G[T]; x[1] = G[T + 3]; x[2] = G[T + 6];
      const col = (i, j) => [G[i + j], G[i + 3 + j], G[i + 6 + j]], y = col(K, 1), was = Math.atan2(dt3(y, col(T, 2)), dt3(y, col(T, 1))), kn = was + k > KNEE[1] ? Math.max(0, KNEE[1] - was) : was + k < KNEE[0] ? Math.min(0, KNEE[0] - was) : k;
      axm(x, -f, m); mm(m, 0, G, T, G, T); axm(x, kn - f, m); for (const b of ['Calf', 'Foot', 'Toe0']) mm(m, 0, G, C[q + b] * 9, G, C[q + b] * 9); if (lg[4]) { axm(x, lg[4] * w, m); for (const b of ['Foot', 'Toe0']) mm(m, 0, G, C[q + b] * 9, G, C[q + b] * 9); } } }
  // On his way to the floor, or on it: all of him tipped forward, his back arched and his legs as drawn. s.lie is { tip, arch, legs, air, nod }, see dives.js
  tip(L, yaw) {
    const C = this.L.C, G = this.G, m = this.tm, ax = [Math.cos(yaw), 0, -Math.sin(yaw)], turn = (n, a) => { axm(ax, a, m); mm(m, 0, G, C[n] * 9, G, C[n] * 9); }; this.bendLegs(L.legs, 1); for (const [b, k] of ARCH) turn(b, -L.arch * k); turn('Neck', L.nod * .5); turn('Head', L.nod); axm(ax, L.tip, m); for (let i = 0; i < this.L.n; i++) mm(m, 0, G, i * 9, G, i * 9);
  }
  // Whatever is lowest of him, a knee, a toe or his chest, comes to lie on the floor, or L.air above it, but not all at once: he goes on from how high he was (lay). py, vy: how high his hips were drawn last, and how fast they rose. The feet have to find their place again when he stands
  settle(L) { const { C, H } = this.L, P = this.P, S = this.s; let lo = 9; for (const [n, r] of LIES) lo = Math.min(lo, P[C[n] * 3 + 1] - r * S); for (const q of ['L', 'R']) lo = Math.min(lo, P[C[q + ' Toe0'] * 3 + 1] - H[q + ' Toe0'][1] * S, P[C[q + ' Foot'] * 3 + 1] - H[q + ' Foot'][1] * S * (1 - .5 * sm(.4, 1.2, L.tip))); const A = this.lay || (this.lay = { on: false, d: 0, t: 0 }); if (!A.on) { A.on = true; A.t = 0; A.d = this.py == null ? 0 : this.py + clamp(this.vy, -3, 3) * this.dt - P[1] - L.air + lo; } else A.t += this.dt; const by = Math.max(L.air + A.d * melt(22, A.t), 0) - lo; for (let i = 0; i < this.L.n; i++) P[i * 3 + 1] += by; this.ftOn = false; }
  aimLeg(q, w) {
    const C = this.L.C, G = this.G, T = C[q + 'Thigh'] * 9, x = [G[T], G[T + 3], G[T + 6]], u = [G[T + 1], G[T + 4], G[T + 7]], to = square([Math.cos(this.yaw), 0, -Math.sin(this.yaw)], u), a = Math.atan2(dt3(cr(x, to, [0, 0, 0]), u), dt3(x, to)), m = axm(u, clamp(a, -.8, .8) * w, M3()); for (const b of ['Thigh', 'Calf', 'Foot', 'Toe0']) mm(m, 0, G, C[q + b] * 9, G, C[q + b] * 9);
  }
  // A knee stops when the leg is straight, and slows down just before it. Where one pose melts into another whose leg straightens faster than that, the two together would bend it backwards
  straight() {
    const { C } = this.L, G = this.G, P = this.P, m = this.tm, v = this.t0 || (this.t0 = V()), x = this.t1 || (this.t1 = V()); for (const q of ['L ', 'R ']) {
      const T = C[q + 'Thigh'] * 9, b = C[q + 'Calf'] * 3, c = C[q + 'Foot'] * 3, e = C[q + 'Toe0'] * 3; for (let k = 0; k < 3; k++) { v[k] = P[c + k] - P[b + k]; x[k] = G[T + k * 3]; } const an = Math.atan2(-v[0] * G[T + 2] - v[1] * G[T + 5] - v[2] * G[T + 8], -v[0] * G[T + 1] - v[1] * G[T + 4] - v[2] * G[T + 7]); if (an >= SOFT || an < -1) continue;
      axm(x, (an > -SOFT ? (an + SOFT) ** 2 / (4 * SOFT) : 0) - an, m); mm(m, 0, G, b * 3, G, b * 3); mv(m, 0, v, x); for (let k = 0; k < 3; k++) { const by = x[k] - v[k]; P[c + k] += by; P[e + k] += by; }
    }
  }
  // A foot that is held where it is while he turns or goes past it can take the knee round behind him, and there it would bend the wrong way. Then it goes round to the front again
  forward() {
    const { C } = this.L, G = this.G, P = this.P, p = C.Pelvis * 9; for (const q of ['L', 'R']) {
      const T = C[q + ' Thigh'] * 9, b = C[q + ' Calf'] * 3, c = C[q + ' Foot'] * 3, v = [0, 1, 2].map(k => P[c + k] - P[b + k]), l = len(v); if (v[0] * G[T + 2] + v[1] * G[T + 5] + v[2] * G[T + 8] > .02 * l) this.leg2(q, 0, 0, 0, [G[p + 2], G[p + 5], G[p + 8]], 1);
    }
  }
  // The ankle and toe joints can be above the floor with the front
  // of the shoe pointing through it. Flex that leg to keep the pelvis
  // in place and the supporting palms on the floor.
  toes() {
    for (const q of ['L', 'R']) {
      const i = this.L.C[q + ' Toe0'], down = Math.max(0, -this.G[i * 9 + 5]);
      const up = .031 * down * this.s - this.sole(q);
      if (up > 0) this.leg2(q, 0, up, 0);
    }
  }
  // Speed relative to the hips, in m/s. Subtract the previous step
  // scaled to this frame's duration to measure the change in velocity.
  limbSpeed(bone, offset, ratio = 0) {
    const { P, dt, motion: { last, prev } } = this;
    const d = k => P[bone * 3 + k] - P[k] - last[offset + k] - ratio * (last[offset + k] - prev[offset + k]);
    return len3(d(0), d(1), d(2)) / dt;
  }
  // At full extension a small change in the ankle target can swap
  // the knee from trailing to leading in a frame. Ease the ankle out
  // of the plant and solve the two bones again with the same pole.
  easeStride(maxSpeed = 14) {
    const { motion, P, L, dt } = this;
    if (!motion?.ready || !(dt > 0)) return;
    const { last } = motion, ratio = dt / motion.dt;
    for (let i = 0; i < 2; i++) {
      const q = i ? 'R' : 'L', j = i * 12 + 6;
      const ankle = L.C[q + ' Foot'];
      const turn = this.limbSpeed(L.C[q + ' Calf'], j, ratio);
      const speed = this.limbSpeed(ankle, j + 3);
      if (turn < 7 && speed < maxSpeed * this.s) continue;
      const w = Math.max(.65 * sm(7, 12, turn), 1 - maxSpeed * this.s / (speed || 1));
      const lag = k => w * (last[j + 3 + k] + P[k] - P[ankle * 3 + k]);
      this.leg2(q, lag(0), Math.max(-this.sole(q), lag(1)), lag(2));
    }
  }
  // Measure travel after the leg solve, including the return to a
  // resting stance. A sliding shoe has to clear the floor on the way
  // to its next plant. Allow a pivot about either end of the foot.
  stepClearance(pose, dt) {
    const { P, L, s } = this;
    const landing = this.act?.landing?.t;
    const support = pose.recovery || pose.halt || (landing != null && landing < .17);
    const blend = this.motion && !support ? 1 - Math.exp(-dt * 30) : 0;
    for (let i = 0; i < 2; i++) {
      const q = i ? 'R' : 'L', f = this.ft[i];
      const a = L.C[q + ' Foot'] * 3, b = L.C[q + ' Toe0'] * 3;
      const speed = this.motion && f.lastX != null ? Math.min(
        len2(P[a] - f.lastX, P[a + 2] - f.lastZ),
        len2(P[b] - f.lastToeX, P[b + 2] - f.lastToeZ)) / dt : 0;
      f.lastX = P[a]; f.lastZ = P[a + 2]; f.lastToeX = P[b]; f.lastToeZ = P[b + 2];
      const pitch = P[a + 1] - P[b + 1] - s * (L.H[q + ' Foot'][1] - L.H[q + ' Toe0'][1]);
      const lift = .032 * s * sm(.58, 1.65, speed) * (1 - sm(.025, .06, Math.abs(pitch)));
      f.clearance = blend ? f.clearance + (lift - f.clearance) * blend : 0;
    }
    // Keep the supporting sole within 14 mm of the court on every build.
    const left = this.sole('L'), right = this.sole('R');
    const lower = right < left ? 1 : 0;
    for (let i = 0; i < 2; i++) {
      const q = i ? 'R' : 'L', f = this.ft[i];
      // At sprint speed the foot rolls onto one edge. Include the half
      // width of the forefoot when measuring that plant.
      const bank = f.on && (!pose.act || pose.act.low === 0) && !support ? Math.abs(this.G[L.C[q + ' Toe0'] * 9 + 3]) : 0;
      const edge = .042 * s * bank * sm(.22, .4, bank) * sm(3.3, 4.6, this.bv);
      const y = i ? right : left;
      const height = Math.max(edge, i === lower ? Math.min(.014, f.clearance) : f.clearance);
      if (height < .002) continue;
      if (y < height) this.leg2(q, 0, height - y, 0);
    }
  }
  // A thigh turns about its own length until the knee points the way the leg bends. Blends of clips and planted feet leave it looking elsewhere. No joint moves.
  hinge() {
    const C = this.L.C, G = this.G, P = this.P, u = this.lu0 || (this.lu0 = V()), v = this.lw0 || (this.lw0 = V()), x = this.t0 || (this.t0 = V()), h = this.t1 || (this.t1 = V()), m = this.tm; for (const q of ['L ', 'R ']) {
      const a = C[q + 'Thigh'], b = C[q + 'Calf'] * 3, c = C[q + 'Foot'] * 3; for (let k = 0; k < 3; k++) { u[k] = P[b + k] - P[a * 3 + k]; v[k] = P[c + k] - P[b + k]; x[k] = G[a * 9 + k * 3]; } nz(u); nz(v); cr(u, v, h); const bend = len3(h[0], h[1], h[2]); if (bend < .1) { if (this.hng) this.hng[q] = 0; continue; } nz(h);
      const an = Math.atan2(dt3(cr(x, h, v), u), dt3(x, h)), N = this.hng || (this.hng = {}), was = this.dt > 0 ? N[q] : null, want = clamp(an, -.7, .7) * sm(.1, .4, bend) * (1 - sm(1.3, 2, Math.abs(an))), smooth = was == null ? want : was + clamp(want - was, -KNEEL * this.dt, KNEEL * this.dt);
      // At a quick plant the shin may cross the hinge faster than the
      // twist filter can follow. Bound the residual in the bent leg.
      const room = Math.asin(Math.min(1, Math.sin(17 * D2R) / bend));
      const t = N[q] = clamp(smooth, an - room, an + room); if (Math.abs(t) > .002) { axm(u, t, m); mm(m, 0, G, a * 9, G, a * 9); } } }
  // One leg passes the other and not through it. The clips swing them past each other so close that thicker ones than the captured man's would meet. The foot that is higher gives way, out from the hip, so that the one he stands on stays where it is
  part(standing = false) {
    const { C } = this.L, P = this.P, G = this.G, S = this.s, at = n => { const i = C[n] * 3; return [P[i], P[i + 1], P[i + 2]]; }, [a, b] = P[C['L Foot'] * 3 + 1] > P[C['R Foot'] * 3 + 1] ? ['L ', 'R '] : ['R ', 'L '], m = M3(), v = V(), o = V(), was = this.apart, now = this.apart = { 'L ': [0, 0, 0], 'R ': [0, 0, 0] };
    const turn = (a, x, g) => { const H = at(a + 'Thigh'); axm(x, g, m); for (const j of ['Thigh', 'Calf', 'Foot', 'Toe0']) mm(m, 0, G, C[a + j] * 9, G, C[a + j] * 9); for (const j of ['Calf', 'Foot', 'Toe0']) { const i = C[a + j] * 3; for (let e = 0; e < 3; e++) v[e] = P[i + e] - H[e]; mv(m, 0, v, o); for (let e = 0; e < 3; e++) P[i + e] = H[e] + o[e]; } };
    const free = slack => { for (let n = 0; n < 3; n++) {
      const [H, K, F] = ['Thigh', 'Calf', 'Foot'].map(k => at(a + k)), [h, k, f] = ['Thigh', 'Calf', 'Foot'].map(k => at(b + k)), low = (x, y, t) => x.map((q, j) => q + (y[j] - q) * t); let most = 0, way = null, arm = 1;
      for (const [p, q, r, t, room] of [[K, F, k, f, SHINS[0]], [K, F, low(h, k, .4), k, SHINS[1]], [low(H, K, .4), K, k, f, SHINS[1]]]) { const [d, x] = nearest(p, q, r, t), l = len(d), over = (room - slack) * S - l; if (over > most) { const g = a === 'L ' ? 1 : -1; most = over; way = l > .004 ? d.map(e => e / l) : [Math.cos(this.yaw) * g, 0, -Math.sin(this.yaw) * g]; /* one right in the other: out to his own side */ arm = Math.max(.2, len(x.map((e, j) => e - H[j]))); } }
      if (!way || most < .002) break; const leg = [0, 1, 2].map(j => F[j] - H[j]), ax = nz(cr(leg, way, [0, 0, 0])), g = Math.min(.2, most / arm); turn(a, ax, g); for (let j = 0; j < 3; j++) now[a][j] += ax[j] * g;
    } };
    free(0);
    // the way out can change from one frame to the next, but a leg gets there no faster than ASIDE, and back again too, unless one would be well inside the other by then
    if (was && this.dt > 0) for (const q of ['L ', 'R ']) { const d = sub(was[q], now[q]), l = len(d), over = l - ASIDE * this.dt; if (over > 0) { const x = d.map(e => e / l); turn(q, x, over); for (let j = 0; j < 3; j++) now[q][j] += x[j] * over; } }
    free(.006);
    // Separating close shins can tip a planted shoe through the floor
    // after rest() has levelled it. Flex just that knee as the leg settles.
    if (standing) for (const q of ['L', 'R']) {
      const turn = now[q + ' '];
      if (!turn[0] && !turn[1] && !turn[2]) continue;
      const weight = this.ft[q === 'L' ? 0 : 1].fl * (1 - this.aw);
      const lift = -this.sole(q) * weight;
      if (lift > 0) this.leg2(q, 0, lift, 0);
    }
  }
  // A shoulder comes up with the arm, and in towards the neck: the blade turns under it and the collarbone rises, or a raised arm would grow out of his ribs. The clips and most poses leave it where it hangs.
  // How high the arm is goes by the last frame, as nobody knows yet where the elbow will be in this one. A hand still gets to the place it is sent to, and the elbow bends for it, unless that place was measured
  // from his shoulders: h.up, 0 to 1, says how much of the way it goes up with them. The game doesn't know about it: see shoulder()
  hoist(i, h) {
    const L = this.L, A = L.arm[i], { P, G } = this, S = this.s, u = A.U * 3, e = A.F * 3, w = A.Ha * 3, n = A.c * 3, o = L.C.Spine2 * 9, g = i ? -1 : 1, U = [P[u], P[u + 1], P[u + 2]]; (this.sj || (this.sj = [null, null]))[i] = U; if (this.plain) return;
    const d = (this.rs || (this.rs = [[0, 0, 0], [0, 0, 0]]))[i], q = this.hst || (this.hst = [0, 0]), to = sm(...RAISED, this.hi ? this.hi[i] : -1), k = q[i] += (to - q[i]) * (1 - Math.exp(-this.dt * 16)), go = this.more || (this.more = [0, 0]); go[i] += ((h && h.up || 0) - go[i]) * (1 - Math.exp(-this.dt * 14)); d[0] = d[1] = d[2] = 0; if (k < .002) return;
    const c = [U[0] - P[n], U[1] - P[n + 1], U[2] - P[n + 2]], along = j => c[0] * G[o + j] + c[1] * G[o + 3 + j] + c[2] * G[o + 6 + j], by = (HOIST - Math.atan2(along(1), along(0) * g)) * k; if (by <= 0) return; // it is as high as that already
    const m = axm([G[o + 2], G[o + 5], G[o + 8]], by * g, this.tm), near = INWARD * S * k * sm(0, .2, by) * g; mv(m, 0, c, d); for (let j = 0; j < 3; j++) { d[j] -= c[j] + G[o + j * 3] * near; P[u + j] += d[j]; P[e + j] += d[j]; P[w + j] += d[j]; } mm(m, 0, G, n * 3, G, n * 3);
    const t = this.hk && this.hk[i], r = go[i]; if (t && r > .001) this.hk[i] = { ...t, p: t.p.map((v, j) => v + d[j] * r) };
  }
  // how far that has moved the joint, in metres in the world
  risen(i) { return this.rs ? [...this.rs[i]] : [0, 0, 0]; }
  // how high the arm has ended up, against the chest, for the next frame: his upper arm or, if that is lower, the line from his shoulder to his hand, because a forearm folded down takes the shoulder down first
  raised(i) { const A = this.L.arm[i], { P, G } = this, o = this.L.C.Spine2 * 9, a = A.U * 3, over = b => { const x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2]; return Math.asin(clamp((x * G[o + 1] + y * G[o + 4] + z * G[o + 7]) / (len3(x, y, z) || 1), -1, 1)); }; (this.hi || (this.hi = [0, 0]))[i] = Math.min(over(A.F * 3), over(A.Ha * 3)); }
  // An arm goes round his trunk and not through it, whatever sent it there: see trunk.js
  clear(i, h) {
    const L = this.L, A = L.arm[i], P = this.P, S = this.s, at = b => [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]]; this.yield(i, at(A.U), at(A.F)); const U = at(A.U), F = at(A.F), W = at(A.Ha), l1 = gap(F, U), l2 = gap(W, F), hd = nz(mv(this.G, A.Ha * 9, A.hd, V())), firm = !!(h && h.on) && this.ik[i] > .5;
    const to = around(this, U, F, W, Array.from(hd, v => v * .09 * S), l1, l2, Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(FOLD)), firm, i ? -1 : 1); this.swivel(i, U, F, W, to, l1, l2, !firm);
  }
  // An arm that leans on another man lies on him and not in him. on: { rig, x, z, k }: that man's rig, where he is now and how much of the hold this one is doing, or nothing. The way out of him is taken over a few frames, so that the arm doesn't jump
  offHim(i, on) {
    if (on?.far?.arm === i) on = on.far;
    const off = this.offs || (this.offs = [null, null]), was = off[i]; if (!(on && on.rig.G && on.rig.x != null) && !was) return; const A = this.L.arm[i], P = this.P, at = b => [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], U = at(A.U), F = at(A.F), W = at(A.Ha), l1 = gap(F, U), l2 = gap(W, F), h = Array.from(nz(mv(this.G, A.Ha * 9, A.hd, V())), v => v * .09 * this.s), near = Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(FOLD));
    const to = on && on.rig.G && on.rig.x != null ? offHim(on.rig, on.x - on.rig.x, on.z - on.rig.z, sm(.2, .8, on.k), U, F, W, h, l1, l2, near) : null, k = 1 - Math.exp(-this.dt * (on?.rate || 22)), now = [F, W].map((q, n) => q.map((v, j) => { const o = was ? was[n][j] : 0; return o + ((to ? to[n][j] - v : 0) - o) * k; })); off[i] = len(now[0]) + len(now[1]) < .002 ? null : now; if (!off[i]) return;
    const f = F.map((v, j) => v + now[0][j]), w = W.map((v, j) => v + now[1][j]); joint(U, f, w, l1, l2, near); this.move(i, U, F, W, f, w, true);
    // Clearing the shooter can turn a high elbow behind the defender’s
    // head. Respect the shoulder limit again after that displacement.
    if (on?.raised) this.stop(i, false);
  }
  // The way round he finds can change from one frame to the next, but his elbow can't: it turns about the line from shoulder to hand no faster than SWING away from where the pose has it, and back again in the same way. to: [elbow, wrist] as they should be, or nothing if the pose will do
  swivel(i, U, F, W, to, l1, l2, loose) {
    const T = this.swv || (this.swv = [null, null]), was = T[i]; if (!to && !was) { T[i] = 0; return; } const w = to ? [...to[1]] : [...W], f = [...F]; joint(U, f, w, l1, l2, Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(FOLD)));
    const d = nz(sub(w, U)), e = sub(f, U), k = dt3(e, d), a = e.map((v, j) => v - d[j] * k), b = cr(d, a, [0, 0, 0]), g = to && sub(to[0], U), want = g ? Math.atan2(dt3(g, b), dt3(g, a)) : 0, most = SWING * this.dt, now = was == null ? want : was + clamp(wrap(want - was), -most, most); T[i] = Math.abs(now) < .002 ? 0 : wrap(now);
    this.move(i, U, F, W, U.map((v, j) => v + d[j] * k + a[j] * Math.cos(now) + b[j] * Math.sin(now)), w, loose);
  }
  // Reaching across himself, his shoulder comes forward with the arm, as far as a shoulder blade slides round the ribs: with it held back, his upper arm would have to go through his chest. The hand stays where it is, and the elbow comes along
  yield(i, U, F) {
    const { L: { C, arm }, G, P } = this, was = this.yl || (this.yl = [0, 0]), deep = sunk(this, U, F), to = clamp(deep * 9, 0, PROTRACT); was[i] += (to - was[i]) * (1 - Math.exp(-this.dt * 30)); if (was[i] < .004) return;
    const o = C.Spine2 * 9, c = C[(i ? 'R' : 'L') + ' Clavicle'], m = axm([G[o + 1], G[o + 4], G[o + 7]], i ? was[i] : -was[i], M3()), v = U.map((x, j) => x - P[c * 3 + j]), q = mv(m, 0, v, V()), A = arm[i], W = [0, 1, 2].map(j => P[A.Ha * 3 + j]), f = F.map((x, j) => x + q[j] - v[j]), u = U.map((x, j) => x + q[j] - v[j]), l1 = gap(F, U), l2 = gap(W, F), w = [...W];
    mm(m, 0, G, c * 9, G, c * 9); for (let j = 0; j < 3; j++) P[A.U * 3 + j] = u[j]; joint(u, f, w, l1, l2, Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(FOLD))); this.move(i, U, F, W, f, w, false, u);
  }
  // A hand that is wanted far from where the pose has it gets there no faster than an arm can swing, and has to gather that speed first. more: how much further towards it, or back from it, the pose would go in this frame
  pace(i, h, more) {
    const go = this.go, prior = this.hk?.[i], to = h || prior;
    if (!to || !more || !(this.dt > 0)) { go[i] = 0; return more; }
    const c = this.L.arm[i].Ha * 3, P = this.P;
    let distance = len3(to.p[0] - P[c], to.p[1] - P[c + 1], to.p[2] - P[c + 2]);
    // For the first 120 ms the wrist may still be reaching for the previous
    // target. Measure both distances until the soft target has caught up.
    if (this.kept.t < .12 && prior && h?.soft && !h.on && !h.exact) {
      const p = prior.p;
      distance = Math.max(distance, len3(p[0] - P[c], p[1] - P[c + 1], p[2] - P[c + 2]));
    }
    const l = Math.max(.01, distance / this.s), g = Math.sign(more);
    // Take another beat to open the arms from a running swing into a
    // defensive stance or a hold. A hand sent to the ball still goes at once.
    const acceleration = h?.calm ? 126 : SURGE;
    const v = Math.min(Math.abs(more) * l / this.dt, FLING, Math.max(0, go[i] * g) + acceleration * this.dt);
    go[i] = g * v;
    return g * v * this.dt / l;
  }
  // The ball he holds has been moved by d since his hands were put on it: they go with it, and back onto it if something had pushed them off, as far as that makes room for them
  along(d) {
    for (const i of [0, 1]) { const h = this.hk && this.hk[i]; if (!h || !h.on || this.ik[i] < .5) continue; const A = this.L.arm[i], P = this.P, at = b => [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], U = at(A.U), F = at(A.F), W = at(A.Ha), l1 = gap(F, U), l2 = gap(W, F), off = W.map((v, j) => h.p[j] - v), k = Math.min(1, .6 * len(d) / (len(off) || 1)), m = off.map((v, j) => d[j] + v * k), f = F.map((v, j) => v + m[j] / 2), w = W.map((v, j) => v + m[j]); joint(U, f, w, l1, l2, Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(FOLD))); this.move(i, U, F, W, f, w, false); this.limit(i); }
  }
  // The planned swat treats the arm as a straight line. Once both
  // players have posed, check the actual elbow, wrist and fingertips.
  clearBlock(i, shooter) {
    const point = (rig, b) => Array.from(rig.P.subarray(b * 3, b * 3 + 3));
    const lower = (rig, arm) => {
      const wrist = point(rig, arm.Ha), dir = nz(mv(rig.G, arm.Ha * 9, arm.hd, V()));
      const tip = wrist.map((v, k) => v + .15 * rig.s * dir[k]);
      return [[point(rig, arm.F), wrist, .04 * rig.s], [wrist, tip, .025 * rig.s]];
    };
    const arm = this.L.arm[i], shoulder = point(this, arm.U);
    const his = shooter.L.arm.flatMap(b => lower(shooter, b));
    // Turn the whole arm about the shoulder. Preserve the bend and
    // wrist orientation, then recheck the shoulder's range of motion.
    for (let pass = 0; pass < 2; pass++) {
      let depth = .001, normal, contact;
      for (const [a, b, r] of lower(this, arm)) for (const [c, d, radius] of his) {
        const [delta, at] = nearest(a, b, c, d), overlap = r + radius - len(delta);
        if (overlap > depth) { depth = overlap; normal = delta; contact = at; }
      }
      if (!contact) break;
      const lever = sub(contact, shoulder), axis = cr(lever, nz(normal), V());
      if (len(axis) < .001) break;
      const turn = M3();
      axm(nz(axis), Math.min(.08, depth / len(lever)), turn);
      for (const b of [arm.U, arm.F, arm.Ha]) {
        mm(turn, 0, this.G, b * 9, this.G, b * 9);
        if (b !== arm.U) {
          const offset = mv(turn, 0, sub(point(this, b), shoulder), V());
          for (let k = 0; k < 3; k++) this.P[b * 3 + k] = shoulder[k] + offset[k];
        }
      }
      this.stop(i, false);
    }
  }
  // Two forearms that cross lie one on the other. The outer one gives way, unless there is something in that hand
  cross(hands) {
    const { arm } = this.L, P = this.P, S = this.s, at = b => [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], o = this.L.C.Spine2 * 9, ahead = [this.G[o + 2], this.G[o + 5], this.G[o + 8]]; let i = -1;
    for (let n = 0; n < 3; n++) { // where they all but went through each other, the first go doesn't take them far enough apart
      const a = arm.slice(0, 2).map(A => [at(A.U), at(A.F), at(A.Ha)]); if (gap(a[0][2], a[1][1]) > .5 * S || gap(a[1][2], a[0][1]) > .5 * S) return;
      const [d, x] = nearest(a[0][1], a[0][2], a[1][1], a[1][2]), l = len(d), over = FOREARMS * S - l; if (over < (n ? .005 : .001)) return; if (i < 0) i = dt3(d, ahead) >= 0 ? 0 : 1; if (hands && hands[i] && hands[i].on) return;
      const [U, F, W] = a[i], k = sm(.004, .02, l), out = nz(ahead.map((v, j) => v * (1 - k) + d[j] / (l || 1) * (i ? -1 : 1) * k)), t = len(sub(i ? x.map((v, j) => v - d[j]) : x, F)) / gap(W, F), l1 = gap(F, U), l2 = gap(W, F), m = (1 - t) ** 2 + t * t, f = F.map((v, j) => v + out[j] * over * (1 - t) / m), w = W.map((v, j) => v + out[j] * over * t / m);
      joint(U, f, w, l1, l2, Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(FOLD))); this.move(i, U, F, W, f, w, true); this.limit(i);
    }
  }
  // his elbow and wrist from F and W to f and w. Both bones turn with their hinge, and so does the hand, if loose
  move(i, U, F, W, f, w, loose, u = U) {
    const A = this.L.arm[i], P = this.P, G = this.G, u0 = nz(sub(F, U)), v0 = nz(sub(W, F)), u1 = nz(sub(f, u)), v1 = nz(sub(w, f)), m = M3(), was = cr(u0, v0, [0, 0, 0]), now = cr(u1, v1, [0, 0, 0]), k = sm(.05, .25, Math.min(len(was), len(now))); nz(was); nz(now);
    const turn = (a0, a1, ...bones) => { const bare = Array.from(mv(between(a0, a1, M3()), 0, was, V())), n = nz(bare.map((v, j) => v * (1 - k) + now[j] * k)), X = fr(Float32Array.from(a1), n, M3()), Y = mT(fr(Float32Array.from(a0), was, M3()), 0, M3()); mm(X, 0, Y, 0, m, 0); for (const b of bones) mm(m, 0, G, b * 9, G, b * 9); }; turn(u0, u1, A.U); turn(v0, v1, A.F, ...(loose ? [A.Ha] : []));
    for (let j = 0; j < 3; j++) { P[A.F * 3 + j] = f[j]; P[A.Ha * 3 + j] = w[j]; }
  }
  // An arm goes no further behind him, across him or round than a shoulder lets it, whatever sent it there. The hand gets as near to its place as that allows, and no faster than would jolt him.
  // stops: for each arm what shouldered() said, where his elbow and his wrist were to be (raw) and where they went (at), as his chest sees them from the shoulder, and off: whether that differs; stopped: the same a frame ago. on: there is a ball in the hand, and it stays as it was turned
  stop(i, on) {
    const A = this.L.arm[i], P = this.P, G = this.G, o = this.L.C.Spine2 * 9, a = A.U * 3, b = A.F * 3, c = A.Ha * 3, U = [P[a], P[a + 1], P[a + 2]], F = [P[b], P[b + 1], P[b + 2]], W = [P[c], P[c + 1], P[c + 2]], l1 = gap(F, U), l2 = gap(W, F), ax = [0, 1, 2].map(k => [G[o + k], G[o + 3 + k], G[o + 6 + k]]);
    const chest = v => ax.map(x => dt3(x, v)), raw = [...chest(sub(F, U)), ...chest(sub(W, U))], twice = this.stops[i], was = this.stopped && this.stopped[i], stopped = last => shouldered(...ax, sub(F, U).map(v => v / l1), sub(W, F).map(v => v / l2), i ? -1 : 1, sub(W, U), l1, l2, last, TURNED * this.dt), plain = stopped(null), sent = !plain && this.ik[i] > SENT, q = twice || sent || !was || !was.held ? plain : stopped(was); // sent: his hand is meant to be there, and can be
    const far = v => Math.max(len(v.slice(0, 3)), len(v.slice(3))), step = was ? far(raw.map((x, k) => x - was.raw[k])) : 0; let to = raw; if (q) { const f = q.u.map(v => v * l1), w = q.f.map((v, k) => f[k] + v * l2); to = [...chest(f), ...chest(w)]; }
    if (!twice && was && (q || was.off)) { // no faster than he can. On the way from one place to the other he keeps to what a shoulder does as well, unless that would hold him up: then his elbow goes past, and only his forearm keeps to it
      const d = to.map((x, k) => x - was.at[k]), l = far(d), most = Math.min(step, sent ? 1 : FLOW * this.s * this.dt) + (on ? GRIP_EASE : EASE) * this.s * this.dt;
      if (l > most) { const goal = to, by = was.at.map((x, k) => x + d[k] * most / l), e = joined(by, l1, l2), u = e.map(v => v / l1), f = e.map((v, k) => (by[k + 3] - v) / l2), way = loose => { const z = shouldered([1, 0, 0], [0, 1, 0], [0, 0, 1], u, f, i ? -1 : 1, by.slice(3), l1, l2, null, 0, loose), v = z ? z.u.map(x => x * l1) : e; return [...v, ...(z ? v.map((x, k) => x + z.f[k] * l2) : by.slice(3))]; }; to = way(false); if (far(to.map((x, k) => x - goal[k])) > l - most * HEADWAY) to = way(true); }
    }
    const off = Math.max(...to.map((x, k) => Math.abs(x - raw[k]))) > .001; this.stops[i] = { ...(q || twice || { r: null, held: false }), raw: twice ? twice.raw : raw, at: to, off: off || !!(twice && twice.off) }; if (!off) return;
    const world = n => [0, 1, 2].map(k => U[k] + ax[0][k] * to[n] + ax[1][k] * to[n + 1] + ax[2][k] * to[n + 2]), f = world(0), w = world(3); joint(U, f, w, l1, l2, Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(FOLD))); this.move(i, U, F, W, f, w, !on);
  }
  // Two pelvis-relative samples, each with 12 coordinates per side
  // in elbow, wrist, knee, ankle order. Swap the buffers each frame.
  remember(dt) {
    const { P, L } = this;
    const hist = this.motion ||= { prev: new Float32Array(24), last: new Float32Array(24), dt: 0, ready: false };
    const next = hist.prev;
    hist.prev = hist.last; hist.last = next; hist.ready = hist.dt > 0; hist.dt = dt;
    for (let i = 0; i < 2; i++) {
      const a = L.arm[i], side = i ? 'R ' : 'L ';
      let j = i * 12;
      for (const n of [a.F, a.Ha, L.C[side + 'Calf'], L.C[side + 'Foot']]) {
        for (let k = 0; k < 3; k++) next[j++] = P[n * 3 + k] - P[k];
      }
    }
  }
  easeArm(i, hand, dunk, afterBlock) {
    const { motion, P, dt } = this;
    if (!motion?.ready || !(dt > 0)) return;
    // Keep smoothing the free arm, but let a hooked hand follow the rim.
    if (hand?.wrap != null) afterBlock = false;
    if (!afterBlock && ((!hand && this.ik[i] < .01) || (hand?.exact && !hand.on))) return;
    const { prev, last } = motion, a = this.L.arm[i], j = 12 * i;
    const ratio = dt / motion.dt;
    // In a dunk gather the elbow can race ahead of a wrist held on
    // the ball. Slow the approach before the elbow has to reverse.
    const speed = Math.max(this.limbSpeed(a.F, j, ratio), .85 * this.limbSpeed(a.Ha, j + 3, ratio),
      .85 * this.limbSpeed(a.Ha, j + 3), dunk && hand?.on ? this.limbSpeed(a.F, j) : 0);
    if (!afterBlock && speed < 8) return;
    // As the dunk gather finishes, the hand follows the ball through
    // its swing and any transfer. A rim grip (wrap) still needs easing
    // when the fingers let go and the arm swings down.
    const gather = dunk && hand?.on && hand.wrap == null ? 1 - sm(.96, .995, this.ik[i]) : 1;
    // A swat can finish midway through a landing or a fall. Keep easing
    // both arms across that transition, including the free arm. Decay
    // the previous velocity faster than the positional lag to avoid a
    // rebound when the new pose takes over.
    const hold = afterBlock ? Math.exp(-dt * 23) : .58 * sm(8, 13, speed) * gather;
    if (!hold) return;
    const at = n => [P[n * 3], P[n * 3 + 1], P[n * 3 + 2]];
    const U = at(a.U), F = at(a.F), W = at(a.Ha);
    const carry = afterBlock ? Math.exp(-dt * 45) : .32;
    const ease = (v, off) => v.map((x, k) => x + hold * (P[k] + last[off + k] + carry * ratio * (last[off + k] - prev[off + k]) - x));
    const f = ease(F, j), w = ease(W, j + 3);
    // An overlay such as an overhead pass has no action clip carrying
    // the wrist. Keep the elbow easing but limit wrist lag to 3 cm.
    if (hand?.exact && hand.on && !dunk && !this.act) {
      const lag = gap(W, w);
      if (lag > .03) for (let k = 0; k < 3; k++) w[k] = W[k] + (w[k] - W[k]) * (.03 / lag);
    }
    const l1 = gap(F, U), l2 = gap(W, F);
    joint(U, f, w, l1, l2, Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(FOLD)));
    // A targeted wrist already has its orientation from wrist().
    this.move(i, U, F, W, f, w, !hand);
  }
  // The last word on an arm, whatever put it there: no shoulder forced, no elbow shut flat, and no hand turned past what the wrist allows.
  limit(i) {
    this.stop(i, !!(this.hk && this.hk[i] && this.hk[i].on && this.ik[i] > .5));
    const A = this.L.arm[i], P = this.P, G = this.G, a = A.U * 3, b = A.F * 3, c = A.Ha * 3, g = i ? -1 : 1, u = [0, 1, 2].map(k => P[b + k] - P[a + k]), f = [0, 1, 2].map(k => P[c + k] - P[b + k]), l = len(f), x = cr(u, f, [0, 0, 0]), an = Math.atan2(len(x), dt3(u, f));
    if (an > FOLD) { const m = axm(nz(x), FOLD - an, M3()); mv(m, 0, f, f); for (let k = 0; k < 3; k++) P[c + k] = P[b + k] + f[k]; mm(m, 0, G, A.F * 9, G, A.F * 9); mm(m, 0, G, A.Ha * 9, G, A.Ha * 9); }
    const I = A.Ha * 9, v = V(), w = V(); for (let k = 0; k < 3; k++) f[k] /= l; mv(G, I, A.hd, v); mv(G, I, A.pn, w); nz(v); const q = wristed(f, mv(G, A.F * 9, A.pn, V()), Array.from(v), square(w, v), g, this.twl && this.twl[i], (this.hk?.[i]?.released ? UNWRAP : this.hk?.[i]?.on ? GRIPPED : ROLL) * this.dt); this.twn[i] = q[2]; this.hand(i, q[0], q[1]); }
  // point a hand: f along the fingers, n out of the palm
  hand(i, f, n) { const m = this.hm || (this.hm = M3()); fr(Float32Array.from(f), n, m); mm(m, 0, this.L.arm[i].Rh, 0, this.G, this.L.arm[i].Ha * 9); }
  norm(a) { const q = a.q; for (let i = 0; i < q.length; i += 4) { const l = 1 / Math.max(1e-6, Math.sqrt(q[i] * q[i] + q[i + 1] * q[i + 1] + q[i + 2] * q[i + 2] + q[i + 3] * q[i + 3])); q[i] *= l; q[i + 1] *= l; q[i + 2] *= l; q[i + 3] *= l; } }
  // How much he looks at something comes and goes over a moment (gz), or his head would snap round as he gets up from the floor. Bent over so far that his chest looks at the floor, he faces the way the top of his back points
  gaze(s, dt) {
    const to = s.look ? s.lookW ?? 1 : 0; if (this.gz == null || !(dt > 0)) this.gz = to; else follow(this, 'gz', to, 12, dt); const w = this.gz; if (w < .002) return;
    const L = this.L, C = L.C, G = this.G, q = s.look || [0, 0, 0], hx = this.P[C.Head * 3] || s.x, hy = this.P[C.Head * 3 + 1] || 1.75, hz = this.P[C.Head * 3 + 2] || s.z, dx = q[0] - hx, dy = q[1] - hy - .1, dz = q[2] - hz, ch = C.Spine2 * 9, low = sm(.75, .92, -G[ch + 5]), face = j => G[ch + j + 2] * (1 - low) + (G[ch + j + 2] * G[ch + 4] - G[ch + j + 1] * G[ch + 5]) * low, cy = Math.atan2(face(0), face(6)); let y = Math.atan2(dx, dz) - cy; y = Math.atan2(Math.sin(y), Math.cos(y));
    // Let the target go as it passes behind him. At the angle wrap either side asks for straight ahead.
    y = clamp(y, -1.15, 1.15) * (1 - sm(1.85, Math.PI, Math.abs(y)));
    const p = clamp(Math.atan2(dy, len2(dx, dz)), -.6, .75);
    if (s.look && Number.isFinite(y + p)) {
      follow(this.look, 0, y, 7, dt, false, this.going.look);
      follow(this.look, 1, p, 7, dt, false, this.going.look);
    } else this.going.look.fill(0);
    const m = this.gm || (this.gm = M3()), m2 = this.gm2 || (this.gm2 = M3()); for (const [b, c] of [['Neck', .45], ['Head', .92]]) { const yy = cy + this.look[0] * c, pp = -this.look[1] * c; axm([0, 1, 0], yy, m); axm([1, 0, 0], pp, m2); mm(m, 0, m2, 0, m, 0); const i = C[b] * 9; for (let j = 0; j < 9; j++) m[j] = G[i + j] * (1 - .85 * w) + m[j] * .85 * w; const a = this.t0 || (this.t0 = V()), d = this.t1 || (this.t1 = V()); a[0] = m[0]; a[1] = m[3]; a[2] = m[6]; d[0] = m[1]; d[1] = m[4]; d[2] = m[7]; fr(a, d, m2); for (let j = 0; j < 9; j++) G[i + j] = m2[j]; } }
  // the head tipped by itself, over whatever it is looking at. s.nod: [forward, to his left, turned to his left], in radians
  bowHead(s, dt) {
    const N = this.nod, C = this.L.C, G = this.G, m = this.tm, a = this.t0 || (this.t0 = V()), c = Math.cos(s.yaw), n = Math.sin(s.yaw); for (let i = 0; i < 3; i++) follow(N, i, s.nod ? s.nod[i] : 0, 22, dt, false, this.going.nod); if (Math.abs(N[0]) + Math.abs(N[1]) + Math.abs(N[2]) < .002) return;
    for (const [b, w] of [['Neck', .45], ['Head', 1]]) for (const [x, y, z, t] of [[0, 1, 0, N[2]], [n, 0, c, -N[1]], [c, 0, -n, N[0]]]) { a[0] = x; a[1] = y; a[2] = z; axm(a, t * w, m); mm(m, 0, G, C[b] * 9, G, C[b] * 9); }
  }
  fk(r, s) { const L = this.L, P = this.P, G = this.G, S = this.s, Y = this.Y, o = this.off, v = this.v0 || (this.v0 = V()), h = this.v1 || (this.v1 = V()); // hips first, then outward
    v[0] = r[0]; v[1] = 0; v[2] = r[2]; mv(Y, 0, v, h); mv(G, 0, L.hipOff, v); const px = s.x + (h[0] - v[0]) * S, py = (r[1] - v[1]) * S, pz = s.z + (h[2] - v[2]) * S; P[0] = px; P[1] = py; P[2] = pz; for (const i of L.order) { const p = L.par[i]; if (p < 0) continue; v[0] = o[i * 3]; v[1] = o[i * 3 + 1]; v[2] = o[i * 3 + 2]; mv(G, p * 9, v, h); P[i * 3] = P[p * 3] + h[0] * S; P[i * 3 + 1] = P[p * 3 + 1] + h[1] * S; P[i * 3 + 2] = P[p * 3 + 2] + h[2] * S; }
    const C = L.C; let lo = 9; for (const q of ['L', 'R']) { lo = Math.min(lo, P[C[q + ' Toe0'] * 3 + 1] - L.H[q + ' Toe0'][1] * S, P[C[q + ' Foot'] * 3 + 1] - L.H[q + ' Foot'][1] * S * .96); } // a foot under the floor lifts him, but not all at once: the leg gives way for the rest, in plant()
    const up = Math.max(0, -lo), was = this.rise ?? up; this.rise = was + (up - was) * (1 - Math.exp(-this.dt * (up > was ? 14 : 9))); if (this.rise > .0005) for (let i = 0; i < L.n; i++) P[i * 3 + 1] += this.rise; }
  // Standing with the ball on the floor, or with his hands on his knees, he sets his feet: s.base is { wide, stag, out, fore }, the metres between his ankles, how far the left foot is
  // ahead of the right, how far each foot turns out, in radians, and how far both are ahead of where the clips have them. The clips blended for a dribble disagree about the legs, and what comes of it is a crouch over feet
  // side by side. The hips stay where the clips have them; each knee goes out over its own toes. br: how much of this he is doing
  brace(s, dt) {
    const t = s.base ? 1 - this.wm * (1 - (s.base.moving || 0)) : 0, B = this.bz, k = 1 - Math.exp(-dt * (s.base && s.base.rate || 8)), to = s.base && [s.base.wide, s.base.stag, s.base.out, s.base.fore || 0]; this.br = (this.br || 0) + (t - (this.br || 0)) * k; if (s.base) this.bz = B && this.br > .02 ? B.map((v, i) => v + (to[i] - v) * k) : to;
    const w = this.br * (1 - this.aw * (this.act ? this.act.low : 1)); if (w < .01 || !this.bz) return; const L = this.L, C = L.C, P = this.P, G = this.G, S = this.s, [wide, stag, out, fore] = this.bz, c = Math.cos(s.yaw), n = Math.sin(s.yaw), a = C['L Foot'] * 3, b = C['R Foot'] * 3, h = C['L Thigh'] * 3, i = C['R Thigh'] * 3, m = this.tm, d = this.t0 || (this.t0 = V()), o = this.t1 || (this.t1 = V());
    const hx = (P[h] + P[i]) / 2 - s.x, hz = (P[h + 2] + P[i + 2]) / 2 - s.z, at = [c * hx - n * hz, n * ((P[a] + P[b]) / 2 - s.x) + c * ((P[a + 2] + P[b + 2]) / 2 - s.z)], M = this.bm0 = this.bm0 && this.br > .1 ? this.bm0.map((v, i) => v + (at[i] - v) * (1 - Math.exp(-dt * .6))) : at; // between his hips and as far forward as the clips have them, on average: he sways over his feet, and they don't follow
    for (const [q, g] of [['L', 1], ['R', -1]]) {
      const f = C[q + ' Foot'], e = C[q + ' Toe0'], l = M[0] + g * wide / 2 * S, z = M[1] + (fore + g * stag / 2) * S, yaw = s.yaw + g * out, by = wrap(yaw - g * SPLAY - Math.atan2(G[f * 9 + 2], G[f * 9 + 8])) * w; axm([0, 1, 0], by, m); mm(m, 0, G, f * 9, G, f * 9); mm(m, 0, G, e * 9, G, e * 9); for (let k = 0; k < 3; k++) d[k] = this.off[e * 3 + k]; mv(G, f * 9, d, o); for (let k = 0; k < 3; k++) P[e * 3 + k] = P[f * 3 + k] + o[k] * S;
      this.leg2(q, (s.x + c * l + n * z - P[f * 3]) * w, 0, (s.z - n * l + c * z - P[f * 3 + 2]) * w, [Math.sin(yaw), 0, Math.cos(yaw)], w); }
  }
  // Sample actual court travel before braking. A reverse can be moving
  // backwards relative to the chest, and a rim hang can lose all its speed.
  touchdown(s, vx, vz, dt) {
    const a = this.act, mark = s.touchdown;
    if (!a || !mark && !a.landing) return null;
    if (!mark && (!a.over || a.landing.t == null || a.landing.t < 0)) {
      a.landing = null;
      return null;
    }
    if (mark && mark.t < -.09) {
      const d = a.landing ||= { vx, vz, down: 0 };
      // Sample the descent before the support knee starts to compress.
      // Keep this measurement on the rig, independent of the game clock.
      d.down = Math.max(d.down, -(this.vy || 0));
      const w = 1 - Math.exp(-dt * 22);
      d.vx += (vx - d.vx) * w;
      d.vz += (vz - d.vz) * w;
      return null;
    }
    const d = a.landing;
    if (!d) return null;
    const t = d.t = mark ? mark.t : d.t + dt;
    if (t > .62) a.landing = null;
    if (t > .27) return null;
    const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
    if (d.side == null) {
      const speed = len2(d.vx, d.vz), across = c * d.vx - n * d.vz;
      // Step to the outside on a drift, back on the opposite foot on a fade.
      const backwards = n * d.vx + c * d.vz < -.35;
      // The legs absorb the vertical impact and part of the run. Lock
      // the load before bending so the bend cannot amplify itself.
      const down = mark.down ?? Math.max(d.down, -(this.vy || 0));
      const energy = (mark.mass || 1) * (down * down + .25 * speed * speed);
      d.impact = sm(1, 17, energy);
      d.settle = mark.settle;
      d.running = mark.running;
      d.side = Math.abs(across) > .35 ? Math.sign(across) : backwards ? -mark.side : mark.side;
      d.run = sm(.18, 1.5, speed);
      const reach = .165 * d.run / (speed || 1);
      d.x = d.vx * reach;
      d.z = d.vz * reach;
    }
    const end = d.running ? .15 : .062 + .105 * d.run + .038 * (d.settle || 0) * (1 - d.run);
    const step = sm(-.025, end, t);
    // A blocker is still reaching on the way down. Let him finish
    // that reach before transferring his weight.
    const load = sm(-.07, .012, t) * (1 - sm(end, .27, t)) * (a.name === 'block' ? sm(0, .11, t) : 1);
    // A heavier arrival takes longer to absorb. Sit back over the
    // support leg first, then take the remaining load on both feet.
    const low = .055 + .04 * d.impact;
    const compression = d.impact * sm(-.01, low, t) * (1 - sm(low + .02, .27, t));
    d.sink = .042 * compression;
    d.shift = d.side * (.075 * step - .046) * load;
    d.seat = (.035 - .22 * (n * d.x + c * d.z) * step) * load + .048 * compression;
    // Keep the second shoe clear, even for a nearly vertical jump.
    d.up = (.039 + .05 * d.run) * sm(-.09, 0, t) * (1 - sm(.015, end, t));
    if (d.run && step && !d.planted) {
      const f = this.ft[d.side > 0 ? 0 : 1];
      f.ox = d.x * step * this.s;
      f.oz = d.z * step * this.s;
      f.on = d.planted = step === 1;
      f.rt = f.amp = 0;
      f.from = null;
      // Hand the new toe position to the ordinary plant. If interrupted
      // mid-step, use the same release as a foot leaving the floor.
      f.x = f.px + f.ox;
      f.z = f.pz + f.oz;
      f.go0 = f.on ? null : [f.ox, f.oz, 0, 0];
    }
    return d;
  }
  // Feet stay where they land. While a foot carries weight it is pinned to the floor and the leg bends to suit; when it lifts, the
  // difference melts away during the swing. Without this, any mismatch between stride and speed shows up as skating.
  plant(s, dt, lift) {
    const L = this.L, C = L.C, P = this.P, S = this.s, F = this.ft || (this.ft = [0, 1].map(() => ({ on: false, x: 0, z: 0, ox: 0, oz: 0, px: 0, pz: 0, up: 0, rt: 9, amp: 0, h: undefined, set: undefined, from: undefined, go0: undefined, go: undefined, recover: null, st: undefined, fl: undefined, ex: undefined, ez: undefined, eh: undefined, vx: 0, vz: 0, push: false, tv: 0, cl: 0, dn: 0, track: null, roll: undefined, clearance: 0, lastX: null, lastZ: null, lastToeX: null, lastToeZ: null }))), mvd = len2(s.x - (this.sx ?? s.x), s.z - (this.sz ?? s.z)), v = dt > 0 ? mvd / dt : 0; this.sx = s.x; this.sz = s.z; const cut = mvd > .6 || !this.ftOn; this.ftOn = true; this.bv = (this.bv || 0) + (Math.min(v, 9) - (this.bv || 0)) * (1 - Math.exp(-dt * 14)); const bv = this.bv; let need = 0, gs = 0, gn = 0; const mx = dt > 0 ? (s.x - (this.lx ?? s.x)) / dt : 0, mz = dt > 0 ? (s.z - (this.lz0 ?? s.z)) / dt : 0; this.lx = s.x; this.lz0 = s.z;
    // On the descent from a block or rebound the captured feet trail the hips.
    // Bring the ankles under him before either sole is planted.
    const block = this.act?.name === 'block' ? this.aw : 0;
    if (block) {
      const ahead = .20 * S * block * sm(.52, .78, this.act.t);
      if (ahead > 0) for (const q of ['L', 'R']) this.leg2(q, Math.sin(s.yaw) * ahead, 0, Math.cos(s.yaw) * ahead);
    }
    this.sb = (this.sb ?? 9) + dt; if (s.halt && !cut) { if (this.sb > .02 + dt || s.halt.t < this.ht) { for (const f of F) f.go = null; const [a, b] = F, across = Math.cos(s.halt.yaw) * s.halt.dx - Math.sin(s.halt.yaw) * s.halt.dz; this.hl = Math.abs(across) > .35 ? across > 0 ? 0 : 1 : a.on !== b.on ? a.on ? 1 : 0 : ((a.ex ?? 0) - (b.ex ?? 0)) * s.halt.dx + ((a.ez ?? 0) - (b.ez ?? 0)) * s.halt.dz > 0 ? 0 : 1; } this.sb = 0; this.ht = s.halt.t; }
    // If he accelerates before the stop is complete, the foot in the air
    // still has speed and height. Carry it into the next stride.
    for (const f of F) {
      if (cut || s.halt || this.sb >= .13) f.recover = null;
      else if (this.sb === dt && this.ht < .32 && f.ex != null) {
        f.recover = { x: f.ex, z: f.ez, y: f.eh, vx: f.vx, vz: f.vz };
      }
    }
    this.xd = this.sb < .1 && this.ht > .34 && Math.cos(s.yaw) * (F[0].ex - F[1].ex) - Math.sin(s.yaw) * (F[0].ez - F[1].ez) < .09 * S; // he turned the other way after all, over feet already down: he uncrosses them
    for (let k = 0; k < 2; k++) { const q = k ? 'R' : 'L', f = F[k], t = C[q + ' Toe0'] * 3, n = C[q + ' Foot'] * 3, h = Math.min(P[t + 1] - L.H[q + ' Toe0'][1] * S, P[n + 1] - L.H[q + ' Foot'][1] * S + .012), x = P[t], z = P[t + 2]; if (cut || s.halt || s.stand) f.roll = null; if (!s.halt && !s.cut) f.go = null; if (cut) { f.on = false; f.ox = f.oz = 0; f.go0 = null; f.px = x; f.pz = z; f.h = h; f.rt = 9; continue; }
      const wx = dt > 0 ? (x - f.px) / dt : 0, wz = dt > 0 ? (z - f.pz) / dt : 0, tv = len2(wx, wz); f.tv = tv; f.px = x; f.pz = z; if (s.halt && !cut && !this.xd && this.stepping(k, f, s, x, z, h, dt)) continue; if (s.cut && !cut && !s.stand && this.pushing(k, f, s, x, z, h, dt)) continue; if (s.stand && !cut) { const T = f.st || (f.st = { x: x + f.ox, z: z + f.oz }); f.on = true; f.x = T.x; f.z = T.z; f.ox = T.x - x; f.oz = T.z - z; f.h = h; f.up = -(P[t + 1] - L.H[q + ' Toe0'][1] * S); continue; } f.st = null; this.roll(q, f); if (h < .022 * S && !this.act?.low && v > .5) { const g = 1 - (wx * mx + wz * mz) / (v * v); if (g > .25 && g < 2.6) { gs += g; gn++; } } const lim = (bv > 3 ? .36 : .24) * S; if (f.on) { const dx = f.x - x, dz = f.z - z; const o = F[1 - k], late = this.sb < 1.5 && v < .6, set = (this.br > .5 || late && (this.sb > .1 || this.xd)) && v < .6 && o.rt > .24 && len2(dx, dz) > (late ? .10 : .05) * S; /* he steps into his stance, one foot at a time */ if (set || !late && h > .050 * S || lift > .03 || !late && len2(dx, dz) > lim || tv > 1.7 * bv + 1.8) { f.on = false; f.rt = 0; { const V = Math.min(1, 3 / (tv || 1)); f.go0 = [f.ox, f.oz, -wx * V, -wz * V]; } f.amp = Math.min(.05, len2(f.ox, f.oz) * .22) * (bv < 2.4 ? 1 : 0); f.set = set; f.from = set && late ? [f.ox, f.oz] : null; if (set) f.amp = Math.max(late ? .05 : .03, f.amp); } else { f.ox = dx; f.oz = dz; f.rt += dt; /* or the other foot would wait for this one for ever */ } }
      else if (h < .026 * S && lift < .02 && tv < .80 * Math.max(bv, .7) + .55 && f.rt > (f.set ? .22 : bv < 1 ? .16 : .06)) { f.on = true; f.push = false; f.x = x + f.ox; f.z = z + f.oz; }
      if (!f.on) {
        f.rt += dt;
        const o = f.go0;
        if (o) {
          // The foot leaves the floor from rest and catches up with the stride.
          const w = f.push ? PUSH.ease : bv > 3 || f.set ? 24 : 18, e = Math.exp(-w * f.rt);
          f.ox = (o[0] + (o[2] + w * o[0]) * f.rt) * e;
          f.oz = (o[1] + (o[3] + w * o[1]) * f.rt) * e;
          // After push-off the old plant is in court coordinates. In a reversal
          // it can end up across the other shin as the hips turn. Release just
          // that inward component over the first part of the swing.
          if (f.push) {
            const yaw = s.yaw + this.hips, c = Math.cos(yaw), n = Math.sin(yaw);
            const side = c * f.ox - n * f.oz;
            if (k ? side > 0 : side < 0) {
              const across = side * sm(0, .11, f.rt);
              f.ox -= c * across;
              f.oz += n * across;
            }
          }
        }
        if (f.from) { const e = 1 - sm(.06, .24, f.rt); f.ox = f.from[0] * e; f.oz = f.from[1] * e; }
      }
      const up = f.from ? .29 : .22; f.h = h; f.up = !f.on && f.amp > .004 && f.rt < up ? f.amp * Math.sin(Math.PI * f.rt / up) : 0; f.up = Math.max(f.up, -h); }
    // walking or jogging he always has one foot down: if neither is, the lower one takes his weight where it is, unless it is still on its way
    const slow = !cut && !this.act?.low && !s.halt && !s.stand && lift <= .02 ? 1 - sm(2.6, 3.4, bv) : 0; if (slow > .5 && !F[0].on && !F[1].on) { const by = F.map(f => f.h + (f.rt < .16 || f.tv > 2.5 ? .2 : 0)), k = by[0] < by[1] ? 0 : 1, f = F[k], t = C[k ? 'R Toe0' : 'L Toe0'] * 3; if (by[k] < .048 * S) { f.on = true; f.x = P[t] + f.ox; f.z = P[t + 2] + f.oz; f.up = Math.max(0, -f.h); } }
    const interrupted = cut || s.halt || s.cut || s.stand;
    if (interrupted && this.act) this.act.landing = null;
    const landing = interrupted ? null : this.touchdown(s, mx, mz, dt);
    // step rate follows the ground actually covered: if the planted foot falls behind or runs ahead, the rhythm adjusts
    this.pr = this.pr || 1; if (gn) this.pr = clamp(this.pr * (1 + (1 / (gs / gn) - 1) * (1 - Math.exp(-dt * 5))), bv > 4 ? .86 : .70, bv > 4 ? 1.16 : 1.45); else if (v < .3) this.pr += (1 - this.pr) * .05;
    // his weight goes from one leg to the other: all of him moves, and his feet are left where they were
    const seat = (s.seat || 0) * (1 - this.aw) + (landing?.seat || 0);
    const shift = (s.shift || 0) * (1 - this.aw) + (landing?.shift || 0);
    this.seated = (this.seated || 0) + (seat * S - (this.seated || 0)) * (1 - Math.exp(-dt * 14));
    this.shf = (this.shf || 0) + (shift * S - (this.shf || 0)) * (1 - Math.exp(-dt * 10)); const mvX = Math.cos(s.yaw) * this.shf - Math.sin(s.yaw) * this.seated, mvZ = -Math.sin(s.yaw) * this.shf - Math.cos(s.yaw) * this.seated, moved = Math.abs(this.shf) + Math.abs(this.seated) > .0004; if (moved) for (let i = 0; i < L.n; i++) { P[i * 3] += mvX; P[i * 3 + 2] += mvZ; }
    const ox = f => moved ? f.ox - mvX : f.ox, oz = f => moved ? f.oz - mvZ : f.oz; // from where a foot is now to where it belongs
    // sit the hips a little when a planted leg would have to stretch
    for (let k = 0; k < 2; k++) { const q = k ? 'R' : 'L', f = F[k]; if (!f.on) continue; const a = C[q + ' Thigh'] * 3, b = C[q + ' Calf'] * 3, c = C[q + ' Foot'] * 3, l = (len3(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]) + len3(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2])) * .996, hx = P[c] + ox(f) - P[a], hz = P[c + 2] + oz(f) - P[a + 2], H = P[a + 1] - P[c + 1] - Math.min(0, f.up), m2 = l * l - hx * hx - hz * hz; need = Math.max(need, m2 > 0 ? H - Math.sqrt(m2) : .07); }
    // The block clip also carries a rebounder down. Absorb the landing just after
    // toe contact, while the clip still owns the legs, then settle into his stance.
    const land = (block ? .14 * sm(.74, .85, this.act.t) * block : s.landing || 0) + (landing?.sink || 0);
    // Load the takeoff leg before the captured jump, then extend it.
    const clip = s.act?.gather && s.act.name, t = s.act?.t || 0;
    const finish = clip === 'layup' || clip === 'layup~', twoFoot = clip === 'twoFoot' || clip === 'twoFoot~', shot = isShot(clip);
    const load = finish ? .09 * sm(.34, .47, t) * (1 - sm(.50, .62, t))
      : shot ? .058 * sm(.02, .16, t) * (1 - sm(.19, .34, t)) : 0;
    const bt = this.ht || 0;
    const brake = .115 * sm(0, .14, bt) * (1 - sm(.28, .45, bt)) * (1 - sm(0, .13, this.sb));
    this.sk ||= 0; follow(this, 'sk', ((s.sink || 0) * (1 - this.aw) + land) * S, land ? 15 : 10, dt, !!s.drib); this.pd = (this.pd || 0) + (clamp(need, 0, .07 * S) - (this.pd || 0)) * (1 - Math.exp(-dt * 16)); const drop = Math.max(this.pd, this.sk, S * load * this.aw, S * brake); if (Math.abs(drop) > .0008) for (let i = 0; i < L.n; i++) P[i * 3 + 1] -= drop;
    const stride = interrupted || landing || this.aw > 0 || s.act || s.gest || s.recovery || s.base?.jab || lift > .01 ? 0
      : sm(.25, .9, bv) * (1 - sm(3.3, 4.6, bv));
    // A foot travelling sideways has to clear the wood along its whole
    // outside edge. The centre of the toe alone can miss that edge.
    const clearance = SCUFF + stride * (1 - sm(2.75, 3.3, bv)) * (.005 + .007 * sm(.55, 2, Math.abs(s.vl)));
    // a foot on its way somewhere clears the floor, by more the faster it goes, or its toes would scrape along
    for (let k = 0; k < 2; k++) { const q = k ? 'R' : 'L', f = F[k], t = C[q + ' Toe0'] * 3, go = f.on || cut || dt <= 0 || f.ex == null ? 0 : len2(P[t] + ox(f) - f.ex, P[t + 2] + oz(f) - f.ez) / dt, want = lift > .02 ? 0 : clearance * S * sm(.25, 1.4, go), up = Math.max(0, want - this.sole(q) - drop - f.up); f.cl = cut ? 0 : (f.cl || 0) + (up - (f.cl || 0)) * (1 - Math.exp(-dt * (up > (f.cl || 0) ? 60 : 28))); f.up += f.cl; const off = clamp(this.sole(q) + drop + f.up, 0, .08 * S), dn = f.on ? slow * off : 0; f.dn = cut ? 0 : (f.dn || 0) + (dn - (f.dn || 0)) * (1 - Math.exp(-dt * 26)); f.dn = Math.min(f.dn, off); f.up -= f.dn; }
    if (landing) {
      const k = landing.side > 0 ? 0 : 1;
      F[k].up = Math.max(F[k].up, landing.up * S);
      const h = this.sole(k ? 'L' : 'R') + drop + F[1 - k].up;
      const support = sm(-.02, .025, landing.t) * (1 - sm(.10, .18, landing.t));
      F[1 - k].up -= clamp(h, 0, .032 * S) * support;
    }
    // Remove the hop from a backdown and bring the lower shoe to
    // the court as he brakes or gathers the ball for a pull-up.
    const ground = s.halt ? sm(0, .09, s.halt.t) : shot ? sm(0, .10, t) * (1 - sm(.24, .32, t)) : s.base?.moving ? 1 : 0;
    if (ground && !cut && !lift) {
      const air = Math.max(0, Math.min(this.sole('L') + drop + F[0].up, this.sole('R') + drop + F[1].up)) * ground;
      F[0].up -= air; F[1].up -= air;
    }
    // While braking into a stance the lead shoe can be opposite the
    // stagger of the stance. Guide the knees over the toes during the plant.
    const square = s.halt && s.base ? ground * (1 - sm(.35, .5, s.halt.t)) : 0;
    for (let k = 0; k < 2; k++) {
      const f = F[k];
      if (!moved && Math.abs(f.ox) + Math.abs(f.oz) + Math.abs(f.up) + Math.abs(drop) <= .001) continue;
      const yaw = s.yaw + (k ? -.16 : .16);
      this.leg2(k ? 'R' : 'L', ox(f), f.up + drop, oz(f), square ? [Math.sin(yaw), 0, Math.cos(yaw)] : null, square);
    }
    if (this.sb < .13 && !s.halt) for (let k = 0; k < 2; k++) {
      const r = F[k].recover; if (!r) continue;
      const q = k ? 'R' : 'L', i = C[q + ' Toe0'] * 3, u = this.sb / .13;
      const w = 1 - sm(0, 1, u), coast = this.sb * (1 - u) ** 2;
      this.leg2(q, (r.x - P[i]) * w + r.vx * coast, (r.y - this.sole(q)) * w, (r.z - P[i + 2]) * w + r.vz * coast);
    }
    // A sharp turn out of a stop can put each ankle across the other
    // shin. Open the stance during the dip, before part swaps sides.
    if (this.sb < .25 && !s.halt && !cut && isShot(s.act?.name)) {
      const l = C['L Foot'] * 3, r = C['R Foot'] * 3, x = Math.cos(s.yaw), z = -Math.sin(s.yaw);
      const across = (P[l] - P[r]) * x + (P[l + 2] - P[r + 2]) * z;
      const d = (.16 * S - across) * .5 * Math.min(1, this.sb / .12) * (1 - sm(.15, .25, this.sb));
      if (d > 0) {
        this.leg2('L', d * x, 0, d * z);
        this.leg2('R', -d * x, 0, -d * z);
      }
    }
    if (shot && !cut && t < .42 && !s.stand) {
      // The last stride can run on as the shot clip takes over. Clear
      // the floor during the swing and pin each forefoot once it lands.
      for (const q of ['L', 'R']) {
        const i = C[q + ' Toe0'] * 3, f = F[q === 'L' ? 0 : 1];
        if (t < .21 && f.ex != null && dt > 0) {
          const speed = len2(P[i] - f.ex, P[i + 2] - f.ez) / dt;
          const step = sm(0, .065, t) * (1 - sm(.075, .14, t)) * sm(.4, 2.8, speed);
          const up = .075 * S * step - this.sole(q);
          if (up > 0) this.leg2(q, 0, up, 0);
        } else if (t >= .21) {
          const pins = this.act.shoes ||= {};
          const pin = pins[q] ||= { x: P[i], z: P[i + 2] };
          this.pushOff(q, pin, sm(.21, .25, t) * (1 - sm(.33, .42, t)), dt);
        }
      }
    }
    // A trailing takeoff shoe has to swing past the other leg before
    // planting. Ease it off its last contact and lift it through the swing.
    if (twoFoot && s.act.dunk && t > .35 && t < .44 && !cut && dt > 0) {
      // Soften the leading knee just before the first shoe touches down.
      this.leg2(clip === 'twoFoot' ? 'L' : 'R', 0, 0, 0, null, 0, .42 * sm(.35, .41, t));
    } else if (finish && t > .30 && t < .47 && !cut && dt > 0) {
      const k = clip === 'layup' ? 0 : 1, q = k ? 'R' : 'L', f = F[k], i = C[q + ' Toe0'] * 3;
      if ((!f.on || s.act.dunk) && f.ex != null) {
        const end = 1 - sm(.39, .47, t), lag = f.on ? 0 : Math.exp(-dt * 55) * end;
        const up = f.on ? 0 : .10 * S * sm(s.act.dunk ? .26 : .31, .38, t) * (1 - sm(.38, .47, t));
        const h = this.sole(q), dy = Math.max(0, up - h, (f.eh - h) * lag);
        f.up += dy;
        this.leg2(q, (f.ex - P[i]) * lag, dy, (f.ez - P[i + 2]) * lag, null, 0, s.act.dunk ? .58 : 0);
      }
    }
    // Stretching a running finish to reach the rim can drag the takeoff
    // foot. Anchor the toe through the plant, then roll out into the jump.
    // Keep this correction out of the normal stride's stored offsets.
    if (finish && t >= .45 && t < .65 && !cut) {
      const q = clip === 'layup' ? 'L' : 'R', i = C[q + ' Toe0'] * 3;
      const pin = this.takeoff ||= { x: P[i], z: P[i + 2] };
      const w = sm(.45, .49, t) * (1 - sm(.56, .65, t)) * this.aw;
      this.pushOff(q, pin, w, s.act.dunk && dt);
    } else if (twoFoot && t >= .44 && t < .66 && !cut) {
      const first = clip === 'twoFoot' ? 'L' : 'R', pins = this.takeoff ||= {};
      for (const q of ['L', 'R']) {
        const start = q === first ? .44 : .50;
        if (t < start) continue;
        const i = C[q + ' Toe0'] * 3, pin = pins[q] ||= { x: P[i], z: P[i + 2] };
        const w = sm(start, start + .025, t) * (1 - sm(q === first ? .58 : .55, .66, t)) * this.aw;
        this.pushOff(q, pin, w, s.act.dunk && dt);
      }
    } else this.takeoff = null;
    for (let k = 0; k < 2; k++) { const t = C[k ? 'R Toe0' : 'L Toe0'] * 3, f = F[k]; if (dt > 0) { f.vx = cut || f.ex == null ? 0 : (P[t] - f.ex) / dt; f.vz = cut || f.ex == null ? 0 : (P[t + 2] - f.ez) / dt; } f.ex = P[t]; f.ez = P[t + 2]; f.eh = f.h + f.up; }
    const still = Math.max(0, 1 - this.wm * 1.6) * (this.gn && this.gn.startsWith('shakeleg') ? 1 - this.gw : 1); for (let k = 0; k < 2; k++) this.rest(k ? 'R' : 'L', F[k], still, cut ? 0 : dt);
    // On a running layup the hips keep moving as the captured legs
    // return to a stance. Keep the first sole down until the other
    // shoe takes the load, then let the trailing heel rise.
    if (landing?.running) {
      const t = landing.t, q = landing.side > 0 ? 'L' : 'R', support = q === 'L' ? 'R' : 'L';
      const hold = sm(0, .04, t) * (1 - sm(.17, .23, t));
      if (hold > 0) this.leg2(support, 0, -this.sole(support) * hold, 0);
      if (t > .065) {
        const i = C[q + ' Toe0'] * 3;
        const reach = sm(.10, .15, t) * (1 - sm(.23, .27, t));
        if (!landing.pin && (this.sole(q) * (1 - reach) < .017 * S || landing.planted)) {
          landing.pin = { x: P[i], z: P[i + 2] };
        }
        const pin = landing.pin, w = 1 - sm(.23, .27, t);
        this.leg2(q, pin ? (pin.x - P[i]) * w : 0, -this.sole(q) * reach, pin ? (pin.z - P[i + 2]) * w : 0);
      }
    }
    // Release before the trailing shoe crosses under the planted ankle.
    const l = C['L Foot'] * 3, r = C['R Foot'] * 3;
    const room = stride * sm(.19, .33, len2(P[l] - P[r], P[l + 2] - P[r + 2]) / S);
    for (let k = 0; k < 2; k++) this.tread(k ? 'R' : 'L', F[k], room, dt);
    if (s.recovery && !cut && !s.halt && !s.cut) this.recoveryStep(s);
    if (!cut && !s.act && s.gest?.n?.startsWith('pivot')) this.pivotStep(s.gest);
    else this.pivot = null;
    if (s.base?.jab || this.jab) this.jabStep(s, dt);
  }
  // Take the force on one leg, then step back under the hips. Keep
  // the other foot on its normal plant throughout the weight transfer.
  recoveryStep({ recovery: { side, k, t, nx, nz }, yaw }) {
    const q = side > 0 ? 'L' : 'R';
    const step = sm(.03, .21, t) * (1 - sm(.32, .53, t));
    const travel = step * k * this.s, c = Math.cos(yaw), n = Math.sin(yaw);
    const rise = .095 * Math.sin(Math.PI * step) * k * this.s;
    // A ground collision can send him sideways. Keep a little width in
    // the stance so the catching foot does not cross the support leg.
    const out = (nx == null ? .12 : .075) * side;
    const x = nx == null ? -.26 * n : .19 * nx;
    const z = nz == null ? -.26 * c : .19 * nz;
    this.leg2(q, (c * out + x) * travel, rise, (-n * out + z) * travel);
  }
  // Hold the ball of the pivot foot in court coordinates. The heel can
  // swivel with the hips. Lift the free shoe as it sweeps around and back.
  pivotStep(g) {
    const q = g.n === 'pivot' ? 'L' : 'R', free = q === 'L' ? 'R' : 'L';
    const u = g.t / g.len, i = this.L.C[q + ' Toe0'] * 3;
    if (u < .14 || this.pivot?.q !== q) this.pivot = { q, x: this.P[i], z: this.P[i + 2] };
    const w = sm(.14, .22, u) * (1 - sm(.87, 1, u));
    this.pushOff(q, this.pivot, w, 0);
    const sweep = sm(.20, .34, u) * (1 - sm(.35, .47, u)) + sm(.71, .81, u) * (1 - sm(.82, .94, u));
    const up = .078 * this.s * sweep - this.sole(free);
    if (up > 0) this.leg2(free, 0, up, 0);
  }
  // The ball fake supplies the torso. Only the attacking foot leaves its
  // plant, with two brief lifts separated by a flat landing. Let the offset
  // decay if a pass or drive interrupts the gesture.
  jabStep(s, dt) {
    const j = s.base?.jab;
    if (j) {
      const out = sm(.08, .29, j.u), back = sm(.55, .84, j.u);
      this.jab = { left: j.left, reach: out - back, up: .055 * Math.sin(Math.PI * (out - back)) };
    } else {
      const fade = Math.exp(-dt * 18);
      this.jab.reach *= fade; this.jab.up *= fade;
      if (this.jab.reach < .001) { this.jab = null; return; }
    }
    const { left, reach, up } = this.jab, c = Math.cos(s.yaw), n = Math.sin(s.yaw);
    const l = (left ? .095 : -.095) * reach * this.s, z = .33 * reach * this.s;
    this.leg2(left ? 'L' : 'R', c * l + n * z, up * this.s, c * z - n * l);
  }
  // The two steps that stop a running man. s.halt is { t, x, z, yaw, dx, dz, spread }: seconds since he began, the spot where he will come to rest and the way he will face there, the way he was going, and how
  // far apart his feet end up that way. The foot in the air goes out ahead of that spot and stays where it lands; the other holds him back until then, and comes after.
  stepping(k, f, s, x, z, h, dt) {
    const H = s.halt, S = this.s, first = k === this.hl, wait = first ? 0 : .13, g = k ? -1 : 1, c = Math.cos(H.yaw), n = Math.sin(H.yaw), far = (first ? .62 : -.38) * H.spread, side = .17 * S; if (f.ex == null) return false; const to = () => [H.x + c * g * side + n * .10 * S + H.dx * far * S, H.z - n * g * side + c * .10 * S + H.dz * far * S];
    if (!f.go) { if (H.t < wait && f.on && len2(f.x - s.x, f.z - s.z) < .62 * S) { f.ox = f.x - x; f.oz = f.z - z; f.h = h; f.up = -h; return true; } const q = to(); f.go = { t: 0, d: clamp(len2(q[0] - f.ex, q[1] - f.ez) / (first ? 7 : 4.5), first ? .13 : H.t < wait ? .28 : .18, .32), x: f.ex, z: f.ez, h: Math.max(0, f.eh), at: q, stay: f.on && len2(q[0] - f.x, q[1] - f.z) < .13 * S }; }
    const G = f.go;
    // A foot that was planted starts from rest. A swinging shoe already
    // has speed along its path. Preserve that speed and brake into contact.
    if (!G.t) {
      const dx = G.at[0] - G.x, dz = G.at[1] - G.z;
      // A trailing leg at full reach has to catch up before the next plant.
      const reach = len2(G.x - s.x, G.z - s.z) / S;
      const min = first && G.h > .05 ? 2 : 1.6 * sm(.45, .62, reach);
      const along = dx * (f.vx ?? 0) + dz * (f.vz ?? 0);
      G.speed = clamp(G.d * along / Math.max(.001, dx * dx + dz * dz), min, 2);
    }
    G.t += dt;
    const u = Math.min(1, G.t / G.d), e = sm(0, 1, u) + G.speed * u * (1 - u) ** 2;
    // The player can turn to shoot just before the foot comes down.
    // Limit how fast the landing spot follows that turn.
    if (u < .8 && !G.stay) {
      const [tx, tz] = to(), dx = tx - G.at[0], dz = tz - G.at[1];
      const w = Math.min(1, 2 * S * dt / (len2(dx, dz) || 1));
      G.at[0] += dx * w;
      G.at[1] += dz * w;
    }
    if (!G.stay) {
      f.x = G.x + (G.at[0] - G.x) * e;
      f.z = G.z + (G.at[1] - G.z) * e;
    }
    f.on = true; f.rt = 9; f.st = null;
    f.ox = f.x - x; f.oz = f.z - z; f.h = h; f.up = (G.stay ? 0 : G.h * (1 - e) + .055 * S * Math.sin(Math.PI * u)) - h;
    return true;
  }
  // The foot he pushes off from, to turn or to get going (game/footwork.js): it swings out to where it is to land, and stays there until he has gone
  pushing(k, f, s, x, z, h, dt) {
    const H = s.cut; if (k !== H.k || f.ex == null) return false; const G = f.go && f.go.n === H.n ? f.go : f.go = { n: H.n, x: f.ex, z: f.ez, h: Math.max(0, f.eh), vx: f.vx, vz: f.vz, at: [H.x, H.z] }; f.roll = null; const u = H.stay ? 1 : clamp(H.t / H.on, 0, 1), e = u * u * (3 - 2 * u), on = H.stay ? 0 : H.on * u * (1 - u) * (1 - u); if (H.stay) G.at = [G.x, G.z]; else if (u < 1) G.at = [H.x, H.z]; // on: with the speed it had
    f.on = f.push = true; f.rt = 9; f.st = null; f.x = G.x + (G.at[0] - G.x) * e + G.vx * on; f.z = G.z + (G.at[1] - G.z) * e + G.vz * on; f.ox = f.x - x; f.oz = f.z - z; f.h = h; f.up = G.h * (1 - (H.stay ? sm(0, .08, H.t) : e)) + (H.stay ? 0 : .05 * this.s * Math.sin(Math.PI * u)) - h; return true; }
  // meanwhile his stride keeps time with that foot, so that the other leg is on its way when he goes
  keepStep({ t, k, on, off, stay }, was, dt) { const [a, b] = stay ? PUSH.start.phase : PUSH.phase, to = (k ? .5 : 0) + (t < on ? a : a + (b - a) * clamp((t - on) / (off - on), 0, 1)), d = ((to - was) % 1 + 1) % 1; return (was + (d > .7 ? 0 : Math.min(d * (1 - Math.exp(-dt * PUSH.keep)), PUSH.most * dt))) % 1; }
  // how high the lowest of heel, ball and tip is
  sole(q) { const { C, H } = this.L, { P, G, s: S } = this, c = C[q + ' Foot'] * 3, e = C[q + ' Toe0'] * 3, g = c * 3, h = e * 3; return Math.min(P[c + 1] - (G[g + 4] * H[q + ' Foot'][1] + G[g + 5] * .063) * S, P[e + 1] - G[h + 4] * H[q + ' Toe0'][1] * S, P[e + 1] + (G[h + 5] * .063 - G[h + 4] * H[q + ' Toe0'][1]) * S); }
  // A foot that stands rolls over whatever part of it touches the floor: heel, ball or tip. That part stays put, and the joint above the ball of the foot, by which f.x and f.z go, moves for it.
  roll(q, f) {
    const { C, H } = this.L, { P, G, s: S } = this, c = C[q + ' Foot'] * 3, e = C[q + ' Toe0'] * 3, g = c * 3, h = e * 3, y0 = H[q + ' Foot'][1], y1 = H[q + ' Toe0'][1], A = this.ra || (this.ra = [V(), V(), V()]); let j = 0;
    for (let k = 0; k < 3; k++) { A[0][k] = P[c + k] - P[e + k] - (G[g + 1 + k * 3] * y0 + G[g + 2 + k * 3] * .063) * S; A[1][k] = -G[h + 1 + k * 3] * y1 * S; A[2][k] = A[1][k] + G[h + 2 + k * 3] * .063 * S; }
    for (let k = 1; k < 3; k++) if (A[k][1] < A[j][1]) j = k;
    const R = f.roll || (f.roll = { ok: false, j: 0, at: [V(), V(), V()] }); const k = 1 - sm(4,8, Math.abs(this.yr || 0)); if (R.ok && f.on) { f.x -= (A[R.j][0] - R.at[R.j][0]) * k; f.z -= (A[R.j][2] - R.at[R.j][2]) * k; } R.ok = f.on; R.j = j; for (let k = 0; k < 3; k++) R.at[k].set(A[k]); }
  // The lock above tracks the ankle and toe bones from the clip. The sole
  // can still move when the knee reaches its limit or the heel starts to
  // roll. Carry a small correction from the actual patch touching the wood.
  tread(q, f, weight, dt) {
    if (!weight || !(dt > 0)) { f.track = null; return; }
    const S = this.s, { C, H } = this.L, { G, P } = this;
    const a = C[q + ' Foot'] * 3, b = C[q + ' Toe0'] * 3;
    const r = f.track ||= { last: null, next: [V(), V(), V()], x: 0, z: 0, vx: null, vz: null };
    const p = r.next, last = r.last, side = q === 'L' ? 1 : -1;
    // Heel, ball of the foot and toe tip, in the rest mesh.
    for (let i = 0; i < 3; i++) {
      const j = i ? b : a, h = H[q + (i ? ' Toe0' : ' Foot')];
      const x = side * (i === 0 ? .130 : i === 1 ? .165 : .175) - h[0];
      const z = (i === 0 ? -.08 : i === 1 ? .12 : .19) - h[2];
      for (let k = 0; k < 3; k++) {
        const g = (j + k) * 3;
        p[i][k] = P[j + k] + (x * G[g] - h[1] * G[g + 1] + z * G[g + 2]) * S;
      }
    }
    if (last) {
      let j = 0;
      for (let i = 1; i < 3; i++) if (Math.max(p[i][1], last[i][1]) < Math.max(p[j][1], last[j][1])) j = i;
      const near = 1 - sm(.007, .022, Math.max(p[j][1], last[j][1]) / S);
      const dx = last[j][0] - p[j][0], dz = last[j][2] - p[j][2];
      const lock = near * (1 - sm(1.6, 4, len2(dx, dz) / (S * dt)));
      const release = Math.exp(-dt * 24 * (1 - lock));
      r.x = (r.x + dx * lock) * release;
      r.z = (r.z + dz * lock) * release;
      // As the foot leaves the wood the swing can reverse in one
      // frame. Follow the last ankle velocity for a fraction of that
      // frame, letting a firm plant stop it immediately.
      if (r.vx != null && lock < 1) {
        const x = r.px + dt * r.vx - P[a] - r.x * weight;
        const z = r.pz + dt * r.vz - P[a + 2] - r.z * weight;
        const keep = .52 * (1 - lock) * sm(2, 5, len2(x, z) / (dt * S));
        r.x += x * keep;
        r.z += z * keep;
      }
      const limit = .034 * S, dist = len2(r.x, r.z);
      if (dist > limit) { r.x *= limit / dist; r.z *= limit / dist; }
      if (dist > .0002) this.leg2(q, r.x * weight, 0, r.z * weight);
      r.vx = (P[a] - r.px) / dt;
      r.vz = (P[a + 2] - r.pz) / dt;
    }
    r.px = P[a];
    r.pz = P[a + 2];
    r.next = last || [V(), V(), V()];
    r.last = p;
  }
  // Standing still, a foot lies flat on the floor. The captured poses leave many a few centimetres above it, or tipped on an edge.
  // If the leg is too short to reach, the heel comes up until the ball of the foot is down. Only the leg moves: the hips, and so the hands and the ball, stay where they were. A foot well off the floor is taking a step and is left alone.
  // still: 1 when he stands, 0 when his legs are busy. f.fl eases towards it, so no foot snaps down or up.
  rest(q, f, still, dt) {
    const L = this.L, C = L.C, H = L.H, P = this.P, G = this.G, S = this.s, a = C[q + ' Thigh'] * 3, b = C[q + ' Calf'] * 3, c = C[q + ' Foot'] * 3, e = C[q + ' Toe0'] * 3, g = C[q + ' Foot'] * 9, h = C[q + ' Toe0'] * 9, up = this.ru0 || (this.ru0 = V()), to = this.ru1 || (this.ru1 = V()), Z = this.rz || (this.rz = M3()), d = this.rd0 || (this.rd0 = V()), o = this.rd1 || (this.rd1 = V());
    const sole = () => this.sole(q);
    // Leave clearance for the short step back to his stance after landing.
    if (!f.on && f.amp && this.act?.landing?.t < .62) still *= 1 - sm(0, .025 * S, f.up);
    const low = sole(); const goal = still * (1 - sm(.06, .11, low / S)), was = f.fl ?? goal; f.fl = dt > 0 ? was + (goal - was) * (1 - Math.exp(-dt * (goal < was ? 18 : 11))) : goal; const w = f.fl * (1 - this.aw) * (1 - sm(.8, 2.4, this.bv)) * (1 - Math.min(1, f.cl / (SCUFF * S))); if (w < .01) return; const x = P[e], z = P[e + 2];
    for (const i of [g, h]) { up[0] = G[i + 1]; up[1] = G[i + 4]; up[2] = G[i + 7]; to[0] = up[0] * (1 - w); to[1] = up[1] * (1 - w) + w; to[2] = up[2] * (1 - w); nz(up); nz(to); between(up, to, Z); mm(Z, 0, G, i, G, i); }
    const toe = () => { for (let k = 0; k < 3; k++) d[k] = this.off[e + k]; mv(G, g, d, o); for (let k = 0; k < 3; k++) P[e + k] = P[c + k] + o[k] * S; }; toe();
    const reach = (len3(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]) + len3(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2])) * .997, hx = x - o[0] * S - P[a], hz = z - o[2] * S - P[a + 2], short = P[a + 1] - Math.sqrt(Math.max(0, reach * reach - hx * hx - hz * hz)) - P[c + 1] - low * (1 - w) + sole();
    if (short > 0) { const A = -o[1] * S, B = len2(o[0], o[2]) * S, n = len2(A, B); to[0] = o[2]; to[1] = 0; to[2] = -o[0]; nz(to); axm(to, Math.min(.6, Math.atan2(B, A) - Math.acos(Math.min(1, (A + short) / n))), Z); mm(Z, 0, G, g, G, g); toe(); }
    this.leg2(q, x - P[e], low * (1 - w) - sole(), z - P[e + 2]); }
  pushOff(q, pin, w, dt) {
    // Near full extension a few centimetres of reach can straighten the
    // knee in one frame. Limit how fast each planted leg can open on a dunk.
    const i = this.L.C[q + ' Toe0'] * 3, P = this.P;
    const bend = dt > 0 ? Math.max(0, (pin.bend || 0) - 18 * dt) : 0;
    this.leg2(q, (pin.x - P[i]) * w, -this.sole(q) * w, (pin.z - P[i + 2]) * w, null, 0, bend, dt > 0 ? pin : null);
  }
  leg2(q, dx, dy, dz, to = null, tw = 0, bend = 0, pin = null) { // move one ankle, keep the foot's own angle, bend at the knee it already has, or tw of the way round to one that points to
    const C = this.L.C, P = this.P, G = this.G, a = C[q + ' Thigh'] * 3, b = C[q + ' Calf'] * 3, c = C[q + ' Foot'] * 3, e = C[q + ' Toe0'] * 3, l1 = len3(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]), l2 = len3(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2]), t = this.lt || (this.lt = V()), d = this.ld || (this.ld = V()), p = this.lp || (this.lp = V()), u0 = this.lu0 || (this.lu0 = V()), u1 = this.lu1 || (this.lu1 = V()), w0 = this.lw0 || (this.lw0 = V()), w1 = this.lw1 || (this.lw1 = V()), Z = this.lz || (this.lz = M3());
    t[0] = P[c] + dx; t[1] = P[c + 1] + dy; t[2] = P[c + 2] + dz; for (let k = 0; k < 3; k++) { d[k] = t[k] - P[a + k]; u0[k] = P[b + k] - P[a + k]; w0[k] = P[c + k] - P[b + k]; } const D = len3(d[0], d[1], d[2]);
    const reach = (l1 + l2) * .9985;
    const max = bend ? Math.min(reach, Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(bend))) : reach;
    const D2 = clamp(D, Math.abs(l1 - l2) + .05, max);
    if (pin) pin.bend = Math.acos(clamp((D2 * D2 - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1));
    for (let k = 0; k < 3; k++) d[k] /= D;
    const pd = dt3(u0, d); const T = C[q + ' Thigh'] * 9; for (let k = 0; k < 3; k++) p[k] = u0[k] - d[k] * pd; const fwd = Math.max(0, .06 - p[0] * G[T + 2] - p[1] * G[T + 5] - p[2] * G[T + 8]); for (let k = 0; k < 3; k++) p[k] += G[T + 2 + k * 3] * fwd; /* a leg that is all but straight bends the way the thigh faces */ if (to) { nz(p); for (let k = 0; k < 3; k++) p[k] += (to[k] - p[k]) * tw; } const pq = dt3(p, d); for (let k = 0; k < 3; k++) p[k] -= d[k] * pq; nz(p);
    const ca = clamp((l1 * l1 + D2 * D2 - l2 * l2) / (2 * l1 * D2), -1, 1), sa = Math.sqrt(1 - ca * ca), ox = P[c], oy = P[c + 1], oz = P[c + 2]; for (let k = 0; k < 3; k++) { const kn = P[a + k] + d[k] * l1 * ca + p[k] * l1 * sa, an = P[a + k] + d[k] * D2; u1[k] = kn - P[a + k]; w1[k] = an - kn; P[b + k] = kn; P[c + k] = an; } P[e] += P[c] - ox; P[e + 1] += P[c + 1] - oy; P[e + 2] += P[c + 2] - oz;
    nz(u0); nz(u1); nz(w0); nz(w1); between(u0, u1, Z); mm(Z, 0, G, C[q + ' Thigh'] * 9, G, C[q + ' Thigh'] * 9); between(w0, w1, Z); mm(Z, 0, G, C[q + ' Calf'] * 9, G, C[q + ' Calf'] * 9); }
  // A wrist can only turn so fast. Works in the body's own frame so spinning round doesn't count against it.
  wrist(i, s, dt) { const I = this.L.arm[i].Ha * 9, G = this.G, Q = this.wq || (this.wq = [null, null]), a = this.wa || (this.wa = M3()), b = this.wb || (this.wb = M3()), c = this.wc || (this.wc = M3()); axm([0, 1, 0], -s.yaw, a); mm(a, 0, G, I, b, 0); const p = Q[i]; if (!p || dt <= 0 || this.pvx != null && len2(s.x - this.pvx, s.z - this.pvz) > .8) { Q[i] = Float32Array.from(b); if (i) { this.pvx = s.x; this.pvz = s.z; } return; } if (i) { this.pvx = s.x; this.pvz = s.z; }
    mT(p, 0, c); mm(b, 0, c, 0, c, 0); const an = Math.acos(clamp((c[0] + c[4] + c[8] - 1) / 2, -1, 1)), lim = dt * 21; if (an > lim && an < 3.10) { const k = 2 * Math.sin(an), ax = [(c[7] - c[5]) / k, (c[2] - c[6]) / k, (c[3] - c[1]) / k], l = len(ax) || 1; axm(ax.map(q => q / l), lim, c); mm(c, 0, p, 0, b, 0); axm([0, 1, 0], s.yaw, a); mm(a, 0, b, 0, G, I); } else if (an >= 3.10) { axm([0, 1, 0], lim, c); mm(c, 0, p, 0, b, 0); axm([0, 1, 0], s.yaw, a); mm(a, 0, b, 0, G, I); } p.set(b); }
  // A half-weighted hand swings round the shoulder on its outer side, with h.arc always and otherwise if the straight line there comes close to it: that would pass through the shoulder, fold the arm
  // flat and flip the elbow. Not with a hand on the ball, which goes straight there. d: from the shoulder to the hand, changed in place. Returns where the elbow points, or null for wherever the clip has it.
  round(i, h, at, w, d) {
    if (w >= .999 || h.on && !h.arc) return null; const P = this.P, A = this.L.arm[i], a = A.U * 3, b = A.F * 3, c = A.Ha * 3, u = [0, 1, 2].map(k => P[c + k] - P[a + k]), l = [0, 1, 2].map(k => at[k] - P[c + k]), t = clamp(-dt3(u, l) / (dt3(l, l) || 1), 0, 1), k = h.arc ? 1 : 1 - sm(.14, .30, len(u.map((v, j) => v + l[j] * t)) / this.s); if (k <= 0) return null;
    const line = Array.from(d), el = this.swing(i, at, w, d); if (k < 1) for (let j = 0; j < 3; j++) { d[j] = line[j] + (d[j] - line[j]) * k; el[j] = (P[b + j] - P[a + j]) * 2 * (1 - k) + el[j] * k; } return el;
  }
  // Two-bone IK with an anatomical elbow plane.
  // The middle of the ball in a hand, from where the wrist is to be. On its way there from somewhere else a wrist goes round the ball, not through it.
  held(h) { const f = nz(Array.from(h.f)), n = square(h.n, f); return h.p.map((v, k) => v + n[k] * h.on[0] + f[k] * h.on[1]); }
  inside(i, c) { const a = this.L.arm[i].Ha * 3, P = this.P; return len3(P[a] - c[0], P[a + 1] - c[1], P[a + 2] - c[2]) < CLEAR; }
  // most: a ball that gets to him all at once moves his hand no faster than that. Returns how far it was moved
  outside(t, c, most) { const x = t[0] - c[0], y = t[1] - c[1], z = t[2] - c[2], l = len3(x, y, z); if (l > CLEAR || l < 1e-4) return 0; const by = Math.min(CLEAR - l, most), k = (l + by) / l; t[0] = c[0] + x * k; t[1] = c[1] + y * k; t[2] = c[2] + z * k; return by; }
  // The elbow goes where h.pole asks unless his shoulder can't, and then as near as it can. h.on is how a hand holds what is in it: [out of the palm,
  // along the fingers], in metres. If his wrist can't bend as asked, the hand moves round the ball and the palm stays on it.
  reach(i, h, w) {
    const L = this.L, A = L.arm[i], P = this.P, G = this.G, S = this.s, a = A.U * 3, b = A.F * 3, c = A.Ha * 3, I = A.Ha * 9, t = this.rt || (this.rt = V()), d = this.rd || (this.rd = V()), p = this.rp || (this.rp = V()), e = this.re || (this.re = V()), u = this.ru || (this.ru = V()), f = this.rf || (this.rf = V()), hg = this.rh || (this.rh = V()), m = this.rm || (this.rm = M3()), l1 = A.l1 * S * this.armL, l2 = A.l2 * S * this.armL, sg = i ? -1 : 1, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), near = Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(FOLD));
    const hf = this.hf || (this.hf = V()), hn = this.hn || (this.hn = V()), m2 = this.rm2 || (this.rm2 = M3()); hf.set(h.f); hn.set(h.n); fr(hf, hn, m); const F = [m[0], m[3], m[6]], N = [m[1], m[4], m[7]]; mm(m, 0, A.Rh, 0, m2, 0); for (let k = 0; k < 9; k++) m[k] = G[I + k] * (1 - w) + m2[k] * w; const hd = nz(mv(m, 0, A.hd, V())), pn = square(mv(m, 0, A.pn, V()), hd);
    let Q = [Array.from(hd), pn], at = h.p, push = 0; const on = h.on, hold = on && h.p.map((v, k) => v + N[k] * on[0] + F[k] * on[1]);
    this.slid = null; for (let n = on ? 4 : 1; n--;) {
      for (let k = 0; k < 3; k++) t[k] = P[c + k] * (1 - w) + at[k] * w; if (on && h.c && h.wrap == null) push = this.outside(t, h.c, this.aside[i] + this.dt * 2); for (let k = 0; k < 3; k++) d[k] = t[k] - P[a + k]; const el = this.round(i, h, at, w, d); let D = len3(d[0], d[1], d[2]); const D2 = clamp(D, near, (l1 + l2) * .988); if (D < near) { d[0] += sy * (near - D); d[2] += cy * (near - D); D = len3(d[0], d[1], d[2]) || 1; } /* a place too close to his own shoulder: out in front of him, whichever side of it that is */ d[0] /= D; d[1] /= D; d[2] /= D;
      const po = h.pole || [.42, -.45, -.25]; p[0] = cy * po[0] * sg + sy * po[2]; p[1] = po[1]; p[2] = -sy * po[0] * sg + cy * po[2]; for (let k = 0; k < 3; k++) p[k] = p[k] * w + (el ? el[k] : (P[b + k] - P[a + k]) * 2) * (1 - w); const pd = dt3(p, d); for (let k = 0; k < 3; k++) p[k] -= d[k] * pd; nz(p);
      const ca = clamp((l1 * l1 + D2 * D2 - l2 * l2) / (2 * l1 * D2), -1, 1), sa = Math.sqrt(1 - ca * ca); this.ease(p, d, l1 * ca, l1 * sa, D2, w, Q[0], sg, [P[a], P[a + 1], P[a + 2]]); this.steady(i, p, d, el, !n, !on && [l1 * ca, l1 * sa, D2, sg]);
      for (let k = 0; k < 3; k++) { e[k] = P[a + k] + d[k] * l1 * ca + p[k] * l1 * sa; t[k] = P[a + k] + d[k] * D2; u[k] = e[k] - P[a + k]; f[k] = t[k] - e[k]; } nz(u); nz(f); cr(p, d, hg); nz(hg); fr(f, hg, m); mm(m, 0, A.Rf, 0, m2, 0);
      if (n) { Q = wristed(f, mv(m2, 0, A.pn, V()), F, N, sg); const was = at; at = this.slide(i, h, hold, hold.map((v, k) => v - Q[1][k] * on[0] - Q[0][k] * on[1])); if (n > 1 && len3(at[0] - was[0], at[1] - was[1], at[2] - was[2]) < .002) n = 1; } }
    this.aside[i] = push; this.sl[i] = this.slid; for (let k = 0; k < 9; k++) G[A.F * 9 + k] = m2[k]; fr(u, hg, m); mm(m, 0, A.Ru, 0, G, A.U * 9); this.hand(i, hd, pn); for (let k = 0; k < 3; k++) { P[b + k] = e[k]; P[c + k] = t[k]; } const c0 = h.c || hold; if (c0) for (let k = 0; k < 3; k++) this.cb[i][k] = c0[k] - t[k]; }
  // Keep each long finger in its own plane through the dunk. Aiming each
  // segment separately at a ball beyond the fingertips can split them sideways.
  dunkFinger(s, i, q, X) {
    const L = this.L, { hd, pn, ax } = L.palms[s], H = L.fH[s], k = i % 3, root = i - k;
    const grip = this.hw[s], cup = this.cw[s], Z = this.cz;
    if (cup > .01) {
      // Tangent from the knuckle to the ball in the plane of flexion.
      // The thumb has already located the ball in the hand frame in cup().
      const v = this.cv, wrist = L.H[s ? 'R Hand' : 'L Hand'];
      for (let j = 0; j < 3; j++) v[j] = this.cc[j] + wrist[j] - H[root][j];
      const x = dt3(v, hd), y = dt3(v, pn), side = dt3(v, ax);
      const radius = (BALL + .011) / this.s;
      const r = Math.sqrt(Math.max(0, radius * radius - side * side));
      const tangent = Math.atan2(y, x) - Math.asin(Math.min(1, r / Math.max(.001, len2(x, y))));
      const bend = clamp(tangent, -.32, .48) + [.12, .39, .60][k];
      const spread = (root / 3 - 2.35) * (s ? -1 : 1) * .105;
      const a = H[Math.min(i, root + 1)], b = H[Math.min(i, root + 1) + 1], d = this.cd;
      for (let j = 0; j < 3; j++) {
        v[j] = b[j] - a[j];
        d[j] = hd[j] * Math.cos(bend) + pn[j] * Math.sin(bend) + ax[j] * spread;
      }
      // Blend rotations so the segments keep their length as the hand closes.
      nz(v); nz(d);
      const axis = cr(v, d, this.cx), scale = 1 / Math.sqrt(2 + 2 * dt3(v, d));
      for (let j = 0; j < 3; j++) q[j] += (axis[j] * scale - q[j]) * cup;
      q[3] += (.5 / scale - q[3]) * cup;
    }
    // The last joint can turn past 180 degrees. Follow the signed curl
    // around the bar instead of taking a quaternion shortcut backwards.
    for (let j = 0; j < 3; j++) q[j] *= 1 - grip;
    q[3] += (1 - q[3]) * grip;
    const norm = Math.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2 + q[3] ** 2);
    for (let j = 0; j < 4; j++) q[j] /= norm;
    q2m(q, 0, X, 0);
    if (grip > .001) {
      axm(ax, grip * L.rimAngles[s][i], Z);
      mm(Z, 0, X, 0, X, 0);
    }
  }
  // Fingers on a ball lie on it: each bone in turn swings toward the middle of the ball, or away from it, until its far end rests on the leather. X: how that bone is turned within the hand, changed in place,
  // i: which it is, five fingers of three with the thumb first, w: how much of it. Everything here is measured from the wrist, in the hand's own frame. The ball is where reach found it, for this hand
  cup(s, i, X, w, hinge) {
    const L = this.L, H = L.fH[s], J = this.cj, c = this.cc, k = i % 3;
    const d = this.cd, o = this.cv, ax = this.cx, Z = this.cz;
    const a = k ? H[i - 1] : L.H[s ? 'R Hand' : 'L Hand'];
    if (!i) {
      const arm = L.arm[s], m = arm.Ha * 9, G = this.G, b = this.by(s), h = this.hk?.[s];
      // A receiver shapes the hand around the expected catch. Hand over
      // to the displayed ball in the last few centimetres of its flight.
      const ready = h?.cup != null && h.on && h.c ? (this.ball ? sm(.005, .035, gap(this.ball, h.c)) : 1) : 0;
      for (let j = 0; j < 3; j++) {
        const actual = G[m + j] * b[0] + G[m + 3 + j] * b[1] + G[m + 6 + j] * b[2];
        const expected = ready ? arm.pn[j] * h.on[0] + arm.hd[j] * h.on[1] : actual;
        c[j] = (actual + (expected - actual) * ready) / this.s;
      }
      this.contact = this.ball && !ready;
    }
    if (!k) for (let j = 0; j < 3; j++) J[j] = H[i][j] - a[j];
    const n = k < 2 ? H[i + 1] : H[i], f = k < 2 ? H[i] : H[i - 1], part = k < 2 ? 1 : .85;
    for (let j = 0; j < 3; j++) { o[j] = (n[j] - f[j]) * part; ax[j] = c[j] - J[j]; }
    mv(X, 0, o, d);
    const l = len(d), D = len(ax) || 1e-6;
    // Open the outside fingers from the knuckles out. Leave the
    // index and middle fingers in contact for the last push.
    const roll = this.hk?.[s]?.roll || 0;
    const lift = PEEL[Math.floor(i / 3)] * roll * w * (k + 1) / 3;
    const R = (BALL + [.013, .011, .010][k] + lift) / this.s;
    const at = Math.acos(clamp(dt3(d, ax) / (l * D), -1, 1));
    const to = Math.acos(clamp((D * D + l * l - R * R) / (2 * D * l), -1, 1));
    // Avoid curling after a ball beyond reach. A finger that would
    // intersect it must still open fully, even on a loose ball.
    w *= 1 - sm(.005, .045, D - l - R);
    const by = Math.min(clamp(at - to, -.7, k ? .95 : .60) * w, this.contact ? Math.max(-1.1, at - to) : 1);
    if (hinge) o.set(hinge); else cr(d, ax, o);
    if (len(o) > 1e-6) { nz(o); axm(o, hinge && this.hk?.[s]?.wrap != null ? by * sm(0, .5, this.cw[s]) : by, Z); mm(Z, 0, X, 0, X, 0); mv(Z, 0, d, d); } for (let j = 0; j < 3; j++) J[j] += d[j];
  }
  // From his wrist to the middle of the ball. ball: where that is drawn, if it is anywhere near him: then his fingers give way to it, too, when that hand has nothing to do with it
  by(s) { const a = this.L.arm[s].Ha * 3, b = this.cb[s]; if (this.ball) for (let k = 0; k < 3; k++) b[k] = this.ball[k] - this.P[a + k]; return b; }
  touching(s) { return !!this.ball && len(this.by(s)) < BALL + .24 * this.s; }
  // A palm slides round the ball it is on, and doesn't hop from one side of it to another when the wrist could do either. hold: the middle of the ball, at: where the wrist should be, which is kept in slid. h.slip: how fast it may, in metres a second, if not as usual. One whose way has been drawn is where it has to be
  slide(i, h, hold, at) {
    const q = this.sl[i], c = Math.cos(this.yaw), n = Math.sin(this.yaw), R = len2(h.on[0], h.on[1]), was = q ? [c * q[0] + n * q[2], q[1], -n * q[0] + c * q[2]] : h.p.map((v, k) => v - hold[k]), to = at.map((v, k) => v - hold[k]), d = to.map((v, k) => v - was[k]), l = len(d), most = this.dt * (h.slip || (h.exact ? Infinity : 2.6));
    let o = to; if (l > most) { o = was.map((v, k) => v + d[k] * most / l); const m = R / (len(o) || 1); o = o.map(v => v * m); } this.slid = [c * o[0] - n * o[2], o[1], n * o[0] + c * o[2]]; return o.map((v, k) => hold[k] + v);
  }
  // Turn the elbow about the line from shoulder to hand, from where it is wanted (p) to where it doesn't strain him. la, lp: the elbow's place along that
  // line and out from it, D the line's length, f where the fingers should point, and U his shoulder. Nor should it be inside him.
  // Turning has a price of its own, so once that alone is more than the best found, no wider turn can be better.
  ease(p, d, la, lp, D, w, f, g, U) {
    const G = this.G, o = this.L.C.Spine2 * 9, ax = [0, 1, 2].map(k => [G[o + k], G[o + 3 + k], G[o + 6 + k]]), q = Array.from(p), r = cr(d, q, [0, 0, 0]), u = [0, 0, 0], v = [0, 0, 0], H0 = [0, 1, 2].map(k => U[k] + d[k] * D), E0 = [0, 0, 0], cost = (t, best = Infinity) => { const c = Math.cos(t), s = Math.sin(t); for (let k = 0; k < 3; k++) { const out = (q[k] * c + r[k] * s) * lp; u[k] = d[k] * la + out; v[k] = d[k] * (D - la) - out; } E0[0] = U[0] + u[0]; E0[1] = U[1] + u[1]; E0[2] = U[2] + u[2]; nz(u); nz(v); const bent = Math.max(0, Math.acos(clamp(dt3(v, f), -1, 1)) - 1.0); const e = w * (strain(ax[0], ax[1], ax[2], u, v, g) + 2 * bent * bent) + .5 * t * t; return e >= best ? e : e + w * crowd(this, U, E0, H0); };
    const H = .16; let best = 0, low = cost(0); if (low < .004) return; for (let j = 1; j < 14 && .5 * (j * H) * (j * H) < low; j++) for (const t of [j * H, -j * H]) { const c = cost(t, low); if (c < low) { low = c; best = t; } } const x = cost(best - H), y = cost(best + H), k = x + y - 2 * low; if (k > 1e-6) best += clamp((x - y) / (2 * k), -.5, .5) * H;
    for (let k = 0; k < 3; k++) p[k] = q[k] * Math.cos(best) + r[k] * Math.sin(best); }
  // the elbow turns about the line from shoulder to hand at a human speed: never flips from one side to the other. p: where it should point. With nearly half a turn to go, one way round is as
  // long as the other, and if the nearer one would strain him he takes the other. free: la, lp, D and g as in ease(), for a hand that has nothing in it
  steady(i, p, d, from, keep, free) {
    const Q = this.eb || (this.eb = [null, null]), c = Math.cos(this.yaw), s = Math.sin(this.yaw), l = Q[i], o = l ? [c * l[0] + s * l[2], l[1], -s * l[0] + c * l[2]] : from; if (o) {
      const k = dt3(o, d), q = nz([o[0] - d[0] * k, o[1] - d[1] * k, o[2] - d[2] * k]), t = cr(q, p, [0, 0, 0]), a0 = Math.atan2(dt3(t, d), dt3(q, p)), an = free && Math.abs(a0) > HALF ? this.easier(q, d, a0, ...free) : a0, lim = this.dt * 12;
      if (Math.abs(an) > lim) { const x = cr(d, q, [0, 0, 0]), a = Math.sign(an) * lim; for (let j = 0; j < 3; j++) p[j] = q[j] * Math.cos(a) + x[j] * Math.sin(a); }
    } if (keep) Q[i] = [c * p[0] - s * p[2], p[1], s * p[0] + c * p[2]];
  }
  // an, or the rest of the turn the other way if his elbow would have to go through places no arm goes, and that way is a good deal easier. q: where it points now
  easier(q, d, an, la, lp, D, g) {
    const G = this.G, o = this.L.C.Spine2 * 9, [x, y, z] = [0, 1, 2].map(k => [G[o + k], G[o + 3 + k], G[o + 6 + k]]), r = cr(d, q, [0, 0, 0]), other = an - Math.sign(an) * 2 * Math.PI, worst = to => Math.max(...[.2, .4, .6, .8].map(n => { const c = Math.cos(to * n), s = Math.sin(to * n), e = q.map((v, k) => (v * c + r[k] * s) * lp); return strain(x, y, z, nz(e.map((v, k) => v + d[k] * la)), nz(e.map((v, k) => d[k] * (D - la) - v)), g); }));
    const hard = worst(an); return hard > 2 && worst(other) < hard / 2 ? other : an;
  }
  // d: from the shoulder to the hand, part of the way (w) round from where the clip has it to p. Returns where the clip's elbow points, turned along with it.
  swing(i, p, w, d) {
    const A = this.L.arm[i], P = this.P, a = A.U * 3, c = A.Ha * 3, sg = i ? -1 : 1, u = [0, 1, 2].map(k => P[c + k] - P[a + k]), v = [0, 1, 2].map(k => p[k] - P[a + k]), lu = len(u) || 1, lv = len(v) || 1, l = lu + (lv - lu) * w;
    const o = [Math.cos(this.yaw) * sg, 0, -Math.sin(this.yaw) * sg], dot = clamp(dt3(u, v) / (lu * lv), -1, 1), out = w * (1 - w) * (1 - dot), q = [0, 1, 2].map(k => u[k] / lu * (1 - w) + v[k] / lv * w + o[k] * out), m = len(q) || 1; for (let k = 0; k < 3; k++) d[k] = q[k] / m * l;
    const b = A.F * 3, e = [0, 1, 2].map(k => P[b + k] - P[a + k]), along = dt3(e, u) / (lu * lu), r = [0, 0, 0]; for (let k = 0; k < 3; k++) e[k] -= u[k] * along; mv(between(u.map(x => x / lu), q.map(x => x / m), M3()), 0, e, r); return nz(r);
  }
  // fill a skinning matrix array (column-major 4x4 per bone); uniform scale is baked in
  write(bm) { const L = this.L, G = this.G, P = this.P, S = this.s, v = this.wv || (this.wv = V()), X = this.wx || (this.wx = M3()), Y = this.wy || (this.wy = M3()), Z = this.wz || (this.wz = M3()), F = this.F, FP = this.FP || (this.FP = new Float32Array(90)), tw = [], ar = [], full = [0, 0];
    for (let s = 0; s < 2; s++) { const A = L.arm[s], I = A.Ha * 9, near = this.touching(s), fw = this.fw[s], a = Math.min(1, Math.floor(fw)), k = fw - a; for (let i = 0; i < 15; i++) { const q = this.fq || (this.fq = new Float32Array(4)), x = (a * 30 + s * 15 + i) * 4, y = x + 120; let d = 0; for (let j = 0; j < 4; j++) d += L.fing[x + j] * L.fing[y + j]; let l = 0; for (let j = 0; j < 4; j++) { q[j] = L.fing[x + j] * (1 - k) + (d < 0 ? -k : k) * L.fing[y + j]; l += q[j] * q[j]; } l = 1 / Math.sqrt(l); for (let j = 0; j < 4; j++) q[j] *= l; for (const [gw, B] of [[this.gr[s], L.hookQ], [this.pt[s], L.tipQ], [this.sh[s].three, L.shapeQ.three], [this.sh[s].fist, L.shapeQ.fist], [this.sh[s].rest * (1 - this.sh[s].fist), L.shapeQ.rest]]) if (gw > .01) { const o = (s * 15 + i) * 4; let e = 0; for (let j = 0; j < 4; j++) e += q[j] * B[o + j]; l = 0; for (let j = 0; j < 4; j++) { q[j] = q[j] * (1 - gw) + (e < 0 ? -gw : gw) * B[o + j]; l += q[j] * q[j]; } l = 1 / Math.sqrt(l); for (let j = 0; j < 4; j++) q[j] *= l; }
      if (i >= 3 && (this.hw[s] > .001 || this.hk?.[s]?.dunk || this.hk?.[s]?.wrap != null)) {
        this.dunkFinger(s, i, q, X);
        if (near) this.cup(s, i, X, 0, L.palms[s].ax);
      } else {
        q2m(q, 0, X, 0);
        if (this.cw[s] > .01 || near) this.cup(s, i, X, this.cw[s]);
      }
      const o = (s * 15 + i); mm(G, I, X, 0, F, o * 9); const pi = L.fpar[i], H = L.fH[s][i], hp = pi < 0 ? L.H[s ? 'R Hand' : 'L Hand'] : L.fH[s][pi]; for (let j = 0; j < 3; j++) v[j] = (H[j] - hp[j]) * S; mv(pi < 0 ? G : F, pi < 0 ? I : (s * 15 + pi) * 9, v, v); for (let j = 0; j < 3; j++) FP[o * 3 + j] = v[j] + (pi < 0 ? P[A.Ha * 3 + j] : FP[(s * 15 + pi) * 3 + j]); }
      // forearm twist, then shoulder twist
      const ang = (B, H, ax) => { mT(G, B, X); mm(X, 0, H, 0, Y, 0); const t = Y[0] + Y[4] + Y[8]; let w = Math.sqrt(Math.max(0, 1 + t)) / 2, x, y, z; if (w > .1) { x = (Y[7] - Y[5]) / (4 * w); y = (Y[2] - Y[6]) / (4 * w); z = (Y[3] - Y[1]) / (4 * w); } else { x = Math.sqrt(Math.max(0, 1 + Y[0] - Y[4] - Y[8])) / 2; y = Math.sqrt(Math.max(0, 1 - Y[0] + Y[4] - Y[8])) / 2; z = Math.sqrt(Math.max(0, 1 - Y[0] - Y[4] + Y[8])) / 2; if (Y[7] < Y[5]) x = -x; if (Y[2] < Y[6]) y = -y; if (Y[3] < Y[1]) z = -z; } let r = 2 * Math.atan2(x * ax[0] + y * ax[1] + z * ax[2], w); return Math.atan2(Math.sin(r), Math.cos(r)); };
      const hand = this.hh || (this.hh = M3()); for (let j = 0; j < 9; j++) hand[j] = G[I + j]; tw[s] = clamp(ang(A.F * 9, hand, A.f), -2.2, 2.2); const p1 = this.p1 || (this.p1 = V()), p2 = this.p2 || (this.p2 = V()); mv(G, A.c * 9, A.u, p1); mv(G, A.U * 9, A.u, p2); { const c = L.C.Spine2 * 9; full[s] = sm(...BUNCHED, p2[0] * G[c + 1] + p2[1] * G[c + 4] + p2[2] * G[c + 7]); } between(p1, p2, Z); const sw = (this.sw || (this.sw = [M3(), M3()]))[s]; mm(Z, 0, G, A.c * 9, sw, 0); for (let j = 0; j < 9; j++) hand[j] = G[A.U * 9 + j]; mT(sw, 0, X); mm(X, 0, hand, 0, Y, 0); { const t = Y[0] + Y[4] + Y[8], w = Math.sqrt(Math.max(1e-4, 1 + t)) / 2; ar[s] = 2 * Math.atan2(((Y[7] - Y[5]) * A.u[0] + (Y[2] - Y[6]) * A.u[1] + (Y[3] - Y[1]) * A.u[2]) / (4 * w), w); ar[s] = Math.atan2(Math.sin(ar[s]), Math.cos(ar[s])); } }
    L.bones.forEach((b, i) => { let m = G, o = 0, px, py, pz; const C = L.C; if (b.k === 0) { o = b.c * 9; px = P[b.c * 3]; py = P[b.c * 3 + 1]; pz = P[b.c * 3 + 2]; } else if (b.k === 1) { const f = b.s * 15 + b.f; m = F; o = f * 9; px = FP[f * 3]; py = FP[f * 3 + 1]; pz = FP[f * 3 + 2]; } else if (b.k === 2) { const A = L.arm[b.s]; axm(A.f, tw[b.s] * b.r, X); mm(G, A.F * 9, X, 0, Y, 0); m = Y; px = P[A.F * 3]; py = P[A.F * 3 + 1]; pz = P[A.F * 3 + 2]; } else if (b.k === 3) { const A = L.arm[b.s], lim = 1.2217, d = lim * Math.tanh(ar[b.s] * .88 / lim); axm(A.u, ar[b.s] - d * b.r, X); mm(this.sw[b.s], 0, X, 0, Y, 0); m = Y; px = P[A.U * 3]; py = P[A.U * 3 + 1]; pz = P[A.U * 3 + 2]; } else { o = C.Head * 9; const h = L.H.Head; v[0] = (b.H[0] - h[0]) * S; v[1] = (b.H[1] - h[1]) * S; v[2] = (b.H[2] - h[2]) * S; v[0] *= this.hd; v[1] *= this.hd; v[2] *= this.hd; mv(G, o, v, v);
      if (b.eye) {
        // The globe extends 17.5 mm to meet the eyelids. Match the travel
        // of a pupil about 13 mm from its pivot, or a glance overshoots.
        const travel = .013 / .0175;
        const yaw = this.eye[0] - Math.sign(b.H[0]) * (this.eye[3] || 0);
        axm([0, 1, 0], yaw * travel, X);
        axm([1, 0, 0], -this.eye[1] * travel, Z);
        mm(X, 0, Z, 0, X, 0); mm(G, o, X, 0, Y, 0); m = Y; o = 0;
        const k = 1 - .07 * (this.eye[2] || 0); // sit back under a closed lid
        for (let j = 0; j < 9; j++) Y[j] *= k;
      }
      px = P[C.Head * 3] + v[0]; py = P[C.Head * 3 + 1] + v[1]; pz = P[C.Head * 3 + 2] + v[2]; }
      const Q = this.st && this.st[i]; if (Q) { mm(m, o, Q, 0, Y, 0); m = Y; o = 0; } let H = b.H; if (b.k === 3 && full[b.s] > .01) { const u = full[b.s] * (b.r === 1 ? 1 : LESS), [E, off] = this.L.arm[b.s].full; for (let j = 0; j < 9; j++) Z[j] = (j % 4 ? 0 : 1) + E[j] * u; mm(m, 0, Z, 0, X, 0); m = X; o = 0; H = v; for (let j = 0; j < 3; j++) v[j] = b.H[j] - off[j] * u; } const e = i * 16; bm[e] = m[o] * S; bm[e + 1] = m[o + 3] * S; bm[e + 2] = m[o + 6] * S; bm[e + 3] = 0; bm[e + 4] = m[o + 1] * S; bm[e + 5] = m[o + 4] * S; bm[e + 6] = m[o + 7] * S; bm[e + 7] = 0; bm[e + 8] = m[o + 2] * S; bm[e + 9] = m[o + 5] * S; bm[e + 10] = m[o + 8] * S; bm[e + 11] = 0; bm[e + 12] = px - (bm[e] * H[0] + bm[e + 4] * H[1] + bm[e + 8] * H[2]); bm[e + 13] = py - (bm[e + 1] * H[0] + bm[e + 5] * H[1] + bm[e + 9] * H[2]); bm[e + 14] = pz - (bm[e + 2] * H[0] + bm[e + 6] * H[1] + bm[e + 10] * H[2]); bm[e + 15] = 1; }); }
  // Where the joint of his shoulder is, left or right, before it comes up with the arm, or forward for one across his chest. How far a man reaches goes by this, so what his body does about it changes no game
  shoulder(i) { return this.sj && this.sj[i] ? [...this.sj[i]] : this.bone(i ? 'R UpperArm' : 'L UpperArm', [0, 0, 0]); }
  bone(n, o) { const i = this.L.C[n] * 3; o[0] = this.P[i]; o[1] = this.P[i + 1]; o[2] = this.P[i + 2]; return o; }
}
