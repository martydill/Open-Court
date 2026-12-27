// The table of moves in src/animation/moves.js, and the clips that scripts/import-motion.js made for it.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, askedMove, chooseMove, moveOf, suits } from '../src/animation/moves.js';
import { lib, motionJson, rolls } from './helpers.js';
import { readFileSync } from 'node:fs';

const recipes = JSON.parse(readFileSync(new URL('../scripts/motion/clips.json', import.meta.url), 'utf8'));

const jumper = (o = {}) => ({ d: 5, con: 0, mid: 80, back: 0, ...o }), change = (o = {}) => ({ near: 1.5, speed: 3, han: 90, sprint: false, ...o });

describe('the table', () => {
  test('every move names a clip that exists, and its times are in order inside it', () => {
    for (const [k, m] of Object.entries(MOVES)) {
      if (!m.clip) continue; const c = lib().clips[m.clip]; assert.ok(c, `${k}: ${m.clip}`); if (k !== 'block') assert.ok(lib().clips[m.clip + '~'], `${k} has no left-handed clip`);
      if (m.rel) assert.ok(m.air[0] < m.rel && m.rel < m.land && m.land <= m.end && m.end <= c.dur + .1, k); if (m.air) assert.ok(m.air[0] < m.air[1], k);
    }
  });
  test('the first move in a slot is always open, so there is always something to do', () => {
    for (const slot of ['jumper', 'finish', 'change', 'pause']) assert.equal(Object.values(MOVES).find(m => m.slot === slot).when, undefined);
  });
  test('a player who is doing something has an entry', () => { assert.equal(moveOf({ name: 'shot', kind: 'fade' }), MOVES.fade); assert.equal(moveOf({ name: 'shot', kind: null }), MOVES.jumper); assert.equal(moveOf({ name: 'layup', kind: 'euro' }), MOVES.euro); assert.equal(moveOf({ name: 'layup', kind: null }), MOVES.layup); });
});

describe('choosing', () => {
  test('a number is the least that will do, a pair is a range', () => {
    const m = { when: { a: 5, b: [1, 2] } }; assert.ok(suits(m, { a: 5, b: 1 })); assert.ok(!suits(m, { a: 4.9, b: 1 })); assert.ok(!suits(m, { a: 9, b: 2.1 })); assert.ok(!suits(m, { a: 9 })); assert.ok(suits({}, {}));
  });
  test('the user gets what he asks for if he can do it, and the plain move if not', () => {
    assert.equal(askedMove('change', change()), 'cross'); assert.equal(askedMove('change', change({ sprint: true })), 'behind'); assert.equal(askedMove('change', change({ sprint: true, han: 60 })), 'cross'); assert.equal(askedMove('change', change({ sprint: true, speed: 0 })), 'cross');
    assert.equal(askedMove('jumper', jumper()), 'jumper'); assert.equal(askedMove('jumper', jumper({ back: .9 })), 'fade'); assert.equal(askedMove('jumper', jumper({ back: .9, mid: 50 })), 'jumper'); assert.equal(askedMove('jumper', jumper({ back: .9, d: 8 })), 'jumper');
  });
  test('the computer rolls once between the moves that fit, and not at all for one', () => {
    let n = 0; const r = v => () => { n++; return v; }; assert.equal(chooseMove('change', change({ han: 50 }), r(.99)), 'cross'); assert.equal(n, 0);
    assert.equal(chooseMove('change', change(), r(0)), 'cross'); assert.equal(chooseMove('change', change(), r(.99)), 'behind'); assert.equal(n, 2);
  });
  test('a better handler goes behind his back more often', () => { const share = han => { let k = 0; for (let i = 0; i < 100; i++) if (chooseMove('change', change({ han }), rolls([i / 100])) === 'behind') k++; return k; }; assert.ok(share(95) > share(72)); assert.ok(share(72) > 0); });
});

describe('imported clips', () => {
  const all = Object.keys(motionJson().moves);
  test('each has whole frames, and a mirror image that changes hands', () => {
    assert.ok(all.includes('behind')); for (const k of all) { const L = lib(), c = L.clips[k], m = L.clips[k + '~']; assert.ok(c.n > 1 && Math.abs(c.dur - (c.n - (c.loop ? 0 : 1)) / (recipes[k].fps || 60)) < 2e-3, k); for (let f = 0; f < c.n; f++) for (let b = 0; b < L.n; b++) { const o = ((c.o + f) * L.n + b) * 4; assert.ok(Math.abs(Math.hypot(...L.Q.slice(o, o + 4)) - 1) < .001, `${k} frame ${f}`); } assert.equal(m.n, c.n); if (L.ball[k]) assert.equal(L.ball[k].length, c.n * 3); if (c.hold) assert.deepEqual(m.hold.map(h => h[0]), c.hold.map(h => h[0] === 'L' ? 'R' : 'L'), k); }
  });
  test('behind the back: it leaves the right hand, passes behind him on the floor and comes to the left', () => {
    const L = lib(), at = (clip, t) => { const b = L.ballAt(clip, t, [0, 0, 0]), r = L.root(clip, t, [0, 0, 0]); return [b[0] - r[0], b[1], b[2] - r[2]]; }, [[, , off], [, on]] = L.clips.behind.hold;
    for (const [clip, g] of [['behind', 1], ['behind~', -1]]) { assert.ok(at(clip, .05)[0] * g < 0); assert.ok(at(clip, on)[0] * g > .2); assert.ok(at(clip, off)[2] < -.1, 'behind him when it leaves the hand'); let lo = 9; for (let t = off; t < on; t += .01) lo = Math.min(lo, at(clip, t)[1]); assert.ok(lo < .2, `lowest ${lo}`); }
  });
});
