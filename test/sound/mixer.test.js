// Playing the sounds: how loud, from which side, which version, and what the sliders do.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { dice } from '../../src/math.js';
import { AIR, KINDS, SOUNDS, names } from '../../src/sound/bank.js';
import { Mixer, gainOf } from '../../src/sound/mixer.js';
import { PLACES, placeOf } from '../../src/venue/practice/places.js';
import { FakeContext } from './audio.js';

// a bank whose sounds are short and silent
const bank = (n = k => SOUNDS[k].n) => ({ ready: Object.fromEntries(names.map(k => [k, Array.from({ length: n(k) }, () => [new Float32Array(320)])])) });
function start(b = bank()) { const ctx = new FakeContext(), M = new Mixer(ctx, b, [[new Float32Array(3200)], [new Float32Array(1600)]], dice(7)); return { ctx, M, on: t => { ctx.currentTime = t; } }; }
const CAM = { p: { x: 0, y: 3, z: -8 }, t: { x: 0, y: 1, z: 4 } }; // looking up the court, so +x is on the left

describe('a sound', () => {
  test('goes through the slider of its kind and out', () => { const { M, ctx } = start(); for (const n of names) { const h = M.play(n), s = ctx.started.at(-1), seen = new Set(), walk = x => { if (!seen.has(x)) { seen.add(x); x.to.forEach(walk); } }; assert.ok(h, n); walk(s); for (const k of KINDS) assert.equal(seen.has(M.kinds[k]), k === SOUNDS[n].kind, `${n} and ${k}`); assert.ok(seen.has(M.all) && seen.has(ctx.destination)); } });
  test('comes from the side where it happened, and softer from further off', () => { const { M } = start(); M.listen(CAM); const at = (x, z) => M.place({ x, y: 1, z }); assert.ok(at(5, 0).pan < -.3 && at(-5, 0).pan > .3); assert.ok(Math.abs(at(0, 4).pan) < 1e-9); assert.ok(at(0, -6).gain > at(0, 4).gain && at(0, 4).gain > at(0, 14).gain); assert.ok(at(0, 90).gain > .4, 'the microphones are by the court'); M.listen({ p: { x: 0, y: 3, z: 8 }, t: { x: 0, y: 1, z: -4 } }); assert.ok(at(5, 0).pan > .3, 'the other way round from the other end'); assert.deepEqual(M.place(null), { pan: 0, gain: 1 }); });
  test('is quieter and duller when it is soft', () => { const { M, ctx, on } = start(), last = k => ctx.made.filter(n => n.kind === k).at(-1); const hard = M.play('bounce', { v: 1 }); on(1); const n = ctx.made.length, soft = M.play('bounce', { v: .3 }); assert.ok(soft.gain.gain.value < hard.gain.gain.value * .4); assert.ok(last('filter').frequency.value < 5000); assert.ok(ctx.made.length > n + 2); });
  test('never repeats itself at once, and every version gets its turn', () => { const { M } = start(); let was = -1; const seen = []; for (let i = 0; i < SOUNDS.bounce.n * 20; i++) { const k = M.choose('bounce'); assert.notEqual(k, was); seen.push(was = k); } for (let i = 0; i < 20; i++) assert.equal(new Set(seen.slice(i * SOUNDS.bounce.n, (i + 1) * SOUNDS.bounce.n)).size, SOUNDS.bounce.n); });
  test('isn’t started twice in the same moment, nor when too much is going on', () => { const { M, on } = start(); assert.ok(M.play('rim')); assert.equal(M.play('rim'), null); on(.1); assert.ok(M.play('rim')); on(5); M.ends = Array(40).fill(6); assert.equal(M.play('glass'), null); assert.ok(M.play('murmur'), 'but one that goes round always is'); on(7); assert.ok(M.play('glass'), 'and room is made as they end'); });
  test('that isn’t made yet is left out', () => { const { M } = start(bank(() => 0)); assert.equal(M.play('dunk'), null); assert.doesNotThrow(() => M.crowd(.5)); });
  test('that goes round says how often it has', () => { const { M, on } = start(); on(2); const h = M.play('beat'); assert.equal(h.turns, 0); on(2.025); assert.ok(Math.abs(h.turns - 2.5) < 1e-6); });
  test('can be stopped, once', () => { const { M, ctx, on } = start(), h = M.play('track', { fade: .5 }), s = ctx.started[0]; assert.equal(h.gain.gain.set[0][0], 0, 'and comes up from nothing'); on(3); h.stop(.4); assert.ok(s.end > 3.4 && s.end < 4); on(5); h.stop(.4); assert.ok(s.end < 4); });
});

describe('the sliders', () => {
  test('leave a sound as it was made at 80, and silence it at 0', () => { assert.equal(gainOf(80), 1); assert.equal(gainOf(0), 0); assert.ok(gainOf(100) > 1.4 && gainOf(40) === .25); });
  test('each turn down their own kind, and the first all of them', () => { const { M } = start(); M.volumes({ all: 40, court: 80, crowd: 0, music: 40, signals: 100 }); assert.equal(M.all.gain.value, .25); assert.deepEqual(KINDS.map(k => M.kinds[k].gain.value), [1, 0, .25, 1.5625]); });
});

describe('the place', () => {
  test('has the echo of the arena, or of the gym, and none outside', () => { const { M } = start(), g = () => M.rooms.map(r => r.g.gain.value); assert.deepEqual(g(), [1, 0]); M.room(placeOf('gym')); assert.deepEqual(g(), [0, 1]); M.room(placeOf('park')); assert.deepEqual(g(), [0, 0]); M.room(null); assert.deepEqual(g(), [1, 0]); });
  test('is louder the more excited the crowd is, holds its breath, and is empty in practice', () => { const { M } = start(), at = (...a) => { M.crowd(...a); return ['murmur', 'roar', 'clapping'].map(k => M.loops[k].gain.gain.value); }, calm = at(.15), wild = at(1), hush = at(.15, .4); assert.ok(wild[1] > calm[1] * 15 && wild[2] > 0 && calm[2] === 0); assert.ok(Math.abs(hush[0] / calm[0] - .4) < 1e-9); M.room(placeOf('gym')); assert.deepEqual(at(1), [0, 0, 0]); });
  test('outside has a sound of its own, which stops when he leaves', () => { for (const p of PLACES) assert.equal(AIR.includes(p.air), !!p.open, p.id); const { M } = start(), left = () => AIR.map(k => M.loops[k] ? M.loops[k].gain.gain.value : 0); M.crowd(.5); assert.deepEqual(left(), [0, 0, 0]); M.room(placeOf('beach')); M.crowd(.5); assert.deepEqual(left(), [0, 0, 1]); assert.equal(M.loops.murmur.gain.gain.value, 0); M.room(placeOf('park')); M.crowd(.5); assert.deepEqual(left(), [1, 0, 0]); M.room(null); M.crowd(.5); assert.deepEqual(left(), [0, 0, 0]); assert.ok(M.loops.murmur.gain.gain.value > 0); });
  test('soles squeak on wood and scrape outside', () => { const { M } = start(); assert.equal(M.play('squeak').name, 'squeak'); M.room(placeOf('rooftop')); assert.equal(M.play('squeak').name, 'scuff'); });
  test('keeps one of each going', () => { const { M, ctx } = start(); for (let i = 0; i < 50; i++) M.crowd(i / 50); assert.equal(ctx.started.length, 3); });
});

describe('the switch', () => {
  test('starts it, stops it and starts it again', async () => {
    globalThis.AudioContext = FakeContext; const A = await import('../../src/audio.js'); assert.equal(A.isOn(), false); assert.equal(A.play('bounce'), null); assert.doesNotThrow(() => { A.crowd(.5); A.room(false); A.listen(CAM); A.volumes({ all: 80, court: 80, crowd: 80, music: 80, signals: 80 }); });
    A.sound(true); assert.ok(A.isOn()); let h = null; for (let i = 0; i < 100 && !h; i++) { await new Promise(r => setTimeout(r, 10)); h = A.play('whistle'); } assert.ok(h, 'the first sounds are there soon'); A.sound(false); assert.equal(A.isOn(), false); assert.equal(A.hit('bounce'), null); A.sound(true); assert.ok(A.isOn());
  });
  test('a browser without sound, or one that refuses, stops nothing', async () => { const A = await import('../../src/audio.js?none'); delete globalThis.AudioContext; A.sound(true); assert.equal(A.isOn(), false); assert.equal(A.hit('bounce'), null); });
});
