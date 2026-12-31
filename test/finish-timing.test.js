// Time the ball and the shoes in recorded poses, including the blend out
// of the action. The same player takes each shot so his tempo is constant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP, Take, catalogue, record } from '../src/debug/takes.js';
import { TEAMS } from '../src/game/league.js';
import { lib } from './helpers.js';

const L = lib(), items = catalogue(L), guard = TEAMS[0].roster[0];

function watch(id, mirror) {
  const take = new Take(L, guard, items.find(item => item.id === id), mirror);
  const frames = record(take, () => {
    const { act, rig } = take.p;
    return {
      active: !!act, released: act?.done,
      sole: Math.min(rig.sole('L'), rig.sole('R')),
      hips: rig.bone('Pelvis', [0, 0, 0])[1]
    };
  });
  const start = frames.findIndex(f => f.active), release = frames.findIndex(f => f.released);
  assert.ok(start >= 0 && release > start, id + ' releases the ball');
  const delay = release - start;
  if (id === 'free') {
    assert.ok(frames.every(f => f.sole < .055));
    return { delay };
  }
  const lift = frames.findLastIndex((f, i) => i < release && f.sole <= .055) + 1;
  const down = frames.findIndex((f, i) => i >= release && f.sole <= .055);
  const contact = frames.findIndex((f, i) => i >= release && f.sole <= .01);
  assert.ok(lift > 0 && lift < release && down > release && contact >= down, id + ' releases in flight');
  const hips = frames.slice(contact, contact + 19).map(f => f.hips), low = Math.min(...hips);
  return { delay, flight: down - lift, descent: (contact - release) * STEP, drop: hips[0] - low, load: hips.indexOf(low) };
}

for (const mirror of [false, true]) {
  test('release follows the type of shot, mirror ' + mirror, () => {
    const times = ['quick', 'pullup', 'jumper', 'fade', 'hook', 'free'].map(id => watch(id, mirror).delay);
    for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1], times.join(', '));
  });

  test('layup footwork gives each finish time in the air, mirror ' + mirror, () => {
    const times = ['power', 'float', 'scoop', 'layup', 'clutch'].map(id => watch(id, mirror).flight);
    for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1], times.join(', '));
  });

  test('a running dunk drops promptly while a two-foot plant absorbs more, mirror ' + mirror, () => {
    const run = watch('dunk-two', mirror), plant = watch('dunk-plant-two', mirror), hang = watch('hang-two', mirror);
    assert.equal(run.delay, hang.delay, 'the grip only affects the descent');
    assert.ok(run.descent >= .30 && run.descent <= .45);
    assert.ok(hang.descent > run.descent + 1);
    assert.ok(plant.drop > run.drop + .02 && plant.load > run.load);
  });
}
