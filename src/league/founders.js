// The men a league begins with: the clubs' own players, put on one scale. On the exhibition rosters nearly every club's best man is its point guard
// and no power forward is a star. Here each position gets the same spread of good and bad: a man keeps his place among the men of his position,
// and the league as a whole is exactly as good as before.
import { TEAMS } from '../game/league.js';
import { tune } from './people.js';
let made = null;
export function founders() {
  if (made) return made; made = TEAMS.map(t => t.roster.map(p => ({ ...p, a: { ...p.a } })));
  for (const [from, to] of [[0, 5], [5, 10]]) { // starters and bench apart
    const men = made.flatMap((r, t) => r.slice(from, to).map(p => ({ p, t }))), marks = men.map(m => m.p.ovr).sort((a, b) => b - a);
    for (let pos = 0; pos < 5; pos++) men.filter(m => m.p.pos === pos).sort((a, b) => b.p.ovr - a.p.ovr || a.t - b.t).forEach((m, i) => tune(m.p, marks[i * 5 + (pos * 2 + i) % 5])); // who gets the best mark of five goes round the positions
  }
  return made;
}
// how good a club's five starters are, as shown when choosing one
export const strength = t => Math.round(founders()[t].slice(0, 5).reduce((a, p) => a + p.ovr, 0) / 5);
