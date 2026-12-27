// Everybody sitting on the two benches: the men who aren't on the floor, two assistant coaches and three of the staff a side, and what they hold.
// Who sits follows the game's own rosters, so the man who has just come off is the man you see with a towel round his neck.
import * as THREE from 'three';
import { Face } from '../animation/face.js';
import { Sitter } from '../animation/sitting.js';
import { Reserve } from '../animation/reserve.js';
import { Errand, spot } from '../animation/errand.js';
import { pose } from '../animation/upright.js';
import { Towels } from './towels.js';
import { makeSuit } from '../characters/bench.js';
import { LOOKS, MODEL, polo } from '../characters/uniform.js';
import { bottle, cap, CHAIRS } from '../venue/chairs.js';
import { HELPERS } from '../venue/courtside.js';
import { FaceCache } from './faces.js';
import { TEAMS, lin } from '../game/league.js';
import { CT } from '../game/court.js';
import { FRAMES } from '../broadcast/recorder.js';
import { json, tex } from '../assets.js';
import { dice } from '../math.js';
const ORDER = [2, 3, 4, 6, 7, 5, 8, 9, 10], LAST = [9, 8, 10], NEAR = 5, FAR = 9; // ORDER: which chairs fill first; the two nearest half-way belong to the assistants. LAST: those the staff take, unless there are players enough for them. NEAR, FAR: metres, at a 45 degree lens, within which a man is drawn in full detail and beyond which in the least
const ROOM = 1.6; // metres from the middle of his back that a man here keeps within, sitting or standing
class SeatFace extends Face { target() { return this.p.mind.look; } }
export class Sideline {
  constructor(app, make, phone) {
    this.towels = new Towels(app.stage.scene, app.stage.zc, phone ? 2 : 5);
    Object.assign(this, { app, make, phone, zc: app.stage.zc }); this.faces = new FaceCache(phone ? 8 : 16, false); this.max = phone ? 4 : 8; this.crew = []; this.staff = []; this.free = [new Set(), new Set()]; this.queue = []; this.on = false; this.v = new THREE.Vector3(); this.sphere = new THREE.Sphere(new THREE.Vector3(), ROOM); this.m = new THREE.Matrix4(); this.odd = 0; // crew: one entry for each man sitting; free: empty chairs on each side
    const mat = (r, c, more) => new THREE.MeshStandardMaterial({ roughness: r, color: c, envMapIntensity: .9, ...more }); this.things = { bottle: [bottle(), cap(), mat(.28, 0xb9c4cc, { transparent: true, opacity: .88 }), mat(.5, 0xe8e8e8)], board: [new THREE.BoxGeometry(.235, .008, .32), new THREE.PlaneGeometry(.205, .285).rotateX(-Math.PI / 2).translate(0, .0048, 0), mat(.5, 0x1a1c20), mat(.8, 0xd9d9d2)] };
  }
  // meshes that come and go, for whoever has to leave them out
  meshes() { return [...this.crew.flatMap(c => [c.S.mesh, c.S.hair, c.S.lash, c.S.band, c.S.warmups.group, c.held]), ...this.staff.flatMap(c => [c.suit.mesh, c.held]), ...this.towels.meshes]; }
  prop(kind) { const [a, b, m, n] = this.things[kind], g = new THREE.Group(); g.add(new THREE.Mesh(a, m), new THREE.Mesh(b, n)); for (const q of g.children) q.castShadow = true; g.matrixAutoUpdate = false; g.visible = false; this.app.stage.scene.add(g); return g; }
  // the half of the touchline a team sits on; the hosts have the end with z above 0
  half(t) { return t === this.app.host ? 0 : 1; }
  chair(t, i) { return this.app.stage.arena.bench.seats[this.half(t) * CHAIRS + i]; }
  // --------------------------------------------------------------- who sits where
  // assistants are borrowed from the other clubs' coaches, so no two on a bench look alike. The trainers beyond the players wear the club's polo; on a phone there are people from the crowd in their place, see venue/courtside.js
  async hire(lib, teams) {
    for (const c of this.staff.splice(0)) { c.suit.dispose(); this.app.stage.scene.remove(c.held); } const now = this.job = {}, list = []; for (const t of [0, 1]) { const r = dice(teams[t].id * 97 + 11), used = new Set([teams[t].coach.model]); for (let i = 0; i < (this.phone ? 1 : 2); i++) { let c; for (let n = 0; n < 40; n++) { c = TEAMS[Math.floor(r() * TEAMS.length)].coach; if (!used.has(c.model)) break; } used.add(c.model); list.push([t, i, c]); } if (!this.phone) for (const [k, i] of LAST.entries()) { const [head, tone] = LOOKS[Math.floor(r() * 3) + k * 3]; list.push([t, i, { model: MODEL, head, wear: polo(teams[t], tone, 512) }, 'staff']); } }
    await Promise.all(list.map(async ([t, i, c, job = true]) => { try { const suit = await makeSuit(this.app.stage.scene, lib, c, json, tex, this.zc); if (this.job !== now) { suit.dispose(); return; } const mind = new Reserve(t, job), rig = suit.fit(new Sitter(suit.bones, 1, null, this.chair(t, i))); this.staff.push({ t, i, suit, mind, rig, held: this.prop('board') }); } catch (e) { console.warn(e); } })); this.G = null;
  }
  // somebody has gone in or come out: he takes the chair of the man who went in, and walks to it from the table if he has just been playing
  seat(G) {
    const fresh = G !== this.G; if (fresh) { this.G = G; this.five = new Set(); for (const c of this.crew) c.pl = null; } let n = [0, 0]; const sits = [0, 1].map(t => G.bench.pool[t].filter(pl => !G.bench.on(pl)).slice(0, this.max)); for (const c of this.crew) if (c.pl && !sits[c.t].includes(c.pl)) c.pl = null;
    for (const t of [0, 1]) for (const pl of sits[t]) if (!this.crew.some(c => c.pl === pl)) { const taken = new Set(this.crew.filter(c => c.pl && c.t === t).map(c => c.i)), i = ORDER.find(i => !taken.has(i)), c = this.crew.find(c => !c.pl) || this.enlist(); this.place(c, t, i, pl, G, fresh); if (this.five.has(pl.key) && !this.app.demo) { const e = this.chair(t, i).e; c.trip = new Errand({ at: { x: CT.X + .3, z: e * (2.9 + n[t]++ * .9), yaw: Math.PI / 2 }, to: this.chair(t, i), s: pl.s, pace: 2 }); c.shed = { cloth: true }; c.wear.cloth = false; for (const q of this.crew) if (q.pl && q !== c && !q.trip) q.mind.event('off', { team: t }); } }
    this.five = new Set(G.p.map(p => p.key));
    for (const c of this.staff) c.off = c.mind.coach === 'staff' && ORDER.indexOf(c.i) < sits[c.t].length; this.free = [0, 1].map(t => { const e = new Set(Array.from({ length: CHAIRS }, (_, i) => i)); if (this.phone) for (const i of HELPERS) e.delete(i); for (const c of this.crew) if (c.pl && c.t === t) e.delete(c.i); for (const c of this.staff) if (c.t === t && !c.off) e.delete(c.i); this.app.stage.arena.bench.leave(this.half(t), e); return e; }); this.who = this.stamp(G);
  }
  stamp(G) { return G.p.map(p => p.key).join() + this.staff.length; }
  enlist() { const S = this.make(this.faces.get, true), c = { S, pl: null, t: 0, i: 0, mind: new Reserve(0), rig: null, face: null, man: null, held: this.prop('bottle'), tape: null, past: null, ready: false }; this.crew.push(c); return c; }
  place(c, t, i, pl, G, fresh) {
    const en = fresh ? 1 : G.bench.energy(pl), r = dice(t * 1009 + (parseInt(pl.num) || 0) * 31 + pl.name.length * 7 + 5); r(); const came = !fresh, chair = this.chair(t, i); c.pl = pl; c.t = t; c.i = i; c.trip = c.shed = c.last = null; c.ready = false; c.came = came; c.mind.team = t; c.mind.reset(en, this.beside(t, i).map(q => q.mind.post)); c.rig = new Sitter(this.app.lib, pl.s, pl.look.b, chair); c.rig.girth = pl.look.b.th; c.S.cl.on = false; c.tape = null;
    c.wear = { top: came ? false : r() < .82, long: r() < .45, cloth: came || r() < .34, length: 1.16 + r() * .10 }; c.mind.towel = c.wear.cloth; c.man = { rig: c.rig, mind: c.mind, act: null, vx: 0, vz: 0, stun: 0, pl, s: pl.s, team: t, en, wet: .1, emo: null, A: {} }; c.face = new SeatFace(c.man, pl.look.mood); this.dressSoon(c);
  }
  // the people in the chairs next to one
  beside(t, i) { return [...this.crew, ...this.staff].filter(q => (q.suit ? !q.off : q.pl && !q.trip) && q.t === t && Math.abs(q.i - i) === 1); }
  dressSoon(c) { if (!this.queue.includes(c)) this.queue.push(c); }
  dressAll() { for (const c of this.crew) if (c.pl) this.dressSoon(c); }
  // one man a frame, as on the floor
  dressNext() { const c = this.queue.shift(); if (!c || !c.pl) return; const { head } = c.pl.look, { teams, kits } = this.app; if (!this.faces.ready(head)) { this.faces.load(head).then(() => this.dressSoon(c), () => { }); return; } c.S.dress(c.pl, teams[c.t], kits[c.t]); c.S.warmups.wear(teams[c.t], c.wear); c.S.detail(2); c.ready = true; this.faces.trim(new Set(this.crew.filter(q => q.pl).map(q => q.pl.look.head))); }
  // --------------------------------------------------------------- every frame
  // whether he has already been told to go to the table; he keeps his place there if more men are wanted than there is room for
  waits(pl) { return !!this.due && this.due.includes(pl.key); }
  // whoever is about to go in walks over to the scorer's table and sits down in front of it, and gets up again when the ball is dead. If the coach changes his mind he goes back to his chair
  checkIn(G, dt) {
    if (this.app.demo) { for (const c of this.crew) if (c.trip) { c.trip = null; c.rig.seat = this.chair(c.t, c.i); } return; } if ((this.ask = (this.ask || 0) - dt) < 0) { this.ask = .5; this.due = [0, 1].flatMap(t => G.toGo > 4 ? G.bench.due(t).sort((a, b) => this.waits(b) - this.waits(a)).slice(0, 2) : []).map(pl => pl.key); }
    for (const c of this.crew) {
      if (!c.pl) continue; const on = this.due && this.due.includes(c.pl.key), T = c.trip; if (T && T.done && !T.to.floor) { c.trip = null; if (c.shed) { Object.assign(c.wear, c.shed); c.mind.towel = c.wear.cloth; c.shed = null; this.clothe(c); } }
      else if (on && !T && c.ready && !c.mind.final) { const k = [0, 1].find(k => !this.crew.some(q => q.pl && q.t === c.t && q.k === k && q.trip && q.trip.to.floor)); if (k == null) continue; c.k = k; c.late = 0; c.trip = new Errand({ from: this.chair(c.t, c.i), to: spot(this.chair(c.t, c.i).e, k), s: c.pl.s, stand: c.mind.stand, pace: G.brk ? 3 : 1.7 }); c.mind.stand = 0; c.bare = false; }
      else if (T && T.to.floor) { if (on) c.late = 0; else if ((c.late += dt) > 3 && T.done) c.trip = new Errand({ from: T.to, to: this.chair(c.t, c.i), s: c.pl.s }); }
    }
  }
  clothe(c) { c.S.warmups.wear(this.app.teams[c.t], c.wear); }
  // one step of somebody on his way, or waiting by the table. Somebody who has just come off stays where he is until he is dressed and can be seen. others: who else is standing along the touchline
  walk(c, G, dt, m, others) {
    const { trip: T, rig } = c, was = T.afoot; if (c.ready) T.step(dt, others, T.to.floor && G.phase === 'dead'); if (!c.bare && T.stand > .3) { c.bare = true; c.wear.top = c.wear.cloth = c.mind.towel = false; this.clothe(c); } if (was !== T.afoot || !c.last) { c.from = c.last ? [rig.G.slice(), rig.P.slice()] : null; c.mix = 0; } c.last = true; rig.seat = T.seat;
    if (T.afoot) { pose(rig, T.me, dt, { look: T.state === 'turn' ? m.look : [T.me.x + Math.sin(T.me.yaw) * 4, 1.5, T.me.z + Math.cos(T.me.yaw) * 4] }); rig.up = 1; rig.tip = 0; } else { if (T.seat.floor) rig.settle('floor', 0, .01); else rig.settle(m.post, m.lead, T.stand > .9 ? .01 : m.sec); const d = m.doing; rig.pose(T.done && !T.stand ? { ...d, stand: 0, hop: 0, trick: null, talk: 0 } : { look: d.look, puff: d.puff, stand: T.stand }, dt); }
    if (c.from && (c.mix += dt / .3) < 1) { const k = c.mix * c.mix * (3 - 2 * c.mix); for (const [now, old] of [[rig.G, c.from[0]], [rig.P, c.from[1]]]) for (let i = 0; i < now.length; i++) now[i] = old[i] + (now[i] - old[i]) * k; } else c.from = null;
  }
  event(n, e) { if (n === 'cut') for (const c of this.crew) if (c.trip) c.trip.finish(); for (const c of this.crew) if (c.pl) c.mind.event(n, e); for (const c of this.staff) c.mind.event(n, e); }
  show(on) { this.on = on; if (on) return; for (const m of this.meshes()) m.visible = false; }
  sync(G, dt) {
    const open = !this.app.stage.inGym && !G.o.solo && this.app.mode !== 'office'; this.show(open); if (!open) return; if (G !== this.G || this.who !== this.stamp(G)) this.seat(G); if (this.queue.length) this.dressNext();
    const b = G.ball, ball = [b.x, Math.min(3.4, b.y), b.z], calm = this.app.demo, by = !b.own && b.shot && b.t < 1.3 ? b.shot : null, head = (t, i) => { const o = this.crew.find(c => c.pl && !c.trip && c.t === t && c.i === i) || this.staff.find(c => !c.off && c.t === t && c.i === i); return o && o.rig.up < .1 ? o.rig.bone('Head', [0, 0, 0]).map((v, k) => k === 1 ? v + .1 : v) : null; };
    if (dt > 0) this.checkIn(G, dt); const along = [...this.app.squad.coaches.map(c => c.me), ...this.app.squad.officials.crew.men];
    for (const c of [...this.crew, ...this.staff]) {
      c.past = c.swung = null; if (c.suit ? c.off : !c.pl) continue; const e = this.chair(c.t, c.i).e, l = c.i + e, r = c.i - e; // facing the floor, his left is towards the end with the higher z
      const empty = i => i >= 0 && i < CHAIRS && this.free[c.t].has(i), three = !!(by && by.pts === 3 && by.by && by.by.team === c.t); if (c.pl) { const en = G.bench.energy(c.pl); c.mind.en = c.man.en = en; } if (!(dt > 0) && c.rig.ran) continue; c.rig.ran = true;
      const m = c.mind.think(dt, { ball, faces: [head(c.t, l), head(c.t, r)], next: [empty(l), empty(r)], near: this.beside(c.t, c.i).map(q => q.mind.post), shot: three && !c.trip, calm: calm || !!c.trip }); if (c.trip) { m.trick = null; this.walk(c, G, dt || 1 / 60, m, along); } else { c.last = null; c.rig.seat = this.chair(c.t, c.i); c.rig.settle(m.post, m.lead, m.sec); c.rig.pose(m.doing, dt || 1 / 60); }
      if (c.pl) { c.man.A.g = m.glad ? { n: 'clap', t: 0 } : m.low ? { n: 'deny', t: 0 } : null; c.face.update({ ball: b, phase: 'dead', o: G.o, p: G.p, wet: G.wet || (G.wet = {}) }, dt); c.S.wet.value = c.man.wet; }
    }
  }
  // put the poses on the models, for whoever can be seen. camera: three's own; focus: what the lamps' shadows follow
  view(camera, fov, dt, frustum) {
    if (!this.on) { this.towels.hide(); return; } this.odd ^= 1; this.towels.begin(); for (const c of this.crew) { const { S } = c, W = S.warmups.group; if (!c.pl || !c.ready) { S.mesh.visible = S.hair.visible = S.lash.visible = S.band.visible = W.visible = c.held.visible = false; continue; } const seen = this.seen(c, camera, frustum); S.mesh.visible = W.visible = seen; if (seen) this.draw(c, camera, fov, dt); else c.held.visible = false; S.place(dt, camera.position, fov); } this.towels.end();
    for (const c of this.staff) { const seen = !c.off && this.seen(c, camera, frustum); c.suit.mesh.visible = seen; c.held.visible = false; if (!seen) continue; c.suit.show(c.rig); if (c.rig.up < .05 && c.mind.post === 'notes' && c.rig.gw < .3 && c.rig.mixT > .5) this.board(c); }
  }
  // sitting in some pose, in the picture, and not so close that he would fill it. An assistant can arrive during a pause or a replay, when nobody is posed; he stays out of sight until the next sync.
  seen(c, camera, frustum) { if (!c.rig.ran) return false; const i = c.rig.L.C.Spine1 * 3, P = c.rig.P; const room = (c.suit || c.S).mesh.boundingSphere; room.center.set(P[i], P[i + 1], P[i + 2]); room.radius = ROOM; this.sphere.center.set(P[i], P[i + 1], P[i + 2] + this.zc); return this.sphere.center.distanceTo(camera.position) > 1.25 && frustum.intersectsSphere(this.sphere); }
  draw(c, camera, fov, dt) {
    const { S, rig, face } = c, far = this.sphere.center.distanceTo(camera.position) * fov / 45; S.detail(far > FAR ? 2 : this.phone || far > NEAR ? 1 : 0); rig.write(S.bm); S.seat.set(rig.seat.x, rig.seat.h, 1 - Math.min(1, rig.up * 4)); S.bm.set(face.w, S.x0); if (far < 16) S.cloth.step(S.cl, S.bm, dt, S.x0 + 16); else S.cl.on = false; S.sk.boneTexture.needsUpdate = true;
    const k = c.past ?? this.sip(c); c.held.visible = k >= 0; if (k >= 0) this.hold(c, k, rig.tip); const w = c.swung ?? this.swings(c), up = w >= 0 && this.towels.swing(c, w, dt, this.app.teams[c.t]); S.warmups.towel.visible = c.wear.cloth && !up;
  }
  // the hand he holds a bottle in, or -1
  sip(c) { const t = c.mind.trick; return t && t.n === 'drink' && t.t > .5 && t.t < t.len - .45 ? t.hand : -1; }
  // the hand he swings his towel with, or -1
  swings(c) { const t = c.mind.trick; return t && t.n === 'wave' && t.t > .15 && t.t < t.len - .1 ? t.hand : -1; }
  // --------------------------------------------------------------- replays
  // the pose of everybody in frame i of the recording, and the same put back between two frames
  remember(i) { if (!this.on) return; for (const c of [...this.crew, ...this.staff]) { if (!c.suit && !c.pl) continue; const { G, P, gr, up } = c.rig, n = G.length + P.length + 6; if (!c.tape) c.tape = new Float32Array(FRAMES * n).fill(NaN); const o = i * n; c.tape.set(G, o); c.tape.set(P, o + G.length); c.tape.set([gr[0], gr[1], up, c.rig.tip, this.sip(c), this.swings(c)], o + n - 6); } }
  recall(a, b, w) { if (!this.on) return; for (const c of [...this.crew, ...this.staff]) { const T = c.tape; if (!T || !c.suit && !c.pl) continue; const { G, P, gr } = c.rig, m = G.length, n = m + P.length + 6, x = a * n, y = b * n; if (!(T[x] === T[x] && T[y] === T[y])) continue; const v = k => T[x + k] + (T[y + k] - T[x + k]) * w; for (let k = 0; k < m; k++) G[k] = v(k); for (let k = 0; k < P.length; k++) P[k] = v(m + k); gr[0] = v(n - 6); gr[1] = v(n - 5); c.rig.up = v(n - 4); c.rig.tip = v(n - 3); c.past = T[x + n - 2]; c.swung = T[x + n - 1]; } }
  // a bottle in his fist, tipped when it reaches his mouth
  hold(c, i, tip) { const { rig } = c, A = rig.L.arm[i], o = A.Ha * 9, G = rig.G, at = v => [0, 1, 2].map(k => G[o + k * 3] * v[0] + G[o + k * 3 + 1] * v[1] + G[o + k * 3 + 2] * v[2]), f = at(A.hd), n = at(A.pn), P = rig.P, s = rig.s, m = c.held.matrix, z = new THREE.Vector3(...f), nn = new THREE.Vector3(...n), up = new THREE.Vector3().crossVectors(nn, z).multiplyScalar(i ? 1 : -1); if (up.y < 0) up.negate(); const head = rig.L.C.Head * 9, back = new THREE.Vector3(-G[head + 2], -G[head + 5], -G[head + 8]); up.addScaledVector(back, -tip * .2).normalize(); up.lerp(back.clone().addScaledVector(new THREE.Vector3(0, 1, 0), -.25), tip * .72).normalize(); const x = nn.clone().cross(up).normalize(), w = x.clone().cross(up); m.makeBasis(x, up, w); m.setPosition(P[A.Ha * 3] + (f[0] * .085 + n[0] * .048) * s - up.x * .10, P[A.Ha * 3 + 1] + (f[1] * .085 + n[1] * .048) * s - up.y * .10, P[A.Ha * 3 + 2] + (f[2] * .085 + n[2] * .048) * s - up.z * .10 + this.zc); c.held.matrixWorldNeedsUpdate = true; }
  // his notes, lying on his thighs
  board(c) { const { rig } = c, p = rig.places(), a = p.knees(0, .115, -.17), m = c.held.matrix, up = new THREE.Vector3(...p.dir(0, .93, -.36)).normalize(), z = new THREE.Vector3(...p.dir(0, .36, .93)).normalize(), x = new THREE.Vector3().crossVectors(up, z); m.makeBasis(x, up, z); m.setPosition(a[0], a[1], a[2] + this.zc); c.held.matrixWorldNeedsUpdate = true; c.held.visible = true; }
  bald(fn) { const v = this.crew.map(c => c.S.hair.visible); for (const c of this.crew) c.S.hair.visible = false; fn(); this.crew.forEach((c, i) => { c.S.hair.visible = v[i]; }); }
  shells(k) { this.fine = k; for (const c of this.crew) c.S.shells(k); }
}
