// The words on the screen in the user's language. The English is in the code and is its own key; a table in assets/lang/ has the same line in another language, and a line it lacks stays English.
// Nothing here needs a page, so the game itself can use it. What is saved or compared stays English: only words on their way to the screen go through tr().
// A line can have places to fill in, as {name}. ## and what follows it tells apart two lines that are the same in English, and is never shown: 'Play##log'.
import { WOMEN } from './mode.js';

// Apply only to the game's own English copy, before inserting values.
// Names, editor input, saved phrases and simulation keys stay untouched.
const terms = { he: 'she', him: 'her', his: 'her', himself: 'herself', man: 'player', men: 'players' };
function womenCopy(s) {
  if (s === 'Men’s') return s;
  return s.replace(/Sixth Man/g, 'Sixth Player').replace(/big men/g, 'post players').replace(/big man/g, 'post player')
    .replace(/(?<!\{)\b(he|him|his|himself|man|men)\b/gi, w => {
      const k = w.toLowerCase(), word = terms[k];
      return k === w ? word : word[0].toUpperCase() + word.slice(1);
    });
}
export const LANGUAGES = { en: 'English', fr: 'Français' };
const TIDY = { // what a language's typography asks for that nobody should have to type
  fr: s => s.replace(/ (?=[:;!?»%])/g, '\u00a0').replace(/« /g, '«\u00a0').replace(/'/g, '’')
}, SHORT = { fr: /^[aeiouàâéèêëîïôûœ]/i }; // before one of these, de and que lose their e
let code = 'en', words = new Map(), rules = new Intl.PluralRules('en');
export const missing = new Set(); // the lines that were asked for and aren't in the table, for the tests
// from now on, this language. table: { English: line, or { one, other } where a number decides }
export function speak(to, table = {}) {
  const tidy = TIDY[to] || (s => s), each = v => typeof v === 'string' ? tidy(v) : Object.fromEntries(Object.entries(v).map(([k, s]) => [k, tidy(s)]));
  code = to; rules = new Intl.PluralRules(to); words = new Map(Object.entries(table).map(([k, v]) => [k, each(v)])); missing.clear();
}
export const language = () => code, knows = text => words.has(text);
// Marks a line that tr() is given later, so that scripts/strings.js finds it
export const english = text => text;
// text: the English, or { one, other } where it depends on v.n. v: what goes in the places, and more than the English uses if another language could do with it
export function tr(text, v) {
  const key = typeof text === 'string' ? text : text.other; if (!key) return ''; let s = words.get(key); if (s === undefined) { if (code !== 'en') missing.add(key); s = text; }
  if (typeof s !== 'string') s = s[s === text ? v?.n === 1 ? 'one' : 'other' : rules.select(Number(v?.n))] ?? s.other; s = s.replace(/##.*$/, ''); if (WOMEN && code === 'en') s = womenCopy(s); if (!v) return s;
  return s.replace(/((?<![\p{L}])(?:de|que) )?\{(\w+)\}/giu, (all, small = '', k) => k in v ? (small && SHORT[code]?.test(v[k]) ? small.slice(0, -2) + '’' : small) + v[k] : all);
}
// a number as it is written there. digits: how many after the point
const writers = {}; export const num = (v, digits = 0) => (writers[code + digits] ||= new Intl.NumberFormat(code, { minimumFractionDigits: digits, maximumFractionDigits: digits })).format(v);
// A line that is saved and read later, maybe in another language: { k: the line, v: what goes in its places }, plain data. A value can be such a line itself, a list of them ("a, b and c"),
// or a number with so many digits, { v, d }. told() puts it into words. It also takes a finished line, as the leagues saved before this have them, and looks up those that are always the same
export const phrase = (text, v) => v ? { k: text, v } : { k: text };
export const told = x => {
  if (x == null || typeof x === 'number') return x ?? ''; if (typeof x === 'string') return knows(x) ? tr(x) : x; if (Array.isArray(x)) return listed(x.map(told)); if ('d' in x) return num(x.v, x.d);
  const s = tr(x.k, x.v && Object.fromEntries(Object.entries(x.v).map(([k, y]) => [k, typeof y === 'object' ? told(y) : y]))); return x.low ? small(s) : s;
};
// the same line further on in a sentence, without its capital
export const small = x => typeof x === 'string' ? x.replace(/^\p{Lu}(?!\p{Lu})/u, c => c.toLowerCase()) : { ...x, low: 1 }, capital = s => s.replace(/^./u, c => c.toUpperCase());
export const listed = l => l.length > 1 ? tr('{list} and {last}', { list: l.slice(0, -1).join(', '), last: l.at(-1) }) : l[0] ?? '';
// a date. how: what toLocaleDateString wants to know
const calendars = {}; export const date = (t, how) => (calendars[code + JSON.stringify(how)] ||= new Intl.DateTimeFormat(code, { ...how, timeZone: 'UTC' })).format(t).replace(/\./g, '');
// what a line can say about a club: its nickname, and its city for a language where a nickname would need to be male or female
export const clubWords = t => ({ team: t.nick, city: t.city });
