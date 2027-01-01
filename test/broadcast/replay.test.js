// Remembering the last few seconds, choosing what to show again, and getting back to the game.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { game } from '../helpers.js';
const { Recorder, FRAMES } = await import('../../src/broadcast/recorder.js'), { Replay } = await import('../../src/broadcast/replay.js'), { Vector3, Quaternion } = await import('three');
const near = (a, b, e = 1e-4) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`), DT = 1 / 60;

function scene() {
  const men = [0, 1].map(k => ({ k, bm: new Float32Array(4), sk: { boneTexture: { needsUpdate: false } } })), ball = { position: new Vector3(), quaternion: new Quaternion() }, baskets = { tilt: [0, 0], swung: [], swing(...a) { this.swung = a; } }, sideline = { frames: [], remember(i) { this.frames.push(i); }, recall(...a) { this.at = a; } }; return { men, ball, baskets, sideline };
}
// at time t everything is where t says
function record(rec, s, from, to) { const G = { t: 0, p: s.men.map(() => ({ x: 0, z: 0 })), hoops: { rim: [{ a: 0 }, { a: 0 }] } }; for (let i = from; i <= to; i++) { G.t = i * DT; G.p.forEach((p, k) => { p.x = G.t; p.z = -k; }); s.men.forEach(m => m.bm.fill(G.t * (m.k + 1))); s.ball.position.set(G.t, 2 * G.t, -G.t); s.ball.quaternion.set(Math.sin(G.t / 2), 0, 0, Math.cos(G.t / 2)); G.hoops.rim[0].a = G.t / 10; G.hoops.rim[1].a = -G.t / 10; rec.add(G); } }
const recorder = () => { const s = scene(); return { s, rec: new Recorder(s.men, s.ball, s.baskets, [s.sideline]) }; };
const showsTime = (s, t) => { near(s.men[0].bm[3], t); near(s.men[1].bm[0], 2 * t); near(s.ball.position.x, t); near(s.ball.position.y, 2 * t); near(s.ball.position.z, -t); near(s.ball.quaternion.x, Math.sin(t / 2)); near(s.ball.quaternion.w, Math.cos(t / 2)); near(s.baskets.tilt[0], t / 10); near(s.baskets.tilt[1], -t / 10); };

describe('the recorder', () => {
  test('enters and leaves a pose at the same speed even across a missed frame', () => {
    const { s, rec } = recorder();
    for (const i of [0, 1, 3, 4]) {
      const t = i * DT, x = i * i / 10;
      s.men[0].bm[0] = x; s.ball.position.set(x, i === 1 ? .12 : 1, 0);
      rec.add({ t, p: s.men, hoops: { rim: [{ a: x }, { a: 0 }] } });
    }
    const read = i => { rec.play(i * DT); return [s.men[0].bm[0], s.ball.position.x, s.baskets.tilt[0]]; };
    const h = .001, left = read(1 - h), key = read(1), right = read(1 + h);
    key.forEach((x, i) => {
      near(x, .1);
      near((x - left[i]) / h, .3, .001);
      near((right[i] - x) / h, .3, .001);
    });
    for (let i = 0; i <= 4; i += .05) {
      rec.play(i * DT);
      assert.ok(s.ball.position.y >= .12 - 1e-6 && s.ball.position.y <= 1 + 1e-6);
    }
  });
  test('can hold a single fresh frame without sampling an old neighbour', () => {
    const { s, rec } = recorder();
    record(rec, s, 0, 10); rec.clear(); record(rec, s, 100, 100);
    for (const t of [0, 100 * DT, 10]) { rec.play(t); showsTime(s, 100 * DT); }
  });
  test('puts everything back where it was, between two frames as well', () => { const { s, rec } = recorder(); record(rec, s, 0, 60); for (const t of [0, .5, .5 + DT / 3, 1]) { rec.play(t); showsTime(s, t); } assert.ok(s.men.every(m => m.sk.boneTexture.needsUpdate)); });
  test('keeps the last frames only, across the place where it starts writing over the old ones', () => { const { s, rec } = recorder(), last = FRAMES + 100; record(rec, s, 0, last); assert.equal(rec.n, FRAMES); for (const i of [last, last - 50.5, last - 100, last - 101.5, last - FRAMES + 1]) { rec.play(i * DT); showsTime(s, i * DT); } });
  test('stops at either end of what it knows', () => { const { s, rec } = recorder(); record(rec, s, 100, 160); rec.play(0); showsTime(s, 100 * DT); rec.play(99); showsTime(s, 160 * DT); });
  test('shows nothing from before it was cleared', () => { const { s, rec } = recorder(); record(rec, s, 0, 30); rec.clear(); record(rec, s, 200, 230); rec.play(.1); showsTime(s, 200 * DT); });
  test('knows where everybody stood', () => { const { s, rec } = recorder(); record(rec, s, 0, FRAMES + 40); const t = 100 * DT, [a, b] = rec.stood(t); near(a[0], t, .01); near(b[1], -1); });
  test('a fast screen fills it no sooner', () => { const { s, rec } = recorder(), G = { t: 0, p: s.men.map(() => ({ x: 0, z: 0 })), hoops: { rim: [{ a: 0 }, { a: 0 }] } }; for (let i = 0; i < 240; i++) { G.t = i / 240; rec.add(G); } assert.ok(rec.n <= 80, String(rec.n)); G.t = 0; rec.add(G); assert.equal(rec.time[(rec.i + FRAMES - 1) % FRAMES], 0, 'but a clock that starts again is no reason to wait'); });
  test('tells the benches the same two frames, and how far between them', () => { const { s, rec } = recorder(); record(rec, s, 0, 20); assert.deepEqual(s.sideline.frames.slice(0, 3), [0, 1, 2]); rec.play(10.25 * DT); const [a, b, w] = s.sideline.at; assert.deepEqual([a, b], [10, 11]); near(w, .25, 1e-3); });
});

function start({ solo = false, demo = false } = {}) {
  clearPage(); el('rp').checked = true; const G = game(solo ? { solo: true } : {}), s = scene(), log = [], director = { cam: { p: new Vector3(), t: new Vector3(), roll: 0, fov: 0 }, tall: false, snap: false, shallow() { } };
  const app = { G, demo, director, ball: s.ball, squad: { players: s.men, sideline: s.sideline, officials: { remember() { }, recall() { } }, press: { remember() { }, recall() { } } }, stage: { baskets: s.baskets, zc: 0 }, markers: { hide() { } }, hud: { hideMeter() { } }, sync: () => log.push('sync'), graphics: { lower: (...a) => { app.bar = a; }, hideLower: () => { app.bar = null; }, hideStrip() { }, cancelWipe() { log.push('wipe off'); }, flash: () => log.push('flash'), wipe(t, fn) { log.push('wipe ' + t); app.under = fn; } } }; const R = app.replay = new Replay(app);
  return { app, G, R, log, by: G.p[2], dunk(o = {}) { G.t = 100; G.hoops.through[0] = 100; G.ball.shot = { by: G.p[2], x: 1, z: 11 }; R.consider({ n: 'score', team: 0, dunk: true, ...o }); }, wait(sec) { for (let i = 0; i < Math.round(sec * 60); i++) R.wait(DT); }, show(sec) { for (let i = 0; i < Math.round(sec * 60) && R.now; i++) R.step(DT); }, cover() { const fn = app.under; app.under = null; fn(); } };
}

describe('what is worth another look', () => {
  test('a dunk, but no ordinary basket', () => { const s = start(); s.dunk({ dunk: false }); assert.equal(s.R.next, null); s.dunk(); const { clips } = s.R.next.r; assert.deepEqual(clips.map(c => c.kind), ['dunk', 'dunk']); assert.equal(clips[0].by, s.by.pl); assert.ok(s.R.busy); });
  test('the shot that wins a close game for the user', () => { const won = (score, team = 0, over = true) => { const s = start(); s.G.over = over; s.G.score = score; s.dunk({ dunk: false, team }); return !!s.R.next; }; assert.ok(won([50, 48])); assert.ok(won([50, 47])); assert.ok(!won([50, 46]), 'it was won already'); assert.ok(!won([48, 50], 1)); assert.ok(!won([50, 48], 0, false)); });
  test('nothing in practice, behind the menu, when the user wants none, or when nobody shot it', () => { for (const o of [{ solo: true }, { demo: true }]) { const s = start(o); s.dunk(); assert.equal(s.R.next, null); } const s = start(); el('rp').checked = false; s.dunk(); assert.equal(s.R.next, null); el('rp').checked = true; s.G.ball.shot = { by: null }; s.R.consider({ n: 'score', team: 0, dunk: true }); assert.equal(s.R.next, null); });
});

describe('a replay', () => {
  test('uses the incoming shot from the wipe and the ball at the replay time', () => {
    const s = start(), { G, R, app } = s;
    record(R.recorder, { men: app.squad.players, ball: app.ball }, 98 * 60, 100.5 * 60);
    s.dunk();
    G.hoops.swish(0, 100, { x: .05, y: 3, z: 12.7, vx: -2, vy: -5, vz: 1 });
    s.wait(1);
    G.hoops.swish(0, 102, { x: 0, y: 3, z: 12.7, vx: 1, vy: -3, vz: 0 });
    s.cover();
    R.now.t = 100.05;
    R.step(0);
    const [side, ago, entry, ball] = app.stage.baskets.swung;
    assert.equal(side, 0);
    near(ago, .05);
    assert.equal(entry.vx, -2);
    assert.equal(ball, app.ball.position);
    near(ball.x, 100.05);
  });
  test('waits a moment, and until he has let go of the rim', () => { const s = start(); s.dunk(); s.by.act = { hg: .8, dropped: false }; s.wait(3); assert.deepEqual(s.log, []); s.by.act.dropped = true; s.wait(.9); assert.deepEqual(s.log, []); s.wait(.1); assert.deepEqual(s.log, ['wipe 0']); assert.equal(s.R.now, null, 'not before the wipe covers the screen'); s.cover(); assert.equal(s.R.now.kind, 'dunk'); assert.equal(s.R.now.hg, .8); assert.ok(el('hud').classes.has('rep')); });
  test('names him, with his numbers as they were then', () => { const s = start(); s.by.st.pts = 12; s.dunk(); s.by.st.pts = 15; s.wait(1); s.cover(); assert.deepEqual(s.app.bar, [0, s.by.pl.num, `${s.by.pl.first} ${s.by.pl.name}`, '12 points']); });
  const running = () => { const s = start(); record(s.R.recorder, { men: s.app.squad.players, ball: s.app.ball }, 98 * 60, 100.5 * 60); s.dunk(); s.wait(1); s.cover(); return s; };
  test('shows a dunk twice, slower the second time, then goes back behind a wipe', () => { const s = running(), { now } = s.R, first = now.sp; assert.ok(now.t < 100 && now.b > 100, 'the dunk is in it'); s.show(2.3); assert.ok(s.R.now.v >= 1 && s.R.now.v <= 4); assert.ok(s.R.now.sp < first); assert.ok(s.R.now.t < 100); s.show(10); assert.deepEqual(s.log, ['wipe 0', 'wipe 0'], 'one wipe, however long it takes'); s.cover(); assert.equal(s.R.now, null); assert.equal(s.app.bar, null); assert.ok(s.app.director.snap); assert.ok(s.log.includes('sync')); assert.ok(!el('hud').classes.has('rep')); });
  test('can be skipped, and is gone at once', () => { const s = running(); s.R.end(true); assert.equal(s.R.now, null); assert.deepEqual(s.log.slice(1), ['wipe off', 'sync', 'flash']); s.R.end(true); assert.equal(s.log.length, 4, 'there is nothing left to skip'); });
  test('the camera goes where nobody is in the way', () => { const s = running(), { R } = s, r = { id: 0, v: 9, team: 0, x: 0, z: 8, side: 1, a: 99, b: 100, k: 0 }; let men = [[0, 8]]; R.recorder.stood = () => men; assert.deepEqual(R.clearest(r), [1, 1], 'the usual place if it is as good as any'); const [x, z] = R.spot(r, .4, [1, 1]); men = [[0, 8], [x * .7, 8 + (z - 8) * .7]]; const look = R.clearest(r); assert.notDeepEqual(look, [1, 1]); const [x2, z2] = R.spot(r, .4, look); assert.ok(Math.hypot(x2 - men[1][0], z2 - men[1][1]) > 1.5); });
  test('of a steal and the basket it led to shows one after the other, and names both men', () => {
    const s = running(), { G, R } = s; R.clear(); record(R.recorder, { men: s.app.squad.players, ball: s.app.ball }, 96 * 60, 102 * 60); const bars = []; s.app.graphics.lower = (...a) => bars.push(a.at(-1)); const thief = G.p[4]; G.t = 98; thief.st.stl = 2; R.consider({ n: 'steal', by: 4 }); assert.ok(!R.busy); G.t = 100.4; G.ball.shot = { by: s.by, x: 1, z: 9 }; s.by.st.pts = 7; R.consider({ n: 'score', team: 0, by: 2 }); assert.deepEqual(R.next.r.clips.map(c => c.kind), ['steal', 'shot']); s.wait(1); s.cover(); assert.equal(R.now.kind, 'steal'); s.show(2.7); assert.equal(R.now.kind, 'shot'); assert.deepEqual(bars, ['2 steals', '7 points']);
  });
  test('looks from inside the building, at the hoop it happened at', () => { for (const team of [0, 1]) for (let v = 0; v <= 4; v++) for (const tall of [false, true]) { const s = running(), { now } = s.R, { cam } = s.app.director; s.app.director.tall = tall; Object.assign(now, { team, v }); const hoop = team ? -12.6 : 12.6; s.app.ball.position.set(0, 3, hoop); for (const t of [now.a, now.b]) { now.t = t; s.R.aim(now); assert.ok(Math.abs(cam.p.z - hoop) < 6 && cam.p.y > .3 && cam.p.y < 5, `${v}: ${cam.p.z}`); assert.ok(Math.hypot(cam.t.x, cam.t.z - hoop) < 2.5); } } });
  test('a new game drops it and what was recorded', () => { const s = running(); s.dunk(); s.R.clear(); assert.ok(!s.R.busy); assert.equal(s.R.recorder.n, 0); });
});

test('floor compression plays back with the ball, including when scrubbing backwards', () => {
  const { rec, s } = recorder();
  for (const [i, flat] of [0, .06, 0].entries()) {
    s.ball.squash = flat;
    record(rec, s, i, i);
  }
  rec.play(2 * DT); near(s.ball.squash, 0);
  rec.play(DT); near(s.ball.squash, .06);
  rec.play(.5 * DT); assert.ok(s.ball.squash > 0 && s.ball.squash < .06);
});
