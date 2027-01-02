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
// The hems catch more air than the fitted upper panels. Drag acts
// normal to the cloth, w damps sliding as well.
const S1 = { k: 520, c: 10, w: .36, drag: .17, gr: 3.5, inn: .005, out: .030, side: .035 };
const S2 = { k: 190, c: 6.8, w: .95, drag: .29, gr: 8.5, inn: .009, out: .075, side: .080 };
const J1 = { k: 900, c: 15, w: .2, drag: .095, gr: 1.4, inn: .003, out: .014, side: .010 };
const J2 = { k: 350, c: 9, w: .65, drag: .22, gr: 3.2, inn: .005, out: .034, side: .024 };
const MAT = Array.from({ length: NCL }, (_, i) => i < 32 ? (i % 16 < 8 ? S1 : S2) : i < 42 ? J1 : J2);
export const legAxis = (H, s, y) => { const a = H[s + ' Thigh'], b = H[s + ' Calf'], t = (y - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]; };
export class ClothRig {
  constructor(pos, si, sw, idx, gJ, gS, H, panel) {
    const nv = pos.length / 3, at = this.attr = new Float32Array(nv * 4), sets = [[], [], []]; const seen = new Uint8Array(nv);
    for (let i = gS[0]; i < gS[1]; i++) { const v = idx[i]; if (seen[v]) continue; seen[v] = 1; const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], r = panel ? panel[v] : x >= 0 ? 0 : 1, [cx, cz] = legAxis(H, r ? 'R' : 'L', y), th = (Math.atan2(z - cz, x - cx) / TAU + 1) % 1, join = sm(.80 + HEM_LIFT, .70 + HEM_LIFT, y); at.set([r + 1, th, clamp((.98 - y) / LEG_STEP, 0, 2.05), sm(0, .07, Math.abs(x)) * (1 - join) + join], v * 4); sets[r].push(v); }
    for (let i = gJ[0]; i < gJ[1]; i++) { const v = idx[i]; if (seen[v]) continue; seen[v] = 1; const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], th = (Math.atan2(z - .02, x) / TAU + 1) % 1; at.set([3, th, y > 1.17 ? clamp((1.53 - y) / .18, 0, 2) : 2, sm(1.14, 1.21, y)], v * 4); sets[2].push(v); }
    this.an = []; RING.forEach(([n, base], r) => { for (let l = 0; l < 2; l++) for (let a = 0; a < n; a++) { const y0 = LEVEL[r][l], th = a / n; let W = 0; const p = [0, 0, 0], bw = new Map(); for (const v of sets[r]) { let d = Math.abs(at[v * 4 + 1] - th); d = Math.min(d, 1 - d) * n; const w = Math.exp(-(d * d) * 3 - ((pos[v * 3 + 1] - y0) / .03) ** 2); if (w < 1e-3) continue; W += w; for (let k = 0; k < 3; k++) p[k] += pos[v * 3 + k] * w; for (let k = 0; k < 4; k++) { const q = sw[v * 4 + k] / 255 * w; if (q) bw.set(si[v * 4 + k], (bw.get(si[v * 4 + k]) || 0) + q); } }
      const L = [...bw].sort((a, b) => b[1] - a[1]).slice(0, 5), t = L.reduce((s, q) => s + q[1], 0); this.an[base + l * n + a] = { p: p.map(q => q / W), n: [Math.cos(th * TAU), 0, Math.sin(th * TAU)], b: L.map(q => q[0] * 16), w: L.map(q => q[1] / t), links: [base + l * n + (a + 1) % n] }; } });
    // Compare the two rings in the same sector. Their resting distances
    // differ slightly round the body, especially across the small of the back.
    for (const [n, base] of RING) for (let i = base; i < base + n; i++) {
      const a = this.an[i].p, b = this.an[i + n].p;
      this.an[i].links.push(i + n);
      this.an[i].span = len3(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    }
  }
  state() { return { d: new Float32Array(NCL * 3), x: new Float32Array(NCL * 3), v: new Float32Array(NCL * 3), a: new Float32Array(NCL * 3), b: new Float32Array(NCL * 3), n: new Float32Array(NCL * 3), u: new Float32Array(NCL * 3), on: false }; }
  // bm: bone matrices of one player; writes the offsets behind them at float offset o
  step(s, bm, dt, o) {
    const { x, v, a, b, n, u } = s; b.set(a);
    for (let i = 0; i < NCL; i++) { const A = this.an[i], q = i * 3; let m0 = 0, m1 = 0, m2 = 0, m4 = 0, m5 = 0, m6 = 0, m8 = 0, m9 = 0, m10 = 0, t0 = 0, t1 = 0, t2 = 0; for (let k = 0; k < A.b.length; k++) { const e = A.b[k], w = A.w[k]; m0 += bm[e] * w; m1 += bm[e + 1] * w; m2 += bm[e + 2] * w; m4 += bm[e + 4] * w; m5 += bm[e + 5] * w; m6 += bm[e + 6] * w; m8 += bm[e + 8] * w; m9 += bm[e + 9] * w; m10 += bm[e + 10] * w; t0 += bm[e + 12] * w; t1 += bm[e + 13] * w; t2 += bm[e + 14] * w; }
      const [X, Y, Z] = A.p, c = A.n[0], d = A.n[2]; a[q] = m0 * X + m4 * Y + m8 * Z + t0; a[q + 1] = m1 * X + m5 * Y + m9 * Z + t1; a[q + 2] = m2 * X + m6 * Y + m10 * Z + t2; let nx = m0 * c + m8 * d, ny = m1 * c + m9 * d, nz = m2 * c + m10 * d, l = 1 / Math.max(1e-6, len3(nx, ny, nz)); n[q] = nx * l; n[q + 1] = ny * l; n[q + 2] = nz * l; l = 1 / Math.max(1e-6, len3(m4, m5, m6)); u[q] = m4 * l; u[q + 1] = m5 * l; u[q + 2] = m6 * l; }
    const jump = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); if (!s.on || jump > .8 || !(dt > 0)) { if (!s.on || jump > .8) { x.set(a); v.fill(0); b.set(a); s.on = true; } if (!(dt > 0)) { this.put(s, bm, o); return; } }
    // Evaluate every spring at the same instant. Reading a neighbour that
    // already advanced a substep pulls one side of a running leg forward.
    const duration = Math.min(dt, .06), steps = Math.ceil(duration * 120);
    const h = duration / steps, ih = 1 / duration, d = s.d;
    for (let step = 0; step < steps; step++) {
      const f = step / steps;
      for (let q = 0; q < x.length; q++) d[q] = x[q] - (b[q] + (a[q] - b[q]) * f);

      for (let i = 0; i < NCL; i++) {
        const q = i * 3, M = MAT[i];
        // Air pressure follows the surface normal. The leading panel
        // presses against the body, the loose trailing edge billows out.
        const speed = clamp(v[q] * n[q] + v[q + 1] * n[q + 1] + v[q + 2] * n[q + 2], -9, 9);
        const pressure = -M.drag * speed * Math.abs(speed);
        for (let k = q; k < q + 3; k++) {
          const anchorSpeed = (a[k] - b[k]) * ih;
          const gravity = M.gr * (u[k] - (k === q + 1 ? 1 : 0));
          v[k] += h * (gravity + pressure * n[k] - M.k * d[k] - M.c * (v[k] - anchorSpeed) - M.w * v[k]);
        }
      }
      // Each seam transmits tension to both ends. Use the posed distance
      // so a bend or a player's build doesn't stretch the cloth by itself.
      for (let i = 0; i < NCL; i++) {
        const q = 3 * i, A = this.an[i];
        for (let k = 0; k < A.links.length; k++) {
          const e = A.links[k] * 3;
          const dx = d[e] - d[q], dy = d[e + 1] - d[q + 1], dz = d[e + 2] - d[q + 2];
          const tx = x[e] - x[q], ty = x[e + 1] - x[q + 1], tz = x[e + 2] - x[q + 2];
          const length = len3(tx, ty, tz), slack = 1.04 * len3(tx - dx, ty - dy, tz - dz);
          const pull = length > slack ? 1150 * (length - slack) / length : 0;
          const fx = h * (68 * dx + pull * tx), fy = h * (68 * dy + pull * ty), fz = h * (68 * dz + pull * tz);
          v[q] += fx; v[q + 1] += fy; v[q + 2] += fz;
          v[e] -= fx; v[e + 1] -= fy; v[e + 2] -= fz;
        }
      }
      const next = (step + 1) / steps;
      for (let i = 0; i < NCL; i++) {
        const q = i * 3, M = MAT[i];
        const ax = b[q] + (a[q] - b[q]) * next, ay = b[q + 1] + (a[q + 1] - b[q + 1]) * next, az = b[q + 2] + (a[q + 2] - b[q + 2]) * next;
        let dx = x[q] + v[q] * h - ax, dy = x[q + 1] + v[q + 1] * h - ay, dz = x[q + 2] + v[q + 2] * h - az;
        const px = dx, py = dy, pz = dz;
        const r = dx * n[q] + dy * n[q + 1] + dz * n[q + 2], r2 = clamp(r, -M.inn, M.out);
        const tx = dx - r * n[q], ty = dy - r * n[q + 1], tz = dz - r * n[q + 2];
        const tl = len3(tx, ty, tz), ts = tl > M.side ? M.side / tl : 1;
        if (r !== r2 || ts < 1) {
          dx = tx * ts + r2 * n[q]; dy = ty * ts + r2 * n[q + 1]; dz = tz * ts + r2 * n[q + 2];
          // Discard velocity into the body but keep sliding along it.
          const correction = .8 / h;
          v[q] += (dx - px) * correction; v[q + 1] += (dy - py) * correction; v[q + 2] += (dz - pz) * correction;
          const sp = len3(v[q], v[q + 1], v[q + 2]);
          if (sp > 12) { v[q] *= 12 / sp; v[q + 1] *= 12 / sp; v[q + 2] *= 12 / sp; }
        }
        x[q] = ax + dx; x[q + 1] = ay + dy; x[q + 2] = az + dz;
      }
    }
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
      // Signed slip along the circumference, relative to the upper
      // panel. The lower spare channel travels with the pose in replays.
      const { n: normal, u } = s;
      const tx = normal[q + 1] * u[q + 2] - normal[q + 2] * u[q + 1];
      const ty = normal[q + 2] * u[q] - normal[q] * u[q + 2];
      const tz = normal[q] * u[q + 1] - normal[q + 1] * u[q];
      const slip = tx * (x[j] - a[j] - x[q] + a[q]) + ty * (x[j + 1] - a[j + 1] - x[q + 1] + a[q + 1])
        + tz * (x[j + 2] - a[j + 2] - x[q + 2] + a[q + 2]);
      const twist = tx * normal[j] + ty * normal[j + 1] + tz * normal[j + 2];
      // A loose hem can turn with a planted foot before it pulls on the
      // upper panel. Leave actual slip from swinging cloth undamped.
      const pull = base < 32 ? twist * sm(.16, .42, Math.abs(twist)) : twist;
      bm[o + 4 * (i + n) + 3] = clamp(slip / (base < 32 ? .048 : .024) + pull * 1.6, -1, 1);
    }
  }
}
