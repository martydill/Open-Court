import { lib } from './helpers.js';

const L = lib(), H = L.H;
// height in metres of a point under the foot, given where it is on the model at rest
function height(r, bone, p) { const i = L.C[bone], g = i * 9 + 3; return r.P[i * 3 + 1] + [0, 1, 2].reduce((y, k) => y + r.G[g + k] * (p[k] - H[bone][k]) * r.s, 0); }
const sole = (r, q) => { const s = q === 'L' ? 1 : -1; return [height(r, q + ' Foot', [.130 * s, 0, -.08]), height(r, q + ' Toe0', [.165 * s, 0, .12]), height(r, q + ' Toe0', [.175 * s, 0, .19])]; };
export const low = (r, q) => Math.min(...sole(r, q));

const at = (r, bone, p) => { const i = L.C[bone], g = i * 9; return [0, 1, 2].map(a => r.P[i * 3 + a] + [0, 1, 2].reduce((y, k) => y + r.G[g + a * 3 + k] * (p[k] - H[bone][k]) * r.s, 0)); };
export const points = (r, q) => { const s = q === 'L' ? 1 : -1; return [at(r, q + ' Foot', [.130 * s, 0, -.08]), at(r, q + ' Toe0', [.165 * s, 0, .12]), at(r, q + ' Toe0', [.175 * s, 0, .19])]; };
