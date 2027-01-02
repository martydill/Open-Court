// The finished bodies, measured on the real mesh with a tape: nobody has sticks for arms or a trunk that spreads towards the waist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { Rig } from '../src/animation/anim.js';
import { swell } from '../src/animation/idles.js';
import { lib } from './helpers.js';
import { P, N, SKIN, SHIRT, cut, flesh, sizes } from './tape.js';

const men = TEAMS.flatMap(t => t.roster).map(p => ({ p, z: sizes(p) })), avg = (l, k) => l.reduce((a, m) => a + m.z[k], 0) / l.length, each = f => { for (const { p, z } of men) f(z, `${p.first} ${p.name}, ${p.type}, ${p.lb} lb`, p); };

test('arms are as thick as those of professionals', () => {
  each((z, who) => { assert.ok(z.arm > 29 && z.arm < 46, `${who}: upper arm ${z.arm.toFixed(1)} cm round`); assert.ok(z.fore > 24.5 && z.fore < 39, `${who}: forearm ${z.fore.toFixed(1)} cm round`); });
  const light = men.filter(m => m.p.lb < 175), heavy = men.filter(m => m.p.lb > 250); assert.ok(avg(light, 'arm') > 33, `${avg(light, 'arm')}`); assert.ok(avg(heavy, 'arm') > avg(light, 'arm') + 6);
});
test('the shoulder caps stay in proportion to height even on tapered builds', () => {
  each((z, who, p) => {
    const span = z.shoulderWide / p.s;
    assert.ok(span > 50 && span < 54, `${who}: ${span.toFixed(1)} cm at scale 1`);
  });
});
test('no arm is long and thin', () => each((z, who, p) => assert.ok(z.arm / (z.reach * p.s * 100) > .42, `${who}: ${(z.arm / (z.reach * p.s * 100)).toFixed(3)}`)));
test('arms are about as long as each other for the height', () => { const m = avg(men, 'reach'); each((z, who) => assert.ok(Math.abs(z.reach / m - 1) < .025, `${who}: ${(z.reach / m).toFixed(3)}`)); });
test('trunks don’t spread towards the waist', () => {
  each((z, who, p) => assert.ok(z.waistWide / z.chestWide < (p.look.w.fat > .14 ? 1.21 : 1.15), `${who}: waist ${z.waistWide.toFixed(1)} cm wide, chest ${z.chestWide.toFixed(1)} cm`)); assert.ok(avg(men, 'waistWide') < avg(men, 'chestWide'));
});
test('the shirt tapers gradually from chest to waist, even on broad builds', () => {
  each((z, who) => {
    assert.ok(z.chestWide < 1.20 * z.waistWide, `${who}: chest to waist ${(z.chestWide / z.waistWide).toFixed(2)}`);
    assert.ok(z.chestWide < 1.16 * z.bellyWide, `${who}: chest to midriff ${(z.chestWide / z.bellyWide).toFixed(2)}`);
  });
});
test('crossed arms know how far out the front of every shirt is', () => {
  const off = [[1.29, 'bellyFront'], [1.40, 'chestFront']].flatMap(([u, k]) => { const l = men.map(({ p, z }) => [z[k] - swell(new Rig(lib(), p.s, p.look.b).broad, u), p.name]), m = l.reduce((a, q) => a + q[0], 0) / l.length; return l.map(q => [q[0] - m, `${q[1]} at ${u}`]); });
  for (const [d, who] of off) assert.ok(Math.abs(d) < .008, `${who}: ${(d * 1000).toFixed(1)} mm out`);
});

test('the base shoulder caps stay within 52–55 cm across at collarbone height', () => {
  const edges = cut(SKIN, v => P[3 * v + 1] - 1.63, () => true);
  const x = edges.map(([v, w, t]) => (1 - t) * P[3 * v] + t * P[3 * w]);
  const span = Math.max(...x) - Math.min(...x);
  assert.ok(span > .52 && span < .55, `${span * 100} cm across`);
});

test('even a sloping shoulder meets the upper arm close to the strap', () => {
  for (const sign of [-1, 1]) {
    const height = (group, x) => {
      const edges = cut(group, v => sign * P[3 * v] - x, v => P[3 * v + 1] > 1.5);
      return q => Math.max(...edges.map(([v, w, t]) => (1 - t) * q[3 * v + 1] + t * q[3 * w + 1]));
    };
    const strap = height(SHIRT, .105), cap = height(SKIN, .23);
    const drop = slope => {
      const q = P.slice();
      flesh.apply(q, N.slice(), { slope });
      return strap(q) - cap(q);
    };
    const square = drop(-1), sloped = drop(1);
    assert.ok(square > 0 && square < sloped && sloped < .070, [square, sloped].join(', '));
  }
});
