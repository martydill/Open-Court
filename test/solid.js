// Is this something a body can do? Measures how far a man's arms, legs and ball are in each other or in him, what his joints are asked to do and how fast they go, and plays the animations through to find out.
// The files in test/solid/ share the list of animations between them. A new animation is in one of them by itself: see PARTS.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TEAMS } from '../src/game/league.js';
import { CT } from '../src/game/court.js';
import { strain } from '../src/animation/joints.js';
import { inside, inHead } from '../src/animation/trunk.js';
import { STEP, Take, catalogue, grouped, record } from '../src/debug/takes.js';
import { lib } from './helpers.js';

/* The most of each there may be. Depths are in metres on a man of the model's size: for an arm in his trunk or his head, how far the bone in the middle of it is in him, for everything else how far the flesh of the two is. A little is
   all right, because flesh gives and he is measured as if he were made of simple shapes. Speeds are in metres a second, seen from his hips. Without them a hand can be in one place now and in another in the next frame, with nothing wrong in either */
export const LIMITS = {
  'arm in opponent': .01,
  'upper arm in trunk': .02, 'forearm in trunk': .012, 'hand in trunk': .015, 'forearm in head': .01, 'hand in head': .015, 'arm in leg': .03, 'forearms crossing': .04, 'arm in arm': .045, 'shin in shin': .03, 'shin in thigh': .04, 'foot in foot': .04,
  'ball in trunk': .04, 'ball in head': .03, 'ball in leg': .05, 'loose ball in trunk': .06, 'loose ball in head': .06, 'loose ball in leg': .08, 'shoulder strain': 1.5, 'knee bent forward': .05, 'under the floor': .005,
  'speed of a hand': 21, 'speed of an elbow': 18, 'speed of a foot': 16, 'speed of a knee': 14, 'speed of the head': 8
};
// Where that is too strict, and what there may be instead. This is what is left to mend, so the list should get shorter and never longer: put a new animation right in the animation, not here. No shoulder is let off
export const KNOWN = {
  'dunk-between': { 'arm in leg': .04 }, 'dunk-stand1': { 'forearm in trunk': .028 }, 'hang-kick': { 'loose ball in leg': .1 }, 'hang-swing': { 'loose ball in leg': .1 }
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], along = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), size = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = size(a) || 1; return a.map(v => v / l); }, part = x => Math.max(0, Math.min(1, x));
// how far apart the lines a-b and c-d are where they are closest
export function apart(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), den = A * C - B * B; let s = den > 1e-9 ? part((B * E - C * D) / den) : 0; const t = part((B * s + E) / (C || 1)); s = part((B * t - D) / (A || 1)); return size(w.map((x, i) => x + u[i] * s - v[i] * t));
}
const EGG = [.080, .115, .105], MIDDLE = [0, .105, .015]; // his head: half as wide, high and deep as it is, and where the middle of it is from the joint
const depth = (rig, q, room = 0) => inside(rig, q, room)?.depth ?? -1, SIDES = ['L ', 'R '];
function skull(rig, q) { const { P, G, s, L } = rig, i = L.C.Head, d = [0, 1, 2].map(k => (q[k] - P[i * 3 + k]) / s), l = [0, 1, 2].map(j => G[i * 9 + j] * d[0] + G[i * 9 + 3 + j] * d[1] + G[i * 9 + 6 + j] * d[2] - MIDDLE[j]), full = size(l); return full < 1e-4 ? EGG[0] : full / size(l.map((v, j) => v / EGG[j])) - full; }

/* Everything about one pose, as { what: how much }. ball: the ball if there is one, held: he has it. was: what this gave a frame ago, for the speeds, and nothing if he has only just come into the picture */
export function measure(rig, { ball = null, held = false, was = null, opponent = null } = {}) {
  const S = rig.s, { G, L } = rig, out = {}, put = (k, v) => { if (!(out[k] >= v)) out[k] = v; }, at = n => rig.bone(n, [0, 0, 0]);
  const arm = SIDES.map((q, i) => { const [U, F, W] = ['UpperArm', 'Forearm', 'Hand'].map(n => at(q + n)), A = L.arm[i], g = A.Ha * 9, hd = unit([0, 1, 2].map(k => dot([G[g + k * 3], G[g + k * 3 + 1], G[g + k * 3 + 2]], A.hd))); return [U, F, W, W.map((v, k) => v + hd[k] * .09 * S)]; }), leg = SIDES.map(q => ['Thigh', 'Calf', 'Foot', 'Toe0'].map(n => at(q + n)));
  const c = L.C.Spine2 * 9, chest = [0, 1, 2].map(j => [G[c + j], G[c + 3 + j], G[c + 6 + j]]);
  arm.forEach(([U, F, W, K], i) => {
    // A shoulder can clip a jersey even when both the elbow and wrist
    // are clear. Follow the bones from the shoulder to the knuckles.
    if (opponent) {
      const check = p => put('arm in opponent', Math.max(depth(opponent, p), inHead(opponent, p)?.depth ?? -1));
      for (let j = 0; j < 8; j++) {
        check(along(U, F, j / 8));
        check(along(F, W, j / 8));
      }
      for (const k of [0, .5, 1]) check(along(W, K, k));
    }
    for (const k of [.55, .7, .85, 1]) put('upper arm in trunk', depth(rig, along(U, F, k))); for (const k of [.15, .35, .55, .75, .9]) { const p = along(F, W, k); put('forearm in trunk', depth(rig, p)); put('forearm in head', skull(rig, p)); } for (const k of [0, .5, 1]) { const p = along(W, K, k); put('hand in trunk', depth(rig, p)); put('hand in head', skull(rig, p)); }
    for (const [h, k, f] of leg) put('arm in leg', Math.max(.078 - apart(F, K, along(h, k, .3), k) / S, .05 - apart(F, K, k, f) / S)); put('shoulder strain', strain(...chest, unit(sub(F, U)), unit(sub(W, F)), i ? -1 : 1));
  });
  const [[U, F, W], [U2, F2, W2]] = arm, [[h, k, f, t], [h2, k2, f2, t2]] = leg; put('forearms crossing', .075 - apart(F, W, F2, W2) / S); put('arm in arm', .085 - Math.min(apart(along(U, F, .5), F, F2, W2), apart(along(U2, F2, .5), F2, F, W)) / S);
  put('shin in shin', .10 - apart(k, f, k2, f2) / S); put('shin in thigh', .125 - Math.min(apart(k, f, along(h2, k2, .4), k2), apart(k2, f2, along(h, k, .4), k)) / S); put('foot in foot', .085 - apart(f, t, f2, t2) / S);
  SIDES.forEach((q, i) => { const g = L.C[q + 'Thigh'] * 9; put('knee bent forward', dot(unit(sub(leg[i][2], leg[i][1])), [G[g + 2], G[g + 5], G[g + 8]])); }); for (const p of [...arm.flat(), ...leg.flat(), at('Head'), at('Pelvis')]) put('under the floor', -p[1] / S);
  if (ball) { const q = ball.drawn || [ball.x, ball.y, ball.z], R = CT.B / S, n = held ? 'ball' : 'loose ball'; put(n + ' in trunk', depth(rig, q, R)); put(n + ' in head', skull(rig, q) + R); for (const [h, k, f] of leg) put(n + ' in leg', R + Math.max(.07 - apart(q, q, along(h, k, .3), k) / S, .045 - apart(q, q, k, f) / S)); }
  const o = at('Pelvis'), now = { hand: [W, W2], elbow: [F, F2], foot: [f, f2], knee: [k, k2], head: [at('Head')] }; for (const n in now) now[n] = now[n].map(p => sub(p, o)); if (was) for (const n in now) now[n].forEach((p, i) => put(`speed of ${n === 'elbow' ? 'an' : n === 'head' ? 'the' : 'a'} ${n}`, size(sub(p, was[n][i])) / S / STEP));
  return { out, now };
}

// men of every sort: ordinary, the tallest, and the thickest and thinnest there are
const all = TEAMS.flatMap(t => t.roster), most = f => all.reduce((a, b) => f(b) > f(a) ? b : a), girth = p => p.look.b.cz * p.look.b.wz;
export const MEN = { guard: TEAMS[0].roster[0], tallest: most(p => p.s), thickest: most(girth), thinnest: most(p => -girth(p)) };

// Measure each player against his own previous pose. Only the primary
// player has the ball targets used by the viewer’s ball clearance checks.
export function worst(item, man, mirror) {
  const t = new Take(lib(), man, item, mirror), all = {};
  const players = [t.p, t.partner].filter(Boolean), was = [];
  record(t, () => {
    const { ball } = t.G;
    players.forEach((p, i) => {
      const m = measure(p.rig, { ball: !i && t.seen ? ball : null, held: ball.own === p, was: was[i], opponent: players[1 - i]?.rig });
      was[i] = m.now;
      if (t.t < 0) return;
      for (const k in m.out) if (!(all[k]?.most >= m.out[k])) all[k] = { most: m.out[k], at: t.t, partner: !!i };
    });
  });
  return all;
}

// The groups of the viewer's list, shared out so that each file takes about as long as the next. Whatever isn't named here goes into the last part
const PARTS = [['Dunks'], ['Layups', 'Shots', 'Shooting form', 'Post'], ['Dribbling', 'Handling the ball', 'Passes and catches', 'Moving'], null];
export function possible(n) {
  const L = lib(), named = PARTS.flatMap(p => p || []); for (const [group, items] of grouped(catalogue(L))) if (PARTS[n] ? PARTS[n].includes(group) : !named.includes(group)) test(group, () => {
    const bad = []; for (const item of items) for (const who in MEN) for (const mirror of [false, true]) for (const [what, { most, at, partner }] of Object.entries(worst(item, MEN[who], mirror))) { const limit = partner ? LIMITS[what] : KNOWN[item.id]?.[what] ?? LIMITS[what]; if (!(most <= limit)) bad.push(`${item.id}, ${who}${mirror ? ', mirrored' : ''}${partner ? ', partner' : ''}: ${what} ${most.toFixed(3)} at ${at.toFixed(2)} s, and ${limit} is the most`); }
    assert.equal(bad.length, 0, bad.join('\n'));
  });
}
