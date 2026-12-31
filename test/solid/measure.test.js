// Whether the measuring in test/solid.js can be trusted, and the rules behind it one at a time: arms and the ball go round a man, and none of that changes a game.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CT } from '../../src/game/court.js';
import { Rig, unpack } from '../../src/animation/anim.js';
import { clearBall, inside, inHead, inLegs } from '../../src/animation/trunk.js';
import { Flesh } from '../../src/characters/flesh.js';
import { fitWaist } from '../../src/characters/waist.js';
import { catalogue } from '../../src/debug/takes.js';
import { KNOWN, LIMITS, MEN, apart, measure } from '../solid.js';
import { DT, dist, game, lib, motionJson } from '../helpers.js';

const L = lib(), still = { x: 0, z: 0, yaw: 0, vf: 0, vl: 0, mode: 'idle', lift: 0 }, rigOf = man => new Rig(L, man.s, man.look.b), at = (r, n) => r.bone(n, [0, 0, 0]);
// he stands with his hands there, in metres from the middle of his hips: to his left, up from the floor and forward
function standing(man, hands, frames = 40) { const r = Object.assign(rigOf(man), { phase: .3, idleT: 1 }), h = hands.map(p => p && { p: p.map(v => v * man.s), f: [0, 0, 1], n: [0, -1, 0], w: 1, pole: [.42, -.45, -.25], rate: 26 }); for (let i = 0; i < frames; i++) r.update({ ...still, hands: h.map(x => x && { ...x }) }, DT); return r; }
const dist3 = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
const shift = (r, bones, d) => { for (const b of bones) for (let k = 0; k < 3; k++) r.P[L.C[b] * 3 + k] += d[k]; };

describe('the measuring', () => {
  test('his outline is that of the finished body, shirt and all', () => {
    const g = motionJson(), { H, geo: { meta: M, data, shape } } = g, u = n => unpack(data[n], shape[n]).slice(), ix = u('idx'), nor = u('nor'), si = u('si'), sw = u('sw'), groups = []; M.groups.reduce((o, n) => { groups.push([o, o + n]); return o + n; }, 0); const P = Float32Array.from(u('pos'), v => M.pos[0] + v / 65535 * M.pos[1]); fitWaist(P, si, sw, ix, groups[5], groups[6]); const flesh = new Flesh(P, si, sw, ix, groups, g.bones, H);
    const shirt = [...new Set(ix.subarray(...groups[5]))].filter(v => { let arm = 0; for (let q = 0; q < 4; q++) if (/UpperArm|Forearm|ArmRoot|Clavicle/.test(g.bones[si[v * 4 + q]])) arm += sw[v * 4 + q] / 255; return arm < .25 && P[v * 3 + 1] > 1 && P[v * 3 + 1] < 1.5; }); assert.ok(shirt.length > 200);
    for (const [who, { s, look: { b } }] of Object.entries(MEN)) {
      const q = P.slice(), r = new Rig(L, s, b); flesh.apply(q, new Int8Array(nor), b); const model = { s: 1, broad: r.broad, L, P: new Float32Array(L.n * 3), G: new Float32Array(L.n * 9) }; for (const n in L.C) for (let k = 0; k < 3; k++) { model.P[L.C[n] * 3 + k] = L.H[n][k]; model.G[L.C[n] * 9 + k * 4] = 1; }
      const put = v => { const o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = sw[v * 4 + k] / 255, e = si[v * 4 + k], S = r.st[e], h = H[g.bones[e]]; if (!w) continue; const d = h.map((x, i) => q[v * 3 + i] - x); for (let i = 0; i < 3; i++) o[i] += w * (h[i] + (S ? S[i * 3] * d[0] + S[i * 3 + 1] * d[1] + S[i * 3 + 2] * d[2] : d[i])); } return o; };
      const pts = shirt.map(put), rim = new Map(); for (const p of pts) { if (p[1] < 1.1) continue; const k = `${Math.floor(p[1] / .05)}, ${Math.floor(Math.atan2(p[0], p[2]) / (Math.PI / 6))}`, l = Math.hypot(p[0], p[2]); if (!(rim.get(k)?.l > l)) rim.set(k, { l, p }); } // the outermost all the way round, because the hem is tucked into his shorts
      const deep = [...rim.values()].map(({ p }) => inside(model, p)?.depth ?? 0), out = pts.filter(p => !inside(model, p, .035)).length / pts.length; assert.ok(Math.max(...deep) < .04, `${who}: his outline is ${(Math.max(...deep) * 100).toFixed(1)} cm outside his shirt`); assert.ok(out < .02, `${who}: ${(out * 100).toFixed(0)}% of his shirt is well outside the outline`);
    }
  });
  test('sees an arm, a leg or a ball that is in him', () => {
    const r = standing(MEN.guard, [null, null]), ok = measure(r).out; for (const k in ok) assert.ok(ok[k] <= LIMITS[k], `standing: ${k} ${ok[k]}`); const [x, y, z] = at(r, 'Spine1'), belly = { x, y, z: z + .05 };
    assert.ok(measure(r, { ball: belly, held: true }).out['ball in trunk'] > .1); assert.ok(measure(r, { ball: belly }).out['loose ball in trunk'] > .1); const head = at(r, 'Head'); assert.ok(measure(r, { ball: { x: head[0], y: head[1] + .1, z: head[2] }, held: true }).out['ball in head'] > .1); const knee = at(r, 'L Calf'); assert.ok(measure(r, { ball: { x: knee[0], y: knee[1], z: knee[2] }, held: true }).out['ball in leg'] > .1);
    const arm = standing(MEN.guard, [null, null]), h = at(arm, 'L Hand'); shift(arm, ['L Hand', 'L Forearm'], [x - h[0], y - h[1], z - h[2]]); assert.ok(measure(arm).out['hand in trunk'] > .05); const legs = standing(MEN.guard, [null, null]), a = at(legs, 'L Foot'), b = at(legs, 'R Foot'); shift(legs, ['L Foot', 'L Calf', 'L Toe0'], b.map((v, k) => v - a[k])); assert.ok(measure(legs).out['shin in shin'] > .05);
    const sunk = standing(MEN.guard, [null, null]); shift(sunk, ['L Foot'], [0, -.3, 0]); assert.ok(measure(sunk).out['under the floor'] > .1); const { now } = measure(r); shift(r, ['R Hand'], [.4, 0, 0]); assert.ok(measure(r, { was: now }).out['speed of a hand'] > LIMITS['speed of a hand']);
  });
  test('sees a forearm crossing an opponent even when both endpoints are clear', () => {
    const player = standing(MEN.guard, [null, null]), opponent = standing(MEN.thickest, [null, null]);
    const [x, y, z] = at(opponent, 'Spine1');
    for (const [bone, offset] of [['L Forearm', -.4], ['L Hand', .4]]) {
      const [u, v, w] = at(player, bone);
      shift(player, [bone], [x + offset - u, y - v, z - w]);
      assert.ok(!inside(opponent, at(player, bone)));
    }
    assert.ok(measure(player, { opponent }).out['arm in opponent'] > .1);
  });
  test('knows how far apart two lines are', () => { assert.equal(apart([0, 0, 0], [1, 0, 0], [.5, 1, -1], [.5, 1, 1]), 1); assert.equal(apart([0, 0, 0], [1, 0, 0], [3, 0, 0], [4, 0, 0]), 2); assert.equal(apart([0, 0, 0], [0, 0, 0], [0, 3, 0], [0, 5, 0]), 3); });
  test('lets nothing off that isn\'t in the list or isn\'t measured', () => { const ids = new Set(catalogue(L).map(i => i.id)); for (const id in KNOWN) { assert.ok(ids.has(id), id); for (const k in KNOWN[id]) assert.ok(KNOWN[id][k] > LIMITS[k], `${id}: ${k}`); } });
});

describe('an arm sent through him', () => {
  // each of these is a place his hand can only get to by going round himself, or can't get to at all
  const PLACES = { 'across his belly to the other hip': [-.24, 1.05, .10], 'into his chest': [0, 1.30, .02], 'behind his back': [-.05, 1.10, -.12], 'to the other armpit': [-.20, 1.38, .02], 'to his own spine through his ribs': [.02, 1.20, -.05] };
  for (const [place, [x, y, z]] of Object.entries(PLACES)) test(`goes round: ${place}`, () => { for (const who in MEN) for (const side of [0, 1]) { const p = side ? [-x, y, z] : [x, y, z], { out } = measure(standing(MEN[who], side ? [null, p] : [p, null])); for (const k of ['upper arm in trunk', 'forearm in trunk', 'hand in trunk', 'forearm in head', 'hand in head']) assert.ok(out[k] < .045, `${who}, ${side ? 'right' : 'left'}: ${k} ${out[k].toFixed(3)}`); } });
  test('isn\'t broken on the way: his bones keep their length', () => { for (const who in MEN) { const long = r => ['L ', 'R '].flatMap(q => [['UpperArm', 'Forearm'], ['Forearm', 'Hand']].map(([a, b]) => dist3(at(r, q + a), at(r, q + b)))), was = long(standing(MEN[who], [null, null])); for (const [x, y, z] of Object.values(PLACES)) long(standing(MEN[who], [[x, y, z], [-x, y, z]])).forEach((l, i) => assert.ok(Math.abs(l - was[i]) < 1e-3, `${who}: ${l} and ${was[i]}`)); } });
  test('gets there at a speed an arm has', () => {
    for (const exact of [false, true]) { const r = standing(MEN.guard, [[.35, 1.0, .2], null]), send = p => r.update({ ...still, hands: [{ p, f: [0, 0, 1], n: [0, -1, 0], w: 1, pole: [.42, -.45, -.25], rate: 40, exact, join: exact }, null] }, DT); let { now } = measure(r), most = 0; for (let i = 0; i < 30; i++) { send([-.15, 1.75, .35]); const m = measure(r, { was: now }); now = m.now; most = Math.max(most, m.out['speed of a hand']); } assert.ok(most < 21, `${most.toFixed(0)} m/s`); assert.ok(dist3(at(r, 'L Hand'), [-.15, 1.75, .35]) < .06, 'he never got there'); }
  });
});

describe('the ball', () => {
  test('is seen beside him, and is still where the game has it', () => {
    const r = standing(MEN.thickest, [null, null]), p = { x: 0, z: 0, yaw: 0 }, [x, y, z] = at(r, 'Spine1'), q = [x + .03, y, z + .12], was = [...q], to = clearBall(r, p, q, CT.B); assert.deepEqual(q, was); assert.ok(to[2] > q[2] + .05, 'it goes out in front of him'); for (const f of [inside, inHead, inLegs]) assert.ok(!(f(r, to, (CT.B - .03) / r.s)?.depth > .005)); assert.equal(clearBall(r, p, [x, y, z + .8], CT.B), null); const low = clearBall(r, p, q, CT.B, true); assert.equal(low[1], q[1], 'a bouncing ball keeps its height');
  });
  test('is measured from a shoulder that stays put, however far he brings it forward', () => { const r = standing(MEN.thickest, [[-.24, 1.30, .22], null]), s = r.shoulder(0), u = at(r, 'L UpperArm'); assert.ok(dist3(s, u) > .005, 'his shoulder never came forward'); r.update({ ...still }, DT); assert.ok(dist3(r.shoulder(0), s) < .01); });
});

test('nobody is caught in himself in a real game either', () => {
  const G = game({ seed: 3 }), bad = {}; let men = 0; for (let i = 0; i < 45 * 60; i++) { G.step(DT); if (i % 3) continue; for (const p of G.p) { if (p.off) continue; men++; const b = G.ball, { out } = measure(p.rig, { ball: b.own === p || !b.own && b.st !== 'pass' && dist(p, b) < 1 ? b : null, held: b.own === p }); for (const k in out) if (out[k] > LIMITS[k] + .02) (bad[k] ||= []).push(`${p.name} at ${G.t.toFixed(2)}: ${out[k].toFixed(3)}`); } }
  const n = Object.values(bad).flat().length; assert.ok(n < men * .0015, `${n} times in ${men}: ${JSON.stringify(bad, null, 1).slice(0, 1500)}`); // he is asked for the oddest things when two moves meet, so once in a while for a frame or two
});
