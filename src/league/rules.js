// The rule book: the salary cap and what follows from it, contract limits, the lottery and the calendar. Money is in thousands of dollars.
import { clamp } from '../math.js';
import { date, language, phrase, told } from '../i18n.js';
export const CAP = 165000, ROSTER = { min: 14, max: 15, camp: 21, dress: 8 }, GAMES = 82;
// everything below is a share of the cap, so it all grows with it
const SHARE = { tax: 1.215, apron1: 1.267, apron2: 1.344, floor: .9, mle: .0912, tmle: .0368, room: .0568, bae: .0332, average: .083, cash: .0464 };
export const limits = cap => ({ cap, ...Object.fromEntries(Object.entries(SHARE).map(([k, v]) => [k, Math.round(cap * v)])) });
const MIN = [.0082, .0132, .0148, .0154, .0159, .0172, .0186, .0199, .0212, .0214, .0235];
export const minimum = (exp, cap) => Math.round(MIN[Math.min(10, exp)] * cap);
// a tenth-year man may earn 35% of the cap, a young one 25%
export const maximum = (exp, cap) => Math.round(cap * (exp >= 10 ? .35 : exp >= 7 ? .30 : .25));
// first-round picks are paid by where they were taken: [pick, share of the cap in the first year]
const SCALE = [[1, .0894], [3, .0718], [5, .0587], [10, .0368], [14, .0299], [20, .0223], [30, .0178]];
export function rookieScale(pick, cap) {
  const i = Math.max(1, SCALE.findIndex(([n]) => n >= pick)), [a, x] = SCALE[i - 1], [b, y] = SCALE[i], first = cap * (x + (y - x) * clamp((pick - a) / (b - a), 0, 1));
  return [1, 1.05, 1.10, 1.20].map(k => Math.round(first * k));
}
// luxury tax: each slice over the line costs more than the one before
const SLICE = .0368, RATES = [1, 1.25, 3.5, 4.75];
export function taxBill(payroll, cap) { let over = payroll - limits(cap).tax, bill = 0; for (let i = 0; over > 0; i++) { const part = Math.min(over, cap * SLICE); bill += part * (RATES[i] ?? 4.75 + (i - 3) * .5); over -= part; } return Math.round(bill); }
// How much salary a club over the cap may take back for what it sends out.
export function takeBack(out, cap) { const k = cap / 154647; return Math.round(out <= 7500 * k ? out * 2 + 250 : out <= 29000 * k ? out + 7500 * k : out * 1.25 + 250); }
// chance in a thousand of the first pick, worst record first
export const LOTTERY = [140, 140, 140, 125, 105, 90, 75, 60, 45, 30, 20, 15, 10, 5];

// --------------------------------------------------------------- the calendar: day 0 is opening night, a Tuesday in late October
const DAY = 864e5, utc = (y, m, d) => Date.UTC(y, m, d);
export const DAYS = 174, DEADLINE = 107, TRADEABLE = 56, STARS = 115, BREAK = 6, PLAYIN = 175, PLAYOFFS = 179;
// Camp opens CAMP days before the season, with preseason games on these days and the ones after them. The League Cup has five Fridays and three nights with nothing else on
export const CAMP = 20, PRESEASON = [-15, -12, -9, -6], CUP = { nights: [10, 17, 24, 31, 38], quarters: 49, semis: 53, final: 56 };
export function opening(season) { let t = utc(season, 9, 19); while (new Date(t).getUTCDay() !== 2) t += DAY; return t; }
// phase: where the league is in its year. day counts within the season, back from it in camp, and from 1 July in free agency.
export function dateOf({ season, phase, day }) {
  return phase === 'pre' && day >= 0 ? utc(season, 9, 12) : phase === 'end' ? utc(season + 1, 5, 21) : phase === 'draft' ? utc(season + 1, 5, 25) : phase === 'opts' ? utc(season + 1, 5, 29) : phase === 'fa' ? utc(season, 6, 1 + day) : opening(season) + day * DAY;
}
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), WEEK = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ');
export const dayText = t => { if (language() !== 'en') return date(t, { weekday: 'short', day: 'numeric', month: 'short' }); const d = new Date(t); return `${WEEK[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
export const fullDate = t => `${dayText(t)} ${new Date(t).getUTCFullYear()}`;
export const seasonName = y => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;

// cost: the same as a line to save, see phrase() in i18n.js
export const cost = k => { const m = Math.abs(k) / 1000, n = m >= 1000 ? { v: m / 1000, d: 2 } : { v: m, d: m >= 100 ? 0 : 1 }; return m >= 1000 ? k < 0 ? phrase('-${n}B', { n }) : phrase('${n}B', { n }) : k < 0 ? phrase('-${n}M', { n }) : phrase('${n}M', { n }); }, money = k => told(cost(k));
