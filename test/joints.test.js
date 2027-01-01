// Arms and legs only bend the way a man's do: in every dunk, layup and shot, and all through a game.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DUNKS } from '../src/animation/dunks.js';
import { LAYUPS } from '../src/animation/layups.js';
import { FOLD, shouldered, strain, wristed } from '../src/animation/joints.js';
import { DT, HOOP, empty, game, put, until } from './helpers.js';

const DEG = 180 / Math.PI, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) * DEG;
const col = (r, n, j) => { const i = r.L.C[n] * 9; return [r.G[i + j], r.G[i + 3 + j], r.G[i + 6 + j]]; }, turnBy = (r, i, v) => [0, 1, 2].map(k => r.G[i * 9 + k * 3] * v[0] + r.G[i * 9 + k * 3 + 1] * v[1] + r.G[i * 9 + k * 3 + 2] * v[2]);
// in degrees. side: how far the shin leaves the plane the thigh's hinge allows. knee: straight is 0. elbow: straight is 0. wrist: hand against forearm
function joints(p) {
  const r = p.rig, at = n => r.bone(n, [0, 0, 0]); return ['L', 'R'].map((q, i) => { const sh = unit(sub(at(q + ' Foot'), at(q + ' Calf'))), U = at(q + ' UpperArm'), F = at(q + ' Forearm'), H = at(q + ' Hand'), A = r.L.arm[i];
    return { q, side: Math.abs(Math.asin(dot(sh, col(r, q + ' Thigh', 0)))) * DEG, knee: Math.atan2(-dot(sh, col(r, q + ' Thigh', 2)), -dot(sh, col(r, q + ' Thigh', 1))) * DEG, elbow: angle(sub(F, U), sub(H, F)), wrist: angle(sub(H, F), turnBy(r, A.Ha, A.hd)) }; });
}
const sound = (p, tag) => { for (const j of joints(p)) { const s = `${tag}: ${j.q} `; assert.ok(j.side < 22, `${s}shin ${j.side.toFixed(0)} sideways`); assert.ok(j.knee > -12 && j.knee < 140, `${s}knee at ${j.knee.toFixed(0)}`); assert.ok(j.elbow < FOLD * DEG + 1, `${s}elbow at ${j.elbow.toFixed(0)}`); assert.ok(j.wrist < 78, `${s}wrist at ${j.wrist.toFixed(0)}`); } };
const attack = (d, x = 0, o = {}) => { const G = empty(o), p = put(G.p[0], x, HOOP - d); p.yaw = Math.atan2(-p.x, HOOP - p.z); G.poss = 0; G.give(p, 'hold'); G.poseAll(DT); G.flight.step(DT); return [G, p]; };

describe('joints', () => {
  test('a wrist gives what is asked of it inside its range, and never more', () => {
    const fore = [0, 0, 1], zero = [1, 0, 0]; const [f, n] = wristed(fore, zero, unit([.3, 0, 1]), unit([1, 0, -.3]), 1); assert.ok(angle(f, [.3, 0, 1]) < .01 && angle(n, [1, 0, -.3]) < .01, 'an easy one is left alone');
    for (let i = 0; i < 400; i++) { const a = i * 2.4, b = Math.acos(1 - 2 * (i + .5) / 400), want = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)], m = unit([-want[1], want[0], .3]), palm = unit(sub(m, want.map(v => v * dot(m, want)))); for (const g of [1, -1]) { const [F, N] = wristed(fore, zero, want, palm, g); assert.ok(angle(fore, F) < 72.1, 'bent'); assert.ok(Math.abs(dot(F, N)) < 1e-6 && Math.abs(Math.hypot(...F) - 1) < 1e-6 && Math.abs(Math.hypot(...N) - 1) < 1e-6, 'still a hand'); } }
  });
  test('a shoulder is easy in front of him, and strained behind his back or across it', () => {
    const at = (u, f, g = 1) => strain([1, 0, 0], [0, 1, 0], [0, 0, 1], unit(u), unit(f), g);
    assert.equal(at([.1, -1, .1], [0, 0, 1]), 0, 'hanging'); assert.equal(at([.2, .2, 1], [0, 1, .5]), 0, 'in front'); assert.ok(at([0, .1, -1], [0, 1, 0]) > .5, 'behind'); assert.ok(at([-1, 0, -.3], [0, 0, 1]) > .5, 'through his own back');
    for (const u of [[.5, .5, .5], [.4, -.6, -.7], [.9, .1, -.4]]) assert.ok(Math.abs(at(u, [.2, 1, .3]) - at([-u[0], u[1], u[2]], [-.2, 1, .3], -1)) < 1e-9, 'the same for both arms');
  });
  describe('a shoulder stops', () => {
    const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], l1 = .30, l2 = .27, ways = Array.from({ length: 30 }, (_, i) => { const y = 1 - 2 * (i + .5) / 30, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [r * Math.cos(a), y, r * Math.sin(a)]; }), aim = (u, f) => u.map((v, k) => v * l1 + f[k] * l2);
    const stop = (u, f, g = 1, last = null, most = 0) => shouldered(X, Y, Z, u, f, g, aim(u, f), l1, l2, last, most), each = go => { for (const u of ways) for (const f of ways) go(u, f, strain(X, Y, Z, u, f, 1)); };
    test('and leaves an easy arm alone', () => { let n = 0; each((u, f, hard) => { if (hard < .3) { n++; assert.equal(stop(u, f), null, `${u} ${f}`); } }); assert.ok(n > 200, `only ${n} were easy`); });
    test('wherever the arm is sent: behind him, across his back or twisted round', () => { let n = 0; each((u, f, hard) => { const q = stop(u, f); if (hard > 3) { n++; assert.ok(q, `${u} ${f} goes through`); } if (!q) return; const left = strain(X, Y, Z, q.u, q.f, 1); assert.ok(left < 2.7, `${u} ${f} still at ${left.toFixed(1)}`); for (const v of [q.u, q.f]) assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-6, 'a bone changed its length'); }); assert.ok(n > 200, `only ${n} were hard`); });
    test('the same for both arms', () => { const over = v => [-v[0], v[1], v[2]]; each((u, f) => { const a = stop(u, f), b = stop(over(u), over(f), -1); assert.equal(!a, !b); if (a) for (const k of ['u', 'f']) assert.ok(angle(over(a[k]), b[k]) < .01, `${u} ${f}`); }); });
    test('so a hand sent straight behind him ends beside him', () => { for (const y of [0, .3, .6]) { const u = unit([.2, y, -1]), q = stop(u, u), z = q.u[2] * l1 + q.f[2] * l2; assert.ok(z > -.48 && z > u[2] * (l1 + l2) + .02, `level ${y}: ${z.toFixed(2)} m, and was ${(u[2] * (l1 + l2)).toFixed(2)}`); } });
    test('and a forearm goes round no faster than it may', () => { const u = [1, 0, 0], a = stop(u, [0, -.6, -.8]); assert.ok(a.held); let was = a; for (let i = 0; i < 20; i++) { const q = stop(u, [0, .8, -.6], 1, was, .1); if (!q) break; assert.ok(angle(was.f, q.f) < 6, `${angle(was.f, q.f).toFixed(0)} degrees at once`); was = q; } });
  });
  for (const style of Object.keys(DUNKS).filter(k => !DUNKS[k].lob)) test(`no limb bends the wrong way in a dunk: ${style}`, () => {
    for (const left of [false, true]) for (const x of [-1.5, 0, 1.5]) { const still = DUNKS[style].base === 'shot', [G, p] = attack(still ? 1.6 : 3.6, x, { dunk: style }); G.shooting.handed = () => left; if (!still) p.vz = 4; G.dunks.start(p, still); const a = p.act; until(G, () => p.act !== a, 5, () => { if (p.act === a) sound(p, `${style}${left ? ' left' : ''} at ${a.t.toFixed(2)}`); }); }
  });
  for (const [style, roll] of [['alleyWide', .1], ['alley', .3], ['alleyReach', .46], ['alley2', .5], ['alleyArch', .67], ['alley3', .78], ['alleyReverseOne', .88], ['alleyrev', .97]]) test(`nor when he meets a lob: ${style}`, () => {
    for (const left of [false, true]) for (const x of [-1.5, 0, 1.5]) { const [G, q] = attack(3.8, x), p = put(G.p[1], x > 0 ? -3.4 : 3.4, 6.6); G.give(p, 'hold'); q.a = { ...q.a, dunk: 99, jmp: 80 }; q.role = style === 'alley2' ? 4 : 1; G.rnd = () => .5; G.acting.r = () => roll; G.shooting.handed = () => left; q.vz = 4; G.lobs.throw(p, q); const a = q.act; assert.equal(a.style, style); until(G, () => q.act !== a, 5, () => { if (q.act === a) sound(q, `${style}${left ? ' left' : ''} at ${a.t.toFixed(2)}`); }); assert.ok(a.done); }
  });
  test('nor when he meets a miss over the rim, whichever way he puts it back', () => {
    const seen = new Set(); for (const who of [1, 4]) for (const roll of [.04, .3, .5, .61, .74, .95]) for (const left of [false, true]) for (const x of [-1, 0, 1]) {
      const G = empty(), p = put(G.p[who], x, HOOP - Math.sqrt(2.3 * 2.3 - x * x), { jc: 0, en: 1 }); p.yaw = Math.atan2(-p.x, HOOP - p.z); p.a = { ...p.a, dunk: 99, jmp: 80, reb: 80 }; G.phase = 'live'; G.poss = 0; G.rnd = () => .5; G.acting.r = () => roll; G.shooting.handed = () => left;
      Object.assign(G.ball, { x: 0, y: 3.2, z: HOOP - .3, vx: .2, vy: 2.6, vz: -1.1, t: 1, st: 'free', rimT: G.t, shot: { by: G.p[0], pts: 2, team: 0, d: 5, hit: true } }); if (!G.putbacks.dunk(p)) continue; const a = p.act; seen.add(a.style + left);
      until(G, () => p.act !== a, 5, () => { if (p.act === a) sound(p, `${a.style}${left ? ' left' : ''} at ${a.t.toFixed(2)}`); }); assert.ok(a.done);
    } assert.equal(seen.size, 12, [...seen].join());
  });
  test('he goes up facing the rim, or with his back to it when that is the dunk', () => {
    for (const style of ['one', 'two', 'tomahawk', 'statue', 'double', 'reverse', 'reverse1', 'knee', 'arch', 'side', 'fly', 'mill2']) { const [G, p] = attack(3.6, 0, { dunk: style }); p.vz = 4; G.dunks.start(p); const a = p.act; until(G, () => a.done, 4); const z = col(p.rig, 'Pelvis', 2), off = angle([z[0], 0, z[2]], [-p.x, 0, HOOP - p.z]); assert.ok(a.back ? off > 130 : off < 40, `${style}: his hips are ${off.toFixed(0)} away from it`); }
  });
  test('nor in a layup or a jump shot', () => {
    for (const x of [-1.5, 0, 1.5]) for (const kind of [null, { k: 'euro', side: 1, fr: null }, { k: 'float', side: 1, fr: null }, ...Object.keys(LAYUPS).map(k => ({ k }))]) { const [G, p] = attack(3.6, x); p.vz = 4; G.shooting.layup(p, kind); const a = p.act; until(G, () => p.act !== a, 4, () => { if (p.act === a) sound(p, `${kind ? kind.k : 'layup'} at ${a.t.toFixed(2)}`); }); }
    const [G, p] = attack(6); G.shooting.shoot(p); const a = p.act; until(G, () => p.act !== a, 4, () => { if (p.act === a) sound(p, `jump shot at ${a.t.toFixed(2)}`); });
  });
  test('nor in the post: backing in, a hook with either hand, or a drop step', () => {
    for (const left of [false, true]) for (const x of [-1.5, 0, 1.5]) for (const end of ['hook', 'drop']) {
      const [G, p] = attack(3.2, x); G.rnd = () => .99; p.pl = { ...p.pl, left }; put(G.p[5], x * .8, HOOP - 2.5); assert.ok(G.post.start(p)); p.post.wait = 9; let n = 0; const tag = () => `${end}${left ? ' left' : ''} from ${x} after ${(n++ * DT).toFixed(2)}`; until(G, () => n > 45, 2, () => sound(p, tag())); assert.ok(p.post);
      if (end === 'hook') { G.shooting.shoot(p); p.act.kind = 'hook'; const a = p.act; until(G, () => p.act !== a, 3, () => { if (p.act === a) sound(p, tag()); }); } else { G.post.drop(p, x > 0 ? -1 : 1); until(G, () => !p.sp, 2, () => sound(p, tag())); }
    }
  });
  test('nor, all but a few blended frames, anywhere in a game', () => {
    const G = game({ seed: 3, len: 60 }); let n = 0, bad = 0; for (let i = 0; i < 3000; i++) { G.step(DT); for (const p of G.p) for (const j of joints(p)) { n++; if (j.side > 22 || j.knee > 140) bad++; assert.ok(j.elbow < FOLD * DEG + 1 && j.wrist < 78, `player ${p.id} at ${G.t.toFixed(2)}: elbow ${j.elbow.toFixed(0)}, wrist ${j.wrist.toFixed(0)}`); } } assert.ok(bad / n < .01, `${(bad / n * 100).toFixed(1)}% of legs`);
  });
  test('and no arm is forced behind him, or round, in a game', () => {
    let n = 0; const bad = []; for (const seed of [1, 2, 3]) { const G = game({ seed, len: 240 }), on = new Map(); for (let i = 0; i < 40 * 60; i++) { G.step(DT); G.ev.length = 0; for (const p of G.p) { if (p.off) continue; const r = p.rig, at = m => r.bone(m, [0, 0, 0]); for (const k of [0, 1]) {
      const q = k ? 'R' : 'L', U = at(q + ' UpperArm'), F = at(q + ' Forearm'), e = strain(col(r, 'Spine2', 0), col(r, 'Spine2', 1), col(r, 'Spine2', 2), unit(sub(F, U)), unit(sub(at(q + ' Hand'), F)), k ? -1 : 1), id = p.id * 2 + k, long = e > 1.5 ? (on.get(id) || 0) + 1 : 0; n++; on.set(id, long); if (!long) continue; bad.push(e); assert.ok(long < 10, `seed ${seed}, player ${p.id} at ${G.t.toFixed(2)}: ${q} shoulder forced for ${long} frames`);
    } } } } assert.ok(bad.length < n * .0001, `${bad.length} times in ${n}, ${Math.max(...bad).toFixed(1)} at worst`); // for a frame or two, when two moves meet
  });
});
