// Which uniform each side wears.
import { lin } from '../game/league.js';
const SETS = ['home', 'away', 'alt'], apart = (x, y) => { const p = lin(x), q = lin(y); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]); };
// teams: yours and theirs; want: 'auto' or a set for each; host: 0 or 1. When the two shirts look alike, one side changes, and it isn't the one that chose.
export function pickKits(teams, want, host) {
  const wear = host ? ['away', 'home'] : ['home', 'away'], shirt = (i, k) => teams[i].kits[k][0]; for (const i of [0, 1]) if (want[i] && want[i] !== 'auto') wear[i] = want[i]; if (apart(shirt(0, wear[0]), shirt(1, wear[1])) >= .16) return wear;
  const o = want[1] !== 'auto' && want[0] === 'auto' ? 0 : 1, gap = k => apart(shirt(o, k), shirt(1 - o, wear[1 - o])); wear[o] = SETS.slice().sort((x, y) => gap(y) - gap(x))[0]; return wear;
}
