// What happens around the game when something happens in it: the crowd, captions, and the end of the night.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { game } from '../helpers.js';
import { CT } from '../../src/game/court.js';
import { Mixer } from '../../src/sound/mixer.js';
import { FakeContext } from '../sound/audio.js';
const { Reactions } = await import('../../src/app/reactions.js');

function start({ host = 0, demo = false, solo = false, broadcast = true } = {}) {
  clearPage(); const G = game(solo ? { solo: true } : {}), log = [], strips = [], app = {
    G, demo, host, broadcast, finale: false, teams: [{ nick: 'Reds' }, { nick: 'Blues' }], squad: { coaches: [{ event: n => log.push('coach saw ' + n) }], sideline: { event: n => log.push('bench saw ' + n) }, officials: { event: n => log.push('referees saw ' + n) }, press: { event: n => log.push('press saw ' + n) }, dressSoon: i => log.push('dress ' + i) }, marks: { add: (...a) => log.push(['mark', ...a]) }, director: { shake: 0, pushTo: 0 },
    graphics: { wiping: null, strip: (...a) => strips.push(a), lower: (...a) => { app.bar = a; }, wipe(t, fn) { app.wiped = t; fn(); } }, replay: { busy: false, consider: e => { if (e.n === 'score') log.push('look at ' + e.pts); else (app.asked ||= []).push(e.n); } }, rumble: { event: e => { (app.felt ||= []).push(e.n); } }, match: { results: () => log.push('results') }
  }; G.ev.length = 0; const R = app.reactions = new Reactions(app); return { app, G, R, log, strips, say(...ev) { G.ev.push(...ev); R.events(); }, score(team, pts = 2, more = {}) { this.say({ n: 'score', team, pts, by: team * 5, ...more }); }, pass(sec) { for (let i = 0; i < sec * 60; i++) R.due(1 / 60); } };
}
const seen = (s, w) => s.log.filter(x => x === w).length;

describe('the crowd', () => {
  test('is for the hosts, whoever the user is', () => { for (const host of [0, 1]) { const s = start({ host }); s.score(host); const good = s.R.cheer; s.score(1 - host); assert.ok(good > .7 && s.R.cheer < .2); s.score(host, 3); assert.equal(s.R.cheer, 1); s.score(host, 2, { dunk: true }); assert.equal(s.R.cheer, 1); } });
  test('likes a block or a steal by its own men, and goes quiet at one by the others', () => { for (const n of ['block', 'steal', 'charge']) { const s = start(); s.say({ n, by: 2 }); const own = s.R.cheer; s.say({ n, by: 7 }); assert.ok(own > .6 && s.R.cheer < .25, n); } });
  test('gets loud quickly and calms down slowly', () => { const s = start(), { R } = s; s.score(0, 3); for (let i = 0; i < 60; i++) R.settle(1 / 60); const loud = R.hype; assert.ok(loud > .5); for (let i = 0; i < 60; i++) R.settle(1 / 60); assert.ok(R.hype > .35); for (let i = 0; i < 1800; i++) R.settle(1 / 60); assert.ok(Math.abs(R.hype - .16) < .01); });
});

describe('captions', () => {
  test('say who scored and how many he has', () => { const s = start(), p = s.G.p[6]; s.G.bench.box[p.pl.key].pts = 14; s.score(1, 2, { by: 6 }); assert.deepEqual(s.strips, [[1, `${p.name} scores`, '14 pts']]); });
  test('use the announcer’s words when he has some', () => { const s = start(); s.G.say('From downtown', 'big'); s.score(0, 3); assert.equal(s.strips[0][1], 'From downtown'); assert.ok(s.app.director.pushTo > 0); s.G.say('Foul', 'warn'); s.score(0); assert.equal(s.strips[1][1], `${s.G.p[0].name} scores`); });
  test('keep quiet about free throws, goaltending, own baskets, practice and the game behind the menu', () => { const s = start(); s.score(0, 1, { ft: true }); s.score(0, 2, { given: true }); s.score(0, 2, { by: null }); assert.deepEqual(s.strips, []); for (const o of [{ solo: true }, { demo: true }]) { const t = start(o); t.score(0); assert.deepEqual(t.strips, []); } });
  test('a run of eight points is told once, a little later, with what it has come to', () => { const s = start(); s.score(0, 3); s.score(0, 3); s.score(0, 2); s.score(0, 2); s.strips.length = 0; s.pass(2.4); assert.deepEqual(s.strips, []); s.pass(.2); assert.deepEqual(s.strips, [[0, 'Reds run', '10 straight', 2.4]]); s.pass(5); assert.equal(s.strips.length, 1); });
  test('and any point by the others ends it', () => { const s = start(); s.score(0, 3); s.score(0, 3); s.score(1, 1, { ft: true }); s.score(0, 3); s.score(0, 3); s.pass(5); assert.ok(!s.strips.some(l => /run/.test(l[1]))); s.score(0, 2); s.pass(5); assert.equal(s.strips.at(-1)[2], '8 straight'); });
});

describe('foul trouble', () => {
  test('a man who fouls out is announced, though somebody else has his place by then', () => { const s = start(), p = s.G.p[8], { name } = p; s.say({ n: 'dq', i: 8, name }); s.G.bench.bring(p, s.G.bench.pool[1][6]); s.pass(1.5); assert.deepEqual(s.strips, [[1, name, 'fouled out', 3]]); });
  test('and one who is a foul away from it', () => { const s = start(); s.say({ n: 'trouble', i: 2, name: 'Voss' }); s.pass(1.5); assert.deepEqual(s.strips, [[0, 'Voss', 'one foul left', 3]]); });
  test('but not in the game behind the menu', () => { const s = start({ demo: true }); s.say({ n: 'dq', i: 8, name: 'x' }, { n: 'trouble', i: 2, name: 'x' }); s.pass(2); assert.deepEqual(s.strips, []); });
  test('the hosts’ crowd likes to see a visitor go', () => { const s = start(); s.say({ n: 'dq', i: 8, name: 'x' }); assert.ok(s.R.cheer > .7); s.say({ n: 'dq', i: 1, name: 'x' }); assert.ok(s.R.cheer < .25); });
});

describe('what is passed on', () => {
  test('the gamepad and the replays hear of everything too, but no gamepad shakes behind the menu', () => { const s = start(); s.say({ n: 'block', by: 2 }, { n: 'whistle' }); s.score(0); assert.deepEqual(s.app.felt, ['block', 'whistle', 'score']); assert.deepEqual(s.app.asked, ['block', 'whistle']); const d = start({ demo: true }); d.say({ n: 'block', by: 2 }); assert.equal(d.app.felt, undefined); });
  test('everybody on the sidelines sees everything, once', () => { const s = start(); s.say({ n: 'steal', by: 0 }); assert.equal(seen(s, 'coach saw steal'), 1); assert.equal(seen(s, 'bench saw steal'), 1); assert.equal(seen(s, 'referees saw steal'), 1); assert.equal(seen(s, 'press saw steal'), 1); assert.equal(s.G.ev.length, 0); s.R.events(); assert.equal(seen(s, 'bench saw steal'), 1); });
  test('a man who comes on is dressed; a dunk shakes the camera; shots in practice leave a mark; baskets may be shown again', () => { const s = start(); s.say({ n: 'sub', i: 3 }, { n: 'dunk' }, { n: 'mark', x: 1, z: 2, ok: true }); assert.ok(s.log.includes('dress 3')); assert.equal(s.app.director.shake, 1); assert.deepEqual(s.log.find(Array.isArray), ['mark', 1, 2, true]); s.score(0); assert.equal(seen(s, 'look at 2'), 1); });
});

describe('the end', () => {
  test('without a broadcast the results come after a moment', () => { const s = start({ broadcast: false }); s.say({ n: 'end', win: 0 }); assert.equal(s.R.cheer, 1); assert.ok(s.R.waiting); s.pass(2.5); assert.equal(seen(s, 'results'), 0); s.pass(.2); assert.equal(seen(s, 'results'), 1); assert.ok(!s.R.waiting); });
  test('otherwise the player of the game first, once the replay is over', () => {
    const s = start(), p = s.G.p[8]; p.st.pts = 31; s.G.score = [60, 71]; s.app.replay.busy = true; s.say({ n: 'end', win: 1 }); assert.ok(s.R.cheer < .2); s.pass(6); assert.equal(s.app.finale, false); s.app.replay.busy = false; s.pass(.6); assert.equal(s.app.finale, true); assert.equal(s.app.wiped, 1); assert.deepEqual(s.app.bar, [1, p.pl.num, `${p.pl.first} ${p.pl.name}`, 'Player of the game. 31 points']); assert.ok(el('hud').classes.has('fin')); assert.equal(seen(s, 'results'), 0); s.pass(5.3); assert.equal(seen(s, 'results'), 1);
  });
  test('another game forgets all of it', () => { const s = start(); s.score(0, 3); s.score(0, 3); s.say({ n: 'end', win: 0 }); s.R.clear(); s.pass(20); assert.equal(seen(s, 'results'), 0); s.score(0, 3); s.pass(5); assert.ok(!s.strips.some(l => /run/.test(l[1]))); });
});

test('a whole game can be heard: every sound has a strength and a place the browser takes', async () => {
  globalThis.AudioContext = FakeContext; const audio = await import('../../src/audio.js'), heard = {}, { play } = Mixer.prototype; Mixer.prototype.play = function (n, how = {}) { const h = play.call(this, n, how); heard[n] = how; if (how.at) { const { pan, gain } = this.place(how.at); assert.ok(Math.abs(pan) <= 1 && gain > 0 && gain < 1.2); } return h; };
  try {
    audio.sound(true); audio.listen({ p: { x: 0, y: 6, z: -10 }, t: { x: 0, y: 1, z: 5 } }); for (let i = 0; i < 200 && !audio.play('chime'); i++) await new Promise(r => setTimeout(r, 10)); const s = start(); Object.assign(s.app, { atmosphere: { event() { } }, G: game({ seed: 4, len: 180, tip: true }) }); const { G } = s.app; for (let i = 0; i < 60 * 170 && !G.over; i++) { G.step(1 / 60); s.R.events(); }
    for (const n of ['bounce', 'rim', 'hands', 'whistle', 'land', 'buzzer']) assert.ok(heard[n], n); for (const n in heard) assert.ok(heard[n].v === undefined || heard[n].v > 0 && heard[n].v <= 1, `${n}: ${heard[n].v}`); for (const n of ['rim', 'glass']) if (heard[n]) assert.equal(Math.abs(heard[n].at.z), CT.HZ); assert.equal(heard.buzzer.at, null);
    G.ev.push({ n: 'hang', by: 0 }, { n: 'score', team: 0, pts: 2, by: 0, clean: false }); s.R.events(); assert.equal(heard.creak.v, 1); assert.ok(heard.cords, 'off the rim and in');
  } finally { Mixer.prototype.play = play; audio.sound(false); delete globalThis.AudioContext; }
});

test('the house responds at the play, with the sound off, and forgets it after a few seconds', () => {
  const s = start({ host: 1 }), { R, G, say } = s;
  say({ n: 'dive', by: 7, x: 6.5, z: -3 });
  assert.deepEqual(R.play, { x: 6.5, z: -3, strength: .6, age: 0, score: false });
  G.ball.z = 12;
  s.score(0, 3);
  assert.deepEqual(R.play, { x: 0, z: CT.HZ, strength: -1, age: 0, score: true });
  say({ n: 'bounce', v: 1 });
  R.settle(.5); assert.equal(R.play.age, .5);
  R.settle(4); assert.equal(R.play, null);
  say({ n: 'block', by: 6 });
  assert.equal(R.play.x, G.p[6].x); assert.equal(R.play.z, G.p[6].z);
  assert.ok(R.play.strength > 0);
  R.clear(); assert.equal(R.play, null);
});
