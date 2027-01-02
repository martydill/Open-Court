// The man behind the menu: who he is, that he stands in the picture beside the menu, and that he changes with the club.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { game, DT } from '../helpers.js';
import { TEAMS } from '../../src/game/league.js';
const { Showcase } = await import('../../src/broadcast/showcase.js'), { Vector3 } = await import('three');
const { lineup } = await import('../../src/ui.js');
const { Squad } = await import('../../src/render/squad.js');
const settle = () => new Promise(resolve => setImmediate(resolve));
document.fonts = { load: async () => [] };

function start({ tall = false, aspect = 1.78, wide = 1280 } = {}) {
  clearPage(); globalThis.innerWidth = wide;
  const log = [], lit = [], app = {
    mode: 'menu', match: { busy: false }, teams: [TEAMS[0], TEAMS[15]], kits: ['home', 'away'], host: 0,
    choice: { me: 0, op: 15, home: true, kit: { me: 'auto', op: 'auto' }, line: {} },
    demoGame: () => game({ teams: app.teams, line: app.teams.map(t => lineup(app.choice, t)) }),
    stage: { house: k => { app.dark = k; }, spotlight: (...a) => lit.push(a) },
    director: { cam: { p: new Vector3(), t: new Vector3() }, tall, camera: { aspect }, shallow() { } },
    picture: { steady: { cut: () => log.push('cut') } },
    hud: { update() { } }, markers: { hide() { } }, eachStep: (dt, fn) => fn(dt), sync() { }, draw() { log.push('draw'); }
  };
  app.squad = Object.assign(Object.create(Squad.prototype), {
    app, queue: [], feature: p => { app.featured = p; },
    faces: { load: async () => {}, ready: () => true, trim() {} },
    players: app.teams.flatMap((team, t) => team.roster.slice(0, 5).map(pl => ({
      pl, team, kit: app.kits[t],
      dress(pl, team, kit) { Object.assign(this, { pl, team, kit }); log.push('dress'); }
    })))
  });
  app.G = app.demoGame(); const W = app.showcase = new Showcase(app); return { app, W, log, lit, run(sec) { for (let i = 0; i < sec * 60; i++) W.step(DT); } };
}
const best = G => G.team(0).reduce((a, p) => p.pl.ovr > a.pl.ovr ? p : a);
// where across the picture he is: -1 at the left edge, 1 at the right one
function across({ p, t, fov }, at, aspect) { const fx = t.x - p.x, fz = t.z - p.z, n = Math.hypot(fx, fz), dx = at.x - p.x, dz = at.z - p.z; return (-dx * fz + dz * fx) / n / ((dx * fx + dz * fz) / n * Math.tan(fov * Math.PI / 360) * aspect); }

describe('behind the menu', () => {
  test('stands the best man of your club, with the ball and his name, in the dark but for one light', () => { const s = start(); s.run(1); const { G, dark } = s.app, p = best(G); assert.equal(s.W.star, p); assert.equal(s.app.featured, p); assert.equal(G.ball.own, p); assert.ok(dark > .5); assert.deepEqual(s.lit[0].slice(0, 2), [p.x, p.z]); assert.equal(el('heN').textContent, p.pl.num); assert.equal(el('heA').textContent, `${p.pl.first} ${p.pl.name}`); assert.match(el('heB').textContent, new RegExp(`, ${p.pl.ovr} overall$`)); });
  test('his teammates stand behind him, and nobody from the other side is there', () => { const s = start(); s.run(20); const { G } = s.app, p = s.W.star; for (const q of G.team(0)) if (q !== p) assert.ok(q.z < p.z - 1 && Math.abs(q.x) < 4); for (const q of G.team(1)) assert.ok(Math.hypot(q.x, q.z) > 40); assert.equal(G.phase, 'dead'); });
  test('he is to the right of the menu on a wide screen, and in the middle of a tall one', () => { for (const [o, from, to] of [[{}, .25, .6], [{ aspect: 1.33, wide: 1024 }, .25, .6], [{ tall: true, aspect: .46, wide: 390 }, -.2, .2]]) { const s = start(o); for (let i = 0; i < 40; i++) { s.run(.5); const h = across(s.app.director.cam, s.W.star, o.aspect || 1.78); assert.ok(h > from && h < to, `${JSON.stringify(o)}: ${h}`); } } });
  test('a delayed face keeps the old five together until the new names, poses and kits can all switch', async () => {
    const { app, W, run, log } = start();
    run(.1);
    const old = W.star, oldName = el('heA').textContent, featured = app.squad.players[old.id];
    const waiting = Promise.withResolvers(), team = TEAMS[7], line = team.roster.map((_, i) => i);
    [line[0], line[2]] = [line[2], line[0]];
    [line[1], line[5]] = [line[5], line[1]];
    app.choice.line[team.id] = line;
    app.choice.me = team.id;
    app.choice.kit.me = 'alt';
    const loaded = [];
    app.squad.faces.load = head => { loaded.push(head); if (head === team.roster[0].look.head) return waiting.promise; };
    run(.2);
    assert.equal(app.teams[0], TEAMS[0]);
    assert.deepEqual(loaded, line.slice(0, 5).map(i => team.roster[i].look.head));
    await settle();
    run(.5);
    assert.equal(W.star, old);
    assert.equal(el('heA').textContent, oldName);
    assert.ok(!log.includes('dress'));
    waiting.resolve();
    await settle();
    for (let i = 0; i < 5; i++) {
      const from = log.length;
      W.step(DT);
      assert.equal(log.slice(from).filter(x => x === 'dress').length, 1);
      assert.equal(app.teams[0], i < 4 ? TEAMS[0] : team);
      for (const p of app.G.team(0)) {
        const model = app.squad.players[p.id];
        assert.equal(model.pl, p.pl);
        assert.equal(model.team, app.teams[0]);
        assert.equal(model.kit, i < 4 ? 'home' : 'alt');
      }
    }
    assert.equal(W.star, best(app.G));
    assert.equal(app.squad.players[W.star.id], featured);
    assert.equal(el('heA').textContent, `${W.star.pl.first} ${W.star.pl.name}`);
    run(2);
    assert.equal(log.filter(x => x === 'dress').length, 5);
    assert.equal(log.filter(x => x === 'cut').length, 1);
  });
  test('returning to the current team cancels a switch, even after some uniforms are ready', async () => {
    const { app, run, log } = start();
    run(.1);
    app.choice.me = 7;
    run(.2);
    await settle();
    run(.04);
    assert.ok(log.includes('dress'));
    app.choice.me = 0;
    run(.5);
    assert.ok(!log.includes('cut'));
    assert.equal(app.teams[0], TEAMS[0]);
  });
  test('a late download cannot replace a newer choice', async () => {
    const { app, run, log } = start(), first = Promise.withResolvers();
    run(.1);
    app.squad.faces.load = () => first.promise;
    app.choice.me = 7;
    run(.5);
    app.squad.faces.load = async () => {};
    app.choice.me = 8;
    run(.2);
    await settle();
    run(.3);
    first.resolve();
    await settle();
    run(.5);
    assert.equal(app.teams[0], TEAMS[8]);
    assert.equal(log.filter(x => x === 'cut').length, 1);
  });
  test('one failed face can recover without showing the wrong jersey', async () => {
    const { app, run, log } = start();
    run(.1);
    app.choice.kit.me = 'alt';
    let failed = false;
    app.squad.faces.load = async () => {
      if (!failed) { failed = true; throw new Error('offline'); }
    };
    run(.5);
    await settle();
    run(.2);
    assert.equal(app.kits[0], 'home');
    assert.ok(!log.includes('dress'));
    await settle();
    run(.5);
    assert.ok(app.squad.players.slice(0, 5).every(model => model.kit === 'alt'));
  });
  test('a new opponent leaves the same uniform and shot alone', async () => {
    const { app, run, log } = start();
    run(.1);
    const before = app.G;
    app.choice.op = 7;
    run(.2);
    await settle();
    run(.4);
    assert.equal(app.teams[1], TEAMS[7]);
    assert.equal(app.G, before);
    assert.ok(!log.includes('dress'));
  });
  test('a switch stops when a game starts loading', async () => {
    const { app, run, log } = start();
    run(.1);
    app.choice.me = 7;
    run(.5);
    app.match.busy = true;
    await settle();
    run(.5);
    assert.equal(app.teams[0], TEAMS[0]);
    assert.ok(!log.includes('dress'));
  });
});

test('the menu only poses the visible five and prepares one opponent per frame', async t => {
  const { app, W, run, log } = start();
  const frames = [];
  globalThis.requestAnimationFrame = fn => frames.push(fn);
  t.after(() => { delete globalThis.requestAnimationFrame; });
  run(.1);
  assert.ok(app.G.team(1).every(p => p.off));
  assert.ok(app.G.team(0).every(p => !p.off));
  const ready = W.warmOpponents();
  await settle();
  for (let i = 1; i <= 5; i++) {
    frames.shift()();
    await settle();
    assert.equal(log.filter(x => x === 'dress').length, i);
  }
  await ready;
  assert.ok(app.demoGame().team(1).every(p => !p.off));
});

test('background opponents cannot overwrite the next menu lineup or a match', async t => {
  globalThis.requestAnimationFrame = fn => setImmediate(fn);
  t.after(() => { delete globalThis.requestAnimationFrame; });
  for (const change of [app => app.choice.me++, app => app.match.busy = true, app => app.G = app.demoGame()]) {
    const { app, W, run, log } = start();
    run(.1);
    const ready = W.warmOpponents();
    change(app);
    await ready;
    assert.ok(!log.includes('dress'));
  }
});
