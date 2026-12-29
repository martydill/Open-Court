// The strip by the score, the wipe, and looking at somebody while the ball is dead.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { game } from '../helpers.js';
const { Graphics } = await import('../../src/broadcast/graphics.js'), { Cutaway } = await import('../../src/broadcast/cutaway.js'), { TEAMS } = await import('../../src/game/league.js');
const start = () => { clearPage(); const app = { teams: [TEAMS[0], TEAMS[15]], director: {} }, g = new Graphics(app); return { app, g, pass(sec, hold) { for (let i = 0; i < Math.round(sec * 60); i++) g.step(1 / 60, hold); } }; }, up = id => el(id).classes.has('on');

describe('the strip', () => {
  test('goes away by itself', () => { const { g, pass } = start(); g.strip(1, 'A name', '12 pts', 2); assert.ok(up('st')); assert.equal(el('sT').textContent, 'A name'); assert.equal(el('st').style['--k'], TEAMS[15].col[0]); pass(1.9); assert.ok(up('st')); pass(.2); assert.ok(!up('st')); });
  test('a new one starts the time again', () => { const { g, pass } = start(); g.strip(0, 'One', '', 2); pass(1.5); g.strip(0, 'Two', '', 2); pass(1.5); assert.ok(up('st')); pass(.6); assert.ok(!up('st')); });
  test('waits for a replay to finish', () => { const { g, pass } = start(); g.strip(0, 'One', undefined, 1); assert.equal(el('sP').textContent, ''); pass(5, true); assert.ok(up('st')); pass(1.1); assert.ok(!up('st')); });
});

describe('the wipe', () => {
  test('changes the picture while it covers the screen, once', () => { const { g, pass } = start(); let n = 0; g.wipe(0, () => { n++; }); assert.equal(el('wp').style.visibility, 'visible'); pass(.3); assert.equal(n, 0); pass(.05); assert.equal(n, 1); pass(1); assert.equal(n, 1); });
  test('another one does the first one’s work before it starts', () => { const { g, pass } = start(), l = []; g.wipe(0, () => l.push('a')); g.wipe(1, () => l.push('b')); assert.deepEqual(l, ['a']); pass(1); assert.deepEqual(l, ['a', 'b']); });
  test('that is called off does nothing', () => { const { g, pass } = start(); let n = 0; g.wipe(0, () => { n++; }); g.cancelWipe(); pass(1); g.finishWipe(); assert.equal(n, 0); });
  test('hides itself when it has crossed, unless the next is already on its way', () => { const { g, pass } = start(), w = el('wp'), end = () => w.second.played.at(-1).onfinish(); g.wipe(0, () => { }); g.wipe(0, () => { }); end(); assert.equal(w.style.visibility, 'visible'); pass(1); end(); assert.equal(w.style.visibility, 'hidden'); });
});

describe('while the ball is dead', () => {
  function dead(o = {}) { const G = game(o), seen = [], strips = [], app = { G, broadcast: true, director: { snap: false, portrait: p => seen.push(p) }, graphics: { strip: (...a) => strips.push(a) } }, cut = new Cutaway(app); G.phase = 'dead'; G.pt = 2; return { G, app, cut, seen, strips, pass(sec) { for (let i = 0; i < Math.round(sec * 60); i++) cut.step(1 / 60); } }; }
  test('the camera finds the man who is going to the line, after a moment', () => { const { G, seen, strips, pass, app } = dead(), p = G.p[3]; G.next = { ft: { p, n: 2 } }; pass(.5); assert.deepEqual(seen, []); pass(.2); assert.ok(seen.length && seen.every(q => q === p)); assert.deepEqual(strips, [], 'he has not been there before'); assert.ok(!app.director.snap); G.phase = 'ft'; pass(.1); assert.equal(app.director.snap, true, 'and cuts back'); });
  test('it says how he has done so far', () => { const { G, strips, pass } = dead(), p = G.p[3]; Object.assign(p.st, { ftm: 3, fta: 4 }); G.next = { ft: { p, n: 2 } }; pass(1); assert.deepEqual(strips, [[0, p.name, '3 of 4 from the line', 2.2]]); });
  test('at a break it shows the best man on the floor', () => { const { G, seen, strips, pass } = dead(), p = G.p[7]; Object.assign(p.st, { pts: 18, reb: 6 }); G.brk = true; G.next = { t: 0 }; pass(1); assert.equal(seen[0], p); assert.deepEqual(strips, [[1, p.name, '18 pts, 6 reb', 2.6]]); });
  test('it looks from a side where nobody stands, and not at all if there is none', () => {
    const at = (...men) => { const s = dead(), p = s.G.p[3]; s.G.p.forEach((q, i) => { q.x = 7; q.z = i; }); Object.assign(p, { x: 0, z: 0, yaw: 0 }); men.forEach(([x, z], i) => Object.assign(s.G.p[i], { x, z })); return { ...s, p, a: s.cut.clearest(s.G, p, 1) }; };
    assert.equal(at().a, .55); assert.equal(at([.5, 1]).a, -.55); assert.ok(Math.abs(at([.3, 1.1], [-.3, 1.1]).a) > 1); const all = at([0, .6], [.6, .3], [-.6, .3]); assert.equal(all.a, null); all.G.next = { ft: { p: all.p, n: 1 } }; all.pass(1.5); assert.deepEqual(all.seen, []);
  });
  test('it cuts back when somebody stops in front of him', () => { const { G, app, seen, pass } = dead(), p = G.p[3]; G.p.forEach((q, i) => { q.x = 7; q.z = i; }); Object.assign(p, { x: 0, z: 0, yaw: 0 }); G.next = { ft: { p, n: 1 } }; pass(.8); assert.ok(seen.length); Object.assign(G.p[0], { x: 0, z: .8 }); Object.assign(G.p[1], { x: .6, z: .8 }); Object.assign(G.p[2], { x: -.6, z: .8 }); pass(.5); const n = seen.length; assert.equal(app.director.snap, true); pass(.5); assert.equal(seen.length, n); });
  test('at any other whistle it stays with the game', () => { const { G, app, seen, strips, pass } = dead(); G.next = { t: 0 }; pass(2); assert.deepEqual([seen, strips], [[], []]); G.phase = 'live'; pass(.1); assert.ok(!app.director.snap); });
  test('never when the user wants none of it, in practice or after the end', () => { for (const [o, set] of [[{}, s => { s.app.broadcast = false; }], [{ solo: true }, () => { }], [{}, s => { s.G.over = true; }]]) { const s = dead(o); s.G.next = { ft: { p: s.G.p[0], n: 1 } }; set(s); s.pass(2); assert.deepEqual(s.seen, []); } });
});
