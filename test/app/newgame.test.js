// Changing to another game or another match-up: nothing that was on its way in the old one may turn up in the new one, and the building is always the right one.
import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { Pace } from '../../src/render/quality.js';

// Just enough of a page to load the program, and next to nothing of three.js: none of what is used here draws.
const code = s => 'data:text/javascript,' + encodeURIComponent(s), classes = { add() { }, remove() { } };
register(code(`export const resolve = (s, c, next) => s === 'three' ? { url: ${JSON.stringify(code('export class Vector3 { }'))}, shortCircuit: true } : next(s, c);`));
Object.assign(globalThis, { matchMedia: () => ({ matches: false }), location: { search: '' }, screen: { width: 1000, height: 1000 }, devicePixelRatio: 1, document: { getElementById: () => ({ classList: classes }) } });
const { App } = await import('../../src/app/app.js'), { Graphics } = await import('../../src/broadcast/graphics.js');

const { Squad } = await import('../../src/render/squad.js');
mock.method(Squad, 'loadCoaches', teams => teams.map(t => Promise.resolve(t.coach)));

function program() {
  const app = Object.create(App.prototype), clear = { clear() { } }; return Object.assign(app, { input: { forget() { } }, makeGame: o => ({ o }), demoGame: () => ({ o: {} }), squad: { dressAll() { } }, reactions: clear, atmosphere: clear, announcer: { reset() { }, step() { } }, replay: clear, cutaway: clear, director: { reset() { } }, hud: { reset() { } }, graphics: new Graphics(app) });
}
const second = app => { for (let i = 0; i < 60; i++) app.graphics.step(1 / 60); };

describe('a wipe on its way over the screen', () => {
  test('brings nothing from the old game into the new one', () => { for (const o of [undefined, { user: true }]) { const app = program(); let shown = 0; app.graphics.wiping = { t: .2, fn: () => { shown++; } }; app.newGame(o); second(app); assert.equal(shown, 0); assert.equal(app.graphics.wiping, null); } });
  test('can start a new game itself, as the one after the introductions does', () => { const app = program(), o = { user: true }; app.graphics.wiping = { t: .2, fn: () => app.newGame(o) }; second(app); assert.equal(app.G.o, o); assert.equal(app.graphics.wiping, null); });
  test('still does its work when the game stays the same', () => { const app = program(); let shown = 0; app.graphics.wiping = { t: .2, fn: () => { shown++; } }; second(app); assert.equal(shown, 1); });
});

// a program in the building of the first match-up. built: whose arena stands; coached: whose coaches are there; faces: what loading the faces comes to
async function building(pending) {
  const choice = { me: 0, op: 1, home: true, kit: { me: 'auto', op: 'auto' } }, at = { built: 0, coached: null, times: 0, compiled: 0, faces: async () => { } }; const app = Object.assign(Object.create(App.prototype), { opened: '', booked: null, choice, match: { heads: () => ['a01'], roster: i => Array.from({ length: 12 }, (_, k) => i * 100 + k), nameBars() { } }, place() { }, compile: async () => { at.compiled++; }, picture: { compilePasses() { at.passes = (at.passes || 0) + 1; } }, stage: { rebuild(t, h) { at.built = t[h].id; at.times++; } }, squad: { faces: { load: () => at.faces() }, features: async l => { at.features = l; return pending; }, hireCoaches: async (lib, t, h) => { at.coached = t[h].id; } } }); await app.openArena(null); return { app, at, choice };
}
const lost = async () => { throw new Error('503'); };
describe('a match-up that does not load', () => {
  test('and then the old one again: back in its own building', async () => { const { app, at, choice } = await building(); choice.me = 5; at.faces = lost; await assert.rejects(app.openArena(null), /503/); assert.equal(at.built, 5); assert.equal(app.isOpen, false); choice.me = 0; assert.equal(app.isOpen, false); at.faces = async () => { }; await app.openArena(null); assert.equal(at.built, 0); assert.equal(at.coached, 0); assert.ok(app.isOpen); });
  test('and then the same one again: its building and its coaches', async () => { const { app, at, choice } = await building(); choice.me = 5; at.faces = lost; await assert.rejects(app.openArena(null), /503/); at.faces = async () => { }; await app.openArena(null); assert.equal(at.built, 5); assert.equal(at.coached, 5); assert.ok(app.isOpen); });
});
test('the arena is only built again for another match-up', async () => { const { app, at, choice } = await building(); assert.equal(at.times, 0); await app.openArena(null); assert.equal(at.times, 0); choice.op = 2; await app.openArena(null); await app.openArena(null); assert.equal(at.times, 1); });
test('what a new arena draws is made ready before the game starts, and only then', async () => { const { app, at, choice } = await building(); assert.equal(at.compiled, 0, 'the first one is made ready with the page'); await app.openArena(null); assert.equal(at.compiled, 0); choice.op = 2; await app.openArena(null); assert.equal(at.compiled, at.times); choice.op = 1; await app.openArena(null); assert.equal(at.compiled, at.times); });
test('the features the starters have from others are there before the game starts', async () => { const { app, at, choice } = await building(); at.features = null; choice.op = 2; await app.openArena(null); assert.deepEqual(at.features, [0, 1, 2, 3, 4, 100, 101, 102, 103, 104]); });

test('the menu starts the screen shaders and borrowed features once, without waiting for the features', async () => {
  const { app, at } = await building(new Promise(() => {}));
  assert.deepEqual(at.features, [0, 1, 2, 3, 4, 100, 101, 102, 103, 104]);
  assert.equal(at.passes, 1);
  app.squad.features = async () => {};
  await app.openArena(null);
  assert.equal(at.passes, 1);
});

test('a gamepad pause stops the clock on the frame that reads the button', () => {
  const app = program(), step = () => {};
  Object.assign(app, {
    time: 0, mode: 'play', shift: { running: false },
    pace: new Pace({}, { preset: 'high', automatic: true }),
    padMenu: { step }, atmosphere: { step }, reactions: { settle: step, due: step },
    input: { read() { app.mode = 'pause'; } },
    eachStep() { assert.fail('game advanced after the pause'); }
  });
  app.step(1 / 60);
  assert.equal(app.mode, 'pause');
});

test('the menu and practice only need our five, but Play waits for both teams', async () => {
  const { Match } = await import('../../src/app/match.js');
  const { app, at } = await building();
  const roster = t => Array.from({ length: 10 }, (_, i) => ({ look: { head: 10 * t + i } }));
  Object.assign(app.match, { heads: Match.prototype.heads, roster });
  const requests = [], opponent = Promise.withResolvers();
  app.squad.faces.load = async head => { requests.push(head); if (head === 10) await opponent.promise; };
  app.opened = '';
  await app.openArena(null, { onlyMine: true });
  assert.deepEqual(requests, [0, 1, 2, 3, 4]);
  assert.deepEqual(at.features, roster(0).slice(0, 5));
  await app.openArena(null, { onlyMine: true });
  assert.equal(requests.length, 10);
  const play = app.openArena(null);
  await new Promise(r => setImmediate(r));
  assert.equal(at.features.length, 5);
  assert.deepEqual(requests.slice(-5), [10, 11, 12, 13, 14]);
  opponent.resolve();
  await play;
  assert.equal(at.features.length, 10);
});

test('startup asks for the five saved starters before any opponents or reserves', async t => {
  const { TEAMS } = await import('../../src/game/league.js');
  const { logos } = await import('../../src/app/logostore.js');
  const team = TEAMS[2], order = team.roster.map((_, i) => i).reverse();
  const saved = { me: team.id, op: 1, line: { [team.id]: order } };
  globalThis.localStorage = { getItem: k => k === 'opencourt.league' ? JSON.stringify(saved) : null };
  t.after(() => { delete globalThis.localStorage; });
  const heads = [];
  t.mock.method(logos, 'load', async () => {});
  t.mock.method(Squad, 'faceCache', () => ({ load: async head => heads.push(head) }));
  const setup = await App.loadTeams();
  assert.equal(setup.choice.me, team.id);
  assert.deepEqual(heads, order.slice(0, 5).map(i => team.roster[i].look.head));
});
