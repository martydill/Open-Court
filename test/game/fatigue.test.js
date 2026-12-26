// Energy, substitutions and the computer's rotation.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { game, empty, put, events, DT } from '../helpers.js';

const rate = (p, a) => { p.a = { ...p.a, ...a }; };
const tire = (G, p, v, sec) => { p.vx = v; p.vz = 0; for (let i = 0; i < sec / DT; i++) G.fatigue.step(p, DT); return p.en; };

describe('energy', () => {
  test('sprinting drains it, standing brings it back, walking more slowly', () => { const G = empty(), p = G.p[1]; const e = tire(G, p, 6, 5); assert.ok(e < .8); const w = tire(G, p, 3, 1) - e; const s = tire(G, p, 0, 1) - e - w; assert.ok(s > w && w > 0); });
  test('running with the ball is harder', () => { const G = empty(); G.ball.own = G.p[1]; const own = tire(G, G.p[1], 6, 5); G.ball.own = null; G.p[1].en = G.p[1].cap = 1; assert.ok(own < tire(G, G.p[1], 6, 5)); });
  test('stays between nothing and a ceiling that sinks over the game, but never below .55', () => { const G = empty(), p = G.p[1]; assert.equal(tire(G, p, 7, 60), 0); assert.ok(p.cap < 1); tire(G, p, 7, 400); assert.equal(p.cap, .55); tire(G, p, 0, 60); assert.equal(p.en, .55); });
  test('endurance slows the drain and speeds recovery', () => { const f = end => { const G = empty(), p = G.p[1]; rate(p, { end }); const d = 1 - tire(G, p, 6, 3), low = p.en = .3; return [d, tire(G, p, 0, 2) - low]; }; const a = f(90), b = f(50); assert.ok(a[0] < b[0] && a[1] > b[1]); });
  test('a winded player cannot sprint until he has recovered well past the limit', () => { const G = empty(), p = G.p[1]; p.en = .15; tire(G, p, 0, DT); assert.equal(p.wind, true); p.en = .3; tire(G, p, 0, DT); assert.equal(p.wind, true); p.en = .4; tire(G, p, 0, DT); assert.equal(p.wind, false); });
  test('tired is 0 when fresh and 1 when spent', () => { const G = empty(), p = G.p[0]; assert.equal(G.fatigue.tired(p), 0); p.en = .5; assert.equal(G.fatigue.tired(p), 0); p.en = .05; assert.equal(G.fatigue.tired(p), 1); });
  test('spend never goes below zero', () => { const G = empty(), p = G.p[0]; G.fatigue.spend(p, .1); assert.ok(p.en < 1 && p.en > .8); G.fatigue.spend(p, 5); assert.equal(p.en, 0); });
  test('can be switched off', () => { const G = empty({ fat: false }), p = G.p[0]; tire(G, p, 7, 10); G.fatigue.spend(p, .5); assert.equal(p.en, 1); p.en = 0; assert.equal(G.fatigue.tired(p), 0); });
  test('tired players are slower', () => { const f = en => { const G = empty({ user: true }), p = G.p[0]; G.controls.stick = { x: 1, z: 0, sprint: true }; p.wind = false; for (let i = 0; i < 90; i++) { p.en = en; p.x = 0; G.movement.step(p, DT); } return p.vx; }; assert.ok(f(.2) < f(1) * .95); });
});

describe('substitutions', () => {
  const sub = G => G.bench.pool[0][7];
  test('swap the man in the slot and tell the renderer', () => { const G = empty(), p = G.p[2], pl = sub(G), out = p.pl; p.en = .4; p.cap = .9; assert.equal(G.bench.bring(p, pl), true); assert.equal(p.key, pl.key); assert.equal(p.a, pl.a); assert.equal(p.s, pl.s); assert.equal(p.rig.s, pl.s); assert.equal(p.en, 1); assert.equal(p.role, 2); assert.deepEqual(events(G, 'sub'), [{ n: 'sub', i: 2 }]); assert.equal(G.bench.energy(out), .4); assert.equal(G.bench.on(out), undefined); assert.equal(G.bench.on(pl), p); });
  test('refuse someone who is already playing', () => { const G = empty(); assert.equal(G.bench.bring(G.p[2], G.p[3].pl), false); assert.equal(G.bench.bring(G.p[2], G.p[2].pl), false); assert.equal(G.ev.length, 0); });
  test('the box score follows the player, not the slot', () => { const G = empty(), p = G.p[2], out = p.pl; p.st.pts = 9; G.bench.bring(p, sub(G)); assert.equal(p.st.pts, 0); p.st.pts = 2; G.bench.bring(p, out); assert.equal(p.st.pts, 9); assert.equal(G.bench.box[sub(G).key].pts, 2); });
  test('the bench recovers and players on the floor do not', () => { const G = empty(), p = G.p[2], out = p.pl; p.en = .3; p.cap = .5; G.bench.bring(p, sub(G)); G.bench.fuel[p.key] = { en: .1, cap: .1 }; for (let i = 0; i < 600; i++) G.bench.rest(DT); assert.ok(G.bench.energy(out) > .55 && G.bench.fuel[out.key].cap > .5); assert.equal(G.bench.fuel[p.key].en, .1); assert.ok(G.bench.fuel[out.key].en <= G.bench.fuel[out.key].cap); });
});

describe('the computer rotation', () => {
  const keys = (G, t) => G.team(t).map(p => p.key);
  test('rests a tired starter for a reserve at his position', () => { const G = empty(), p = G.p[7]; p.en = .3; G.bench.rotate(false); assert.equal(p.key, '15-7'); assert.equal(p.pl.pos, 2); assert.equal(events(G, 'sub').length, 1); });
  test('two at a time in ordinary stoppages, up to three at a break', () => { const f = brk => { const G = empty(); G.per = 2; G.team(1).forEach(p => { p.en = .3; p.e0 = .3; }); G.bench.rotate(brk); return keys(G, 1).filter((k, i) => k !== `15-${i}`).length; }; assert.equal(f(false), 2); assert.equal(f(true), 3); });
  test('leaves fresh players alone', () => { const G = empty(); G.bench.rotate(false); assert.equal(events(G, 'sub').length, 0); });
  test('a rested starter comes back', () => { const G = empty(), p = G.p[7], own = p.pl; p.en = .3; G.bench.rotate(false); const f = G.bench.fuel[own.key]; f.en = .9; G.bench.rotate(false); assert.notEqual(p.key, own.key, 'too soon'); G.bench.played += 61; f.en = .8; G.bench.rotate(false); assert.notEqual(p.key, own.key, 'too tired'); f.en = .9; G.bench.rotate(false); assert.equal(p.key, own.key); });
  test('the starters finish the game, however tired', () => { const G = empty(), p = G.p[7]; p.en = .3; G.bench.rotate(false); G.clock = 20; G.bench.rotate(false); assert.equal(p.key, '15-2'); p.en = .1; G.bench.rotate(false); assert.equal(p.key, '15-2'); });
  test("never touches the user's team unless asked to", () => { for (const [auto, k] of [[false, '0-2'], [true, '0-7']]) { const G = empty({ user: true, auto }); G.p[2].en = .3; G.bench.rotate(false); assert.equal(G.p[2].key, k); } });
  // a game in which everybody has been on for `share` of it
  const worn = (share, o) => { const G = empty({ len: 600, ...o }); G.bench.played = G.o.len * share; G.clock = G.o.len * (1 - share); return G; }, resting = (G, t) => G.bench.starters[t].filter(pl => !G.bench.on(pl)).length;
  test('starters who have been on for a while are rested though they are not tired, the least enduring first', () => { const G = worn(.2), end = G.bench.starters[1].map(pl => pl.a.end).sort((a, b) => a - b); G.bench.rotate(false); assert.equal(resting(G, 1), 2); const off = G.bench.starters[1].filter(pl => !G.bench.on(pl)).map(pl => pl.a.end).sort((a, b) => a - b); assert.deepEqual(off, end.slice(0, 2)); const H = worn(.1); H.bench.rotate(false); assert.equal(resting(H, 1), 0); });
  test('in a short game they stay on for longer', () => { for (const [sec, n] of [[60, 0], [82, 2]]) { const G = worn(sec / 180, { len: 180 }); G.bench.rotate(false); assert.equal(resting(G, 1), n); } });
  test('two starters always stay on', () => { const G = worn(.2); for (let i = 0; i < 6; i++) G.bench.rotate(i % 2 === 0); assert.equal(resting(G, 1), 3); });
  test('nobody is sent for a rest just before the finish, or with fatigue off', () => { for (const G of [worn(.85), worn(.4, { fat: false })]) { if (G.o.fat) for (const p of G.p) G.bench.since[p.key] = G.o.len * .67; G.bench.rotate(false); assert.equal(resting(G, 1), 0); } });
  test('whoever is told to go in is not sent back because another man falls due', () => { const G = worn(.2), a = G.bench.due(1).map(p => p.key); G.bench.since[G.p[5].key] = G.o.len * .02; G.bench.since[G.p[8].key] = G.o.len * .02; const b = G.bench.due(1).map(p => p.key); G.bench.played += G.o.len * .02; assert.equal(a.length, 2); assert.deepEqual(G.bench.due(1).map(p => p.key), b); });
  test('in a short game some of the starters get a rest, without much coming and going, and the starters finish it', () => { const G = game({ seed: 3, len: 180 }), sat = new Set(); let late = 0, n = 0, t = 0, subs = 0; for (; !G.over && t < 900; t += DT) { G.step(DT); subs += events(G, 'sub').length; G.ev.length = 0; for (const l of G.bench.starters) for (const pl of l) if (!G.bench.on(pl)) sat.add(pl.key); if (G.clock < 10 && G.per === 4) { n++; late += G.p.filter(p => G.bench.starters[p.team].some(pl => pl.key === p.key)).length; } } assert.ok(sat.size >= 4, `${sat.size} rested`); assert.ok(subs <= 20, `${subs} changes`); assert.ok(late / n > 9, `${late / n} at the end`); });
  test('overtime belongs to the starters', () => { const G = worn(.2); G.bench.rotate(false); assert.equal(resting(G, 1), 2); G.per = 5; G.clock = 60; G.bench.rotate(false); assert.equal(resting(G, 1), 0); G.bench.played += G.o.len; G.bench.rotate(false); assert.equal(resting(G, 1), 0); });
  test('nobody is ever on the floor twice', () => { const G = empty(); for (let i = 0; i < 60; i++) { G.p.forEach((p, j) => { p.en = ((i * 7 + j * 3) % 10) / 10; p.e0 = p.en; }); for (const k in G.bench.fuel) G.bench.fuel[k].en = ((i * 3 + k.length) % 10) / 10; G.per = 1 + i % 4; G.bench.rotate(i % 3 === 0); assert.equal(new Set(G.p.map(p => p.key)).size, 10); for (const p of G.p) assert.ok(G.bench.pool[p.team].includes(p.pl)); } });
});
