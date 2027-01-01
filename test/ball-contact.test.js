import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handContact } from '../src/characters/contact.js';
import { Take, catalogue } from '../src/debug/takes.js';
import { TEAMS } from '../src/game/league.js';
import { CT, lib, motionJson } from './helpers.js';

const L = lib(), items = catalogue(L), pack = motionJson(), fit = handContact(pack);
const j = pack.bones.length * 16, bm = new Float32Array(j + 16);

function play(id, mirror, check) {
  const t = new Take(L, TEAMS[0].roster[0], items.find(item => item.id === id), mirror);
  while (!t.ended && t.t < 1.5) {
    t.step();
    if (t.t >= 0) check(t.p, t.G.ball);
  }
}

// Use the same distal pads and final hand offset as the renderer. A hand
// can look planted in a still while the correction jumps between frames.
function contact(p, b, side) {
  p.rig.write(bm);
  bm.set([...(b.drawn || [b.x, b.y, b.z]), CT.B], j);
  fit(bm, j);
  const k = j + 4 + 4 * side;
  const shift = Math.hypot(bm[k], bm[k + 1], bm[k + 2]);
  const pads = [0, 1, 2, 3, 4].map(i => {
    const name = (side ? 'R' : 'L') + ' Finger' + i;
    const mid = pack.H[name + '1'], end = pack.H[name + '2'];
    const tip = end.map((v, a) => v + .8 * (v - mid[a]));
    const bone = 16 * pack.bones.indexOf(name + '2');
    return [0, 1, 2].map(a => {
      const m = bone + a;
      return bm[m] * tip[0] + bm[m + 4] * tip[1] + bm[m + 8] * tip[2] + bm[m + 12];
    });
  });
  const tips = pads.map(point => {
    const relative = point.map((x, a) => x + bm[k + a] - bm[j + a]);
    return Math.hypot(...relative) - CT.B - .009;
  });
  return { shift, pads, tips };
}

function lastPush([thumb, index, middle, ring, little]) {
  assert.ok(Math.abs(index) < .005 && Math.abs(middle) < .005, 'the two leading pads stay on the ball');
  assert.ok(thumb > .009 && little > .008 && ring > middle, 'the outside fingers peel away first');
}

for (const mirror of [false, true]) {
  const side = mirror ? '(mirrored)' : '(standard)';
  for (const id of ['drib', 'drib-sprint']) test(id + ' ' + side + ' receives the bounce and rolls it onto the pads', () => {
    let pushes = 0, catches = 0;
    play(id, mirror, (p, b) => {
      if (!p.dw.touch) return;
      const { shift, tips } = contact(p, b, p.dw.i);
      assert.ok(shift < .004, 'hand correction in mm ' + shift * 1000);
      if (p.drp >= .245 && p.drp < .28) {
        lastPush(tips);
        pushes++;
      }
      if (p.drp >= .66 && p.drp < .72) {
        assert.ok(tips.every(g => Math.abs(g) < .005));
        catches++;
      }
    });
    assert.ok(pushes && catches);
  });

  test('jumper ' + side + ' rolls off two fingers before the follow-through', () => {
    let set = false, push = false, free = false;
    play('jumper', mirror, (p, b) => {
      const a = p.act;
      if (!a) return;
      const dt = a.t - a.rel;
      if (dt < -.16 || dt > .10) return;
      const { tips } = contact(p, b, a.hand);
      if (dt < -.11) set ||= tips.every(g => Math.abs(g) < .005);
      if (dt > -.035 && !a.done) { lastPush(tips); push = true; }
      if (dt > .05) free ||= tips.every(g => g > .08);
    });
    assert.ok(set && push && free);
  });
}

// Measure finger motion in the palm frame so the arms can give with the pass.
function inPalm(p, side, pads) {
  const { G, P } = p.rig, wrist = L.arm[side].Ha, m = wrist * 9;
  return pads.map(pad => {
    const v = pad.map((x, i) => x - P[3 * wrist + i]);
    return [0, 1, 2].map(i => v[0] * G[m + i] + v[1] * G[m + 3 + i] + v[2] * G[m + 6 + i]);
  });
}

test('both hands shape for a chest pass before impact without snapping shut', () => {
  const prev = [], caught = new Set();
  play('catch-chest', false, (p, b) => {
    if (!p.rig.ball || (b.st !== 'pass' && !prev.length)) return;
    for (const side of [0, 1]) {
      if (caught.has(side)) continue;
      const { pads, tips } = contact(p, b, side);
      const hand = inPalm(p, side, pads);
      if (prev[side]) {
        for (const [i, point] of hand.entries()) {
          const travel = Math.hypot(...point.map((x, k) => x - prev[side][i][k]));
          assert.ok(travel < .018, 'pad travel in mm ' + travel * 1000);
        }
      }
      if (tips.every(g => Math.abs(g) < .005)) caught.add(side);
      prev[side] = hand;
    }
  });
  assert.equal(caught.size, 2);
});
