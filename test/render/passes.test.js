import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
const { Gloss } = await import('../../src/render/gloss.js');
const { Picture } = await import('../../src/render/picture.js');
const { Steady } = await import('../../src/render/steady.js');
const { Motion } = await import('../../src/render/motion.js');
const { Smear } = await import('../../src/render/smear.js');

const target = () => ({ texture: {}, width: 320, height: 180 });
const material = (...keys) => ({ uniforms: Object.fromEntries(keys.map(key => [key, { value: null }])) });

test('resizing with the mirror off leaves its depth unbound until the next reflection', () => {
  const surface = () => ({
    scissor: { set() {} },
    setSize(width, height) { Object.assign(this, { width, height }); }
  });
  const sharp = surface();
  sharp.depthTexture = {};
  const gloss = Object.assign(Object.create(Gloss.prototype), {
    sharp, soft: surface(), half: surface(), depth: { value: null }
  });
  for (const [width, live] of [[472, true], [142, false], [268, true], [142, false], [472, true]]) {
    gloss.resize(width, Math.round(width * .56), width < 472);
    assert.equal(gloss.depth.value, null);
    if (live) {
      gloss.frame([0, 0, 1, 1]);
      assert.equal(gloss.depth.value, sharp.depthTexture);
    }
  }
});

test('flat passes overwrite the target without clearing and leave scene clears alone', () => {
  const renderer = {
    setRenderTarget() {},
    render() { assert.equal(this.autoClear, false); }
  };
  const picture = Object.assign(Object.create(Picture.prototype), { renderer, quad: {} });
  const draw = () => picture.pass({ uniforms: { px: { value: { set() {} } } } }, target(), 640, 360);
  for (const clear of [true, false]) {
    renderer.autoClear = clear;
    draw();
    assert.equal(renderer.autoClear, clear);
  }
  renderer.autoClear = true;
  renderer.render = () => { throw new Error('failed pass'); };
  assert.throws(draw, /failed pass/);
  assert.equal(renderer.autoClear, true);
});

test('shallow focus reuses the half-size targets only after bloom finishes', () => {
  const mat = {
    shrink: material(), blur: material(), fill: material(), final: material('uBroadcast'),
    glowDown: material('tC', 'uFirst'), glowUp: material('tC', 'tB', 'uMix')
  };
  const picture = Object.assign(Object.create(Picture.prototype), {
    mat, w: 641, h: 361, half: target(),
    down: Array.from({ length: 6 }, target), up: Array.from({ length: 5 }, target)
  });
  for (const bloom of [3, 4, 6]) {
    picture.bloom = bloom;
    const passes = [];
    picture.pass = (m, to) => {
      if (to) for (const u of Object.values(m.uniforms)) assert.notEqual(u.value, to.texture);
      passes.push([m, to]);
    };
    picture.finish(true, false, 1);
    const [glow, blur, fill, final] = passes.slice(-4);
    assert.equal(glow[0], mat.glowUp);
    assert.equal(glow[1], picture.up[0]);
    assert.equal(glow[0].uniforms.tB.value, picture.down[0].texture);
    assert.equal(blur[0], mat.blur);
    assert.equal(blur[1], picture.down[0]);
    assert.equal(fill[0], mat.fill);
    assert.equal(fill[1], picture.half);
    assert.equal(final[0], mat.final);
    passes.length = 0;
    picture.finish(false, false, 2);
    assert.equal(passes[0][1], picture.half);
    assert.ok(passes.slice(1).every(([, to]) => to !== picture.half));
  }
});

test('motion blur can overwrite old history while the next frame reads the unblurred image', () => {
  const mat = {
    steady: material('tH', 'uFresh', 'uBack'), fast: material(),
    fastest: material('tC'), smear: material('tC', 'tF', 'uOpen')
  };
  mat.steady.uniforms.uBack.value = { multiplyMatrices() { return this; }, premultiply() {} };
  const steady = Object.assign(Object.create(Steady.prototype), {
    motion: { draw() {} }, kept: [target(), target()], mat: mat.steady, fresh: true
  });
  const blur = new Smear(target, mat);
  let last = steady.kept[0].texture;
  for (const time of [1, 1.01, 1.02, 1.02, 1.03]) {
    const pass = (m, to) => {
      if (m === mat.steady) {
        assert.equal(m.uniforms.tH.value, last);
        assert.notEqual(to.texture, last);
      }
      if (m === mat.smear) {
        assert.equal(to.texture, last);
        assert.notEqual(m.uniforms.tC.value, last);
      }
    };
    const seen = steady.blend(null, {}, pass);
    const skip = time === blur.time || time === 1;
    const shown = blur.draw(pass, seen, steady.spare, time, 641, 361);
    assert.equal(shown, skip ? seen : last);
    last = seen;
  }
});

test('a cut keeps the new pose for the next frame without drawing motion', () => {
  const mesh = {}, hair = { instanceCount: 6 }, poses = [], camera = { value: { copy() {} } };
  let position = 1;
  const twin = {
    of: mesh, hair: true, known: true, mesh: { visible: true, geometry: hair },
    follow() {}, remember() { poses.push(position); }
  };
  const motion = Object.assign(Object.create(Motion.prototype), {
    twins: new Map([[mesh, twin]]), hair: [], shared: { uNow: camera, uOld: camera },
    cast() { this.include(mesh, 'hair'); }
  });
  motion.draw(null, null, null, null, null, true);
  assert.deepEqual(poses, [1]);
  position = 2;
  const renderer = {
    setRenderTarget() {},
    render() { assert.deepEqual(poses, [1]); assert.equal(hair.instanceCount, 1); }
  };
  motion.draw(renderer, null, null, null, null, false);
  assert.deepEqual(poses, [1, 2]);
  assert.equal(hair.instanceCount, 6);
  renderer.render = () => { throw new Error('failed motion'); };
  assert.throws(() => motion.draw(renderer, null, null, null, null, false), /failed motion/);
  assert.equal(hair.instanceCount, 6);
});

test('a cut skips all three blur passes and starts the next shutter interval', () => {
  const mat = { fast: material(), fastest: material('tC'), smear: material('tC', 'tF', 'uOpen') };
  const blur = new Smear(target, mat), frame = {}, out = target();
  assert.equal(blur.draw(assert.fail, frame, out, .02, 641, 361, true), frame);
  assert.equal(blur.draw(() => {}, frame, out, .04, 641, 361, false), out.texture);
  assert.equal(mat.smear.uniforms.uOpen.value, .5);
});

function scenePicture() {
  const screen = () => ({ feed: { value: null }, aspect: { value: 0 } });
  const stage = { arena: { screen: screen() }, scene: {}, camera: {}, lights: { takeTurns() {} }, baskets: { thread() {} } };
  const mat = { final: material('uT', 'uDof', 'uShade', 'tC'), steady: material('uShade'), shrink: material('uShade', 'tC') };
  const expected = [];
  const renderer = { info: { reset() {} }, shadowMap: {}, setRenderTarget() {},
    render() { expected.push(stage.arena.screen.feed.value); } };
  const picture = Object.assign(Object.create(Picture.prototype), {
    renderer, stage, mat, main: target(), half: target(), level: 4, w: 640, h: 360,
    lens: { uFocus: {}, uAper: {}, uFar: {} },
    back: { uBg: {}, uIV: { value: { multiplyMatrices() {} } } },
    reflect() { return null; },
    finish() {
      assert.equal(stage.arena.screen.feed.value, null);
      assert.equal(stage.arena.screen.aspect.value, 0);
    }
  });
  return { picture, stage, renderer, expected, screen };
}

test('phone Broadcast skips the depth resolve and restores it whenever a pass needs depth', () => {
  const { picture, stage, renderer } = scenePicture();
  const depths = [];
  renderer.render = () => depths.push(picture.main.resolveDepthBuffer);
  picture.level = 2;
  picture.phone = true;
  picture.shade = { draw() {} };
  picture.steady = { shift() {}, blend() {} };
  picture.reducedMotion = true;
  stage.camera.updateProjectionMatrix = () => {};
  const frame = (broadcast = true, dof = 0) => picture.draw({ fov: 42, ap: 0, dof, broadcast }, 1, null);
  frame();
  frame(false); // arena blur
  frame();
  frame(false, 1); // shallow focus
  stage.inGym = true;
  frame(false);
  picture.phone = false;
  frame(); // contact shading
  picture.level = 5;
  picture.ultra = true;
  frame(); // temporal antialiasing needs depth even without contact shading
  picture.ultra = false;
  frame();
  assert.deepEqual(depths, [false, true, false, true, false, true, true, false]);
});

test('the live board borrows only the previous arena frame and releases it before post-processing', () => {
  const { picture, stage, renderer, expected, screen } = scenePicture();
  const frame = (live = true, dof = 0) => picture.draw({ fov: 42, ap: 0, dof }, 1, null, live);
  const texture = picture.half.texture;
  frame(); frame(); frame(false); frame(); frame(); frame(true, 1); frame(); frame();
  stage.arena.screen = screen();
  frame();
  picture.w = 280;
  frame();
  assert.deepEqual(expected, [null, texture, null, null, texture, null, null, texture, null, null]);
  picture.w = 640;
  frame();
  renderer.render = () => { throw new Error('interrupted frame'); };
  assert.throws(frame, /interrupted/);
  assert.equal(stage.arena.screen.feed.value, null);
});
