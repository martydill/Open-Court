// Who guards whom, how closely, and the coach's word on screens.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, empty, put, rolls, DT, HOOP, dist } from '../helpers.js';
import { SCREENS } from '../../src/game/matchups.js';

const rate = (p, a) => { p.a = { ...p.a, ...a }; };
const mine = (o = {}) => game({ user: true, ...o });
const men = (G, t) => G.team(t).map(p => G.man(p).role);
const reserve = (G, t) => G.bench.pool[t].find(q => !G.bench.on(q));

describe('who guards whom', () => {
  test('everybody has the man who plays his position until told otherwise', () => { const G = mine(); assert.deepEqual([men(G, 0), men(G, 1)], [[0, 1, 2, 3, 4], [0, 1, 2, 3, 4]]); assert.ok(G.matchups.plain); });
  test('one who is given a man trades with whoever had him, and the other team is left alone', () => { const G = mine(); G.matchups.assign(0, G.p[5], G.p[2]); assert.equal(G.guard(G.p[5]), G.p[2]); assert.equal(G.guard(G.p[7]), G.p[0]); assert.deepEqual(men(G, 0), [2, 1, 0, 3, 4]); assert.deepEqual(men(G, 1), [0, 1, 2, 3, 4]); assert.ok(!G.matchups.plain); });
  test('any number of changes leaves each man with one of his own', () => { const G = mine(); for (const [q, p] of [[5, 2], [8, 0], [6, 4], [9, 1], [5, 3], [7, 2]]) { G.matchups.assign(0, G.p[q], G.p[p]); assert.equal(G.guard(G.p[q]), G.p[p]); assert.deepEqual([...G.mm[0]].sort(), [0, 1, 2, 3, 4]); assert.deepEqual(G.matchups.order(0), G.mm[0]); } });
  test('put back by hand, nothing is remembered', () => { const G = mine(); G.matchups.assign(0, G.p[5], G.p[2]); G.matchups.assign(0, G.p[5], G.p[0]); assert.ok(G.matchups.plain); assert.deepEqual(G.mm[0], [0, 1, 2, 3, 4]); });
  test('it outlasts a change of possession, a throw-in and a switch', () => { const G = mine(); G.matchups.assign(0, G.p[5], G.p[2]); G.give(G.p[1]); G.give(G.p[5]); assert.equal(G.guard(G.p[5]), G.p[2]); G.mm[0] = [0, 1, 2, 3, 4]; G.inbounds.setup(1, G.inbounds.spot(8, 0)); assert.equal(G.guard(G.p[5]), G.p[2]); });
  test('they line up beside the men they have', () => { const G = mine(); G.matchups.assign(1, G.p[0], G.p[9]); G.setup(0, 'top'); assert.ok(dist(G.p[9], G.p[0]) < dist(G.p[5], G.p[0])); G.inbounds.setup(0, G.inbounds.spot(8, 0)); for (const p of G.team(1)) if (!G.man(p).ob) assert.ok(Math.abs(p.x - G.man(p).x * .78) < 1e-9, `${p.role} is not beside his man`); });
  test('the substitute of a man with orders takes his own, and they come back with him', () => { const G = mine(), M = G.matchups, was = G.p[2].pl; M.assign(0, G.p[5], G.p[2]); G.bench.bring(G.p[2], reserve(G, 0)); G.plain(); assert.deepEqual([...G.mm[0]].sort(), [0, 1, 2, 3, 4]); assert.equal(G.guard(G.p[7]), G.p[0], 'the other half still stands'); assert.equal(G.guard(G.p[5]), G.p[2], 'and he takes who is left over'); G.bench.bring(G.p[2], was); G.plain(); assert.equal(G.guard(G.p[5]), G.p[2]); });
  test('a man given to somebody else later is not claimed by two', () => { const G = mine(), M = G.matchups, a = G.p[5].pl; M.assign(0, G.p[5], G.p[2]); G.bench.bring(G.p[5], reserve(G, 1)); G.plain(); M.assign(0, G.p[8], G.p[2]); G.bench.bring(G.p[5], a); G.plain(); assert.deepEqual([...G.mm[0]].sort(), [0, 1, 2, 3, 4]); assert.equal(G.guard(G.p[8]), G.p[2], 'the last word counts'); });
  test('a whole game with changes at both ends keeps to the rules', () => { const G = game({ seed: 5, len: 60 }); G.unseen = true; G.matchups.assign(0, G.p[5], G.p[2]); G.matchups.assign(1, G.p[4], G.p[8]); G.matchups.screen = ['switch', 'hedge']; for (let i = 0; !G.over && i < 60 * 300; i++) { G.step(DT); for (const m of G.mm) assert.equal(new Set(m).size, 5); } assert.ok(G.over); });
});

// where the man on p wants to go, with p in the middle d metres out
const at = (how, { d = 7, off = false, r = .5 } = {}) => {
  const G = empty(), p = put(G.p[0], 0, HOOP - d), q = put(G.p[2], 6.6, HOOP - 3), e = G.p[off ? 7 : 5]; G.poss = 0; G.phase = 'live'; G.give(p, 'drib'); G.dt = DT; put(G.p[5], 0, HOOP - d + 1.2); put(e, 0, HOOP - 4); G.rnd = () => r; G.matchups.play(1, off ? q : p, how); let t; const { go } = G.ai; G.ai.go = (a, x, z, o) => { t = { x, z }; return go.call(G.ai, a, x, z, o); }; G.defense.think(e, p); return dist(t, off ? q : p);
};
describe('how closely', () => {
  test('tight is nearer the ball and giving room is farther from it', () => { assert.ok(at('tight') < at('') - .2); assert.ok(at('loose') > at('') + .6); });
  test('close to the basket nobody is given room', () => assert.equal(at('loose', { d: 4 }), at('', { d: 4 })));
  test('away from the ball too: with him all the way, or well off him to help', () => { assert.ok(at('tight', { off: true }) < at('', { off: true }) * .6); assert.ok(at('loose', { off: true }) > at('', { off: true }) * 1.3); });
  test('goes with the man, whoever is on him, and only against his team', () => { const G = mine(); G.matchups.play(0, G.p[5], 'tight'); assert.equal(G.matchups.on(G.p[5]), 1); G.matchups.assign(0, G.p[5], G.p[3]); assert.equal(G.matchups.on(G.p[5]), 1); assert.equal(G.matchups.on(G.p[0]), 0); G.matchups.play(0, G.p[5], ''); assert.equal(G.matchups.on(G.p[5]), 0); assert.ok(!(G.p[5].key in G.matchups.near[0])); });
  test('help comes from a man who was told to give room, not from one told to stay', () => {
    const helper = set => { const G = empty(), h = put(G.p[0], 0, HOOP - 4); G.poss = 0; G.phase = 'live'; G.give(h, 'drib'); put(G.p[5], 0, HOOP - 7); put(G.p[6], 1.6, HOOP - 1); put(G.p[7], -2, HOOP - 1); put(G.p[1], 6, HOOP - 1); put(G.p[2], -6, HOOP - 1); set(G); G.dt = DT; return [6, 7].find(i => { const w = G.defense.help(G.p[i], { h, on: false, hd: G.dh(h), hz: HOOP }); return !!w; }); };
    assert.equal(helper(() => { }), 6); assert.equal(helper(G => G.matchups.play(1, G.p[1], 'tight')), 7); assert.equal(helper(G => G.matchups.play(1, G.p[2], 'loose')), 7);
  });
  test('protecting the paint, the man left alone is the one who was to be given room', () => { const G = game(); G.coaching.call(1, { guard: 'paint' }); const h = G.p[0], q = [G.p[1], G.p[2], G.p[3]].reduce((a, p) => p.a.three > a.a.three ? p : a); rate(q, { three: 75 }); G.matchups.play(1, q, 'loose'); assert.equal(G.man(G.coaching.keeper(h)), q); });
  test('a new start takes it all back', () => { const G = mine(), M = G.matchups; M.assign(0, G.p[5], G.p[2]); M.play(0, G.p[6], 'tight'); M.reset(0); assert.ok(M.plain); assert.deepEqual(G.mm[0], [0, 1, 2, 3, 4]); });
});

describe('screens', () => {
  const pick = (t, call, list, o = {}) => { const G = empty(o), a = t ? 5 : 0, d = t ? -1 : 1, h = put(G.p[a], 0, 4.5 * d); G.poss = t; G.phase = 'live'; G.give(h, 'drib'); put(G.p[a + 3], 3, 8 * d); for (const i of [1, 2, 4]) put(G.p[a + i], 6 - i * 3, 10 * d); G.team(1 - t).forEach((p, i) => put(p, G.p[a + i].x * .8, G.p[a + i].z + d)); G.matchups.screen[1 - t] = call; G.picks.call(h); G.rnd = rolls(list); G.picks.cover(G.picks.cur); return G; };
  test('the coach’s word goes, whatever the dice say', () => { for (const call of ['drop', 'switch', 'hedge']) for (const r of [.1, .4, .9]) assert.equal(pick(0, call, [r]).picks.cur.cov, call); assert.equal(pick(0, '', [.1]).picks.cur.cov, 'hedge'); });
  test('left to themselves they never trade the user’s man, told to they do, and he hears who he has now', () => {
    const quiet = pick(1, '', [.4], { user: true }); assert.notEqual(quiet.picks.cur.cov, 'switch'); const H = pick(1, 'switch', [.4], { user: true }); assert.equal(H.man(H.p[0]), H.p[8]); assert.equal(H.man(H.p[3]), H.p[5]);
    const on = H.ctrl === H.p[0] || H.ctrl === H.p[3]; assert.ok(on, 'the user is one of the two'); assert.equal(H.msg.txt, `Switch, you have ${H.man(H.ctrl).name}`);
  });
  test('they go over it on a man they guard tight, and under on one they give room', () => { const way = how => { const G = empty(), h = put(G.p[0], 0, 4.5); G.poss = 0; G.phase = 'live'; G.give(h, 'drib'); rate(h, { three: 70 }); put(G.p[3], 3, 8); G.matchups.play(1, h, how); G.picks.call(h); G.rnd = rolls([.9, how ? how === 'tight' ? .99 : .01 : .5]); G.picks.cover(G.picks.cur); return G.picks.cur.way; }; assert.equal(way('tight'), 'over'); assert.equal(way('loose'), 'under'); });
  test('the user goes through them with the screen button on defense, and only there', () => {
    const G = empty({ user: true }), C = G.controls; G.phase = 'live'; G.poss = 1; G.give(put(G.p[5], 0, -4), 'drib'); const seen = []; for (let i = 0; i < 4; i++) { C.press('screen'); seen.push(G.matchups.screen[0]); } assert.deepEqual(seen, ['drop', 'switch', 'hedge', '']); assert.equal(G.msg.txt, 'Screens: your team decides'); assert.equal(G.matchups.screen[1], '');
    G.give(put(G.p[0], 0, 4), 'drib'); C.press('screen'); assert.equal(G.matchups.screen[0], ''); const S = game({ user: true, solo: true }); S.poss = 1; Object.assign(S.ball, { own: null, st: 'free' }); S.controls.press('screen'); assert.equal(S.matchups.screen[0], '');
  });
  test('the big man who jumps out stays in front of the ball until his teammate is back', () => {
    const out = z => { const G = empty(), h = put(G.p[0], .5, HOOP - 7), s = put(G.p[3], -.4, HOOP - 7), on = put(G.p[5], 0, z), big = put(G.p[8], .5, HOOP - 5.8); G.poss = 0; G.phase = 'live'; G.give(h, 'drib'); G.picks.cur = { h, by: s, side: 1, st: 'roll', t: .7, x: s.x, z: s.z, cov: 'hedge', big, on, way: 'over' }; let t = null; const { go } = G.ai; G.ai.go = (p, x, z, o) => { t = { x, z }; return go.call(G.ai, p, x, z, o); }; const w = G.defense.coverScreen(big, { hz: HOOP }); return w && t; };
    const t = out(HOOP - 8); assert.ok(t && dist(t, { x: .5, z: HOOP - 7 }) < 1.2 && t.z > HOOP - 7, 'between the ball and the basket'); assert.equal(out(HOOP - 6.2), null, 'he goes back to his own man');
  });
  test('every one of them is a call', () => assert.deepEqual(SCREENS, ['', 'drop', 'switch', 'hedge']));
});

describe('the computer’s coach', () => {
  const hurt = (o = {}, set = () => { }) => { const G = mine(o), s = G.p[1]; for (const p of G.p) rate(p, { three: 74, def: 70 }); set(G, s); s.st.pts = 12; G.score = [14, 4]; G.coaching.adjust(1); return [G, s]; };
  test('puts a better defender on the man who is hurting them, if he is about the size', () => { let [G, s] = hurt({}, G => rate(G.p[7], { def: 88 })); assert.equal(G.guard(s), G.p[7]); [G, s] = hurt({}, G => rate(G.p[9], { def: 99 })); assert.equal(G.guard(s), G.p[6], 'not the center'); [G, s] = hurt({}, G => rate(G.p[7], { def: 72 })); assert.equal(G.guard(s), G.p[6], 'not for so little'); });
  test('crowds a shooter, switches his screens if the big men are up to it, and leaves room to those who can’t shoot', () => { const [G, s] = hurt({}, (G, s) => { rate(s, { three: 88 }); rate(G.p[2], { three: 58 }); rate(G.p[4], { three: 30 }); }); assert.equal(G.matchups.on(s), 1); assert.equal(G.matchups.screen[1], 'switch'); const [H] = hurt({}, (G, s) => { rate(s, { three: 88 }); rate(G.p[9], { def: 55 }); }); assert.equal(H.matchups.screen[1], 'hedge', 'his center can’t guard anybody out there'); assert.equal(G.matchups.on(G.p[2]), -1); assert.equal(G.matchups.on(G.p[4]), 0, 'the center is close to the basket anyway'); });
  test('starts again from nothing at the next break, does none of it on Rookie, and never speaks for the user', () => { const [G, s] = hurt({}, G => rate(G.p[7], { def: 88 })); s.st.pts = 0; G.score = [0, 0]; G.coaching.adjust(1); assert.equal(G.guard(s), G.p[6]); const [R, r] = hurt({ diff: 'Rookie' }, G => rate(G.p[7], { def: 88 })); assert.equal(R.guard(r), R.p[6]); assert.ok(R.matchups.plain && G.matchups.plain); });
});
