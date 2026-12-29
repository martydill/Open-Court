// How the uniform sits on the body, the join at the neck, and the headband, all on the real player mesh.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ROUND, agree, around, beneath, evenArmholes, fillGaps, freeArmholes, fromSRGB, holdArmpits, joined, match, meet, nearest, neckline, openShade, openings, ringed, settle, shown, steadyNeck, tuck } from '../src/characters/fit.js';
import { carve, shape } from '../src/characters/neck.js';
import { fitWaist } from '../src/characters/waist.js';
import { BAND, hull, ring, slope } from '../src/characters/headband.js';
import { Flesh, SHAPES } from '../src/characters/flesh.js';
import { unpack } from '../src/animation/anim.js';
import { motionJson } from './helpers.js';

const { geo } = motionJson(), M = geo.meta, raw = n => unpack(geo.data[n], geo.shape[n]), dq = n => { const [o, s] = M[n]; return Float32Array.from(raw(n), x => o + x / 65535 * s); };
const mesh = () => { const S = []; M.groups.reduce((o, n) => { S.push([o, o + n]); return o + n; }, 0); return { P: dq('pos'), uv: dq('uv'), N: raw('nor'), si: raw('si'), sw: raw('sw'), ao: raw('ao'), edge: raw('edge'), ix: raw('idx'), S }; };
const [HEAD, SKIN, , , , SHIRT, SHORTS] = M.groups.keys(), of = (m, g) => [...new Set(m.ix.subarray(...m.S[g]))], at = (P, v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
// distance from a point to some triangles, and which side of them it is on (negative: inside)
const off = (m, P, p, groups) => { let best = 9, side = 1; for (const g of groups) for (let i = m.S[g][0]; i < m.S[g][1]; i += 3) { const t = [0, 1, 2].map(k => m.ix[i + k]), q = t.map(v => at(P, v)); if (Math.hypot(q[0][0] - p[0], q[0][1] - p[1], q[0][2] - p[2]) > .10) continue; const w = nearest(p, ...q), c = [0, 1, 2].map(k => q[0][k] * w[0] + q[1][k] * w[1] + q[2][k] * w[2]), d = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]); if (d < best) { best = d; side = [0, 1, 2].reduce((s, k) => s + (p[k] - c[k]) * t.reduce((n, v, j) => n + m.N[v * 3 + k] * w[j], 0), 0) < 0 ? -1 : 1; } } return best * side; };
const middle = l => [...l].sort((a, b) => a - b)[l.length >> 1], sums = (m, vs) => vs.every(v => m.sw[v * 4] + m.sw[v * 4 + 1] + m.sw[v * 4 + 2] + m.sw[v * 4 + 3] === 255);

test('the nearest point of a triangle', () => {
  const T = [[0, 0, 0], [1, 0, 0], [0, 1, 0]]; assert.deepEqual(nearest([-1, -1, 3], ...T), [1, 0, 0]); assert.deepEqual(nearest([2, -1, 0], ...T), [0, 1, 0]); assert.deepEqual(nearest([.5, -1, 0], ...T), [.5, .5, 0]); assert.deepEqual(nearest([1, 1, 0], ...T), [0, .5, .5]);
  nearest([.25, .25, 5], ...T).forEach((x, i) => assert.ok(Math.abs(x - [.5, .25, .25][i]) < 1e-12));
});

describe('the uniform', () => {
  test('the edges of the shoulder straps lie on the skin', () => {
    const m = mesh(), was = m.P.slice(), top = of(m, SHIRT).filter(v => was[v * 3 + 1] > 1.62 && m.edge[v] < 20).filter((_, i) => i % 5 === 0), gap = P => middle(top.map(v => Math.abs(off(m, P, at(P, v), [HEAD, SKIN]))));
    assert.ok(gap(was) > .007); settle(m.P, m.N, m.si, m.sw, m.ix, [m.S[HEAD], m.S[SKIN]], m.S[SHIRT], m.edge); assert.ok(gap(m.P) < .0056, `${gap(m.P)}`); assert.ok(sums(m, of(m, SHIRT)));
    let far = 0; for (let i = 0; i < was.length; i += 3) far = Math.max(far, Math.hypot(m.P[i] - was[i], m.P[i + 1] - was[i + 1], m.P[i + 2] - was[i + 2])); assert.ok(far < .02, `no point jumps: ${far}`);
    for (const v of of(m, SHIRT)) if (was[v * 3 + 1] < (Math.abs(was[v * 3]) > .11 ? 1.38 : 1.42)) assert.deepEqual(at(m.P, v), at(was, v));
  });
  test('the armholes are clean lines, however the arm moves', () => {
    const m = mesh(), arms = () => openings(m.P, m.ix, m.S[SHIRT]).filter(l => Math.abs(middle(l.map(v => m.P[v * 3]))) > .1), was = m.P.slice(); assert.equal(openings(m.P, m.ix, m.S[SHIRT]).length, 4); assert.equal(arms().length, 2);
    const bones = v => { const w = new Map(); for (let i = 0; i < 4; i++) w.set(m.si[v * 4 + i], (w.get(m.si[v * 4 + i]) || 0) + m.sw[v * 4 + i] / 255); return w; }, apart = (a, b) => { const x = bones(a), y = bones(b); return [...new Set([...x.keys(), ...y.keys()])].reduce((s, k) => s + Math.abs((x.get(k) || 0) - (y.get(k) || 0)), 0) / 2; };
    const worst = f => Math.max(...arms().flatMap(l => l.map((v, i) => f(v, l[(i + 1) % l.length])))), turned = (a, b) => 1 - [0, 1, 2].reduce((s, k) => s + m.N[a * 3 + k] * m.N[b * 3 + k], 0) / 127 ** 2;
    settle(m.P, m.N, m.si, m.sw, m.ix, [m.S[HEAD], m.S[SKIN]], m.S[SHIRT], m.edge); const loose = worst(apart); assert.ok(worst(turned) > .8); evenArmholes(m.P, m.N, m.si, m.sw, m.ix, m.S[SHIRT]); assert.ok(worst(turned) < .1, `${worst(turned)}`); assert.ok(worst(apart) < loose * .8, `${worst(apart)} of ${loose}`); assert.ok(sums(m, of(m, SHIRT)));
    for (let i = 0; i < was.length; i++) assert.ok(Math.abs(m.P[i] - was[i]) < .02); for (const v of of(m, SKIN)) assert.deepEqual(at(m.P, v), at(was, v));
  });
  test('a raised arm leaves the armholes where they are, but the straps go with the shoulder', () => {
    const m = mesh(), { bones } = motionJson(), held = v => { let s = 0; for (let i = 0; i < 4; i++) if (/ (UpperArm|Clavicle)$/.test(bones[m.si[v * 4 + i]])) s += m.sw[v * 4 + i] / 255; return s; }, V = of(m, SHIRT), low = V.filter(v => m.P[v * 3 + 1] < 1.50), top = V.filter(v => m.P[v * 3 + 1] > 1.64), most = l => Math.max(...l.map(held)), was = most(low), strap = most(top); assert.ok(was > .4, `${was}`);
    freeArmholes(m.P, m.si, m.sw, m.ix, m.S[SHIRT], bones); assert.ok(most(low) < was * .4, `${most(low)} of ${was}`); assert.ok(most(top) > strap * .9, `${most(top)} of ${strap}`); assert.ok(sums(m, V));
  });
  test('nobody sees into the shirt: the armholes lie on the skin, and it stays with them under a raised arm', () => {
    const m = mesh(), { bones } = motionJson(), skins = [m.S[HEAD], m.S[SKIN]], low = () => openings(m.P, m.ix, m.S[SHIRT]).filter(l => Math.abs(middle(l.map(v => m.P[v * 3]))) > .1).flat().filter(v => m.P[v * 3 + 1] < 1.54), stands = () => Math.max(...low().filter((_, i) => i % 7 === 0).map(v => Math.abs(off(m, m.P, at(m.P, v), [SKIN])))), was = stands();
    settle(m.P, m.N, m.si, m.sw, m.ix, skins, m.S[SHIRT], m.edge); evenArmholes(m.P, m.N, m.si, m.sw, m.ix, m.S[SHIRT]); assert.ok(was > .018 && stands() < .012, `${was} to ${stands()}`); freeArmholes(m.P, m.si, m.sw, m.ix, m.S[SHIRT], bones);
    const V = of(m, SKIN), rim = low().map(v => at(m.P, v)), arm = v => { let s = 0; for (let i = 0; i < 4; i++) if (/ (UpperArm|ArmRoot2?|Clavicle)$/.test(bones[m.si[v * 4 + i]])) s += m.sw[v * 4 + i] / 255; return s; }, by = V.filter(v => Math.abs(m.P[v * 3]) < .2 && rim.some(q => Math.hypot(...at(m.P, v).map((x, k) => x - q[k])) < .02)), near = by.filter(v => m.P[v * 3 + 2] < -.03), front = V.filter(v => m.P[v * 3 + 2] > .05 && m.P[v * 3 + 1] > 1.52 && Math.abs(Math.abs(m.P[v * 3]) - .16) < .04), chest = front.map(arm), far = V.filter(v => Math.abs(m.P[v * 3]) > .30), mean = () => near.reduce((s, v) => s + arm(v), 0) / near.length, before = mean(), sleeve = far.map(v => [...m.si.subarray(v * 4, v * 4 + 4), ...m.sw.subarray(v * 4, v * 4 + 4)]);
    holdArmpits(m.P, m.si, m.sw, m.ix, m.S[SKIN], m.S[SHIRT], bones); assert.ok(near.length > 10 && mean() < before * .6, `${near.length} points: ${before} to ${mean()}`); assert.ok(sums(m, V)); assert.ok(front.length > 5); assert.deepEqual(front.map(arm), chest, 'the chest muscle goes up with the arm'); far.forEach((v, i) => assert.deepEqual([...m.si.subarray(v * 4, v * 4 + 4), ...m.sw.subarray(v * 4, v * 4 + 4)], sleeve[i], 'the arm itself is left alone, though it hangs as near'));
  });
  test('the bottom of the shirt is inside the shorts, at the height it was', () => {
    const m = mesh(), was = m.P.slice(), low = of(m, SHIRT).filter(v => was[v * 3 + 1] > 1.09 && was[v * 3 + 1] < 1.13), out = P => low.filter(v => off(m, P, at(P, v), [SHORTS]) > 0).length;
    assert.ok(out(was) > low.length * .05); fitWaist(m.P, m.si, m.sw, m.ix, m.S[SHIRT], m.S[SHORTS]); assert.ok(out(m.P) < low.length * .02, `${out(m.P)} of ${low.length} outside`); for (const v of low) assert.equal(m.P[v * 3 + 1], was[v * 3 + 1]);
  });
  test('skin beside the collar is not dark', () => {
    const m = mesh(), hid = new Float32Array(m.P.length / 3); for (const v of of(m, SKIN)) if (m.ao[v] < 100 && m.P[v * 3 + 1] > 1.5) hid[v] = 1; const ao = openShade(m.P, m.ao, m.ix, m.S[SKIN], hid);
    for (const v of of(m, SKIN)) { assert.ok(ao[v] >= m.ao[v]); if (!hid[v]) assert.equal(ao[v], m.ao[v]); } const back = of(m, SKIN).filter(v => hid[v] && m.P[v * 3 + 1] > 1.60 && m.P[v * 3 + 2] < -.09 && Math.abs(m.P[v * 3]) < .08); assert.ok(back.length > 2 && back.every(v => ao[v] > 130));
  });
});

describe('the neck', () => {
  // how wide the head's own part of it is at a height, between the sides
  const wide = (P, m, y) => { let w = 0; for (let i = m.S[HEAD][0]; i < m.S[HEAD][1]; i += 3) for (let q = 0; q < 3; q++) { const a = at(P, m.ix[i + q]), b = at(P, m.ix[i + (q + 1) % 3]); if ((a[1] - y) * (b[1] - y) < 0) w = Math.max(w, Math.abs(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]))); } return w * 2000; };
  test('is slimmer than the jaw, and only the neck is changed', () => {
    const m = mesh(), was = m.P.slice(), N = m.N.slice(); carve(m.P, m.N); for (const y of [1.74, 1.75, 1.76]) { const a = wide(m.P, m, y), b = wide(was, m, y); assert.ok(b > 126 && a > 108 && a < 123 && a < b * .94, `${b} to ${a} at ${y}`); } // jaws are 127 on average
    let n = 0; for (let v = 0; v < was.length / 3; v++) { const [x, y, z] = at(was, v), d = Math.hypot(...at(m.P, v).map((q, k) => q - was[v * 3 + k])); assert.ok(d < .016, `${d}`); if (y < 1.58 || y > 1.805 || Math.abs(x) > .125 || z > .105) { assert.equal(d, 0); assert.deepEqual(at(m.N, v), at(N, v)); } else if (d > .001) n++; } assert.ok(n > 200);
    assert.deepEqual(shape([.05, 1.90, .05]), [.05, 1.90, .05]);
  });
  test('no edge opens and no skin turns inside out where it is slimmed', () => {
    const m = mesh(), was = m.P.slice(), key = (P, v) => at(P, v).map(x => Math.round(x * 2e4)).join(), same = new Map(); for (const g of [HEAD, SKIN]) for (const v of of(m, g)) { const k = key(was, v); if (!same.has(k)) same.set(k, []); same.get(k).push(v); } carve(m.P, m.N);
    for (const l of same.values()) for (const v of l) for (let k = 0; k < 3; k++) assert.ok(Math.abs(m.P[v * 3 + k] - m.P[l[0] * 3 + k]) < 2e-4);
    const face = (P, t) => { const [a, b, c] = t.map(v => at(P, v)), e = b.map((x, k) => x - a[k]), f = c.map((x, k) => x - a[k]); return [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; };
    for (let i = m.S[HEAD][0]; i < m.S[SKIN][1]; i += 3) { const t = [...m.ix.subarray(i, i + 3)], a = face(was, t), b = face(m.P, t); if (Math.hypot(...a) > 1e-7) assert.ok(a.reduce((s, x, k) => s + x * b[k], 0) > 0, `${at(was, t[0])}`); }
    for (const v of [...of(m, HEAD), ...of(m, SKIN)]) assert.ok(Math.abs(Math.hypot(...at(m.N, v)) - 127) < 4);
  });
  test('the gaps on either side are closed, and nothing else is', () => {
    const m = mesh(), t = fillGaps(m.P, m.N, m.ix, m.S[HEAD]); assert.equal(t.length, 24); assert.equal(t.filter(v => m.P[v * 3] > 0).length, 12); assert.ok(t.every(v => m.P[v * 3 + 1] > 1.68 && m.P[v * 3 + 1] < 1.73));
    for (let i = 0; i < t.length; i += 3) { const [a, b, c] = t.slice(i, i + 3).map(v => at(m.P, v)), e = b.map((x, k) => x - a[k]), f = c.map((x, k) => x - a[k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; assert.ok(n.reduce((s, x, k) => s + x * m.N[t[i] * 3 + k], 0) > 0, 'faces outwards'); }
    const ix = Uint16Array.from([...m.ix.subarray(...m.S[HEAD]), ...t]); assert.equal(fillGaps(m.P, m.N, ix, [0, ix.length]).length, 0);
  });
  test('with the face included, the cracks by the ears and jaw are closed too, and the eyes stay open', () => {
    const m = mesh(), t = fillGaps(m.P, m.N, m.ix, m.S[HEAD], 1.6, 1.93), P = t.map(v => at(m.P, v)), near = (...q) => P.some(p => Math.hypot(...p.map((x, k) => x - q[k])) < .012); assert.equal(t.length, 90);
    for (const s of [-1, 1]) for (const [x, y, z] of [[.078, 1.710, -.005], [.076, 1.857, .055], [.072, 1.828, .054], [.060, 1.780, .056]]) assert.ok(near(x * s, y, z), `${x * s}, ${y}`); assert.ok(near(-.074, 1.900, .057)); // the last is on one side only
    assert.ok(P.every(([, y, z]) => !(z > .085 && y > 1.88) && y > 1.68)); for (let i = 0; i < t.length; i += 3) for (const k of [0, 1]) { const u = [0, 1, 2].map(q => m.uv[t[i + q] * 2 + k]); assert.ok(Math.max(...u) - Math.min(...u) < .08, 'takes its skin from around the hole'); }
    const ix = Uint16Array.from([...m.ix.subarray(...m.S[HEAD]), ...t]); assert.equal(fillGaps(m.P, m.N, ix, [0, ix.length], 1.6, 1.93).length, 0);
  });
  test('points side by side move together', () => {
    const m = mesh(), pairs = [], H = of(m, HEAD).filter(v => m.P[v * 3 + 1] > 1.72 && m.P[v * 3 + 1] < 1.745); for (const a of H) for (const b of H) if (a < b && Math.hypot(...at(m.P, a).map((x, k) => x - m.P[b * 3 + k])) < .003) pairs.push([a, b]); assert.ok(pairs.length > 20);
    const apart = ([a, b]) => { const w = new Map(); for (let i = 0; i < 4; i++) { w.set(m.si[a * 4 + i], (w.get(m.si[a * 4 + i]) || 0) + m.sw[a * 4 + i] / 255); w.set(m.si[b * 4 + i], (w.get(m.si[b * 4 + i]) || 0) - m.sw[b * 4 + i] / 255); } return [...w.values()].reduce((s, x) => s + Math.abs(x), 0) / 2; }, worst = () => Math.max(...pairs.map(apart));
    assert.ok(worst() > .4); steadyNeck(m.P, m.si, m.sw, m.ix, [m.S[HEAD], m.S[SKIN]]); assert.ok(worst() < .12, `${worst()}`); assert.ok(sums(m, [...of(m, HEAD), ...of(m, SKIN)]));
  });
  test('no build tears it', () => {
    const m = mesh(), F = new Flesh(m.P, m.si, m.sw, m.ix, m.S, motionJson().bones, motionJson().H), side = [], near = v => m.P[v * 3 + 1] > 1.62 && m.P[v * 3 + 1] < 1.80; for (let i = m.S[HEAD][0]; i < m.S[SKIN][1]; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = m.ix[i + a], q = m.ix[i + b]; if (near(p) && near(q)) side.push([p, q]); }
    for (const { k, d } of F.shapes) for (const [p, q] of side) { const step = Math.hypot(...[0, 1, 2].map(i => d[p * 3 + i] - d[q * 3 + i])), l = Math.hypot(...[0, 1, 2].map(i => m.P[p * 3 + i] - m.P[q * 3 + i])); assert.ok(step < .003 + l * .6, `${k}: points ${(l * 1e3).toFixed(1)} mm apart part by ${(step * 1e3).toFixed(1)} at ${at(m.P, p)}`); } assert.equal(F.shapes.length, SHAPES.length);
  });
  const turn = (a, b) => Math.acos(Math.min(1, a.reduce((s, x, k) => s + x * b[k], 0) / Math.hypot(...a) / Math.hypot(...b))) * 180 / Math.PI, blend = (N, t, w) => [0, 1, 2].map(k => t.reduce((s, v, j) => s + N[v * 3 + k] * w[j], 0));
  test('in every build, light falls the same on either side of the join and of the ring round the neck', () => {
    const m = mesh(), J = joined(m.P, m.ix, m.S[HEAD], m.S[SKIN]), R = ringed(m.P, m.ix, m.S[HEAD]); assert.ok(J.length > 40 && R.length > 30, `${J.length} places, ${R.length} on the ring`);
    for (const a of [...ROUND.keys()].slice(0, 3)) assert.ok(J.some(({ p }) => p[1] > 1.6 && Math.abs(around(p[0], p[2]) - ROUND[a]) < .3), 'all the way round');
    tuck(m.P, m.N, m.ix, m.S[HEAD][1]); beneath(m.P, m.ix, m.S[HEAD], J); // the head's edge goes under the body
    const F = new Flesh(m.P, m.si, m.sw, m.ix, m.S, motionJson().bones, motionJson().H), off = N => J.map(o => turn(blend(N, o.t, o.w), o.on.length ? at(N, o.on[0]) : blend(N, o.side.t, o.side.w)));
    let worst = 0; for (const k of SHAPES) for (const a of [-1, 1]) { const P = m.P.slice(), N = m.N.slice(); F.apply(P, N, { [k]: a }); worst = Math.max(worst, ...off(N)); agree(N, R); meet(N, J); const d = off(N), i = d.indexOf(Math.max(...d)); assert.ok(d[i] < 2, `${k} ${a}: ${d[i].toFixed(1)} degrees at ${J[i].p}`); for (const l of R) for (const v of l) assert.deepEqual(at(N, v), at(N, l[0])); } assert.ok(worst > 5);
  });
  test('dark pictures are read as the screen shows them', () => { for (const [x, y] of [[0, 0], [.02, .001548], [.145, .018478], [.5, .214041], [1, 1]]) assert.ok(Math.abs(fromSRGB(x) - y) < 1e-5); });
  test('the tint fades out down the neck', () => { const m = mesh(), j = neckline(m.P, m.ix, m.S[SKIN], [[0, 1.70, -.08]]); for (const v of of(m, SKIN)) { const d = Math.hypot(m.P[v * 3], m.P[v * 3 + 1] - 1.70, m.P[v * 3 + 2] + .08); if (d > .121) assert.equal(j[v], 0); if (d < .01) assert.ok(j[v] > 240); } });
  test('the tint takes the body to the colour of the head', () => {
    const head = [.30, .16, .10], body = [.38, .22, .15], a = [1, 1, 1], b = [.8, .7, .7], k = match([head, head, [0, 0, 0]], [body, body, body], a, b), got = shown(body, b).map((x, i) => x * k[i]); shown(head, a).forEach((x, i) => assert.ok(Math.abs(x - got[i]) < 1e-9));
    match([[0, 0, 0]], [body], a, b).forEach(x => assert.equal(x, .5)); // however dark the picture, never black
  });
});

describe('the headband', () => {
  test('spans the hollows', () => assert.equal(hull([[0, 0], [2, 0], [2, 2], [0, 2], [1, 1], [1, .2]]).length, 4));
  test('goes round the outside of the head, and stands off it', () => {
    const m = mesh(), B = ring(m.P, m.ix.slice(...m.S[HEAD])); assert.ok(B.pos.every(Number.isFinite) && B.nor.every(Number.isFinite)); assert.equal(B.pos.length, B.nor.length); let n = 0;
    for (const v of of(m, HEAD)) { const p = at(m.P, v), s = slope(p[1], p[2]); if (s < BAND[0] + .004 || s > BAND[1] - .004) continue; let d = 9, b = 0; for (let i = 0; i < B.pos.length; i += 3) { const l = Math.hypot(p[0] - B.pos[i], p[1] - B.pos[i + 1], p[2] - B.pos[i + 2]); if (l < d) { d = l; b = i; } } const out = [0, 1, 2].reduce((t, k) => t + (B.pos[b + k] - p[k]) * B.nor[b + k], 0); assert.ok(out > .002 && out < .012, `${p}: ${out}`); n++; } assert.ok(n > 60);
    let right = 0; for (let i = 0; i < B.ix.length; i += 3) { const [a, b, c] = B.ix.slice(i, i + 3).map(q => q * 3), e = [0, 1, 2].map(k => B.pos[b + k] - B.pos[a + k]), f = [0, 1, 2].map(k => B.pos[c + k] - B.pos[a + k]); if ((e[1] * f[2] - e[2] * f[1]) * B.nor[a] + (e[2] * f[0] - e[0] * f[2]) * B.nor[a + 1] + (e[0] * f[1] - e[1] * f[0]) * B.nor[a + 2] > 0) right++; } assert.equal(right, B.ix.length / 3);
  });
});
