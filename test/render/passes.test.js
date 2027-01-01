import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
const { Picture } = await import('../../src/render/picture.js');
const { Steady } = await import('../../src/render/steady.js');
const { Smear } = await import('../../src/render/smear.js');

const target = () => ({ texture: {}, width: 320, height: 180 });
const material = (...keys) => ({ uniforms: Object.fromEntries(keys.map(key => [key, { value: null }])) });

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
