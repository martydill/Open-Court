// Heights, weights and distances in the user's units. The game reckons in metres and pounds; this only writes them.
import { inches } from './game/physique.js';
import { num, tr } from './i18n.js';
let metric = false;
export const useMetric = on => { metric = !!on; }, isMetric = () => metric;
const FEET = 3.281, imperial = s => { const n = Math.round(inches(s)); return Math.floor(n / 12) + "'" + n % 12 + '"'; };
// s: a man's size, as in his rig
export const height = s => metric ? `${num(inches(s) * .0254, 2)}\u00a0m` : imperial(s);
export const weight = lb => metric ? `${Math.round(lb * .45359)}\u00a0kg` : tr('{lb} lb', { lb });
// how far, in metres
export const distance = m => metric ? `${num(m, 1)}\u00a0m` : tr('{ft} ft', { ft: Math.round(m * FEET) });
export const distanceInWords = m => metric ? tr('{m} meters', { m: num(m, 1) }) : tr('{ft} feet', { ft: Math.round(m * FEET) });
