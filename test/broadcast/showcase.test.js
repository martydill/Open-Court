// The man behind the menu: who he is, that he stands in the picture beside the menu, and that he changes with the club.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { game, DT } from '../helpers.js';
import { TEAMS } from '../../src/game/league.js';
const { Showcase } = await import('../../src/broadcast/showcase.js'), { Vector3 } = await import('three');
document.fonts = { load: async () => [] };

function start({ tall = false, aspect = 1.78, wide = 1280 } = {}) {
  clearPage(); globalThis.innerWidth = wide; const log = [], lit = [], app = { mode: 'menu', match: { busy: false }, teams: [TEAMS[0], TEAMS[15]], kits: ['home', 'away'], host: 0, choice: { me: 0, op: 15, home: true, kit: { me: 'auto', op: 'auto' }, line: {} }, demoGame: () => game({ teams: app.teams }), stage: { house: k => { app.dark = k; }, spotlight: (...a) => lit.push(a) }, director: { cam: { p: new Vector3(), t: new Vector3() }, tall, camera: { aspect }, shallow() { } }, squad: { feature: p => { app.featured = p; }, queue: [], dress: i => log.push('dress ' + i), dressSoon: i => log.push('soon ' + i) }, hud: { update() { } }, markers: { hide() { } }, eachStep: (dt, fn) => fn(dt), sync() { }, draw() { log.push('draw'); } };
  app.G = app.demoGame(); const W = app.showcase = new Showcase(app); return { app, W, log, lit, run(sec) { for (let i = 0; i < sec * 60; i++) W.step(DT); } };
}
const best = G => G.team(0).reduce((a, p) => p.pl.ovr > a.pl.ovr ? p : a);
// where across the picture he is: -1 at the left edge, 1 at the right one
function across({ p, t, fov }, at, aspect) { const fx = t.x - p.x, fz = t.z - p.z, n = Math.hypot(fx, fz), dx = at.x - p.x, dz = at.z - p.z; return (-dx * fz + dz * fx) / n / ((dx * fx + dz * fz) / n * Math.tan(fov * Math.PI / 360) * aspect); }

describe('behind the menu', () => {
  test('stands the best man of your club, with the ball and his name, in the dark but for one light', () => { const s = start(); s.run(1); const { G, dark } = s.app, p = best(G); assert.equal(s.W.star, p); assert.equal(s.app.featured, p); assert.equal(G.ball.own, p); assert.ok(dark > .5); assert.deepEqual(s.lit[0].slice(0, 2), [p.x, p.z]); assert.equal(el('heN').textContent, p.pl.num); assert.equal(el('heA').textContent, `${p.pl.first} ${p.pl.name}`); assert.match(el('heB').textContent, new RegExp(`, ${p.pl.ovr} overall$`)); });
  test('his teammates stand behind him, and nobody from the other side is there', () => { const s = start(); s.run(20); const { G } = s.app, p = s.W.star; for (const q of G.team(0)) if (q !== p) assert.ok(q.z < p.z - 1 && Math.abs(q.x) < 4); for (const q of G.team(1)) assert.ok(Math.hypot(q.x, q.z) > 40); assert.equal(G.phase, 'dead'); });
  test('he is to the right of the menu on a wide screen, and in the middle of a tall one', () => { for (const [o, from, to] of [[{}, .25, .6], [{ aspect: 1.33, wide: 1024 }, .25, .6], [{ tall: true, aspect: .46, wide: 390 }, -.2, .2]]) { const s = start(o); for (let i = 0; i < 40; i++) { s.run(.5); const h = across(s.app.director.cam, s.W.star, o.aspect || 1.78); assert.ok(h > from && h < to, `${JSON.stringify(o)}: ${h}`); } } });
  test('another club brings its own man, a moment later and only once', async () => { const s = start(); s.run(.1); const was = s.W.star; s.log.length = 0; s.app.choice.me = 7; s.run(.2); assert.equal(s.app.teams[0], TEAMS[0], 'not while he is still choosing'); s.run(.4); await new Promise(r => setTimeout(r)); await new Promise(r => setTimeout(r)); assert.equal(s.app.teams[0], TEAMS[7]); assert.notEqual(s.W.star, was); assert.equal(s.W.star, best(s.app.G)); const dressed = s.log.filter(l => l !== 'draw'); assert.equal(dressed.length, 5); assert.equal(dressed[0], 'dress ' + s.W.star.id); s.run(2); assert.equal(s.log.filter(l => l !== 'draw').length, 5); });
  test('but not once a game is being loaded', async () => { const s = start(); s.run(.1); s.app.choice.me = 7; s.run(.5); s.app.match.busy = true; await new Promise(r => setTimeout(r)); await new Promise(r => setTimeout(r)); assert.equal(s.app.teams[0], TEAMS[0]); });
});
