import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lib } from './helpers.js';
import { TEAMS } from '../src/game/league.js';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { inside, inHead } from '../src/animation/trunk.js';

const L = lib(), items = catalogue(L);
for (const id of ['screen-pair', 'box-pair']) {
  for (const [man, mirror] of [[TEAMS[0].roster[0], false], [TEAMS[3].roster[4], true]]) {
    test(`${id} shares impact and keeps both players clear, mirror ${mirror}`, () => {
      const take = new Take(L, man, items.find(i => i.id === id), mirror);
      const { G, p, partner: e } = take, screen = id === 'screen-pair';
      let hit = 0, loaded = 0, released = false;
      record(take, () => {
        const pair = G.holds.pairs.get(p);
        if (!pair) { if (hit) released = true; return; }
        assert.equal(pair, G.holds.pairs.get(e));
        assert.equal(pair.screen, screen);
        assert.equal(pair.side, mirror ? -1 : 1);
        if (pair.hit > .5) {
          assert.equal(e.hd?.kind, screen ? 'over' : 'crash');
          hit++;
        }
        if (pair.pressure > .8) {
          loaded++;
          if (screen) for (const side of ['L', 'R']) assert.ok(Math.abs(p.rig.sole(side)) < .015);
        }
        for (const [a, b] of [[p, e], [e, p]]) {
          for (const joint of ['L Hand', 'R Hand', 'L Forearm', 'R Forearm']) {
            const at = a.rig.bone(joint, [0, 0, 0]);
            const depth = Math.max(inside(b.rig, at)?.depth || 0, inHead(b.rig, at)?.depth || 0);
            assert.ok(depth < .025, `${joint} at ${take.t}s, depth ${depth}`);
          }
        }
      });
      assert.ok(hit > 2 && loaded > hit);
      if (screen) assert.ok(released);
      else {
        G.ball.shot.done = true;
        G.holds.prepare(1 / 60);
        assert.equal(G.holds.pairs.size, 0);
      }
    });
  }
}

test('a screen keeps one opponent through a close crossing, then releases him', () => {
  const take = new Take(L, TEAMS[0].roster[0], items.find(i => i.id === 'screen-pair'));
  const { G, p, partner: e } = take, other = G.p[6];
  Object.assign(e, { x: p.x + .32, z: p.z + .56, vz: -2 });
  Object.assign(other, { off: false, x: p.x - .36, z: p.z + .58, vz: -2 });
  const step = () => G.holds.prepare(1 / 60);
  step();
  assert.ok(G.holds.pairs.get(p)?.e === e);
  other.z = p.z + .51;
  step();
  assert.ok(G.holds.pairs.get(p)?.e === e);
  assert.ok(!G.holds.pairs.has(other));
  e.off = true;
  step();
  assert.ok(G.holds.pairs.get(p)?.e === other);
  assert.ok(!G.holds.pairs.has(e));
  G.picks.cur = null;
  step();
  assert.equal(G.holds.pairs.size, 0);
});
