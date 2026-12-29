// Plays whole games from a fixed seed and writes down what happened, so a change that should not alter the game can prove it did not.
import { TEAMS } from '../src/game/league.js';
import { game, DT } from './helpers.js';

const club = nick => TEAMS.find(t => t.nick === nick);
// must: what a recording is there to show. With another seed, or after a change to the game, it may no longer happen
export const REPLAYS = {
  'computer game': { opts: { seed: 5, len: 60 } },
  'three minutes with substitutions': { opts: { seed: 11, len: 180, diff: 'All-Star', teams: [club('Scorpions'), club('Orcas')] } },
  'overtime': { opts: { seed: 16, len: 60, diff: 'Rookie', tip: true }, must: ['go to overtime', G => G.per > G.quarters] }, // with jump balls
  'user game': { opts: { seed: 8, len: 60, user: true, teams: [club('Couriers'), club('Goats')] }, play: hands },
  'practice': { opts: { seed: 3, user: true, solo: true }, play: hands, seconds: 45 }
};

// A made-up user: wanders toward the basket and presses buttons, from his own dice.
function hands() {
  let s = 99, held = 0; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  return (G, i) => {
    if (held && --held === 0) G.controls.release('shoot');
    if (i % 15) return; const c = G.ctrl, own = G.ball.own === c, tx = own ? 0 : G.ball.x, tz = own ? G.hoop(0) : G.ball.z, l = Math.hypot(tx - c.x, tz - c.z) || 1;
    G.controls.stick = { x: (tx - c.x) / l * .8 + (r() - .5) * 1.2, z: (tz - c.z) / l * .8 + (r() - .5) * 1.2, sprint: r() < .5 };
    const k = r(); if (G.phase === 'ft' ? k < .6 : k < .16) { G.controls.press('shoot'); held = 28 + Math.floor(r() * 12); } else if (k < .26) G.controls.press('pass'); else if (k < .42) G.controls.press('move'); else if (k < .46) G.controls.press('screen'); else if (k < .49) G.controls.press('play');
  };
}

const n3 = v => +v.toFixed(3) + 0;
// Only what the game itself is like, so that a change to how the players move their bodies leaves the recordings alone. There are no poses. Of a ball in somebody's hands it says who has it, not where, and of one that lies about after a whistle nothing more
const where = ({ st, own, x, y, z }, still) => own ? `${st} ${own.key}` : still ? st : [st, n3(x), n3(y), n3(z)].join(' ');
const moment = G => ({ t: n3(G.t), clock: n3(G.clock), phase: G.phase, score: G.score.join('-'), ball: where(G.ball, G.phase === 'dead' || G.phase === 'end'), players: G.p.map(p => `${p.key} ${p.x.toFixed(2)} ${p.z.toFixed(2)}`).join(', ') });

// `check` runs after every step.
export function record({ opts, play, seconds = 900, must }, check = () => { }) {
  const G = game(opts), act = play && play(), events = {}, moments = [moment(G)], every = 5 / DT;
  for (let i = 1; !G.over && i <= seconds / DT; i++) {
    if (act) act(G, i); G.step(DT); check(G);
    for (const e of G.ev) events[e.n] = (events[e.n] || 0) + 1; G.ev.length = 0; if (i % every === 0) moments.push(moment(G));
  }
  if (must && !must[1](G)) throw new Error(`This game has to ${must[0]}, and no longer does. Give it another seed in test/replay.js`);
  const box = {}; for (const k in G.bench.box) { const { pl, ...l } = G.bench.box[k], s = Object.entries(l).filter(([, v]) => v).map(([k, v]) => `${v} ${k}`).join(', '); if (s) box[`${k} ${pl.name}`] = s; }
  return { over: G.over, score: G.score, per: G.per, ...(G.o.solo ? { practice: { ...G.practice.stats, cur: undefined } } : {}), events: Object.fromEntries(Object.entries(events).sort()), box, moments: [...moments, moment(G)] };
}
// what it looks like after a trip through the fixture file
export const plain = r => JSON.parse(JSON.stringify(r));
export const file = new URL('./fixtures/replays.json', import.meta.url);
