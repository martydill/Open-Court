// The same six games show how players move, where their feet land and how they hold each other.
import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { HOLDS } from '../src/animation/holds.js';
import { inside, inHead } from '../src/animation/trunk.js';
import { DT, game } from './helpers.js';
import { low, points } from './soles.js';

const withHolds = new Map([[3, []], [4, []]]);
function sample(G, out) {
  out.push(G.score.join('-'), G.ball.st, ...G.p.map(p => `${p.x.toFixed(6)} ${p.z.toFixed(6)}`));
}

// Whole games, watched for a while, half a dozen because one alone, or even three, can be a good deal livelier than the next: how often somebody's hips, a hand or a foot leaves the way it was going by more than any stride would make it.
// Feet do it about 15 times a minute, since he slides square at up to 2.9 m/s and steps quicker for it (breakIntoRun in anim.js), and one game differs from the next by about 2
const MOST = { Pelvis: .03, 'L Hand': .12, 'R Hand': .12, 'L Foot': .09, 'R Foot': .09 }, count = { Pelvis: 0, Hand: 0, Foot: 0 }; let frames = 0;
function watchMotion(G, seen) {
  for (const p of G.p) {
    if (p.off) { seen.delete(p); continue; }
    const h = seen.get(p), c = Object.keys(MOST).map(n => p.rig.bone(n, [0, 0, 0]).map((v, k) => v - [p.x, 0, p.z][k])), put = h && Math.hypot(p.x - h.x, p.z - h.z) > .4; // put: a stoppage has moved him
    if (h && h.b && !put) {
      frames++;
      Object.entries(MOST).forEach(([n, m], j) => { if (Math.hypot(...c[j].map((v, k) => v - 2 * h.a[j][k] + h.b[j][k])) > m) count[n.replace(/^[LR] /, '')]++; });
    }
    seen.set(p, { a: c, b: put || !h ? null : h.a, x: p.x, z: p.z });
  }
}

// Sample all six games because the stoppages that give a player time to shake a leg vary.
const standing = { feet: 0, off: 0, sunk: 0, shake: 0 };
const shaking = r => r.gw > .01 && /^shakeleg/.test(r.gn);
function watchStanding(G) {
  for (const p of G.p) {
    if (p.off) continue;
    const r = p.rig;
    for (const q of ['L', 'R']) {
      const y = low(r, q);
      if (shaking(r)) standing.shake = Math.max(standing.shake, y);
      else if (!p.act && r.aw < .01 && r.bv < .15 && r.wm < .05) {
        standing.feet++;
        if (y > .015) standing.off++;
        if (y < -.01) standing.sunk++;
      }
    }
  }
}

// Another stretch, for the feet of men on their way: how often a foot that touches the floor slides along it at more than half a metre a second, and how often a man who is walking has neither on it.
const slide = { walk: [0, 0], jog: [0, 0], men: 0, up: 0 };
const last = new Map();
function watchWalking(G) {
  for (const p of G.p) {
    const v = Math.hypot(p.vx, p.vz), was = last.get(p); if (p.off || p.act || v < .3 || v > 3.2) { last.delete(p); continue; } const now = [points(p.rig, 'L'), points(p.rig, 'R')], k = v < 1.5 ? 'walk' : 'jog'; last.set(p, now);
    if (k === 'walk') { slide.men++; if (now.every(f => f.every(c => c[1] > .018))) slide.up++; } if (!was) continue;
    now.forEach((f, n) => { let j = -1; f.forEach((c, m) => { if (c[1] < .015 && was[n][m][1] < .015 && (j < 0 || c[1] < f[j][1])) j = m; }); if (j < 0) return; slide[k][1]++; if (Math.hypot(f[j][0] - was[n][j][0], f[j][2] - was[n][j][2]) / DT > .5) slide[k][0]++; });
  }
}

const at = (p, n) => p.rig.bone(n, [0, 0, 0]), part = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), deep = (e, q) => Math.max(inside(e.rig, q)?.depth || 0, inHead(e.rig, q)?.depth || 0), near = p => p.hd.side > 0 ? 'L' : 'R';
const contacts = { kinds: new Set(), n: 0, arms: 0, heads: 0, bodies: 0, hands: 0, on: 0 };
function watchHolds(G) {
  for (const p of G.p) {
    const h = p.hd;
    if (!h || h.k < .7 || h.of.off) continue;
    const e = h.of, q = near(p) + ' ', U = at(p, q + 'UpperArm'), F = at(p, q + 'Forearm'), W = at(p, q + 'Hand');
    contacts.kinds.add(h.kind); contacts.n++;
    if (Math.max(deep(e, part(U, F, .6)), deep(e, F), deep(e, part(F, W, .5))) > .08) contacts.arms++;
    if (Math.hypot(...at(p, 'Head').map((v, j) => v - at(e, 'Head')[j])) < .13) contacts.heads++;
    if (Math.max(...['Spine2', 'Neck', 'Head'].map(n => deep(e, at(p, n)))) > .05) contacts.bodies++;
    if (h.k > .95 && HOLDS[h.kind].arm && h.kind !== 'back' && p.dw?.i !== (h.side > 0 ? 0 : 1)) { contacts.hands++; const o = at(e, 'Spine2'), d = Math.hypot(W[0] - o[0], W[2] - o[2]); if (d < .46) contacts.on++; }
  }
}

function withoutHolds(seed) {
  const G = game({ seed, len: 1200 }), out = [];
  G.holds.on = () => null;
  for (let i = 0; i < 60 / DT; i++) {
    G.step(DT);
    G.ev.length = 0;
    if (i % 30 === 0) sample(G, out);
  }
  return out;
}

before(() => {
  for (const seed of [2, 3, 4, 5, 6, 7]) {
    const G = game({ seed, len: 1200 }), holds = seed === 2 || seed === 5;
    const previous = new Map();
    for (let i = 0; i < (holds ? 100 : 60) / DT; i++) {
      G.step(DT);
      G.ev.length = 0;
      if (holds) watchHolds(G);
      if (i >= 60 / DT) continue;
      watchMotion(G, previous);
      watchStanding(G);
      if (seed === 3) watchWalking(G);
      if (withHolds.has(seed) && i % 30 === 0) sample(G, withHolds.get(seed));
    }
  }
});

test('nobody jerks about in a game', () => {
  const minutes = frames * DT / 60; for (const [n, most] of [['Pelvis', 5], ['Hand', 20], ['Foot', 16.5]]) assert.ok(count[n] / minutes < most, `${n}: ${(count[n] / minutes).toFixed(1)} a minute`);
});

describe('feet', () => {
  test('standing players have both feet on the floor', () => { assert.ok(standing.feet > 2000, `${standing.feet} feet watched`); assert.ok(standing.off / standing.feet < .02, `${standing.off} of ${standing.feet} feet in the air`); });
  test('and none through it', () => assert.equal(standing.sunk, 0));
  test('a foot that is down stays where it is while he walks or jogs', () => { for (const k of ['walk', 'jog']) { const [n, of] = slide[k]; assert.ok(of > 2000, `${k}: ${of} feet watched`); assert.ok(n / of < .15, `${k}: ${n} of ${of} slide`); } });
  test('and somebody who walks has one down', () => assert.ok(slide.up / slide.men < .13, `${slide.up} of ${slide.men}`));
  test('a leg can still be shaken loose', () => assert.ok(standing.shake > .04, `${standing.shake}`));
});

describe('holds in a game', () => {
  const share = (k, of = contacts.n) => contacts[k] / of;
  test('all of them are seen', () => { assert.ok(contacts.n > 5000, `${contacts.n}`); for (const k of ['ride', 'shield', 'bar', 'feel', 'fend', 'crash', 'over']) assert.ok(contacts.kinds.has(k), `no ${k}`); });
  test('an arm lies on the other man and not in him', () => assert.ok(share('arms') < .05, `${(share('arms') * 100).toFixed(1)}% of the time`));
  test('two men have two heads and two chests', () => { assert.ok(share('heads') < .01, `heads: ${(share('heads') * 100).toFixed(1)}%`); assert.ok(share('bodies') < .01, `chests: ${(share('bodies') * 100).toFixed(1)}%`); });
  test('the hand is on him', () => assert.ok(share('on', contacts.hands) > .8, `${(share('on', contacts.hands) * 100).toFixed(1)}% of the time`));
  test('it changes nothing: the same game is played without it', () => assert.deepEqual(withHolds.get(3), withoutHolds(3)));
  // How high he dribbles goes by his hips as they are drawn (Dribble.settle), and the ball he is about to pass by his shoulders (Throws.path). A hold moves both, so in some games
  // the ball is a hair's breadth elsewhere, and sooner or later somebody goes another way
  test('whatever game it is', { todo: 'the ball in his hands goes by how he is drawn' }, () => assert.ok(withHolds.get(4).join() === withoutHolds(4).join(), 'two different games'));
});
