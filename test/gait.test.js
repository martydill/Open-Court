import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gait, travel } from '../src/game/gait.js';
import { TEAMS } from '../src/game/league.js';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { lib } from './helpers.js';

const player = TEAMS[0].roster[0];
const guard = { ...player, pos: 0, lb: 182 }, centre = { ...player, pos: 4, lb: 252 };

function frame(pl, changes = {}, pose = {}) {
  const p = { pl, rig: { phase: .41 }, sd: 1, drp: .5 };
  const s = { round: 0, pitch: 0, shift: 0, twist: 0, seat: 0, sink: 0, bow: 0, ...pose };
  travel({ p, sp: 5, vf: 5, vl: 0, tf: 0, ...changes }, s);
  return s;
}

test('the same build and original name keep their gait across a rename', () => {
  assert.deepEqual(gait(player), gait({ ...player, name: 'Smith', look: { ...player.look, who: [player.first, player.name] } }));
  assert.notDeepEqual(gait(player), gait({ ...player, look: { ...player.look, who: ['Other', 'Player'] } }));
  assert.ok(frame(guard).sink > frame(centre).sink);
  assert.ok(frame(centre).armDrive > frame(guard).armDrive);
  assert.ok(frame(guard, { tf: 1 }).armDrive < frame(guard).armDrive);
  assert.equal(frame(centre, { a: { name: 'block' } }, { touchdown: {} }).touchdown.settle, undefined);
  assert.ok(frame(guard, { tf: 1 }, { touchdown: {} }).touchdown.settle > frame(guard, {}, { touchdown: {} }).touchdown.settle);
});

test('the lead knee takes the weight in either shuffle direction', () => {
  const slide = vl => frame(guard, { def: true, sp: 2.5, vf: 0, vl, near: 2 });
  assert.ok(slide(2.5).shift > .04);
  assert.equal(slide(2.5).shift, -slide(-2.5).shift);
  assert.ok(slide(2.5).seat > 0);
});

test('the dribble follows the bounce clock and yields to a scripted gather', () => {
  const f = { own: true, sp: 1, ball: { st: 'drib' } };
  assert.ok(frame(guard, f).sink > .02);
  assert.equal(frame(guard, { ...f, sp: 6 }).sink, 0);
  assert.equal(frame(guard, { ...f, exit: {} }).sink, 0);
  assert.equal(frame(guard, { ...f, a: { name: 'shot' } }).twist, 0);
});

test('changing only the gait shifts the body but keeps a sharp cut on the same path', () => {
  const L = lib(), item = catalogue(L).find(i => i.id === 'cut-sharp');
  const take = pl => record(new Take(L, pl, item, false), ({ p }) =>
    [p.x, p.z, p.rig.free, p.rig.P[3 * L.C.Pelvis + 1]]);
  const a = take(guard), b = take({ ...guard, pos: 4 });
  // A shot started on any of these frames uses the same release lean.
  assert.deepEqual(a.map(v => v.slice(0, 3)), b.map(v => v.slice(0, 3)));
  assert.ok(Math.max(...a.map((v, i) => Math.abs(v[3] - b[i][3]))) > .01);
});
