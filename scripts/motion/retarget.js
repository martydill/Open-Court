// Puts a captured performance on the game's skeleton. The game stores, for each of its 22 bones, how far that bone has turned from
// the rest pose, measured in the body's own frame: +z is the way he faces, +x is to his left. The hips' place is stored in metres.
import { mul, turn, flip, about, pose } from './bvh.js';

// which joint of the file drives each bone. These are the names in cgspeed's release of the CMU database; the second ones are Mixamo's and Rokoko's.
const SIDE = { Clavicle: ['Shoulder'], UpperArm: ['Arm'], Forearm: ['ForeArm'], Hand: ['Hand'], Thigh: ['UpLeg', 'Thigh'], Calf: ['Leg', 'Shin'], Foot: ['Foot'], Toe0: ['ToeBase', 'Toe'] };
const MID = { Pelvis: ['Hips'], Spine: ['LowerBack', 'Spine'], Spine1: ['Spine', 'Spine1'], Spine2: ['Spine1', 'Spine2'], Neck: ['Neck'], Head: ['Neck1', 'Head'] };
// How the game's own clips lay the skeleton in a T-pose, beyond pointing each bone the right way: a twist about the arm bones and a roll
// of the feet, in radians for the left side. Measured by importing CMU takes 102_20, 102_21 and 102_29 again, which became the clips fake,
// fake2 and pivot: with these the bones agree to within a few degrees, apart from the neck, which the game turns to look at things.
const TWIST = { UpperArm: -.67, Forearm: -.52, Hand: .26 }, ROLL = -.36;
const CHILD = { UpperArm: 'Forearm', Forearm: 'Hand', Thigh: 'Calf', Calf: 'Foot' };
export function mapJoints(bvh, core) {
  const names = new Map(bvh.joints.map(j => [j.name.replace(/^.*:/, ''), j.name])), cmu = names.has('LowerBack'), map = {};
  for (const b of core) {
    const m = /^([LR]) (.*)$/.exec(b), side = m && (m[1] === 'L' ? 'Left' : 'Right'), all = m ? SIDE[m[2]].map(n => side + n) : cmu ? MID[b] : [...MID[b]].reverse(), got = all.find(n => names.has(n));
    if (!got) throw new Error(`no joint for ${b}: looked for ${all.join(', ')}`); map[b] = names.get(got);
  } return map;
}

const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// the smallest turn that takes direction a to direction b
export function between(a, b) { a = norm(a); b = norm(b); const x = cross(a, b), s = Math.hypot(...x), c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return s < 1e-6 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : about(x.map(v => v / s), Math.atan2(s, c)); }
export function quat(m) { // x, y, z, w
  const t = m[0] + m[4] + m[8]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; }
  else if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; q = [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; }
  else if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; q = [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; }
  else { const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; q = [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s]; }
  const l = Math.hypot(...q); return q.map(v => v / l);
}

// The first frame of the file has to be a T-pose facing +z. `rig` is the parsed assets/data/game.json.
// Returns at(i): the pose in frame i, as { R: { bone: 3x3 }, hips: [x, y, z] }, still in the place and facing the way the performer was.
export function retarget(bvh, rig) {
  const { core, H } = rig, map = mapJoints(bvh, core), T = pose(bvh, 0), at = b => T[map[b]], hip = P => [0, 1, 2].map(k => (P('L Thigh')[k] + P('R Thigh')[k]) / 2);
  const len = (P, a, b) => Math.hypot(...sub(P(a), P(b))), leg = P => len(P, 'L Thigh', 'L Calf') + len(P, 'L Calf', 'L Foot') + len(P, 'R Thigh', 'R Calf') + len(P, 'R Calf', 'R Foot');
  const scale = leg(b => H[b]) / leg(b => at(b).P);
  const lay = {}; for (const b of core) { // from the game's rest pose into the file's T-pose
    const m = /^([LR]) (.*)$/.exec(b), n = m && m[2], g = m && m[1] === 'L' ? 1 : -1, k = CHILD[n] ? n : n === 'Hand' ? 'Forearm' : null; lay[b] = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    if (n === 'Foot' || n === 'Toe0') lay[b] = about([0, 0, 1], g * ROLL); if (!k || n === 'Foot') continue;
    const own = sub(H[`${m[1]} ${CHILD[k]}`], H[`${m[1]} ${k}`]); lay[b] = between(own, sub(at(`${m[1]} ${CHILD[k]}`).P, at(`${m[1]} ${k}`).P)); if (TWIST[n]) lay[b] = mul(lay[b], about(norm(own), g * TWIST[n]));
  }
  const undo = Object.fromEntries(core.map(b => [b, flip(at(b).R)]));
  return { scale, at: i => { const F = pose(bvh, i), R = {}; for (const b of core) R[b] = mul(mul(F[map[b]].R, undo[b]), lay[b]); return { R, hips: hip(b => F[map[b]].P).map(v => v * scale) }; } };
}

// where the bones of a retargeted pose are, on the game's skeleton at its normal size
export function places({ R, hips }, { core, par, H }) {
  const P = {}, off = [0, 1, 2].map(k => (H['L Thigh'][k] + H['R Thigh'][k]) / 2 - H.Pelvis[k]), put = b => P[b] ||= b === 'Pelvis' ? sub(hips, turn(R.Pelvis, off)) : turn(R[par[b]], sub(H[b], H[par[b]])).map((v, k) => v + put(par[b])[k]);
  core.forEach(put); return P;
}
// how far the sole of a foot is off a floor at 0
export const sole = (P, s, { H }) => Math.min(P[`${s} Toe0`][1] - H[`${s} Toe0`][1], P[`${s} Foot`][1] - H[`${s} Foot`][1] * .96);
// the middle of a ball lying in a hand, the same way src/game/hands.js puts a hand on a ball
export function palm({ R }, P, s, { arm }) { const n = turn(R[`${s} Hand`], arm[s].pn), f = turn(R[`${s} Hand`], arm[s].hd); return P[`${s} Hand`].map((v, k) => v + n[k] * .142 + f[k] * .085); }
export const facing = ({ R }) => Math.atan2(R.Pelvis[2], R.Pelvis[8]);
