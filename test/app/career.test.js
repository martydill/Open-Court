// A player's career on the page: the player somebody makes, the screens round the year, the report after a game and the time he sits on the bench.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { all, open, until, words } from './screens.js';
import { el } from '../page.js';
import { game } from '../helpers.js';
import { days, playoffs, season } from '../league/helpers.js';
import { NEUTRAL, TEAMS, newcomer } from '../../src/game/league.js';
import { Franchise } from '../../src/league/franchise.js';
import { Dice } from '../../src/league/dice.js';
const { Shift } = await import('../../src/app/shift.js'), { report } = await import('../../src/office/career.js');
const copy = L => new Franchise(JSON.parse(JSON.stringify(L.s)));
const holes = e => (e.kids || []).flatMap(k => k == null || k === false ? [e.className || e.tagName] : typeof k === 'string' ? [] : holes(k)), texts = e => [e.textContent, ...(e.kids || []).flatMap(k => typeof k === 'string' ? [k] : k ? texts(k) : [])].filter(Boolean);
// the office, open on a career. page: which screen
function desk(L, page = 'home') { const { app, said } = open(), O = app.office, root = O.root = document.createElement('div'); document.body.append(root); root.querySelector = s => { const e = all(root, s)[0]; if (e) e.scrollTo = () => { }; return e || (/main|nav/.test(s) ? { scrollTop: 0, scrollLeft: 0, scrollTo() { } } : null); }; O.save = () => { }; O.kind = 'career'; O.L = L; O.go(page); const top = () => O.dialogs.at(-1) || root, find = n => all(top(), 'button').find(b => words(b) === n || b.attrs['aria-label'] === n); return { O, L, root, said, top, find, tap(n) { const b = find(n); assert.ok(b, `no button says ${n}: ${all(top(), 'button').map(words).join(' | ')}`); assert.ok(!b.disabled, `${n} is switched off`); b.click(); } }; }
const dice = new Dice({ rng: 5 }), fresh = Franchise.create({ seed: 5, career: { man: newcomer(() => dice.next(), 'me', 7, 74, NEUTRAL), start: 'first' } });
const at = { camp: copy(fresh) }, L = copy(fresh); L.open(); days(L, s => s.day >= 30); at.autumn = copy(L); season(L); at.playoffs = copy(L); playoffs(L); at.review = copy(L); L.career.p.con = { from: L.s.season, y: [5000], opt: null, optAt: 1, rookie: false, kind: 'min' }; L.career.p.bird = 2; L.s.me.trust = 70; L.toDraft(); L.toOptions(); at.options = copy(L); L.toFreeAgency(); for (let i = 0; i < 5 && !L.s.me.offers.length; i++) L.summerDay(); at.free = copy(L);
{ const over = copy(at.review); over.career.retire(); at.over = over; }

describe('the screens of a career', () => {
  for (const when of Object.keys(at)) test(`are whole: ${when}`, () => { for (const page of ['home', 'me', 'contract', 'roster', 'schedule', 'standings', 'world', 'settings']) { const { root } = desk(copy(at[when]), page); assert.deepEqual(holes(root), [], `${page}, ${when}`); for (const t of texts(root)) assert.doesNotMatch(t, /undefined|NaN|\[object|[{}]/, `${page}, ${when}`); assert.ok(texts(root).length > 12, page); } });
  test('have nothing on them for running a club', () => { for (const page of ['home', 'roster', 'settings']) { const { root, find } = desk(copy(at.autumn), page); for (const n of ['Set the rotation', 'Trades', 'Free agents', 'Draft', 'Finances', 'Waive', 'Go to the roster']) assert.equal(find(n), undefined, `${n} on ${page}`); assert.equal(all(root, 'input').filter(i => i.attrs.type === 'range').length, 0); } const L = copy(at.autumn), { O, top } = desk(L); for (const p of [L.career.p, L.roster(L.s.user).find(p => !L.career.is(p)), L.roster((L.s.user + 1) % 30)[0]]) { O.player(p); assert.doesNotMatch(all(top(), '.acts1').map(words).join(), /Waive|Trade|block|extension|Negotiate/); O.shut(); } });
  test('treat no free agent as his club’s own man', () => { const L = copy(at.autumn), { O, top } = desk(L); O.player(L.market.agents()[0]); const l = texts(top()); assert.ok(l.length > 12); for (const n of ['Training', 'Mood']) assert.ok(!l.includes(n), n); });
  test('no name of a club’s page leads nowhere', () => { const { O, root } = desk(copy(at.autumn), 'finance'); assert.ok(texts(root).includes('The coach')); O.draw(); });
});

describe('what can be done there', () => {
  test('points become ratings', () => { const { L, tap, find, O } = desk(copy(at.autumn), 'me'), { me } = L.s, { p } = L.career; p.a.mid = 60; me.points = 8; O.draw(); assert.equal(words(find('Raise mid-range for 8 points')), '+1 for 8 pts'); tap('Raise mid-range for 8 points'); assert.equal(p.a.mid, 61); assert.equal(me.points, 0); assert.ok(find('Raise mid-range for 8 points').disabled); me.points = 100; O.draw(); tap('Spend them for me'); assert.ok(me.points < 40); });
  test('his free days are his own', () => { const { L, root } = desk(copy(at.autumn), 'me'); all(root, '.line').find(b => words(b).startsWith('Rest')).click(); assert.equal(L.s.me.plan, 'rest'); });
  test('he can ask for a trade and take it back', () => { const { L, tap } = desk(copy(at.autumn), 'contract'); tap('Ask for a trade'); tap('Ask'); assert.equal(L.s.me.to, -1); tap('Take it back'); assert.equal(L.s.me.to, null); });
  test('he signs an extension', () => { const { L, tap, said } = desk(copy(at.options), 'contract'); tap('Sign'); assert.equal(L.s.me.extension, null); assert.ok(L.career.p.con.y.length > 1); assert.match(said.at(-1), /You stay with/); });
  test('or signs with the best of those who want him', () => { const { L, tap, said } = desk(copy(at.free), 'contract'), [o] = L.s.me.offers; assert.ok(o); tap('Sign'); tap('Sign'); assert.ok(L.career.p.tid >= 0); assert.equal(L.s.user, L.career.p.tid); assert.ok(said.length); });
  test('and one day he stops', () => { const { L, tap, root, O } = desk(copy(at.review), 'contract'); tap('Retire'); tap('Retire'); assert.ok(L.s.me.over); assert.match(texts(root).join(' '), /has retired/); assert.equal(O.head(L).me.name, `${L.s.me.over.p.first} ${L.s.me.over.p.name}`); });
  test('a season leads through the summer to the next', async () => { const { L, O } = desk(copy(at.review)); O.rest(); assert.ok(['opts', 'fa'].includes(L.s.phase)); if (L.s.phase === 'opts') O.free(); await O.summer(40); assert.equal(L.s.phase, 'pre'); assert.ok(L.career.p.tid >= 0); assert.equal(O.page, 'home'); });
});

describe('a game', () => {
  const day = copy(at.autumn); days(day, () => !!day.today()); day.career.p.inj = null; day.rotation.dirty(day.s.user);
  test('is played with him alone, for the minutes he is given', () => { const { O, L } = desk(copy(day)), t = O.terms(); assert.equal(t.lock, L.career.p.key); assert.ok(Math.abs(t.mins * 48 - L.career.minutes) < 1e-6); assert.ok(O.ready); });
  test('can only be simulated when he is hurt', () => { const L = copy(day); L.career.p.inj = { name: 'Sprained ankle', days: 30 }; L.rotation.dirty(L.s.user); const { O, find } = desk(L); assert.ok(!O.ready); assert.equal(find('Play the game'), undefined); assert.ok(find('Simulate it')); });
  test('counts all of regulation as played if it is simulated from overtime on', () => { const { O } = desk(copy(day)), { app } = O, G = game({ len: 180 }); let share = null; app.G = G; app.replay = { clear() { } }; app.night = { report: (_, s) => ({ share: s }) }; O.close = live => { share = live.share; }; G.clock = 90; O.simulateRest(); assert.equal(share, .5); G.per = 5; G.clock = G.extra; O.simulateRest(); assert.equal(share, .99); });
  test('ends with what the coach made of it', () => { const L = copy(day), g = L.playDay().mine, { O, top, tap } = desk(L); report(O, L, g); assert.ok(texts(top()).includes(L.s.me.last.mark)); assert.deepEqual(holes(top()), []); tap('Box score'); assert.equal(O.dialogs.length, 2); });
  test('what he was asked for is on the pause screen', () => { const L = copy(day), { O } = desk(L); L.s.me.asks = [{ k: 'pts', n: 8 }, { k: 'win', n: 1 }]; O.app.booked = {}; O.app.G = { o: { len: 720, lock: 'x' }, bench: { box: { x: { pts: 3 } } } }; O.remind(); const e = el('asks'); assert.ok(!e.hidden); assert.match(words(e), /Score 2 points Done.*Win the game$/); O.app.booked = null; O.remind(); assert.ok(e.hidden); });
});

describe('the player somebody makes', () => {
  test('can be made and begins his career', async () => {
    const S = open(), O = S.app.office, root = O.root = document.createElement('div'); document.body.append(root); root.querySelector = s => all(root, s)[0] || (/main|nav/.test(s) ? { scrollTop: 0, scrollLeft: 0 } : null); O.kind = 'career'; await O.lobby(); const tap = n => { const b = all(root, 'button').find(b => words(b).startsWith(n)); assert.ok(b, n); b.click(); }, type = (n, v) => { const i = all(all(root, '.fld').find(e => words(e.kids[0]) === n), 'input')[0]; i.value = v; i.oninput({ target: i }); }, pick = (n, o) => { const c = all(root, 'select').find(e => e.attrs['aria-label'] === n); c.selectedIndex = c.kids.findIndex(x => words(x) === o); c.onchange({ target: c }); };
    tap('Start a new career'); type('First name', 'Ada'); type('Last name', ''); tap('Begin your career'); assert.equal(O.L, null, 'he needs a name'); type('Last name', 'Quill'); type('Number', '8'); pick('Position', 'Center'); pick('Style', all(all(root, 'select').find(e => e.attrs['aria-label'] === 'Style'), 'option').map(words).at(-1)); tap('A top pick'); pick('Your club', `${TEAMS[12].city} ${TEAMS[12].nick}`); type('Height', '84'); tap('Begin your career'); await until(() => O.L && O.L.career.p, 'the career');
    const { p } = O.L.career; assert.equal(`${p.first} ${p.name}`, 'Ada Quill'); assert.equal(p.pos, 4); assert.equal(p.ovr, 76); assert.equal(O.L.s.user, 12); assert.equal(O.L.s.settings.len, 720); assert.ok(p.look.b && p.look.w); assert.ok(p.s > 1.1 || p.s > 1); assert.equal(O.head(O.L).me.name, 'Ada Quill');
  });
});

describe('on the bench', () => {
  function sit(o = {}) {
    const G = game({ user: true, tip: true, len: 180, lock: TEAMS[0].roster[7].key, mins: .4, seed: 3, ...o }), log = [], app = { G, mode: 'play', teams: G.T, replay: { now: null, clear() { } }, night: { watch() { log.watched = (log.watched || 0) + 1; } }, director: {}, hud: { quarter: () => 'Q1', reset() { }, update() { } }, match: { results: () => log.push('results') } }; for (const [k, l] of [['reactions', ['clear']], ['announcer', ['reset']], ['graphics', ['hideStrip', 'strip']], ['squad', ['dressAll']], ['cutaway', ['clear']], ['input', ['clear']]]) app[k] = Object.fromEntries(l.map(n => [n, () => { log.push(`${k} ${n}`); }])); app.sync = app.film = app.draw = () => { }; const shift = new Shift(app); return { G, app, shift, log, go() { for (let i = 0; i < 20000 && shift.running; i++) shift.step(); assert.ok(!shift.running); } };
  }
  test('Shoot has the game go by until he is back on', () => { const { G, shift, log, go } = sit(); assert.ok(shift.out); assert.ok(shift.press('pass'), 'nothing else does anything'); assert.ok(!shift.running); assert.ok(shift.press('shoot')); assert.ok(shift.running); assert.ok(!el('wait').hidden); assert.match(el('wS').textContent, /Q1/); const from = G.clock; go(); assert.ok(G.me); assert.ok(G.clock < from); assert.ok(!G.unseen); assert.ok(el('wait').hidden); assert.ok(log.watched > 100, 'the books see every step'); assert.ok(log.includes('graphics strip')); assert.ok(!shift.press('shoot'), 'now it is a shot'); });
  test('or until the end, if he can’t come back', () => { const { G, shift, log, go } = sit(); G.bench.out.add(G.o.lock); assert.ok(shift.gone); shift.press('shoot'); go(); assert.ok(G.over); assert.deepEqual(log.at(-1), 'results'); });
  test('is nothing a user of the whole side ever sees', () => { const { shift } = sit({ lock: undefined }); assert.ok(!shift.out); assert.equal(shift.press('shoot'), false); });
});
