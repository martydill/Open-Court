import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DT, HOOP, empty, events, game, put, rolls, until } from '../helpers.js';

// a passer on one wing and a man running in from the other side
function run(opts = {}, { x = 2.4, d = 3.9, v = 4.5, px = -3.4 } = {}) {
  const G = empty(opts), p = put(G.p[0], px, 6.6), z = HOOP - Math.sqrt(d * d - x * x), q = put(G.p[1], x, z, { vx: -x / d * v, vz: (HOOP - z) / d * v, yaw: Math.atan2(-x, HOOP - z) });
  q.a.dunk = 99; q.a.jmp = 80; q.en = 1; G.phase = 'live'; G.poss = 0; G.give(p, 'hold'); G.poseAll(DT); G.flight.step(DT); G.ctrl = p; G.rnd = () => .5; return { G, p, q };
}
const lob = r => { r.G.lobs.throw(r.p, r.q); return r.q.act; };

describe('who can be thrown a lob', () => {
  test('a dunker running at the rim with room', () => { const { G, p, q } = run(); assert.ok(G.lobs.open(p, q)); assert.equal(G.lobs.target(p), q); });
  test('not a man standing still, too far out, or one who cannot dunk', () => { let r = run({}, { v: 0 }); assert.ok(!r.G.lobs.open(r.p, r.q)); r = run({}, { d: 6 }); assert.ok(!r.G.lobs.open(r.p, r.q)); r = run(); r.q.a.dunk = 25; assert.ok(!r.G.lobs.open(r.p, r.q)); });
  test('not with a defender in the way', () => { const { G, p, q } = run(); put(G.p[5], q.x * .7, HOOP - (HOOP - q.z) * .7); assert.ok(!G.lobs.open(p, q)); });
  test('not while play is stopped', () => { const { G, p, q } = run(); G.phase = 'inb'; assert.ok(!G.lobs.open(p, q)); });
});
describe('an alley-oop', () => {
  for (const [style, roll] of [['alleyWide', .1], ['alley', .3], ['alleyReach', .46], ['alley2', .5], ['alleyArch', .67], ['alley3', .78], ['alleyReverseOne', .88], ['alleyrev', .97]]) test(`${style}: the ball flies to his hands, he dunks it and the passer gets the assist`, () => {
    for (const x of [-2.4, 0, 2.4]) for (const left of [false, true]) {
      const r = run({}, { x, px: x > 0 ? -3.4 : 3.4 }), { G, p, q } = r; G.shooting.handed = () => left; q.role = style === 'alley2' ? 4 : 1; G.acting.r = () => roll; G.passing.thrown(p, q); const a = lob(r); assert.equal(a.style, style); let was = null;
      until(G, () => a.done, 3, () => {
        const b = G.ball, at = [b.x, b.y, b.z]; if (was) assert.ok(Math.hypot(...at.map((v, i) => v - was[i])) < 14 * DT, `the ball jumps at ${a.t.toFixed(2)}`); was = at; if (b.own !== q || a.done) return; assert.ok(b.y > 2.6, 'he takes it up high');
        const gap = Math.hypot(...q.rig.bone(a.hand ? 'R Hand' : 'L Hand', [0, 0, 0]).map((v, i) => v - at[i])); assert.ok(gap < .30, `hand ${gap.toFixed(2)} m from the ball at ${a.t.toFixed(2)}`);
      });
      until(G, G => G.phase === 'made', 2); assert.deepEqual(G.score, [2, 0]); assert.equal(p.st.ast, 1); assert.equal(q.st.pts, 2); assert.match(G.msg.txt, /^(Alley-oop!|Alley-oop tomahawk!|Reverse alley-oop!)/); assert.ok(G.msg.txt.includes(p.name) && G.msg.txt.includes(q.name));
    }
  });
  test('the pass button throws one, and then the user is the man in the air and can hang on the rim', () => {
    const { G, p, q } = run({ user: true }); G.controls.press('pass'); assert.equal(p.act.to, q); until(G, () => G.ball.st === 'pass', 1); assert.ok(G.ball.pass.lob); assert.equal(G.ctrl, q); G.controls.press('shoot'); until(G, () => q.act && q.act.hg > .3, 4); G.controls.release('shoot'); until(G, () => !q.act, 3); assert.equal(events(G, 'dunk').length, 1); assert.equal(events(G, 'drop').length, 1);
  });
  test('knocked out of his jump, he does not get it: the ball is anybody\'s', () => { const r = run(), { G, q } = r; lob(r); until(G, () => q.act.t > .6, 2); q.halt(); G.step(DT); assert.equal(G.ball.st, 'free'); assert.equal(G.ball.pass, null); assert.ok(Number.isFinite(G.ball.x)); });
  test('picked off, there is no dunk and nobody hangs on the rim', () => {
    const r = run({ user: true }), { G, p, q } = r; G.ctrl = q; const a = lob(r); a.user = true; G.controls.held = true; put(G.p[5], p.x + .3, p.z + .3); G.rnd = rolls([], 0); until(G, () => G.ball.own === G.p[5], 1); G.rnd = () => .5; until(G, () => !q.act, 3, () => assert.ok(!a.hg)); assert.ok(a.lost); assert.deepEqual(G.score, [0, 0]); assert.equal(events(G, 'dunk').length, 0); assert.equal(events(G, 'hang').length, 0);
  });
  test('computer teams throw a few, not many', () => { let n = 0; for (const seed of [15, 50]) { const G = game({ seed, len: 60 }), seen = new Set(); G.unseen = true; for (let i = 0; !G.over && i < 300 / DT; i++) { G.step(DT); if (G.ball.pass && G.ball.pass.lob) seen.add(G.ball.pass.lob); } n += seen.size; } assert.ok(n <= 4, `${n} lobs in two short games`); });
});
