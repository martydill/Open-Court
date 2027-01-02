// Coaches: suited figures on the players' skeleton. The head coach is on the touchline, pacing, watching the ball and reacting to it; his assistants sit (see render/sideline.js).
import * as THREE from 'three';
import { Rig, unpack } from '../animation/anim.js';
import { paint, rollUp } from './uniform.js';
import { ROW } from '../game/court.js';
import { poseTexture } from '../render/pose.js';
import { reuse } from '../render/reuse.js';
import { kind } from '../render/order.js';
import { cast } from '../render/casting.js';
import { clamp } from '../math.js';
const b64 = (s, t) => unpack(s, [t]), ROOM = 1; // ROOM: metres along the touchline he leaves somebody throwing the ball in
// Coaches, officials and courtside staff share the same head atlas. Keep
// the eye and mouth islands below the neck out of the skin treatment.
function staffHead(map) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: .55, side: THREE.DoubleSide });
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 faceUV=(fract(vMapUv)-vec2(.50,.68))/vec2(.19,.225);
      float face=1.-smoothstep(.66,1.,length(faceUV));
      vec3 c=diffuseColor.rgb, low=texture2D(map,vMapUv,1.8).rgb;
      diffuseColor.rgb+=face*.46*clamp(c-low,-.32*c,.32*c);
      float cheek=length((abs(faceUV)-vec2(.46,.09))/vec2(.33,.25));
      diffuseColor.rgb*=1.+face*exp(-cheek*cheek)*vec3(.035,-.052,-.045);
    `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float oil=1.-smoothstep(.12,.46,abs(faceUV.x));
      roughnessFactor=mix(.66,.56-.12*oil,face);
    `).replace('#include <opaque_fragment>', `
      outgoingLight+=diffuseColor.rgb*face*vec3(.105,.082,.070)*max(0.,normal.z);
      #include <opaque_fragment>`);
  };
  return m;
}
// Fetch the model and clothes independently of the scene so loading can start before the arena exists.
export async function loadSuit(C, json, tex) {
  const dir = `assets/coaches/${C.model}`, model = json(`${dir}/model.json`);
  return Promise.all([model, tex(`${dir}/body.jpg`, 1), tex(C.head ? `assets/coaches/heads/${C.head}.jpg` : `${dir}/head.jpg`, 1),
    model.then(J => J.groups[2] && !C.head ? tex(`${dir}/opac.webp`, 1) : null)]);
}
// One suited figure. C: { model, head, wear }, where wear is what he has on instead of the suit (see uniform.js). bones is the motion library with this person's own proportions; show(rig) puts the figure in the rig's pose; whoever calls it also keeps mesh.boundingSphere round him.
export async function makeSuit(scene, lib, C, json, tex, zc) {
  return buildSuit(scene, lib, C, zc, await loadSuit(C, json, tex));
}
function buildSuit(scene, lib, C, zc, [J, tb0, th0, to]) {
  const [tb, th] = C.wear ? paint(tb0.image, th0.image, C.wear) : [tb0, th0];
  const g = new THREE.BufferGeometry(), pos = b64(J.pos, 'uint16'), P = new Float32Array(pos.length), uv = b64(J.uv, 'uint16'), U = new Float32Array(uv.length); for (let i = 0; i < pos.length; i++) P[i] = J.pm[0] + pos[i] / 65535 * J.pm[1]; for (let i = 0; i < uv.length; i++) U[i] = J.um[0] + uv[i] / 65535 * J.um[1];
  if (C.wear) { const si = b64(J.si, 'uint8'), sw = b64(J.sw, 'uint8'); rollUp(P, U, J.H, i => { let k = i * 4; for (let j = k + 1; j < i * 4 + 4; j++) if (sw[j] > sw[k]) k = j; return lib.core[si[k]]; }); } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.BufferAttribute(b64(J.nor, 'int8'), 3, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(b64(J.si, 'uint8'), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(b64(J.sw, 'uint8'), 4, true)); g.setIndex(new THREE.BufferAttribute(reuse(b64(J.idx, 'uint16'), J.groups), 1)); let o = 0; J.groups.forEach((n, i) => { if (n && (i < 2 || to)) g.addGroup(o, n, i); o += n; });
  const mats = [new THREE.MeshStandardMaterial({ map: tb, roughness: .82, side: THREE.DoubleSide }), staffHead(th)]; if (to) mats.push(new THREE.MeshStandardMaterial({ map: to, roughness: .7, alphaTest: .4, side: THREE.DoubleSide })); for (const m of mats) kind(m, 'suit');
  // the same bones with this person's own proportions
  const H = J.H, core = lib.core, d = (a, b) => Math.hypot(...[0, 1, 2].map(i => H[a][i] - H[b][i])), L = Object.create(lib); L.H = H; L.off = new Float32Array(lib.n * 3); core.forEach((n, i) => { const p = lib.par[i]; if (p >= 0) for (let q = 0; q < 3; q++) L.off[i * 3 + q] = H[n][q] - H[core[p]][q]; }); L.hipOff = [0, 1, 2].map(q => (H['L Thigh'][q] + H['R Thigh'][q]) / 2 - H.Pelvis[q]); const kl = (H['L Thigh'][1] - H['L Foot'][1]) / (lib.H['L Thigh'][1] - lib.H['L Foot'][1]);
  L.like = lib; L.size = H['L UpperArm'][1] / lib.H['L UpperArm'][1]; L.arm = lib.arm.map((a, i) => { const s = i ? 'R' : 'L'; return { ...a, l1: d(`${s} UpperArm`, `${s} Forearm`), l2: d(`${s} Forearm`, `${s} Hand`) }; }); // poses are written for a player: like is his body, size how big this one is beside it
  // one man; `twin` is somebody else in the same clothes, who shares the shape and the pictures. Dispose of the first one last
  const man = own => {
    const sk = new THREE.Skeleton(core.map(() => new THREE.Bone())); poseTexture(sk, core.length); const mesh = new THREE.SkinnedMesh(g, mats); mesh.bindMode = 'detached'; mesh.bind(sk, new THREE.Matrix4()); mesh.boundingSphere = new THREE.Sphere(); mesh.castShadow = mesh.receiveShadow = true; mesh.position.z = zc; mesh.visible = false; scene.add(cast(mesh));
    return { mesh, bones: L, fit(rig) { rig.leg = kl; rig.lift = y => H['L Foot'][1] + (y - lib.H['L Foot'][1]) * kl; return rig; },
      show(rig) { const G = rig.G, Q = rig.P, bm = sk.boneMatrices; for (let i = 0; i < core.length; i++) { const m = i * 9, h = H[core[i]], e = i * 16; bm[e] = G[m]; bm[e + 1] = G[m + 3]; bm[e + 2] = G[m + 6]; bm[e + 3] = 0; bm[e + 4] = G[m + 1]; bm[e + 5] = G[m + 4]; bm[e + 6] = G[m + 7]; bm[e + 7] = 0; bm[e + 8] = G[m + 2]; bm[e + 9] = G[m + 5]; bm[e + 10] = G[m + 8]; bm[e + 11] = 0; for (let q = 0; q < 3; q++) bm[e + 12 + q] = Q[i * 3 + q] - (G[m + q * 3] * h[0] + G[m + q * 3 + 1] * h[1] + G[m + q * 3 + 2] * h[2]); bm[e + 15] = 1; } sk.boneTexture.needsUpdate = true; },
      twin: () => man(false), dispose() { scene.remove(mesh); sk.dispose(); if (!own) return; g.dispose(); mats.forEach(m => { m.map && m.map.dispose(); m.dispose(); }); } };
  };
  return man(true);
}
export function makeCoach(scene, lib, C, k, zc, side, loaded) {
  const suit = buildSuit(scene, lib, C, zc, loaded), { mesh } = suit, rig = suit.fit(new Rig(suit.bones, 1));
  const me = { x: ROW.x - .4, z: side * 5.6, yaw: -Math.PI / 2, tz: side * 5.6, wait: 2, v: 0, mode: 'idle', mt: 0, g: null, last: '', on: true, cut: false }, R = Math.random, GL = { clap: 1.8, clap2: 2, arms: 1.7, angry: 2.2, deny: 1.8, look1: 3, look2: 3, hips: 4, face: 2, scratch: 2.2, pump: 1.6 };
  const play = (n, len) => { if (lib.clips[n]) me.g = { n, clip: n, t: 0, len: len || GL[n] || 2, up: false }; };
  return { mesh, me, name: C.name, event(n, e) { if (n === 'cut') me.cut = true; const mine = e.team === k || e.by != null && (e.by < 5 ? 0 : 1) === k; if (n === 'score') play(mine ? ['clap', 'clap2', e.dunk || e.pts === 3 ? 'pump' : 'clap'][Math.floor(R() * 3)] : R() < .5 ? ['deny', 'angry', 'hips'][Math.floor(R() * 3)] : 'look1'); else if (n === 'whistle' && R() < .6) play(R() < .5 ? 'arms' : 'deny'); else if ((n === 'steal' || n === 'block' || n === 'dive') && mine) play('clap'); else if (n === 'end') me.mode = (e.win === k) ? 'clap2' : 'sad'; },
    // near: players who may be on the touchline, where one of them throws the ball in; he gets out of their way
    update(dt, b, near = []) { if (!me.on || !(dt > 0)) return; dt = Math.min(dt, .05); if (me.g && (me.g.t += dt) > me.g.len) me.g = null; if ((me.mt -= dt) < 0 && (me.mode === 'idle' || me.mode === 'idle2')) { me.mt = 6 + R() * 7; me.mode = R() < .5 ? 'idle' : 'idle2'; } if ((me.wait -= dt) < 0 && !me.g) { me.wait = 4 + R() * 7; if (R() < .55) me.tz = clamp(side * 5.6 + (R() - .5) * 5, Math.min(side * 2.2, side * 9.4), Math.max(side * 2.2, side * 9.4)); else play(['hips', 'look1', 'look2', 'face', 'scratch', 'clap'][Math.floor(R() * 6)]); }
      const lo = Math.min(side * 2.2, side * 9.4), hi = Math.max(side * 2.2, side * 9.4), p = near.find(p => !p.off && p.x > me.x - .7 && Math.abs(p.z - me.z) < ROOM); if (p) { const w = me.z >= p.z ? 1 : -1, to = p.z + w * (ROOM + .1); me.tz = to > lo && to < hi ? to : p.z - w * (ROOM + .1); me.g = null; me.wait = Math.max(me.wait, 3); if (me.cut) me.z = me.tz; } me.cut = false;
      const dz = me.tz - me.z, want = Math.abs(dz) > .12 && !me.g ? Math.sign(dz) * (p ? 2 : 1.05) : 0; me.v += (want - me.v) * (1 - Math.exp(-dt * 5)); me.z += me.v * dt; const face = Math.abs(me.v) > .25 ? (me.v > 0 ? -.15 : -Math.PI + .15) : clamp(Math.atan2(b.x - me.x, b.z - me.z), -2.35, -.8); let e = face - me.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); me.yaw += clamp(e, -4 * dt, 4 * dt); const s = Math.sin(me.yaw), c = Math.cos(me.yaw);
      rig.update({ x: me.x, z: me.z, yaw: me.yaw, vf: me.v * c, vl: me.v * s, mode: me.mode, gest: me.g, stroll: .5, look: [b.x, Math.min(3, b.y), b.z] }, dt); suit.show(rig); mesh.boundingSphere.center.set(me.x, 1.2, me.z); mesh.boundingSphere.radius = 2.4; },
    dispose: suit.dispose };
}
