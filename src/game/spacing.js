// Who is open, which lanes are clear and where the nearest opponent stands.
import { clamp, hyp } from '../math.js';
export class Spacing {
  constructor(G) { this.G = G; }
  openness(q) { let m = 9; for (const e of this.G.p) if (e.team !== q.team) m = Math.min(m, hyp(e.x - q.x, e.z - q.z) + (e.stun > 0 ? .6 : 0)); return Math.min(m, 4.5); }
  laneRisk(a, b) { let r = 0; const dx = b.x - a.x, dz = b.z - a.z, l = hyp(dx, dz) || 1; for (const e of this.G.p) { if (e.team === a.team) continue; const t = clamp(((e.x - a.x) * dx + (e.z - a.z) * dz) / (l * l), .06, .97), d = hyp(e.x - a.x - dx * t, e.z - a.z - dz * t); r = Math.max(r, clamp(1.25 - d / (.75 + t * .5), 0, 1)); } return r; }
  lane(p) { const G = this.G, hz = G.hoop(p.team), dx = -p.x, dz = hz - p.z, l = hyp(dx, dz) || 1; let m = 1; for (const e of G.p) { if (e.team === p.team) continue; const k = ((e.x - p.x) * dx + (e.z - p.z) * dz) / l; if (k < .1 || k > l) continue; const d = Math.abs((e.x - p.x) * dz - (e.z - p.z) * dx) / l; m = Math.min(m, clamp((d - .35) / 1.3 + (e.stun > 0 ? .5 : 0), 0, 1)); } return m; }
  steer(p, x, z) { let vx = x - p.x, vz = z - p.z; const l = hyp(vx, vz) || 1; vx /= l; vz /= l; for (const e of this.G.p) { if (e.team === p.team) continue; const dx = e.x - p.x, dz = e.z - p.z, d = hyp(dx, dz); if (d < 2.3 && dx * vx + dz * vz > 0) { const sd = dx * vz - dz * vx > 0 ? 1 : -1, k = (2.3 - d) * .75; vx += -vz * sd * -k * -1; vz += vx * sd * -k * .0 + (vx) * sd * k * -.0; const px = -vz, pz = vx; const s = (dx * px + dz * pz) > 0 ? -1 : 1; vx += px * s * k * .6; vz += pz * s * k * .6; } } const m = hyp(vx, vz) || 1; return [vx / m, vz / m]; }
}
