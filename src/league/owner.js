import { WOMEN } from '../mode.js';
// The owner: the club's money, what is expected this season and how much longer you will be in charge.
import { clamp } from '../math.js';
import { DAYS } from './rules.js';
import { english, phrase, small } from '../i18n.js';
// what a season has to reach: [places in the power ranking, words, playoff round (see playoffs.reached), wins]
const GOALS = WOMEN ? [[3, english('Reach the finals'), 4, 0], [6, english('Win a playoff series'), 3, 0], [10, english('Make the playoffs'), 1, 0], [15, english('Win at least {n} games'), 0, 1]] : [[3, english('Reach the conference finals'), 3, 0], [8, english('Win a playoff series'), 2, 0], [15, english('Make the playoffs'), 1, 0], [21, english('Reach the play-in'), .5, 0], [30, english('Win at least {n} games'), 0, 1]];
export const rung = n => GOALS.findIndex(g => n <= g[0]); // which of them the club gets that is number n in the power ranking
export class Owner {
  constructor(L) { this.L = L; }
  goal() { const { L } = this, n = L.powerRank(L.s.user), [, text, round, wins] = GOALS[rung(n)], w = wins ? Math.max(WOMEN ? 10 : 18, L.hope(L.s.user) - 4) : 0; return { text: phrase(text, w ? { n: w } : undefined), round, wins: w }; }
  met() { const { L } = this, { s } = L, g = s.goal; return g.wins ? L.mine.w >= g.wins : L.playoffs.reached(s.user) >= g.round; }
  // the season is over: how the owner took it
  review() {
    const { L } = this, { s } = L, got = L.playoffs.reached(s.user), met = this.met(), t = L.mine, f = this.finances(s.user), lines = [], add = (text, n) => { if (n) lines.push([text, n]); }, goal = small(s.goal.text); add(met ? phrase('Goal met: {goal}', { goal }) : phrase('Goal missed: {goal}', { goal }), met ? 12 : -16); if (got === 5) add(phrase('A championship'), 30); else if (got === 4) add(phrase('A place in the Finals'), 12); const cup = L.cup.reached(s.user); if (cup === 5) add(phrase('Winning the League Cup'), 8); else if (cup === 4) add(phrase('A place in the Cup final'), 3);
    add(t.w > t.hope + 5 ? phrase('More wins than anybody expected') : t.w < t.hope - 7 ? phrase('Fewer wins than expected') : '', t.w > t.hope + 5 ? 7 : t.w < t.hope - 7 ? -8 : 0); add(f.profit < -40000 ? phrase('The club lost a lot of money') : f.profit > 60000 ? phrase('A healthy profit') : '', f.profit < -40000 ? -7 : f.profit > 60000 ? 4 : 0); const was = s.trust; s.trust = clamp(Math.round(s.trust + lines.reduce((a, l) => a + l[1], 0)), 0, 100); s.fired = s.trust <= 14; return { lines, was, now: s.trust, profit: f.profit, met };
  }
  offers() { const { L } = this; return L.standing(null).slice(-9).filter(t => t.id !== L.s.user).slice(-4).map(t => t.id); }
  // --------------------------------------------------------------- money
  newYear() { for (const t of this.L.s.teams) t.books = { gate: 0 }; }
  gate(g) { const t = this.L.s.teams[g.h]; t.books.gate += (900 + t.hype * 24) * this.L.s.cap / 165000 * (g.po ? 1.6 + this.L.playoffs.series(g.po).r * .35 : g.pre ? .3 : g.cup > 1 ? 1.4 : 1); }
  finances(t) {
    const { L } = this, { s } = L, team = s.teams[t], k = s.cap / 165000, done = s.phase === 'reg' ? s.day / DAYS : s.phase === 'pre' || s.phase === 'fa' ? 0 : 1, league = 142000 * k * done, sponsors = (18000 + team.hype * 420) * k * done, payroll = L.contracts.payroll(t), wages = payroll * done, tax = L.contracts.tax(t), costs = 53000 * k * done, staff = L.staff.wages(t, s.season) * done, cash = team.books.cash || 0, income = league + sponsors + team.books.gate + cash, spend = wages + staff + costs + (done === 1 ? tax : 0); return { gate: team.books.gate, cash, league, sponsors, wages, staff, costs, tax, payroll, income, spend, profit: income - spend, done };
  }
}
