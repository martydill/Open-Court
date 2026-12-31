// The user's changes to the clubs: moving men, editing them, making them up, and getting all of it back after a visit.
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS, five, rate, show, lin } from '../../src/game/league.js';
import { TYPES, heft, inches } from '../../src/game/physique.js';
import { FACES, SIZE, TALL, number, rosters as R, setFace, setPosition, setDeal, setRating, setTendency, shape, tidy, tints } from '../../src/game/rosters.js';
import { complexion } from '../../src/characters/complexion.js';
import { shoes } from '../../src/game/shoes.js';
import { badges, described, leanings } from '../../src/game/traits.js';
import { founders, strength, unsigned } from '../../src/league/founders.js';
import { Franchise } from '../../src/league/franchise.js';
import { events, game, run } from '../helpers.js';

// a man, or anything else, as text that is the same whatever order it was put together in
const text = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().filter(n => v[n] != null).map(n => [n, v[n]])) : v);
const plain = () => text(TEAMS.map(t => [t.ovr, t.roster.map(({ rev, wears, ...p }) => p)])), START = plain(), nobody = () => R.free.length;
const again = () => { const d = JSON.parse(JSON.stringify(R.pack())), now = plain(); assert.ok(R.load(d)); return now === plain(); };
const edit = (p, fn) => { const d = R.draft(p); fn(d, R.origin(p) || p); R.save(p, d); return p; };
afterEach(() => R.reset());

describe('moving men', () => {
  test('a trade puts each man in the other one’s place', () => {
    const [a, b] = [TEAMS[2].roster[1], TEAMS[9].roster[4]]; assert.equal(R.trade(a, b), ''); assert.equal(TEAMS[2].roster[1], b); assert.equal(TEAMS[9].roster[4], a);
    for (const t of [2, 9]) { assert.equal(TEAMS[t].roster.length, 10); assert.equal(TEAMS[t].ovr, five(TEAMS[t].roster)); }
  });
  test('when a starter leaves, a man from the bench at his position starts', () => {
    const t = TEAMS[4], [gone, sub] = [t.roster[2], t.roster[7]]; assert.equal(R.send(gone, 5), ''); assert.equal(t.roster.length, 9); assert.equal(t.roster[2], sub); assert.equal(new Set(t.roster).size, 9); assert.equal(TEAMS[5].roster.at(-1), gone);
    const deep = t.roster[8], five0 = t.roster.slice(0, 5); R.release(deep); assert.deepEqual(t.roster.slice(0, 5), five0); assert.deepEqual(R.free, [deep]);
  });
  test('no club goes under eight men or over fifteen', () => {
    const t = TEAMS[6]; while (!R.leave(t.roster[9 - R.free.length] || t.roster[0])) assert.equal(R.release(t.roster.at(-1)), ''); assert.equal(t.roster.length, SIZE.least); assert.match(R.release(t.roster[0]), /at least 8/); assert.match(R.send(t.roster[0], 7), /at least 8/);
    for (let i = 0; TEAMS[7].roster.length < SIZE.most; i++) assert.equal(R.send(TEAMS[10 + i].roster[9], 7), ''); assert.match(R.send(TEAMS[20].roster[9], 7), /already have 15/); assert.equal(TEAMS[20].roster.length, 10); assert.match(R.add(R.create(7, 0), 7), /already have 15/);
    assert.equal(R.trade(TEAMS[7].roster[0], t.roster[0]), ''); assert.equal(t.roster.length, SIZE.least);
  });
  test('a free agent can be traded for or signed', () => { const a = TEAMS[1].roster[8], b = TEAMS[2].roster[0]; R.release(a); R.trade(b, a); assert.equal(TEAMS[2].roster[0], a); assert.deepEqual(R.free, [b]); assert.equal(R.send(b, 1), ''); assert.equal(nobody(), 0); assert.equal(TEAMS[1].roster.length, 10); });
  test('nobody shares a number, and he wears his new club’s colours', () => {
    for (const t of TEAMS.slice(1, 14)) R.trade(t.roster[0], TEAMS[29 - t.id].roster[0]); for (const t of TEAMS) assert.equal(new Set(t.roster.map(p => p.num)).size, t.roster.length, t.nick);
    const p = TEAMS.flatMap(t => t.roster).find(q => q.look.shoe[0].join() === lin(TEAMS[+q.key.split('-')[0]].col[0]).join() && R.club(q) === +q.key.split('-')[0] && R.club(q) !== 17); R.send(p, 17); assert.deepEqual(p.look.shoe[0], lin(TEAMS[17].col[0]));
  });
  test('there and back again leaves nothing to undo', () => { const p = TEAMS[3].roster[9]; R.release(p); R.send(p, 3); assert.ok(plain() === START); assert.equal(R.changed, false); assert.equal(R.pack(), null); });
});

describe('editing a man', () => {
  test('ratings change what he is worth, and what his club is', () => {
    const t = TEAMS[11], p = t.roster[0], was = t.ovr; edit(p, d => { for (const k of ['three', 'mid', 'fin', 'han', 'def', 'iq']) setRating(d, k, 99); setRating(d, 'spd', 99); }); assert.equal(p.ovr, rate(p)); assert.ok(p.ovr > 93); assert.equal(show(p, 'spd'), 99); assert.ok(t.ovr > was); assert.ok(R.edited(p) && R.rated(p));
    for (let v = 40; v < 100; v++) { const d = R.draft(p); setRating(d, 'spd', v); assert.equal(show(d, 'spd'), v); }
  });
  test('dunking is independent of jumping', () => { const p = TEAMS[0].roster[0]; edit(p, d => { setRating(d, 'dunk', 90); setRating(d, 'jmp', 40); }); assert.equal(p.a.dunk, 90); });
  test('a style belongs to a position', () => { const p = edit(TEAMS[0].roster[0], d => setPosition(d, 4)); assert.equal(p.arch, 'Rim protector'); assert.equal(p.ovr, rate(p)); });
  test('height, weight and build give a body within what the model can take', () => {
    for (const p of [TEAMS[0].roster[4], TEAMS[8].roster[0], TEAMS[21].roster[9]]) for (const tall of [TALL[0], 78, TALL[1]]) for (const type in TYPES) for (const k of [0, 1, null]) {
      const d = R.draft(p), from = R.origin(p); shape(d, from, { tall }); assert.equal(Math.round(inches(d.s)), tall); shape(d, from, { type }); if (k != null) shape(d, from, { lb: k ? 999 : 0 }); const [lo, hi] = heft(d.s); assert.ok(d.lb >= lo && d.lb <= hi); if (k != null) assert.equal(d.lb, k ? hi : lo);
      for (const [n, v] of Object.entries(d.look.b)) { assert.ok(Number.isFinite(v), n); if (/^(th|ca|ar|fa|ch|cz|wa|wz|hp|leg|arm|hd|sh)$/.test(n)) assert.ok(v > .72 && v < 1.42, `${p.name} ${tall} in ${d.lb} ${type}: ${n} ${v}`); }
    }
  });
  test('trying heights and going back leaves him as he was', () => { const p = TEAMS[5].roster[3], d = R.draft(p), from = R.origin(p), tall = Math.round(inches(p.s)); for (const h of [70, 88, 75, tall]) shape(d, from, { tall: h }); shape(d, from, { lb: p.lb }); assert.equal(d.s, p.s); assert.deepEqual(d.look.b, p.look.b); });
  test('a new name leaves his skin, his shoes and his body alone', () => {
    const p = TEAMS[12].roster[2], was = [complexion(p), shoes(p), p.look.b], name = p.name; edit(p, d => { d.first = 'Zed'; d.name = 'Quill'; }); assert.deepEqual([complexion(p), shoes(p), p.look.b], was); edit(p, (d, from) => shape(d, from, { lb: d.lb + 10 })); assert.equal(p.look.b.slope, was[2].slope);
    R.undo(p); assert.equal(p.name, name); assert.ok(plain() === START);
  });
  test('a new name leaves how he plays alone, and new ratings change it', () => {
    for (const { roster } of TEAMS) for (const p of roster) { const was = described(p); edit(p, d => { d.first = 'Zed'; d.name = 'Quill'; }); assert.deepEqual(described(p), was); } R.reset();
    const p = TEAMS[12].roster[2]; edit(p, d => setRating(d, 'three', 99)); assert.ok(badges(p).includes('deadeye')); edit(p, d => setRating(d, 'three', 60)); assert.ok(!badges(p).includes('deadeye'));
  });
  test('tendencies are kept, cleaned and given back to his ratings', () => {
    const p = TEAMS[3].roster[1], own = leanings(p); edit(p, d => { setTendency(d, 'three', 140); setTendency(d, 'drive', 12.4); }); assert.deepEqual(p.lean, { three: 100, drive: 12 }); assert.equal(leanings(p).three, 1); assert.equal(leanings(p).post, own.post); assert.ok(R.edited(p) && !R.rated(p));
    const kept = JSON.parse(JSON.stringify(R.pack())); R.reset(); assert.equal(p.lean, undefined); assert.ok(R.load(kept)); assert.deepEqual(p.lean, { three: 100, drive: 12 });
    edit(p, d => { setTendency(d, 'three', null); setTendency(d, 'drive', null); }); assert.ok(!('lean' in p) || p.lean === undefined); assert.ok(!R.edited(p)); assert.deepEqual(leanings(p), own); R.reset();
  });
  test('a contract is kept with him when he moves, and goes when it is taken back', () => {
    const p = TEAMS[3].roster[1]; edit(p, d => { setDeal(d, { y: [12000.4, 12600], opt: 'player', rookie: false }); d.been = 0; }); assert.deepEqual(p.deal, { y: [12000, 12600], opt: 'player' }); assert.equal(p.been, 0); assert.ok(R.edited(p)); assert.equal(R.trade(p, TEAMS[5].roster[1]), ''); assert.deepEqual(p.deal.y, [12000, 12600]); assert.equal(R.club(p), 5); R.reset();
    edit(p, d => setDeal(d, { y: [9000] })); const kept = JSON.parse(JSON.stringify(R.pack())); R.reset(); assert.equal(p.deal, undefined); assert.ok(R.load(kept)); assert.deepEqual(p.deal, { y: [9000] }); edit(p, d => setDeal(d, null)); assert.ok(!R.edited(p)); R.reset();
  });
  test('every face can be painted as dark as he is', () => { const d = R.draft(TEAMS[0].roster[1]); for (const f of FACES) { setFace(d, f); const [lo, hi] = tints(f); assert.ok(d.look.tint >= lo && d.look.tint <= hi); } });
  test('names and numbers are kept clean', () => {
    assert.equal(tidy('<img src=x onerror="alert(1)">'), 'img srcx onerroraler'); assert.equal(tidy(' Jean-Luc  O’Neal Jr.'), 'Jean-Luc O’Neal Jr.'); assert.equal(tidy('Žižić'), 'Žižić'); assert.equal(number('#7a5b9'), '75');
    const t = TEAMS[8], d = R.draft(t.roster[0]); assert.equal(R.wrong(d, 8), ''); d.num = t.roster[1].num; assert.match(R.wrong(d, 8), /already wears/); d.num = ''; assert.match(R.wrong(d, 8), /number/); d.name = ' '; assert.match(R.wrong(d, 8), /name/);
  });
  test('undoing him leaves him at his new club, in its colours', () => { const p = TEAMS[1].roster[0]; R.send(p, 2); assert.equal(R.edited(p), false); edit(p, d => setRating(d, 'three', 30)); assert.equal(R.edited(p), true); R.undo(p); assert.equal(R.edited(p), false); assert.equal(R.club(p), 2); assert.equal(new Set(TEAMS[2].roster.map(q => q.num)).size, 11); });
});

describe('making men up', () => {
  test('he joins a club, plays, and can be deleted again', () => {
    const p = R.create(3, 4); assert.equal(R.add(p, 3), ''); assert.equal(p.pos, 4); assert.equal(TEAMS[3].roster.at(-1), p); assert.equal(new Set(TEAMS[3].roster.map(q => q.num)).size, 11); assert.match(R.remove(TEAMS[3].roster[0]), /created/); assert.equal(R.remove(p), ''); assert.ok(plain() === START); assert.notEqual(R.create(3, 0).key, p.key);
  });
});

describe('keeping it', () => {
  const upset = () => { R.trade(TEAMS[0].roster[0], TEAMS[15].roster[3]); R.send(TEAMS[4].roster[1], 9); R.release(TEAMS[20].roster[0]); R.exchange(TEAMS[6].roster[0], TEAMS[6].roster[8]); const a = R.create(22, 2), b = R.create(-1, 1); R.add(a, 22); R.add(b, -1); edit(a, d => { d.name = 'Made'; }); edit(TEAMS[13].roster[2], (d, from) => { d.first = 'New'; shape(d, from, { tall: 86, type: 'Heavy' }); setRating(d, 'three', 91); setFace(d, 'b02'); d.look.hair = null; }); R.release(TEAMS[13].roster[2]); };
  test('a man traded for a free agent changes his colours at his next club, after a visit too, even one from before that was saved', () => {
    const { key } = TEAMS[0].roster.find(p => p.look.arm?.some(Boolean)), next = visit => { R.reset(); const p = TEAMS[1].roster[9], q = R.men.get(key), had = text(q.look.arm); R.release(p); R.trade(p, q); assert.equal(q.wears, 0); if (visit) { const d = JSON.parse(JSON.stringify(R.pack())); visit(d); assert.ok(R.load(d)); assert.equal(R.men.get(key).wears, 0); } const z = R.men.get(key); R.send(z, 2); assert.notEqual(text(z.look.arm), had); return text(z.look); }, right = next();
    assert.equal(next(() => { }), right); assert.equal(next(d => { d.free = d.free.map(([k]) => [k, null]); }), right);
  });
  test('nothing changed, nothing to save', () => { assert.equal(R.pack(), null); assert.ok(R.load(null)); assert.ok(plain() === START); });
  test('all of it comes back', () => { upset(); const free = () => text(R.free.map(p => [p.key, p.name, p.look, p.ovr])), was = free(); assert.ok(again()); assert.ok(free() === was); assert.ok(again()); assert.equal(R.free.length, 3); });
  test('a reset puts everything back', () => { upset(); R.reset(); assert.ok(plain() === START); assert.equal(R.changed, false); assert.equal(R.free.length, 0); });
  test('what can’t be read is left out, and the clubs are as they came', () => {
    const warn = console.warn; console.warn = () => { }; try { upset(); const d = JSON.stringify(R.pack()); for (const spoil of [x => { x.v = 9; }, x => { x.clubs[0].length = 3; }, x => { x.men[Object.keys(x.men)[0]] = { pos: 11 }; }, x => { Object.values(x.made)[0].name = '<b>'; Object.values(x.made)[0].look.head = 'nobody'; }, x => { x.men = 7; x.clubs = 'no'; }]) { const x = JSON.parse(d); spoil(x); assert.equal(R.load(x), false); assert.ok(plain() === START); } } finally { console.warn = warn; }
  });
});

describe('playing with them', () => {
  test('a game runs with changed clubs of any size', () => {
    while (TEAMS[0].roster.length > SIZE.least) R.release(TEAMS[0].roster.at(-1)); while (TEAMS[15].roster.length < SIZE.most) R.add(R.create(15, 0), 15); edit(TEAMS[0].roster[0], (d, from) => shape(d, from, { tall: TALL[1], type: 'Heavy' })); edit(TEAMS[15].roster[4], (d, from) => shape(d, from, { tall: TALL[0], type: 'Slight' }));
    const G = game({ teams: [TEAMS[0], TEAMS[15]], len: 60 }); run(G, 50); assert.ok(G.p.every(p => Number.isFinite(p.x) && Number.isFinite(p.z))); assert.equal(G.bench.pool[1].length, SIZE.most); assert.ok(Array.isArray(events(G, 'sub')));
  });
  test('a new league begins with them', () => {
    const star = TEAMS[0].roster[0], hurt = TEAMS[2].roster[3], base = founders()[7][1].ovr; R.send(star, 5); R.release(hurt); edit(TEAMS[7].roster[1], d => { d.name = 'Changed'; }); edit(TEAMS[8].roster[2], d => { for (const k of ['three', 'mid', 'fin', 'def', 'iq', 'han']) setRating(d, k, 99); }); R.exchange(star, TEAMS[5].roster[0]); assert.equal(founders()[5][0].name, star.name); assert.equal(strength(5), five(founders()[5])); assert.equal(founders()[7][1].ovr, base, 'a new name leaves his ratings on the league’s scale'); assert.equal(unsigned().length, 1);
    while (TEAMS[6].roster.length < SIZE.most) R.add(R.create(6, 1), 6); const best = TEAMS[8].roster[2], L = Franchise.create({ user: 5, seed: 3 }), named = (t, n) => (t < 0 ? L.market.agents() : L.roster(t)).find(p => p.name === n); assert.ok(named(5, star.name)); assert.ok(named(7, 'Changed')); assert.ok(named(-1, hurt.name)); assert.equal(named(8, best.name).ovr, best.ovr); for (const t of L.s.teams) assert.equal(t.men.length, 15);
    assert.ok(L.people.all.every(p => p.wears === undefined && p.rev === undefined)); assert.equal(L.open(), ''); for (let i = 0; i < 12; i++) L.playDay(); JSON.parse(JSON.stringify(L.s));
  });
});
