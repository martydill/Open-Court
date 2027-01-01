// Each mode runs on its own page. Select the women's page before importing
// the roster or anything (including test helpers) that reads it.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = { search: '?mode=women' };
const { TEAMS, FIRST } = await import('../../src/game/league.js');
const { inches, weigh, canRise } = await import('../../src/game/physique.js');
const { read, write } = await import('../../src/game/leaguefile.js');
const { complexion, paint, visualYears } = await import('../../src/characters/complexion.js');
const { bones, mould } = await import('../../src/characters/bones.js');
const { fringeStyle, tieDepth, tieStyle } = await import('../../src/characters/barber.js');
const { bearing } = await import('../../src/characters/bearing.js');
const { Face, EX } = await import('../../src/animation/face.js');
const { bend, eased, skull } = await import('../../src/characters/skull.js');
const { likeness, refinement } = await import('../../src/characters/likeness.js');
const { dunkSkill } = await import('../../src/game/ratings.js');
const { shape, setRating } = await import('../../src/game/rosters.js');
const { tr } = await import('../../src/i18n.js');
const { empty, HOOP, put, DT } = await import('../helpers.js');
const { league, season, playoffs, summer } = await import('../league/helpers.js');
const { Franchise } = await import('../../src/league/franchise.js');
const { store, loadChoice } = await import('../../src/app/settings.js');

test('the 15 markets have distinct clubs and complete, editable rosters', () => {
  assert.deepEqual(TEAMS.map(t => t.city).sort(), [
    'Atlanta', 'Chicago', 'Dallas', 'Indianapolis', 'Las Vegas', 'Los Angeles',
    'Minneapolis', 'New York', 'Phoenix', 'Portland', 'San Francisco', 'Seattle',
    'Toronto', 'Uncasville', 'Washington'
  ]);
  for (const k of ['abbr', 'nick']) assert.equal(new Set(TEAMS.map(t => t[k])).size, 15);
  for (const t of TEAMS) {
    assert.equal(t.roster.length, 10);
    assert.equal(new Set(t.roster.map(p => p.num)).size, 10);
    for (const p of t.roster) {
      assert.ok(FIRST.includes(p.first));
      assert.ok(inches(p.s) > 64 && inches(p.s) < 82);
      assert.ok(p.lb >= 115 && p.lb <= 240);
      assert.ok(Math.abs(p.lb - weigh(p.s, p.look.b)) < .1);
      assert.ok(paint(p).beard.every(x => !x));
      assert.ok(p.a.dunk >= 25 && p.a.dunk <= 99);
      assert.equal(dunkSkill(p) > 0, canRise(p));
    }
  }
  const n = TEAMS.flatMap(t => t.roster).filter(p => dunkSkill(p) > 0).length;
  assert.ok(n > 0 && n < 8);
  assert.deepEqual(read(write()).notes, []);
});

test('undated portraits stay in their twenties while league portraits follow the season age', () => {
  const years = new Set();
  for (const p of TEAMS.flatMap(t => t.roster)) {
    const year = visualYears(p);
    years.add(year);
    assert.ok(year >= 20 && year < 30, p.name);
    const traded = { ...p, first: 'New', name: 'Name', look: { ...p.look, who: [p.first, p.name] } };
    assert.equal(visualYears(traded), year);
    const older = { ...traded, age: 36 };
    assert.equal(visualYears(older), 36);
    assert.ok(complexion(older).young < complexion(p).young);
    assert.equal(complexion(older).seed, complexion(p).seed);
  }
  assert.equal(years.size, 10);
});

test('loose locks follow the original cut and stay clear of a headband', () => {
  const styles = new Set();
  for (const p of TEAMS.flatMap(t => t.roster)) {
    const cut = fringeStyle(p);
    const look = { ...p.look, who: [p.first, p.name] };
    assert.deepEqual(fringeStyle({ first: 'New', name: 'Name', look }), cut);
    if (p.first === 'Melina' || !tieStyle(p)) {
      assert.equal(cut, null);
      continue;
    }
    styles.add(cut.style);
    assert.equal(fringeStyle({ look: { ...look, band: 1 } }).style, 'temple');
    assert.ok(cut.length > .10 && cut.length < .18);
    if (cut.style === 'plait') assert.equal(look.hair[0], 'braids');
    if (cut.style === 'part') assert.equal(look.hair[0], 'swept');
  }
  assert.deepEqual([...styles].sort(), ['curl', 'part', 'plait', 'temple']);
});

test('most players wear a low ponytail and keep their tie after a rename', () => {
  const roster = TEAMS.flatMap(t => t.roster);
  let loose = 0, plaits = 0, buns = 0;
  for (const p of roster) {
    const [style, height] = p.look.hair;
    assert.ok(height <= .027);
    const tie = tieStyle(p);
    if (!tie) {
      assert.equal(style, 'fro');
      continue;
    }
    const look = { ...p.look, who: [p.first, p.name] };
    assert.deepEqual(tieStyle({ first: 'Another', name: 'Name', look }), tie);
    assert.ok(tie.height >= 1.89 && tie.height < 1.95);
    if (tie.bun) buns++;
    else if (tie.braid) plaits++;
    else loose++;
  }
  assert.ok(loose > roster.length / 2);
  assert.ok(plaits > 0 && buns > 0 && loose + plaits >= .8 * roster.length);
});

test('the tie sits inside the fitted hair at the back of the head', () => {
  const point = (x, y, z) => ({ at: [x, y, z], t: [0, 0, -.010] });
  const pts = [point(.006, 1.91, -.100), point(-.006, 1.91, -.090),
    point(0, 1.91, .11), point(.067, 1.91, -.05), point(0, 1.94, -.077)];
  assert.ok(Math.abs(tieDepth(pts, 1.91) + .0935) < 1e-6);
  assert.ok(tieDepth(pts, 1.94) > -.077);
  assert.ok(tieDepth([], 1.91) < -.08);
  assert.equal(tieStyle({ look: {} }), null);
});

test('matching an original name and head from the men’s league keeps women’s grooming', () => {
  const p = TEAMS[0].roster[0];
  for (const [who, head] of [[['Dorian', 'Calder'], 'hero'], [['Cyrus', 'Duarte'], 'D4']]) {
    const player = { ...p, look: { ...p.look, who, head } };
    assert.equal(likeness(player), null);
    assert.equal(refinement(player), null);
    assert.deepEqual(paint(player).beard, [0, 0, 0, 0]);
  }
});

test('the lower face tapers from the cheeks and keeps each player’s profile', () => {
  // Measure the jaw, cheek, chin and lip on the same neutral head so the
  // original scan cannot hide a change to the sculpt or the skull bend.
  const points = Float32Array.of(.054, 1.790, .083, .064, 1.850, .083, 0, 1.765, .125, 0, 1.803, .131);
  const sites = [0, 1, 2, 3], widths = [];
  for (const p of TEAMS.flatMap(t => t.roster)) {
    const d = mould(new Float32Array(points.length), sites, points, bones(p), () => null);
    const shape = bend(skull(p)), face = points.map((x, i) => x + d[i]);
    const [jaw, cheek, chin, lip] = sites.map(i => shape(face.subarray(3 * i, 3 * i + 3)));
    assert.ok(cheek[0] - jaw[0] > .009, p.name);
    assert.ok(lip[2] - chin[2] > .005 && lip[2] - chin[2] < .015, p.name);
    widths.push(jaw[0]);
  }
  assert.ok(Math.max(...widths) - Math.min(...widths) > .006);
});

test('the jaw curves up from the chin to the cheek on both sides of the face', () => {
  for (const side of [-1, 1]) {
    const points = Float32Array.of(0, 1.753, .110, side * .035, 1.762, .094,
      side * .049, 1.776, .080, side * .065, 1.800, .048);
    const sites = [0, 1, 2, 3];
    for (const p of TEAMS.flatMap(t => t.roster)) {
      const d = mould(new Float32Array(points.length), sites, points, bones(p), () => null);
      const place = bend(skull(p)), face = points.map((v, i) => v + d[i]);
      const [chin, pad, jaw, cheek] = sites.map(i => place(face.subarray(i * 3, i * 3 + 3)));
      const angle = (a, b) => Math.atan2(b[1] - a[1], side * (b[0] - a[0]));
      assert.ok(chin[1] < pad[1] && pad[1] < jaw[1] && jaw[1] < cheek[1], p.name);
      // The underside is shallow. Either jaw segment can be steeper,
      // but a kink of more than 12 degrees shows up in the silhouette.
      assert.ok(angle(chin, pad) < angle(pad, jaw), p.name);
      assert.ok(Math.abs(angle(pad, jaw) - angle(jaw, cheek)) < Math.PI / 15, p.name);
    }
  }
});

test('the fitted chin compensates for scan height without moving the lids or neck', () => {
  const k = skull(TEAMS[0].roster[0]), original = bend(k);
  const rest = Float32Array.of(-.033, 1.872, .115, .033, 1.872, .115, 0, 1.759, .110, 0, 1.700, .032,
    .033, 1.872, .116); // the last point belongs to a separate eye mesh
  const at = [0, 1, 2, 3, 4];
  for (const shift of [-.010, .010]) {
    const scan = rest.slice();
    scan[7] += shift;
    scan[12] += .030;
    const fit = eased(k, scan, rest, at, 4);
    assert.deepEqual(fit, eased(k, scan, rest, at.slice(0, 4)));
    const place = bend(fit), chin = scan.subarray(6, 9);
    const change = place(chin)[1] - original(chin)[1];
    assert.ok(change * shift < 0 && Math.abs(change) < Math.abs(shift));
    for (const i of [0, 3, 9]) {
      const point = scan.subarray(i, i + 3);
      assert.deepEqual(place(point), original(point));
    }
  }
  assert.deepEqual(eased(k, rest, rest, [0, 1]), k);
});

test('individual jaw shapes and resting lids survive fitting to the women’s roster', () => {
  const square = [], tapered = [];
  for (const p of TEAMS.flatMap(t => t.roster)) {
    const { face } = skull(p), { angle } = bones(p).contour, { lid } = bearing(p);
    assert.ok(lid > 0 && lid < .35, p.name);
    if (face === 'square') square.push(angle);
    if (face === 'heart' || face === 'diamond') tapered.push(angle);
  }
  // The angle opens the corner of a square jaw and brings it in on
  // tapered faces. Measuring after narrowing the scan flattens both.
  assert.ok(square.filter(x => x > 0).length > square.length / 2);
  assert.ok(tapered.filter(x => x < 0).length > tapered.length / 2);
});

test('the cheeks lead a grin and the jaw stays relaxed for the rest of the celebration', () => {
  const G = empty(), p = G.p[0], face = new Face(p);
  p.cel = { k: 'hype', len: 3, t: 0 };
  face.sigh = face.idle = face.bl = 10;
  const weight = name => face.w[EX.indexOf(name)];
  const advance = t => {
    while (p.cel.t < t) {
      p.cel.t += DT;
      face.update(G, DT);
    }
  };
  advance(.15);
  assert.ok(weight('smile') > .12);
  assert.ok(weight('jaw') < .01 && weight('shut') > .95);
  for (const t of [.9, 1.4, 2, 2.6]) {
    advance(t);
    assert.ok(weight('smile') > .65);
    assert.ok(weight('jaw') > .04 && weight('jaw') < .12);
    assert.ok(weight('shut') < .1);
    assert.ok(weight('blink') > face.b.lid);
  }
});

test('the lips relax between breaths during a run and settle after it', () => {
  const G = empty(), p = G.p[0], face = new Face(p), part = EX.indexOf('part');
  G.phase = 'live';
  face.idle = face.sigh = face.glance = 30;
  face.br = 0;
  p.vx = 6.5;
  const tick = () => { face.update(G, DT); return face.w[part]; };
  const running = Array.from({ length: 240 }, tick).slice(120);
  assert.ok(Math.max(...running) - Math.min(...running) > .08);
  p.vx = 0;
  for (let i = 0; i < 300; i++) tick();
  assert.ok(tick() < Math.min(...running));
});

test('only a rare eligible player with a running start dunks on an open drive', () => {
  for (const [eligible, distance, speed, dunk] of [[false, 2.5, 4.8, false], [true, 1.4, 0, false], [true, 2.5, 4.8, true]]) {
    const G = empty(), p = G.team(0).find(p => (dunkSkill(p) > 0) === eligible);
    put(p, 0, HOOP - distance, { vz: speed });
    G.phase = 'live'; G.poss = 0; G.give(p, 'hold'); G.poseAll(DT);
    G.shooting.shoot(p);
    assert.equal(p.act.name, 'layup');
    assert.equal(!!p.act.dunk, dunk);
  }
});

test('the editor checks reach again after height or jumping changes', () => {
  const from = TEAMS[0].roster.find(p => dunkSkill(p) > 0), d = structuredClone(from);
  assert.ok(dunkSkill(d) > 0);
  setRating(d, 'jmp', 79);
  assert.equal(dunkSkill(d), 0);
  setRating(d, 'jmp', 99);
  setRating(d, 'dunk', 99);
  assert.equal(dunkSkill(d), 1);
  shape(d, from, { tall: 68 });
  assert.equal(dunkSkill(d), 0);
});

test('player wording leaves names and the mode selector alone', () => {
  assert.equal(tr('Men’s'), 'Men’s');
  assert.equal(tr('{name} makes both his shots.', { name: 'He' }), 'He makes both her shots.');
});

test('league schedule, Cup, playoffs, draft and following season', () => {
  const L = league(511, 14), { s } = L;
  assert.equal(s.games.length, 330);
  assert.equal(s.extra.filter(g => g.pre).length, 30);
  for (const t of TEAMS) {
    const pre = s.extra.filter(g => g.pre && (g.h === t.id || g.a === t.id));
    assert.equal(new Set(pre.map(g => g.d)).size, 4);
    const games = s.games.filter(g => g.h === t.id || g.a === t.id);
    assert.equal(games.length, 44);
    assert.equal(games.filter(g => g.h === t.id).length, 22);
    assert.equal(new Set(games.map(g => g.d)).size, 44);
  }
  season(L);
  assert.ok(TEAMS[s.cup.champ]);
  assert.ok(s.teams.every(t => t.w + t.l === 44));
  assert.equal(s.playoffs.seeds.flat().length, 8);
  playoffs(L);
  assert.ok(TEAMS[s.playoffs.champion]);
  assert.deepEqual(s.playoffs.series.map(x => x.need), [2, 2, 2, 2, 3, 3, 4]);
  summer(L, phase => { if (phase === 'opts') assert.equal(s.draft.at, 30); });
  assert.equal(s.phase, 'pre');
  assert.equal(s.games.length, 330);
  assert.ok(L.people.all.every(p => FIRST.includes(p.first) && p.a.dunk >= 25 && (dunkSkill(p) === 0 || canRise(p))));
});

test('a new player can begin a career with the last club', () => {
  const man = structuredClone(TEAMS[0].roster[0]);
  const L = Franchise.create({ seed: 112, career: { man, start: 'second', club: 14 } });
  assert.equal(L.s.user, 14);
});

test('matchups and edits stay independent of the original league', () => {
  const data = new Map([['opencourt.league', '{"me":25}']]);
  globalThis.localStorage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  try {
    assert.equal(loadChoice(false).me, 0);
    store('league', { me: 14 });
    assert.equal(loadChoice(false).me, 14);
    assert.equal(data.get('opencourt.league'), '{"me":25}');
    store('rosters', { changed: true });
    assert.ok(!data.has('opencourt.rosters'));
  } finally { delete globalThis.localStorage; }
});

test('every fitted head and its eyes share a scale, and the portrait keeps a closed resting mouth', () => {
  const p = empty().p[0], { rig } = p, face = new Face(p);
  const bones = rig.L.bones.flatMap(({ n, k }, i) => n === 'Head' || k === 4 ? [i] : []);
  for (const name of ['Head', 'LEye', 'REye', 'MJaw']) assert.ok(bones.some(i => rig.L.bones[i].n === name));
  const smiles = new Set();
  for (const pl of TEAMS.flatMap(t => t.roster)) {
    const build = pl.look.b, saved = build.hd;
    p.pl = pl;
    rig.shape(build);
    assert.equal(saved, build.hd);
    assert.ok(rig.hd > saved && rig.hd < 1.1 * saved);
    for (const i of bones) {
      for (const axis of [0, 4, 8]) assert.equal(rig.st[i][axis], Math.fround(rig.hd));
    }
    face.portrait([0, 1.8, 3]);
    const smile = face.w[EX.indexOf('smile')];
    assert.ok(smile >= 0 && smile < .3);
    smiles.add(smile);
    assert.equal(face.w[EX.indexOf('jaw')], 0);
    assert.equal(face.w[EX.indexOf('shut')], 1);
    assert.equal(face.w[EX.indexOf('blink')], rig.eye[2]);
  }
  assert.ok(smiles.size > 10);
});
