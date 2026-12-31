// Men who share a head have skin of their own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HEADS, TEAMS } from '../src/game/league.js';
import { age, complexion, paint, shaves, visualYears } from '../src/characters/complexion.js';
import { refinement } from '../src/characters/likeness.js';
const men = TEAMS.flatMap(t => t.roster), key = p => JSON.stringify(complexion(p));

test('no two players in the league have the same skin', () => { assert.equal(new Set(men.map(key)).size, men.length); });

test('a player keeps his skin when he changes club and number', () => { const p = men[7]; assert.equal(key({ ...p, num: '99', key: 'L7', gear: [] }), key(p)); });

test('every amount stays within what the shader expects', () => {
  for (const p of men) {
    const s = complexion(p); for (const k of ['pores', 'uneven', 'brow', 'frown', 'eyes', 'smile', 'pits', 'bumps', 'oil']) assert.ok(s[k] >= 0 && s[k] <= 1, `${p.name} ${k} ${s[k]}`);
    assert.ok(s.relief > .8 && s.relief < 1.2 && s.shine > .75 && s.shine < 1.25); assert.ok(Number.isInteger(s.rows) && s.rows >= 2 && s.rows <= 5); if (s.scar) assert.ok(s.scar.length === 4 && s.scar.every(Number.isFinite) && s.scar[3] > 0);
  }
});

test('undated players mostly look in their twenties, with the same age after a rename or trade', () => {
  const players = men.filter(p => p.age == null), years = players.map(visualYears);
  assert.ok(years.filter(y => y >= 20 && y < 30).length >= .85 * players.length);
  assert.ok(years.some(y => y >= 34));
  for (const p of players) {
    const traded = { ...p, first: 'New', name: 'Name', key: 'X-2', num: '57', look: { ...p.look, who: [p.first, p.name] } };
    assert.equal(visualYears(traded), visualYears(p));
  }
});

test('a supplied age overrides the fallback, without changing scars or the pattern of pores', () => {
  for (const p of men) {
    const samples = [19, 22, 27, 31, 36, 42].map(years => {
      const man = { ...p, age: years };
      assert.equal(visualYears(man), years);
      return complexion(man);
    });
    for (const [i, skin] of samples.entries()) {
      assert.deepEqual(skin.scar, samples[0].scar);
      assert.equal(skin.seed, samples[0].seed);
      if (i) assert.ok(skin.young < samples[i - 1].young);
    }
  }
});

test('most players look young, and a few like veterans', () => {
  const ages = men.map(age), share = f => ages.filter(f).length / ages.length; assert.ok(ages.every(a => a >= 0 && a <= 1)); assert.ok(share(a => a < .2) > .7 && share(a => a < .2) < .9, `${share(a => a < .2)}`); assert.ok(share(a => a > .6) > .04, `${share(a => a > .6)}`);
  const lines = l => l.map(complexion).reduce((t, s) => t + s.brow + s.frown + s.eyes + s.smile, 0) / l.length; assert.ok(lines(men.filter(p => age(p) > .6)) > 4 * lines(men.filter(p => age(p) < .2)));
  for (const p of men) { assert.equal(complexion(p).young, 1 - age(p)); assert.equal(age({ ...p, first: 'New', name: 'Name', look: { ...p.look, who: [p.first, p.name] } }), age(p)); }
});

test('faces range from smooth to lined, and only some are marked', () => {
  const all = men.map(complexion), share = f => all.filter(f).length / all.length;
  assert.ok(share(s => s.brow < .05) > .4 && share(s => s.brow > .3) > .03); for (const f of [s => s.scar, s => s.pits, s => s.bumps]) assert.ok(share(f) > .08 && share(f) < .45, `${share(f)}`);
});

test('beards and marks stay within what the shader expects, and a new shirt changes none', () => {
  for (const p of men) for (const pale of [true, false]) {
    const d = paint(p, pale); assert.deepEqual(paint({ ...p, num: '99', key: 'L7' }, pale), d); assert.ok(d.beard.length === 4 && [...d.beard, d.thick, d.low, d.flush, d.freckles, d.rings, d.patchy].every(v => v >= 0 && v <= 1), p.name); assert.ok(Math.abs(d.lips) <= 1); assert.ok(d.brows >= .6 && d.brows <= 1.4);
    assert.ok(d.color.length === 3 && d.color.every(v => v >= 0 && v < 1)); assert.ok(d.moles.length <= 3); for (const [x, y, r] of d.moles) assert.ok(Math.abs(x) < .25 && y > .13 && y < .67 && r > .002 && r < .007);
  }
});

test('eyebrows go with the hair of a man with light skin, and stay as they are on others', () => {
  for (const p of men) { const { hair } = p.look, a = paint(p, true).arch; assert.equal(a[3], hair ? 1 : 0); if (hair) hair[2].forEach((v, i) => assert.ok(a[i] < v && a[i] > v * .4, p.name)); assert.equal(paint(p, false).arch[3], 0); }
});

test('some are shaved, some have a beard, and a head that comes with one never gets a second', () => {
  const kinds = {}, generated = new Set(), all = men.map(p => [p.look.head, paint(p, false), shaves(p)]);
  for (const [i, [head, d, off]] of all.entries()) {
    const k = d.beard.join(), custom = refinement(men[i])?.paint?.beard;
    kinds[k] = (kinds[k] || 0) + 1;
    if (custom) assert.deepEqual(d.beard, custom);
    else generated.add(k);
    if (['O5', 'a15', 'k15', 'k18'].includes(head)) assert.equal(k, '0,0,0,0', head);
    if (head === 'D1' && !off) assert.notEqual(k, '1,1,0,0');
  }
  assert.deepEqual(generated, new Set(['0,0,0,0', '0,1,0,0', '0.35,0.25,1,0', '1,0,0,0', '1,1,0,0', '1,1,1,1']));
  assert.ok(kinds['0,0,0,0'] > men.length * .25 && kinds['0,0,0,0'] < men.length * .65, JSON.stringify(kinds)); assert.ok(new Set(all.map(([h, d]) => h + d.beard.join() + d.seed)).size === men.length);
});

test('all selectable heads keep the same player’s age and markings across detail levels', () => {
  const ids = new Set(Object.values(HEADS).flat());
  for (const man of men.slice(0, 12)) {
    const base = complexion(man);
    for (const head of ids) {
      const skin = complexion({ ...man, look: { ...man.look, head } });
      assert.equal(skin.young, base.young);
      assert.equal(skin.seed, base.seed);
      assert.deepEqual(skin.scar, base.scar);
      for (const k of ['detail', 'pores', 'uneven']) assert.ok(skin[k] >= 0 && skin[k] <= 1, head + ' ' + k);
    }
  }
});

test('smooth scans receive more detail than scans with pronounced pores', () => {
  for (const man of men.slice(0, 12)) {
    const skin = head => complexion({ ...man, look: { ...man.look, head } });
    const soft = skin('m05'), medium = skin('b03'), crisp = skin('O4');
    assert.ok(soft.detail > medium.detail && medium.detail > crisp.detail);
    assert.ok(soft.pores > crisp.pores);
  }
});
