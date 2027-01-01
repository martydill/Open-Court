// Tip-ins and putback dunks: a miss put back up without coming down with it.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DUNKS } from '../../src/animation/dunks.js';
import { CT, DT, HOOP, empty, events, put, run, until } from '../helpers.js';

// p.3 in the air under a miss that comes down beside the rim. held: the user keeps Shoot down
const inAir = (o = {}, { who = 3, x = .9, shot = {}, y = 3.1 } = {}) => { const G = empty(o), p = put(G.p[who], x, HOOP - .75, { yaw: Math.atan2(-x, .75) }); G.phase = 'live'; G.poss = 0; G.sc = 9; if (o.user) G.ctrl = p; G.p[0].st.pts = 0; Object.assign(G.ball, { x, y, z: HOOP - .5, vx: 0, vy: -1.5, vz: 0, t: 1, st: 'free', shot: { by: G.p[0], pts: 2, team: 0, d: 5, hit: true, ...shot } }); G.defense.jump(p); p.act.t = .36; return [G, p]; };
const done = G => G.ball.own || G.ball.shot && G.ball.shot.kind === 'tip';

describe('a tip-in', () => {
  test('counts as a rebound, a shot and a basket, with no assist', () => {
    const [G, p] = inAir(); G.passing.last = { from: G.p[1], to: p, t: G.t }; G.rnd = () => 0; until(G, done, 1); assert.equal(G.ball.own, null); const s = G.ball.shot; assert.equal(s.kind, 'tip'); assert.equal(s.by, p); assert.equal(p.st.reb, 1); assert.equal(p.st.fga, 1); assert.ok(events(G, 'rebound')[0].off); assert.equal(G.sc, 14);
    until(G, G => G.phase === 'made', 3); assert.deepEqual(G.score, [2, 0]); assert.equal(p.st.pts, 2); assert.equal(G.p[1].st.ast, 0); assert.match(G.msg.txt, new RegExp(`${p.name} tips it in`));
  });
  test('goes in when it should, from either side and close or wide', () => { for (const x of [-1.2, -.8, -.45, .45, .8, 1.2]) { const [G] = inAir({}, { x }); G.rnd = () => 0; until(G, done, 1); assert.ok(G.ball.shot && G.ball.shot.kind === 'tip', `${x}`); until(G, G => G.phase === 'made', 3); } });
  test('missed, the ball is loose again', () => { const [G, p] = inAir(); G.putbacks.odds = () => 0; p.act.tip = true; until(G, done, 1); assert.equal(G.ball.shot.make, false); until(G, G => G.ball.shot && G.ball.shot.hit, 2); assert.deepEqual(G.score, [0, 0]); });
  test('his hand is on it when he does', () => { for (const x of [-.8, .8]) { const [G, p] = inAir({}, { x, y: 3.55 }); p.act.t = .1; G.rnd = () => 0; let at = [G.ball.x, G.ball.y, G.ball.z]; until(G, done, 1, () => { if (!done(G)) at = [G.ball.x, G.ball.y, G.ball.z]; }); const gap = Math.min(...['L Hand', 'R Hand'].map(n => Math.hypot(...p.rig.bone(n, [0, 0, 0]).map((v, i) => v - at[i])))); assert.ok(gap < .34, `${gap.toFixed(2)} m`); } });
  test('the user keeps Shoot down for one, and lets go to bring the ball down', () => { for (const held of [true, false]) { const [G, p] = inAir({ user: true }); G.controls.held = held; until(G, done, 1); assert.equal(G.ball.own, held ? null : p); assert.equal(p.st.reb, 1); } });
  test('a defender only ever takes the rebound', () => { const [G, p] = inAir({}, { who: 8 }); G.rnd = () => 0; until(G, done, 1); assert.equal(G.ball.own, p); });
  test('not before it has hit the rim, on a loose ball, too low, or with time up', () => {
    const none = (o, f = () => { }) => { const [G, p] = inAir({}, o); p.act.tip = true; f(G); assert.equal(G.putbacks.tip(p), false); }; none({ shot: { hit: false } }); none({}, G => { G.ball.shot = null; }); none({ y: 2.4 }); none({}, G => { G.clock = G.after; }); none({}, G => { G.p[3].act = null; }); none({}, G => { G.phase = 'made'; });
  });
  test('better finishers make more, and a defender on him makes it harder', () => { const [G, p] = inAir(), at = (fin, c) => { p.a = { ...p.a, fin }; return G.putbacks.odds(p, c); }; assert.ok(at(90, 0) > at(50, 0)); assert.ok(at(70, .8) < at(70, 0) - .1); assert.ok(at(70, .2) > .35 && at(70, .2) < .6); });
});

// a miss that has just come off the front of the rim, with a man out in front of it
const bounce = (o = {}, { who = 4, d = 2.3, x = 0, v = [.2, 2.6, -1.1] } = {}) => { const G = empty(o), z = HOOP - Math.sqrt(d * d - x * x), p = put(G.p[who], x, z, { yaw: Math.atan2(-x, HOOP - z), jc: 0, en: 1 }); p.a = { ...p.a, dunk: 99, jmp: 80, reb: 80 }; G.phase = 'live'; G.poss = 0; if (o.user) G.ctrl = p; Object.assign(G.ball, { x: 0, y: 3.2, z: HOOP - .3, vx: v[0], vy: v[1], vz: v[2], t: 1, st: 'free', rimT: G.t, shot: { by: G.p[0], pts: 2, team: 0, d: 5, hit: true } }); G.rnd = () => .5; return [G, p]; };

describe('a putback dunk', () => {
  test('he meets the ball in the air, dunks it, and it is his rebound', () => {
    const seen = new Set(); for (const who of [1, 4]) for (const roll of [.04, .3, .5, .61, .74, .95]) for (const x of [-1, 0, 1]) {
      const [G, p] = bounce({}, { who, x }); G.acting.r = () => roll; p.a.jmp = 80; G.passing.last = { from: G.p[2], to: p, t: G.t }; assert.ok(G.putbacks.dunk(p), `${who} from ${x}`); const a = p.act; assert.ok(DUNKS[a.style].lob && a.style.startsWith('putback')); seen.add(a.style); let was = null;
      until(G, () => a.done, 3, () => { const b = G.ball, at = [b.x, b.y, b.z]; if (was) assert.ok(Math.hypot(...at.map((q, i) => q - was[i])) < 14 * DT, `the ball jumps at ${a.t.toFixed(2)}`); was = at; if (b.own !== p || a.done) return; const gap = Math.hypot(...p.rig.bone(a.hand ? 'R Hand' : 'L Hand', [0, 0, 0]).map((q, i) => q - at[i])); assert.ok(gap < .30, `hand ${gap.toFixed(2)} m from the ball`); });
      until(G, G => G.phase === 'made', 2); assert.deepEqual(G.score, [2, 0]); assert.deepEqual([p.st.reb, p.st.fga, p.st.fgm], [1, 1, 1]); assert.equal(G.p[2].st.ast, 0); assert.ok(events(G, 'score')[0].dunk); assert.ok(G.msg.txt.includes(p.name));
    } assert.deepEqual([...seen].sort(), ['putback', 'putback2', 'putback3', 'putback4', 'putbackArch', 'putbackReach']);
  });
  test('what he would like to do may not reach it in time, and then he does it plainly', () => { const [G, p] = bounce({}, { who: 1 }), time = G.putbacks.time, tried = []; p.a.jmp = 80; G.acting.r = () => .95; G.putbacks.time = function (q, a, g) { tried.push(a.style); return a.style === 'putback' ? time.call(this, q, a, g) : 0; }; assert.ok(G.putbacks.dunk(p)); assert.deepEqual(tried, ['putback4', 'putback']); assert.equal(p.act.style, 'putback'); });
  test('the ball never goes through the ring or the glass on the way to him', () => { const [G, p] = bounce(); assert.ok(G.putbacks.dunk(p)); until(G, () => G.ball.st !== 'pass', 2, () => { const b = G.ball; if (b.st !== 'pass') return; assert.ok(Math.hypot(Math.hypot(b.x, b.z - HOOP) - CT.R, b.y - CT.RIM) > CT.B - .02); assert.ok(b.z < HOOP + .381); }); });
  test('the computer goes for one as the ball comes off the rim, and thinks about each bounce once', () => { const [G, p] = bounce(); G.rnd = () => 0; G.putbacks.step(); assert.ok(p.act && p.act.put); const [H, q] = bounce(); H.rnd = () => .999; H.putbacks.step(); assert.equal(q.act, null); H.rnd = () => 0; H.putbacks.step(); assert.equal(q.act, null); });
  test('the user presses Shoot, and can hang on the rim', () => { const [G, p] = bounce({ user: true }); G.controls.press('shoot'); assert.ok(p.act.put); until(G, () => p.act && p.act.hg > .3, 4); G.controls.release('shoot'); until(G, () => !p.act, 3); assert.equal(events(G, 'dunk').length, 1); assert.deepEqual(G.score, [2, 0]); });
  test('with the ball out of reach he just jumps', () => { const [G, p] = bounce({ user: true }, { v: [5, 1, -4] }); G.controls.press('shoot'); assert.equal(p.act.name, 'block'); assert.equal(G.ball.st, 'free'); });
  test('not for a man who cannot dunk, is too far out or behind the hoop, has somebody in the way, or no time', () => {
    const no = f => { const [G, p] = bounce(); f(G, p); assert.equal(G.putbacks.dunk(p), false); assert.equal(G.ball.st, 'free'); assert.equal(p.act, null); }; no((G, p) => { p.a.dunk = 25; }); no((G, p) => { p.z = HOOP - 4.5; }); no((G, p) => { p.z = HOOP + 1; }); no(G => put(G.p[5], 0, HOOP - 1.2)); no(G => { G.clock = G.after + .3; }); no(G => { G.ball.shot.team = 1; });
  });
  test('knocked out of his jump, he leaves the ball to anybody', () => { const [G, p] = bounce(); G.putbacks.dunk(p); run(G, .1); p.halt(); G.step(DT); assert.equal(G.ball.st, 'free'); assert.equal(p.st.reb, 0); });
});
