// Who is having the best game, and how the graphics put it. Works on box-score lines.
import { tr } from '../i18n.js';
export const worth = q => q.pts + q.reb * .8 + q.ast + q.stl * 1.4 + q.blk * 1.4;
export const statLine = q => [tr({ one: '{n} point', other: '{n} points' }, { n: q.pts }), q.reb && tr({ one: '{n} rebound', other: '{n} rebounds' }, { n: q.reb }), q.ast && tr({ one: '{n} assist', other: '{n} assists' }, { n: q.ast })].filter(Boolean).slice(0, 3).join(', ');
// what the bar says in a replay: how many he has of whatever he just did, or else his line
const FEATS = { block: q => tr({ one: '{n} block', other: '{n} blocks' }, { n: q.blk }), steal: q => tr({ one: '{n} steal', other: '{n} steals' }, { n: q.stl }) };
export function feat(kind, q) { if (kind === 'review') return tr('Official review'); const f = FEATS[kind]; if (!f) return kind === 'ankle' ? tr('Leaves his man behind') : statLine(q); return f(q); }
// the best man on the winning side: team, his line, and the player if he is on the floor
export function playerOfTheGame(G) { const team = G.score[0] > G.score[1] ? 0 : 1, line = Object.values(G.bench.box).filter(q => G.T[team].roster.includes(q.pl)).sort((a, b) => worth(b) - worth(a))[0]; return { team, line, p: line && G.p.find(p => p.pl === line.pl && !p.off) }; }
// the best of the ten on the floor: [line, player]
export const bestOnFloor = G => Object.values(G.bench.box).map(q => [q, G.p.find(p => p.pl === q.pl && !p.off)]).filter(x => x[1]).sort((a, b) => worth(b[0]) - worth(a[0]))[0];
