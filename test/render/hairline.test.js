import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
const { Hairline, windowForHead } = await import('../../src/render/hairline.js');

test('only large, visible heads close to the focus plane need a backdrop', () => {
  const window = (x, y, z, focus = z) => windowForHead(x, y, z, focus, 1200, 1440, 810);
  assert.equal(window(0, 0, -1), null);
  assert.equal(window(0, 0, 6), null);
  assert.equal(window(0, 0, 1.5, 3), null);
  assert.equal(window(-2, 0, 1.5), null);
  const mid = window(0, 0, 1.5);
  assert.equal(mid.cx, 720);
  assert.equal(mid.cy, 405);
  assert.equal(mid.r, 256);
  assert.equal(window(0, 0, 3).r, mid.r / 2);
  const corner = window(-.94, .91, 1.5);
  assert.equal(corner.x0, 0);
  assert.equal(corner.y1, 810);
  assert.ok(corner.x1 < 350 && corner.y0 > 450);
});

test('the closest cut to the focal plane wins even when only its individual strands are drawn', () => {
  const camera = { projectionMatrix: { elements: { 5: 2 } }, matrixWorldInverse: {} };
  const cut = (z, visible, instanceCount) => ({ hair: { visible, geometry: { instanceCount }, matrixWorld: { z } } });
  const players = [cut(-2, false, 16), cut(-1.7, true, 16), cut(-2.1, true, 0)];
  const centre = {
    set() { this.x = this.y = 0; return this; },
    applyMatrix4(m) { if (m.z) this.z = m.z; return this; }
  };
  const find = () => Hairline.prototype.find.call({ players, centre }, camera, 2, 1440, 810);
  assert.equal(find().hair, players[2].hair);
  players[2].hair.visible = false;
  assert.equal(find().hair, players[1].hair);
});

test('the hair sees the same lights and depth, and a failed pass leaves the next camera intact', () => {
  for (const fail of [false, true]) {
    const object = () => ({ layers: { mask: 1 } });
    const hair = object(), strands = object(), key = object(), camera = object();
    hair.visible = true;
    hair.traverse = visit => { visit(hair); visit(strands); };
    const scene = { background: 'arena' }, stage = { scene, camera, lights: { all: [key] } };
    const full = {}, target = () => ({ scissorTest: false, scissor: full });
    const main = target(), half = target(), seen = [];
    const renderer = {
      autoClear: true,
      setRenderTarget(t) { assert.equal(t, main); },
      render() {
        if (!hair.visible) { seen.push('arena'); return; }
        seen.push('hair');
        assert.equal(this.autoClear, false);
        assert.equal(scene.background, null);
        assert.notEqual(camera.layers.mask, 1);
        for (const o of [hair, strands, key]) assert.equal(o.layers.mask, camera.layers.mask);
        if (fail) throw new Error('draw failed');
      }
    };
    const pass = Object.assign(Object.create(Hairline.prototype), {
      rect: { set() { return this; } },
      blur: { uniforms: { uHead: { value: { set() {} } } } },
      patch: { uniforms: { uDepth: {} } },
      centre: { set() { return this; }, applyMatrix4() { return { z: .84 }; } }
    });
    function run(material, to) {
      assert.equal(to.scissorTest, true);
      assert.equal(to.scissor, pass.rect);
      assert.equal(to, material === pass.blur ? half : main);
      seen.push(material === pass.blur ? 'blur' : 'patch');
    }
    const draw = () => pass.draw({ main, half, stage, renderer, run, w: 640, h: 360 },
      { hair, box: windowForHead(0, 0, 1, 1, 500, 640, 360), z: 1 });
    if (fail) assert.throws(draw, /draw failed/);
    else draw();
    assert.deepEqual(seen, ['arena', 'blur', 'patch', 'hair']);
    for (const o of [camera, hair, strands, key]) assert.equal(o.layers.mask, 1);
    assert.ok(renderer.autoClear && hair.visible && !main.scissorTest && !half.scissorTest);
    assert.equal(main.scissor, full);
    assert.equal(half.scissor, full);
    assert.equal(scene.background, 'arena');
  }
});
