// Shared set-up for the game tests. The simulation is plain maths, so it runs in Node exactly as it does in the browser.
import { readFileSync } from 'node:fs';
import { MoveLib } from '../src/animation/anim.js';
import { Game } from '../src/game/game.js';
import { CT } from '../src/game/court.js';

export { CT };
export const DT = 1 / 60;
export const HOOP = CT.HZ; // team 0 attacks +z, team 1 attacks -z
export const HALF = () => .5;

const data = f => JSON.parse(readFileSync(new URL(`../assets/data/${f}.json`, import.meta.url), 'utf8'));
export const motionJson = () => ({ ...data('game'), moves: data('moves') });
let cached;
export const lib = () => cached || (cached = new MoveLib(motionJson()));

// Rigs start their stride at a Math.random() phase, which leaks into the height of a dribble. Pin it so a seed fixes the whole game.
export function game(opts = {}) {
  const random = Math.random; Math.random = HALF;
  try { return new Game(lib(), { seed: 1, user: false, ...opts }); } finally { Math.random = random; }
}

// A game with nobody near the +z hoop: everyone stands along the far baseline, the ball is loose and dead still.
export function empty(opts = {}) {
  const G = game(opts);
  G.p.forEach((p, i) => { Object.assign(p, { x: -6.75 + i * 1.5, z: -13, vx: 0, vz: 0, yaw: 0, stun: 0, act: null, cut: null, cr: null }); });
  Object.assign(G.ball, { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, st: 'free', own: null, shot: null, pass: null, t: 1 });
  G.ev.length = 0;
  return G;
}
export const put = (p, x, z, more = {}) => Object.assign(p, { x, z }, more);

// Replace the dice: play the given rolls in order, then keep returning `then`.
export function rolls(list, then = .5) { const l = [...list]; return () => l.length ? l.shift() : then; }

export const names = G => G.ev.map(e => e.n);
export const events = (G, n) => G.ev.filter(e => e.n === n);

// Step until `done(G)` is true; fails loudly instead of hanging when it never happens.
export function until(G, done, seconds = 10, each) {
  for (let i = 0; i < seconds / DT; i++) { if (done(G)) return G; G.step(DT); if (each) each(G); }
  if (done(G)) return G;
  throw new Error(`nothing happened in ${seconds} s (phase ${G.phase}, ball ${G.ball.st})`);
}
export function run(G, seconds) { for (let i = 0, n = Math.round(seconds / DT); i < n; i++) G.step(DT); return G; }
// Only the ball moves.
export function fly(G, done, seconds = 5) {
  for (let i = 0; i < seconds / DT; i++) { if (done(G)) return G; G.t += DT; G.flight.step(DT); }
  if (done(G)) return G;
  throw new Error(`the ball never got there (at ${[G.ball.x, G.ball.y, G.ball.z].map(v => v.toFixed(2))})`);
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
