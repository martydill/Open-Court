// The captured steps between standing and running, and how men stand while they wait: that his feet stay where they land, and that a game plays out the same with or without them.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { STEPS, stepName } from '../src/animation/steps.js';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { DT, game, lib } from './helpers.js';

const L = lib(), LIST = catalogue(L), take = (id, mirror = false) => new Take(L, TEAMS[0].roster[0], LIST.find(i => i.id === id), mirror);
// which steps he is in, one after the other, and how far his planted feet slide for each metre he covers in them
function watch(id, mirror) {
  const names = []; let slid = 0, gone = 0, was = null; const t = take(id, mirror), { rig: r } = t.p, floor = L.H['L Toe0'][1] * r.s;
  record(t, () => { const { fw } = t.p, now = { x: t.p.x, z: t.p.z, f: ['L Toe0', 'R Toe0'].map(b => r.bone(b, [0, 0, 0])) }; if (fw) { if (names.at(-1) !== fw.name) names.push(fw.name); if (was) { gone += Math.hypot(now.x - was.x, now.z - was.z); now.f.forEach((v, k) => { if (v[1] < floor + .02 && was.f[k][1] < floor + .02) slid += Math.hypot(v[0] - was.f[k][0], v[2] - was.f[k][2]); }); } } was = now; }); return { names, slid, gone };
}

describe('the table of steps', () => {
  test('each is a clip with a mirror image, a moment when he stands still, and feet that are known to be down or not', () => { for (const k of Object.keys(STEPS)) for (const side of [1, -1]) { const c = L.clips[stepName(k, side)]; assert.ok(c, k); assert.ok(c.ev.still >= 0 && c.ev.still < .1, k); assert.equal(c.down.length, 2); for (const [a, b] of c.down.flat()) assert.ok(a >= 0 && a < b && b <= c.dur + .02, `${k} ${a} ${b}`); } });
  test('a mirror image has the other foot on the floor', () => { for (const k of Object.keys(STEPS)) assert.deepEqual(L.clips[k].down, [...L.clips[k + '~'].down].reverse()); });
  test('a start goes on in a stride there is, before the clip is over', () => { for (const [k, S] of Object.entries(STEPS)) if (S.out) { assert.ok(L.clips[S.out[1]].loop, k); assert.ok(S.out[0] < L.clips[k].dur, k); } });
  test('it goes the way it says', () => { for (const [k, S] of Object.entries(STEPS)) if (S.out && !S.legs) { const c = L.clips[k], a = [...L.root(k, 0, [0, 0, 0])], b = L.root(k, c.dur, [0, 0, 0]); assert.ok((b[0] - a[0]) * S.to > .8, `${k} goes ${b[0] - a[0]}`); assert.ok(Math.abs(b[2] - a[2]) < .2, k); } });
});

describe('getting going', () => {
  for (const mirror of [false, true]) {
    test(`off into a run, his feet stay where they land${mirror ? ', mirrored' : ''}`, () => { const { names, slid, gone } = watch('start', mirror); assert.equal(names.length, 1); assert.ok(['go', 'low'].includes(names[0].replace('~', '')), names[0]); assert.ok(gone > 1, `${gone} m`); assert.ok(slid < gone * .12, `${slid} m in ${gone}`); });
    test(`off into a slide, he pushes with the foot he leaves behind${mirror ? ', mirrored' : ''}`, () => { const { names, slid, gone } = watch('slide', mirror); assert.equal(names[0], stepName('shove', mirror ? 1 : -1)); assert.ok(slid < gone * .25, `${slid} m in ${gone}`); });
  }
  test('he sits down and goes back when he turns a slide round', () => { assert.deepEqual(watch('slide-back').names, ['shove', 'swing']); assert.deepEqual(watch('slide-back', true).names, ['shove~', 'swing~']); });
  test('he settles after a hard stop, either way', () => { assert.deepEqual(watch('stop').names.map(n => n.replace('~', '')), ['skid']); assert.deepEqual(watch('stop-square').names.map(n => n.replace('~', '')), ['pull']); });
});

describe('in a game', () => {
  const play = (seed, secs, change = () => { }, look = () => { }) => { const G = game({ seed, len: 1200 }); change(G); for (let i = 0; i < secs / DT; i++) { G.step(DT); G.ev.length = 0; look(G); } return G; };
  test('men take these steps all the time, forwards and sideways', () => { const n = {}, on = new Map(); play(4, 60, undefined, G => { for (const p of G.p) { const k = p.fw && p.fw.k; if (k && on.get(p) !== k) n[k] = (n[k] || 0) + 1; on.set(p, k); } }); assert.ok(n.go > 20, `${n.go} starts`); assert.ok(n.low > 3, `${n.low} out of a crouch`); assert.ok(n.shove > 1, `${n.shove} slides`); });
  test('it plays out the same without them', () => { const end = change => { const G = play(7, 40, change); return JSON.stringify([G.score, G.t, G.ball.x, G.ball.y, G.ball.z, G.p.map(p => [p.x, p.z, p.vx, p.vz, p.yaw])]); }; assert.equal(end(), end(G => { G.posing.footwork.step = () => { }; })); });
  test('nobody stands with his arms hanging while the ball is live', () => { let n = 0; const LIVE = ['offReady', 'help', 'deny', 'loose']; play(4, 40, undefined, G => { for (const p of G.p) if (!p.off && LIVE.includes(p.A.ctx) && !(p.A.g && p.A.g.set)) { n++; assert.ok(/^set/.test(p.A.base), `${p.A.ctx}: ${p.A.base}`); } }); assert.ok(n > 1000, `${n}`); });
});
