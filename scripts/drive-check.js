// Run from the Open Court repository root with Node 22 or later.
// node scripts/drive-check.js [games per difficulty] [shot distance in metres] [first seed]
import { game, DT } from '../test/helpers.js';

const games = Number(process.argv[2] ?? 16), range = Number(process.argv[3] ?? 2.2);
const first = Number(process.argv[4] ?? 1);
if (!Number.isSafeInteger(first) || first < 1) throw Error('Use a positive integer seed.');
if (!Number.isInteger(games) || games < 1 || !(range > 0 && range <= 10)) {
  throw Error('Use a positive integer game count and a shot distance from above 0 to 10 metres.');
}

function play(diff, seed) {
  const G = game({ seed, len: 120, diff, user: true });
  G.unseen = true;
  const C = G.controls;
  for (let i = 0; i < 600 / DT && !G.over; i++) {
    const p = G.ctrl, d = G.dh(p) || 1;
    C.stick = { x: 0, z: 0, sprint: false };
    if (C.held && (!C.hold || C.hold.t >= .57)) C.release('shoot');
    if (G.phase === 'ft' && !C.held) C.press('shoot');
    if (G.phase === 'live' && p === G.ball.own) {
      C.stick = { x: -p.x / d, z: (G.hoop(0) - p.z) / d, sprint: true };
      if (!p.act && !C.held && (d < range || G.sc < 1)) C.press('shoot');
    }
    G.step(DT);
    G.ev.length = 0;
  }
  if (!G.over) throw Error(`Game timed out on ${diff}, seed ${seed}`);
  const shots = G.chart.list.filter(s => s.team === 0);
  return { won: G.score[0] > G.score[1], made: shots.filter(s => s.made).length, attempts: shots.length };
}

for (const diff of ['Pro', 'All-Star']) {
  let wins = 0, made = 0, attempts = 0;
  for (let seed = first; seed < first + games; seed++) {
    const result = play(diff, seed);
    wins += Number(result.won);
    made += result.made;
    attempts += result.attempts;
  }
  console.log(`${diff} at ${range} m, seeds ${first}–${first + games - 1}, ${made}/${attempts} FG (${(100 * made / attempts).toFixed(1)}%), ${wins}/${games} wins`);
}
