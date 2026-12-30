// Whole games. Every step has to obey the rules, and the outcome has to match the recording in fixtures/replays.json.
// If the game was meant to change, record again with `npm run test:update-replays`.
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REPLAYS, record, plain, file } from './replay.js';
import { CT, DT, game } from './helpers.js';
import { checkShapes } from './shapes.js';

export const want = JSON.parse(readFileSync(file, 'utf8'));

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

// Keep only the first 40 seconds of positions. Both changes to his stride
// are compared with the very same steps that were checked against the recording.
export function checkReplay(name, extra) {
  const r = REPLAYS[name];
  describe(name, () => {
    const positions = [];
    let got, final, step = 0;
    before(() => {
      const check = rules();
      got = plain(record(r, G => {
        check(G);
        final = G;
        step++;
        if (step === 25 / DT || (G.over && step < 25 / DT)) checkShapes(G);
        if (step < 40 / DT) positions.push(G.p.map(p => [p.x, p.z]));
      }));
    });
    test('the box score adds up', () => {
      const sum = [0, 0]; for (const l of Object.values(final.bench.box)) { sum[final.bench.pool[0].includes(l.pl) ? 0 : 1] += l.pts; assert.equal(l.pts, 2 * l.fgm + l.tpm + l.ftm, l.pl.name); assert.ok(l.fgm <= l.fga && l.tpm <= l.tpa && l.ftm <= l.fta && l.tpa <= l.fga && l.tpm <= l.fgm, l.pl.name); } assert.deepEqual(sum, final.score);
    });
    test('plays out exactly as recorded', () => {
      const w = want[name]; assert.ok(w, 'no recording'); got.moments.forEach((m, i) => assert.deepEqual(m, w.moments[i], `first differs in the 5 s before ${m.t} s`)); assert.deepEqual(got, w);
    });

    function same(label, change) {
      test(label, () => {
        const G = game(r.opts), act = r.play && r.play();
        change(G);
        for (const [i, frame] of positions.entries()) {
          if (act) act(G, i + 1);
          G.step(DT);
          G.ev.length = 0;
          for (const p of G.p) {
            const [x, z] = frame[p.id];
            assert.ok(x === p.x && z === p.z, `${p.name} is elsewhere after ${((i + 1) * DT).toFixed(1)} s`);
          }
        }
      });
    }
    same('another foot first', G => { for (const p of G.p) p.rig.phase = (p.rig.phase + .31) % 1; });
    same('no pushing off', G => { G.posing.footwork.step = f => { f.push = f.tip = 0; }; });
    if (extra) extra(() => final);
  });
}
