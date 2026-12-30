// Finds every line the game can put on the screen through tr(), and compares them with the tables in assets/lang/.
//   npm run strings                says, for each language, what is missing and what is no longer used
//   npm run strings -- fr --add    also puts what is missing into fr.json, in English, to be translated there, and takes out what isn't used
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), at = p => join(ROOT, p);
const files = d => readdirSync(at(d), { withFileTypes: true }).flatMap(f => f.isDirectory() ? files(`${d}/${f.name}`) : f.name.endsWith('.js') ? [`${d}/${f.name}`] : []);
// The text in brackets from i on, which is just after the opening one, up to the first comma that isn't inside anything
function first(s, i) {
  let deep = 0, q = '', from = i; for (; i < s.length; i++) { const c = s[i]; if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; } if (c === "'" || c === '"' || c === '`') q = c; else if ('([{'.includes(c)) deep++; else if (')]}'.includes(c)) { if (!deep--) break; } else if (c === ',' && !deep) break; } return s.slice(from, i);
}
const LITERAL = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g, plain = s => s.replace(/\\(.)/g, '$1'), literals = s => [...s.matchAll(LITERAL)].map(m => plain(m[1] ?? m[2])).filter(Boolean);
// The lines in a piece of code: whatever is quoted in the first argument of tr(), phrase() and their like. Of { one, other } only the second counts, which is the key
export function linesIn(code) {
  return [...code.matchAll(/(?<![\w.$])(?:tr|said|english|phrase)\(/g)].flatMap(m => { const s = first(code, m.index + m[0].length); return literals(/^\s*\{\s*one:/.test(s) ? s.slice(s.indexOf('other:')) : s); });
}
// The words in the page itself, with what comes after ## where data-t gives it; the same rules as translatePage in src/app/language.js
const VOID = /^(meta|link|input|br|img|hr)$/i, entity = s => s.replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
export function linesOfPage(html) {
  const out = [], open = [], add = (s, t) => { const k = entity(s).trim(); if (/\p{L}{2}/u.test(k)) out.push(t ? `${k}##${t}` : k); }; html = html.slice(html.indexOf('<body')).replace(/<!--[^]*?-->/g, '').replace(/<(script|style)\b[^]*?<\/\1>/g, '');
  for (const [, close, tag, more, text] of html.matchAll(/<(\/?)([a-z][\w-]*)((?:\s[^>]*)?)>|([^<]+)/gi)) {
    if (text != null) { const e = open.at(-1); if (e && !e.no) add(text, e.t); continue; } if (close) { while (open.length && open.pop().tag !== tag); continue; }
    const t = more.match(/\sdata-t="([^"]*)"/)?.[1], held = !!open.at(-1)?.no, no = held || t === 'no'; if (!held) for (const [, , v] of more.matchAll(/\s(aria-label|title)="([^"]*)"/g)) add(v, ''); if (!VOID.test(tag)) open.push({ tag, t, no });
  }
  return out;
}
// The lines kept in tables that the game shares with the rest of the program, which give them to tr() from there
async function tables() {
  globalThis.matchMedia ??= () => ({ matches: false }); globalThis.location ??= { search: '' }; globalThis.document ??= { getElementById: () => null }; // dom.js asks these as it loads
  const load = p => import(new URL(`../src/${p}`, import.meta.url)), [L, T, { AREAS }, { SHOTS }, { GUIDE, BRIEF }, { KINDS }, { TYPES }, R, { CHOICES }] = await Promise.all(['game/league.js', 'game/traits.js', 'game/areas.js', 'game/log.js', 'app/guide.js', 'league/medical.js', 'game/physique.js', 'game/rosters.js', 'game/clubs.js'].map(load)), row = l => l.filter(s => typeof s === 'string');
  const guide = [...GUIDE, ...BRIEF.map(l => [null, l])].flatMap(([title, lines]) => [title, ...lines.flatMap(([what, how]) => [what, how])]).filter(Boolean), said = guide.flatMap(s => [...s.matchAll(/\{\w+\|([^}]+)\}/g)].map(m => m[1]));
  return [...L.POS, ...L.POSN, ...Object.keys(L.STYLE), ...L.STYLES.flat(), ...L.RATINGS.map(r => r[1]), ...Object.values(T.BADGES).flatMap(row), ...Object.values(T.LEANINGS).flat(2).filter(s => typeof s === 'string'), ...AREAS, ...SHOTS, ...KINDS.map(k => k[0]), ...Object.keys(TYPES), ...[...Object.values(R.ARMS), ...Object.values(R.LEGS)].map(a => a[0]), ...Object.values(T.TENDENCIES), ...['shape', 'art', 'wood', 'roof', 'board', 'cut'].flatMap(k => CHOICES[k].filter(v => !['two', 'club', 'pin'].includes(v)).map(v => v[0].toUpperCase() + v.slice(1))), ...guide.filter(s => /\p{L}/u.test(s.replace(/\{[^}]*\}/g, ''))), ...said];
}
export async function everyLine() { return [...new Set([...files('src').flatMap(p => linesIn(readFileSync(at(p), 'utf8'))), ...linesOfPage(readFileSync(at('index.html'), 'utf8')), ...await tables()])]; }
export const LANG = 'assets/lang', languages = () => readdirSync(at(LANG)).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)), tableOf = code => JSON.parse(readFileSync(at(`${LANG}/${code}.json`), 'utf8'));
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lines = await everyLine(), only = process.argv.slice(2).filter(a => !a.startsWith('--')), add = process.argv.includes('--add');
  for (const code of only.length ? only : languages()) {
    const had = tableOf(code), none = lines.filter(k => !Object.hasOwn(had, k)), old = Object.keys(had).filter(k => !lines.includes(k)); console.log(`${code}: ${lines.length} lines, ${none.length} missing, ${old.length} no longer used`); for (const k of none) console.log(`  + ${k}`); for (const k of old) console.log(`  - ${k}`);
    if (add) writeFileSync(at(`${LANG}/${code}.json`), JSON.stringify(Object.fromEntries(lines.map(k => [k, had[k] ?? k])), null, 1) + '\n');
  }
}
