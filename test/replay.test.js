// Whole games. Every step has to obey the rules, and the outcome has to match the recording in fixtures/replays.json.
// If the game was meant to change, record again with `npm run test:update-replays`.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REPLAYS, record, plain, file } from './replay.js';
import { CT } from './helpers.js';

const want = JSON.parse(readFileSync(file, 'utf8'));

function rules() { // things that must be true after every step
  let clock = Infinity, score = [0, 0];
  return G => {
    const at = `at ${G.t.toFixed(2)} s`, b = G.ball, solo = !!G.o.solo;
    for (const v of [b.x, b.y, b.z, b.vx, b.vy, b.vz]) assert.ok(Number.isFinite(v), `ball ${at}`);
    assert.ok(b.y > 0 && b.y < 12, `ball height ${b.y} ${at}`);
    for (const p of G.p) if (!p.off) {
      assert.ok(Number.isFinite(p.x + p.z + p.vx + p.vz + p.yaw), `player ${p.id} ${at}`); assert.ok(Math.abs(p.x) < CT.X + 2.4 && Math.abs(p.z) < CT.Z + 3, `player ${p.id} left the building ${at}`);
      assert.ok(p.en >= 0 && p.en <= p.cap && p.cap <= 1, `energy ${p.en}/${p.cap} ${at}`); assert.ok(p.rig.P.every(Number.isFinite), `pose ${p.id} ${at}`);
    }
    assert.ok(['tip', 'live', 'made', 'inb', 'dead', 'ft', 'end'].includes(G.phase), G.phase);
    if (['hold', 'drib', 'act', 'pact'].includes(b.st)) assert.ok(b.own, `${b.st} without an owner ${at}`); else assert.equal(b.own, null, `${b.st} with an owner ${at}`);
    if (!solo && b.own && G.phase === 'live') assert.equal(b.own.team, G.poss, `possession ${at}`);
    assert.ok(G.sc >= 0 && G.sc <= 24, `shot clock ${G.sc} ${at}`); assert.ok(G.clock <= clock || G.clock === 60, `clock went up ${at}`); clock = G.clock;
    const d = G.score[0] - score[0] + G.score[1] - score[1]; assert.ok(d >= 0 && d <= 3 && G.score.every((v, i) => v >= score[i]), `score jumped ${at}`); score = [...G.score];
    assert.equal(new Set(G.p.map(p => p.key)).size, 10, `somebody is on the floor twice ${at}`);
    for (const m of G.mm) assert.deepEqual([...m].sort(), [0, 1, 2, 3, 4], `match-ups ${at}`);
    if (G.o.user) assert.equal(G.ctrl.team, 0, `controlling an opponent ${at}`);
  };
}

for (const name in REPLAYS) describe(name, () => {
  let got, game;
  test('obeys the rules at every step', () => { const check = rules(); got = plain(record(REPLAYS[name], G => { game = G; check(G); })); });
  test('the box score adds up', () => {
    const sum = [0, 0]; for (const l of Object.values(game.bench.box)) { sum[game.bench.pool[0].includes(l.pl) ? 0 : 1] += l.pts; assert.equal(l.pts, 2 * l.fgm + l.tpm + l.ftm, l.pl.name); assert.ok(l.fgm <= l.fga && l.tpm <= l.tpa && l.ftm <= l.fta && l.tpa <= l.fga && l.tpm <= l.fgm, l.pl.name); } assert.deepEqual(sum, game.score);
  });
  test('plays out exactly as recorded', () => {
    const w = want[name]; assert.ok(w, 'no recording'); got.moments.forEach((m, i) => assert.deepEqual(m, w.moments[i], `first differs in the 5 s before ${m.t} s`)); assert.deepEqual(got, w);
  });
});
test('every recording is played', () => assert.deepEqual(Object.keys(want), Object.keys(REPLAYS)));
test('the overtime game goes to overtime', () => assert.ok(want.overtime.per > 2, 'it no longer ends level after two halves: find another seed for it in replay.js and record again'));
