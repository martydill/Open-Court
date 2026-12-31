// A game in which the user is one man and nobody else, as in a career: he never changes to a teammate, his coach decides when he plays, and he can ask for the ball.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, game } from '../helpers.js';
import { TEAMS } from '../../src/game/league.js';
const lock = slot => TEAMS[0].roster[slot].key, own = (slot, more) => game({ user: true, tip: true, len: 720, lock: lock(slot), unseen: true, ...more });
// a whole game, quickly. each: what to look at after every step
function whole(G, each = () => { }) { G.unseen = true; for (let i = 0; !G.over; i++) { assert.ok(i < 3e5, 'the game goes on for ever'); G.step(1 / 60); each(G); G.ev.length = 0; } return G; }

describe('one man only', () => {
  test('a starter is on from the tip, and it is always him', () => { let turns = 0, was = true; const G = own(0, { seed: 2, mins: .7 }); assert.equal(G.me.key, lock(0)); whole(G, () => { if (G.me) { assert.equal(G.me.key, lock(0)); assert.equal(G.ctrl, G.me); assert.ok(G.mine(G.me)); } else assert.ok(!G.p.some(p => G.mine(p))); if (!!G.me !== was) { was = !!G.me; turns += was; } }); const share = G.bench.time[lock(0)] / 720; assert.ok(share > .5 && share < .9, `${share}`); assert.ok(turns < 7); });
  for (const [slot, mins, games] of [[6, .6, 3], [7, .25, 3], [9, .15, 8]]) /* a few minutes are one or two turns, and come out more by chance */ test(`a reserve who is to play ${mins} of the game does`, () => { const l = Array.from({ length: games }, (_, i) => i + 1).map(seed => whole(own(slot, { seed, mins })).bench.time[lock(slot)] / 720), mean = l.reduce((a, b) => a + b) / l.length; assert.ok(Math.abs(mean - mins) < .1, `${l}`); });
  test('a reserve who is to play much of the game isn’t left out of overtime', () => {
    const slot = 6, at = [3, 6, 9, 10, 11].map(seed => {
      const G = own(slot, { seed, mins: .62, len: 180 }), finish = G.finish.bind(G);
      // Force the tie after the last shot has landed, even on a buzzer beater.
      G.finish = shot => { if (G.per === G.quarters) G.score = [50, 50]; finish(shot); };
      let before = null;
      G.unseen = true;
      for (let i = 0; G.per <= G.quarters + 1 && !G.over; i++) {
        assert.ok(i < 1e5); G.step(DT); G.ev.length = 0;
        if (G.per > G.quarters) before ??= G.bench.time[lock(slot)] || 0;
      }
      assert.notEqual(before, null, `seed ${seed} never reached overtime`);
      return G.bench.time[lock(slot)] - before;
    });
    assert.ok(at.every(n => n > 5), `${at} seconds of 60`);
  });
  test('the coach changes the others, and calls the timeouts', () => { const G = own(0, { seed: 5, mins: .7 }); assert.ok(G.coaching.bot(0)); whole(G); assert.ok(Object.keys(G.bench.time).length > 12); });
  test('his coach has set plays for a throw-in, and somebody else throws it', () => {
    let runs = 0; for (const slot of [1, 2, 3]) for (let seed = 1; seed < 6; seed++) { const G = own(slot, { seed, mins: .9, tip: false }), d = G.dir(0); G.inbounds.setup(0, { x: 2.3, z: d * 14.8, k: 'base' }, 14); assert.ok(G.me); assert.notEqual(G.inbounds.cur.p.id, G.me.id); const play = G.plays.running(0); if (!play) continue; runs++; for (let i = 0; i < 5 / DT && G.phase === 'inb'; i++) G.step(DT); assert.equal(G.phase, 'live', `${play.play.id}: nobody got it`); }
    assert.ok(runs > 7, `only ${runs} of 15`);
  });
  test('without the option the user has the whole side, as before', () => { const G = game({ user: true }); assert.equal(G.me, null); G.ctrl = G.p[3]; assert.equal(G.ctrl, G.p[3]); assert.ok(G.mine(G.p[3])); assert.ok(!G.coaching.bot(0)); });
});

describe('what his buttons do', () => {
  // he is off the ball, a teammate has it out front, and nobody is near them
  const calm = () => { const G = own(1); G.unseen = false; for (const [i, p] of G.p.entries()) Object.assign(p, { x: i < 5 ? -6 + i * 3 : -6 + (i - 5) * 3, z: i < 5 ? -4 : 11, vx: 0, vz: 0, act: null }); G.phase = 'live'; G.poss = 0; G.give(G.p[0]); G.phase = 'live'; return G; };
  test('Pass asks for the ball when a teammate has it', () => { const G = calm(), { me } = G; assert.notEqual(G.ball.own, me); G.controls.press('pass'); let got = false; for (let i = 0; i < 3 / DT && !got; i++) { G.step(DT); got = G.ball.own === me || G.ball.pass?.to === me; } assert.ok(got, 'it comes to him'); });
  test('Pass never makes him somebody else on defense', () => { const G = calm(), { me } = G; G.poss = 1; G.give(G.p[5]); G.phase = 'live'; for (let i = 0; i < 5; i++) { G.controls.press('pass'); G.step(DT); } assert.equal(G.ctrl, me); });
  test('on the bench they do nothing', () => { const G = own(8, { mins: .2 }); assert.equal(G.me, null); for (const b of ['shoot', 'pass', 'move', 'screen', 'play']) { G.controls.press(b); G.controls.release(b); } assert.equal(G.controls.hold, null); G.step(DT); });
});

test('men nobody looks at play on, and find their feet again when somebody does', () => { const G = own(0, { seed: 4 }); G.unseen = true; for (let i = 0; i < 1800; i++) { G.step(1 / 60); G.ev.length = 0; } G.unseen = false; for (let i = 0; i < 20; i++) G.step(.004); for (const p of G.p) { const at = p.rig.bone('Head', [0, 0, 0]); assert.ok(at.every(Number.isFinite)); assert.ok(Math.hypot(at[0] - p.x, at[2] - p.z) < 1.4, 'his head is where he is'); } });
