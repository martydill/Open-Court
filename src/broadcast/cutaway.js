// While the ball is dead, a look at the man of the moment: a free-throw shooter, or the leader at a break.
import { bestOnFloor } from './stars.js';
import { tr } from '../i18n.js';
import { clamp, hyp } from '../math.js';
const NEAR = 1.75, WIDE = .55, DRIFT = .16, ROOM = .5, HID = .3; // how far off the camera is, in metres; how far to one side of his face it starts, and how fast it comes round, in radians. ROOM: how close to its line of sight somebody else may stand; HID: for how many seconds somebody may be in the way before it cuts back
export class Cutaway {
  constructor(app) { this.app = app; this.shot = null; } // shot: who it shows and for how long already, from which angle, and for how long somebody has been in the way
  clear() { this.shot = null; }
  step(dt) {
    const { G, director, broadcast } = this.app; if (G.phase !== 'dead' || G.over || G.o.solo || !broadcast) { if (this.shot && this.shot.on) director.snap = true; this.shot = null; return; }
    if (!this.shot) this.shot = this.choose(G); const s = this.shot; if (!s.p) return; s.t += dt; if (s.t < .55 || G.pt < .03) return; const t = s.t - .55; if (!s.on) { const a = this.clearest(G, s.p, s.side); if (a === null) { s.p = null; return; } s.a = a; s.on = true; }
    s.hid = this.blocked(G, s.p, this.angle(s.a, t)) ? s.hid + dt : 0; if (s.hid > HID) { s.p = null; s.on = false; director.snap = true; return; } director.portrait(s.p, t, { a: s.a, w: -Math.sign(s.a) * DRIFT, r: NEAR, y: .02, d: -.10 });
  }
  angle(a, t) { return a - Math.sign(a) * DRIFT * t; }
  // where nobody stands before him, now or as the camera comes round: the side it would like, the other one, or from farther round. Null if somebody is in the way everywhere
  clearest(G, p, side) { return [WIDE, -WIDE, 2 * WIDE, -2 * WIDE].map(a => a * side).find(a => [0, .8, 1.6].every(t => !this.blocked(G, p, this.angle(a, t)))) ?? null; }
  blocked(G, p, a) { const R = NEAR * 1.25, dx = Math.sin(p.yaw + a) * R, dz = Math.cos(p.yaw + a) * R; return G.p.some(q => { if (q === p || q.off) return false; const x = q.x - p.x, z = q.z - p.z, k = clamp((x * dx + z * dz) / (R * R), 0, 1); return k > .1 && hyp(x - dx * k, z - dz * k) < ROOM; }); }
  choose(G) {
    const { graphics } = this.app, ft = G.next && G.next.ft, shot = { p: null, t: 0, on: false, a: 0, hid: 0, side: Math.random() < .5 ? -1 : 1 }; if (ft) { const p = shot.p = ft.p, q = G.bench.box[p.pl.key]; if (q.fta) graphics.strip(p.team, p.name, tr('{made} of {n} from the line', { made: q.ftm, n: q.fta }), 2.2); return shot; }
    const top = G.brk && bestOnFloor(G); if (top) { const [q, p] = top; shot.p = p; graphics.strip(p.team, p.name, tr('{pts} pts, {reb} reb', { pts: q.pts, reb: q.reb }), 2.6); } return shot;
  }
}
