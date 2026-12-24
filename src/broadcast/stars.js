// Who is having the best game, and how the graphics put it. Works on box-score lines.
export const worth = q => q.pts + q.reb * .8 + q.ast + q.stl * 1.4 + q.blk * 1.4;
export const statLine = q => [`${q.pts} points`, q.reb && `${q.reb} rebound${q.reb > 1 ? 's' : ''}`, q.ast && `${q.ast} assist${q.ast > 1 ? 's' : ''}`].filter(Boolean).slice(0, 3).join(', ');
// the best man on the winning side: team, his line, and the player if he is on the floor
export function playerOfTheGame(G) { const team = G.score[0] > G.score[1] ? 0 : 1, line = Object.values(G.bench.box).filter(q => G.T[team].roster.includes(q.pl)).sort((a, b) => worth(b) - worth(a))[0]; return { team, line, p: line && G.p.find(p => p.pl === line.pl && !p.off) }; }
// the best of the ten on the floor: [line, player]
export const bestOnFloor = G => Object.values(G.bench.box).map(q => [q, G.p.find(p => p.pl === q.pl && !p.off)]).filter(x => x[1]).sort((a, b) => worth(b[0]) - worth(a[0]))[0];
