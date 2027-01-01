// What men on the bench wear over the uniform: a shooting shirt with short or long sleeves, and a towel round the neck.
// Both are grown from the player's own skin and jersey, pushed out a little and trimmed to shape in the shader, so they fit every build and bend with him.
import * as THREE from 'three';
import { canvas, ctex } from '../art/canvas.js';
import { logo } from '../art/logos.js';
import { lin, lum } from '../game/league.js';
import { patchShell } from '../shaders.js';
import { coarsen } from './coarse.js';
import { reuse } from '../render/reuse.js';
import { kind as sorted } from '../render/order.js';
import { cast } from '../render/casting.js';
const armT = (x, y, z) => (Math.abs(x) - .2335) * .694 - (y - 1.598) * .704 + (z + .027) * .153;
// the club's shooting shirt: badge and name on the chest, name across the back. Drawn once for each club
function print(team, ink) {
  return ctex(canvas(1024, 512, (g, w, h) => { g.clearRect(0, 0, w, h); const F = `"${team.kit.font}", Anton, Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; logo(g, team, 256, 226, 176); g.font = `62px ${F}`; g.fillText(team.nick.toUpperCase(), 256, 100, 300); g.font = `64px ${F}`; g.fillText(team.nick.toUpperCase(), 768, 120, 320); g.font = `30px ${F}`; g.fillText(team.city.toUpperCase(), 768, 176, 300); }));
}
export class Warmups {
  constructor(pos, uv, ix, groups, U0, creases) {
    this.U0 = U0; this.creases = creases; const n = pos.length / 3, off = this.off = new Float32Array(n), take = (g, keep, into) => { for (let i = groups[g][0]; i < groups[g][1]; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (g === 1 ? t.some(keep) : t.every(keep)) into.push(...t); } }, at = v => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]], shirt = [], towel = [];
    for (const [g, k] of [[0, .012], [1, .0135], [5, .0085]]) for (const v of new Set(ix.subarray(groups[g][0], groups[g][1]))) { if (!g && pos[v * 3 + 1] > 1.73) continue; const [x, y] = at(v), low = Math.max(0, Math.min(1, (1.21 - y) / .09)); off[v] = k + (g === 5 ? .034 * low : 0) + (Math.abs(x) > .26 ? .006 : 0); } // round the waist it hangs outside the shorts
    const near = v => { const [x, y] = at(v); return y > 1.2 && Math.abs(x) < .24; }; take(1, v => { const [x, y, z] = at(v); return y > 1.05 && armT(x, y, z) < .60; }, shirt); take(5, () => true, shirt); const chest = v => pos[v * 3 + 1] < 1.72; take(0, chest, shirt); take(0, chest, towel); take(1, near, towel); take(5, near, towel); const levels = l => [new Uint16Array(l), ...[.018, .034].map(c => coarsen(pos, uv, l, [l.length], [c]).index)].map(a => new THREE.BufferAttribute(reuse(a), 1)); this.shirtIx = levels(shirt); this.towelIx = levels(towel); this.offA = new THREE.BufferAttribute(off, 1); this.prints = new Map();
  }
  badge(team, ink) { const k = [team.id, team.rev, ink].join(); if (!this.prints.has(k)) { const t = print(team, ink); t.keep = true; this.prints.set(k, t); if (this.prints.size > 4) { const old = this.prints.keys().next().value; this.prints.get(old).dispose(); this.prints.delete(old); } } return this.prints.get(k); }
  // a set for one man. body: his geometry, with his own points and normals; skeleton: his bones; sphere: what he keeps within
  fit(body, skeleton, sphere) {
    const badge = (t, ink) => this.badge(t, ink), group = new THREE.Group(), geo = i => { const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight', 'aAO']) g.setAttribute(n, body.attributes[n]); g.setAttribute('aOff', this.offA); g.setIndex(i); return g; };
    const u = { ...this.U0.led, uClay: this.U0.uClay, uRim: this.U0.uRim, uFace: this.U0.uFace, tWr: { value: this.creases }, uCol: { value: new THREE.Vector3(1, 1, 1) }, uTrim: { value: new THREE.Vector3(1, 1, 1) }, uSleeve: { value: .2 }, tPrint: { value: null } }, v = { ...u, uCol: { value: new THREE.Vector3(.62, .62, .60) }, uTrim: { value: new THREE.Vector3(1, 1, 1) }, uLong: { value: 1.2 } };
    const add = (i, kind, un) => { const m = new THREE.SkinnedMesh(geo(i[0]), sorted(patchShell(new THREE.MeshStandardMaterial({ roughness: kind === 'towel' ? .97 : .82, side: THREE.DoubleSide, envMapIntensity: .95 }), kind, un), kind)); m.bindMode = 'detached'; m.bind(skeleton, new THREE.Matrix4()); m.boundingSphere = sphere; m.receiveShadow = true; m.visible = false; group.add(m); return m; }, shirt = add(this.shirtIx, 'shirt', u), towel = add(this.towelIx, 'towel', v); shirt.castShadow = true; cast(shirt);
    return { group, shirt, towel,
      detail: k => { shirt.geometry.setIndex(this.shirtIx[k]); towel.geometry.setIndex(this.towelIx[k]); }, // 0 full, 1 less, 2 least
      // long: sleeves to the wrist
      wear(team, { top, long, cloth, length }) { shirt.visible = top; towel.visible = cloth; const K = lum(team.col[0]) > .55 ? team.col[1] : team.col[0], T = lum(team.col[1]) > .02 && team.col[1] !== K ? team.col[1] : team.col[2], ink = lum(K) > .36 ? '#14161a' : '#f2f2ee'; u.uCol.value.set(...lin(K).map(x => Math.max(.010, x * .85))); u.uTrim.value.set(...lin(T)); v.uTrim.value.set(...lin(K)); u.uSleeve.value = long ? .565 : .205; u.tPrint.value = badge(team, ink); v.uLong.value = length; },
      dispose() { shirt.geometry.dispose(); towel.geometry.dispose(); shirt.material.dispose(); towel.material.dispose(); } }
  }
}
