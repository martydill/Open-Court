// The camera: that it shows the man you play, stays in the building, and turns the way it is dragged.
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage, storage } from '../page.js';
import { empty, put, DT, HOOP } from '../helpers.js';
const { Director } = await import('../../src/camera/director.js'), { Angles, VIEWS } = await import('../../src/camera/angles.js'), { store } = await import('../../src/app/settings.js');
beforeEach(() => { storage.kept.clear(); clearPage(); });

function start({ view, aspect = 1.78, inGym = false, demo = false, G = empty({ user: true }) } = {}) { if (view) store('view', { n: view, yaw: 0, el: 0, zoom: 1 }); const app = { G, demo, time: 0, stage: { camera: { aspect }, zc: 0, inGym } }, D = app.director = new Director(app); return { app, G, D, cam: D.cam, play(sec) { for (let i = 0; i < Math.round(sec * 60); i++) { app.time += DT; D.play(DT); } }, cut() { D.snap = true; D.play(DT); } }; }
const holds = (G, p, x, z) => { G.phase = 'live'; put(p, x, z); G.give(p, 'drib'); }, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// how far point { x, z } at height y is from the middle of the picture, as a share of half its width and half its height; behind: it can't be seen at all
function sees({ p, t, fov }, { x, z }, aspect, y = 1) { const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => a.map(v => v / Math.hypot(...a)), eye = [p.x, p.y, p.z], f = unit(sub([t.x, t.y, t.z], eye)), r = unit([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], d = sub([x, y, z], eye), k = dot(d, f) * Math.tan(fov * Math.PI / 360); return { behind: k <= 0, h: Math.abs(dot(d, r)) / (k * aspect), v: Math.abs(dot(d, u)) / k }; }

describe('following play', () => {
  // your man in every part of the court, with the ball or with a teammate holding it at `ball`: the places where he can't be seen
  const lost = (views, aspects, balls) => { const out = []; for (const view of views) for (const aspect of aspects) for (const x of [-7.5, 0, 4, 7.5]) for (const z of [-13.9, -6, 0, 9, 13.9]) for (const ball of balls) { storage.kept.clear(); const s = start({ view, aspect }), [me, mate] = s.G.p; holds(s.G, ball ? mate : me, ...(ball || [x, z])); s.G.ctrl = me; put(me, x, z); s.cut(); s.play(1.5); const at = sees(s.cam, me, aspect); if (at.behind || at.h > 1 || at.v > 1) out.push(`${view} ${aspect}, he at ${x} ${z}, ball at ${ball}`); } return out; };
  const ALL = Object.keys(VIEWS), WIDE = [.46, .75, 1.33, 1.6, 1.78, 2.2], FAR = [[0, 12], [-6, -10], [6, 0]];
  test('the man you play is always in the picture when he has the ball', () => assert.deepEqual(lost(ALL, WIDE, [null]), []));
  test('and from the two angles that stay with him, when he doesn’t', () => assert.deepEqual(lost(['close', 'film'], WIDE, FAR), []));
  test('and from the others too', () => assert.deepEqual(lost(ALL, WIDE, FAR), []));
  test('and with the camera turned, tilted or zoomed', () => { for (const view of ALL.filter(v => v !== 'film')) for (const yaw of [0, .8, 2, -2.5]) for (const tilt of [-.2, 0, .3]) for (const zoom of [.7, 1.4]) for (const [x, z] of [[-7, 13], [7, -13], [0, 6]]) { store('view', { n: view, yaw, el: tilt, zoom }); const s = start(), [me, mate] = s.G.p; holds(s.G, mate, -x, -z * .8); s.G.ctrl = me; put(me, x, z); s.cut(); s.play(1.5); const at = sees(s.cam, me, 1.78); assert.ok(!at.behind && at.h <= 1 && at.v <= 1, `${view} turned ${yaw} tilted ${tilt} zoom ${zoom}, he at ${x} ${z}: ${JSON.stringify(at)}`); } });
  test('Close centres a sprinting handler and shows the rim before the gather', () => {
    for (const fps of [30, 60, 120]) for (const aspect of [.46, 1.78]) for (const zoom of [.7, 1]) for (const wing of [-1, 0, 1]) {
      const { G, cam, D, cut } = start({ view: 'close', aspect }), p = G.p[0];
      const rim = { x: 0, z: HOOP };
      holds(G, p, 6 * wing, 0); G.ctrl = p; D.angles.play.zoom = zoom; cut();
      p.vx = -4 * wing; p.vz = 8;
      for (let frame = 1; frame <= 1.5 * fps; frame++) {
        p.x += p.vx / fps; p.z += p.vz / fps;
        if (zoom === 1 && frame === fps) Object.assign(G.ball, { own: null, shot: { team: 0 }, x: p.x, z: p.z });
        D.play(1 / fps);
        const player = sees(cam, p, aspect), ring = sees(cam, rim, aspect, 3.05);
        const detail = () => JSON.stringify({ fps, aspect, zoom, wing, frame, player, ring });
        assert.ok(!player.behind && Math.max(player.h, player.v) < .45, detail());
        if (flat(p, rim) <= 7.5) assert.ok(!ring.behind && Math.max(ring.h, ring.v) < .9, detail());
      }
    }
  });
  test('at full zoom Close keeps up with a sprint across the court or back towards the camera', () => {
    for (const aspect of [.46, 1.78]) for (const across of [false, true]) for (const dribbling of [true, false]) {
      const s = start({ view: 'close', aspect }), [me, mate] = s.G.p;
      holds(s.G, dribbling ? me : mate, -6, 6); s.G.ctrl = me; put(me, -6, 6);
      s.D.angles.play.zoom = .7; s.cut();
      for (let frame = 1; frame <= 90; frame++) {
        const distance = frame * DT * 8;
        put(me, across ? -6 + distance : -6, across ? 6 : 6 - distance); s.play(DT);
        const at = sees(s.cam, me, aspect);
        assert.ok(!at.behind && at.h <= .45 && at.v <= .45, JSON.stringify({ aspect, across, dribbling, frame, at }));
      }
    }
  });
  test('a cut goes there at once; otherwise it eases, and gets to the same place', () => { const s = start({ view: 'behind' }); holds(s.G, s.G.p[0], 0, -10); s.cut(); const from = s.cam.p.z; put(s.G.p[0], 0, 8); s.play(DT); const one = s.cam.p.z; assert.ok(one > from && one < from + 2); s.play(4); const eased = s.cam.p.z; s.cut(); assert.ok(eased - from > 10); assert.ok(Math.abs(s.cam.p.z - eased) < .05); });
  test('it never leaves the building, or sinks into the rows by the floor', () => { for (const view of Object.keys(VIEWS)) for (const yaw of [0, 1, 2, 3, -1.5]) for (const [x, z] of [[7, 14], [-7, -14]]) { store('view', { n: view, yaw, el: -.6, zoom: 1.4 }); const s = start(); holds(s.G, s.G.p[0], x, z); s.cut(); s.play(1); const { p } = s.cam; assert.ok(Math.abs(p.x) <= 14.6 && Math.abs(p.z) <= 20.4 && p.y >= .5, JSON.stringify(p)); if (Math.abs(p.x) > 10.7 || Math.abs(p.z) > 17.8) assert.ok(p.y > 1.95); } });
  test('only the high angle looks from above, or one that is tilted as far', () => { for (const view of ALL) for (const aspect of [.46, 1.78]) for (const z of [-13.9, 0, 13.9]) { store('view', { n: view, yaw: 0, el: 0, zoom: 1 }); const s = start({ aspect }); holds(s.G, s.G.p[0], 0, z); s.cut(); assert.equal(s.cam.above, view === 'high', `${view} ${aspect} at ${z}`); } store('view', { n: 'behind', yaw: 0, el: .7, zoom: 1 }); const s = start(); holds(s.G, s.G.p[0], 0, -9); s.cut(); assert.equal(s.cam.above, true); s.D.shallow(5); assert.equal(s.cam.above, false, 'not in a replay or a portrait'); });
  test('it goes round the post of a basket, on one side of it', () => { for (const view of ['behind', 'close', 'film']) for (const x of [-.6, -.1, 0, .3, .8]) { const s = start({ view }), [p] = s.G.p; holds(s.G, p, x, -4); s.cut(); let was = s.cam.p.x; for (let z = -4; z > -13.5; z -= .1) { put(p, x, z); s.play(DT); assert.ok(Math.abs(s.cam.p.x - was) < .15, `${view} jumps at ${z}`); was = s.cam.p.x; } s.play(1); assert.ok(Math.abs(s.cam.p.x) > .84, `${view} at ${x}: ${s.cam.p.x}`); } });
  test('the stand of a basket fades while it looks from behind it, and not otherwise', () => { const s = start({ view: 'behind' }); holds(s.G, s.G.p[0], 0, 0); s.cut(); assert.equal(s.cam.thin, 0); put(s.G.p[0], 0, -11); s.play(DT); assert.ok(s.cam.thin < .2, 'not at once'); s.play(3); assert.ok(s.cam.thin > .95); s.D.shallow(5); assert.equal(s.cam.thin, 0, 'not in a replay or a portrait'); const d = start({ demo: true, view: 'behind' }); holds(d.G, d.G.p[0], 0, -11); d.cut(); assert.equal(d.cam.thin, 0); });
  test('a big basket pushes in for a moment', () => { const s = start({ view: 'behind' }); holds(s.G, s.G.p[0], 0, 0); s.cut(); s.play(1); const { fov } = s.cam; s.D.pushTo = 1; s.play(.3); assert.ok(s.cam.fov < fov * .95); s.play(5); assert.ok(Math.abs(s.cam.fov - fov) < .1); });
  test('zooming moves it nearer or farther', () => { const at = zoom => { store('view', { n: 'behind', yaw: 0, el: 0, zoom }); const s = start(); holds(s.G, s.G.p[0], 0, 0); s.cut(); return s.cam.p.distanceTo(s.cam.t); }; assert.ok(at(.7) < at(1) && at(1) < at(1.4)); });
});

describe('broadcast', () => {
  test('starts live play in Broadcast and remembers a switch back to Behind', () => {
    const s = start();
    holds(s.G, s.G.p[0], 0, 0); s.cut();
    assert.equal(s.D.angles.now.n, 'broadcast');
    assert.equal(s.cam.broadcast, true);
    assert.equal(s.D.angles.ft.n, 'line');
    s.D.angles.set('behind', true);
    const next = start(); next.cut();
    assert.equal(next.D.angles.play.n, 'behind');
    assert.equal(next.cam.broadcast, false);
  });
  test('pans from midcourt with a longer lens and keeps the stick aligned with the picture', () => {
    const s = start({ view: 'broadcast' }), { cam, G, D } = s, [p] = G.p;
    holds(G, p, 0, -6); s.cut();
    const from = cam.t.z, mount = { ...cam.p };
    assert.ok(cam.fov < VIEWS.side[2].fov && cam.p.x < -14);
    put(p, 0, 3); s.play(DT);
    assert.ok(cam.t.z > from && cam.t.z < from + .5);
    s.play(2);
    assert.deepEqual({ ...cam.p }, mount);
    assert.ok(sees(cam, { x: 0, z: HOOP }, 1.78, 3.05).h < .9);
    assert.equal(D.at.yaw, Math.atan2(cam.t.x - cam.p.x, cam.t.z - cam.p.z));
    const fov = cam.fov;
    D.angles.zoomBy(.8); s.play(2);
    assert.ok(cam.fov < fov);
    assert.deepEqual({ ...cam.p }, mount);
  });
  test('leads a break in either direction, opens the lens gradually and ignores the bounce', () => {
    for (const team of [0, 1]) {
      const s = start({ view: 'broadcast' }), { cam, G } = s, p = G.p[5 * team], d = G.dir(team);
      holds(G, p, 0, -6 * d); G.ctrl = p; s.cut();
      const { fov } = cam, y = cam.t.y;
      p.vz = d * 7;
      for (let i = 0; i < 60; i++) {
        const last = cam.fov;
        p.z += DT * p.vz; G.ball.y = i % 2 ? .15 : 1.2; s.play(DT);
        assert.ok(Math.abs(cam.fov - last) < .3);
        assert.equal(cam.t.y, y);
        assert.ok(sees(cam, p, 1.78).h < .95);
      }
      assert.ok((cam.t.z - p.z) * d > 1);
      assert.ok(cam.fov > fov + 1 && cam.fov < fov + 5);
    }
  });
  test('anticipates the catch and avoids a sudden zoom on a long shot', () => {
    const s = start({ view: 'broadcast' }), { G, cam } = s;
    holds(G, G.p[0], 0, -3);
    Object.assign(G.ball, { own: null, st: 'pass', x: 0, z: -3, y: 1, vx: 0, vz: 12, pass: { T: .7, t: .1 } });
    s.cut(); const early = cam.t.z;
    G.ball.pass.t = .69; s.cut(); assert.ok(early > cam.t.z + 1);
    const before = cam.fov;
    Object.assign(G.ball, { st: 'free', pass: null, shot: { team: 0 }, y: 2.8 });
    s.play(DT);
    assert.ok(Math.abs(cam.fov - before) < 1);
  });
  test('keeps both players in frame across the court and returns to deep focus after a close-up', () => {
    for (const aspect of [.46, 1.78]) {
      const s = start({ view: 'broadcast', aspect }), { G, D, cam } = s, [me, mate] = G.p;
      holds(G, mate, 6, 12); G.ctrl = me; put(me, -6, 4); s.cut();
      for (const p of [me, mate]) {
        const at = sees(cam, p, aspect);
        assert.ok(!at.behind && at.h < .95 && at.v < .95);
      }
      D.shallow(6); cam.roll = .1;
      assert.ok(cam.dof && !cam.broadcast);
      s.play(DT);
      assert.ok(cam.broadcast && !cam.dof && !cam.ap && !cam.roll);
      D.angles.set('side', true); s.play(DT); assert.equal(cam.broadcast, false);
    }
  });
});

describe('dragging', () => {
  test('turns and tilts, with a limit up and down but none round about', () => { const { D } = start(), v = D.angles.play; D.orbit(100, 0); assert.ok(v.yaw < 0); D.orbit(-100, 0); assert.ok(Math.abs(v.yaw) < 1e-9); for (let i = 0; i < 50; i++) D.orbit(60, 200); assert.ok(Math.abs(v.yaw) <= Math.PI); assert.equal(v.el, 1); for (let i = 0; i < 50; i++) D.orbit(0, -200); assert.equal(v.el, -.6); });
  test('the camera goes the short way round', () => { const s = start({ view: 'behind' }); holds(s.G, s.G.p[0], 0, 0); s.D.angles.play.yaw = 3; s.cut(); s.D.angles.play.yaw = -3; let most = 0, was = s.D.at.yaw; for (let i = 0; i < 120; i++) { s.play(DT); most += Math.abs(s.D.at.yaw - was) < 6 ? Math.abs(s.D.at.yaw - was) : 0; was = s.D.at.yaw; } assert.ok(most < .4, `it turned ${most}`); assert.ok(Math.abs(Math.sin(s.D.at.yaw) - Math.sin(-3)) < .01); });
});

describe('at the line', () => {
  const line = (t, o) => { const s = start(o), p = s.G.p[t * 5]; s.G.freeThrows.setup({ p, n: 2 }); s.cut(); return { ...s, p }; };
  test('it stands behind the shooter and looks past him at the hoop, at either end', () => { for (const t of [0, 1]) { const { G, cam, p } = line(t), d = G.dir(t); assert.ok((p.z - cam.p.z) * d > 3); assert.ok((cam.t.z - p.z) * d > 1); assert.ok(!sees(cam, { x: 0, z: HOOP * d }, 1.78, 3.05).behind); assert.ok(flat(cam.p, p) < 6); } });
  test('it goes there and comes back smoothly', () => { const s = start(), [p] = s.G.p; holds(s.G, p, 0, 0); s.cut(); s.G.freeThrows.setup({ p, n: 1 }); s.play(DT); assert.ok(s.D.line.k > 0 && s.D.line.k < .1); s.play(1); assert.equal(s.D.line.k, 1); s.G.phase = 'live'; s.G.freeThrows.cur = null; s.play(DT); assert.ok(s.D.line.k > .9); s.play(1); assert.equal(s.D.line.k, 0); });
  test('the pause screen has the usual view there too, and only there', () => { const { D, G } = line(0), a = D.angles; a.show(); assert.ok(!el('camF').hidden && !el('camL').hidden); a.set('side', true); assert.equal(a.ft.n, 'side'); assert.equal(a.play.n, 'broadcast'); a.set('line', true); assert.equal(a.ft.n, 'line'); G.phase = 'live'; G.freeThrows.cur = null; a.show(); assert.ok(el('camF').hidden && el('camL').hidden); });
  test('looking round there leaves the angle he plays with alone', () => { const s = line(0); s.D.orbit(120, 30); assert.equal(s.D.angles.play.yaw, 0); assert.notEqual(s.D.angles.ft.yaw, 0); const { x, z } = s.cam.p; s.play(1); assert.ok(Math.hypot(s.cam.p.x - x, s.cam.p.z - z) > 1); });
  test('dragging goes round the shooter, not nearer or farther, and zooming does that', () => { const far = (yaw, zoom) => { store('ftview', { n: 'line', yaw, el: 0, zoom }); const { cam, p } = line(0); return flat(cam.p, p); }, usual = far(0, 1); for (const yaw of [1, -1, 3]) assert.ok(Math.abs(far(yaw, 1) - usual) < 1e-6); assert.ok(far(0, .7) < usual && far(0, 1.4) > usual); store('ftview', { n: 'line', yaw: Math.PI, el: 0, zoom: 1 }); const { cam, p } = line(0); assert.ok(cam.p.z > p.z, 'from the front'); });
  test('it counts from the whistle that sends him there, and no other', () => { const { G, D: { angles: a } } = start(); G.phase = 'dead'; G.next = { t: 0 }; assert.equal(a.now, a.play); G.next = { ft: { p: G.p[0], n: 2 } }; assert.equal(a.now, a.ft); G.phase = 'ft'; assert.equal(a.now, a.ft); G.phase = 'live'; assert.equal(a.now, a.play); });
  test('another angle can be chosen for it', () => { store('ftview', { n: 'high', yaw: 0, el: 0, zoom: 1 }); const { D, cam } = line(0); assert.equal(D.line.k, 0); assert.ok(cam.p.y > 8); });
});

describe('everything else', () => {
  test('the winner is seen from the front', () => { const s = start(), p = s.G.p[2]; put(p, 3, -4, { yaw: 1 }); s.D.winner(p, DT); const a = Math.atan2(s.cam.p.x - p.x, s.cam.p.z - p.z); assert.ok(Math.abs(a - p.yaw) < .6); assert.ok(flat(s.cam.t, p) < 1e-9); });
});

test('the real camera goes where it is told, to where the court stands, and only a dunk shakes it', () => {
  const s = start(), real = { ...s.app.stage.camera, position: { set(...a) { real.at = a; } }, up: { set() { } }, lookAt(...a) { real.to = a; }, rotateZ(a) { real.roll = a; }, updateProjectionMatrix() { }, updateMatrixWorld() { } }; s.D.camera = real; s.app.stage.zc = 2; s.cam.p.set(1, 5, -9); s.cam.t.set(0, 1, 3); Object.assign(s.cam, { fov: 33, roll: .1 }); s.D.apply(7, DT); assert.deepEqual([real.at, real.to, real.fov, real.roll], [[1, 5, -7], [0, 1, 5], 33, .1]);
  s.D.shake = 1; s.D.apply(7, DT); const off = Math.abs(real.at[1] - 5); assert.ok(off > 0 && off < .06); for (let i = 0; i < 120; i++) s.D.apply(7, DT); assert.ok(Math.abs(real.at[1] - 5) < 1e-6);
});

describe('the angles', () => {
  const angles = (o = {}) => new Angles({ ...o }), app = line => { const a = angles(); Object.defineProperty(a, 'atLine', { value: line, configurable: true }); return a; };
  test('come round in turn, and at the line there is one more', () => { const names = Object.keys(VIEWS), turn = (a, n) => Array.from({ length: n }, () => { a.next(); return a.now.n; }); const first = names.indexOf('broadcast') + 1; assert.deepEqual(turn(app(false), names.length), [...names.slice(first), ...names.slice(0, first)]); assert.deepEqual(turn(app(true), names.length + 1), [...names, 'line']); });
  test('the pause screen shows which one it is', () => { const b = ['behind', 'side'].map(v => { const e = document.createElement('button'); e.dataset.v = v; return e; }); el('cams').append(...b); app(false).set('side'); assert.deepEqual(b.map(e => e.attrs['aria-pressed']), ['false', 'true']); });
  test('are remembered, those at the line apart', () => { app(false).set('side'); app(true).set('high'); const a = angles(); assert.equal(a.play.n, 'side'); assert.equal(a.ft.n, 'high'); });
  test('an angle there isn’t any more becomes the usual one', () => { store('view', { n: 'gone' }); store('ftview', { n: 'gone' }); const a = angles(); assert.equal(a.play.n, 'broadcast'); assert.equal(a.ft.n, 'line'); assert.equal(a.play.zoom, 1); });
  test('a new one starts straight, and says its name unless it was chosen by name', () => { const a = app(false); a.play.yaw = 1; a.zoomBy(1.2); a.set('close', true); assert.deepEqual([a.play.yaw, a.play.zoom], [0, 1]); assert.equal(el('vn').textContent, ''); a.set('film'); assert.equal(el('vn').textContent, 'Cinema'); });
  test('zoom stays within reason, and the slider follows it', () => { const a = app(false); a.zoomBy(9); assert.equal(a.play.zoom, 1.4); a.zoomBy(.01); assert.equal(a.play.zoom, .7); assert.equal(el('zm').value, 1.3); });
});
