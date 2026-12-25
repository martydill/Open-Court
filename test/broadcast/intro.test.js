// The introductions before a game: who is shown, in what order, and how they end.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { game, DT } from '../helpers.js';
const { Intro } = await import('../../src/broadcast/intro.js'), { Vector3 } = await import('three');

function start({ host = 0 } = {}) {
  clearPage(); const G = game({ user: true }), log = [], bars = [], seen = [], app = { G, host, teams: G.T, reactions: { cheer: 0 }, stage: { house() { }, spotlight() { } }, director: { cam: { p: new Vector3(), t: new Vector3() }, tall: false, shallow() { }, portrait: p => { if (seen.at(-1) !== p) seen.push(p); } }, graphics: { wiping: null, lower: (...a) => bars.push(a), hideLower() { }, cancelWipe: () => log.push('wipe off'), wipe(t, fn) { log.push('wipe'); app.under = fn; } }, hud: { update() { } }, markers: { hide() { } }, eachStep: (dt, fn) => fn(dt), sync() { }, draw() { } };
  const I = app.intro = new Intro(app); return { app, G, I, log, bars, seen, begin() { I.start(() => log.push('play')); }, run(sec) { for (let i = 0; i < sec * 60; i++) if (I.now) I.step(DT); } };
}
const best = (G, t) => G.team(t).reduce((a, p) => p.pl.ovr > a.pl.ovr ? p : a);

describe('the introductions', () => {
  test('show the building, their best man, yours, then your five', () => { for (const host of [0, 1]) { const s = start({ host }), { G } = s; s.begin(); s.run(11); const [a, b, c, d] = s.bars; assert.equal(s.bars.length, 4); assert.deepEqual([a[0], a[2]], [host, G.T[host].arena.name]); assert.match(a[3], new RegExp(`${G.T[1 - host].nick} at .*${G.T[host].nick}`)); assert.deepEqual([b[0], b[1], b[2]], [1, best(G, 1).pl.num, `${best(G, 1).pl.first} ${best(G, 1).pl.name}`]); assert.deepEqual([c[0], c[1]], [0, best(G, 0).pl.num]); assert.equal(d[0], 0); for (const p of G.team(0)) assert.ok(d[3].includes(p.name)); assert.deepEqual(s.seen, [best(G, 1), best(G, 0)]); } });
  test('both fives face each other, the best man in front, and nobody plays yet', () => { const s = start(), { G } = s; s.begin(); const at = G.p.map(p => [p.x, p.z]); s.run(3); assert.deepEqual(G.p.map(p => [p.x, p.z]), at); assert.equal(G.clock, G.o.len); for (const t of [0, 1]) for (const p of G.team(t)) { assert.ok(p.z * G.dir(t) < 0); assert.ok(Math.abs(best(G, t).z) <= Math.abs(p.z)); assert.ok(Math.cos(p.yaw) * G.dir(t) > .99); } });
  test('end behind a wipe, once', () => { const s = start(); s.begin(); s.run(20); assert.equal(s.log.filter(x => x === 'wipe').length, 4, 'three between the shots and one at the end'); assert.ok(!s.log.includes('play')); s.app.under(); assert.equal(s.log.at(-1), 'play'); assert.equal(s.I.now, null); });
  test('can be skipped at any time, and then the game starts at once', () => { for (const sec of [0, 4, 9]) { const s = start(); s.begin(); s.run(sec); s.I.end(); assert.deepEqual(s.log.slice(-2), ['wipe off', 'play']); s.I.end(); assert.equal(s.log.filter(x => x === 'play').length, 1); } });
  test('skipping while the last wipe is on its way changes nothing', () => { const s = start(); s.begin(); s.run(20); s.I.end(); assert.ok(!s.log.includes('play')); s.app.under(); assert.equal(s.log.filter(x => x === 'play').length, 1); });
});
