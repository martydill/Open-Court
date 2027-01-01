// What the score and the clock change near the end, and how patient the computer is before that.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { empty, game, put, until, HOOP, DT } from '../helpers.js';

const at = (clock, score, o = {}) => { const G = empty(o); G.per = 4; G.clock = clock; G.score = [...score]; return G; };
const ball = (clock, score, d = 7, o = {}) => { const G = at(clock, score, o), p = put(G.p[0], 0, HOOP - d); G.poss = 0; G.give(p, 'drib'); p.a = { ...p.a, three: 90, mid: 90 }; p.think = -1; p.holdT = 1; G.rnd = () => .5; return [G, p]; };

describe('the plan', () => {
  test('nothing special until late, however long the game', () => { for (const [len, no, yes] of [[60, 25, 23], [180, 40, 30], [2880, 130, 110]]) { assert.equal(at(no, [0, 9], { len }).tactics.late, false); assert.equal(at(yes, [0, 9], { len }).tactics.late, true); } const G = at(40, [0, 9]); assert.deepEqual([G.tactics.plan(0).wait, G.tactics.plan(0).hurry, G.tactics.mustFoul(0)], [0, false, false]); });
  test('ahead: use the clock, and keep the ball when it will run out', () => { let G = at(33, [5, 2]); assert.ok(G.tactics.plan(0).wait > 0); assert.equal(G.tactics.plan(0).keep, false); G = at(20, [5, 2]); assert.equal(G.tactics.plan(0).keep, true); });
  test('level: hold for the last shot, but only when it is the last', () => { assert.ok(at(20, [2, 2]).tactics.plan(0).wait > 0); assert.equal(at(33, [2, 2]).tactics.plan(0).wait, 0); });
  test('behind: hurry, and three down at the end only a three will do', () => { const p = at(6, [0, 3]).tactics.plan(0); assert.equal(p.hurry, true); assert.ok(p.two < .2 && p.three > 1); assert.ok(at(30, [0, 3]).tactics.plan(0).two > .8, 'with time for more than one trip a two is fine'); });
});

describe('with the ball', () => {
  test('ahead with the clock running out, nobody shoots', () => { const [G, p] = ball(12, [4, 2]); G.offense.handler(p, DT); assert.equal(p.act, null); const [H, q] = ball(12, [2, 6]); H.offense.handler(q, DT); assert.equal(q.act.name, 'shot', 'the same man behind does'); });
  test('level, he waits and then goes', () => { const f = clock => { const [G, p] = ball(clock, [2, 2]); G.offense.handler(p, DT); return p.act && p.act.name; }; assert.equal(f(15), null); assert.equal(f(3), 'shot'); });
  test('a play for the star respects the clock unless the user called it', () => {
    for (const user of [false, true]) {
      const [G, p] = ball(15, [4, 2], 8, { user });
      G.coaching.call(0, { play: p.key });
      G.ball.t = 1;
      G.coaching.screenFor(0);
      assert.equal(G.picks.cur?.h === p, user);
      if (!user) {
        G.score = [2, 4];
        G.coaching.screenFor(0);
        assert.ok(!G.picks.cur, 'waiting for the last shot');
        G.clock = 6;
        G.coaching.screenFor(0);
        assert.equal(G.picks.cur?.h.id, p.id);
      }
    }
  });
  test('a lead really is run out', () => { const G = game({ seed: 4 }); G.setup(1, 'top'); G.per = 4; G.clock = 15; G.score = [0, 40]; until(G, () => G.over, 40); assert.deepEqual(G.score, [0, 40]); assert.equal(G.p[5].st.fga + G.p[6].st.fga, 0); });
  test('from half-way he lets fly before the buzzer', () => { const [G, p] = ball(.8, [2, 2], 14); G.offense.handler(p, DT); assert.equal(p.act.name, 'shot'); });
  test('a covered man stalling gives the ball to a free one', () => { const [G, p] = ball(12, [4, 2], 8); put(G.p[5], 0, p.z + .9); const q = put(G.p[1], 5, p.z); G.offense.handler(p, DT); assert.equal(p.act.name, 'pass'); assert.equal(p.act.to.id, q.id); });
});

describe('fouling on purpose', () => {
  test('only behind, only when waiting is no use, and not when it is hopeless', () => { const f = (clock, score, sc = 24, o) => { const G = at(clock, score, o); G.sc = sc; return G.tactics.mustFoul(1); }; assert.equal(f(20, [3, 0]), true); assert.equal(f(20, [0, 3]), false); assert.equal(f(20, [2, 2]), false); assert.equal(f(30, [2, 0], 10), false, 'the shot clock will do it'); assert.equal(f(10, [30, 0]), false); });
  test('the computer never does it for the user, but does it to him', () => {
    assert.equal(at(20, [0, 3], { user: true }).tactics.mustFoul(0), false); const G = at(20, [3, 0], { user: true }), p = put(G.p[0], 0, HOOP - 9); G.poss = 0; G.give(p, 'drib'); put(G.p[5], 0, p.z + 2); G.rnd = () => .5; until(G, () => G.phase === 'dead', 5); assert.match(G.msg.txt, /^Foul on/); assert.equal(G.next.t, 0); assert.ok(G.clock > 14);
  });
  test('the second foul of the last stretch means free throws', () => { const G = at(20, [3, 0]), h = G.p[0]; G.poss = 0; G.give(h, 'hold'); G.fouls.reachIn(G.p[5], h); assert.equal(G.next.ft, undefined); G.fouls.reachIn(G.p[5], h); assert.deepEqual([G.next.ft.p.id, G.next.ft.n], [h.id, 2]); });
  test('and the count starts again in overtime', () => { const G = at(20, [2, 2]); G.fouls.charge(G.p[5]); assert.deepEqual(G.fouls.late, [0, 1]); G.finish(); assert.deepEqual(G.fouls.late, [0, 0]); });
});

describe('the last trip of a quarter', () => {
  test('he holds for the last shot whatever the score, and gets it off', () => { const f = (toGo, per = 2) => { const [G, p] = ball(120, [0, 9]); G.per = per; G.clock = G.after + toGo; G.sc = 24; G.offense.handler(p, DT); return p.act && p.act.name; }; assert.equal(f(8), null); assert.equal(f(3), 'shot'); const G = ball(120, [0, 9])[0]; G.per = 2; G.clock = G.after + 20; assert.equal(G.tactics.plan(0).wait, 0, 'too early to hold'); });
  test('from far out he lets fly', () => { const [G, p] = ball(120, [0, 0], 14); G.per = 2; G.clock = G.after + .8; G.offense.handler(p, DT); assert.equal(p.act.name, 'shot'); });
});

describe('patience', () => {
  test('with the shot clock nearly gone he shoots whatever he has', () => { const [G, p] = ball(120, [0, 0], 7.6); p.a.three = p.a.mid = 25; put(G.p[5], 0, p.z + .9); G.sc = 3; G.offense.fake = () => false; G.offense.decide(p, .9); assert.equal(p.act.name, 'shot'); });
  test('he drives at a gap, but seldom early on', () => { const f = sc => { let n = 0; for (let i = 0; i < 60; i++) { const [G, p] = ball(120, [0, 0], 7); p.a = { ...p.a, three: 25, mid: 25 }; put(G.p[5], 1.6, p.z + 1.2); for (let k = 6; k < 9; k++) put(G.p[k], 5, HOOP - 2); G.sc = sc; let j = i; G.rnd = () => ((j = j * 7 + 3) % 61) / 61; G.offense.decide(p, 2); if (p.drv > 0) n++; } return n; }; const early = f(23), late = f(10); assert.ok(late >= 10, `${late} of 60`); assert.ok(early < late / 2, `${early} against ${late}`); });
  test('the same shot is refused early and taken late', () => { const f = sc => { const [G, p] = ball(120, [0, 0], 7.6); p.a.three = 78; put(G.p[5], 0, p.z + 1.9); G.sc = sc; G.offense.fake = () => false; G.offense.decide(p, G.spacing.openness(p)); return !!p.act; }; assert.equal(f(22), false); assert.equal(f(8), true); });
  test('what he settles for only ever goes down', () => { const G = empty(), p = G.p[0]; let was = 9; for (let left = 24; left >= 0; left--) { const v = G.offense.least(p, left); assert.ok(v < was); was = v; } });
  test('a fast break does not wait', () => { const [G, p] = ball(120, [0, 0], 9); assert.equal(G.offense.numbers(p), true); for (let i = 5; i < 9; i++) put(G.p[i], i - 7, HOOP - 3); assert.equal(G.offense.numbers(p), false); });
  test('a possession lasts, but the shot clock is seldom a problem', () => {
    let n = 0, late = 0, played = 0;
    for (const seed of [21, 22, 23]) {
      const G = game({ seed, len: 180 });
      G.unseen = true;
      let poss = null, period = null, last = null, clock = G.clock;
      until(G, () => G.over, 1500, () => {
        played += Math.max(0, clock - G.clock);
        clock = G.clock;
        // On an and-one, poss switches to the inbounding team, back to
        // the shooter and then back again before the next live possession.
        if (G.phase === 'live' && (G.poss !== poss || G.per !== period)) {
          poss = G.poss;
          period = G.per;
          n++;
        }
        if (G.msg !== last) { last = G.msg; if (last && last.txt === 'Shot clock violation') late++; }
        G.ev.length = 0;
      });
    }
    assert.ok(played / n > 7, `${(played / n).toFixed(1)} s each`);
    assert.ok(late <= 3, `${late}`);
  });
});
