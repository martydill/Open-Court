// The playbook: calling a play, running it, what the other side makes of it, and when the computer's coach uses one.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, put, run, until, DT, HOOP, dist, names } from '../helpers.js';
import { PLAYS, playOf } from '../../src/game/plays.js';

// team 0 with the ball out front and a play called. Nobody's coach has ideas of his own
const called = (id, o = {}) => { const G = game({ seed: 5, len: 600, ...o }); G.plays.choose = () => { }; G.coaching.adjust = () => { }; if (id === 'gap') G.coaching.call(1, { guard: 'zone' }); G.setup(0, 'top'); G.coaching.call(0, { set: id }); return G; };
const running = (id, o) => until(called(id, o), G => G.plays.cur, 3);
// two players compared by number: when it fails, node would print the whole game
const same = (a, b, why) => assert.equal(a ? a.id : null, b ? b.id : null, why);
const press = G => G.controls.press('play');

describe('the book', () => {
  test('every play has five men with places on the floor, spread out, and steps that can end', () => {
    for (const p of PLAYS) { const go = p.steps[0].go, l = Object.values(go); assert.equal(l.length, 5, p.id); for (const [x, o] of l) assert.ok(Math.abs(x) < 7 && o > .4 && o < 8.6 && (Math.abs(x) > 2.44 || o > 4.19), `${p.id}: nobody waits in the lane`); l.forEach((a, i) => l.forEach((b, j) => { if (i < j) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 2, `${p.id} ${i} ${j}`); }));
      for (const s of p.steps) { assert.ok(s.max > 0); assert.ok(s.wait || s.pass || s.screen, p.id); for (const k of [...s.wait || [], ...s.pass || [], ...Object.keys(s.run || {})]) assert.ok(k in go, `${p.id} ${k}`); } assert.ok(p.steps.at(-1).pass, `${p.id} ends with a pass`); }
  });
  test('it goes to the man who suits it, or to the one it was called for', () => { const G = called(''), h = G.p[0], pin = playOf('pin'), lob = playOf('lob'); for (const p of G.p) p.a = { ...p.a, three: 60, dunk: 0 }; G.p[2].a.three = 95; G.p[3].a.dunk = 1; same(G.plays.cast(pin, h).s, G.p[2]); same(G.plays.cast(lob, h).s, G.p[3]); same(G.plays.cast(pin, h, G.p[4]).s, G.p[4]); const m = G.plays.cast(pin, h, h); same(m.h, h, 'he has it already'); assert.equal(new Set([m.h, m.s, m.b, ...m.rest]).size, 5); });
  test('it goes to the side where they have less to run', () => { for (const s of [1, -1]) { const G = called('pin'); put(G.p[1], 4 * s, HOOP - 2); put(G.p[4], 3 * s, HOOP - 4); put(G.p[2], -6 * s, HOOP - 5); put(G.p[3], -6 * s, HOOP - 1); G.plays.begin(playOf('pin'), G.p[0]); assert.equal(G.plays.cur.side, s); } });
});

describe('running one', () => {
  test('each gets to its last step most of the time, whoever has the ball passes, and it is over after a shot or a turnover', () => {
    for (const { id, steps } of PLAYS) { let last = 0; for (let seed = 1; seed <= 6; seed++) { const G = called(id, { seed }); let i = -1; for (let n = 0; n < 60 * 16 && (G.poss === 0 && !G.score[0] || i < 0); n++) { G.step(DT); if (G.plays.cur) i = G.plays.cur.i; } run(G, 2 * DT); if (i === steps.length - 1) last++; assert.ok(!G.plays.cur, id); assert.equal(G.coaching.calls[0].set, '', id); } assert.ok(last >= 4, `${id} got there ${last} of 6 times`); }
  });
  test('the man who screens stands still in the way of the one he screens for, and is hard to move', () => { const G = until(running('pin'), G => G.plays.still, 5), b = G.plays.still, { of } = G.plays.cur.screen, e = G.guard(of), at = { x: b.x, z: b.z }; assert.ok(dist(b, e) < 1.6); assert.ok(G.contact.mass(b) > 4 * .8); run(G, .3); assert.ok(dist(b, at) < .25); same(G.picks.still, G.plays.still); });
  test('after the screen he is let go, and moves on', () => { const G = until(running('pin'), G => G.plays.still, 5), b = G.plays.still; until(G, G => !G.plays.still, 4); same(G.picks.still, null); assert.ok(G.contact.mass(b) < 3); });
  test('the ball going to somebody else ends it, and to a man later in the play goes on from there', () => { let G = running('gap'); const P = G.plays.cur; G.give(P.men.b, 'hold'); run(G, DT); assert.equal(G.plays.cur && G.plays.cur.i, 3); G = running('pin'); G.give(G.plays.cur.men.x, 'hold'); run(G, DT); assert.ok(!G.plays.cur); assert.equal(G.coaching.calls[0].set, ''); });
  test('a whistle stops it, and it is run again after the throw-in; a new team starts clean', () => { const G = running('pin'); G.dead('Out of bounds', 0); run(G, DT); assert.ok(!G.plays.cur); assert.equal(G.coaching.calls[0].set, 'pin'); until(G, G => G.plays.cur, 12); assert.equal(G.plays.cur.play.id, 'pin'); G.give(G.p[5], 'hold'); run(G, DT); assert.ok(!G.plays.cur); assert.equal(G.coaching.calls[0].set, ''); });
  test('nobody leaves on a cut of his own or calls another screen meanwhile', () => { const G = running('gap'); for (const p of G.team(0)) p.cutT = -1; run(G, .5); assert.ok(G.team(0).every(p => !p.cut)); assert.ok(!G.picks.cur); assert.ok(!G.post.seal); });
  test('in a pick and pop he steps out, whatever his dice say', () => { const G = until(running('pop'), G => G.picks.cur && !['go', 'set'].includes(G.picks.cur.st), 6); assert.equal(G.picks.cur.st, 'pop'); same(G.picks.cur.by, G.plays.cur.men.s); });
  test('a play called for one man falls back on getting him the ball', () => { const G = called('pin'); G.coaching.call(0, { play: G.p[2].key }); same(G.coaching.target(0), null, 'the play sees to it'); until(G, G => G.plays.cur, 3); same(G.plays.cur.men.s, G.p[2]); G.plays.over(); same(G.coaching.target(0), G.p[2]); });
});

describe('the user’s button', () => {
  const user = (o = {}) => { const G = called('', { user: true, ...o }); G.msg = null; return G; };
  test('calls the last play, then the next ones, then none, and says which', () => { const G = user(), seen = []; G.plays.last = 'give'; for (let i = 0; i < 8; i++) { press(G); seen.push([G.coaching.calls[0].set, G.msg.txt]); } assert.deepEqual(seen.map(([id]) => id), ['give', 'post', 'lob', 'gap', 'pop', 'pin', '', 'give']); assert.equal(seen[0][1], 'Give and go'); assert.equal(seen[6][1], 'No play'); });
  test('it starts a moment later, though he stands still, and pressing then calls it off', () => { const G = user(); press(G); run(G, .5); assert.ok(!G.plays.cur, 'he may still press again'); until(G, G => G.plays.cur, 2); press(G); assert.ok(!G.plays.cur); assert.equal(G.coaching.calls[0].set, ''); assert.equal(G.msg.txt, 'Play called off'); });
  test('pressed on defense, it waits for the ball; in practice it does nothing', () => { const G = user(); G.give(G.p[5], 'drib'); press(G); run(G, 1.5); assert.ok(!G.plays.cur); assert.ok(G.coaching.calls[0].set); G.setup(0, 'top'); until(G, G => G.plays.cur, 3); const S = game({ user: true, solo: true }); press(S); assert.equal(S.coaching.calls[0].set, ''); });
  // he does what he is told: goes to the marked place, and passes when it says so
  const obey = (id, secs = 10) => { const G = called(id, { user: true }), said = new Set(), to = []; G.plays.asked = -9; let i = 0; for (; i < secs / DT && (G.plays.cur || !said.size); i++) { const s = G.plays.spot, c = G.ctrl, l = s && dist(s, c), h = G.plays.hint; Object.assign(G.controls.stick, s ? { x: (s.x - c.x) / l, z: (s.z - c.z) / l } : { x: 0, z: 0 }); if (h) said.add(h); if (/^Pass to/.test(h) && !c.act && i % 10 === 0) { const q = G.passing.best(c); assert.ok(h.includes(q.name), `${h}, but it would go to ${q.name}`); press2(G); to.push(q); } G.step(DT); } return [G, [...said], to]; }, press2 = G => G.controls.press('pass');
  test('the marked place and the hints take him through every play that starts with a place to go', () => { for (const id of ['pin', 'give', 'post', 'lob', 'gap']) { const [G, said, to] = obey(id); assert.ok(said.some(s => /marked place/.test(s)), id); assert.ok(to.length >= 1, `${id}: ${said}`); assert.ok(!G.plays.cur); } });
  test('the pass goes to the man in the play, unless he clearly points at somebody else', () => { const G = until(running('gap', { user: true }), G => G.plays.next(0), 6), q = G.plays.next(0), c = G.ctrl, P = G.plays.cur; Object.assign(G.controls.stick, { x: 0, z: 0 }); same(G.passing.best(c), q); put(c, P.place.h[0], HOOP - P.place.h[1]); assert.equal(G.plays.spot, null); const y = P.men.y, l = dist(y, c); Object.assign(G.controls.stick, { x: (y.x - c.x) / l, z: (y.z - c.z) / l }); same(G.passing.best(c), y); });
  test('driving to the basket ends it', () => { const G = running('gap', { user: true }); put(G.ctrl, 1, HOOP - 4); run(G, DT); assert.ok(!G.plays.cur); });
});

describe('the other side', () => {
  const reads = (id, more = () => { }) => { let n = 0; for (let seed = 1; seed <= 30; seed++) { const G = called(id, { seed }); more(G); until(G, G => G.plays.cur, 3); const P = G.plays.cur; G.plays.read(P, P.play.steps.at(-1)); if (P.reader) n++; } return n; };
  test('clever men see it coming more often, and everybody does who has seen it before', () => { const iq = v => G => { for (const p of G.p) p.a = { ...p.a, iq: v }; }, a = reads('pin', iq(60)), b = reads('pin', iq(95)); assert.ok(b > a + 3, `${a} then ${b}`); const c = reads('pin', G => { iq(60)(G); G.plays.known[0].pin = 4; }); assert.ok(c > a + 8, `${a} then ${c}`); });
  test('the user’s own man never leaves by himself, and in a zone nobody does', () => { const G = running('pin', { user: true }), P = G.plays.cur; G.rnd = () => 0; P.t = 0; G.ctrl = G.guard(P.men.b); G.plays.read(P, P.play.steps.at(-1)); same(P.reader, null); G.ctrl = G.p[0]; G.plays.read(P, P.play.steps.at(-1)); assert.ok(P.reader); G.coaching.call(1, { guard: 'zone' }); G.plays.read(P, P.play.steps.at(-1)); same(P.reader, null); });
  test('he gets to the rim before the lob, and leaves the screener open', () => { const near = sees => { const G = until(running('lob'), G => G.plays.cur && G.plays.cur.i === 2, 6), P = G.plays.cur, e = G.guard(P.men.b); P.reader = sees ? e : null; G.passing.pass = () => { }; run(G, 1); return [G.dh(e, 0), dist(e, P.men.b)]; }, [a, b] = near(true), [c, d] = near(false); assert.ok(a < c - 1, `${a} and ${c} from the hoop`); assert.ok(b > d + 1); });
  test('a play grows familiar with use, and is forgotten again', () => { const G = called(''), h = G.p[0], use = id => { G.plays.begin(playOf(id), h); G.plays.cur = null; }; use('pin'); assert.equal(G.plays.again(0, 'pin'), 0, 'the first time nobody knows it'); use('pin'); use('pin'); const top = G.plays.again(0, 'pin'); assert.ok(top > 1); for (let i = 0; i < 4; i++) use('give'); assert.ok(G.plays.again(0, 'pin') < top - .5); });
});

describe('the computer’s coach', () => {
  const trip = (seed, more = () => { }, o = {}) => { const G = game({ seed, len: 600, ...o }); G.setup(0, 'top'); more(G); for (let i = 0; i < 3 / DT && !G.plays.thought; i++) G.step(DT); return G.coaching.calls[0].set || G.plays.cur && G.plays.cur.play.id || ''; }, trips = (n, ...a) => Array.from({ length: n }, (_, i) => trip(i + 1, ...a));
  test('runs one now and then, and not always the same', () => { const l = trips(40), k = l.filter(Boolean); assert.ok(k.length > 8 && k.length < 32, `${k.length} of 40`); assert.ok(new Set(k).size >= 3); assert.ok(!k.includes('gap'), 'that one is for a zone'); });
  test('against a zone it is mostly the one made for it', () => { const k = trips(40, G => G.coaching.call(1, { guard: 'zone' })).filter(Boolean); assert.ok(k.filter(id => id === 'gap').length > k.length / 2, k.join()); });
  test('it suits his men: no pops without a shooter, no lobs without a dunker', () => { const k = trips(40, G => { for (const p of G.team(0)) p.a = { ...p.a, three: 55, dunk: 0 }; }).filter(Boolean); assert.ok(k.length > 5); for (const id of ['pop', 'pin', 'lob']) assert.ok(!k.includes(id), id); });
  test('not when he is in a hurry, or holds the ball', () => { const late = lead => G => { G.per = G.quarters; G.clock = 20; G.score = lead > 0 ? [20, 10] : [10, 20]; }; assert.deepEqual(trips(15, late(1)).filter(Boolean), []); assert.deepEqual(trips(15, late(-1)).filter(Boolean), []); });
  test('never for the user', () => { const G = game({ user: true, seed: 2 }); G.setup(0, 'top'); run(G, 3); assert.equal(G.plays.thought, false); assert.ok(!names(G).includes('play')); });
});
