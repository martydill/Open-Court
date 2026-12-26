// What the browser remembers between visits.
import { TEAMS } from '../game/league.js';
import { PLACES } from '../venue/practice/places.js';
// one value: read it, or write it when v is given
export function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('looseball.' + k)); localStorage.setItem('looseball.' + k, JSON.stringify(v)); } catch (e) { return null; } }
// the match-up on the menu: my club and the opponent's (indexes into TEAMS), where they play, uniforms and line-ups
export function loadChoice(fresh) {
  const c = { me: 0, op: 15, home: true, kit: { me: 'auto', op: 'auto' }, line: {}, ...(fresh ? {} : store('league') || {}) }; if (!TEAMS[c.me]) c.me = 0; if (!TEAMS[c.op] || c.op === c.me) c.op = (c.me + 15) % 30; return c;
}
// how games are played, and what is shown and heard. Anything missing, or that isn't a choice any more, is as it was on a first visit
const OPTIONS = { diff: ['Pro', 'Rookie', 'All-Star'], len: [180, 60, 300], sound: [true, false], replays: [true, false], announcer: [false, true], fatigue: [true, false], fouls: [true, false], subs: [true, false], court: PLACES.map(p => p.id) }; // the first of each is what a first visit has
export function loadOptions(fresh) { const had = !fresh && store('options') || {}; return Object.fromEntries(Object.entries(OPTIONS).map(([k, l]) => [k, l.includes(had[k]) ? had[k] : l[0]])); }
