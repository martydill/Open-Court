import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
import { effects, PRESETS } from '../../src/render/quality.js';
const { Stage } = await import('../../src/render/stage.js');

function makeStage() {
  return Object.assign(Object.create(Stage.prototype), {
    skin: { uFace: {}, uCourtFill: {}, uBanks: {} }, court: { uSpot: { value: { w: 0 } } },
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

test('reflections of overhead lights follow quality changes and stay out of practice', () => {
  const stage = makeStage();
  const sheen = (tier, place = null) => {
    stage.place = place;
    stage.sheen = effects(PRESETS[tier], true, true).sheen;
    stage.view({ p: { distanceTo: () => 1, y: 2 }, t: { x: 0, z: 0 }, fov: 45 }, 0);
    return stage.skin.uBanks.value;
  };
  const high = sheen('high'), medium = sheen('medium');
  assert.ok(high > medium && medium > 0);
  assert.equal(sheen('low'), 0);
  assert.equal(sheen('high', { open: false }), 0);
  assert.equal(sheen('high', { open: true }), 0);
  assert.equal(sheen('high'), high);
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

const { Lights } = await import('../../src/render/lights.js');
const { placeOf } = await import('../../src/venue/practice/places.js');

// The Node stand-in has vectors but no WebGL light or shadow camera.
function rig() {
  const make = () => ({
    color: { set(hex) { this.hex = hex; } },
    userData: { o: { set(...v) { this.xyz = v; } } },
    shadow: { camera: { near: 1, far: 34, updateProjectionMatrix() {} } }
  });
  return Object.assign(Object.create(Lights.prototype), {
    key: make(), back: make(), fill: make(), fine: false, colour() {}
  });
}

test('the shadow spread in metres survives a zoom, a gym visit and a return to the arena', () => {
  const lights = rig(), shadow = lights.key.shadow;
  const spread = () => shadow.radius * (shadow.camera.right - shadow.camera.left) / 33;
  lights.setUp(null);
  const wide = spread(), full = lights.fill.intensity;
  const sideline = lights.fill.userData.o.xyz;
  assert.ok(shadow.intensity < 1 && shadow.intensity > lights.back.shadow.intensity);
  lights.focus(1);
  assert.ok(Math.abs(spread() - wide) < 1e-8);
  lights.setUp(placeOf('gym'));
  assert.ok(spread() < wide);
  assert.equal(shadow.intensity, 1);
  assert.deepEqual(lights.fill.userData.o.xyz, [-5, 9, -10]);
  lights.setUp(null);
  lights.focus(6);
  assert.equal(spread(), wide);
  assert.deepEqual(lights.fill.userData.o.xyz, sideline);
  assert.equal(lights.fill.intensity, full);
});

test('after the introduction the house lights return to match levels', () => {
  const lights = rig();
  lights.setUp(null);
  lights.rim = () => [1, 1, 1];
  const stage = makeStage();
  stage.lights = lights;
  stage.scene = {};
  stage.skin.uRim = { value: { set() {} } };
  stage.arena.crowdU = { uDim: {} };
  const fill = lights.fill.intensity;
  stage.house(0);
  const crowd = stage.arena.crowdU.uDim.value;
  assert.ok(crowd > 0 && crowd < 1);
  stage.house(1);
  assert.ok(lights.fill.intensity < fill && stage.arena.crowdU.uDim.value < crowd);
  stage.house(0);
  assert.equal(lights.fill.intensity, fill);
  assert.equal(stage.arena.crowdU.uDim.value, crowd);
});

test('returning from practice restores the same lighting as the opening tip', () => {
  const stage = makeStage(), gym = placeOf('gym');
  stage.lights = rig();
  stage.lights.rim = k => [k, k, k];
  stage.scene = {};
  stage.camera = { updateProjectionMatrix() {} };
  stage.arena.crowdU = { uDim: {} };
  stage.site = { place: gym };
  stage.siteEnv = stage.env = {};
  stage.swap = site => { stage.place = site && site.place; };
  Object.assign(stage.court, { uArena: {}, uLedOn: {}, uReach: { value: {} }, uReflOn: {} });
  stage.skin.uGive = {};
  stage.skin.uRim = { value: { set(...rgb) { this.rgb = rgb; } } };
  const levels = () => [stage.scene.environmentIntensity, stage.skin.uRim.value.rgb,
    stage.lights.fill.intensity, stage.arena.crowdU.uDim.value, stage.court.uSpot.value.w];
  stage.lights.setUp(null);
  stage.house(0);
  const tip = levels();
  stage.house(.8);
  stage.enter(gym.id);
  assert.equal(stage.scene.environmentIntensity, gym.env);
  stage.enter();
  assert.deepEqual(levels(), tip);
});

test('broadcast meters successive live frames and starts fresh after a replay or a change of venue', async () => {
  const { Picture } = await import('../../src/render/picture.js');
  const meter = { uniforms: { tLast: {}, uDt: {} } }, grade = { tMeter: {}, uBroadcast: {}, uExp: {} };
  const half = { texture: 'scene' }, readings = [];
  const picture = Object.assign(Object.create(Picture.prototype), {
    mat: { meter, final: { uniforms: grade } }, half, down: [{ texture: 'blur' }], bloom: 0,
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

test('key and backlight keep different shadow widths at both zoom levels and leave the gym unchanged', () => {
  const lights = rig();
  lights.setUp(null);
  const spread = l => l.shadow.radius * (l.shadow.camera.right - l.shadow.camera.left) / 33;
  const widths = () => [spread(lights.key), spread(lights.back)];
  const full = widths();
  assert.ok(full[0] > 0 && full[1] > full[0]);
  assert.ok(lights.key.intensity > lights.back.intensity && lights.back.intensity > lights.fill.intensity);
  const floor = [lights.key, lights.back, lights.fill].reduce((sum, l) => {
    const xyz = l.userData.o.xyz;
    return sum + l.intensity * xyz[1] / Math.hypot(...xyz);
  }, 0);
  assert.ok(floor > 10 && floor < 12);
  lights.focus(1);
  widths().forEach((w, i) => assert.ok(Math.abs(w - full[i]) < 1e-8));
  lights.setUp(placeOf('gym'));
  assert.deepEqual(lights.key.userData.o.xyz, [5, 14, -3.7]);
  assert.deepEqual(lights.back.userData.o.xyz, [-5, 13.6, 3.7]);
  assert.equal(spread(lights.key), spread(lights.back));
  lights.focus(5);
  lights.setUp(null);
  assert.deepEqual(widths(), full);
});
