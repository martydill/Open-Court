import { WOMEN } from '../mode.js';
// League files: the whole league, or some clubs of it, as JSON that a person can read, write and share. docs/league-files.md describes them for whoever makes one.
// read() is forgiving. What a file leaves out is kept or made up, what it gets wrong is left out, and `notes` say so in words. It changes nothing; apply() does.
import { BALD, CONF, DIVS, HEADS, INKED, LEAGUE, NEUTRAL, POS, POSN, STYLES, TEAMS, kits, lin, lum, migrateDunk, newcomer, rate, show } from './league.js';
import { TYPES, heft, inches, remake, scale, typical } from './physique.js';
import { ARMS, FACES, HAIR, LEGS, RANGE, SIZE, TALL, check, number, rosters, setPosition, setDeal, setRating, setTendency, tidy, tints, wear, wearing } from './rosters.js';
import { CHOICES, LETTERS, LONG, ROOM, clubs, colour, hex, place, seats, short, sound, title } from './clubs.js';
import { CUTS, FINISHES, PANELS, SOLES } from './shoes.js';
import { ENDS, KICKS } from '../animation/jumpers.js';
import { clamp, dice } from '../math.js';
import { clubWords, english, tr } from '../i18n.js';
export const FORMAT = 'open-court-league', VERSION = 1, ours = f => f === FORMAT || f === 'loose-ball-league'; // ours: files from before the game was renamed count too
const copy = x => structuredClone(x), flat = s => String(s ?? '').normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), object = x => x && typeof x === 'object' && !Array.isArray(x), list = x => Array.isArray(x) ? x : [], real = x => x !== '' && x != null && typeof x !== 'boolean' && Number.isFinite(+x), fix = (x, n = 3) => +x.toFixed(n), own = (o, k) => Object.hasOwn(o, k) ? o[k] : undefined; // own: a word from a file looked up in a table, where "constructor" is no more than any other word
// what the file calls things, and what the game does
const RATES = { threePoint: 'three', midRange: 'mid', finishing: 'fin', dunking: 'dunk', freeThrows: 'ft', ballHandling: 'han', basketballIQ: 'iq', defense: 'def', blocking: 'blk', rebounding: 'reb', jumping: 'jmp', speed: 'spd', endurance: 'end' };
const LEANS = { threes: 'three', drives: 'drive', postUps: 'post', stepBacks: 'step' };
const SETS = { home: 'home', away: 'away', alternate: 'alt' }, WORN = { home: english('home##uniform'), away: english('away##uniform'), alternate: english('alternate##uniform') }, PARTS = [english('shirt'), english('panels'), english('trim'), english('lettering'), english('outline')], ARM = { sleeve: 'sleeve', wristband: 'wrist', 'elbow pad': 'pad' }, LEG = { 'knee sleeve': 'knee', 'calf sleeve': 'calf', tights: 'tights' };
const SKIN = { light: ['light', .98], tan: ['light', .84], brown: ['brown', .90], dark: ['deep', .80] }; // for whoever doesn't want to choose a face: a kind of head, and how dark it is painted
const SHOT = { one: [0, 1], hi: [-.1, .08], out: [-.06, .12], side: [-.05, .05], flare: [-1, 1], dip: [0, 1], tempo: [.95, 1.07], arc: [-2.3, 2.3], hold: [.8, 1.2], amt: [.4, 1], turn: [0, .42], back: [0, 1] }; // how he shoots: see form() in league.js
const KNOWN = {
  file: ['format', 'version', 'name', 'conferences', 'teams', 'freeAgents'], team: ['city', 'nickname', 'abbreviation', 'conference', 'division', 'colors', 'logo', 'emblem', 'slogans', 'arena', 'court', 'uniform', 'coach', 'players', 'waived'], arena: ['name', 'shape', 'roof', 'scoreboard', 'seats', 'light'], court: ['wood', 'paint', 'apron', 'pattern'], uniform: ['cut', 'font', ...Object.keys(SETS)], coach: ['name', 'style', 'look'],
  player: ['first', 'last', 'name', 'number', 'position', 'style', 'height', 'weight', 'build', 'age', 'potential', 'experience', 'contract', 'shoots', 'overall', 'ratings', 'tendencies', 'dunks', 'look', 'body', 'shot'], look: ['face', 'skin', 'hair', 'tattoos', 'headband', 'arms', 'legs', 'shoes', 'shoeModel', 'socks', 'mood', 'blend', 'seed']
};
// ----------------------------------------------------------------- writing
const worn = (names, all, l) => (l || [null, null]).map(x => x ? { wear: Object.keys(names).find(k => names[k] === wearing(all, x)), color: hex(x[2]) } : null);
function writeMan(p) {
  const { look: l } = p, a = Object.fromEntries(Object.entries(RATES).map(([n, k]) => [n, k === 'spd' ? fix((p.a.spd - 5.6) * 42 + 55, 2) : p.a[k]]));
  return {
    first: p.first, last: p.name, number: p.num, position: POS[p.pos], style: p.arch, height: fix(inches(p.s)), weight: p.lb, build: p.type, ...(p.age ? { age: p.age } : {}), ...(p.pot ? { potential: p.pot } : {}), ...(p.been != null ? { experience: p.been } : {}), ...(p.deal ? { contract: { salaries: p.deal.y.map(v => v * 1000), ...(p.deal.opt ? { option: p.deal.opt } : {}), ...(p.deal.last ? { optionYears: p.deal.last } : {}), ...(p.deal.rookie ? { rookie: true } : {}) } } : {}), shoots: p.left ? 'left' : 'right', ratings: a, ...(p.lean ? { tendencies: Object.fromEntries(Object.entries(LEANS).filter(([, k]) => p.lean[k] != null).map(([n, k]) => [n, p.lean[k]])) } : {}),
    look: { face: l.head, skin: fix(l.tint), hair: l.hair ? { cut: l.hair[0], length: fix(l.hair[1] * 1000, 1), color: hex(l.hair[2]) } : null, ...(l.ink ? { tattoos: l.ink } : {}), headband: l.band ? hex(l.band) : null, arms: worn(ARM, ARMS, l.arm), legs: worn(LEG, LEGS, l.leg), shoes: l.shoe.map(hex), ...(l.kicks ? { shoeModel: l.kicks } : {}), socks: l.sock, mood: l.mood, ...(l.h2 ? { blend: [l.h2, l.mix] } : {}), ...(l.who ? { seed: l.who } : {}) },
    body: { legs: l.b.leg, arms: l.b.arm, head: l.b.hd, fat: l.w.fat, frame: l.w.frame }, shot: p.form
  };
}
function writeClub(t, picture) {
  const { arena: a, court: c, kit, coach } = t, usual = clubs.usual(t);
  return {
    city: t.city, nickname: t.nick, abbreviation: t.abbr, conference: CONF[t.conf], division: DIVS[t.conf][t.div], colors: t.col, ...(t.logo && picture(t.logo) ? { logo: picture(t.logo) } : {}), emblem: t.emblem === LETTERS ? 'letters' : clubs.first[t.emblem].nick, slogans: t.words,
    arena: { name: a.name, shape: a.shape, roof: a.roof, scoreboard: a.board, seats: a.seat, light: a.light }, court: { wood: c.wood, paint: c.paint, apron: c.apron, pattern: c.art }, uniform: { cut: kit.cut, font: kit.font, ...(usual ? {} : Object.fromEntries(Object.entries(SETS).map(([n, k]) => [n, Object.fromEntries(PARTS.map((x, i) => [x, t.kits[k][i]]))]))) },
    coach: { name: coach.name, style: coach.style, look: [coach.model, coach.head].filter(Boolean).join('/') }, players: t.roster.map(writeMan), ...(t.owed ? { waived: t.owed.map(o => ({ name: o.name, salaries: o.y.map(v => v * 1000) })) } : {})
  };
}
// picture(name): a logo's address as text. only: one club, rather than all of them
export function write(picture = () => null, only = null) {
  const head = { format: FORMAT, version: VERSION }; if (only != null) { const { conference, division, ...club } = writeClub(TEAMS[only], picture); return copy({ ...head, teams: [club] }); } // where it plays is left out, so bringing it into another league moves nobody
  return copy({ ...head, name: LEAGUE.name, conferences: CONF.map((name, c) => ({ name, divisions: DIVS[c] })), teams: TEAMS.map(t => writeClub(t, picture)), freeAgents: rosters.free.map(writeMan) });
}
// ----------------------------------------------------------------- reading a man
const seed = s => { let z = 7; for (const c of s) z = (z * 31 + c.codePointAt(0)) % 2147483647; return z || 1; };
// in inches: 79, "6'7\"", "6-7" or "201 cm"; nobody is 100 inches tall, so a bigger number is centimetres
function tallness(x) { if (real(x)) return +x > 100 ? x / 2.54 : +x > 48 ? +x : null; const s = String(x ?? ''), f = /^\s*(\d)\s*(?:'|’|′|-|ft\.?)\s*(\d{1,2}(?:\.\d+)?)?/i.exec(s), cm = /^\s*(\d{3}(?:\.\d+)?)\s*cm/i.exec(s); return f ? f[1] * 12 + +(f[2] || 0) : cm ? cm[1] / 2.54 : null; }
function pounds(x) { if (real(x)) return +x; const m = /^\s*(\d+(?:\.\d+)?)\s*(kg|lb)/i.exec(String(x ?? '')); return m ? m[1] * (m[2].toLowerCase() === 'kg' ? 2.20462 : 1) : null; }
// "PG", "Point guard", or the looser "G", "F-C" and so on, which his height decides
function post(x, tall) {
  if (WOMEN) tall += 5;
  const whole = POSN.findIndex(n => flat(n) === flat(x)); if (whole >= 0) return whole; const [a, b] = String(x ?? '').toUpperCase().split(/[^A-Z]+/).filter(Boolean), at = POS.indexOf(a); if (at >= 0) return at;
  return a === 'G' ? b === 'F' || tall > 75 ? 1 : 0 : a === 'F' ? b === 'C' || b !== 'G' && tall > 80 ? 3 : 2 : null;
}
function named(x) { let first = tidy(x.first).trim(), last = tidy(x.last).trim(); if ((!first || !last) && x.name) { const l = String(x.name).trim().split(/\s+/); first = tidy(l.shift()).trim(); last = tidy(l.join(' ')).trim(); } if (!last) { last = first; first = first && `${first[0]}.`; } return first && [first, last]; }
const gear = (names, all, l, tone) => [0, 1].map(i => { const x = list(l)[i], k = own(names, String(object(x) ? x.wear : x).toLowerCase()); return k ? wear(all, k, lin(colour(x.color) || tone)) : null; });
function dressed(p, x, roll, tone) {
  const { look } = p, pick = l => l[Math.floor(roll() * l.length)], kind = own(SKIN, flat(x.skin)), face = FACES.find(f => f === x.face), was = look.head; if (face) look.head = face; else if (kind) look.head = pick(HEADS[kind[0]]);
  const [lo, hi] = tints(look.head); look.tint = kind ? clamp(kind[1] + (roll() - .5) * .08, lo, hi) : clamp(real(x.skin) ? +x.skin : look.tint, lo, hi); if (look.head !== was) { look.h2 = ''; look.mix = 0; const fair = HEADS.light.includes(look.head); look.hair = WOMEN ? look.hair : fair ? [pick(['crop', 'crop', 'crop', 'swept']), .006, lin(pick(['#3a281c', '#4a3322', '#5a3d28']))] : [pick(['fade', 'fade', 'fade', 'fade', 'twist']), .005, lin('#1f1916')]; look.hair[1] = fix(clamp(look.hair[1], ...HAIR[look.hair[0]]), 4); }
  const { hair } = x, cut = object(hair) ? String(hair.cut).toLowerCase() : typeof hair === 'string' ? hair.toLowerCase() : null; if (hair === null || cut === 'none') look.hair = null; else if (own(HAIR, cut)) look.hair = [cut, real(hair.length) ? fix(clamp(hair.length / 1000, .002, .07), 4) : fix((HAIR[cut][0] + HAIR[cut][1]) / 2, 4), lin(colour(hair.color) || (look.hair ? hex(look.hair[2]) : '#1f1916'))];
  if (!look.hair && !BALD.includes(look.head)) look.hair = ['fade', .006, lin('#1f1916')]; { const ink = x.tattoos === null ? 'none' : String(x.tattoos).toLowerCase(); if (INKED.includes(ink)) look.ink = ink; } if ('headband' in x) look.band = x.headband ? lin(colour(x.headband) || tone) : null; if ('arms' in x) look.arm = gear(ARM, ARMS, x.arms, tone); if ('legs' in x) look.leg = gear(LEG, LEGS, x.legs, tone);
  look.shoe = look.shoe.map((c, i) => { const v = colour(list(x.shoes)[i]); return v ? lin(v) : c; }); if ([CUTS, PANELS, SOLES, FINISHES].every((l, i) => l.includes(list(x.shoeModel)[i]))) look.kicks = x.shoeModel.slice(0, 4); if (real(x.socks)) look.sock = clamp(+x.socks, .15, .4); if (real(x.mood)) look.mood = clamp(+x.mood, .5, 1.6);
  if (FACES.includes(list(x.blend)[0]) && real(x.blend[1])) { look.h2 = x.blend[0]; look.mix = clamp(+x.blend[1], 0, .6); } const [a, b] = list(x.seed).map(s => tidy(s)); if (a && b && (a !== p.first || b !== p.name)) look.who = [a, b];
}
// a salary in thousands of dollars: 12500000, "$12,500,000", or 12.5 for millions, as nobody plays for less than a thousand dollars
const thousands = v => { const n = parseFloat(String(v ?? '').replace(/[$,\s]/g, '')); return n < 1000 ? n * 1000 : n / 1000; };
// x: what the file says. i: his place on the roster. col: his club's colours. made: counts what had to be made up. The same words always give the same man
function readMan(x, i, col, made) {
  const who = named(x); if (!who) return null; const roll = dice(seed(who.join(' '))), tall = tallness(x.height); let pos = post(x.position, tall ?? (WOMEN ? 73 : 78)); if (pos == null) { pos = i % 5; made.position++; }
  const p = newcomer(roll, 'file', pos + (i < 5 ? 0 : 5), 79, col), { look } = p, body = object(x.body) ? x.body : {}, num = (k, was, lo, hi) => real(body[k]) ? clamp(+body[k], lo, hi) : was; [p.first, p.name] = who; p.num = number(x.number); setPosition(p, pos); const style = STYLES[pos].find(s => flat(s) === flat(x.style)); if (style) p.arch = style;
  if (tall) p.s = scale(clamp(tall, TALL[0] - .5, TALL[1] + .5)); else made.height++; const lb = pounds(x.weight), like = t => Math.abs(typical(p, t) - lb), type = Object.keys(TYPES).find(t => flat(t) === flat(x.build)) || (lb ? Object.keys(TYPES).sort((a, b) => like(a) - like(b))[0] : p.type);
  p.type = type; p.lb = Math.round(clamp(lb ?? typical(p, type), ...heft(p.s))); look.w = { type, lb: p.lb, fat: num('fat', TYPES[type].fat, .05, WOMEN ? .29 : .22), frame: num('frame', look.w.frame, -1, 1) }; look.b = { ...look.b, leg: num('legs', look.b.leg, .9, 1.12), arm: num('arms', look.b.arm, .9, 1.1), hd: num('head', look.b.hd, .88, 1.12) };
  const tone = lum(col[0]) < .75 ? col[0] : col[1]; dressed(p, object(x.look) ? x.look : {}, roll, tone); look.b = remake(p); if (/^(left|right)/i.test(x.shoots)) p.left = /^l/i.test(x.shoots); if (real(x.age)) p.age = +x.age; if (real(x.potential)) p.pot = +x.potential; if (real(x.experience)) p.been = +x.experience; if (object(x.contract)) setDeal(p, { y: list(x.contract.salaries).map(thousands), opt: flat(x.contract.option), last: x.contract.optionYears, rookie: x.contract.rookie });
  // the ratings he was given, and the rest moved up or down together until his overall is right
  const given = object(x.ratings) ? x.ratings : {}, set = new Set(); for (const [n, k] of Object.entries(RATES)) if (real(given[n])) { setRating(p, k, k === 'spd' ? clamp(+given[n], 40, RANGE[1]) : clamp(Math.round(given[n]), ...RANGE)); set.add(k); } if (!set.size && !real(x.overall)) made.ratings++;
  if (real(x.overall)) for (let n = 0; n < 90; n++) { const by = Math.sign(Math.round(clamp(+x.overall, 30, 99)) - rate(p)); if (!by) break; for (const k of Object.values(RATES)) if (k !== 'dunk' && !set.has(k)) setRating(p, k, clamp(show(p, k) + by, k === 'spd' ? 40 : RANGE[0], RANGE[1])); }
  if (object(x.tendencies)) for (const [n, k] of Object.entries(LEANS)) if (real(x.tendencies[n])) setTendency(p, k, x.tendencies[n]);
  if (!set.has('dunk') && typeof x.dunks === 'boolean') { p.a.dunk = x.dunks; migrateDunk(p.a); } if (object(x.shot)) { for (const [k, [lo, hi]] of Object.entries(SHOT)) if (real(x.shot[k])) p.form[k] = clamp(+x.shot[k], lo, hi); if (Object.hasOwn(KICKS, x.shot.kick)) p.form.kick = x.shot.kick; if (ENDS.includes(x.shot.end)) p.form.end = x.shot.end; }
  p.num ||= '0'; check(p); p.ovr = rate(p); return p;
}
// nobody at a club shares a number: whoever comes later on the list takes the next one
function numbers(men) { const had = new Set(); for (const p of men) { for (let n = +p.num; had.has(p.num); n++) p.num = String((n + 1) % 100); had.add(p.num); } }
// ----------------------------------------------------------------- reading a club
// three colours, whatever there is: what is missing is white, black or grey
const three = l => { for (const c of ['#f4f4f1', '#17181c', '#8b9096']) if (l.length < 3 && l.every(q => Math.abs(lum(q) - lum(c)) > .12)) l.push(c); while (l.length < 3) l.push('#8b9096'); return l.slice(0, 3); };
function readClub(x, t, say) {
  const old = TEAMS[t], d = clubs.draft(t), usual = clubs.usual(old), text = (v, k, was) => title(v, LONG[k]).trim() || was, tone = (v, was, what) => { if (v == null) return was; const c = colour(v); if (!c) say(what ? tr('{what} color “{v}”', { what, v: title(v, 20) }) : tr('the color “{v}”', { v: title(v, 20) })); return c || was; }, one = (k, v, was, what) => { if (v == null) return was; const c = CHOICES[k].find(o => flat(o) === flat(v)); if (!c) say(tr('{what} “{v}”', { what, v: title(v, 20) })); return c || was; };
  d.city = text(x.city, 'city', d.city); d.nick = text(x.nickname, 'nick', d.nick); const other = flat(d.nick) !== flat(old.nick), a = object(x.arena) ? x.arena : {}, c = object(x.court) ? x.court : {}, u = object(x.uniform) ? x.uniform : {}, o = object(x.coach) ? x.coach : {};
  d.abbr = short(x.abbreviation) || (other ? short(d.city).slice(0, 3) : d.abbr); if (other) Object.assign(d, { emblem: LETTERS, logo: null, words: [`Go ${d.nick}`, 'Defense'], arena: { ...d.arena, name: title(`${d.city} Arena`, LONG.arena) }, court: { ...d.court, wood: 'maple', art: 'plain' }, kit: { cut: 'side', font: 'Graduate' } }); // nothing of the club that was there before
  if (list(x.colors).length) { const l = x.colors.map(v => tone(v, null, '')).filter(Boolean); if (l.length) { d.col = three(l); const [m, s] = d.col; Object.assign(d.court, { paint: m, apron: lum(s) < .5 ? s : m }); d.arena.seat = seats(m); } } if (list(x.slogans).length) d.words = d.words.map((w, i) => text(x.slogans[i], 'words', w));
  d.arena = { name: text(a.name, 'arena', d.arena.name), shape: one('shape', a.shape, d.arena.shape, tr('the arena shape')), roof: one('roof', a.roof, d.arena.roof, tr('the roof')), board: one('board', a.scoreboard, d.arena.board, tr('the scoreboard')), seat: tone(a.seats, d.arena.seat, tr('the seat')), light: tone(a.light, d.arena.light, tr('the light')) };
  d.court = { wood: one('wood', c.wood, d.court.wood, tr('the wood')), paint: tone(c.paint, d.court.paint, tr('the paint')), apron: tone(c.apron, d.court.apron, tr('the apron')), art: one('art', c.pattern, d.court.art, tr('the floor pattern')) }; d.kit = { cut: one('cut', u.cut, d.kit.cut, tr('the uniform cut')), font: one('font', u.font, d.kit.font, tr('the font')) };
  if (usual || other || list(x.colors).length) d.kits = kits(d.col); for (const [n, k] of Object.entries(SETS)) if (object(u[n])) d.kits[k] = PARTS.map((q, i) => tone(u[n][q], d.kits[k][i], tr('the {set} uniform’s {part}', { set: tr(WORN[n]), part: tr(q) })));
  const [model, head = ''] = String(o.look ?? '').split('/'), looks = CHOICES.looks.find(l => l[0] === model && l[1] === head) || [d.coach.model, d.coach.head]; d.coach = { name: text(o.name, 'coach', d.coach.name), model: looks[0], head: looks[1], style: one('style', o.style, d.coach.style, tr('the coaching style')) };
  // what is owed to waived men goes with the roster, so a file that brings a new one without a word about it means nothing is owed
  if (Array.isArray(x.waived)) d.owed = x.waived.filter(object).map(o => ({ name: o.name ?? [o.first, o.last].filter(Boolean).join(' '), y: list(o.salaries).map(thousands) })); else if (other || list(x.players).length) d.owed = undefined;
  const e = clubs.first.findIndex(f => flat(f.nick) === flat(x.emblem)); if (flat(x.emblem) === 'letters') d.emblem = LETTERS; else if (e >= 0) d.emblem = e; else if (x.emblem != null) say(tr('the emblem “{v}”', { v: title(x.emblem, 20) })); return sound(d);
}
// ----------------------------------------------------------------- reading a file
// Which of the places each club in the file takes: that of the club with its name, or in its city, before any other
function spots(teams, shown) {
  const at = teams.map(() => null), left = new Set(TEAMS.map(t => t.id)), by = [[x => flat(x.city) + flat(x.nickname), t => flat(t.city) + flat(t.nick)], [x => flat(x.nickname), t => flat(t.nick)], [x => flat(x.city), t => flat(t.city)], [x => flat(x.abbreviation), t => flat(t.abbr)]];
  for (const [mine, theirs] of by) teams.forEach((x, i) => { if (at[i] != null || !mine(x)) return; const t = [...left].find(t => theirs(TEAMS[t]) === mine(x)); if (t != null) { at[i] = t; left.delete(t); } }); teams.forEach((x, i) => { if (at[i] == null) { at[i] = left.has(shown) ? shown : Math.min(...left); left.delete(at[i]); } }); return at;
}
// What the conferences and divisions are called: the file's own list, or what its clubs say, or as it is
function naming(x, teams, notes) {
  const l = list(x.conferences).filter(object).map(c => [place(c.name), list(c.divisions).map(place)]), full = l => l.length === 2 && l.every(([n, d]) => n && d.length === 3 && d.every(Boolean)); if (full(l)) return { conf: l.map(c => c[0]), divs: l.map(c => c[1]) }; if (l.length) notes.push(tr('The league needs two conferences of three divisions each, so their names are not taken from the list in the file.'));
  const m = new Map(); for (const t of teams) if (t.conference && t.division) { const c = place(t.conference), d = place(t.division); if (!m.has(c)) m.set(c, new Set()); m.get(c).add(d); } const found = [...m].map(([c, d]) => [c, [...d]]); return full(found) ? { conf: found.map(c => c[0]), divs: found.map(c => c[1]) } : { conf: CONF.slice(), divs: copy(DIVS) };
}
// Five clubs to a division. Those the file places come first, then those that can stay where they are; the rest go where there is room, in their own conference if possible
function places(teams, at, { conf, divs }, notes) {
  const out = TEAMS.map(() => null), n = [0, 0, 0, 0, 0, 0], put = (t, c, d) => { if (n[c * 3 + d] >= ROOM[c * 3 + d]) return false; n[c * 3 + d]++; out[t] = [c, d]; return true; }, side = {}, wants = {}, all = [0, 1].flatMap(c => [0, 1, 2].map(d => [c, d]));
  teams.forEach((x, i) => { const c = conf.findIndex(q => flat(q) === flat(place(x.conference))), l = x.division ? all.filter(([a, d]) => flat(divs[a][d]) === flat(place(x.division))) : [], w = l.find(([a]) => a === c) || l[0]; if (w) { side[at[i]] = w[0]; if (!put(at[i], ...w)) wants[at[i]] = [x, w]; } else if (c >= 0) side[at[i]] = c; });
  for (const t of TEAMS) if (!out[t.id] && !wants[t.id] && (side[t.id] ?? t.conf) === t.conf) put(t.id, t.conf, t.div); for (const t of TEAMS) if (!out[t.id]) { const c = side[t.id] ?? t.conf, to = [...all].sort((a, b) => (b[0] === c) - (a[0] === c)).find(([a, d]) => n[a * 3 + d] < ROOM[a * 3 + d]); put(t.id, ...to); }
  for (const [t, [x, [c, d]]] of Object.entries(wants)) notes.push(WOMEN ? tr('{division} is full, so the {team} play in {other}.', { division: divs[c][d], team: title(x.nickname, LONG.nick) || TEAMS[t].nick, other: divs[out[t][0]][out[t][1]] }) : tr('{division} already has five clubs, so the {team} play in {other}.', { division: divs[c][d], team: title(x.nickname, LONG.nick) || TEAMS[t].nick, other: divs[out[t][0]][out[t][1]] })); return out;
}
// x: the file, as JSON.parse gives it. Returns { names, places, clubs: [{ t: which place, d: the club, logo: where its picture is, men: its players or null }], free: men or null, notes }, and throws if it isn't a league file
// shown: the club whose place is taken first by one that the league doesn't know
export function read(x, shown = 0) {
  if (object(x) && x.format == null && object(x.players) && x.teams) throw new Error(tr('That is a saved league. Load it on the League screen.')); if (!object(x) || !ours(x.format)) throw new Error(tr('That is not a league file.')); if (!(x.version <= VERSION)) throw new Error(tr('That file is for a newer version of the game.'));
  const teams = list(x.teams).filter(object), notes = [], odd = new Set(), look = (o, k) => { if (object(o)) for (const n in o) if (!KNOWN[k].includes(n)) odd.add(n); }, made = { position: 0, height: 0, ratings: 0 }; if (teams.length > TEAMS.length) throw new Error(tr('The league has {n} clubs, and there are {had} in the file.', { n: TEAMS.length, had: teams.length })); if (!teams.length && !x.conferences && !list(x.freeAgents).length) throw new Error(tr('There are no clubs in that file.')); look(x, 'file');
  const at = spots(teams, shown), names = { name: x.name == null ? LEAGUE.name : title(x.name, LONG.name).trim(), ...naming(x, teams, notes) }, over = [], left = [], people = (l, col) => { const men = []; list(l).forEach(q => { look(q, 'player'); if (object(q)) look(q.look, 'look'); let p = null; try { p = object(q) && readMan(q, men.length, col, made); } catch (e) { console.warn(e); } if (p) men.push(p); else left.push(title(object(q) ? q.name || q.last || q.first : '', 30) || tr('somebody without a name')); }); return men; };
  const out = teams.map((q, i) => {
    look(q, 'team'); for (const k of ['arena', 'court', 'uniform', 'coach']) look(q[k], k); const t = at[i], wrong = [], d = readClub(q, t, w => wrong.push(w)); if (wrong.length) notes.push(tr('The {team}: can’t use {list}.', { ...clubWords(d), list: wrong.join(', ') })); if (teams.length < TEAMS.length && flat(d.nick) !== flat(TEAMS[t].nick)) notes.push(tr('The {team} take the place of the {other}.', { ...clubWords(d), other: TEAMS[t].nick }));
    let men = null; if (list(q.players).length) { men = people(q.players, d.col); over.push(...men.splice(SIZE.most)); if (men.length < SIZE.least) { notes.push(tr({ one: 'The {team} have {n} player in the file. Others were made up to reach {least}.', other: 'The {team} have {n} players in the file. Others were made up to reach {least}.' }, { ...clubWords(d), n: men.length, least: SIZE.least })); const roll = dice(seed(d.city + d.nick)); while (men.length < SIZE.least) men.push(newcomer(roll, 'file', men.length % 5 + 5, 74, d.col)); } numbers(men); } return { t, d, logo: typeof q.logo === 'string' && q.logo.trim() ? q.logo.trim() : null, men };
  });
  const free = Array.isArray(x.freeAgents) || over.length || out.length === TEAMS.length && out.every(c => c.men) ? [...people(x.freeAgents, NEUTRAL), ...over] : null; const many = (n, what) => tr({ one: '{n} player had no {what} in the file, so it was made up.', other: '{n} players had no {what} in the file, so they were made up.' }, { n, what });
  if (over.length) notes.push(tr('A club has {most} players at most. {n} more than that became free agents.', { most: SIZE.most, n: over.length })); if (left.length) notes.push(tr('Left out, because they need a name: {list}.', { list: left.length > 5 ? tr('{list} and {n} more', { list: left.slice(0, 5).join(', '), n: left.length - 5 }) : left.join(', ') })); if (made.ratings) notes.push(many(made.ratings, tr('ratings'))); if (made.position) notes.push(many(made.position, tr('position'))); if (made.height) notes.push(many(made.height, tr('height'))); if (odd.size) notes.push(tr('Not understood, and left out: {list}.', { list: [...odd].slice(0, 8).map(s => title(s, 24)).join(', ') }));
  return { names, places: places(teams, at, names, notes), clubs: out, free, notes };
}
// Whose logo is in a picture file, going by its name: "Nickname.png", "abc.svg" or "city-nickname-logo-300x300.webp". l: clubs. Returns the club, or null
export function owner(name, l) {
  const s = flat(String(name).replace(/^.*[\\/]/, '').replace(/\.[^.]*$/, '')), bare = s.replace(/logo/g, ''); return l.find(d => [d.nick, d.abbr, d.city + d.nick].some(n => flat(n) === s || flat(n) === bare)) || l.filter(d => flat(d.nick).length > 2 && s.includes(flat(d.nick))).sort((a, b) => flat(b.nick).length - flat(a.nick).length)[0] || null;
}
// ----------------------------------------------------------------- putting it to use
export function apply({ names, places, clubs: l, free }) { clubs.arrange(places); clubs.rename(names); for (const { t, d } of l) clubs.save(t, d); for (const { t, men } of l) if (men) rosters.replace(t, men); if (free) rosters.replace(-1, free); }
