// The towels that men on the bench swing over their heads. animation/towel.js works out how they fly.
import * as THREE from 'three';
import { COLS, ROWS, Towel } from '../animation/towel.js';
import { lin, lum } from '../game/league.js';
const WHITE = [.62, .62, .60];
export class Towels {
  // most: how many may be in the air at once
  constructor(scene, zc, most) {
    this.zc = zc; this.meshes = []; this.all = []; const ix = []; for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) { const i = r * COLS + c; ix.push(i, i + COLS, i + 1, i + 1, i + COLS, i + COLS + 1); }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97, side: THREE.DoubleSide, envMapIntensity: .95 }); for (let k = 0; k < most; k++) { const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'color']) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(COLS * ROWS * 3), 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.frustumCulled = m.visible = false; m.position.z = zc; scene.add(m); this.meshes.push(m); this.all.push({ m, by: null, used: false, cloth: new Towel() }); }
  }
  hide() { for (const t of this.all) { t.by = null; t.m.visible = false; } }
  begin() { for (const t of this.all) t.used = false; }
  end() { for (const t of this.all) if (!t.used) { t.by = null; t.m.visible = false; } }
  // the towel in hand i of the man c. False if they are all taken
  swing(c, i, dt, team) {
    let t = this.all.find(t => t.by === c); const { rig } = c, A = rig.L.arm[i], o = A.Ha * 9, { G, P, s } = rig, turn = v => [0, 1, 2].map(k => G[o + k * 3] * v[0] + G[o + k * 3 + 1] * v[1] + G[o + k * 3 + 2] * v[2]), f = turn(A.hd), n = turn(A.pn), at = f.map((v, k) => P[A.Ha * 3 + k] + (v * .085 + n[k] * .035) * s), side = [f[1] * n[2] - f[2] * n[1], f[2] * n[0] - f[0] * n[2], f[0] * n[1] - f[1] * n[0]];
    if (!t) { t = this.all.find(t => !t.by); if (!t) return false; t.by = c; t.cloth.hand = null; const K = lin(lum(team.col[0]) > .55 ? team.col[1] : team.col[0]), a = t.m.geometry.attributes.color; for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) a.setXYZ(r * COLS + q, ...(r === ROWS - 2 ? K : WHITE)); a.needsUpdate = true; }
    t.used = true; t.cloth.step(dt, at, side); const g = t.m.geometry; g.attributes.position.array.set(t.cloth.p); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); t.m.visible = true; return true;
  }
}
