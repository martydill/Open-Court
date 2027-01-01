import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Pace, LEVELS, drawSize, shutter, effects, liveReflection, spreadBox } from '../../src/render/quality.js';
const million = ([w, h]) => w * h / 1e6, near = (a, b) => assert.ok(Math.abs(a - b) < .01, `${a} is not ${b}`), ultra = { ultra: true };
describe('picture size', () => {
  test('usually no more than 2.4 million pixels, however big the window', () => { assert.deepEqual(drawSize(1920, 1080, 1, LEVELS[0]), [1920, 1080]); near(million(drawSize(2560, 1440, 1, LEVELS[0])), 2.4); near(million(drawSize(3840, 2160, 1, LEVELS[0])), 2.4); });
  test('Ultra draws every pixel of a 1440p or 4K screen, and stops there', () => { assert.deepEqual(drawSize(2560, 1440, 1, LEVELS[0], ultra), [2560, 1440]); near(drawSize(3840, 2160, 1, LEVELS[0], ultra)[1] / 2160, 1); near(drawSize(1920, 1080, 2, LEVELS[0], ultra)[1] / 2160, 1); near(million(drawSize(5120, 2880, 1, LEVELS[0], ultra)), 8.3); });
  test('phones use a lower pixel limit until Ultra is enabled', () => { near(million(drawSize(844, 390, 3, LEVELS[0], { phone: true })), 844 * 390 * 4 / 1e6); near(million(drawSize(1200, 900, 2, LEVELS[0], { phone: true })), 1.5); assert.deepEqual(drawSize(1200, 900, 2, LEVELS[0], { phone: true, ultra: true }), [2400, 1800]); });
  test('every step down draws no more than the one before, and both settings end at the same size', () => {
    for (const [w, h, r] of [[1280, 720, 1], [1920, 1080, 1], [2560, 1440, 1], [3840, 2160, 1], [1512, 982, 2]]) { for (const o of [{}, ultra]) LEVELS.reduce((was, l) => { const n = million(drawSize(w, h, r, l, o)); assert.ok(n <= was); return n; }, Infinity); assert.deepEqual(drawSize(w, h, r, LEVELS.at(-1), ultra), drawSize(w, h, r, LEVELS.at(-1))); }
  });
});
describe('what a slower machine goes without', () => {
  test('men who stand close shade each other at the better levels, and once that is dropped it stays dropped', () => { const on = LEVELS.map(l => l.shade); assert.equal(on[0], 1); assert.equal(on.at(-1), 0); assert.deepEqual(on, [...on].sort((a, b) => b - a)); });
});
describe('motion blur', () => {
  const trail = fps => 7 / fps * shutter(1 / fps); // metres a sprinter moves while the shutter is open
  test('is as long at any frame rate', () => { for (const fps of [30, 60, 120, 144]) near(trail(fps), .07); });
  test('never reaches further than two frames back', () => { assert.equal(shutter(1 / 1000), 2); });
  test('is left out when the clock stands still, goes back or jumps', () => { for (const dt of [0, -1, 1, 1000]) assert.equal(shutter(dt), 0); });
});
describe('rendering costs', () => {
  test('the best two levels keep the full effects and phones keep their shadow limit', () => {
    for (const level of [0, 1]) {
      assert.deepEqual(effects(level, false, true), { samples: 4, shadow: 2048, bloom: 6, led: true, sheen: 1, hardwood: 7, taps: 42 });
      assert.equal(effects(level, true, true).shadow, 1536);
    }
  });
  test('hardwood keeps full detail at the top and restores it when quality recovers', () => {
    const levels = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1, 0];
    for (const phone of [true, false]) for (const two of [true, false]) {
      assert.deepEqual(levels.map(i => effects(i, phone, two).led), levels.map(i => i < 2));
      assert.deepEqual(levels.map(i => effects(i, phone, two).hardwood), [7, 7, 3, 3, 1, 1, 1, 1, 1, 3, 3, 7, 7]);
    }
  });
  test('medium uses two samples only when supported, and every step costs at most the last', () => {
    assert.equal(effects(2, false, false).samples, 4);
    assert.equal(effects(2, false, true).samples, 2);
    assert.equal(effects(4, false, true).samples, 0);
    for (const phone of [true, false]) for (const two of [true, false]) {
      LEVELS.map((_, i) => effects(i, phone, two)).reduce((a, b) => {
        for (const key of Object.keys(a)) assert.ok(b[key] <= a[key]);
        assert.ok(b.bloom >= 2 && b.taps > 0);
        return b;
      });
    }
  });
  test('low skips the live mirror on hardwood and restores it when detail recovers', () => {
    for (const level of [0, 2, 3, 4, 5, 6, 4, 3, 1]) {
      const { hardwood } = effects(level, false, true);
      assert.equal(liveReflection(hardwood, false, 1), level < 4);
      assert.equal(liveReflection(hardwood, true, .5), true);
      assert.equal(liveReflection(hardwood, true, 0), false);
      assert.equal(liveReflection(hardwood, false, 0), false);
    }
  });
  test('reflection scissors include ripples, filtering and all nine horizontal steps', () => {
    const area = [.25, .25, .75, .75];
    assert.deepEqual(spreadBox(area, 480, 270), [117, 64, 246, 142]);
    assert.deepEqual(spreadBox(area, 480, 270, .0018), [112, 64, 256, 142]);
    assert.deepEqual(spreadBox([0, 0, 1, 1], 64, 32, .0018), [0, 0, 64, 32]);
  });
});

describe('graphics presets', () => {
  test('fixed presets hold their resolution and effects at slow and fast frame rates', () => {
    for (const smallScreen of [true, false]) {
      const picture = { smallScreen };
      let pixels = 0;
      for (const [preset, level] of [['low', 4], ['medium', 2], ['high', 0], ['ultra', 0]]) {
        const pace = new Pace(picture, { preset, automatic: false });
        for (let i = 0; i < 3000; i++) assert.equal(pace.frame(i < 1000 ? 90 : 8), false);
        assert.equal(picture.level, level); assert.equal(picture.ultra, preset === 'ultra');
        const size = million(drawSize(3840, 2160, 1, LEVELS[picture.level], picture));
        assert.ok(size > pixels); pixels = size;
      }
    }
  });
  test('automatic scaling recovers only to the preset and disabling it restores Ultra immediately', () => {
    const picture = { smallScreen: true }, pace = new Pace(picture, { preset: 'medium', automatic: true });
    const frames = (n, ms) => { for (let i = 0; i < n; i++) pace.frame(ms); };
    frames(300, 60); assert.ok(picture.level > 2);
    frames(6000, 10); assert.equal(picture.level, 2);
    pace.reset({ preset: 'ultra', automatic: true }); frames(300, 60); assert.ok(picture.level > 0);
    pace.reset({ preset: 'ultra', automatic: false }); frames(300, 60);
    assert.equal(picture.level, 0); assert.equal(picture.phone, false); assert.equal(picture.ultra, true);
  });
});

test('the showcase holds Ultra and leaves the chosen match settings intact', () => {
  for (const smallScreen of [true, false]) {
    const p = { smallScreen }, pace = new Pace(p, { preset: 'low', automatic: true }, true);
    for (let i = 0; i < 200; i++) assert.equal(pace.frame(60), false);
    assert.equal(p.level, 0);
    assert.equal(p.ultra, true);
    assert.equal(p.phone, false);
    pace.reset({ preset: 'medium', automatic: false });
    assert.equal(p.level, 0);
    assert.equal(p.ultra, true);
    assert.equal(pace.setMenu(false), true);
    assert.equal(p.level, 2);
    assert.equal(p.ultra, false);
    assert.equal(p.phone, smallScreen);
    assert.equal(pace.automatic, false);
    assert.equal(pace.setMenu(false), false);
    assert.equal(pace.setMenu(true), true);
    assert.equal(p.ultra, true);
  }
});
