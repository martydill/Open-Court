// Which tattoos a man has and where they are on him: plain data, always the same for the same man. art/ink.js draws them and INK in shaders.js puts them on his skin.
// Each limb is a sheet wrapped round it. x goes round, from 0 to 1 with .5 on the outside, y down it, from 0 to 1. Sizes are in centimetres.
import { INKED } from '../game/league.js';
import { dice } from './complexion.js';
export const LIMBS = ['armL', 'armR', 'legL', 'legR'];
export const LONG = { arm: 68, leg: 46 }; // how much of a limb its sheet covers
// how far round a limb is, at a place on its sheet
export const round = (limb, y) => limb.startsWith('arm') ? (y < .5 ? 37 - 8 * y : 33 - (y - .5) * 26) : 39 - 8 * Math.max(0, y - .3);
// what there is, how usual, and how high each one is for its width
export const PIECES = { rose: [3, 1], cross: [2.4, 1.6], clock: [1.6, 1], wings: [1.5, .75], script: [3, .34], date: [1.8, .22], star: [1.2, 1], mandala: [2, 1], eye: [1.2, 1], crown: [1.5, .75], compass: [1.3, 1], bird: [1.3, .8], skull: [1.3, 1.25], peaks: [1.2, 1.1], blades: [1.6, 1.5], number: [1, 1], bolt: [.8, 1.6], feather: [1, 2.6], dagger: [.9, 2.4] };
const LARGE = ['rose', 'clock', 'mandala', 'eye', 'skull', 'compass', 'cross', 'peaks', 'wings', 'crown'], WORDS = ['Family', 'Loyalty', 'Blessed', 'Faith', 'Believe', 'Patience', 'Humble', 'Fearless', 'Hold fast', 'Day by day', 'Home', 'Grace', 'Still here', 'Rise'];
const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export const roman = n => ROMAN.reduce((s, [v, c]) => { while (n >= v) { s += c; n -= v; } return s; }, '');
// one of INKED: what the user has set, or what suits his name
export const amount = p => { const n = dice(p, 109)(); return INKED.includes(p.look.ink) ? p.look.ink : n < .34 ? 'none' : n < .70 ? 'few' : n < .88 ? 'sleeve' : 'both'; };
// null for a man without any. ink: how dark they still are; seed: for the small things art/ink.js makes up; sheets: for each limb, what fills the gaps (ground) and the pieces, the first at the bottom
export function tattoos(p) {
  const r = dice(p, 113), wish = amount(p); if (wish === 'none') return null;
  const out = { ink: .82 + .16 * r(), seed: 1 + Math.floor(r() * 1e9), sheets: { armL: null, armR: null, legL: null, legR: null } }, used = new Set(), pick = l => l[Math.floor(r() * l.length)], one = names => { const free = names.filter(k => !used.has(k)), l = free.length ? free : names; let n = r() * l.reduce((t, k) => t + PIECES[k][0], 0); const k = l.find(q => (n -= PIECES[q][0]) < 0) || l[0]; used.add(k); return k; };
  const says = k => k === 'script' ? r() < .3 ? p.name : pick(WORDS) : k === 'date' ? [1 + Math.floor(r() * 28), 1 + Math.floor(r() * 12), 1988 + Math.floor(r() * 30)].map(roman).join(' · ') : k === 'number' ? String(p.num) : '';
  const put = (limb, what, x, y, w, turn = (r() - .5) * .16) => { const s = out.sheets[limb] ||= { ground: null, from: 0, to: 0, pieces: [] }, leg = limb.startsWith('leg'), wide = Math.min(w, round(limb, y) * .62), high = wide * PIECES[what][1], half = high / 2 / LONG[leg ? 'leg' : 'arm']; s.pieces.push({ what, x, y: Math.min(.985 - half, Math.max(.03 + half, y)), w: wide, h: high, turn, says: says(what) }); };
  const all = Object.keys(PIECES), sleeve = limb => { // big ones down the outside and the inside, with the ground showing between them
    const low = r() < .22 ? .47 : 1, s = out.sheets[limb] = { ground: pick(['smoke', 'smoke', 'waves', 'scales']), from: .05, to: low === 1 ? .965 : .49, pieces: [] }, rows = low === 1 ? [.13, .33, .56, .75, .90] : [.15, .36]; let side = r() < .5 ? .06 : -.06;
    for (const y of rows) { const arm = round(limb, y); put(limb, one(LARGE), .5 + side + (r() - .5) * .08, y + (r() - .5) * .03, arm * (.40 + .08 * r())); put(limb, one(y > .8 ? ['script', 'date', 'star', 'bird'] : all.filter(k => PIECES[k][1] < 1.7)), (side > 0 ? .98 : .02) + (r() - .5) * .06, y + .04 + (r() - .5) * .04, arm * (.30 + .08 * r())); side = -side; } return s;
  };
  const few = (limb, n) => { const leg = limb.startsWith('leg'), rows = leg ? [.45, .62] : [.20, .66, .43].slice(0, n); for (const y of rows.slice(0, n)) { const k = one(y > .4 && !leg && r() < .5 ? ['script', 'date', 'feather', 'dagger'] : all); put(limb, k, .5 + (r() - .5) * .22, y + (r() - .5) * .05, (PIECES[k][1] > 1.5 ? 6.5 : 11) * (.85 + .4 * r()), k === 'script' && y > .5 && !leg ? (r() < .5 ? 1 : -1) * Math.PI / 2 : undefined); } };
  if (wish === 'both') { sleeve('armL'); sleeve('armR'); } else if (wish === 'sleeve') { const [a, b] = r() < .5 ? ['armL', 'armR'] : ['armR', 'armL']; sleeve(a); if (r() < .7) few(b, 1 + Math.floor(r() * 2)); } else { const n = 1 + Math.floor(r() * 3); for (const a of r() < .5 ? ['armL', 'armR'] : ['armR', 'armL']) if (!Object.values(out.sheets).some(Boolean) || n > 1 && r() < .75) few(a, 1 + Math.floor(r() * n)); }
  if (r() < (wish === 'few' ? .18 : .42)) few(r() < .5 ? 'legL' : 'legR', 1 + Math.floor(r() * 2)); return out;
}
