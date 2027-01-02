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
      let hit = 0, loaded = 0, slide = 0, released = false;
      record(take, () => {
        const pair = G.holds.pairs.get(p);
        if (!pair) { if (hit) released = true; return; }
        assert.equal(pair, G.holds.pairs.get(e));
        assert.equal(pair.screen, screen);
        if (screen) assert.ok(!p.mode.ready, "a screener has no ball to hold");
        assert.equal(pair.side, mirror ? -1 : 1);
        if (!screen) slide = Math.max(slide, pair.slide * pair.side);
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
        assert.ok(slide > .05, `pressure followed the challenger around the hip: ${slide}`);
        G.ball.shot.done = true;
        G.holds.prepare(1 / 60);
        assert.equal(G.holds.pairs.size, 0);
      }
    });
  }
}

test('the screener absorbs the hit and recovers as the defender slips past', () => {
  for (const mirror of [false, true]) {
    const take = new Take(L, TEAMS[0].roster[0], items.find(i => i.id === 'screen-pair'), mirror);
    const { G, p, partner: e } = take;
    const frames = record(take, () => {
      const [x,, z] = p.rig.bone('Pelvis', [0, 0, 0]), [u,, v] = e.rig.bone('Pelvis', [0, 0, 0]);
      const give = (p.x - x) * Math.sin(p.yaw) + (p.z - z) * Math.cos(p.yaw);
      const slip = (u - e.x) * Math.cos(e.yaw) - (v - e.z) * Math.sin(e.yaw);
      return { hit: G.holds.pairs.get(p)?.hit, give, slip: slip * (mirror ? 1 : -1) };
    });
    const impact = frames.find(f => f.hit > .5);
    assert.ok(impact);
    assert.ok(frames.some(f => f.hit > 0 && f.give > impact.give + .04 && f.slip > .05));
    assert.ok(frames.at(-1).give < .06);
  }
});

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

for (const kind of ['post', 'drive', 'finish', 'charge']) {
  for (const mirror of [false, true]) test(`${kind} follows both players through contact, mirror ${mirror}`, () => {
    const take = new Take(L, TEAMS[0].roster[0], items.find(i => i.id === kind + '-pair'), mirror);
    const { G, p, partner: e } = take;
    let frames = 0, peak = 0, pressure = 0, prior = 0, released = false;
    record(take, () => {
      const pair = G.holds.duels.current;
      if (pair?.kind !== kind) {
        if (frames) released = true;
        return;
      }
      assert.ok(pair.p === p && pair.e === e);
      assert.ok(pair.t >= prior);
      prior = pair.t;
      frames++;
      for (const q of [p, e]) assert.ok(q.rig.P.every(Number.isFinite));
      if (kind === 'charge') {
        assert.ok(G.falls.falling(e));
        assert.equal(G.phase, 'dead');
      } else if (kind === 'finish') {
        assert.ok(p.act?.body?.e === e);
        assert.equal(p.act.name, 'layup');
      } else if (pair.k > .9) {
        peak = Math.max(peak, pair.beat);
        assert.ok(p.hd?.of === e && e.hd?.of === p);
        if (kind === 'drive') {
          pressure = Math.max(pressure, pair.pressure);
          assert.equal(G.holds.duels.against(p).skip, p.dw.i);
        }
      }
    });
    assert.ok(frames > 15);
    if (kind === 'post' || kind === 'drive') assert.ok(peak > .8);
    if (kind === 'drive') assert.ok(pressure > .05 && pressure <= 1, `drive pressure ${pressure}`);
    if (kind !== 'post') assert.ok(released);
  });
}

test('backing down changes the visible lean without carrying it into the next shot', () => {
  const lean = enabled => {
    const t = new Take(L, TEAMS[0].roster[0], items.find(i => i.id === 'post-pair'));
    if (!enabled) t.G.holds.duels.prepare = () => {};
    return record(t, () => [t.p.rig.lean, t.p.rig.free]);
  };
  const paired = lean(true), solo = lean(false);
  assert.ok(paired.some(([pitch], i) => Math.abs(pitch - solo[i][0]) > .05));
  paired.forEach(([, free], i) => assert.ok(Math.abs(free - solo[i][1]) < 1e-6));
});

for (const mirror of [false, true]) {
  test(`a charge sends the driver's weight back and across, mirror ${mirror}`, () => {
    const take = new Take(L, TEAMS[0].roster[0], items.find(i => i.id === 'charge-pair'), mirror);
    const { p, G } = take;
    const frames = record(take, () => {
      const [x, , z] = p.rig.bone('Pelvis', [0, 0, 0]), hit = G.holds.duels.current;
      return hit?.kind === 'charge' && { t: hit.t, back: p.z - z, across: (p.x - x) * hit.driver };
    });
    assert.ok(frames.some(f => f && f.t > .18 && f.t < .32 && f.back > .07 && f.across > .06));
  });

  test(`the defender takes a recovery step as the finisher rises, mirror ${mirror}`, () => {
    const take = new Take(L, TEAMS[0].roster[0], items.find(i => i.id === 'finish-pair'), mirror);
    const { p, partner: e } = take;
    const frames = record(take, () => {
      if (!e.reel?.step || !p.act?.body) return null;
      const q = e.reel.step > 0 ? 'L' : 'R', foot = e.rig.bone(q + ' Toe0', [0, 0, 0]);
      return { t: e.reel.t, up: e.rig.sole(q), z: foot[2] - e.z, landing: p.act.land - p.act.t };
    }).filter(Boolean);
    const lift = frames.find(f => f.t < .16 && f.up > .045);
    const down = frames.find(f => f.t > .20 && f.t < .32 && f.up < .025);
    assert.ok(lift && down && down.z > lift.z + .04 && down.landing > 0);
  });
}

for (const mirror of [false, true]) test(`two challengers at opposite hips, mirror ${mirror}`, () => {
  const take = new Take(L, TEAMS[0].roster[0], items.find(i => i.id === 'box-pair'), mirror);
  const { G, p, partner: e } = take, far = G.p[6], g = mirror ? -1 : 1;
  Object.assign(e, { x: p.x + g * .30, z: p.z - .55, yaw: 0 });
  Object.assign(far, { off: false, x: p.x - g * .41, z: p.z - .57, yaw: 0, stun: 0 });
  G.ball.t = .5;
  const step = () => G.holds.prepare(1 / 60);
  step();
  const pair = G.holds.pairs.get(p);
  assert.equal(pair?.e, e);
  assert.equal(pair.second.e, far);
  const on = G.holds.against(p);
  assert.equal(on.rig, e.rig);
  assert.equal(on.far.rig, far.rig);
  assert.equal(on.far.arm, mirror ? 0 : 1);
  assert.ok(on.far.k > .6);
  const pose = () => G.arms.waiting({ p, ball: G.ball, c: 1, s: 0, sp: 0 });
  const both = pose();
  far.x = p.x + g * .47;
  step();
  assert.equal(G.holds.against(p).far, undefined);
  assert.ok(Math.abs(both.body.twist) < Math.abs(pose().body.twist));
  assert.ok(both.body.sink > pose().body.sink);
  G.ball.shot.done = true;
  step();
  assert.equal(G.holds.pairs.size, 0);
});

test('a lighter screener yields farther to the same impact', () => {
  const { G, p, partner: e } = new Take(L, TEAMS[0].roster[0], items.find(i => i.id === 'screen-pair'));
  G.holds.pairs.set(p, { p, e, screen: true, pressure: 1, front: .9, t: .1, hit: 1, side: 1 });
  const brace = lb => {
    p.pl = { ...p.pl, lb };
    return G.holds.brace({ p });
  };
  const light = brace(175), heavy = brace(260);
  assert.ok(light.lean < heavy.lean && light.sink > heavy.sink);
  assert.deepEqual(light.feet, heavy.feet);
});
