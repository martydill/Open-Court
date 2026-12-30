// Loose balls: poking one free, diving for it, two men with their hands on it, and the fouls that come of it.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CT, DT, dist, empty, events, game, names, put, rolls, run, until } from '../helpers.js';
import { TOUCH } from '../../src/game/scramble.js';
import { DIVES, LIE, MEET, UP, chooseDive } from '../../src/animation/dives.js';

// the ball lies still at the middle of the floor and everybody else is far away
function spill(o = {}) { const G = empty(o); G.phase = 'live'; Object.assign(G.ball, { x: 0, y: CT.B, z: 0 }); return G; }
// p has it, standing with it or dribbling
function has(G, p, st = 'hold') { G.poss = p.team; G.turnovers.clear(); G.give(p, st); G.ev.length = 0; return p; }
// p dives and comes up with it
function lying(o = {}) { const G = spill(o), p = put(G.p[0], 0, -1.9); G.poss = 0; G.rnd = () => .1; if (o.user) G.ctrl = p; assert.ok(G.scramble.dive(p)); until(G, () => p.act.got, 1); return { G, p }; }
const tie = (o = {}) => { const G = spill(o), a = put(G.p[0], -.5, 0), c = put(G.p[5], .5, 0); has(G, a); G.scramble.grab(c, a); return { G, a, c }; };
const ids = l => l.map(p => p.id); // a failed comparison of whole men would print the whole game
const pf = (G, p) => G.bench.line(p.pl).pf;

describe('a dive', () => {
  test('gets to a ball that is out of reach on his feet, and he has it', () => { const { G, p } = lying(); assert.ok(G.ball.own === p); assert.ok(G.scramble.down(p)); assert.deepEqual(events(G, 'dive').map(e => e.by), [0]); assert.ok(p.act.t < MEET + .2); });
  test('only for a loose ball that is low and neither too near nor too far', () => {
    for (const [z, y, ok] of [[-1.9, CT.B, true], [-.4, CT.B, false], [-4, CT.B, false], [-1.9, 2.6, false]]) { const G = spill(), p = put(G.p[0], 0, z); G.ball.y = y; assert.equal(G.scramble.ready(p), ok, `${z} m away, ${y} m up`); assert.equal(G.scramble.dive(p), ok); }
    const G = spill(), p = put(G.p[0], 0, -1.9); has(G, put(G.p[1], 0, 0)); assert.ok(!G.scramble.dive(p), 'somebody has it'); const D = spill(), q = put(D.p[0], 0, -1.9); D.phase = 'dead'; assert.ok(!D.scramble.dive(q), 'play has stopped');
  });
  test('never in practice, or for a shot that can still go in', () => { const S = game({ solo: true, user: true }), p = S.p[0]; Object.assign(S.ball, { st: 'free', own: null, x: p.x, z: p.z + 1.9, y: CT.B, shot: null, vx: 0, vz: 0 }); assert.ok(!S.scramble.ready(p)); const G = spill(), q = put(G.p[0], 0, -1.9); G.ball.shot = { by: q, done: false }; assert.ok(!G.scramble.ready(q)); });
  test('if the ball gets away he lies there a moment, then gets up again', () => { const G = spill(), p = put(G.p[0], 0, -1.9); G.scramble.dive(p); Object.assign(G.ball, { x: 5, z: 5 }); let s = 0; until(G, () => !p.act, 3, () => { s += DT; }); assert.ok(Math.abs(s - UP) < .05, `${s.toFixed(2)} s`); assert.equal(events(G, 'land').filter(e => e.floor).length, 1); });
  test('a man who can\'t hold it taps it to a teammate', () => { const G = spill(), p = put(G.p[0], 0, -1.9), q = put(G.p[1], 2.5, 1.5); G.scramble.dive(p); G.rnd = () => .99; until(G, () => events(G, 'tap').length, 1); const b = G.ball; assert.ok(!b.own); assert.ok(b.vx * (q.x - b.x) + b.vz * (q.z - b.z) > 0); assert.equal(b.last, 0); });
  test('by the line he knocks it back in rather than slide out with it', () => { const G = spill(), p = put(G.p[0], CT.X - 2.1, 0); G.ball.x = CT.X - .25; G.rnd = () => .1; G.scramble.dive(p); until(G, () => p.act.touched, 1); assert.ok(!p.act.got); assert.ok(G.ball.vx < 0); });
  test('stays within reach of his hands', () => { for (const k in DIVES) { const G = spill(), p = put(G.p[0], 0, -1.6); assert.ok(G.scramble.dive(p, k)); until(G, () => p.act.t >= MEET - DT, 1); const [x, z] = G.scramble.hands(p); assert.ok(Math.hypot(G.ball.x - x, G.ball.z - z) < TOUCH, k); } });
  test('which one goes by how far it is', () => { const often = d => { const n = {}; for (let i = 0; i < 100; i++) { const k = chooseDive({ d }, () => (i + .5) / 100); n[k] = (n[k] || 0) + 1; } return n; }; assert.deepEqual(Object.keys(often(.9)), ['low']); assert.ok(often(2.6).stretch > often(1.8).stretch); assert.equal(often(1.4).stretch, undefined); });
});

describe('who goes for it', () => {
  const race = (more = {}) => { const G = spill(), p = put(G.p[0], 0, -2, more), e = put(G.p[5], 0, 2.2); G.rnd = () => .3; return { G, p, e }; };
  test('a man who would otherwise lose it, and he makes up his mind once', () => { const { G, p } = race(); assert.ok(G.scramble.tempted(p)); assert.ok(!G.scramble.tempted(p)); });
  test('not if nobody else is after it, a teammate is nearer, or somebody has a hand on it', () => {
    const a = race(); put(a.e, 0, 9); assert.ok(!a.G.scramble.tempted(a.p)); const c = race(); put(c.G.p[1], .5, -1.2); assert.ok(!c.G.scramble.tempted(c.p)); const d = race(); put(d.e, 0, .5); assert.ok(!d.G.scramble.tempted(d.p));
  });
  test('he saves it from going out unless it is his ball if he leaves it', () => { for (const [last, goes] of [[0, true], [1, false]]) { const { G, p, e } = race(); put(p, CT.X - 2, 0); put(e, 0, 9); Object.assign(G.ball, { x: CT.X - .6, vx: 1.6, last }); assert.equal(G.scramble.tempted(p), goes, `off team ${last}`); } });
  test('the user decides for himself', () => { const G = spill({ user: true }), p = put(G.ctrl, 0, -2); put(G.p[5], 0, 2.2); G.rnd = () => 0; assert.ok(!G.scramble.tempted(p)); });
  test('defenders and fresh men do it more often, and late in a close game', () => { const { G, p } = race(), at = o => { Object.assign(p.a, { def: 72 }); p.en = p.cap = 1; Object.assign(p.a, o); return G.scramble.hustle(p); }; assert.ok(at({ def: 90 }) > at({ def: 60 })); const fresh = at({}); p.en = .05; assert.ok(G.scramble.hustle(p) <= fresh); });
});

describe('on the floor with the ball', () => {
  test('he stays there until he finds somebody, and doesn\'t get up with it', () => { const { G, p } = lying({ user: true }); run(G, 1.5); assert.ok(G.scramble.down(p)); assert.ok(p.act.t <= LIE + DT); });
  test('the computer passes to an open teammate', () => { const { G, p } = lying(), q = put(G.p[1], 2, 2); until(G, () => G.ball.pass, 3); assert.ok(G.ball.pass.from === p); assert.equal(G.ball.pass.to.team, 0); assert.ok(G.ball.pass.to !== p); assert.ok(q.team === 0); until(G, () => !p.act, 2); });
  test('Pass does it for the user, and nothing else does anything', () => { const { G, p } = lying({ user: true }); put(G.p[1], 2, 2); run(G, .6); const { act } = p; for (const b of ['shoot', 'move', 'screen']) { G.controls.press(b); G.controls.release(b); } assert.ok(p.act === act); assert.ok(G.ball.own === p); assert.ok(!G.picks.cur); G.controls.press('pass'); assert.ok(G.ball.own === p, 'he has to swing his arms first'); until(G, () => G.ball.pass, .5); assert.ok(G.ball.pass.from === p); });
  test('left alone, the user\'s pass goes by itself in the end', () => { const { G, p } = lying({ user: true }); put(G.p[1], 2, 2); until(G, () => G.ball.own !== p, 4); assert.ok(G.ball.pass || G.ball.own); });
  test('an opponent goes down after it and ties him up', () => { const { G, p } = lying(), e = put(G.p[5], .6, .9); G.scramble.lies = () => {}; G.rnd = () => .02; until(G, () => G.scramble.tie, 5); assert.deepEqual(ids(G.scramble.tie.men), ids([p, e])); assert.ok(G.scramble.tie.low); assert.ok(p.act.tied); });
  test('Steal beside him does the same for the user', () => { const G = spill({ user: true }), h = put(G.p[5], 0, -1.9), c = put(G.ctrl, .5, .7); G.poss = 1; G.rnd = () => .1; G.scramble.lies = () => {}; G.scramble.dive(h); until(G, () => h.act.got, 1); put(c, .4, .5); c.act = null; G.controls.press('move'); until(G, () => G.scramble.tie, 1); assert.ok(G.scramble.tie.men.includes(c)); });
});

describe('a held ball', () => {
  test('is nobody\'s until the whistle', () => { const { G, a, c } = tie(); assert.ok(!G.ball.own); assert.ok(names(G).includes('grab')); for (const p of [a, c]) assert.equal(p.act.name, 'tie'); for (let i = 0; i < 30; i++) { G.step(DT); assert.ok(!G.ball.own); assert.equal(G.phase, 'live'); } until(G, () => G.phase === 'dead', 1); assert.equal(events(G, 'held').length, 1); assert.match(G.msg.txt, /^Held ball/); assert.deepEqual(G.log.list.map(l => l.txt), [`Held ball, ${a.name} and ${c.name}`]); });
  test('then the two of them jump for it at the nearest circle', () => {
    for (const [z, at] of [[1, 0], [9, 1], [-11, -1]]) { const { G, a, c } = tie(); for (const p of [a, c]) p.z += z; Object.assign(G.ball, { z }); G.scramble.tie.z += z; G.scramble.tie.men.forEach(p => { p.act.z += z; }); until(G, () => G.phase === 'tip', 6); const J = G.jumpBall.cur; assert.deepEqual(ids(J.men), ids([a, c])); assert.equal(Math.sign(J.z), at); assert.equal(G.ball.z, J.z); for (const p of [a, c]) assert.ok(dist(p, J) < .5); for (const p of G.p) if (!J.men.includes(p)) { assert.ok(dist(p, J) > 1.9); assert.ok(Math.abs(p.z) < CT.Z && Math.abs(p.x) < CT.X); } }
  });
  // t: who wins the jump
  const jump = t => { const x = tie(), { G, a, c } = x; G.sc = 11; G.first = 1; until(G, () => G.phase === 'tip', 6); x.left = G.sc; (t ? c : a).s = 1.2; (t ? a : c).s = .9; until(G, () => G.phase !== 'tip', 5); return x; };
  test('the side that had it keeps its shot clock if it wins the jump', () => { const { G, a, left } = jump(0); assert.equal(left, 11); assert.equal(events(G, 'tip')[0].by, a.id); assert.equal(G.poss, 0); assert.ok(Math.abs(G.sc - left) < .1); assert.match(G.msg.txt, /wins the jump/); until(G, () => G.ball.own, 3); if (G.ball.own.team === 0) assert.equal(a.st.tov, 0); });
  test('and loses the ball if it doesn\'t: a new shot clock, and a turnover for whoever had it', () => { const { G, a, c } = jump(1); assert.equal(G.poss, 1); assert.ok(G.sc > 23.5); until(G, () => G.ball.own, 3); if (G.ball.own.team === 1) assert.equal(a.st.tov, 1); assert.deepEqual(G.log.list.map(l => l.kind || l.txt).slice(0, 2), ['held', `${c.name} wins the jump`]); assert.ok(!G.log.list.some(l => l.kind === 'loose')); });
  test('it doesn\'t change who starts the next quarter', () => { for (const t of [0, 1]) assert.equal(jump(t).G.first, 1); });
  test('neither of them is taken off before the jump, however tired he is', () => { const { G, a, c } = tie(), who = [a.pl.key, c.pl.key]; for (const p of G.p) p.en = p.cap = .02; G.bench.played = 1e3; until(G, () => G.phase === 'tip', 6); assert.deepEqual(G.jumpBall.cur.men.map(p => p.pl.key), who); });
  test('a man stripped with the ball in his hands often holds on', () => { const G = spill(), h = has(G, put(G.p[0], 0, 0)), d = put(G.p[5], 0, .8); G.rnd = rolls([.3]); G.defense.strip(d, h); assert.ok(G.scramble.tie); assert.equal(d.st.stl, 0); });
  test('the clock runs out on it like on anything else', () => { const { G } = tie({ len: 60 }); G.clock = G.after + .3; until(G, () => G.phase !== 'live', 2); run(G, .1); assert.ok(!G.scramble.tie); assert.equal(events(G, 'held').length, 0); });
});

describe('a ball poked away', () => {
  const poked = () => { const G = spill(), h = has(G, put(G.p[0], 0, 0), 'drib'), d = put(G.p[5], 0, .9); G.rnd = rolls([.1]); assert.ok(G.scramble.poke(d, h)); return { G, h, d }; };
  test('is loose, and no steal yet', () => { const { G, d } = poked(); assert.ok(!G.ball.own); assert.equal(G.ball.st, 'free'); assert.equal(d.st.stl, 0); assert.ok(names(G).includes('poke')); });
  test('is a steal and a turnover once the other side has it', () => { const { G, h, d } = poked(); G.give(G.p[6], 'hold'); assert.equal(d.st.stl, 1); assert.equal(h.st.tov, 1); assert.deepEqual(events(G, 'steal').map(e => e.by), [d.id]); G.give(G.p[7], 'hold'); assert.equal(d.st.stl, 1, 'only once'); assert.deepEqual(G.log.list.map(l => l.txt), [`${d.name} steals the ball from ${h.name}`]); });
  test('is nothing at all if they get it back', () => { const { G, h, d } = poked(); G.give(G.p[1], 'hold'); assert.equal(d.st.stl, 0); assert.equal(h.st.tov, 0); });
});

describe('a loose-ball foul', () => {
  const push = (G, e, p) => { const n = [p.x - e.x, p.z - e.z], l = Math.hypot(...n); G.rnd = () => 0; G.scramble.clash(e, p, n[0] / l, n[1] / l, 3.4); G.rnd = () => .5; };
  const crowd = (o = {}) => { const G = spill(o); return { G, e: put(G.p[5], 0, 1.2, { vz: -4 }), p: put(G.p[0], 0, .5) }; };
  test('is on whoever ran into the other, and that one\'s side gets the ball', () => { const { G, e, p } = crowd(); push(G, e, p); assert.equal(pf(G, e), 1); assert.equal(pf(G, p), 0); assert.equal(G.fouls.count(1), 1); assert.equal(G.phase, 'dead'); assert.equal(G.next.t, 0); assert.match(G.msg.txt, /^Loose-ball foul on/); });
  test('counts towards the bonus, and is worth two shots in it', () => { const { G, e, p } = crowd(); for (let i = 0; i < 4; i++) G.fouls.charge(G.p[6]); G.misconduct.argue = () => {}; push(G, e, p); assert.match(G.msg.txt, /Two shots/); until(G, () => G.phase === 'ft', 6); assert.ok(G.freeThrows.cur.p === p); });
  test('can be on the side that had the ball last', () => { const { G, e, p } = crowd(); has(G, e); Object.assign(G.ball, { own: null, st: 'free', x: 0, z: 0 }); push(G, e, p); assert.equal(G.next.t, 0); assert.equal(e.st.tov, 1); assert.equal(pf(G, e), 1); assert.deepEqual(G.log.list.map(l => l.txt), [`${e.name} fouls ${p.name} going for a loose ball (1st foul)`]); });
  test('not between teammates, away from the ball, or when nobody is after it', () => { const a = crowd(); push(a.G, put(a.G.p[1], 0, 1.2, { vz: -4 }), a.p); assert.equal(a.G.phase, 'live'); const c = crowd(); c.G.ball.x = 6; push(c.G, c.e, c.p); assert.equal(c.G.phase, 'live'); const d = crowd(); has(d.G, put(d.G.p[1], 0, 0)); push(d.G, d.e, d.p); assert.equal(d.G.phase, 'live'); });
  test('nor on a man who already has his hands on the ball when he lands on somebody', () => { const { G, e, p } = crowd(); put(e, 0, 1.9); G.scramble.dive(e); e.act.touched = true; push(G, e, p); assert.equal(G.phase, 'live'); });
});

test('with the ball knocked loose again and again all of it comes up, and none of it gets stuck', () => {
  const n = {}; for (let seed = 1; seed <= 2; seed++) {
    const G = game({ seed, len: 240 }); G.unseen = true; let still = 0, next = 2; for (let i = 0; i < 100 * 60 && !G.over; i++) {
      G.step(DT); for (const e of G.ev) n[e.n] = (n[e.n] || 0) + 1; G.ev.length = 0; const b = G.ball, h = b.own; if (G.phase === 'live' && b.st === 'drib' && (next -= DT) < 0) { next = 1.5; const d = G.team(1 - h.team).reduce((a, p) => dist(p, h) < dist(a, h) ? p : a); G.scramble.free(d, i, 3, 1, h); }
      still = G.scramble.tie || G.p.some(p => G.scramble.diving(p)) ? still + DT : 0; assert.ok(still < 8, `seed ${seed}: down for ${still.toFixed(1)} s at ${G.t.toFixed(1)}`); for (const p of G.p) assert.ok(Number.isFinite(p.x + p.z + p.yaw), p.name);
    } const line = Object.values(G.bench.box).reduce((a, l) => a + l.stl, 0); assert.equal(G.log.list.filter(l => l.kind === 'steal').length, line, 'every steal is in the play-by-play');
  } assert.ok(n.dive > 3 && n.steal > 3 && n.grab > 0, JSON.stringify(n));
});
