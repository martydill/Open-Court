import { ENDS, KICKS } from '../src/animation/jumpers.js';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS, STYLE, CONF, DIVS, POS, POSN, RATINGS, show, feet, lum, lin, shotStyle } from '../src/game/league.js';
import { BUILD } from '../src/game/builds.js';
import { TYPES } from '../src/game/physique.js';

const PINNED = {
  1: [
    '30 Ahmad Marlowe 85',
    '9 Obi Desrosiers 79',
    '20 Harlan Varga 81',
    '23 Grant Onwudiwe 76',
    '11 Jasper Callaway 78',
    '0 Moses Dacosta 77',
    '24 Rafe Hollis 75',
    '10 Gabe Darrow 78',
    '35 Adrian Kruger 75',
    '2 Simon Aldous 72'
  ],
  29: [
    '10 Musa Kettering 88',
    '28 Finn Barnaby 84',
    '32 Javon Buckley 86',
    '21 Ezra Veracruz 78',
    '4 Griffin Nkemelu 86',
    '7 Pablo Underhill 80',
    '50 Trey Petrov 79',
    '14 Vaughn Hargrove 79',
    '30 Marquise Vasile 76',
    '25 Lucian Boateng 76'
  ]
};
const everyone = TEAMS.flatMap(t => t.roster);

describe('clubs', () => {
  test('thirty clubs, five to each division', () => {
    assert.equal(TEAMS.length, 30);
    for (let c = 0; c < CONF.length; c++) for (let d = 0; d < DIVS[c].length; d++)
      assert.equal(TEAMS.filter(t => t.conf === c && t.div === d).length, 5, `${CONF[c]} ${DIVS[c][d]}`);
  });
  test('ids match the array index, which saved line-ups depend on', () => TEAMS.forEach((t, i) => assert.equal(t.id, i)));
  test('names, abbreviations and arenas are unique', () => {
    for (const f of [t => t.nick, t => t.abbr, t => t.arena.name]) assert.equal(new Set(TEAMS.map(f)).size, 30);
    const cities = TEAMS.map(t => t.city); assert.deepEqual(cities.filter((c, i) => cities.indexOf(c) !== i), ['Los Angeles'], 'only Los Angeles has two clubs');
    for (const t of TEAMS) assert.match(t.abbr, /^[A-Z]{3}$/);
  });
  test('every coach has a known style', () => { for (const t of TEAMS) assert.ok(STYLE[t.coach.style], `${t.nick}: ${t.coach.style}`); });
  test('every style has five tendencies from -1 to 1', () => {
    for (const k in STYLE) { assert.equal(STYLE[k].length, 5, k); for (const v of STYLE[k]) assert.ok(v >= -1 && v <= 1, k); }
  });
  test('club rating is the rounded average of the starting five', () => {
    for (const t of TEAMS) assert.equal(t.ovr, Math.round(t.roster.slice(0, 5).reduce((a, p) => a + p.ovr, 0) / 5));
  });
  test('every kit has five colours and lettering that stands out from the shirt', () => {
    for (const t of TEAMS) for (const k of ['home', 'away', 'alt']) {
      const kit = t.kits[k]; assert.equal(kit.length, 5);
      for (const c of kit) assert.match(c, /^#[0-9a-f]{6}$/i, `${t.nick} ${k}`);
      assert.notEqual(kit[0], kit[3], `${t.nick} ${k}: lettering is the shirt colour`);
    }
  });
});

describe('rosters', () => {
  test('ten players, two at each position, starters first', () => {
    for (const t of TEAMS) assert.deepEqual(t.roster.map(p => p.pos), [0, 1, 2, 3, 4, 0, 1, 2, 3, 4], t.nick);
    assert.equal(POS.length, 5); assert.equal(POSN.length, 5);
  });
  test('keys are club-slot and unique', () => {
    for (const t of TEAMS) t.roster.forEach((p, i) => assert.equal(p.key, `${t.id}-${i}`));
    assert.equal(new Set(everyone.map(p => p.key)).size, 300);
  });
  test('no number is shared within a club and no surname within the league', () => {
    for (const t of TEAMS) assert.equal(new Set(t.roster.map(p => p.num)).size, 10, t.nick);
    assert.equal(new Set(everyone.map(p => p.name)).size, 300);
  });
  test('ratings stay in range', () => {
    for (const p of everyone) {
      for (const k of ['three', 'mid', 'fin', 'han', 'def', 'blk', 'jmp', 'reb', 'ft', 'end', 'iq']) assert.ok(Number.isInteger(p.a[k]) && p.a[k] >= 25 && p.a[k] <= 98, `${p.name} ${k}=${p.a[k]}`);
      assert.ok(p.a.spd > 5 && p.a.spd < 7.2, `${p.name} speed ${p.a.spd}`);
      assert.ok([0, 1].includes(p.a.dunk));
      assert.ok(p.s > .9 && p.s < 1.15, `${p.name} scale ${p.s}`);
      assert.ok(p.ovr >= 50 && p.ovr <= 99, `${p.name} overall ${p.ovr}`);
    }
  });
  test('dunkers can jump and the rest are kept below the rim', () => { for (const p of everyone) assert.ok(p.a.dunk ? p.a.jmp >= 62 : p.a.jmp <= 67, p.name); });
  test('bigs are taller, block and rebound more; guards handle better', () => {
    const avg = (pos, f) => { const l = everyone.filter(p => p.pos === pos); return l.reduce((a, p) => a + f(p), 0) / l.length; };
    assert.ok(avg(4, p => p.s) > avg(0, p => p.s));
    assert.ok(avg(4, p => p.a.blk) > avg(0, p => p.a.blk) + 20);
    assert.ok(avg(4, p => p.a.reb) > avg(0, p => p.a.reb) + 20);
    assert.ok(avg(0, p => p.a.han) > avg(4, p => p.a.han) + 20);
  });
  test('starters are better than the bench', () => {
    for (const t of TEAMS) { const m = l => l.reduce((a, p) => a + p.ovr, 0) / 5; assert.ok(m(t.roster.slice(0, 5)) > m(t.roster.slice(5)), t.nick); }
  });
  test('the hand-made starters are kept as written', () => {
    assert.deepEqual(TEAMS[0].roster.slice(0, 5).map(p => p.name), ['Calder', 'Imani', 'Voss', 'Okoro', 'Brandt']);
    assert.deepEqual(TEAMS[15].roster.slice(0, 5).map(p => p.name), ['Dray', 'Soto', 'Lind', 'Marsh', 'Kovac']);
    const c = TEAMS[0].roster[0]; assert.deepEqual([c.num, c.s, c.a.spd, c.a.three, c.a.mid, c.a.fin, c.a.han, c.a.def, c.a.blk, c.a.dunk], ['7', 1, 6.5, 88, 86, 84, 92, 80, 48, 1]);
  });
  test('the generated rosters do not drift', () => {
    // A change here means every club has different players and saved line-ups point at strangers.
    assert.deepEqual(TEAMS[1].roster.map(p => `${p.num} ${p.first} ${p.name} ${p.ovr}`), PINNED[1]);
    assert.deepEqual(TEAMS[29].roster.map(p => `${p.num} ${p.first} ${p.name} ${p.ovr}`), PINNED[29]);
  });
});

describe('shooting form', () => {
  test('every player has a usable form', () => {
    for (const { name, form: f } of everyone) {
      assert.ok(f.one >= 0 && f.one <= 1, name); assert.ok(f.dip >= 0 && f.dip <= 1, name);
      assert.ok(f.tempo > .9 && f.tempo < 1.1, name); assert.ok(f.hold >= .85 && f.hold <= 1.15, name);
      assert.ok(Object.hasOwn(KICKS, f.kick) && ENDS.includes(f.end), name); assert.ok(f.turn >= 0 && f.turn <= .42 && f.back >= 0 && f.back <= 1, name);
    }
  });
  test('the two known left-handers are left-handed, and lefties are a minority', () => {
    assert.equal(TEAMS[0].roster[1].left, true); assert.equal(TEAMS[15].roster[3].left, true);
    const n = everyone.filter(p => p.left).length; assert.ok(n > 10 && n < 60, `${n} left-handers`);
  });
  const style = (f, left = false) => shotStyle({ left, form: { one: .5, hi: 0, out: 0, ...f } });
  test('shotStyle puts the form into words', () => {
    assert.equal(style({}), 'Right-handed, quick set shot, normal release');
    assert.equal(style({ one: .9, hi: .05 }, true), 'Left-handed, one-motion shot, high release');
    assert.equal(style({ one: .1, hi: -.05, out: .08 }), 'Right-handed, two-motion shot, low release, ball well out in front');
    assert.equal(style({ out: -.03 }), 'Right-handed, quick set shot, normal release, ball close to the body');
  });
});

describe('helpers', () => {
  test('lum runs from black to white and weighs green most', () => {
    assert.equal(lum('#000000'), 0); assert.ok(Math.abs(lum('#ffffff') - 1) < 1e-9);
    assert.ok(lum('#00ff00') > lum('#ff0000') && lum('#ff0000') > lum('#0000ff'));
  });
  test('lin undoes the display gamma', () => { const [r, g, b] = lin('#ff8000'); assert.equal(r, 1); assert.ok(Math.abs(g - (128 / 255) ** 2.2) < 1e-12); assert.equal(b, 0); });
  test('feet gives a height in feet and inches', () => {
    assert.equal(feet(1), `6'6"`); assert.equal(feet(.95), `6'2"`); assert.equal(feet(1.08), `7'0"`);
    for (const p of everyone) assert.match(feet(p.s), /^[5-7]'(\d|1[01])"$/);
  });
  test('show puts speed on the same 40-99 scale and passes the rest through', () => {
    const p = TEAMS[0].roster[0]; assert.equal(show(p, 'three'), 88); assert.equal(show(p, 'spd'), 93);
    assert.equal(show({ a: { spd: 9 } }, 'spd'), 99); assert.equal(show({ a: { spd: 3 } }, 'spd'), 40);
    for (const [k] of RATINGS) assert.equal(typeof show(p, k), 'number', k);
  });
  test('the hand-made builds are complete', () => {
    for (const k in BUILD) { const { b, w } = BUILD[k]; for (const m of ['leg', 'arm', 'hd']) assert.ok(b[m] > .7 && b[m] < 1.3, `${k}.${m}`); assert.ok(TYPES[w.type], k); assert.ok(w.lb > 150 && w.lb < 300 && w.fat > .05 && w.fat < .22 && Math.abs(w.frame) <= 1, k); }
  });
});
