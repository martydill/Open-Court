// The men a league begins with: the clubs' own players, put on one scale. On the exhibition rosters nearly every club's best man is its point guard
// and no power forward is a star. Here each position gets the same spread of good and bad: a man keeps his place among the men of his position,
// and the league as a whole is exactly as good as before. If the user has changed the rosters the league begins with his: a man whose ratings he set keeps them as they are.
import { TEAMS, five } from '../game/league.js';
import { rosters } from '../game/rosters.js';
import { tune } from './people.js';
let level = null, made = null, turn = -1;
// the original men on that one scale, by key
function levelled() {
  if (level) return level; const clubs = rosters.home.map(l => l.map(k => { const p = rosters.first.get(k); return { ...p, a: { ...p.a } }; }));
  for (const [from, to] of [[0, 5], [5, 10]]) { // starters and bench apart
    const men = clubs.flatMap((r, t) => r.slice(from, to).map(p => ({ p, t }))), marks = men.map(m => m.p.ovr).sort((a, b) => b - a);
    for (let pos = 0; pos < 5; pos++) men.filter(m => m.p.pos === pos).sort((a, b) => b.p.ovr - a.p.ovr || a.t - b.t).forEach((m, i) => tune(m.p, marks[i * 5 + (pos * 2 + i) % 5])); // who gets the best mark of five goes round the positions
  }
  return level = new Map(clubs.flat().map(p => [p.key, p]));
}
const begin = ({ rev, wears, ...p }) => { if (rosters.rated(p)) return { ...p, a: { ...p.a } }; const { a, ovr } = levelled().get(p.key); return { ...p, a: { ...a }, ovr }; };
export function founders() { if (turn !== rosters.turn) { turn = rosters.turn; made = TEAMS.map(t => t.roster.map(begin)); } return made; }
// the men the user left without a club
export const unsigned = () => rosters.free.map(p => ({ ...begin(p), gear: rosters.colours(p).slice() }));
// how good a club's five starters are, as shown when choosing one
export const strength = t => five(founders()[t]);
// how good a club is with everybody fit, on the ratings scale: its ten best men, each by the minutes he gets
const WEIGHT = [36, 35, 33, 31, 29, 25, 19, 15, 11, 6].map(m => m / 240);
export function depth(men) { const l = men.map(p => p.ovr).sort((a, b) => b - a); return WEIGHT.reduce((a, w, i) => a + w * (l[i] ?? 60), 0); }
