// Cuts one clip out of a performance, following its recipe in clips.json, and measures how clean it came out.
import { about, mul, turn } from './bvh.js';
import { retarget, places, sole, palm, facing, quat } from './retarget.js';
import { CT, GRAVITY } from '../../src/game/court.js';
const FLOOR = CT.B; // the middle of a ball lying on the floor
const mix = (a, b, k) => a + (b - a) * k, smooth = u => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); }, gap = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), r5 = v => +v.toFixed(5);
export const pack = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
function nlerp(a, b, k) { const g = a.reduce((s, v, i) => s + v * b[i], 0) < 0 ? -k : k, o = a.map((v, i) => v * (1 - k) + b[i] * g), l = Math.hypot(...o); return o.map(v => v / l); }

// The way the clip should face, for each frame: where he was heading, or where his hips pointed at the start or the end. A man who runs
// round a bend needs follow, which takes the bend out, because the game turns the player itself. `turn` adds degrees to the left.
function headings({ face = 'travel', turn: more = 0 }, F, skip) {
  if (face === 'follow') { // the straight line that fits his hips best
    let y = facing(F[0]), was = y; const l = F.map(f => { const a = facing(f), d = Math.atan2(Math.sin(a - was), Math.cos(a - was)); was = a; return y += d; }), n = l.length, mx = (n - 1) / 2, my = l.reduce((a, b) => a + b) / n, k = l.reduce((s, v, i) => s + (i - mx) * (v - my), 0) / l.reduce((s, _, i) => s + (i - mx) ** 2, 0);
    return l.map((_, i) => my + k * (i - mx) + more * Math.PI / 180);
  }
  const y = heading(face, F[skip], F.at(-1)) + more * Math.PI / 180; return F.map(() => y);
}
function heading(face, first, last) {
  const go = [last.hips[0] - first.hips[0], last.hips[2] - first.hips[2]], y = face === 'start' ? facing(first) : face === 'end' ? facing(last) : face === 'travel' ? Math.atan2(...go) : NaN;
  if (Number.isNaN(y)) throw new Error(`face should be travel, follow, start or end, not ${face}`); if (face === 'travel' && Math.hypot(...go) < .15) throw new Error('he hardly moves, so face has to be start or end'); return y;
}
// The ball is not in the capture. It lies in the hand while a hand has it, and between two hands it goes to the floor and back.
// holds: [hand, seconds from, to], in order. src/game/dribble.js plays them, and expects two for a change of hands.
function ballTrack(holds, hand, n, fps) {
  const at = i => hand[Math.min(n - 1, Math.max(0, i))], out = [];
  for (let i = 0; i < n; i++) {
    const t = i / fps, h = holds.find(h => t >= h[1] - 1e-6 && t <= h[2] + 1e-6); if (h) { out.push(at(i)[h[0]]); continue; }
    const a = holds.findLast(h => h[2] < t), b = holds.find(h => h[1] > t); if (!a || !b) { out.push(at(i)[(a || b)[0]]); continue; }
    const A = at(Math.round(a[2] * fps))[a[0]], B = at(Math.round(b[1] * fps))[b[0]], T = b[1] - a[2], u = (t - a[2]) / T, da = A[1] - FLOOR, db = B[1] - FLOOR, d = T / 2, s = t - a[2];
    const y = s < d ? A[1] - (da / d - GRAVITY * d / 2) * s - GRAVITY * s * s / 2 : FLOOR + (db / d + GRAVITY * d / 2) * (s - d) - GRAVITY * (s - d) ** 2 / 2; out.push([mix(A[0], B[0], u), Math.max(FLOOR, y), mix(A[2], B[2], u)]);
  } return out;
}

export function cut(bvh, rig, recipe) {
  const { from, to, fps = 60, loop = false, ball, ev = {} } = recipe, { core } = rig, src = retarget(bvh, rig), last = bvh.count - 1, n = Math.round((to - from) * fps) + (loop ? 0 : 1), blend = loop ? Math.round(.2 * fps) : 0;
  const frame = t => Math.round(t / bvh.dt); if (!(to > from)) throw new Error('`to` should come after `from`'); if (frame(from) - Math.round(blend / fps / bvh.dt) < 1 || frame(to) > last) throw new Error(`the take runs from 0 to ${(last * bvh.dt).toFixed(2)} s${loop ? ', and a loop needs 0.2 s before `from`' : ''}`);
  // the floor: where his soles are when they are down, over the whole take
  const low = []; for (let i = 1; i < bvh.count; i += Math.max(1, Math.round(.05 / bvh.dt))) { const P = places(src.at(i), rig); low.push(Math.min(sole(P, 'L', rig), sole(P, 'R', rig))); } low.sort((a, b) => a - b); const floor = low[Math.floor(low.length * .2)];
  const F = []; for (let i = -blend; i < n; i++) F.push(src.at(frame(from + i / fps))); const Y = headings(recipe, F, blend).map(y => about([0, 1, 0], -y)), path = [[0, 0]];
  for (let i = 1; i < F.length; i++) { const s = turn(Y[i], [F[i].hips[0] - F[i - 1].hips[0], 0, F[i].hips[2] - F[i - 1].hips[2]]); path.push([path[i - 1][0] + s[0], path[i - 1][1] + s[2]]); } const o = path[blend];
  const flat = F.map(({ R, hips }, i) => ({ hips: [path[i][0] - o[0], hips[1] - floor, path[i][1] - o[1]], R: Object.fromEntries(core.map(b => [b, mul(Y[i], R[b])])) }));
  let P = flat.slice(blend).map(({ R, hips }) => ({ hips, q: core.map(b => quat(R[b])) }));
  for (const b of ['L Toe0', 'R Toe0']) { // the capture is noisy here
    const j = core.indexOf(b), q = P.map(p => p.q[j]); P.forEach((p, i) => { let a = q[i]; for (let k = 1; k <= 3; k++) for (const e of [i - k, i + k]) a = nlerp(a, q[Math.min(n - 1, Math.max(0, e))], 1 / (2 * k + (e > i ? 1 : 0))); p.q[j] = a; });
  }
  if (loop) { // the end runs into what came before the start, so the last frame leads to the first
    const go = [0, 2].map(k => (P[n - 1].hips[k] - P[0].hips[k]) * n / (n - 1)); for (let i = 0; i < blend; i++) { const k = smooth((i + 1) / (blend + 1)), a = P[n - blend + i], b = flat[i]; a.q = a.q.map((q, j) => nlerp(q, quat(b.R[core[j]]), k)); a.hips = a.hips.map((v, j) => mix(v, b.hips[j] + (j === 1 ? 0 : go[j / 2]), k)); }
  }
  const M = P.map(({ hips, q }) => { const R = Object.fromEntries(core.map((b, i) => [b, matrix(q[i])])), at = places({ R, hips }, rig); return { R, hips, at }; }), was = F.slice(blend).map(f => places(f, rig));
  const hands = M.map(m => ({ L: palm(m, m.at, 'L', rig), R: palm(m, m.at, 'R', rig) })), track = ball && ballTrack(ball, hands, n, fps), way = gap([M[0].hips[0], M[0].hips[2]], [M.at(-1).hips[0], M.at(-1).hips[2]]);
  const Q = new Int16Array(n * core.length * 4), R = new Float32Array(n * 3); P.forEach(({ q, hips }, f) => { q.forEach((v, b) => v.forEach((x, k) => { Q[(f * core.length + b) * 4 + k] = Math.round(x * 32767); })); R.set(hips, f * 3); });
  const clip = { n, loop: loop ? 1 : 0, dur: r5(loop ? n / fps : (n - 1) / fps), stride: loop ? r5(way * n / (n - 1)) : 0, ev, ...(ev.still != null ? { down: steps(was, fps) } : {}), ...(ball ? { hold: ball.map(([h, a, b]) => [h, a, b]) } : {}), q: pack(Q), r: pack(R), ...(track ? { ball: pack(new Float32Array(track.flat())) } : {}) };
  return { clip, report: { frames: n, ...faults(M, was, track, core, rig, fps) } };
}
// When each foot is on the floor, in seconds, for a step out of a standstill or into one: [[from, to], ...] for his left and then his right. A foot goes by its speed alone, because a capture puts the
// ball of a planted foot anywhere up to ten centimetres off the floor. Anything shorter than SHORT is a wobble.
const PLANTED = 1.3, SHORT = .05;
function steps(P, fps) {
  return ['L Toe0', 'R Toe0'].map(b => {
    const fast = i => { const a = P[Math.max(0, i - 1)][b], c = P[Math.min(P.length - 1, i + 1)][b]; return Math.hypot(c[0] - a[0], c[2] - a[2]) * fps / (Math.min(P.length - 1, i + 1) - Math.max(0, i - 1)) > PLANTED; }, out = [];
    P.forEach((_, i) => { if (fast(i)) return; const l = out.at(-1), t = i / fps; if (l && t - l[1] < SHORT) l[1] = t; else out.push([t, t]); }); return out.filter(([a, c]) => c - a >= SHORT).map(l => l.map(r5));
  });
}
const matrix = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
// What usually goes wrong: a planted foot that slides (metres a second, in the performance itself), feet below the floor (metres), a joint that jumps
// between two frames (degrees), and a ball that moves faster than a man can throw it.
function faults(M, was, track, core, rig, fps) {
  let slide = 0, planted = 0, sunk = 0, jump = 0, where = '', fast = 0;
  for (let i = 1; i < M.length; i++) {
    for (const s of ['L', 'R']) { const a = M[i - 1].at, b = M[i].at, h = sole(b, s, rig); sunk = Math.max(sunk, -h); if (h < .03 && sole(a, s, rig) < .03) { slide += gap(...[was[i - 1], was[i]].map(P => [P[`${s} Toe0`][0], P[`${s} Toe0`][2]])) * fps; planted++; } }
    for (const b of core) { const A = M[i - 1].R[b], B = M[i].R[b], c = (A.reduce((s, v, k) => s + v * B[k], 0) - 1) / 2, d = Math.acos(Math.min(1, Math.max(-1, c))) * 180 / Math.PI; if (d > jump) { jump = d; where = `${b} at ${(i / fps).toFixed(2)} s`; } }
    if (track) fast = Math.max(fast, gap(track[i - 1], track[i]) * fps);
  } return { slide: planted ? slide / planted : 0, sunk, jump: jump * fps / 60, where, fast };
}
export const complaints = r => [r.slide > .6 && `a planted foot slides at ${r.slide.toFixed(2)} m/s`, r.sunk > .06 && `a foot goes ${(r.sunk * 100).toFixed(0)} cm into the floor`, r.jump > 30 && `${r.where} jumps ${r.jump.toFixed(0)} degrees in a frame`, r.fast > 14 && `the ball reaches ${r.fast.toFixed(0)} m/s`].filter(Boolean);
