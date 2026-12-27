// What makes one man play differently from another with the same ratings: his badges, which are things he does better than his ratings say, and his leanings, which
// are what he likes to do. Both come from his ratings and his name, so a man in a league begun before this has them too, and they change as he does. Only leanings that the user or a league file has set are saved, in p.lean, and those stay as they are.
import { clamp } from '../math.js';
import { tr } from '../i18n.js';
export const STRONG = .5, MOST = 3; // beyond STRONG a leaning is worth a name; how many badges a man can have
// a number of his own for each k, -1 to 1, most near 0. look.who: the name he had before the user gave him another, which leaves how he plays alone
export const own = (p, k) => { let z = 17 + k * 7919; for (const c of (p.look?.who || [p.first, p.name]).join('')) z = (z * 31 + c.charCodeAt(0)) % 2147483647; const r = () => (z = z * 48271 % 2147483647) / 2147483647; r(); return r() + r() - 1; };
// needs: the rating it takes, and how much of it, give or take LUCK by man. Each one's work is done where it matters, by name: G.p[0].has.deadeye
const LUCK = 4;
export const BADGES = {
  deadeye: ['Deadeye', 'Shoots threes from deeper, and a hand in his face bothers him less', p => p.a.three, 88],
  maker: ['Shot maker', 'Hits two-point jump shots with a man on him', p => p.a.mid, 86],
  acrobat: ['Acrobat', 'Finishes layups and floaters in traffic', p => p.a.fin * .6 + p.a.jmp * .4 - (p.pos > 2 ? 4 : 0), 81],
  ankles: ['Ankle breaker', 'Defenders fall for his dribble moves more often', p => p.a.han, 88],
  threader: ['Needle threader', 'His passes are hard to pick off', p => p.a.iq * .6 + p.a.han * .4, 86],
  pickpocket: ['Pickpocket', 'Takes the ball off dribblers and out of passing lanes', p => p.a.def - (p.pos > 2 ? 5 : 0), 86],
  wall: ['Rim wall', 'Blocks more of the shots he goes up for', p => p.a.blk, 86],
  glass: ['Glass cleaner', 'Gets his hands on rebounds others can’t reach', p => p.a.reb, 86]
};
// keys of his badges, the one he most deserves first
export const badges = p => Object.entries(BADGES).map(([k, [, , of, least]], i) => [k, of(p) + own(p, i) * LUCK - least]).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1]).slice(0, MOST).map(x => x[0]);
// what each position is usually like: three-point shooting, mid-range, finishing, handling
const USUAL = [[80, 77, 74, 86], [82, 79, 76, 77], [76, 78, 80, 74], [68, 74, 83, 59], [50, 67, 86, 48]];
// key: [number for the dice, what a man with a lot of it is called and what that means, and the same for one with little]
export const LEANINGS = {
  three: [20, ['Lets it fly', 'Takes threes others would turn down'], ['Shy from deep', 'Would rather not shoot threes']],
  drive: [21, ['Attacks the rim', 'Goes at the basket at the first gap'], ['Stays outside', 'Seldom drives']],
  post: [22, ['Posts up', 'Likes to turn his back near the basket'], null],
  step: [23, ['Makes his own shot', 'Steps back and fades away to get room'], null]
};
// what the user sees and p.lean holds: 0 to 100, and 50 for a man who leans neither way
export const TENDENCIES = { three: 'Shoots threes', drive: 'Drives', post: 'Posts up', step: 'Steps back' }, percent = v => Math.round(50 + v * 50);
// how much of each he has, -1 to 1: partly what he is good at for his position, partly the man himself, unless it has been set
export function leanings(p) {
  const { a } = p, [t, m, f, h] = USUAL[p.pos], out = {}, set = (k, skill, can) => { const v = clamp(skill * .6 + own(p, LEANINGS[k][0]) * .8, -1, 1); out[k] = can ? v : Math.min(v, 0); }; // nobody is fond of what he can't do
  set('three', ((a.three - t) - (a.fin - f) * .5) / 14, a.three >= 66); set('drive', ((a.fin - f) + (a.han - h) * .5 - (a.three - t) * .5) / 14, a.han >= 45); set('post', ((a.fin - f) + (p.pos - 2.5) * 5) / 14, p.pos > 1); set('step', ((a.mid - m) + (a.han - h) * .5) / 14, a.mid >= 72 && a.han >= 66); for (const k in out) if (p.lean?.[k] != null) out[k] = p.lean[k] / 50 - 1; return out;
}
// both, as the game on the floor uses them: { deadeye: true, ... } and { three: .3, ... }. base: his real ratings, if those he plays with tonight are others
export const traits = p => { const q = p.base ? { ...p, a: p.base } : p; return { has: Object.fromEntries(badges(q).map(k => [k, true])), leans: leanings(q) }; };
// in words: [[name, what it means, 'good' for a badge, '' for a leaning]]
export const described = p => [...badges(p).map(k => [tr(BADGES[k][0]), tr(BADGES[k][1]), 'good']), ...Object.entries(leanings(p)).flatMap(([k, v]) => { const [, up, down] = LEANINGS[k]; return v > STRONG ? [[...up.map(s => tr(s)), '']] : v < -STRONG && down ? [[...down.map(s => tr(s)), '']] : []; })];
