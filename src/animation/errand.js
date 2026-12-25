// A man on the bench going from one place to sit to another: to the floor in front of the scorer's table when he is about to go in, and back to his chair when he comes off.
// Plain logic, no three.js. It only says where he is; render/sideline.js turns that into a pose.
import { ROW } from '../game/court.js';
import { clamp, hyp, sm, wrap } from '../math.js';
const LANE = ROW.x - .55, WIDE = .64, FRONT = .297; // LANE: where people walk, between the touchline and the feet of the bench. WIDE: the room they leave a man standing there. FRONT: from the middle of a seat to where he stands up, for a man of ordinary size
export const FLOOR = { h: -.035, x: ROW.x - .20, z: [.75, 1.65] }; // the places on the floor in front of the table, for each team
export const spot = (e, k) => ({ x: FLOOR.x, z: e * FLOOR.z[k], yaw: -Math.PI / 2, h: FLOOR.h, floor: true });
export const front = (seat, s = 1) => [seat.x + Math.sin(seat.yaw) * FRONT * s, seat.z + Math.cos(seat.yaw) * FRONT * s];
export class Errand {
  // from: the seat he gets up from, or else at: { x, z, yaw }, where he already stands. to: where he will sit. s: his size; stand: how far up he is already; pace: m/s
  constructor({ from = null, at = null, to, s = 1, stand = 0, pace = 1.7 }) {
    this.from = from; this.to = to; this.s = s; this.pace = pace; this.stand = from ? stand : 1; const [x, z] = from ? front(from, s) : [at.x, at.z]; this.me = { i: 0, x, z, yaw: from ? from.yaw : at.yaw, vx: 0, vz: 0, pose: null, sig: null };
    const end = front(to, s); this.way = [[LANE, z + Math.sign(end[1] - z) * Math.min(.5, Math.abs(end[1] - z))], [LANE, end[1] - Math.sign(end[1] - z) * Math.min(.4, Math.abs(end[1] - z))], end]; this.state = from ? 'rise' : 'walk';
  }
  get seat() { return this.state === 'rise' ? this.from : this.to; }
  get afoot() { return this.state === 'walk' || this.state === 'turn'; }
  get done() { return this.state === 'there'; }
  // a cut in the broadcast: he is there already
  finish() { this.state = 'there'; this.stand = 0; [this.me.x, this.me.z] = this.way[2]; this.me.yaw = this.to.yaw; this.me.vx = this.me.vz = 0; }
  // others: people standing or walking near the touchline; up: whether he should be on his feet once he is there
  step(dt, others = [], up = false) {
    const { me, to } = this; if (this.state === 'rise') { this.stand = Math.min(1, this.stand + dt / (this.from.floor ? .95 : .7)); if (this.stand >= 1) this.state = 'walk'; return; }
    if (this.state === 'sit' || this.state === 'there') { this.stand = clamp(this.stand + (up ? dt / .95 : -dt / (to.floor ? 1.5 : 1.15)), 0, 1); if (this.stand <= 0) this.state = 'there'; return; }
    if (this.state === 'turn') { me.vx *= Math.exp(-dt * 10); me.vz *= Math.exp(-dt * 10); const d = wrap(to.yaw - me.yaw); me.yaw = wrap(me.yaw + clamp(d, -4.5 * dt, 4.5 * dt)); [me.x, me.z] = [me.x + (this.way[2][0] - me.x) * (1 - Math.exp(-dt * 6)), me.z + (this.way[2][1] - me.z) * (1 - Math.exp(-dt * 6))]; if (Math.abs(d) < .03) this.state = 'sit'; return; }
    const last = this.way.at(-1), left = this.way.length - (this.n || 0), [gx, gz] = this.way[this.n || 0]; let x = gx; if (left > 1) for (const o of others) if (Math.abs(o.z - me.z) < 1.25 && Math.abs(o.x - x) < WIDE) x = o.x - WIDE; // round the coach on the side of the court, never through the feet of the bench
    const end = left === 1, dx = x - me.x, all = gz - me.z, dz = end ? all : clamp(all, -.9, .9), d = hyp(dx, dz); if (end ? d < .06 : Math.abs(all) < .22 && (Math.abs(dx) < .3 || left === 2)) { if (end) this.state = 'turn'; else this.n = (this.n || 0) + 1; return; }
    const off = Math.abs(wrap(Math.atan2(dx, dz) - me.yaw)), v = (end ? Math.min(this.pace, .25 + d * 2.6) : this.pace) * (1 - .8 * sm(.6, 1.7, off)), k = 1 - Math.exp(-dt * 7); me.vx += (dx / d * v - me.vx) * k; me.vz += (dz / d * v - me.vz) * k; me.x += me.vx * dt; me.z += me.vz * dt; const y = Math.atan2(dx, dz); me.yaw = wrap(me.yaw + clamp(wrap(y - me.yaw), -5 * dt, 5 * dt)); this.t = (this.t || 0) + dt; if (this.t > 15) { [me.x, me.z] = last; this.state = 'turn'; }
  }
}
