// An arm tensed for show, on the real player mesh: where it swells, and that the finer mesh it needs has no gaps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unpack } from '../src/animation/anim.js';
import { FULL } from '../src/animation/effort.js';
import { ARMS, FINE, LIMBS, finest } from '../src/characters/finer.js';
import { Flesh, MIDDLE } from '../src/characters/flesh.js';
import { motionJson } from './helpers.js';

const g = motionJson(), { H, geo: { meta: M } } = g, u = n => unpack(g.geo.data[n], g.geo.shape[n]), dq = n => Float32Array.from(u(n), v => M[n][0] + v / 65535 * M[n][1]), S = []; M.groups.reduce((o, n) => { S.push([o, o + n]); return o + n; }, 0);
const was = { pos: dq('pos'), nor: u('nor'), uv: dq('uv'), si: u('si'), sw: u('sw'), more: [u('ao')] }, ix = u('idx'), n0 = was.pos.length / 3, now = finest(was, ix, ...S[1], ARMS, FINE, 1), n1 = now.pos.length / 3, at = (P, v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const spot = (P, v) => at(P, v).map(x => Math.round(x * 2e4)).join();
// edges, by place, that only one triangle of the skin has
const open = (P, ix, from, to) => { const m = new Map(); for (let i = from; i < to; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = [spot(P, ix[i + a]), spot(P, ix[i + b])].sort().join('|'); m.set(k, (m.get(k) || 0) + 1); } return [...m.values()].filter(k => k === 1).length; };

test('the arms get more points, and nothing else changes', () => {
  assert.ok(n1 > n0 + 4000 && n1 < n0 + 8000, `${n1 - n0} more`); assert.ok(n1 < 65536); const his = ARMS(was.pos); for (let v = 0; v < n0; v++) { const off = Math.hypot(...at(now.pos, v).map((x, k) => x - was.pos[v * 3 + k])); assert.ok(off < (his(v) ? .015 : 1e-9), `${v} moved ${off}`); } assert.equal(now.ix.length, ix.length + now.added); assert.deepEqual(now.ix.slice(0, S[1][0]), ix.slice(0, S[1][0])); assert.deepEqual(now.ix.slice(S[1][1] + now.added), ix.slice(S[1][1]));
  for (let v = n0; v < n1; v++) { assert.equal(now.sw[v * 4] + now.sw[v * 4 + 1] + now.sw[v * 4 + 2] + now.sw[v * 4 + 3], 255); assert.ok(at(now.pos, v).every(Number.isFinite)); } assert.equal(now.more[0].length, n1);
});
test('no triangle on the arms is big enough to be seen, and light and bones change evenly from one point to the next', () => {
  const his = ARMS(now.pos); let long = 0, turn = 0, jump = 0; for (let i = S[1][0]; i < S[1][1] + now.added; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]].map(e => e.map(k => now.ix[i + k]))) { if (!his(a) || !his(b)) continue; const l = Math.hypot(...at(now.pos, a).map((x, k) => x - now.pos[b * 3 + k])); long = Math.max(long, l); turn = Math.max(turn, Math.acos(Math.min(1, dot(at(now.nor, a), at(now.nor, b)) / 127 ** 2))); const w = new Map(); for (let k = 0; k < 4; k++) { w.set(now.si[a * 4 + k], (w.get(now.si[a * 4 + k]) || 0) + now.sw[a * 4 + k]); w.set(now.si[b * 4 + k], (w.get(now.si[b * 4 + k]) || 0) - now.sw[b * 4 + k]); } jump = Math.max(jump, ...[...w.values()].map(Math.abs)); }
  assert.ok(long < .030, `an edge of ${long} m`); assert.ok(turn < .7, `light turns by ${turn}`); assert.ok(jump < 100, `bones jump by ${jump}`);
});
test('no gap opens where the finer part begins', () => {
  const inside = (P, ix, from, to) => { const seen = new Map(); for (let i = from; i < to; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = [spot(P, ix[i + a]), spot(P, ix[i + b])].sort().join('|'); seen.set(k, (seen.get(k) || 0) + 1); } return seen; }, m = inside(now.pos, now.ix, S[1][0], S[1][1] + now.added), old = inside(was.pos, ix, ...S[1]);
  const wide = at => { const [x, y] = at.split(',').map(v => v / 2e4); return Math.abs(x) > .27 && y > 1.05 && y < 1.55; }; let gaps = 0; for (const [k, c] of m) if (c === 1 && !(old.get(k) === 1) && k.split('|').every(wide)) gaps++; assert.equal(gaps, 0); assert.ok(open(now.pos, now.ix, S[1][0], S[1][1] + now.added) < open(was.pos, ix, ...S[1]) * 2 + 1);
});
test('the biceps rises in one smooth dome, highest in the middle of what shows of the upper arm, and is gone well before the elbow; the triceps and the shoulder swell too', () => {
  const groups = S.map(([a, b], i) => [a + (i > 1 ? now.added : 0), b + (i ? now.added : 0)]), F = new Flesh(now.pos, now.si, now.sw, now.ix, groups, g.bones, H), skin = [...new Set(now.ix.subarray(...groups[1]))];
  for (const s of ['L', 'R']) {
    const sg = s === 'L' ? 1 : -1, A = H[`${s} UpperArm`], E = H[`${s} Forearm`].map((v, i) => v - A[i]), l = Math.hypot(...E), d = E.map(v => v / l), h = H[`${s} Hand`].map((v, i) => v - H[`${s} Forearm`][i]), k = dot(h, d), f0 = h.map((v, i) => v - d[i] * k), f = f0.map(v => v / Math.hypot(...f0)), o0 = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], o = o0[0] * sg + o0[1] < 0 ? o0.map(v => -v) : o0;
    const most = (from, to, side, w) => { let m = -1; for (const v of skin) { const p = at(now.pos, v); if (p[0] * sg < .2) continue; const r = p.map((x, i) => x - A[i]), t = dot(r, d) / l; if (t < from || t > to) continue; const [e, q] = MIDDLE.upper(t), a = Math.atan2(dot(r, o) - q, dot(r, f) - e); if (Math.hypot(dot(r, o) - q, dot(r, f) - e) > .11 || Math.abs(Math.atan2(Math.sin(a - side), Math.cos(a - side))) > w) continue; const m1 = at(F.flex.d, v).map((x, i) => x + FULL * F.pump.d[v * 3 + i]), out = f.map((x, i) => x * Math.cos(a) + o[i] * Math.sin(a)); m = Math.max(m, dot(m1, out)); } return m; };
    const peak = most(.32, .44, 0, .5), near = most(.10, .18, 0, .5), far = most(.60, .68, 0, .5), low = most(.80, .88, 0, .5), back = most(.4, .6, Math.PI, .5); assert.ok(peak > .042 && peak < .058, `${s} biceps ${peak}`); assert.ok(near < peak * .5 && far < peak * .4, `${s} not in the middle: ${near}, ${peak}, ${far}`); assert.ok(low < peak * .1, `${s} elbow ${low}`); assert.ok(back > .010 && back < peak / 2, `${s} triceps ${back}`); assert.ok(most(0, .12, .7, .6) > .008, `${s} shoulder`);
  }
});

test('bending either elbow lifts the upper forearm and leaves the wrist still', () => {
  const groups = S.map(([a, b], i) => [a + (i > 1 ? now.added : 0), b + (i ? now.added : 0)]);
  const { pump } = new Flesh(now.pos, now.si, now.sw, now.ix, groups, g.bones, H);
  for (const side of ['L', 'R']) {
    const elbow = H[side + ' Forearm'], axis = H[side + ' Hand'].map((x, i) => x - elbow[i]);
    let peak = 0, wrist = 0;
    for (const v of new Set(now.ix.subarray(...groups[1]))) {
      const offset = at(now.pos, v).map((x, i) => x - elbow[i]), t = dot(offset, axis) / dot(axis, axis);
      if (Math.hypot(...offset.map((x, i) => x - t * axis[i])) > .09) continue;
      const shift = Math.hypot(...at(pump.d, v));
      if (t > .15 && t < .4) peak = Math.max(peak, shift);
      if (t > .85 && t < 1) wrist = Math.max(wrist, shift);
    }
    assert.ok(peak > .003 && peak < .005, side + ' forearm ' + peak);
    assert.ok(wrist < .0001, side + ' wrist ' + wrist);
  }
});

test('resting muscle definition follows the build and stops before hands and feet', () => {
  const mesh = finest(was, ix, ...S[1], LIMBS, FINE, 1);
  const groups = S.map(([a, b], i) => [a + (i > 1 ? mesh.added : 0), b + (i ? mesh.added : 0)]);
  const flesh = new Flesh(mesh.pos, mesh.si, mesh.sw, mesh.ix, groups, g.bones, H);
  const sculpt = cut => {
    const p = mesh.pos.slice();
    flesh.apply(p, mesh.nor.slice(), { cut });
    return p;
  };
  const lean = sculpt(1.2), soft = sculpt(.6), skin = new Set(mesh.ix.subarray(...groups[1]));
  const shift = (p, v) => Math.hypot(...at(p, v).map((x, i) => x - mesh.pos[v * 3 + i]));
  assert.ok(mesh.pos.length / 3 < 65536);
  assert.ok(mesh.pos.length / 3 - n1 < 3000);
  for (const sign of [-1, 1]) {
    let shoulder = 0, upper = 0, fore = 0, calf = 0, thigh = 0, count = 0;
    for (const v of skin) {
      const [x, y] = at(mesh.pos, v);
      if (sign * x <= 0) continue;
      const d = shift(lean, v);
      assert.ok(d < .009 && Math.abs(d - 2 * shift(soft, v)) < .000001);
      if (y < .2 || Math.abs(x) > .68) assert.ok(d < .00001);
      if (y > 1.55) shoulder = Math.max(shoulder, d);
      if (y > 1.4 && y < 1.55) upper = Math.max(upper, d);
      if (y > 1.15 && y < 1.38) fore = Math.max(fore, d);
      if (y > .65 && y < .735) thigh = Math.max(thigh, d);
      if (y > .265 && y < .625) { count++; calf = Math.max(calf, d); }
    }
    assert.ok(thigh > .002 && thigh < .007, String(thigh));
    assert.ok(count > 1000 && shoulder > .005 && upper > .004 && fore > .003 && calf > .005,
      [count, shoulder, upper, fore, calf].join(', '));
  }
});

test('knee flex and shoulder reach have bounded relief on both sides', () => {
  const groups = S.map(([a, b], i) => [a + (i > 1 ? now.added : 0), b + (i ? now.added : 0)]);
  const { flex } = new Flesh(now.pos, now.si, now.sw, now.ix, groups, g.bones, H);
  for (const sg of [1, -1]) {
    const knee = H[(sg > 0 ? 'L' : 'R') + ' Calf'][1];
    let quad = 0, back = 0;
    for (let i = 0; i < flex.d.length; i += 3) {
      const x = now.pos[i] * sg, y = now.pos[i + 1], z = now.pos[i + 2];
      if (x <= 0) continue;
      const shift = Math.hypot(flex.d[i], flex.d[i + 1], flex.d[i + 2]);
      if (y > knee && y < knee + .23 && z > 0) quad = Math.max(quad, shift);
      if (x < .15 && y > 1.38 && y < 1.57 && z < 0) back = Math.max(back, shift);
    }
    assert.ok(quad > .007 && quad < .02, 'quadriceps ' + quad);
    assert.ok(back > .006 && back < .021, 'shoulder blade ' + back);
  }
});
