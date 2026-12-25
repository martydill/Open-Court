// The people who work at the ends of the floor, and what they hold: the photographers' cameras, the television cameras and the mops. animation/press.js says what they do.
import * as THREE from 'three';
import { Rig } from '../animation/anim.js';
import { CUSHION, filmHands, mopHands, Press } from '../animation/press.js';
import { Sitter } from '../animation/sitting.js';
import { pose } from '../animation/upright.js';
import { makeSuit } from '../characters/bench.js';
import { LOOKS, MODEL, polo } from '../characters/uniform.js';
import { mixed } from '../venue/chairs.js';
import { box, rod } from '../venue/clutter.js';
import { canvas, ctex } from '../art/canvas.js';
import { json, tex } from '../assets.js';
import { calm } from '../dom.js';
import { dice, mix } from '../math.js';
import { Company } from './company.js';
const BLACK = [.014, .015, .017], GRAY = [.05, .052, .058], PALE = [.50, .49, .45], GLASS = [.03, .05, .09], RED = [.9, .03, .02], SHIRTS = [['#23272e', '#101215'], ['#2f3d33', '#171d19'], ['#1d2a44', '#0f1522'], ['#4a2026', '#1b1013']];
// Cameras are drawn from the wrist of his right hand: x to his left, y up, z along his fingers
const still = () => mixed([[box(.145, .105, .075, .075, .012, .085, .014), BLACK], [box(.055, .035, .055, .085, .078, .085, .010), BLACK], [box(.036, .125, .085, .012, .005, .085, .012), GRAY], [rod(.040, .10, .085, .008, .17, 'z'), BLACK], [rod(.043, .15, .085, .008, .285, 'z', .055), PALE], [rod(.062, .075, .085, .008, .392, 'z', .064), BLACK], [rod(.050, .004, .085, .008, .431, 'z'), GLASS]]);
const video = () => mixed([[box(.14, .20, .38, .105, .085, -.17, .02), GRAY], [box(.125, .16, .13, .105, .085, -.42, .015), BLACK], [box(.028, .030, .24, .105, .225, -.14, .008), BLACK], [rod(.056, .20, .105, .085, .12, 'z', .070), GRAY], [box(.17, .125, .09, .105, .085, .255, .012), BLACK], [box(.15, .105, .004, .105, .085, .301, .002), GLASS], [box(.07, .06, .15, .205, .135, .02, .010), BLACK], [box(.004, .10, .22, .033, .085, -.17, .002), PALE], [box(.014, .014, .014, .105, .247, -.03, .003), RED]]);
let glare; const star = () => glare || (glare = ctex(canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.10, 'rgba(255,255,255,.6)'); r.addColorStop(.22, 'rgba(225,235,255,.10)'); r.addColorStop(.45, 'rgba(210,225,255,.02)'); r.addColorStop(.75, 'rgba(210,225,255,.003)'); r.addColorStop(1, 'rgba(200,220,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); })));
export class PressRow extends Company {
  constructor(app, phone) {
    super(app, phone); this.crew = new Press(phone); const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, envMapIntensity: .9 }), tools = { photo: [still()], tv: [video()], mop: [mixed([[rod(.013, 1.42, 0, .71, 0), PALE], [rod(.017, .12, 0, 1.42, 0), BLACK]]), mixed([[box(.62, .045, .13, 0, .028, 0, .02), PALE], [box(.50, .02, .07, 0, .058, 0, .006), GRAY]])] };
    this.held = this.crew.men.map(m => tools[m.kind].map(g => { const k = new THREE.Mesh(g, mat); k.matrixAutoUpdate = k.visible = false; app.stage.scene.add(k); return k; })); this.flash = this.crew.men.filter(m => m.kind === 'photo').map(() => { const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: star(), color: new THREE.Color(7, 7.4, 8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); q.visible = false; app.stage.scene.add(q); return q; }); this.f = new THREE.Vector3(); this.n = new THREE.Vector3(); this.u = new THREE.Vector3();
  }
  meshes() { return [...super.meshes(), ...this.held.flat(), ...this.flash]; }
  // Those at one end are the twins of those at the other, whom nobody sees at the same time
  async hire(lib, team) {
    for (const c of this.men.splice(0).reverse()) c.suit.dispose(); for (const k of this.held.flat()) k.visible = false; const now = this.job = {}, r = dice(team.id * 61 + 19), kept = new Map(), once = u => { if (!kept.has(u)) kept.set(u, json(u)); return kept.get(u); }, { men } = this.crew, half = men.length / 2, from = Math.floor(r() * LOOKS.length);
    await Promise.all(men.slice(0, half).map(async (me, i) => { try {
      const [head, tone] = LOOKS[(from + i * 2) % LOOKS.length], [shirt, trim] = SHIRTS[i % SHIRTS.length], wear = me.kind === 'mop' ? polo(team, tone, 512) : { shirt: me.kind === 'tv' ? '#1a1c20' : shirt, trim, tone, size: 512 }, suit = await makeSuit(this.app.stage.scene, lib, { model: MODEL, head, wear }, once, tex, this.zc); if (this.job !== now) { suit.dispose(); return; }
      for (const [k, s] of [[i, suit], [i + half, suit.twin()]]) { const m = men[k]; if (this.phone) s.mesh.castShadow = false; this.men.push({ me: m, suit: s, held: this.held[k], rig: s.fit(m.kind === 'photo' ? new Sitter(s.bones, 1, null, { x: m.x, z: m.z, yaw: m.yaw, h: CUSHION }) : new Rig(s.bones, 1)), ran: false, tape: null, k: 0, look: [0, 1.4, 0] }); }
    } catch (e) { console.warn(e); } }));
  }
  event(n) { this.crew.event(n); }
  // a flash is a glow that faces whoever is looking, above the camera it belongs to
  glow(k, tool, camera) { const S = this.flash[k], on = tool && tool.visible && tool.k > .02 && !calm; S.visible = !!on; if (!on) return; S.position.set(.075, .17, .06).applyMatrix4(tool.matrix); S.quaternion.copy(camera.quaternion); S.scale.setScalar(.35 + 1.1 * tool.k); S.material.opacity = Math.min(1, tool.k * 1.4); }
  sync(G, dt) {
    if (!this.open(G)) { for (const k of [...this.held.flat(), ...this.flash]) k.visible = false; return; } this.crew.step(G, dt); const b = G.ball, eye = [b.x, Math.min(3.4, b.y), b.z], t = dt || 1 / 60; for (const c of this.men) {
      const { me, rig } = c, first = !c.ran; if (!(dt > 0) && !first) continue; const k = first ? 1 : 1 - Math.exp(-dt * 6); c.look = c.look.map((v, i) => v + (eye[i] - v) * k); c.ran = true;
      if (me.kind === 'photo') { c.k = me.flash; rig.settle(me.up ? 'shoot' : 'lower', 0, first ? .01 : .55); rig.pose({ look: c.look, talk: me.turn }, t); } else { c.k = me.busy; const down = me.busy > .5; pose(rig, me, t, { look: down ? [me.x + Math.sin(me.yaw) * 2, .2, me.z + Math.cos(me.yaw) * 2] : c.look, tool: me.kind === 'tv' ? filmHands : mopHands(c.k) }); }
    }
  }
  view(camera, frustum) { super.view(camera, frustum); for (const c of this.men) { const on = this.on && c.suit.mesh.visible; for (const k of c.held) k.visible = on; if (on) if (c.me.kind === 'mop') this.mop(c); else this.grip(c); }
    let n = 0; for (const c of this.men) if (c.me.kind === 'photo') { const [t] = c.held; t.k = c.k; if (n < this.flash.length) this.glow(n++, t, camera); } }
  // where one of his hands is, and which way its fingers and its palm face
  hand(rig, i) { const A = rig.L.arm[i], o = A.Ha * 9, { G, P } = rig, at = (v, d) => d.set(...[0, 1, 2].map(k => G[o + k * 3] * v[0] + G[o + k * 3 + 1] * v[1] + G[o + k * 3 + 2] * v[2])); at(A.hd, this.f); at(A.pn, this.n); return [P[A.Ha * 3], P[A.Ha * 3 + 1], P[A.Ha * 3 + 2] + this.zc]; }
  set(mesh) { mesh.matrixWorld.copy(mesh.matrix); mesh.matrixWorldNeedsUpdate = false; }
  // A camera moves with his right hand. A television camera also rests on his shoulder, which keeps it level
  grip({ me, rig, held: [k] }) { const p = this.hand(rig, 1), { f, n, u } = this; if (me.kind === 'tv') { f.set(f.x, 0, f.z).normalize().setY(.04).normalize(); n.set(f.z, 0, -f.x); } n.addScaledVector(f, -n.dot(f)).normalize(); u.crossVectors(f, n); k.matrix.makeBasis(n, u, f).setPosition(...p); this.set(k); }
  // The handle goes through his right hand to the floor: straight down when he carries it, and past his left when he pushes it. The mop itself lies flat
  mop({ rig, held: [pole, pad], k }) {
    const grip = i => { const p = this.hand(rig, i); return p.map((v, j) => v + (this.f.getComponent(j) * .07 + this.n.getComponent(j) * .03)); }, a = grip(1), b = grip(0), d = this.u.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); d.set(mix(0, d.x, k), mix(-1, Math.min(d.y, -.45), k), mix(0, d.z, k)).normalize(); const l = (a[1] - .06) / -d.y, end = [a[0] + d.x * l, .06, a[2] + d.z * l], o = rig.L.C.Pelvis * 9, z = this.f.set(rig.G[o + 2], 0, rig.G[o + 8]).normalize(), x = this.n.set(z.z, 0, -z.x);
    pad.matrix.makeBasis(x, new THREE.Vector3(0, 1, 0), z).setPosition(end[0], 0, end[2]); this.set(pad); const y = d.negate(), w = new THREE.Vector3().crossVectors(x, y).normalize(); pole.matrix.makeBasis(new THREE.Vector3().crossVectors(y, w), y, w).setPosition(...end); this.set(pole);
  }
}
