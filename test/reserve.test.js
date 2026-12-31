// What the men on the bench make of the game.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Reserve, POSTURES } from '../src/animation/reserve.js';
import { POSES } from '../src/animation/sitting.js';
import { dice } from '../src/math.js';
import { DT } from './helpers.js';

const W = { ball: [0, 1, 0], faces: [null, null], next: [false, false], near: [], shot: false, calm: false };
const run = (m, sec, w = {}, each = () => { }) => { for (let t = 0; t < sec; t += DT) { m.think(DT, { ...W, ...w }); each(m); } return m; };
const bench = (n = 40, team = 0, coach = false) => Array.from({ length: n }, (_, i) => new Reserve(team, coach, dice(i + 1)));
const up = l => l.filter(m => m.want).length;

test('every posture has a pose', () => { for (const n of Object.values(POSTURES).flat()) assert.ok(POSES[n], n); });
test('a man shifts in his chair and uses several postures', () => {
  const seen = new Set(); run(new Reserve(0, false, dice(3)), 240, { next: [true, true] }, m => seen.add(m.post)); assert.ok(seen.size >= 5, [...seen].join());
});
test('he never sits like the man beside him', () => {
  for (const m of bench()) { const near = ['forward', 'ready']; m.reset(1, near); assert.ok(!near.includes(m.post)); run(m, 40, { near }, () => assert.ok(!near.includes(m.post), m.post)); }
});
test('an arm goes over the next chair only while it is empty', () => {
  for (const m of bench()) run(m, 60, {}, () => assert.notEqual(m.post, 'sprawl'));
  const m = bench(1)[0]; m.sit('sprawl'); m.lead = 0; run(m, .1, { next: [false, true] }); assert.notEqual(m.post === 'sprawl' && m.lead, 0);
});
test('tired men sit bent over', () => { const l = bench(60); for (const m of l) m.reset(.35); assert.ok(l.filter(m => ['spent', 'forward'].includes(m.post)).length > 35); });

describe('a dunk', () => {
  const e = { team: 0, dunk: true, pts: 2 };
  test('brings most of the bench to its feet, and they sit down again', () => {
    const l = bench(); for (const m of l) { m.event('score', e); run(m, 1.5); } assert.ok(up(l) > 20 && up(l) < 40, `${up(l)} of 40`); for (const m of l) run(m, 14); assert.equal(up(l), 0); assert.ok(l.every(m => m.stand === 0));
  });
  test('they do not all jump up at the same moment', () => { const at = bench().map(m => { m.event('score', e); let t = 0; run(m, 2, {}, m => { if (!m.want && !m.stand) t += DT; }); return t.toFixed(2); }); assert.ok(new Set(at).size > 10); });
  test('leaves the other bench seated', () => { const l = bench(40, 1); for (const m of l) { m.event('score', e); run(m, 2); } assert.equal(up(l), 0); });
  test('hardly moves an assistant coach', () => { const l = bench(40, 0, true); for (const m of l) { m.event('score', e); run(m, 1.5); } assert.ok(up(l) < 20); });
  test('and the men with towels swing them over their heads, on their feet', () => { const l = bench(); let n = 0; for (const m of l) { m.towel = true; m.event('score', e); let on = 0; run(m, 7, {}, m => { if (m.trick && m.trick.n === 'wave') { on++; assert.ok(m.stand > .7 && m.glad); } }); if (on) n++; assert.ok(on * DT < 3.2); } assert.ok(n > 25, `${n} of 40`); });
  test('nobody waves a towel he hasn\u2019t got, or at a free throw', () => { for (const [towel, d] of [[false, e], [true, { team: 0, pts: 1, ft: true }]]) for (const m of bench()) { m.towel = towel; m.event('score', d); run(m, 4, {}, m => assert.ok(!m.trick || m.trick.n !== 'wave')); } });
  test('keeps everybody down while the camera is behind them', () => { for (const m of bench()) { m.event('score', e); run(m, 3, { calm: true }, () => assert.equal(m.stand, 0)); } });
});
test('a three in the air brings men to the edge of the chair, and then back', () => {
  const l = bench(); for (const m of l) run(m, .2, { shot: true }); const on = l.filter(m => m.post === 'edge'); assert.ok(on.length > 15); for (const m of on) { run(m, .1); assert.notEqual(m.post, 'edge'); }
});
test('at the end the winners stay up and the losers stay down', () => {
  for (const [team, want] of [[0, 1], [1, 0]]) for (const m of bench(20, team)) { m.event('end', { win: 0 }); run(m, 20); assert.equal(m.stand, want); assert.equal(m.glad, team === 0); assert.equal(m.low, team === 1); }
});
test('a new man in the chair starts afresh', () => { const m = bench(1)[0]; m.event('end', { win: 0 }); run(m, 4); m.reset(1); assert.equal(m.stand, 0); assert.equal(m.final, 0); assert.equal(m.edge, ''); });

test('reserves mirror a made three and urge a teammate up after an offensive rebound', () => {
  for (const [name, e, motion] of [['score', { team: 0, pts: 3 }, 'release'], ['rebound', { by: 1, off: true }, 'lift']]) {
    const seen = [];
    for (const m of [...bench(), ...bench(20, 1), ...bench(10, 0, true)]) {
      m.event(name, e); run(m, .85);
      if (m.trick?.n === motion) {
        assert.ok(m.glad && !m.coach && m.team === 0);
        seen.push(m);
      }
      run(m, 6); assert.notEqual(m.trick?.n, motion);
    }
    assert.ok(seen.length > 5 && seen.length < 40);
  }
});
