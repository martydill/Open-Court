// The user's own changes to the clubs in league.js: names, colours, emblem, uniforms, floor, arena, coach and division, and what the league, its conferences and its divisions are called.
// Like rosters.js, it changes TEAMS where it stands and saves only what differs from the way it came.
import { CONF, DIVS, LEAGUE, STYLE, TEAMS, kits, lin } from './league.js';
import { PAY, rosters } from './rosters.js';
import { clamp } from '../math.js';
import { english, tr } from '../i18n.js';
const copy = x => structuredClone(x), same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), uniq = l => [...new Set(l)];
export const LETTERS = -1, KITS = ['home', 'away', 'alt'], ROOM = Array.from({ length: 6 }, (_, k) => TEAMS.filter(t => t.conf * 3 + t.div === k).length); // LETTERS: the emblem of a club that has none. ROOM: clubs in a division
// How long each text may be
export const LONG = { city: 20, nick: 20, abbr: 4, arena: 32, coach: 28, words: 26, name: 40, place: 20, owed: 40 };
// What there is to choose from: whatever the clubs came with, and a floor without a pattern
const having = fn => uniq(TEAMS.map(fn));
export const CHOICES = {
  shape: having(t => t.arena.shape), roof: having(t => t.arena.roof), board: having(t => t.arena.board), wood: having(t => t.court.wood), art: ['plain', ...having(t => t.court.art)], cut: having(t => t.kit.cut), font: having(t => t.kit.font), style: Object.keys(STYLE),
  looks: having(t => `${t.coach.model}/${t.coach.head}`).map(l => l.split('/')) // of a coach: his model and head
};
// These texts are painted on canvases and put in the page's markup, so nothing that could be taken for a tag gets through
export const title = (s, most) => [...String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .,'’&!?+/()#-]/gu, '').replace(/\s+/g, ' ').trimStart()].slice(0, most).join('');
export const short = s => title(s, 40).toUpperCase().replace(/[^\p{L}\p{N}]/gu, '').slice(0, LONG.abbr);
// a conference or division, which is always called by its name and what it is, so the file or the user needn't say that
export const place = s => title(s, LONG.place + 12).replace(/\s+(conference|division)\s*$/i, '').trim();
export const colour = c => { const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(typeof c === 'string' ? c.trim() : ''); return m ? '#' + (m[1].length === 3 ? [...m[1]].map(x => x + x).join('') : m[1]).toLowerCase() : null; };
export const hex = c => '#' + c.map(x => Math.round(clamp(x, 0, 1) ** (1 / 2.2) * 255).toString(16).padStart(2, '0')).join(''), seats = c => hex(lin(c).map(x => x * .35)); // hex: from linear light. seats: the colour of the chairs for a club's colour, if nobody chose one
const KEYS = ['city', 'nick', 'abbr', 'conf', 'div', 'col', 'emblem', 'logo', 'kits', 'arena', 'court', 'kit', 'coach', 'words', 'owed'];
// owed: what a club still pays men it has waived when a league begins, [{ name, y: [thousands of dollars, season by season from this one] }], or undefined for nobody
export const DEBTS = { men: 20, seasons: 10 };
function debts(l) {
  const out = (Array.isArray(l) ? l : []).map(o => { const all = Array.isArray(o?.y) ? o.y.map(Number) : [], end = all.findIndex(v => !(v > 0 && v < Infinity)); return { name: title(o?.name, LONG.owed).trim(), y: all.slice(0, end < 0 ? DEBTS.seasons : Math.min(end, DEBTS.seasons)).map(v => clamp(Math.round(v), ...PAY)) }; }).filter(o => o.name && o.y.length).slice(0, DEBTS.men);
  return out.length ? out : undefined;
}
const take = t => copy(Object.fromEntries(KEYS.map(k => [k, t[k]])));
// what the rest of the game takes for granted about a club. Throws when something can't be used
export function sound(d) {
  const bad = what => { throw new Error(`${d.city} ${d.nick}: ${what}`); }, hex = c => colour(c) || bad(`${c} is not a color`), one = (k, v) => CHOICES[k].includes(v) ? v : bad(`${k} ${v}`), text = (s, k) => title(s, LONG[k]).trim() || bad(`no ${k}`);
  const { arena: a, court: c, kit, coach } = d; if (d.col.length !== 3) bad('three colors are needed'); if (!CHOICES.looks.some(l => l[0] === coach.model && l[1] === coach.head)) bad('the coach'); if (!(d.emblem >= LETTERS && d.emblem < TEAMS.length && Number.isInteger(d.emblem))) bad('the emblem'); if (![0, 1].includes(d.conf) || ![0, 1, 2].includes(d.div)) bad('the division');
  return { city: text(d.city, 'city'), nick: text(d.nick, 'nick'), abbr: short(d.abbr) || bad('no abbreviation'), conf: d.conf, div: d.div, col: d.col.map(hex), emblem: d.emblem, logo: typeof d.logo === 'string' && /^\w+$/.test(d.logo) ? d.logo : null, kits: Object.fromEntries(KITS.map(k => [k, d.kits[k].length === 5 ? d.kits[k].map(hex) : bad('five colors for each uniform')])),
    arena: { name: text(a.name, 'arena'), shape: one('shape', a.shape), roof: one('roof', a.roof), seat: hex(a.seat), light: hex(a.light), board: one('board', a.board) }, court: { wood: one('wood', c.wood), paint: hex(c.paint), apron: hex(c.apron), art: one('art', c.art) }, kit: { cut: one('cut', kit.cut), font: one('font', kit.font) },
    coach: { name: text(coach.name, 'coach'), model: coach.model, head: coach.head, style: one('style', coach.style) }, words: [0, 1].map(i => title(d.words[i], LONG.words).trim() || bad('two slogans are needed')), owed: debts(d.owed) };
}
export class Clubs {
  // first: every club as it came. turn: goes up with every change; each club's own is in its `rev`, which tells whoever keeps pictures of it that they are old
  constructor() { this.first = TEAMS.map(take); this.names = copy({ name: LEAGUE.name, conf: CONF, divs: DIVS }); this.turn = 0; }
  get renamed() { return !same(this.now(), this.names); }
  get changed() { return this.renamed || TEAMS.some(t => this.edited(t.id)); }
  now() { return { name: LEAGUE.name, conf: CONF, divs: DIVS }; }
  edited(t) { return !same(take(TEAMS[t]), this.first[t]); }
  // its uniforms are made from its three colours, not chosen one by one
  usual(t) { return same(t.kits, kits(t.col)); }
  // --------------------------------------------------------------- changing one
  draft(t) { return take(TEAMS[t]); }
  // what is wrong with a draft, or ''
  wrong(d) { for (const [v, name] of [[d.city, english('a city')], [d.nick, english('a nickname')], [short(d.abbr), english('an abbreviation')], [d.arena.name, english('a name for its arena')], [d.coach.name, english('a name for its coach')], [d.words[0], english('its first slogan')], [d.words[1], english('its second slogan')]]) if (!v.trim()) return tr('The club needs {what}.', { what: tr(name) }); return (d.owed || []).some(o => !o.name.trim() || !o.y.length) ? tr('Every waived player needs a name and what he is owed.') : ''; }
  // Everything but the division, which takes two clubs to change
  save(t, d) { const { conf, div } = TEAMS[t]; this.put(t, sound({ ...d, conf, div })); }
  put(t, d) { const team = TEAMS[t], { col, ...rest } = d; if (!same(team.col, col)) rosters.recolour(t, col); Object.assign(team, copy(rest)); team.rev = ++this.turn; }
  // two clubs take each other's place in the conferences
  swap(t, u) { const a = TEAMS[t], b = TEAMS[u]; [a.conf, a.div, b.conf, b.div] = [b.conf, b.div, a.conf, a.div]; a.rev = ++this.turn; b.rev = ++this.turn; }
  // where every club plays, as [conference, division] by club
  arrange(places) { const n = {}; for (const [c, d] of places) n[c * 3 + d] = (n[c * 3 + d] || 0) + 1; if (places.length !== TEAMS.length || [0, 1, 2, 3, 4, 5].some(k => n[k] !== ROOM[k])) throw new Error('incorrect division sizes'); places.forEach(([c, d], i) => { const t = TEAMS[i]; if (t.conf === c && t.div === d) return; t.conf = c; t.div = d; t.rev = ++this.turn; }); }
  rename({ name, conf, divs }) { const text = (s, was) => title(place(s), LONG.place).trim() || was; LEAGUE.name = title(name, LONG.name).trim(); [0, 1].forEach(c => { CONF[c] = text(conf[c], CONF[c]); [0, 1, 2].forEach(d => { DIVS[c][d] = text(divs[c][d], DIVS[c][d]); }); }); for (const t of TEAMS) t.rev = ++this.turn; }
  // as it came, but in the division where it is now
  undo(t) { const { conf, div } = TEAMS[t]; this.put(t, { ...this.first[t], conf, div }); }
  // --------------------------------------------------------------- saving and loading
  pack() { if (!this.changed) return null; const clubs = {}; TEAMS.forEach((t, i) => { const d = take(t), o = Object.fromEntries(KEYS.filter(k => !same(d[k], this.first[i][k])).map(k => [k, d[k]])); if (Object.keys(o).length) clubs[i] = o; }); return copy({ v: 1, ...this.now(), clubs }); }
  reset() { this.rename(this.names); TEAMS.forEach((t, i) => this.put(i, this.first[i])); }
  // Back to what pack() gave. False, and everything as it came, when that can't be read
  load(d) {
    this.reset(); if (!d) return true; try {
      if (d.v !== 1) throw new Error('unknown kind of club file'); const l = this.first.map((f, i) => sound({ ...copy(f), ...d.clubs[i] })); this.arrange(l.map(c => [c.conf, c.div])); l.forEach((c, i) => { if (d.clubs[i]) this.put(i, c); }); this.rename(d); return true;
    } catch (e) { console.warn(e); this.reset(); return false; }
  }
}
export const clubs = new Clubs();
