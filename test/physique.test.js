import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { TYPES, figure, frame, inches, mass, physique, weigh } from '../src/game/physique.js';
import { Flesh, SHAPES } from '../src/characters/flesh.js';
import { unpack } from '../src/animation/anim.js';
import { motionJson } from './helpers.js';

const everyone = TEAMS.flatMap(t => t.roster), avg = (l, f) => l.reduce((a, p) => a + f(p), 0) / l.length;
const PLAIN = { leg: 1, arm: 1, hd: 1 }, man = (s, lb, fat = .09) => physique(s, { lb, fat, frame: 0 }, PLAIN);
const SKELETON = { leg: 1, arm: 1, hd: 1, sh: .983, ch: .977, cz: .975, wa: .933, wz: .957, hp: .97 }; // of a man of 6'6" and 205 lb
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
  test('nearly everybody has muscles that stand out, and only a few are flatter than the model they are made from', () => { assert.ok(avg(everyone, p => p.look.b.mus) > .05); assert.ok(everyone.filter(p => p.look.b.mus < 0).length < everyone.length / 3); });
  test('muscles that stand out change neither his weight nor his skeleton', () => { // what the skeleton goes by, as it was before they did
    const b = man(1, 205); for (const [k, v] of Object.entries(SKELETON)) assert.equal(b[k], v, k); assert.ok(Math.abs(weigh(1, b) - 205) < 1);
  });
  test('muscle goes with lean mass for the height', () => {
    const l = [...everyone].sort((a, b) => mass(a.s, a.look.w).lean - mass(b.s, b.look.w).lean), low = l.slice(0, 60), high = l.slice(-60);
    assert.ok(avg(high, p => p.look.b.ar) > avg(low, p => p.look.b.ar) + .015); assert.ok(avg(high, p => p.look.b.mus) > avg(low, p => p.look.b.mus) + .4);
  });
});

describe('physique', () => {
  test('more weight at the same height means bigger all over', () => { const a = man(1, 185), b = man(1, 230); for (const k of [...GIRTHS, 'mus']) assert.ok(b[k] > a[k], k); });
  test('the same weight on a taller man means thinner', () => { const a = man(.95, 210), b = man(1.07, 210); for (const k of [...GIRTHS, 'mus']) assert.ok(b[k] < a[k], k); });
  test('men of one height and weight still differ in build', () => { // girths of those of about average size, thickest tenth against thinnest
    const l = everyone.filter(p => p.lb > 195 && p.lb < 235), spread = k => { const v = l.map(p => p.look.b[k]).sort((a, b) => a - b), n = Math.floor(v.length / 10); return v.at(-n) / v[n]; };
    for (const k of ['ar', 'ca', 'nk']) assert.ok(spread(k) > 1.12, `${k} ${spread(k).toFixed(3)}`);
  });
  test('fat goes to the waist and hides the muscles', () => { const a = man(1, 220, .08), b = man(1, 220, .18); assert.ok(b.wz > a.wz && b.fat > a.fat); assert.ok(b.ar < a.ar && b.mus < a.mus && b.cut < a.cut); });
});

describe('frame', () => {
  const FRAME = ['slope', 'taper', 'calf', 'top', 'barrel', 'seat'], LIMBS = ['ar', 'fa', 'nk', 'th', 'ca'], plain = { slope: 0, taper: 0, calf: 0, top: 0, barrel: 0, seat: 0 }, body = man(1, 205), made = f => figure(body, { ...plain, ...f }, 1, 205);
  test('a man always gets the same one, and it stays within bounds', () => { assert.deepEqual(frame('DorianCalder'), frame('DorianCalder')); for (const p of everyone) for (const k of FRAME) assert.ok(Math.abs(p.look.b[k]) <= 1, `${p.name} ${k}`); });
  test('the league has plenty of every kind, at every size', () => { const third = [...everyone].sort((a, b) => a.lb - b.lb); for (const l of [third.slice(0, 100), third.slice(100, 200), third.slice(200)]) for (const k of FRAME) for (const e of [1, -1]) assert.ok(l.filter(p => (p.look.b[k] - (k === 'taper' ? .4 : 0)) * e > .3).length >= 15, `${k} ${e}`); });
  test('nobody is made to widen towards the waist by much', () => { for (const p of everyone) assert.ok(p.look.b.taper >= -.2, p.name); });
  test('it changes neither his weight nor his skeleton', () => {
    for (const k of FRAME) for (const v of [-1, 1]) { const b = made({ [k]: v }); assert.ok(Math.abs(weigh(1, b) - 205) < 1, `${k} ${v}`); for (const n in body) if (!LIMBS.includes(n)) assert.equal(b[n], body[n], `${k} ${n}`); }
  });
  test('top puts the muscle on his arms or on his legs', () => { const up = made({ top: 1 }), low = made({ top: -1 }); assert.ok(up.ar > body.ar && up.th < body.th); assert.ok(low.ar < body.ar && low.th > body.th); });
});

describe('flesh', () => {
  const g = motionJson(), M = g.geo.meta, u = n => unpack(g.geo.data[n], g.geo.shape[n]), P = Float32Array.from(u('pos'), v => M.pos[0] + v / 65535 * M.pos[1]), N = u('nor'), ix = u('idx'), groups = []; M.groups.reduce((o, n) => { groups.push([o, o + n]); return o + n; }, 0);
  const F = new Flesh(P, u('si'), u('sw'), ix, groups, g.bones, g.H), shaped = b => { const p = P.slice(), n = new Int8Array(N); F.apply(p, n, b); return [p, n]; };
  const front = p => { let z = -9; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < .08 && Math.abs(p[i + 1] - 1.16) < .04) z = Math.max(z, p[i + 2]); return z; };
  test('nothing added leaves the model as it was', () => assert.deepEqual(shaped({ mus: 0, fat: 0 })[0], P));
  test('fat brings the belly forward', () => assert.ok(front(shaped({ mus: 0, fat: 1 })[0]) > front(P) + .025));
  // the widest point of the body at a height; the arms hang clear of the trunk below the armpit
  const wide = (p, y) => { let x = 0; for (let i = 0; i < p.length; i += 3) if (Math.abs(P[i + 1] - y) < .02 && Math.abs(P[i]) < .2) x = Math.max(x, Math.abs(p[i])); return x; };
  const over = (p, x) => { let y = 0; for (let i = 0; i < p.length; i += 3) if (P[i + 1] < 1.7 && Math.abs(Math.abs(P[i]) - x) < .015) y = Math.max(y, p[i + 1]); return y; }; // the top of the shoulder that far out
  test('taper narrows the waist, and works both ways', () => { const [a] = shaped({ taper: 1 }), [b] = shaped({ taper: -1 }); assert.ok(wide(a, 1.13) < wide(P, 1.13) - .01); assert.ok(wide(b, 1.13) > wide(P, 1.13) + .01); });
  test('a barrel chest is deep in front, and a full seat broad and deep behind', () => {
    const [a] = shaped({ barrel: 1 }), [b] = shaped({ barrel: -1 }), [c] = shaped({ seat: 1 }), [d] = shaped({ seat: -1 }), deep = (p, y, g) => { let z = -9; for (let i = 0; i < p.length; i += 3) if (Math.abs(P[i + 1] - y) < .03 && Math.abs(P[i]) < .1) z = Math.max(z, p[i + 2] * g); return z; }, broad = p => { let x = 0; for (let i = 0; i < p.length; i += 3) if (Math.abs(P[i + 1] - 1) < .02 && Math.abs(P[i]) < .25) x = Math.max(x, Math.abs(p[i])); return x; };
    assert.ok(deep(a, 1.40, 1) > deep(b, 1.40, 1) + .025); assert.ok(broad(c) > broad(d) + .02, `${broad(c)} ${broad(d)}`); assert.ok(deep(c, 1, -1) > deep(d, 1, -1) + .02, `${deep(c, 1, -1)} ${deep(d, 1, -1)}`);
  });
  test('sloping shoulders are high at the neck and low at the arm', () => { const [a] = shaped({ slope: 1 }); assert.ok(over(a, .1) > over(P, .1) + .01); assert.ok(over(a, .22) < over(P, .22) - .01); });
  test('shoes keep their shape and nothing moves far', () => {
    const [p] = shaped({ mus: -1, fat: 1, slope: 1, taper: 1, calf: -1, top: -1, barrel: 1, seat: 1 }); for (const v of ix.subarray(...groups[2])) for (let k = 0; k < 3; k++) assert.equal(p[v * 3 + k], P[v * 3 + k]);
    for (let i = 0; i < p.length; i++) assert.ok(Math.abs(p[i] - P[i]) < .05);
  });
  test('elbow effort stays on the upper arm and proximal forearm, calf effort at the back', () => {
    const { d } = F.pump;
    const along = (v, from, to) => {
      const side = P[v * 3] > 0 ? 'L ' : 'R ', a = g.H[side + from], e = g.H[side + to].map((x, i) => x - a[i]);
      return e.reduce((sum, x, i) => sum + x * (P[v * 3 + i] - a[i]), 0) / e.reduce((sum, x) => sum + x * x, 0);
    };
    let arm = 0, calf = 0, fore = 0;
    for (let v = 0; v < P.length / 3; v++) {
      const o = v * 3, l = Math.hypot(d[o], d[o + 1], d[o + 2]);
      if (l < .0005) continue;
      assert.ok(l < .02);
      if (P[o + 1] > 1.05) {
        const t = along(v, 'UpperArm', 'Forearm');
        if (t < 1.05) {
          assert.ok(t > 0 && d[o + 2] > -.004);
          arm = Math.max(arm, l);
        } else {
          const f = along(v, 'Forearm', 'Hand');
          assert.ok(f > 0 && f < .65 && l < .005, `forearm at ${f} moved ${l}`);
          fore = Math.max(fore, l);
        }
      } else {
        assert.ok(P[o + 1] > .2 && P[o + 1] < .6 && d[o + 2] < .001);
        calf = Math.max(calf, l);
      }
    }
    assert.ok(arm > .012 && fore > .003 && calf > .005, `${arm} ${fore} ${calf}`);
  });
  test('normals stay one unit long', () => { const [, n] = shaped({ ...Object.fromEntries(SHAPES.map(k => [k, 1])), mus: -1.3, fat: 1.7 }); for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]); assert.ok(l > 124 && l < 129, `${l}`); } });
});
