// Which pass he throws, where it goes, and how easily it is picked off.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { PASSES, choosePass } from '../../src/animation/passes.js';
import { CT, DT, HOOP, empty, events, put, rolls, until } from '../helpers.js';

const now = (o = {}) => ({ d: 5, risk: 0, press: 0, turn: 0, rim: 0, big: 0, drib: 0, speed: 0, iq: 76, ...o });
// how often each comes out of a thousand
const often = c => { const n = {}; for (let i = 0; i < 1000; i++) { const k = choosePass(c, () => (i + .5) / 1000); n[k] = (n[k] || 0) + 1; } return n; };
// a man with the ball at 0, 4 and a team-mate somewhere else
const two = (x, z, more = {}) => { const G = empty(), p = put(G.p[0], 0, 4, { yaw: Math.atan2(x, z - 4), ...more }), q = put(G.p[1], x, z, { yaw: Math.atan2(-x, 4 - z) }); G.poss = 0; G.give(p, 'hold'); G.poseAll(DT); return { G, p, q }; };
const thrown = (G, p, q, k) => { G.passing.pick = k; G.passing.pass(p, q); return until(G, () => G.ball.st === 'pass', 1); };

describe('which pass', () => {
  test('with nobody about, mostly a plain one', () => { const n = often(now()); assert.ok(n.chest > 600, JSON.stringify(n)); });
  test('off the floor or over the top when somebody is in the way', () => { const a = often(now()), b = often(now({ risk: .6 })); assert.ok(b.bounce > (a.bounce || 0) * 1.5); const far = often(now({ risk: .6, d: 9 })); assert.ok(far.over > 400 && !(far.chest > 150), JSON.stringify(far)); });
  test('one hand off the dribble, and none of that without one', () => { assert.ok(often(now({ drib: 1, speed: 3 })).push > 350); for (const k of ['push', 'behind']) assert.equal(often(now({ iq: 98, turn: 1 }))[k], undefined, k); });
  test('round his man only with one right in front of him', () => { assert.ok(often(now({ press: 1 })).wrap > 300); assert.equal(often(now()).wrap, undefined); });
  test('the long one only when it is far', () => { assert.equal(often(now({ d: 9 })).baseball, undefined); assert.ok(often(now({ d: 17 })).baseball > 400); });
  test('fancy ones are for good passers, and only to somebody beside them', () => { const c = { turn: 1, drib: 1, speed: 2 }; for (const k of ['behind', 'blind']) { assert.equal(often(now({ ...c, iq: 70 }))[k], undefined, k); assert.ok(often(now({ ...c, iq: 92 }))[k] > 60, k); assert.equal(often(now({ ...c, turn: 0, iq: 92 }))[k], undefined, k); } });
  test('he sees who is in front of him, and not who is behind', () => { const { G, p, q } = two(0, 10), e = put(G.p[5], .3, 5.1); assert.equal(G.passing.situation(p, q, 6).press, 1); put(e, 0, 2.9); assert.equal(G.passing.situation(p, q, 6).press, 0); });
  test('it goes out on the side away from his man', () => { for (const x of [-.5, .5]) { const { G, p, q } = two(0, 9); put(G.p[5], x, 4.9); G.passing.pick = 'wrap'; G.passing.pass(p, q); assert.equal(p.act.side, -Math.sign(x)); } });
  test('a throw-in is never a fancy one', () => { const { G, p, q } = two(5, 5, { yaw: 0 }); assert.ok(G.passing.situation(p, q, 5).turn > 1); G.phase = 'inb'; assert.equal(G.passing.situation(p, q, 5).turn, 0); });
});

describe('where it goes', () => {
  for (const k of Object.keys(PASSES)) test(`${k}: gets there from any side`, () => { const d = k === 'baseball' ? 14 : k === 'dump' ? 2.6 : 5; for (const a of [0, 1.1, -1.1]) { const { G, p, q } = two(Math.sin(a) * Math.min(d, 7), 4 - Math.cos(a) * d, { yaw: Math.PI }); thrown(G, p, q, k); until(G, () => G.ball.st !== 'pass', 2); assert.equal(G.ball.own, q, `${k} at ${a}`); } });
  test('a bounce pass meets the floor once, past the middle, and comes up to his waist', () => {
    const { G, p, q } = two(0, 10); thrown(G, p, q, 'bounce'); const at = []; let low = 9; until(G, () => G.ball.st !== 'pass', 2, () => { const b = G.ball; if (b.st !== 'pass') return; low = Math.min(low, b.y); if (b.pass.hit && !at.length) at.push(b.z); }); assert.equal(events(G, 'bounce').length, 1); assert.ok(low < CT.B + .1 && low > CT.B - .01, `${low}`); assert.ok(at[0] > 7 && at[0] < 9, `${at[0]}`); assert.equal(G.ball.own, q); assert.ok(q.got.at[1] > .5 && q.got.at[1] < 1.1, `${q.got.at[1]}`); assert.equal(q.got.kind, 'low');
  });
  test('a poor passer is off by more than a good one, and nobody misses his man altogether', () => { const off = iq => { const { G, p } = two(0, 10); p.a = { ...p.a, iq }; G.rnd = rolls([1, 1]); return Math.hypot(...G.passing.wild(p, 7)); }; assert.ok(off(62) > off(95) * 2); assert.ok(off(55) < .8); });
  test('how he stands changes nothing about where a pass goes', () => { const go = low => { const { G, p, q } = two(3, 9); for (let i = 0; i < 30; i++) { p.A.bp[1] = low ? .8 : 1.3; G.posing.low = () => ({ sink: low ? .25 : 0, bow: low ? .3 : 0 }); G.poseAll(DT); } G.rnd = () => .5; G.passing.pick = 'chest'; G.passing.pass(p, q); for (let i = 0; i < 40 && G.ball.st !== 'pass'; i++) { G.movement.action(p, DT); if (G.ball.st !== 'pass') G.flight.step(DT); } const { vx, vy, vz, pass: { T } } = G.ball; return [vx, vy, vz, T]; }; assert.deepEqual(go(true), go(false)); });
  test('he turns to his man, unless it is one he throws without looking', () => { for (const [k, turns] of [['chest', true], ['blind', false], ['behind', false]]) { const { G, p, q } = two(5, 5, { yaw: 0 }); thrown(G, p, q, k); assert.equal(Math.abs(p.yaw - Math.atan2(5, 1)) < .3, turns, `${k}: ${p.yaw.toFixed(2)}`); } });
});

describe('picking it off', () => {
  // the share of passes of this kind stolen by one man standing in the middle of the lane
  const share = k => { let n = 0; for (let i = 0; i < 100; i++) { const { G, p, q } = two(0, 11), e = put(G.p[5], 0, 7.5); G.passing.pick = k; G.rnd = () => (i + .5) / 100; G.movement.wish = () => ({ x: 0, z: 0, face: null, sprint: false }); G.passing.pass(p, q); for (let j = 0; j < 90 && G.ball.own !== q && G.ball.own !== e; j++) { G.movement.step(p, DT); G.t += DT; G.flight.step(DT); } if (G.ball.own === e) n++; } return n / 100; };
  test('a bounce pass or one over his head gets by him more often than a chest pass', () => { const c = share('chest'); assert.ok(c > .1, `${c}`); for (const k of ['bounce', 'over', 'hook']) assert.ok(share(k) < c * .75, `${k} ${share(k)}, chest ${c}`); });
});
describe('taking it', () => {
  test('an open man near enough makes ready to shoot, and one on the move or far out doesn’t', () => { const { G, q } = two(3, HOOP - 6); assert.ok(G.passing.ready(q)); q.vx = 4; assert.ok(!G.passing.ready(q)); q.vx = 0; put(q, 3, 0); assert.ok(!G.passing.ready(q)); put(q, 3, HOOP - 6); put(G.p[5], 3, HOOP - 7); assert.ok(!G.passing.ready(q)); });
  test('it comes in from where he caught it', () => { const { G, p, q } = two(0, 10); thrown(G, p, q, 'chest'); until(G, () => G.ball.own === q, 2); const l = []; for (let i = 0; i < 18; i++) { const { x, y, z } = G.ball; G.step(DT); l.push(Math.hypot(G.ball.x - x, G.ball.y - y, G.ball.z - z)); } assert.ok(Math.max(...l) < .16, `${Math.max(...l)}`); });
});
