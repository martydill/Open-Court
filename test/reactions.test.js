import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lib } from './helpers.js';
import { MEN, LIMITS, measure } from './solid.js';
import { Take, catalogue, record } from '../src/debug/takes.js';

const L = lib(), items = catalogue(L);
const take = (id, mirror, man = MEN.guard) => new Take(L, man, items.find(i => i.id === id), mirror);
const height = (p, joint) => p.rig.bone(joint, [0, 0, 0])[1];
const hands = p => [height(p, 'L Hand'), height(p, 'R Hand')];
const air = p => Math.min(p.rig.sole('L'), p.rig.sole('R'));

for (const mirror of [false, true]) {
  test(`one hand up on a fake, then back to guarding, mirror ${mirror}`, () => {
    const t = take('fake-stay', mirror), e = t.partner;
    const frames = record(t, () => {
      assert.ok(!e.act && air(e) < .02);
      return hands(e);
    });
    const high = t.left ? 1 : 0;
    assert.ok(frames.some(h => h[high] > 1.55 && h[1 - high] < 1.34));
    assert.ok(Math.max(...frames.at(-1)) < 1.42);
  });

  test(`a defender who bites splits his legs and lands, mirror ${mirror}`, () => {
    const t = take('fake-jump', mirror), e = t.partner;
    const frames = record(t, () => e.act?.bit && air(e) > .35 &&
      Math.abs(height(e, 'L Foot') - height(e, 'R Foot')) > .17);
    assert.ok(frames.some(Boolean));
    assert.ok(!e.act && air(e) < .02);
  });

  test(`turning to run as the driver goes past, mirror ${mirror}`, () => {
    const t = take('beat-pair', mirror), { p, partner: e } = t;
    const frames = record(t, () => p.z > e.z && e.vz > 4 && (t.left ? 1 : -1) * e.rig.tws > .24);
    assert.ok(frames.some(Boolean));
    assert.ok(e.z > p.z);
  });

  test(`a contested catch, a second jump and a tap have different finishes, mirror ${mirror}`, () => {
    for (const id of ['board-pair', 'again-pair', 'tip-pair']) {
      const t = take(id, mirror), { p, partner: e, G } = t;
      const jumps = new Set();
      const frames = record(t, () => {
        if (p.act?.name === 'block') jumps.add(p.act);
        return { both: air(p) > .25 && air(e) > .25, tip: p.act?.tipped,
          reach: Math.max(...hands(p)), own: G.ball.own === p };
      });
      assert.ok(frames.some(f => f.both));
      assert.equal(jumps.size, id === 'again-pair' ? 2 : 1);
      const last = [...jumps].at(-1);
      assert.ok(last.show.crowd > .5);
      assert.equal(!!last.show.again, id === 'again-pair');
      if (id === 'tip-pair') assert.ok(frames.some(f => f.tip && !f.own && f.reach > 2.6));
      else assert.ok(frames.at(-1).own && frames.at(-1).reach < 1.6);
    }
  });

  test(`the screener shows a high hand on the roll and two targets on the pop, mirror ${mirror}`, () => {
    for (const exit of ['roll', 'pop']) {
      const t = take(exit + '-pair', mirror), { G, p } = t;
      let hit = false;
      const frames = record(t, () => {
        if (G.holds.pairs.get(p)?.hit > .5) {
          hit = true;
          for (const side of ['L', 'R']) assert.ok(Math.abs(p.rig.sole(side)) < .015);
        }
        return G.picks.cur.st === exit && hands(p);
      });
      assert.ok(hit);
      if (exit === 'roll') assert.ok(frames.some(h => h && Math.max(...h) > 1.75 && Math.min(...h) < 1.3));
      else assert.ok(frames.some(h => h && h.every(y => y > 1.33 && y < 1.55)));
    }
  });

  test(`the loose ball starts a sprint and an outlet stays on the passer's side, mirror ${mirror}`, () => {
    for (const id of ['break-pair', 'outlet-pair']) {
      const t = take(id, mirror), { G, p, partner: e } = t;
      const frames = record(t, () => {
        const q = G.ball.pass?.take;
        return { reach: q && (t.left ? 1 : -1) * q.at[0], run: p.vz > 5 && e.vz > 4 && p.z > e.z,
          chase: e.rig.bw, own: G.ball.own === p && G.ball.st === 'drib' };
      });
      if (id === 'outlet-pair') assert.ok(frames.filter(f => f.reach > .35 && f.run).length > 8);
      assert.ok(frames.some(f => f.own && f.run && f.chase > .14));
    }
  });
}

// The catalogue-wide checks watch the lead player. Check the other rig
// too, including the trailing elbow as he squeezes around the screen.
for (const id of ['fake-stay', 'fake-jump', 'beat-pair', 'board-pair', 'again-pair', 'tip-pair', 'roll-pair', 'pop-pair', 'break-pair', 'outlet-pair']) {
  test(`${id} keeps the other player within joint and speed limits`, () => {
    for (const man of Object.values(MEN)) for (const mirror of [false, true]) {
      const t = take(id, mirror, man);
      let was = null;
      record(t, () => {
        const { now, out } = measure(t.partner.rig, { was });
        was = now;
        if (t.t < 0) return;
        for (const [what, value] of Object.entries(out)) {
          assert.ok(value <= LIMITS[what], `${what} ${value} at ${t.t} s, mirror ${mirror}`);
        }
      });
    }
  });
}
