// Post play: turning his back to the basket, backing a man down, and the hook, drop step and up-and-under that come out of it.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CT, DT, HOOP, empty, events, put, rolls, run, until } from '../helpers.js';
import { MOVES, askedMove, chooseMove } from '../../src/animation/moves.js';

const rate = (p, a) => { p.a = { ...p.a, ...a }; return p; };
// p.4 with the ball d metres out and p.9 between him and the hoop
const block = (o = {}, { d = 3.4, x = 0, gap = .7, left = false } = {}) => { const G = empty(o), z = HOOP - Math.sqrt(d * d - x * x), p = put(G.p[4], x, z, { en: 1 }), k = (d - gap) / d, e = put(G.p[9], x * k, HOOP - (HOOP - z) * k, { yaw: Math.PI, en: 1 }); p.pl = { ...p.pl, left }; G.phase = 'live'; G.poss = 0; G.give(p, 'hold'); G.sc = 20; if (o.user) G.ctrl = p; return [G, p, e]; };
const stick = (G, x, z, sprint = false) => { G.controls.stick = { x, z, sprint }; };
const away = (G, p) => Math.cos(p.yaw - Math.atan2(-p.x, HOOP - p.z)); // -1 with his back square to the hoop

describe('posting up', () => {
  test('the Screen button does it near the basket, turns his back, and lets him go again', () => {
    const [G, p] = block({ user: true }); G.controls.press('screen'); assert.ok(p.post); assert.equal(G.picks.cur, null); assert.equal(G.ball.st, 'drib'); run(G, .8); assert.ok(away(G, p) < -.8, `${away(G, p)}`); G.controls.press('screen'); assert.equal(p.post, null);
  });
  test('further out the button still calls a screen', () => { const [G, p] = block({ user: true }, { d: 8 }); G.controls.press('screen'); assert.equal(p.post, null); assert.ok(G.picks.cur); });
  test('not without his dribble, with nobody near, behind the backboard, or under the rim', () => {
    const can = (o, f = () => { }) => { const [G, p, e] = block({}, o); f(G, p, e); return G.post.can(p); }; assert.ok(can({})); assert.ok(!can({}, (G, p) => { p.used = true; })); assert.ok(!can({}, (G, p, e) => { e.z = -13; })); assert.ok(!can({}, (G, p) => { p.z = HOOP + .5; p.x = 2; })); assert.ok(!can({ d: 1.2 })); assert.ok(!can({}, G => { G.phase = 'inb'; }));
  });
  test('the ball goes on the side away from his man', () => { for (const s of [-1, 1]) { const [G, p, e] = block(); e.x = s * .5; G.post.start(p); run(G, .9); const c = Math.cos(p.yaw), n = Math.sin(p.yaw), left = c * (G.ball.x - p.x) - n * (G.ball.z - p.z); assert.ok(left * p.sd > 0); assert.ok((G.ball.x - p.x) * s < .12, `man at ${s}, ball at ${(G.ball.x - p.x).toFixed(2)}`); } });
  const gained = (mass, o) => { const [G, p, e] = block({ user: true }, o); const m = G.contact.mass.bind(G.contact); G.contact.mass = q => q === p ? mass : q === e ? 1.2 : m(q); G.rnd = () => .99; G.controls.press('screen'); stick(G, 0, 1); const d = G.dh(p); run(G, 1.2); return d - G.dh(p); };
  test('a heavy man moves a light one further than the other way round', () => { const big = gained(1.5), even = gained(1.2), small = gained(.9); assert.ok(big > even + .15 && even > small + .15, [big, even, small].map(v => v.toFixed(2)).join()); assert.ok(small > 0 && big < 2); });
  test('both feel it, and pushing costs them more than standing there', () => { const after = push => { const [G, p, e] = block({ user: true }); G.rnd = () => .99; p.en = e.en = .7; G.controls.press('screen'); stick(G, 0, push); run(G, 1.5); return [p.en, e.en, events(G, 'bump').length]; }, [a, b, n] = after(1), [c, d, m] = after(0); assert.ok(n > m); assert.ok(a < c - .05 && b < d - .05, [a, c, b, d].map(v => v.toFixed(2)).join()); });
  test('sprinting gets him out of it; being stopped, passing or wandering off ends it', () => {
    let [G, p] = block({ user: true }); G.controls.press('screen'); run(G, .1); stick(G, 1, 0, true); run(G, .1); assert.equal(p.post, null); [G, p] = block({ user: true }); G.controls.press('screen'); G.passing.pass(p, G.p[0]); G.step(DT); assert.equal(p.post, null); [G, p] = block(); G.post.start(p); p.halt(); assert.equal(p.post, null); [G, p] = block(); G.post.start(p); p.z = HOOP - 8; G.post.step(DT); assert.equal(p.post, null);
  });
  test('works in practice, with nobody on him', () => { const G = empty({ user: true, solo: true }), p = G.ctrl; Object.assign(p, { x: 0, z: G.hoop(0) - 3 * G.dir(0), act: null }); G.phase = 'live'; G.give(p, 'hold'); G.controls.press('screen'); assert.ok(p.post); run(G, .4); G.controls.press('shoot'); assert.equal(p.act.kind, 'hook'); });
  test('reaching in from behind him seldom works', () => { const [G, p, e] = block(); p.yaw = Math.PI; const plain = G.defense.stealOdds(e, p); p.post = { t: 0 }; assert.ok(G.defense.stealOdds(e, p) < plain * .7); });
});

describe('the hook', () => {
  const hook = (o = {}, at = {}) => { const [G, p, e] = block({ user: true, ...o }, at); G.controls.press('screen'); run(G, .5); G.controls.press('shoot'); return [G, p, e]; };
  test('is what Shoot does with a man on him, and a turnaround with the stick pulled away', () => {
    const [G, p] = hook(); assert.equal(p.act.kind, 'hook'); assert.equal(G.controls.hold, p.act); const kind = mid => { const [G, p] = block({ user: true }); rate(p, { mid }); G.controls.press('screen'); run(G, .4); stick(G, 0, -1); G.controls.press('shoot'); return p.act.kind; }; assert.equal(kind(80), 'onefoot', 'off one foot if he shoots well'); assert.equal(kind(72), 'fade'); assert.equal(kind(50), null);
  });
  test('only out of the post, and only close', () => { const at = o => ({ d: 3, con: .5, mid: 60, back: 0, ...o }); assert.equal(askedMove('jumper', at({ post: 1 })), 'hook'); assert.equal(askedMove('jumper', at()), 'jumper'); assert.equal(askedMove('jumper', at({ post: 1, d: 5.5 })), 'jumper'); let n = 0; assert.equal(chooseMove('jumper', at(), () => { n++; return .9; }), 'jumper'); assert.equal(n, 0); });
  test('goes up side on, in the hand away from the hoop, and in when it should', () => {
    for (const left of [false, true]) for (const x of [-1.6, 0, 1.6]) {
      const [G, p] = hook({}, { left, x }), a = p.act; assert.equal(a.hand, left ? 0 : 1); G.shooting.chance = () => 1; G.defense.blocks = () => false; G.shooting.fouledBy = () => null; G.rnd = () => .5; let was = null, top = 0;
      until(G, () => a.done, 2, () => { const b = G.ball, at = [b.x, b.y, b.z]; if (a.done) return; if (was) assert.ok(Math.hypot(...at.map((v, i) => v - was[i])) < 13 * DT, `the ball jumps ${Math.hypot(...at.map((v, i) => v - was[i])).toFixed(2)} m at ${a.t.toFixed(2)}`); was = at; if (a.t < .2) return; const gap = Math.hypot(...p.rig.bone(a.hand ? 'R Hand' : 'L Hand', [0, 0, 0]).map((v, i) => v - at[i])); assert.ok(gap < .24, `hand ${gap.toFixed(2)} m from the ball at ${a.t.toFixed(2)}`); if (a.t > .45) { const h = [-p.x, HOOP - p.z], l = Math.hypot(...h), far = ((b.x - p.x) * h[0] + (b.z - p.z) * h[1]) / l; assert.ok(far < .30, 'he keeps it on the far side of his body'); } top = Math.max(top, b.y); });
      assert.ok(top > 2.6, `let go at ${top.toFixed(2)} m`); const side = Math.cos(p.yaw - Math.atan2(-p.x, HOOP - p.z)); assert.ok(Math.abs(side) < .3, 'side on'); until(G, G => G.phase === 'made', 3); assert.deepEqual(G.score, [2, 0]); assert.match(G.msg.txt, /Hook shot by/);
    }
  });
  test('is harder to bother and to block than a jumper, and is about his touch', () => {
    const [G, p] = hook(), P = (kind, c, a = {}) => { rate(p, { mid: 60, fin: 80, ...a }); p.act.kind = kind; p.act.user = false; p.act.let = .576; return G.shooting.chance(p, p.act, c, false); }; assert.ok(P('hook', .6) / P('hook', 0) > P(null, .6) / P(null, 0)); assert.ok(P('hook', .4, { fin: 90 }) > P('hook', .4, { fin: 60 })); assert.ok(MOVES.hook.block < 1); const v = P('hook', .5); assert.ok(v > .35 && v < .6, v.toFixed(2));
  });
  test('a tap is a fake: he turns to face the hoop, and may then step through', () => {
    const [G, p, e] = hook(); G.rnd = () => 0; run(G, .06); G.controls.release('shoot'); assert.ok(p.act.fake); until(G, () => !p.act, 2); assert.ok(p.used); assert.ok(e.act && e.act.bit); G.controls.press('shoot'); assert.equal(p.act.kind, 'under'); G.rnd = () => .5; G.shooting.fouledBy = () => null; G.shooting.chance = () => 1; until(G, G => G.phase === 'made', 3); assert.match(G.msg.txt, /Up and under by/);
  });
});

describe('the drop step', () => {
  test('goes by on the side the stick points to, facing the hoop, with the ball in the other hand', () => {
    for (const s of [-1, 1]) { const [G, p] = block({ user: true }); G.rnd = () => .99; G.controls.press('screen'); run(G, .8); G.rnd = () => 0; const sd = p.sd; stick(G, s, 0); G.controls.press('move'); assert.equal(p.post, null); assert.ok(p.sp); stick(G, 0, 1); let turned = 0, y = p.yaw; until(G, () => !p.sp, 1, () => { const dy = Math.atan2(Math.sin(p.yaw - y), Math.cos(p.yaw - y)); assert.ok(Math.abs(dy) < .25); turned += dy; y = p.yaw; }); assert.ok(p.x * s > .3, `${p.x.toFixed(2)}`); assert.ok(Math.abs(turned) > 1.2 && Math.abs(turned) < 4.4, turned.toFixed(2)); assert.ok(away(G, p) > .2); assert.equal(p.sd, -sd); }
  });
  test('gets him to the rim, for a dunk or a layup', () => { for (const s of [-1, 1]) for (const roll of [0, .99]) { const [G, p] = block({ user: true }); G.rnd = () => .99; G.controls.press('screen'); run(G, .8); stick(G, s, 0); G.rnd = () => roll; G.controls.press('move'); G.rnd = () => .99; stick(G, 0, 1); const d = G.dh(p); run(G, .46); assert.ok(G.dh(p) < d - .8, `${d.toFixed(2)} to ${G.dh(p).toFixed(2)} m`); G.controls.press('shoot'); assert.equal(p.act.name, 'layup'); } });
  test('may leave his man standing, a clever one less often', () => { const beat = (iq, r) => { const [G, p, e] = block(); rate(e, { iq }); G.post.start(p); G.rnd = () => r; G.post.drop(p, 1); return e.stun > 0; }; assert.ok(beat(60, .3)); assert.ok(!beat(60, .95)); const odds = iq => { let n = 0; for (let i = 0; i < 100; i++) n += beat(iq, i / 100); return n; }; assert.ok(odds(50) > odds(95)); });
  test('with no room given he goes to the side his man is not on', () => { for (const s of [-1, 1]) { const [G, p, e] = block(); e.x = s * .3; G.post.start(p); assert.equal(Math.sign(G.post.room(p)), -s * Math.sign(G.post.axes(p)[2])); } });
});

describe('the computer', () => {
  test('turns his back on a smaller man, not a better one', () => { const wants = (mine, his, sc = 15) => { const [G, p, e] = block(); G.sc = sc; rate(p, { fin: mine }); rate(e, { def: his }); G.rnd = () => .1; return G.post.wants(p, G.tactics.plan(0)); }; assert.ok(wants(95, 60)); assert.ok(!wants(55, 95)); assert.ok(!wants(95, 60, 22), 'nor at once'); assert.ok(!wants(95, 60, 4), 'nor with no time left'); });
  test('backs in and finishes, or gives it up, before long', () => { for (const seed of [1, 2, 3, 4, 5, 6]) { const [G, p] = block({ seed }); G.post.start(p); until(G, () => !p.post, 6); } });
  test('asks for the ball on the block, gets it there, and posts up', () => {
    const G = empty(), h = put(G.p[0], 3, HOOP - 7.5), p = put(G.p[4], 2.6, HOOP - 2.4), e = put(G.p[9], 2.0, HOOP - 1.9); put(G.p[5], 1.4, HOOP - 6); G.phase = 'live'; G.poss = 0; G.give(h, 'hold'); G.sc = 18; G.post.seal = { by: p, side: 1, t: 0, set: false }; h.think = 9; run(G, .1); assert.ok(G.post.seal.set); h.holdT = 1; assert.ok(G.post.clear(h, p)); assert.ok(G.post.feed(h)); G.defense.intercepted = () => false; G.flight.intercepted = () => false; until(G, () => G.ball.own === p, 2); G.step(DT); assert.ok(p.post); assert.equal(G.post.seal, null); assert.ok(e);
  });
  test('no pass in to a man who is fronted', () => { const G = empty(), h = put(G.p[0], 0, HOOP - 7.5), p = put(G.p[4], 0, HOOP - 2.4), e = put(G.p[9], 0, HOOP - 1.7); assert.ok(G.post.clear(h, p)); e.z = HOOP - 3.1; assert.ok(!G.post.clear(h, p)); });
  test('may send a second man, who comes from somebody else', () => { const [G, p, e] = block(); put(G.p[7], 3, HOOP - 3); G.post.start(p); p.post.t = 1; assert.equal(G.post.helper(G.p[0]), null); G.rnd = () => 0; const by = G.post.helper(p); assert.equal(by, G.p[7]); assert.notEqual(by, e); G.rnd = () => .99; assert.equal(G.post.helper(p), by, 'he has made up his mind'); });
});
