// Loose cloth: rings of points around each thigh and the torso, hung from the skinned uniform on soft springs.
// They lag, swing, trail in the air and hang straight down when a leg comes up; the vertex shader spreads the result over the mesh.
import { WOMEN } from '../mode.js';
import { clamp, len3, sm, TAU } from '../math.js';
// Women's jersey, in metres on the rest mesh. The front hangs from
// the high chest to the tuck. Crossed arms and the collision surface
// need the same clearance as the cloth, including above the lettering.
export const jerseyFront = y => .033 * sm(1.205, 1.415, y) * sm(1.600, 1.433, y);
export const jerseySide = y => .008 * sm(.82, .942, y) * sm(1.083, .958, y)
  - .016 * sm(.990, 1.143, y) * sm(1.407, 1.227, y)
  + .003 * sm(1.35, 1.447, y) * sm(1.56, 1.464, y);
export const NCL = 52, EXTRA = 1 + NCL / 4; // extra matrices after the bones: one of face weights, then the cloth offsets
// Distance from the original hem to the new one, and between the
// moving rings. Sampling below the hem leaves springs with no anchors.
export const HEM_LIFT = WOMEN ? .102 : .054, LEG_STEP = (.98 - (.60 + HEM_LIFT)) / 2;
const LEG = [.98 - LEG_STEP, .98 - 2 * LEG_STEP];
const RING = [[8, 0], [8, 16], [10, 32]], LEVEL = [LEG, LEG, [1.36, 1.17]];
const S1 = { k: 520, c: 9, w: .5, gr: 3.5, inn: .005, out: .030, side: .035 }, S2 = { k: 170, c: 5.2, w: 1.5, gr: 8.5, inn: .009, out: .075, side: .080 }, J1 = { k: 900, c: 14, w: .2, gr: 1.4, inn: .003, out: .014, side: .010 }, J2 = { k: 330, c: 8, w: .8, gr: 3.2, inn: .005, out: .034, side: .024 };
const MAT = Array.from({ length: NCL }, (_, i) => i < 32 ? (i % 16 < 8 ? S1 : S2) : i < 42 ? J1 : J2);
export const legAxis = (H, s, y) => { const a = H[s + ' Thigh'], b = H[s + ' Calf'], t = (y - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]; };
export class ClothRig {
  constructor(pos, si, sw, idx, gJ, gS, H, panel) {
    const nv = pos.length / 3, at = this.attr = new Float32Array(nv * 4), sets = [[], [], []]; const seen = new Uint8Array(nv);
    for (let i = gS[0]; i < gS[1]; i++) { const v = idx[i]; if (seen[v]) continue; seen[v] = 1; const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], r = panel ? panel[v] : x >= 0 ? 0 : 1, [cx, cz] = legAxis(H, r ? 'R' : 'L', y), th = (Math.atan2(z - cz, x - cx) / TAU + 1) % 1, join = sm(.80 + HEM_LIFT, .70 + HEM_LIFT, y); at.set([r + 1, th, clamp((.98 - y) / LEG_STEP, 0, 2.05), sm(0, .07, Math.abs(x)) * (1 - join) + join], v * 4); sets[r].push(v); }
    for (let i = gJ[0]; i < gJ[1]; i++) { const v = idx[i]; if (seen[v]) continue; seen[v] = 1; const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], th = (Math.atan2(z - .02, x) / TAU + 1) % 1; at.set([3, th, y > 1.17 ? clamp((1.53 - y) / .18, 0, 2) : 2, sm(1.14, 1.21, y)], v * 4); sets[2].push(v); }
    this.an = []; RING.forEach(([n, base], r) => { for (let l = 0; l < 2; l++) for (let a = 0; a < n; a++) { const y0 = LEVEL[r][l], th = a / n; let W = 0; const p = [0, 0, 0], bw = new Map(); for (const v of sets[r]) { let d = Math.abs(at[v * 4 + 1] - th); d = Math.min(d, 1 - d) * n; const w = Math.exp(-(d * d) * 3 - ((pos[v * 3 + 1] - y0) / .03) ** 2); if (w < 1e-3) continue; W += w; for (let k = 0; k < 3; k++) p[k] += pos[v * 3 + k] * w; for (let k = 0; k < 4; k++) { const q = sw[v * 4 + k] / 255 * w; if (q) bw.set(si[v * 4 + k], (bw.get(si[v * 4 + k]) || 0) + q); } }
      const L = [...bw].sort((a, b) => b[1] - a[1]).slice(0, 5), t = L.reduce((s, q) => s + q[1], 0); this.an[base + l * n + a] = { p: p.map(q => q / W), n: [Math.cos(th * TAU), 0, Math.sin(th * TAU)], b: L.map(q => q[0] * 16), w: L.map(q => q[1] / t), nb: [base + l * n + (a + 1) % n, base + l * n + (a + n - 1) % n, base + (1 - l) * n + a] }; } });
    // Compare the two rings in the same sector. Their resting distances
    // differ slightly round the body, especially across the small of the back.
    for (const [n, base] of RING) for (let i = base; i < base + n; i++) {
      const a = this.an[i].p, b = this.an[i + n].p;
      this.an[i].span = len3(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    }
  }
  state() { return { x: new Float32Array(NCL * 3), v: new Float32Array(NCL * 3), a: new Float32Array(NCL * 3), b: new Float32Array(NCL * 3), n: new Float32Array(NCL * 3), u: new Float32Array(NCL * 3), on: false }; }
  // bm: bone matrices of one player; writes the offsets behind them at float offset o
  step(s, bm, dt, o) {
    const { x, v, a, b, n, u } = s; b.set(a);
    for (let i = 0; i < NCL; i++) { const A = this.an[i], q = i * 3; let m0 = 0, m1 = 0, m2 = 0, m4 = 0, m5 = 0, m6 = 0, m8 = 0, m9 = 0, m10 = 0, t0 = 0, t1 = 0, t2 = 0; for (let k = 0; k < A.b.length; k++) { const e = A.b[k], w = A.w[k]; m0 += bm[e] * w; m1 += bm[e + 1] * w; m2 += bm[e + 2] * w; m4 += bm[e + 4] * w; m5 += bm[e + 5] * w; m6 += bm[e + 6] * w; m8 += bm[e + 8] * w; m9 += bm[e + 9] * w; m10 += bm[e + 10] * w; t0 += bm[e + 12] * w; t1 += bm[e + 13] * w; t2 += bm[e + 14] * w; }
      const [X, Y, Z] = A.p, c = A.n[0], d = A.n[2]; a[q] = m0 * X + m4 * Y + m8 * Z + t0; a[q + 1] = m1 * X + m5 * Y + m9 * Z + t1; a[q + 2] = m2 * X + m6 * Y + m10 * Z + t2; let nx = m0 * c + m8 * d, ny = m1 * c + m9 * d, nz = m2 * c + m10 * d, l = 1 / Math.max(1e-6, len3(nx, ny, nz)); n[q] = nx * l; n[q + 1] = ny * l; n[q + 2] = nz * l; l = 1 / Math.max(1e-6, len3(m4, m5, m6)); u[q] = m4 * l; u[q + 1] = m5 * l; u[q + 2] = m6 * l; }
    const jump = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); if (!s.on || jump > .8 || !(dt > 0)) { if (!s.on || jump > .8) { x.set(a); v.fill(0); b.set(a); s.on = true; } if (!(dt > 0)) { this.put(s, bm, o); return; } }
    const N = clamp(Math.ceil(dt * 100), 1, 6), h = Math.min(dt, .06) / N, ih = 1 / Math.min(dt, .06);
    for (let j = 1; j <= N; j++) { const f = j / N; for (let i = 0; i < NCL; i++) { const M = MAT[i], q = i * 3, nb = this.an[i].nb; const ax = b[q] + (a[q] - b[q]) * f, ay = b[q + 1] + (a[q + 1] - b[q + 1]) * f, az = b[q + 2] + (a[q + 2] - b[q + 2]) * f, wx = (a[q] - b[q]) * ih, wy = (a[q + 1] - b[q + 1]) * ih, wz = (a[q + 2] - b[q + 2]) * ih; let dx = x[q] - ax, dy = x[q + 1] - ay, dz = x[q + 2] - az;
      // neighbours pull each other along, so the cloth moves as a sheet
      let ex = 0, ey = 0, ez = 0; for (let k = 0; k < 3; k++) { const e = nb[k] * 3; ex += x[e] - (b[e] + (a[e] - b[e]) * f); ey += x[e + 1] - (b[e + 1] + (a[e + 1] - b[e + 1]) * f); ez += x[e + 2] - (b[e + 2] + (a[e + 2] - b[e + 2]) * f); }
      const k = M.k, c = M.c, w = M.w, g = M.gr; v[q] += h * (-k * dx - c * (v[q] - wx) - w * v[q] + g * u[q] + 160 * (ex / 3 - dx)); v[q + 1] += h * (-k * dy - c * (v[q + 1] - wy) - w * v[q + 1] + g * (u[q + 1] - 1) + 160 * (ey / 3 - dy)); v[q + 2] += h * (-k * dz - c * (v[q + 2] - wz) - w * v[q + 2] + g * u[q + 2] + 160 * (ez / 3 - dz));
      dx += v[q] * h; dy += v[q + 1] * h; dz += v[q + 2] * h; const px = dx, py = dy, pz = dz;
      // the leg or trunk is in the way on the inside; the fabric runs out on the outside
      const r = dx * n[q] + dy * n[q + 1] + dz * n[q + 2], r2 = clamp(r, -M.inn, M.out); let tx = dx - r * n[q], ty = dy - r * n[q + 1], tz = dz - r * n[q + 2]; const tl = len3(tx, ty, tz), ts = tl > M.side ? M.side / tl : 1; dx = tx * ts + r2 * n[q]; dy = ty * ts + r2 * n[q + 1]; dz = tz * ts + r2 * n[q + 2]; if (r !== r2 || ts < 1) { v[q] += (dx - px) / h * .35; v[q + 1] += (dy - py) / h * .35; v[q + 2] += (dz - pz) / h * .35; const lim = 9, sp = len3(v[q], v[q + 1], v[q + 2]); if (sp > lim) { v[q] *= lim / sp; v[q + 1] *= lim / sp; v[q + 2] *= lim / sp; } }
      x[q] = ax + dx; x[q + 1] = ay + dy; x[q + 2] = az + dz; } }
    this.put(s, bm, o);
  }
  put(s, bm, o) {
    const { x, a } = s;
    for (let i = 0; i < NCL; i++) {
      const q = i * 3, e = o + i * 4;
      bm[e] = x[q] - a[q];
      bm[e + 1] = x[q + 1] - a[q + 1];
      bm[e + 2] = x[q + 2] - a[q + 2];
      bm[e + 3] = 0;
    }
    // Save compression beside each upper spring, including in replays.
    const scale = len3(bm[4], bm[5], bm[6]);
    for (const [n, base] of RING) for (let i = base; i < base + n; i++) {
      const q = 3 * i, j = q + 3 * n;
      const span = len3(x[q] - x[j], x[q + 1] - x[j + 1], x[q + 2] - x[j + 2]);
      let fold = sm(.005, .050, this.an[i].span * scale - span);
      if (base < 32) {
        // A lifted thigh also closes the angle at the waistband. Only
        // the sectors facing up towards the pelvis bunch at that hip.
        const toward = s.n[j] * bm[4] + s.n[j + 1] * bm[5] + s.n[j + 2] * bm[6];
        fold += (1 - fold) * sm(.13, .84, toward / (scale || 1));
      }
      bm[o + 4 * i + 3] = fold;
    }
  }
}
