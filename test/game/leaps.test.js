// Nothing jumps: from one step to the next neither the ball in somebody's hands nor a man is ever suddenly somewhere else.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CT, DT, HOOP, dist, empty, events, game, put, run, until } from '../helpers.js';
import { PRESS } from '../../src/game/court.js';

// How far the ball and `p` go in one step at most, over so many seconds, beside what p's own running adds to the ball
function leaps(G, p, seconds, each) {
  const b = G.ball, most = { ball: 0, man: 0 }; for (let i = 0; i < seconds / DT; i++) {
    const at = [b.x, b.y, b.z], from = { x: p.x, z: p.z }; if (each) each(i); G.step(DT); const x = p.x - from.x, z = p.z - from.z;
    most.man = Math.max(most.man, Math.hypot(x, z)); if (b.own === p) most.ball = Math.max(most.ball, Math.hypot(b.x - at[0] - x, b.y - at[1], b.z - at[2] - z));
  } return most;
}
// the user's man on the run at the hoop, with nobody near
function runner() { const G = empty({ user: true }), p = put(G.p[0], 0, HOOP - 9); G.ctrl = p; G.phase = 'live'; G.poss = 0; G.give(p, 'drib'); G.controls.stick = { x: 0, z: 1, sprint: false }; run(G, .5); return { G, p }; }

describe('the ball stays in his hands', () => {
  for (const move of ['stepback', 'hesitate']) test(`when a ${move} comes in the middle of a crossover`, () => {
    for (const at of [.15, .25, .35, .45]) { const { G, p } = runner(); G.moves.cross(p, 'cross'); until(G, () => p.cr.t >= at, 1); G.moves[move](p); assert.ok(!p.cr); const { ball } = leaps(G, p, .5); assert.ok(ball < .45, `${at} s in: ${ball.toFixed(2)} m`); }
  });
  test('when he turns his back in the middle of a dribble and it goes to his other hand', () => {
    for (const drp of [.1, .4, .7, .9]) { const { G, p } = runner(); G.controls.stick = { x: 0, z: 0, sprint: false }; put(p, 0, HOOP - 5); run(G, .3); until(G, () => Math.abs(p.drp - drp) < .04, 3); const side = p.sd, [x, z, lx, lz] = G.post.axes(p); put(G.p[5], p.x + x * .5 + lx * -side * .8, p.z + z * .5 + lz * -side * .8); let done = false; const { ball } = leaps(G, p, .5, i => { if (!i) done = G.post.start(p); }); assert.ok(done); assert.equal(p.sd, -side); assert.ok(ball < .45, `at ${drp}: ${ball.toFixed(2)} m`); }
  });
  test('when he passes a rebound that is still over his head', () => {
    for (const wait of [.1, .2, .3, .4]) {
      const G = empty(), p = put(G.p[4], .5, HOOP - 1.5), q = put(G.p[1], 6, 2); G.poss = 0; Object.assign(G.ball, { x: .5, y: 2.9, z: HOOP - 1.4, vy: -1, t: 1, rimT: G.t, shot: { by: q, team: 0, pts: 2, rim: true } }); G.defense.jump(p); until(G, () => G.ball.own === p, 1); run(G, wait);
      const { ball } = leaps(G, p, .4, () => { if (!p.act || p.act.name === 'block') { p.act = null; G.passing.pass(p, q); } }); assert.ok(ball < .45, `${wait} s after he has it: ${ball.toFixed(2)} m`);
    }
  });
});

describe('a held ball', () => {
  test('nobody is dragged to it: not when a man dives in and slides on with it', () => {
    const G = empty(), p = put(G.p[0], 0, -1.9), e = put(G.p[5], .8, .9); Object.assign(G.ball, { x: 0, y: .12, z: 0 }); assert.ok(G.scramble.dive(p)); until(G, () => p.act.t > .5, 2); G.scramble.grab(p, e); assert.ok(G.scramble.tie);
    const { man } = leaps(G, e, .7); assert.ok(man < .11, `${(man / DT).toFixed(1)} m/s`); const [x, z] = G.scramble.hands(p); assert.ok(dist(G.scramble.tie, { x, z }) < .05, 'and it is in the hands of the man on the floor');
  });
});

describe('after a basket', () => {
  const rolled = z => { const G = empty(); G.phase = 'made'; G.poss = 1; G.pt = 0; put(G.p[6], 2.5, HOOP - 1); Object.assign(G.ball, { x: 2, y: CT.B, z, shot: null }); return G; };
  test('a ball that has rolled out behind the baseline is fetched', () => { const G = rolled(CT.Z + .9); until(G, () => G.ball.own, 3); assert.equal(events(G, 'cut').length, 0); assert.equal(G.ball.own.team, 1); assert.equal(G.phase, 'inb'); });
  test('from where nobody gets it there is another one, soon, and the picture cuts to it', () => { const G = rolled(PRESS.z + 1.2); until(G, () => G.phase === 'inb', 3); assert.equal(events(G, 'cut').length, 1); assert.equal(G.ball.own.team, 1); });
});

describe('in practice', () => {
  const solo = () => { const G = game({ solo: true, user: true }); return { G, p: G.practice.man }; };
  test('whatever he was doing is over when he goes to the next place', () => {
    for (const how of ['spin', 'stepback', 'hesitate']) { const { G, p } = solo(); run(G, .2); G.moves[how](p); assert.ok(p.sp || p.bk || p.hs); G.practice.nextSpot(); assert.ok(!p.sp && !p.bk && !p.hs); }
    const { G, p } = solo(); put(p, 0, HOOP - 5); run(G, .2); assert.ok(G.post.start(p)); G.practice.nextSpot(); assert.ok(!p.post);
  });
  test('and he has the ball there at once', () => { const { G, p } = solo(); run(G, .5); assert.equal(G.ball.st, 'hold'); G.controls.stick = { x: 1, z: 0, sprint: false }; G.practice.nextSpot(); for (let i = 0; i < 20; i++) { G.step(DT); assert.ok(dist(G.ball, p) < 1.2, `${dist(G.ball, p).toFixed(1)} m away after ${i + 1} steps`); } });
  test('a jump from far behind the baseline goes up from there', () => { const { G, p } = solo(); put(p, 4, CT.Z + 2.85, { yaw: Math.PI }); G.controls.press('shoot'); const { man } = leaps(G, p, .5); assert.ok(p.act && man < .15, man.toFixed(2)); });
  test('round the corner of the stand he isn\'t thrown out in front of it', () => { const { G, p } = solo(); put(p, .92, 15.2); G.movement.keepInGym(p); assert.deepEqual([p.x, p.z], [.95, 15.2]); });
});
