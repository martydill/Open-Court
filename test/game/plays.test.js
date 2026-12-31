// The playbook: calling a play, running it, what the other side makes of it, and when the computer's coach uses one.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, put, run, until, DT, HOOP, dist, names } from '../helpers.js';
import { PLAYS, playOf, slot } from '../../src/game/plays.js';
import { bookOf } from '../../src/game/playbook.js';

// team 0 with the ball out front and a play called. Nobody's coach has ideas of his own
const called = (id, o = {}) => { const G = game({ seed: 5, len: 600, ...o }); G.plays.choose = () => { }; G.coaching.adjust = () => { }; if (id && playOf(id).kind === 'zone') G.coaching.call(1, { guard: 'zone', shape: id === 'front' ? '32' : '' }); G.setup(0, 'top'); G.coaching.call(0, { set: id }); return G; };
const running = (id, o) => until(called(id, o), G => G.plays.cur, 3);
// two players compared by number: when it fails, node would print the whole game
const same = (a, b, why) => assert.equal(a ? a.id : null, b ? b.id : null, why);
// the man who is standing as a screen, if there is one
const stood = G => G.p.find(p => G.plays.stands(p)) || null;
// poses change nothing about where anybody goes, and are most of the work
const plain = G => { G.poseAll = function () { this.ball.drawn = null; }; return G; };
// a throw-in for team 0 in front of the basket it attacks, with a play called for it
const BASE = { k: 'base', x: 3.4, z: HOOP + 2.22 }, SIDE = { k: 'side', x: 8.22, z: HOOP - 6 }, thrown = (id, o = {}, s = playOf(id).kind === 'side' ? SIDE : BASE) => { const G = called('', o); G.coaching.call(0, { inb: id }); G.inbounds.setup(0, s, 24); return G; };
const press = G => G.controls.press('play');

describe('who does what', () => {
  test('it goes to the man who suits it, or to the one it was called for', () => { const G = called(''), h = G.p[0], pin = playOf('pin'), lob = playOf('lob'); for (const p of G.p) p.a = { ...p.a, three: 60, dunk: 25 }; G.p[2].a.three = 95; G.p[3].a.dunk = 99; same(G.plays.cast(pin, h).s, G.p[2]); same(G.plays.cast(lob, h).s, G.p[3]); same(G.plays.cast(pin, h, G.p[4]).s, G.p[4]); const m = G.plays.cast(pin, h, h); same(m.h, h, 'he has it already'); assert.equal(new Set([m.h, m.s, m.b, ...m.rest]).size, 5); });
  test('it goes to the side where they have less to run', () => { for (const s of [1, -1]) { const G = called('pin'); put(G.p[1], 4 * s, HOOP - 2); put(G.p[4], 3 * s, HOOP - 4); put(G.p[2], -6 * s, HOOP - 5); put(G.p[3], -6 * s, HOOP - 1); G.plays.begin(playOf('pin'), G.p[0]); assert.equal(G.plays.cur.side, s); } });
});

describe('running one', () => {
  // the start of each play, and that it plays itself out. How good they are is another matter: some are read, some are cut off
  for (const [kind, most] of [['half', .7], ['zone', .7], ['last', .7], ['base', .6], ['side', .6]]) test(`each gets to the step it is for most of the time, and is over after a shot or a turnover: ${kind}`, () => {
    let all = 0, sum = 0; for (const { id, steps } of PLAYS.filter(p => p.kind === kind)) { let last = 0; for (let seed = 1; seed <= 4; seed++) {
      const G = plain(slot(kind) === 'inb' ? thrown(id, { seed }) : called(id, { seed })); if (kind === 'last') G.clock = G.after + 9; let i = G.plays.cur ? 0 : -1; const { enter } = G.plays; G.plays.enter = function (j) { i = j; enter.call(this, j); }; until(G, G => G.plays.cur, 3); until(G, G => !G.plays.cur, 16); if (i >= steps.findIndex(s => s.shot || s.seal || s.drive)) last++; if (G.phase === 'live') assert.equal(G.coaching.calls[0][slot(kind)], '', id);
    } assert.ok(last >= 1, `${id} never got there`); all += 4; sum += last; } assert.ok(sum / all > most, `${sum} of ${all}`);
  });
  test('the man who screens stands still in the way of the one he screens for, and is hard to move', () => { const G = until(running('pin'), stood, 5), b = stood(G), { of } = G.plays.cur.screens[0], e = G.guard(of), at = { x: b.x, z: b.z }; assert.ok(dist(b, e) < 1.6); assert.ok(G.contact.mass(b) > 4 * .8); run(G, .3); assert.ok(dist(b, at) < .25); assert.ok(G.picks.stands(b)); });
  test('after the screen he is let go, and moves on', () => { const G = until(running('pin'), stood, 5), b = stood(G); until(G, G => !stood(G), 4); assert.ok(!G.picks.stands(b)); assert.ok(G.contact.mass(b) < 3); });
  test('the ball going to somebody else ends it, and to a man later in the play goes on from there', () => { let G = running('gap'); const P = G.plays.cur; G.give(P.men.b, 'hold'); run(G, DT); assert.equal(G.plays.cur && G.plays.cur.i, 3); G = running('pin'); G.give(G.plays.cur.men.x, 'hold'); run(G, DT); assert.ok(!G.plays.cur); assert.equal(G.coaching.calls[0].set, ''); });
  test('a whistle stops it, and it is run again after the throw-in; a new team starts clean', () => { const G = running('pin'); G.dead('Out of bounds', 0); run(G, DT); assert.ok(!G.plays.cur); assert.equal(G.coaching.calls[0].set, 'pin'); until(G, G => G.plays.cur && !G.plays.cur.thrown, 16); assert.equal(G.plays.cur.play.id, 'pin'); G.give(G.p[5], 'hold'); run(G, DT); assert.ok(!G.plays.cur); assert.equal(G.coaching.calls[0].set, ''); });
  test('nobody leaves on a cut of his own or calls another screen meanwhile', () => { const G = running('gap'); for (const p of G.team(0)) p.cutT = -1; run(G, .5); assert.ok(G.team(0).every(p => !p.cut)); assert.ok(!G.picks.cur); assert.ok(!G.post.seal); });
  test('in a pick and pop he steps out, whatever his dice say', () => { const G = until(running('pop'), G => G.picks.cur && !['go', 'set'].includes(G.picks.cur.st), 6); assert.equal(G.picks.cur.st, 'pop'); same(G.picks.cur.by, G.plays.cur.men.s); });
  test('a play called for one man falls back on getting him the ball', () => { const G = called('pin'); G.coaching.call(0, { play: G.p[2].key }); same(G.coaching.target(0), null, 'the play sees to it'); until(G, G => G.plays.cur, 3); same(G.plays.cur.men.s, G.p[2]); G.plays.over(); same(G.coaching.target(0), G.p[2]); });
});

describe('the user’s button', () => {
  const user = (o = {}) => { const G = called('', { user: true, ...o }); G.msg = null; return G; };
  test('calls the last play, then those that suit his men, then none, and says which', () => {
    const G = user(), seen = []; G.plays.last.half = 'give'; for (let i = 0; i < 8; i++) { press(G); seen.push([G.coaching.calls[0].set, G.msg.txt]); } const ids = seen.map(([id]) => id); assert.equal(ids[0], 'give'); assert.equal(ids[6], ''); assert.equal(ids[7], 'give', 'and round again'); assert.equal(new Set(ids.slice(0, 6)).size, 6); assert.equal(seen[0][1], 'Give and go'); assert.equal(seen[6][1], 'No play');
    const book = bookOf(G.T[0]); for (const id of ids.slice(0, 6)) assert.ok(book.includes(playOf(id)) && playOf(id).kind === 'half', id); const [best] = G.plays.weigh(0, 'half', G.p[0])[0]; assert.ok(ids.includes(best.id));
  });
  test('what it offers goes by the moment: against a zone, near the end of a quarter, at a throw-in', () => {
    const kinds = more => { const G = user(); more(G); press(G); const c = G.coaching.calls[0]; return playOf(c.set || c.inb).kind; }; assert.equal(kinds(() => { }), 'half'); assert.equal(kinds(G => G.coaching.call(1, { guard: 'zone' })), 'zone'); assert.equal(kinds(G => { G.clock = G.after + 9; G.sc = 24; }), 'last');
    assert.equal(kinds(G => G.inbounds.setup(0, BASE, 24)), 'base'); assert.equal(kinds(G => G.inbounds.setup(0, SIDE, 24)), 'side'); assert.equal(kinds(G => G.dead('Out of bounds', 0, { k: 'side', x: 8.22, z: 6 })), 'side', 'before they line up'); assert.equal(kinds(G => G.inbounds.setup(0, { k: 'side', x: 8.22, z: -6 }, 24)), 'half', 'too far from the basket');
  });
  test('it starts a moment later, though he stands still, and pressing then calls it off', () => { const G = user(); press(G); run(G, .5); assert.ok(!G.plays.cur, 'he may still press again'); until(G, G => G.plays.cur, 2); press(G); assert.ok(!G.plays.cur); assert.equal(G.coaching.calls[0].set, ''); assert.equal(G.msg.txt, 'Play called off'); });
  test('pressed on defense, it waits for the ball; in practice it does nothing', () => { const G = user(); G.give(G.p[5], 'drib'); press(G); run(G, 1.5); assert.ok(!G.plays.cur); assert.ok(G.coaching.calls[0].set); G.setup(0, 'top'); until(G, G => G.plays.cur, 3); const S = game({ user: true, solo: true }); press(S); assert.equal(S.coaching.calls[0].set, ''); });
  // he does what he is told: goes to the marked place, and passes when it says so
  const obey = (id, secs = 10) => { const G = plain(called(id, { user: true })), said = new Set(), to = []; G.plays.asked = -9; let i = 0; for (; i < secs / DT && (G.plays.cur || !said.size); i++) { const s = G.plays.spot, c = G.ctrl, l = s && dist(s, c), h = G.plays.hint; Object.assign(G.controls.stick, s ? { x: (s.x - c.x) / l, z: (s.z - c.z) / l } : { x: 0, z: 0 }); if (h) said.add(h); if (/^Pass to/.test(h) && !c.act && i % 10 === 0) { const q = G.passing.best(c); assert.ok(h.includes(q.name), `${h}, but it would go to ${q.name}`); press2(G); to.push(q); } G.step(DT); } return [G, [...said], to]; }, press2 = G => G.controls.press('pass');
  test('the marked place and the hints take him through every play that starts with a place to go', () => { let n = 0, threw = 0; for (const { id } of PLAYS.filter(p => p.kind === 'half' || p.kind === 'zone')) if (playOf(id).steps[0].wait && !playOf(id).steps.some(s => s.pick || s.drive || s.hand)) { n++; const [G, said, to] = obey(id); assert.ok(said.some(s => /marked place/.test(s)), id); if (to.length) threw++; assert.ok(!G.plays.cur, id); } assert.ok(threw > n * .8, `he threw it in ${threw} of ${n}`); });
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
  test('runs one now and then, and not always the same', () => { const l = trips(40), k = l.filter(Boolean); assert.ok(k.length > 8 && k.length < 32, `${k.length} of 40`); assert.ok(new Set(k).size >= 7, `only ${new Set(k).size}`); assert.ok(k.every(id => playOf(id).kind === 'half')); });
  test('against a zone it is mostly one made for it', () => { const k = trips(40, G => G.coaching.call(1, { guard: 'zone' })).filter(Boolean); assert.ok(k.filter(id => playOf(id).kind === 'zone').length > k.length * .6, k.join()); });
  test('it suits his men: no pops without a shooter, no lobs without a dunker', () => { const k = trips(40, G => { for (const p of G.team(0)) p.a = { ...p.a, three: 55, dunk: 25 }; }).filter(Boolean); assert.ok(k.length > 5); for (const id of ['pop', 'pin', 'lob', 'stagger', 'elevator']) assert.ok(!k.includes(id), id); });
  test('not when he is in a hurry, or holds the ball', () => { const late = lead => G => { G.per = G.quarters; G.clock = 20; G.score = lead > 0 ? [20, 10] : [10, 20]; }; assert.deepEqual(trips(15, late(1)).filter(Boolean), []); assert.deepEqual(trips(15, late(-1)).filter(Boolean), []); });
  test('never for the user', () => { const G = game({ user: true, seed: 2 }); G.setup(0, 'top'); run(G, 3); assert.equal(G.plays.thought, false); assert.ok(!names(G).includes('play')); });
});

describe('a throw-in near the basket', () => {
  test('starts with everybody in his place, and the ball goes in to somebody in the play', () => { for (const id of ['box', 'spop', 'wing']) { const G = thrown(id), P = G.plays.cur; assert.equal(P.play.id, id); same(P.men.h, G.inbounds.cur.p); const go = P.play.steps[0].go; for (const k in go) if (k !== 'h') assert.ok(Math.hypot(P.men[k].x - go[k][0] * P.side, G.out(P.men[k]) - go[k][1]) < .1, `${id} ${k}`); assert.equal(G.coaching.calls[0].inb, '', 'it is good for one throw-in'); until(G, G => G.phase === 'live', 6); } });
  test('is played from the side the ball is on', () => { for (const s of [1, -1]) { const G = thrown('box', {}, { ...BASE, x: 3.4 * s }); assert.equal(G.plays.cur.side, s); } });
  test('hardly ever takes too long, or goes to the other team', () => { let late = 0, lost = 0, n = 0; for (const { id } of PLAYS.filter(p => slot(p.kind) === 'inb')) for (let seed = 1; seed <= 4; seed++) { const G = plain(thrown(id, { seed })); for (let i = 0; i < 7 / DT && G.phase === 'inb'; i++) G.step(DT); n++; if (G.phase !== 'live') late++; else { run(G, .3); if (G.poss) lost++; } } assert.ok(late <= 1, `${late} of ${n} too late`); assert.ok(lost < n * .15, `${lost} of ${n} stolen`); });
  test('one from the wrong side, or far from the basket, is left for later', () => { let G = thrown('box', { user: true }, SIDE); assert.ok(!G.plays.cur); assert.equal(G.coaching.calls[0].inb, 'box'); G = thrown('box', { user: true }, { ...BASE, z: -BASE.z }); assert.ok(!G.plays.cur); G.inbounds.setup(0, BASE, 24); assert.equal(G.plays.cur.play.id, 'box'); });
  test('the user can call one while his man waits with the ball, and calls for the ball when he likes', () => { const G = thrown('', { user: true }, BASE); G.plays.asked = -9; assert.ok(!G.plays.cur); press(G); const id = G.coaching.calls[0].inb; assert.equal(playOf(id).kind, 'base'); until(G, G => G.plays.cur, 2); assert.equal(G.plays.cur.play.id, id); G.controls.press('pass'); until(G, G => G.ball.st === 'pass', 1.5); });
  test('the user is the man it is for, and is told where to go', () => { const G = thrown('box', { user: true }), P = G.plays.cur; same(G.ctrl, P.men.s); until(G, () => P.i === 2, 3); assert.ok(G.plays.spot); assert.equal(G.plays.hint, 'Run to the marked place'); });
  test('the computer’s coach has one ready most of the time under the basket, less often on the side, and never far away', () => { const n = s => { let k = 0; for (let seed = 1; seed <= 40; seed++) { const G = game({ seed, len: 600 }); G.inbounds.setup(0, s, 24); if (G.plays.cur) k++; } return k; }, a = n(BASE), b = n(SIDE); assert.ok(a > 24 && a < 40, `${a}`); assert.ok(b > 10 && b < a, `${b}`); assert.equal(n({ ...SIDE, z: -3 }), 0); });
});

describe('the last shot', () => {
  const end = (seed, more = () => { }) => { const G = plain(game({ seed, len: 600 })); G.setup(0, 'top'); G.clock = G.after + 14; G.sc = 24; more(G); let id = '', at = 0, by = -1; for (let i = 0; i < 16 / DT && G.poss === 0 && !G.score[0] && by < 0; i++) { G.step(DT); if (G.plays.cur && !id) { id = G.plays.cur.play.id; at = G.tactics.left; } if (G.ball.st === 'act' && by < 0) by = G.tactics.left; } return { id, at, by, G }; };
  test('gets a play of its own, late enough that nobody else has time for another', () => { let ran = 0; const shot = []; for (let seed = 1; seed <= 20; seed++) { const { id, at, by } = end(seed); if (!id) continue; ran++; assert.equal(playOf(id).kind, 'last', id); assert.ok(at < 11, `${at}`); if (by >= 0) shot.push(by); } assert.ok(ran >= 11, `${ran} of 20`); assert.ok(shot.length >= ran * .6); assert.ok(shot.filter(v => v < 6).length > shot.length * .6, shot.map(v => v.toFixed(1)).join(' ')); });
  test('three points behind it is for a three', () => { const G = called(''); G.per = G.quarters; G.clock = 12; G.score = [50, 53]; assert.equal(G.tactics.need(0), 3); const l = G.plays.weigh(0, 'last', G.p[0], 3), best = k => Math.max(0, ...l.filter(([p]) => (p.need === 3) === k).map(([, w]) => w)); assert.ok(best(true) > best(false)); });
});
