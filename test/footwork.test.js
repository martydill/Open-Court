// Pushing off: the step a man takes to change his way or to set off, and that neither it nor his stride changes a game.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { TEAMS } from '../src/game/league.js';
import { DT, game, lib } from './helpers.js';
import { REPLAYS } from './replay.js';

const L = lib(), LIST = catalogue(L), ball = (r, k) => { const i = L.C[(k ? 'R' : 'L') + ' Toe0'] * 3; return [r.P[i], r.P[i + 1], r.P[i + 2]]; };
// one of the viewer's animations, as a list of what he does in each frame
function watch(id, man = TEAMS[0].roster[0], mirror = false) {
  const t = new Take(L, man, LIST.find(i => i.id === id), mirror), all = []; record(t, () => { const { p } = t, q = p.cut2, c = L.C.Spine2 * 3, h = L.C.Pelvis * 3, P = p.rig.P; all.push({ t: t.t, n: q ? q.n : 0, in: !!q && q.t <= q.off, down: !!q && q.t > q.on + DT && q.t < q.off - DT, k: q && q.k, stay: q && q.stay, way: q && [q.ax, q.az], foot: q && ball(p.rig, q.k), hip: [P[h], P[h + 2]], chest: [P[c], P[c + 2]] }); }); return all.filter(f => f.t > .45);
}
describe('pushing off', () => {
  for (const id of ['start', 'cut', 'cut-sharp', 'about', 'slide-back']) for (const mirror of [false, true]) test(`${id}${mirror ? ', the other way' : ''}: one foot stays where it is and he goes off it`, () => {
    const all = watch(id, undefined, mirror), down = all.filter(f => f.down); assert.ok(down.length > 4, `${down.length} frames`); assert.equal(new Set(down.map(f => f.n)).size, 1, 'one step, not several');
    if (id === 'slide-back') assert.equal(down[0].stay, false, 'the shuffle became a standing start');
    const [a] = down, moved = Math.max(...down.map(f => Math.hypot(f.foot[0] - a.foot[0], f.foot[2] - a.foot[2]))); assert.ok(moved < .06, `it slides ${moved.toFixed(3)} m`);
    const l = down.at(-1), out = (l.hip[0] - l.foot[0]) * l.way[0] + (l.hip[1] - l.foot[2]) * l.way[1]; assert.ok(out > (a.stay ? .08 : .2) /* less off the foot he stood on, which begins under him */, `his hips are only ${out.toFixed(2)} m on from it`);
    const tip = (l.chest[0] - l.hip[0]) * l.way[0] + (l.chest[1] - l.hip[1]) * l.way[1]; assert.ok(tip > .03, `he leans ${tip.toFixed(3)} m the way he is going`);
  });
  test('to cut to his left he pushes off his right foot, and the other way about', () => { const k = m => watch('cut', undefined, m).find(f => f.down).k; assert.deepEqual([k(false), k(true)].sort(), [0, 1]); assert.equal(k(!!TEAMS[0].roster[0].left), 1); });
  test('running straight on he takes no such step', () => { for (const id of ['jog', 'sprint', 'back']) assert.ok(watch(id).every(f => !f.in), id); });
});
describe('his legs change no game', () => {
  const same = (name, change) => test(name, () => { for (const k in REPLAYS) { const r = REPLAYS[k], [a, b] = [0, 1].map(() => ({ G: game(r.opts), act: r.play && r.play() })); change(b.G);
    for (let i = 1; i < 40 / DT && !a.G.over; i++) { for (const x of [a, b]) { if (x.act) x.act(x.G, i); x.G.step(DT); x.G.ev.length = 0; } for (const p of a.G.p) { const q = b.G.p[p.id]; assert.ok(p.x === q.x && p.z === q.z, `${k}: ${p.name} is elsewhere after ${(i * DT).toFixed(1)} s`); } } } });
  same('another foot first', G => { for (const p of G.p) p.rig.phase = (p.rig.phase + .31) % 1; });
  same('no pushing off', G => { G.posing.footwork.step = f => { f.push = f.tip = 0; }; });
});
