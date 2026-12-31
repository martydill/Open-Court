import { WOMEN } from '../mode.js';
// What a player's ratings are worth on the floor, and how the difficulty level bends them.
import { clamp } from '../math.js';
import { canRise } from './physique.js';
export const dunkSkill = p => WOMEN && !canRise(p) ? 0 : (p.a.dunk - 25) / 74; // 0 cannot dunk, 1 is elite
export const hop = p => clamp((p.a.jmp - 45) / 100 * .42, 0, .23);           // extra metres off the floor
export const wear = p => 1.45 - p.a.end / 120;                                // how fast energy drains
export const rash = p => 1.75 - p.a.iq / 108;                                 // fouls and bad gambles
export const zone = (p, a) => a && a.ft ? (.55 + .55 * p.a.ft / 100) : 1;     // size of the green window
// sh, ai, def, spd: the computer's shooting, decisions, defense and speed; win: how forgiving the user's release is
export const DIFF = { Rookie: { sh: .74, ai: .84, def: .80, win: 1.5, spd: .95 }, Pro: { sh: .97, ai: .97, def: .96, win: 1, spd: 1 }, 'All-Star': { sh: 1.08, ai: 1.07, def: 1.10, win: .72, spd: 1.03 } };
