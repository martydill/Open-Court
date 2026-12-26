// The drawn layups: where the ball and both hands are on the way up, and where he has to get to. What each looks like is in animation/layups.js.
import { clamp, sm, mix } from '../math.js';
import { liftAt } from './jumps.js';
import { curve } from '../animation/dunks.js';
import { MOVES } from '../animation/moves.js';
export class Finishing {
  constructor(G) { this.G = G; this.row = []; } // scratch space for a row of the captured jump
  // what there is to go by when he chooses one, see moves.js. app: how fast he is going at the hoop, near: metres to a defender
  situation(p, d, app, con, near) { const o = this.G.out(p); return { d, speed: app, con, near, side: Math.abs(Math.atan2(p.x, o)), fin: p.a.fin, jmp: p.a.jmp, big: p.role > 2 ? 1 : 0 }; }
  // --------------------------------------------------------------- the pose
  // how far he has turned out of the captured pose into the drawn one, in radians to his left
  turn(a) { const { D } = a, up = MOVES[a.kind].air[0]; return (curve(D.turn, a.t, 1) * (a.hand ? 1 : -1) - this.G.L.facing(a.clip, Math.min(a.t, a.land))) * sm(up - .12, up + .16, a.t); }
  // [left thigh, knee, right thigh, knee]
  legs(a) { const v = [1, 2, 3, 4].map(i => curve(a.D.legs, a.t, i)); return a.hand ? [v[2], v[3], v[0], v[1]] : v; }
  // his lean to one side, as a lean in world directions
  bend(p, a) { const { bend } = a.D; if (!bend) return [0, 0]; const k = curve(bend, a.t, 1) * (a.hand ? -1 : 1); return [Math.cos(p.yaw) * k, -Math.sin(p.yaw) * k]; }
  // --------------------------------------------------------------- the ball
  // The middle of his shoulders, which the drawn paths are measured from, with him at (x, z)
  shoulders(p, a, x, z, yaw) {
    const { L } = this.G, S = p.s, g = a.hand ? 1 : -1, B = L.shotRow(a.t, this.row, MOVES[a.kind].clip), t = yaw + this.turn(a), c = Math.cos(t), s = Math.sin(t), ln = Math.sin(curve(a.D.lean, a.t, 1)) * .5, [bx, bz] = this.bend(p, a); // the captured trunk, turned with him
    return [x + (c * B[0] * g + s * B[2]) * S + (Math.sin(yaw) * ln + bx * .5) * S, (p.rig.lift(B[3]) + B[1] - B[3]) * S + liftAt(a), z + (-s * B[0] * g + c * B[2]) * S + (Math.cos(yaw) * ln + bz * .5) * S];
  }
  // a place measured from the shoulders: l to his left, u up, f forward
  at(p, sh, yaw, l, u, f) { const S = p.s, c = Math.cos(yaw), s = Math.sin(yaw); return [sh[0] + (c * l + s * f) * S, sh[1] + u * S, sh[2] + (-s * l + c * f) * S]; }
  // where the ball is at this point of the path, or where the hand that threw it has gone since
  ball(p, a, x = p.x, z = p.z, yaw = p.yaw) { const K = a.D.ball, i = a.hand ? -1 : 1, sh = this.shoulders(p, a, x, z, yaw); return { sh, b: this.at(p, sh, yaw, curve(K, a.t, 1) * i, curve(K, a.t, 2), curve(K, a.t, 3)) }; }
  // from the captured path onto the drawn one
  carry(p, a, b) { const K = a.D.ball, q = this.ball(p, a), w = sm(Math.max(a.t0, K[0][0] - .12), Math.max(a.t0 + .12, K[0][0] + .04), a.t); a.sh = q.sh; b.x = mix(b.x, q.b[0], w); b.y = mix(b.y, q.b[1], w); b.z = mix(b.z, q.b[2], w); }
  // --------------------------------------------------------------- where he goes
  // which side of the hoop it leaves from: across it, or the side his hand is on unless he comes from well over on the other
  side(p, a) { const x = p.x >= 0 ? 1 : -1; if (a.D.across) return -x; return Math.abs(p.x) > 1 ? x : (a.hand ? -1 : 1) * this.G.dir(p.team); }
  // he ends up where his arm brings the ball to its place beside the hoop
  plan(p, a) {
    const { G } = this, h = G.hoop(p.team), dr = G.dir(p.team), [side, front] = a.D.aim, x = this.side(p, a) * side, z = h - dr * front, yaw = Math.atan2(x - p.x, z - p.z), { b } = this.ball(p, { ...a, t: a.rel }, 0, 0, yaw); Object.assign(a, { yaw, ea: yaw, ex: x - b[0], ez: z - b[2] });
  }
  // how much of the way he has gone. Evenly, unless his feet are set for part of it
  gone(a, t) { const { go } = a.D, q = clamp((t - a.t0) / (a.rel - a.t0), 0, 1); return go ? clamp(curve(go, t, 1), 0, 1) : q * (1.12 - .12 * q); }
}
