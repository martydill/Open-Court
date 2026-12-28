// What the stands, the organist and the arena make of a game.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
import { game } from '../helpers.js';
import { dice } from '../../src/math.js';
const { Atmosphere } = await import('../../src/app/atmosphere.js');

function start({ host = 0, demo = false, solo = false, mode = 'play', r = () => .5 } = {}) {
  const G = game(solo ? { solo: true } : { len: 180 }), log = [], on = new Set(), app = { G, host, demo, mode, replay: { now: null }, reactions: { hype: .2 } }; let silent = false;
  const A = new Atmosphere(app, { play: (n, how) => { if (silent) return null; log.push(n); const h = { n, how, stop: () => { on.delete(h); } }; on.add(h); return h; } }, r); return { app, G, A, log, going: k => [...on].some(h => h.n === k), last: k => [...on].filter(h => h.n === k).at(-1), mute: v => { silent = v; }, run: (sec, play) => { for (let i = 0; i < sec * 60; i++) A.step(1 / 60, play); }, heard: (...l) => { log.length = 0; A.voice.t = 9; l.forEach(e => A.event(e)); return [...log]; } };
}

describe('the stands', () => {
  test('are for the hosts, whoever they are', () => { for (const host of [0, 1]) { const s = start({ host, r: () => .1 }), a = 1 - host, by = t => t * 5; assert.deepEqual(s.heard({ n: 'score', team: host, pts: 3 }), ['cheer']); assert.deepEqual(s.heard({ n: 'score', team: host, pts: 2 }), ['yay']); assert.deepEqual(s.heard({ n: 'score', team: a, pts: 2 }), ['groan']); assert.deepEqual(s.heard({ n: 'score', team: a, pts: 2, dunk: 'one' }), ['ooh'], 'a dunk is a dunk'); assert.deepEqual(s.heard({ n: 'steal', by: by(host) }), ['yay']); assert.deepEqual(s.heard({ n: 'dive', by: by(host) }), ['yay']); assert.deepEqual(s.heard({ n: 'technical', i: by(a) }), []); s.run(.3); assert.ok(s.log.includes('yay'), 'glad of it, after a moment'); s.heard({ n: 'flagrant', i: by(host) }); s.run(.3); assert.ok(s.log.includes('boo')); } });
  test('boo a foul on the visitors’ behalf, not on their own', () => { const s = start({ r: () => .1 }), whistle = p => { s.G.fouls.pending = { p }; s.heard({ n: 'whistle' }); s.run(.5); return s.log.includes('boo'); }; assert.ok(whistle(s.G.p[6])); assert.ok(!whistle(s.G.p[1])); });
  test('don’t answer twice at once, unless it matters more', () => { const s = start(); assert.deepEqual(s.heard({ n: 'score', team: 0, pts: 2 }, { n: 'steal', by: 0 }), ['yay', 'yay']); assert.deepEqual(s.heard({ n: 'score', team: 0, pts: 3 }, { n: 'score', team: 0, pts: 2 }), ['cheer']); });
  test('care more when it is close and late', () => { const { A, G } = start(); G.clock = 150; assert.equal(A.tension(), 0); G.clock = 5; assert.ok(A.tension() > .8); G.score = [40, 20]; assert.equal(A.tension(), 0); });
  test('hold their breath for their own free throws, and make noise for the others’', () => { for (const [i, least, most] of [[0, .39, .5], [5, .99, 1]]) { const s = start(); s.G.phase = 'ft'; s.G.freeThrows.cur = { p: s.G.p[i] }; s.run(3); assert.ok(s.A.hush >= least && s.A.hush <= most, `${s.A.hush}`); } });
  test('are empty in practice, and out of earshot behind the menu', () => { for (const o of [{ solo: true }, { demo: true }]) { const s = start(o); assert.deepEqual(s.heard({ n: 'score', team: 0, pts: 3 }, { n: 'block', by: 0 }), []); s.run(20); assert.deepEqual(s.log.filter(n => n !== 'step'), []); } });
  test('have somebody shout now and then, from all round', () => { const s = start({ r: dice(11) }); s.G.phase = 'dead'; s.run(60); const n = s.log.filter(k => k === 'fan').length; assert.ok(n > 7 && n < 40, `${n}`); assert.ok(s.last('fan').how.at.y > 2); });
});

describe('what they shout together', () => {
  const chant = (poss, roll, more = {}) => { const s = start({ r: () => roll }); Object.assign(s.G, { phase: 'live', poss, sc: 24, ...more }); s.A.wait = 99; s.run(.1); return s; };
  test('is defense while the visitors have the ball, once they are set', () => { const s = chant(1, .1); assert.ok(!s.going('defense')); s.G.sc = 15; s.run(.1); assert.ok(s.going('defense')); s.run(2); assert.equal(s.log.filter(n => n === 'defense').length, 1, 'and it goes on, not starts again'); s.G.poss = 0; s.run(.1); assert.ok(!s.going('defense')); });
  test('stops at the whistle and in a pause', () => { for (const stop of [s => { s.G.phase = 'dead'; s.run(.1); }, s => s.run(.1, false)]) { const s = chant(1, .1, { sc: 15 }); assert.ok(s.going('defense')); stop(s); assert.ok(!s.going('defense')); } });
  test('is something else, or the organist, when the hosts have it', () => { for (const [roll, what] of [[.1, 'letsgo'], [.2, 'rhythm'], [.4, 'riff'], [.8, null]]) { const s = chant(0, roll, { sc: 15 }); assert.deepEqual(s.log.filter(n => n !== 'step'), what ? [what] : [], `${roll}`); } });
  test('isn’t heard on every trip', () => { const s = chant(1, .1, { sc: 15 }); for (const poss of [0, 1]) { s.G.poss = poss; s.run(1); } assert.equal(s.log.filter(n => n === 'defense').length, 1); });
});

describe('music', () => {
  test('plays in the introductions and in timeouts, and stops when play goes on', () => { const s = start({ mode: 'intro' }); s.run(.1); assert.ok(s.going('anthem')); s.app.mode = 'play'; s.run(.1); assert.ok(!s.going('anthem')); s.G.phase = 'dead'; s.G.coaching.now = 1; s.run(.1); assert.ok(s.going('track')); s.run(.1, false); assert.ok(!s.going('track'), 'nor in a pause'); s.run(.1); assert.ok(s.going('track')); s.G.coaching.now = null; s.run(.1); assert.ok(!s.going('track')); });
  test('begins as soon as it can, when it wasn’t ready or the sound was off', () => { const s = start({ mode: 'intro' }); s.mute(true); s.run(1); s.mute(false); s.run(.1); assert.ok(s.going('anthem')); assert.equal(s.log.filter(n => n === 'anthem').length, 1); });
  test('is for the winners at the end, if they are at home', () => { for (const host of [0, 1]) { const s = start({ host }); s.G.over = true; s.G.score = [80, 70]; s.run(.1); assert.equal(s.going('victory'), host === 0); } });
  test('has the organist play once at the end of a quarter', () => { const s = start(); s.G.phase = 'dead'; s.G.brk = true; s.run(2); assert.equal(s.log.filter(n => n === 'riff').length, 1); });
  test('is a beat on the menu, with nobody in the stands, and another once it has gone round twice', () => { const s = start({ mode: 'menu', demo: true }); s.run(1); assert.deepEqual(s.log, ['beat']); assert.equal(s.A.hush, 0); s.last('beat').turns = 1.9; s.run(.1); assert.equal(s.log.length, 1); s.last('beat').turns = 2; s.run(.1); assert.deepEqual(s.log, ['beat', 'beat']); assert.ok(s.going('beat')); s.A.clear(); s.app.demo = false; s.app.mode = 'play'; s.run(.1); assert.ok(!s.going('beat')); assert.ok(s.A.hush > .9); });
  test('of one game doesn’t follow into the next', () => { const s = start({ mode: 'intro' }); s.run(.1); s.A.clear(); assert.ok(!s.going('anthem')); });
});

describe('footsteps', () => {
  test('are heard when a foot comes down at a run, where it does', () => { const s = start(), p = s.G.p[3], F = [{ on: false }, { on: false }]; for (const q of s.G.p) { q.act = null; q.rig.ft = q === p ? F : undefined; } p.vx = 0; p.vz = 6; s.A.wait = 99; s.run(.05); F[0].on = true; s.run(.2); assert.deepEqual(s.log, ['step']); assert.equal(s.last('step').how.at, p); F[0].on = false; s.run(.02); F[1].on = true; s.run(.02); assert.equal(s.log.length, 2); p.vz = 1; F[0].on = true; s.run(.1); assert.equal(s.log.length, 2, 'but not at a walk'); });
  test('come at about the rate ten men run', () => { const s = start({ r: dice(3) }); for (let i = 0; i < 60 * 40; i++) { s.G.step(1 / 60); s.G.ev.length = 0; s.A.step(1 / 60); } const n = s.log.filter(k => k === 'step').length / 40; assert.ok(n > 2 && n < 25, `${n} a second`); });
});

test('listening changes nothing in the game', () => { const play = ear => { const G = game({ seed: 9, len: 180 }), A = new Atmosphere({ G, host: 0, demo: false, mode: 'play', replay: { now: null }, reactions: { hype: .5 } }, { play: () => ({ stop() { } }) }); for (let i = 0; i < 60 * 40; i++) { G.step(1 / 60); if (ear) { G.ev.forEach(e => A.event(e)); A.step(1 / 60); } G.ev.length = 0; } return [G.score, G.clock, G.p.map(p => [p.x, p.z])]; }; assert.deepEqual(play(true), play(false)); });
