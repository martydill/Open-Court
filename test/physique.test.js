import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { TYPES, inches, mass, physique, weigh } from '../src/game/physique.js';
import { Flesh } from '../src/characters/flesh.js';
import { unpack } from '../src/animation/anim.js';
import { motionJson } from './helpers.js';

const everyone = TEAMS.flatMap(t => t.roster), avg = (l, f) => l.reduce((a, p) => a + f(p), 0) / l.length;
const PLAIN = { leg: 1, arm: 1, hd: 1 }, man = (s, lb, fat = .09) => physique(s, { lb, fat, frame: 0 }, PLAIN);
const GIRTHS = ['th', 'ca', 'ar', 'fa', 'ch', 'cz', 'wa', 'wz', 'hp', 'nk'];

describe('weight', () => {
  test('every body adds up to its listed weight', () => { for (const p of everyone) assert.ok(Math.abs(weigh(p.s, p.look.b) - p.lb) < 1, `${p.name}: ${p.lb} lb listed, ${weigh(p.s, p.look.b).toFixed(1)} lb of body`); });
  test('weights are those of professionals for the height', () => {
    for (const p of everyone) { const bmi = p.lb * 703 / inches(p.s) ** 2; assert.ok(bmi > 19.5 && bmi < 30, `${p.name} ${bmi.toFixed(1)}`); }
  });
  test('taller positions are heavier', () => { const w = [0, 1, 2, 3, 4].map(k => avg(everyone.filter(p => p.pos === k), p => p.lb)); for (let k = 1; k < 5; k++) assert.ok(w[k] > w[k - 1], w.map(Math.round).join()); });
  test('no girth is out of the ordinary', () => { for (const p of everyone) for (const k of GIRTHS) assert.ok(p.look.b[k] > .7 && p.look.b[k] < 1.2, `${p.name} ${k}=${p.look.b[k]}`); });
});

describe('body types', () => {
  test('the league has plenty of each', () => { for (const k in TYPES) { const n = everyone.filter(p => p.type === k).length; assert.ok(n >= 12 && n <= 110, `${k}: ${n}`); } });
  test('most players are leaner than the model they are made from', () => assert.ok(avg(everyone, p => p.look.b.ar) < .93));
  test('muscle goes with lean mass for the height', () => {
    const l = [...everyone].sort((a, b) => mass(a.s, a.look.w).lean - mass(b.s, b.look.w).lean), low = l.slice(0, 60), high = l.slice(-60);
    assert.ok(avg(high, p => p.look.b.ar) > avg(low, p => p.look.b.ar) + .1); assert.ok(avg(high, p => p.look.b.mus) > avg(low, p => p.look.b.mus) + .4);
  });
});

describe('physique', () => {
  test('more weight at the same height means bigger all over', () => { const a = man(1, 185), b = man(1, 230); for (const k of [...GIRTHS, 'mus']) assert.ok(b[k] > a[k], k); });
  test('the same weight on a taller man means thinner', () => { const a = man(.95, 210), b = man(1.07, 210); for (const k of [...GIRTHS, 'mus']) assert.ok(b[k] < a[k], k); });
  test('fat goes to the waist and hides the muscles', () => { const a = man(1, 220, .08), b = man(1, 220, .18); assert.ok(b.wz > a.wz && b.fat > a.fat); assert.ok(b.ar < a.ar && b.mus < a.mus && b.cut < a.cut); });
});

describe('flesh', () => {
  const g = motionJson(), M = g.geo.meta, u = n => unpack(g.geo.data[n], g.geo.shape[n]), P = Float32Array.from(u('pos'), v => M.pos[0] + v / 65535 * M.pos[1]), N = u('nor'), ix = u('idx'), groups = []; M.groups.reduce((o, n) => { groups.push([o, o + n]); return o + n; }, 0);
  const F = new Flesh(P, u('si'), u('sw'), ix, groups, g.bones, g.H), shaped = b => { const p = P.slice(), n = new Int8Array(N); F.apply(p, n, b); return [p, n]; };
  const front = p => { let z = -9; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < .08 && Math.abs(p[i + 1] - 1.16) < .04) z = Math.max(z, p[i + 2]); return z; };
  test('nothing added leaves the model as it was', () => assert.deepEqual(shaped({ mus: 0, fat: 0 })[0], P));
  test('fat brings the belly forward', () => assert.ok(front(shaped({ mus: 0, fat: 1 })[0]) > front(P) + .025));
  test('shoes keep their shape and nothing moves far', () => {
    const [p] = shaped({ mus: -1, fat: 1 }); for (const v of ix.subarray(...groups[2])) for (let k = 0; k < 3; k++) assert.equal(p[v * 3 + k], P[v * 3 + k]);
    for (let i = 0; i < p.length; i++) assert.ok(Math.abs(p[i] - P[i]) < .05);
  });
  test('normals stay one unit long', () => { const [, n] = shaped({ mus: -1.3, fat: 1.7 }); for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]); assert.ok(l > 124 && l < 129, `${l}`); } });
});
