import { WOMEN } from '../mode.js';
// What the browser remembers between visits.
import { PRESETS } from '../render/quality.js';
import { TEAMS } from '../game/league.js';
import { QUARTERS, USUAL, gameOf } from '../game/lengths.js';
import { PLACES } from '../venue/practice/places.js';
// one value: read it, or write it when v is given. What was kept before the game was renamed is under 'looseball.', and is read until there is something newer
export function store(k, v) { if (WOMEN && ['league', 'clubs', 'rosters', 'options'].includes(k)) k = 'women.' + k; try { if (v === undefined) return JSON.parse(localStorage.getItem('opencourt.' + k) ?? localStorage.getItem('looseball.' + k)); localStorage.setItem('opencourt.' + k, JSON.stringify(v)); } catch (e) { return null; } }
export function loadGraphics(phone, fresh = false) {
  const saved = !fresh && store('graphics');
  const fallback = !fresh && store('ultra') === true ? 'ultra' : phone ? 'medium' : 'high';
  const preset = typeof saved?.preset === 'string' && Object.hasOwn(PRESETS, saved.preset) ? saved.preset : fallback;
  return { preset, automatic: saved?.automatic !== false };
}
// the match-up on the menu: my club and the opponent's (indexes into TEAMS), where they play, uniforms and line-ups
export function loadChoice(fresh) {
  const offset = Math.floor(TEAMS.length / 2), c = { me: 0, op: offset, home: true, kit: { me: 'auto', op: 'auto' }, line: {}, ...(fresh ? {} : store('league') || {}) }; if (!TEAMS[c.me]) c.me = 0; if (!TEAMS[c.op] || c.op === c.me) c.op = (c.me + offset) % TEAMS.length; return c;
}
// how games are played, and what is shown and heard. Anything missing, or that isn't a choice any more, is as it was on a first visit
const OPTIONS = { diff: ['Pro', 'Rookie', 'All-Star'], len: [USUAL, ...QUARTERS].map(gameOf), sound: [true, false], replays: [true, false], announcer: [false, true], crt: [false, true], sprites: [false, true], rumble: [true, false], fatigue: [true, false], fouls: [true, false], subs: [true, false], court: PLACES.map(p => p.id) }; // the first of each is what a first visit has
// How loud each kind of sound is, 0 to 100, and all of them together
export const VOLUMES = { all: 80, court: 80, crowd: 80, music: 80, signals: 80 };
export function loadVolumes(fresh) { const had = !fresh && store('volumes') || {}; return Object.fromEntries(Object.entries(VOLUMES).map(([k, v]) => [k, Number.isFinite(had[k]) ? Math.round(Math.min(100, Math.max(0, had[k]))) : v])); }
export function loadOptions(fresh) { const had = !fresh && store('options') || {}; return Object.fromEntries(Object.entries(OPTIONS).map(([k, l]) => [k, l.includes(had[k]) ? had[k] : l[0]])); }
