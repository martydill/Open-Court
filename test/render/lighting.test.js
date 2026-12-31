import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
const { Stage } = await import('../../src/render/stage.js');

function makeStage() {
  return Object.assign(Object.create(Stage.prototype), {
    skin: { uFace: {}, uCourtFill: {} }, court: { uSpot: { value: { w: 0 } } },
    lights: { focus() {}, aim() {} }, baskets: { clearView() {} }, arena: { sb: {} },
    site: { update() {} }, zc: 0
  });
}

function scene() {
  const stage = makeStage();
  return (distance, dim = 0, place = null, fov = 45) => {
    stage.place = place;
    stage.court.uSpot.value.w = dim;
    stage.view({ p: { distanceTo: () => distance, y: 2 }, t: { x: 0, z: 0 }, fov }, 0);
    return { fill: stage.skin.uCourtFill.value, portrait: stage.skin.uFace.value };
  };
}

test('arena skin fill reaches the lineup after the shared portrait light fades out', () => {
  const view = scene(), play = view(15), lineup = view(5), intro = view(5, .55);
  assert.ok(play.fill > 0 && play.fill < lineup.fill && lineup.fill < intro.fill);
  assert.equal(intro.portrait, 0);
  assert.deepEqual(view(7.5, .55, null, 30), intro); // same framing through a longer lens
  assert.deepEqual(view(15), play);
});

test('dimming the arena increases skin fill without brightening the shared lamp or changing practice lighting', () => {
  const view = scene(), close = view(1), spotlight = view(1, 1);
  assert.ok(spotlight.fill > close.fill && spotlight.fill < 1);
  assert.equal(spotlight.portrait, close.portrait);
  for (const place of [{ open: true }, { open: false }]) assert.equal(view(1, 1, place).fill, 0);
  assert.deepEqual(view(1), close);
});

test('the hanging scoreboard stays visible as the opening camera descends', () => {
  const stage = makeStage();
  const visible = (y, intro) => {
    stage.view({ p: { distanceTo: () => 20, y }, t: { x: 0, z: 0 }, fov: 52 }, 0, intro);
    return stage.arena.sb.visible;
  };
  for (const y of [8.4, 7.6, 7.5, 3.6]) assert.equal(visible(y, true), true);
  assert.equal(visible(8.4, false), false);
  assert.equal(visible(3.6, false), true);
  stage.place = {};
  assert.equal(visible(3.6, true), false);
});

test('broadcast meters successive live frames and starts fresh after a replay or a change of venue', async () => {
  const { Picture } = await import('../../src/render/picture.js');
  const meter = { uniforms: { tLast: {}, uDt: {} } }, grade = { tMeter: {}, uBroadcast: {}, uExp: {} };
  const half = { texture: 'scene' }, readings = [];
  const picture = Object.assign(Object.create(Picture.prototype), {
    mat: { meter, final: { uniforms: grade } }, half, bloom: 0,
    meters: [{ texture: 'a' }, { texture: 'b' }], meterTime: null,
    pass(material, target) {
      if (material === meter) readings.push([meter.uniforms.tLast.value, target.texture, meter.uniforms.uDt.value]);
    }
  });
  picture.finish(false, true, 1);
  assert.deepEqual([grade.uBroadcast.value, grade.tMeter.value], [1, 'b']);
  picture.finish(false, true, 1.125);
  picture.finish(true, false, 2);
  assert.equal(grade.uBroadcast.value, 0);
  picture.finish(false, true, 3);
  picture.exposure = .98;
  picture.finish(false, true, 4);
  assert.equal(grade.uExp.value, .98);
  assert.deepEqual(readings, [['scene', 'b', -1], ['b', 'a', .125], ['scene', 'b', -1], ['scene', 'a', -1]]);
});
