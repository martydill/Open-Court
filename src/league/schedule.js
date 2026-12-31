import { WOMEN } from '../mode.js';
// The fixture list: 44 or 82 games per club, laid out over the calendar.
import { TEAMS } from '../game/league.js';
import { DAYS, STARS, BREAK, CUP, opening } from './rules.js';
// Four games with each club in the division, three or four with the rest of the conference, two with the other conference. Returns [home, away] pairs.
export function pairings(dice, clubs = TEAMS) {
  const G = [], add = (h, a, n) => { for (let i = 0; i < n; i++) G.push([h, a]); }, groups = {}; clubs.forEach(t => { (groups[t.conf * 3 + t.div] ??= []).push(t.id); });
  if (WOMEN) {
    // Home and away against all fourteen, then a third meeting with
    // alternating hosts. Two neighbours in the draw also play a fourth.
    const ids = dice.shuffle(clubs.map(t => t.id));
    ids.forEach((t, i) => {
      for (let j = 1; j <= (ids.length - 1) / 2; j++) {
        const u = ids[(i + j) % ids.length];
        add(t, u, 2); add(u, t, j === 1 ? 2 : 1);
      }
    });
    return G;
  }
  for (const k in groups) dice.shuffle(groups[k]);
  for (let i = 0; i < 30; i++) for (let j = i + 1; j < 30; j++) if (clubs[i].conf !== clubs[j].conf) { add(i, j, 1); add(j, i, 1); } else if (clubs[i].div === clubs[j].div) { add(i, j, 2); add(j, i, 2); }
  // between two divisions each club plays three of the others four times and two of them three times, once with the extra home game and once without
  for (const c of [0, 1]) for (const [x, y] of [[0, 1], [0, 2], [1, 2]]) groups[c * 3 + x].forEach((a, i) => groups[c * 3 + y].forEach((b, j) => { const o = (j - i + 5) % 5; add(a, b, o === 1 ? 1 : 2); add(b, a, o === 0 ? 1 : 2); }));
  return G;
}
const BUSY = [7, 8, 6, 10.5, 4.5, 10.5, 8]; // games on a usual Sunday, Monday and so on
// groups: the clubs in each group of the League Cup, if there is one. Its nights are filled first, and each game of its own is marked cup. clubs: the conference and division of each club, by default as in TEAMS
export function schedule(season, dice, groups = [], clubs = TEAMS) {
  const left = dice.shuffle(pairings(dice, clubs)), dark = groups.length ? [CUP.quarters, CUP.semis, CUP.final] : [], play = Array.from({ length: clubs.length }, () => new Set(dark)), togo = Array(clubs.length).fill(WOMEN ? 44 : 82), count = left.length, out = [], first = new Date(opening(season)), eve = Math.round((Date.UTC(season, 11, 24) - first) / 864e5);
  const days = []; for (let d = 0; d < DAYS; d++) if (d !== eve && !dark.includes(d) && (d < STARS || d >= STARS + BREAK)) days.push(d);
  const weight = d => d === 0 ? 3 : d === DAYS - 1 ? 15 : BUSY[(d + 2) % 7], total = days.reduce((a, d) => a + weight(d), 0), on = (t, d) => play[t].has(d);
  // how much a club would rather not play on day d: null when it can't
  const strain = (t, d) => { if (on(t, d)) return null; const a = on(t, d - 1), b = on(t, d + 1); if (a && on(t, d - 2) || b && on(t, d + 2) || a && b) return null; let n = 0; for (let k = -5; k <= 5; k++) if (on(t, d + k)) n++; return (a || b ? .4 : 0) + n * 1.1; };
  const book = (i, d) => { const [h, a] = left[i]; left.splice(i, 1); play[h].add(d); play[a].add(d); togo[h]--; togo[a]--; out.push({ d, h, a }); };
  // in a group everybody meets once, with two at home and two away, and one club is idle each night
  for (const g of groups) { const l = dice.shuffle(g.slice()); CUP.nights.forEach((d, r) => { for (const [x, y] of [[r + 1, r + 2], [r + 3, r]].map(p => p.map(k => l[k % 5]))) { book(left.findIndex(([h, a]) => h === x && a === y), d); out[out.length - 1].cup = 1; } }); }
  // two clubs that may meet in the later rounds keep a game for it: the last one either has at home to the other stays until those are over
  const kept = new Map(), key = (h, a) => h * clubs.length + a; if (groups.length) for (const [h, a] of left) if (WOMEN || clubs[h].conf === clubs[a].conf) kept.set(key(h, a), (kept.get(key(h, a)) || 0) + 1); const early = (h, a, d) => d <= CUP.final && kept.get(key(h, a)) === 1, fix = (i, d) => { const k = key(...left[i]); if (kept.has(k)) kept.set(k, kept.get(k) - 1); book(i, d); };
  let due = 0; days.forEach((d, k) => {
    due += weight(d) / total * count; const rest = days.length - k, n = Math.round(due) - out.filter(g => g.d <= d).length;
    for (let j = 0; j < n; j++) { let best = -1, top = -1e9; for (let i = 0; i < left.length; i++) { const [h, a] = left[i]; if (early(h, a, d)) continue; const x = strain(h, d), y = x == null ? null : strain(a, d); if (y == null) continue; const v = (togo[h] + togo[a]) / rest * 26 + Math.max(togo[h], togo[a]) / rest * 14 - x - y + (i * 7919 % 101) / 60; if (v > top) { top = v; best = i; } } if (best < 0) break; fix(best, d); }
  });
  // whatever did not fit goes on the day that hurts least
  while (left.length) { const [h, a] = left[0]; let best = -1, low = 1e9; for (const d of days) { if (on(h, d) || on(a, d) || early(h, a, d)) continue; const v = (strain(h, d) ?? 40) + (strain(a, d) ?? 40); if (v < low) { low = v; best = d; } } fix(0, best); }
  return out.sort((a, b) => a.d - b.d).map((g, i) => ({ i, ...g }));
}
