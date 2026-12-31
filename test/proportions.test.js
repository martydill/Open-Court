// The finished bodies, measured on the real mesh with a tape: nobody has sticks for arms or a trunk that spreads towards the waist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { Rig, unpack } from '../src/animation/anim.js';
import { swell } from '../src/animation/idles.js';
import { carve, shoulders } from '../src/characters/neck.js';
import { Flesh } from '../src/characters/flesh.js';
import { fitWaist } from '../src/characters/waist.js';
import { lib, motionJson } from './helpers.js';

const g = motionJson(), H = g.H, M = g.geo.meta, u = n => unpack(g.geo.data[n], g.geo.shape[n]).slice(), ix = u('idx'), N = u('nor'), si = u('si'), sw = u('sw'), groups = []; M.groups.reduce((o, n) => { groups.push([o, o + n]); return o + n; }, 0);
const P = Float32Array.from(u('pos'), v => M.pos[0] + v / 65535 * M.pos[1]), SKIN = 1, SHIRT = 5; carve(P, N); shoulders(P, N); fitWaist(P, si, sw, ix, groups[SHIRT], groups[6]); const flesh = new Flesh(P, si, sw, ix, groups, g.bones, H);
const at = v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], gap = (a, b) => Math.hypot(...H[b].map((v, i) => v - H[a][i]));
// Where a plane cuts part of the mesh: each edge that crosses it as [point, point, how far along]. side: height of a point over the plane, near: whether it counts
function cut(group, side, near) {
  const edges = new Map(), [a, b] = groups[group]; for (let i = a; i < b; i++) { const v = ix[i], w = ix[(i - a) % 3 === 2 ? i - 2 : i + 1]; if (!near(v) || !near(w)) continue; const s = side(v), t = side(w); if (s < 0 !== t < 0) edges.set(Math.min(v, w) + ',' + Math.max(v, w), [v, w, s / (s - t)]); }
  return [...edges.values()];
}
function limb(from, to, share) { // across a limb, part of the way along it
  const A = H[from], l = gap(from, to), e = H[to].map((v, i) => (v - A[i]) / l), r = v => at(v).map((x, i) => x - A[i]), n = Math.hypot(e[0], e[1]), X = [e[1] / n, -e[0] / n, 0], Y = [e[1] * X[2] - e[2] * X[1], e[2] * X[0] - e[0] * X[2], e[0] * X[1] - e[1] * X[0]];
  return { X, Y, edges: cut(SKIN, v => dot(r(v), e) - share * l, v => { const p = r(v), q = dot(p, e); return Math.hypot(...p.map((x, i) => x - q * e[i])) < .13; }) };
}
const level = y => ({ X: [1, 0, 0], Y: [0, 0, 1], edges: cut(SHIRT, v => P[v * 3 + 1] - y, v => Math.abs(P[v * 3]) < .26) });
const TAPE = { arm: limb('L UpperArm', 'L Forearm', .55), fore: limb('L Forearm', 'L Hand', .2), chest: level(1.40), waist: level(1.15), belly: level(1.29) };
// the length of a tape pulled round some points
function round(p) { p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = l => { const o = []; for (const c of l) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (c[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (c[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(c); } return o.slice(0, -1); }, h = [...half(p), ...half([...p].reverse())]; return h.reduce((a, q, i) => a + Math.hypot(q[0] - h[(i + 1) % h.length][0], q[1] - h[(i + 1) % h.length][1]), 0); }
// girths and widths of one man in centimetres, and his arm from the shoulder to the wrist, all in the pose the model was made in
function sizes(p) {
  const { b } = p.look, q = P.slice(), { st } = new Rig(lib(), p.s, b), out = { reach: (gap('L UpperArm', 'L Forearm') + gap('L Forearm', 'L Hand')) * b.arm }; flesh.apply(q, new Int8Array(N), b);
  const put = v => { const o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = sw[v * 4 + k] / 255, e = si[v * 4 + k], S = st[e], h = H[g.bones[e]]; if (!w) continue; const d = h.map((x, i) => q[v * 3 + i] - x); for (let i = 0; i < 3; i++) o[i] += w * (h[i] + (S ? S[i * 3] * d[0] + S[i * 3 + 1] * d[1] + S[i * 3 + 2] * d[2] : d[i])); } return o; };
  for (const k in TAPE) { const { X, Y, edges } = TAPE[k], l = edges.map(([v, w, f]) => { const a = put(v), c = put(w), m = a.map((x, i) => x + (c[i] - x) * f); return [dot(m, X), dot(m, Y)]; }), x = l.map(a => a[0]); out[k] = round(l) * p.s * 100; out[k + 'Wide'] = (Math.max(...x) - Math.min(...x)) * p.s * 100; out[k + 'Front'] = Math.max(...l.map(a => a[1])); } return out;
}
const men = TEAMS.flatMap(t => t.roster).map(p => ({ p, z: sizes(p) })), avg = (l, k) => l.reduce((a, m) => a + m.z[k], 0) / l.length, each = f => { for (const { p, z } of men) f(z, `${p.first} ${p.name}, ${p.type}, ${p.lb} lb`, p); };

test('arms are as thick as those of professionals', () => {
  each((z, who) => { assert.ok(z.arm > 29 && z.arm < 49, `${who}: upper arm ${z.arm.toFixed(1)} cm round`); assert.ok(z.fore > 24.5 && z.fore < 39, `${who}: forearm ${z.fore.toFixed(1)} cm round`); });
  const light = men.filter(m => m.p.lb < 175), heavy = men.filter(m => m.p.lb > 250); assert.ok(avg(light, 'arm') > 33, `${avg(light, 'arm')}`); assert.ok(avg(heavy, 'arm') > avg(light, 'arm') + 6);
});
test('no arm is long and thin', () => each((z, who, p) => assert.ok(z.arm / (z.reach * p.s * 100) > .42, `${who}: ${(z.arm / (z.reach * p.s * 100)).toFixed(3)}`)));
test('arms are about as long as each other for the height', () => { const m = avg(men, 'reach'); each((z, who) => assert.ok(Math.abs(z.reach / m - 1) < .025, `${who}: ${(z.reach / m).toFixed(3)}`)); });
test('trunks don’t spread towards the waist', () => {
  each((z, who, p) => assert.ok(z.waistWide / z.chestWide < (p.look.w.fat > .14 ? 1.21 : 1.15), `${who}: waist ${z.waistWide.toFixed(1)} cm wide, chest ${z.chestWide.toFixed(1)} cm`)); assert.ok(avg(men, 'waistWide') < avg(men, 'chestWide'));
});
test('the shirt tapers gradually from chest to waist, even on broad builds', () => {
  each((z, who) => {
    assert.ok(z.chestWide < 1.20 * z.waistWide, `${who}: chest to waist ${(z.chestWide / z.waistWide).toFixed(2)}`);
    assert.ok(z.chestWide < 1.16 * z.bellyWide, `${who}: chest to midriff ${(z.chestWide / z.bellyWide).toFixed(2)}`);
  });
});
test('crossed arms know how far out the front of every shirt is', () => {
  const off = [[1.29, 'bellyFront'], [1.40, 'chestFront']].flatMap(([u, k]) => { const l = men.map(({ p, z }) => [z[k] - swell(new Rig(lib(), p.s, p.look.b).broad, u), p.name]), m = l.reduce((a, q) => a + q[0], 0) / l.length; return l.map(q => [q[0] - m, `${q[1]} at ${u}`]); });
  for (const [d, who] of off) assert.ok(Math.abs(d) < .008, `${who}: ${(d * 1000).toFixed(1)} mm out`);
});

test('the base shoulder caps stay within 52–55 cm across at collarbone height', () => {
  const edges = cut(SKIN, v => P[3 * v + 1] - 1.63, () => true);
  const x = edges.map(([v, w, t]) => (1 - t) * P[3 * v] + t * P[3 * w]);
  const span = Math.max(...x) - Math.min(...x);
  assert.ok(span > .52 && span < .55, `${span * 100} cm across`);
});

test('even a sloping shoulder meets the upper arm close to the strap', () => {
  for (const sign of [-1, 1]) {
    const height = (group, x) => {
      const edges = cut(group, v => sign * P[3 * v] - x, v => P[3 * v + 1] > 1.5);
      return q => Math.max(...edges.map(([v, w, t]) => (1 - t) * q[3 * v + 1] + t * q[3 * w + 1]));
    };
    const strap = height(SHIRT, .105), cap = height(SKIN, .23);
    const drop = slope => {
      const q = P.slice();
      flesh.apply(q, N.slice(), { slope });
      return strap(q) - cap(q);
    };
    const square = drop(-1), sloped = drop(1);
    assert.ok(square > 0 && square < sloped && sloped < .070, [square, sloped].join(', '));
  }
});
