// The people who work at the ends of the floor: photographers sitting behind the baseline, a man with a television camera in the corner, and two with mops who wipe the lane during timeouts and breaks.
// Plain logic, no three.js. Like the referees they only watch the game and have their own dice, so it plays out the same without them.
import { clamp, dice, hyp, wrap } from '../math.js';
import { CT, PRESS, ROW } from '../game/court.js';
const SPOTS = [-5.45, -3.45, 3.55, 5.65], FEW = [-4.4, 4.6]; // where the photographers sit, from the basket, and on a phone
export const SITS = PRESS.z + .47, CUSHION = .10; // how far from the middle of the court they sit, and how high
const TV = { x: -(ROW.x - .15), z: CT.Z + 1.05 }, HOME = { x: 1.28, z: 16.75 }, OUT = 15; // where the television man stands, and those with the mops, beside the base of the basket. OUT: they go straight out as far as this before they turn
const HURRY = 4, WIPE = 1.7, STRIP = [[1.1, 13.2], [1.1, 9.3], [1.75, 9.3], [1.75, 13.2]]; // m/s, m/s, and the way a mop goes: metres from the middle, and from half-way
export class Press {
  // men: { kind: 'photo', 'tv' or 'mop', e: which end, 1 or -1, x, z, yaw }. A photographer also has up: whether the camera is at his eye, pops: seconds until his flash goes off, and flash: how bright it is, 0 to 1; a man with a mop has busy: whether it is on the floor
  constructor(phone, seed = 31) {
    const r = this.r = dice(seed); this.men = []; for (const e of [1, -1]) {
      (phone ? FEW : SPOTS).forEach((x, i) => { const yaw = e > 0 ? Math.PI : 0; this.men.push({ kind: 'photo', i, e, x: x * e, z: e * SITS, yaw: wrap(yaw + Math.atan2(-x * e * -e, 9) * .45), turn: 0, up: false, wait: r() * 2, pops: [], flash: 0 }); });
      this.men.push({ kind: 'tv', i: 4, e, x: TV.x, z: e * TV.z, yaw: Math.atan2(-TV.x, -e * TV.z), vx: 0, vz: 0, pose: null });
      if (!phone) for (const s of [-1, 1]) this.men.push({ kind: 'mop', i: 5 + (s > 0), e, s, x: s * HOME.x, z: e * HOME.z, yaw: e > 0 ? Math.PI : 0, vx: 0, vz: 0, pose: null, busy: 0, at: -1 });
    } this.cut = true;
  }
  // at a dunk the photographers at that end fire their flashes, some of them twice
  event(n) { if (n === 'cut') this.cut = true; if (n === 'dunk') for (const m of this.men) if (m.kind === 'photo' && m.up) { m.pops.push(.02 + this.r() * .35); if (this.r() < .6) m.pops.push(.55 + this.r() * .5); } }
  // time to wipe the floor: a timeout or the break between two quarters
  static mopping(G) { return !G.over && G.phase === 'dead' && (G.coaching.now != null || !!G.brk); }
  step(G, dt) { const wipe = Press.mopping(G); for (const m of this.men) if (m.kind === 'photo') this.shoot(m, G, dt); else if (m.kind === 'tv') this.film(m, G, dt); else this.mop(m, G, dt, wipe); this.cut = false; }
  // the camera comes up when the ball is at his end, a little later for some than for others
  shoot(m, G, dt) {
    m.flash = m.flash < .02 ? 0 : m.flash * Math.exp(-dt * 20); m.pops = m.pops.map(t => t - dt).filter(t => { if (t > 0) return true; m.flash = 1; return false; });
    const b = G.ball, want = b.z * m.e > (m.up ? 1 : 3) && G.phase !== 'dead' && G.phase !== 'tip' && !G.over; if (want !== m.up) { if ((m.wait -= dt) < 0) { m.up = want; m.wait = .1 + this.r() * (want ? .8 : 2.5); } } else if (m.wait < .1) m.wait = .1 + this.r();
    const e = clamp(wrap(Math.atan2(b.x - m.x, b.z - m.z) - m.yaw) / .5, -1.3, 1.3); m.turn += (e - m.turn) * (1 - Math.exp(-dt * 3.2));
  }
  film(m, G, dt) { const b = G.ball, e = wrap(Math.atan2(b.x * .8 - m.x, b.z - m.z) - m.yaw), v = (m.spin || 0) + (clamp(e * 3.2, -1.6, 1.6) - (m.spin || 0)) * (1 - Math.exp(-dt * 5)); m.spin = v; m.yaw = wrap(m.yaw + v * dt); }
  mop(m, G, dt, wipe) {
    const home = [m.s * HOME.x, m.e * HOME.z]; if (this.cut && !wipe) { [m.x, m.z] = home; m.vx = m.vz = m.busy = 0; m.at = -1; m.yaw = m.e > 0 ? Math.PI : 0; return; }
    if (wipe && m.at < 0) m.at = 0; if (!wipe && m.at >= 0) m.at = -1; const inside = Math.abs(m.z) < OUT, way = m.at >= 0 ? STRIP[m.at % 4] : null; let to; // round and round the strip, and back the way he came
    if (way) to = [m.s * way[0], m.e * way[1]]; else to = inside ? [m.s * HOME.x, m.e * (OUT + .1)] : home;
    const dx = to[0] - m.x, dz = to[1] - m.z, l = hyp(dx, dz), wet = m.at > 0; if (way && l < .25) m.at++; const far = !way && !inside ? Math.min(HURRY, l * 3) : wet ? WIPE : HURRY, go = l > .04; let vx = go ? dx / l * far : 0, vz = go ? dz / l * far : 0;
    for (const p of G.p) { if (p.off) continue; const ex = m.x - p.x, ez = m.z - p.z, e = hyp(ex, ez) || 1; if (e < 1.1) { const k = 3 * (1.1 - e); vx += ex / e * k; vz += ez / e * k; } }
    const k = 1 - Math.exp(-dt * 7); m.vx += (vx - m.vx) * k; m.vz += (vz - m.vz) * k; m.x += m.vx * dt; m.z += m.vz * dt; m.busy += ((wet ? 1 : 0) - m.busy) * (1 - Math.exp(-dt * 7)); const sp = hyp(m.vx, m.vz), face = sp > .4 ? Math.atan2(m.vx, m.vz) : m.e > 0 ? Math.PI : 0; m.yaw = wrap(m.yaw + clamp(wrap(face - m.yaw), -7 * dt, 7 * dt));
  }
}
// where a man with a mop has his hands: carrying it upright at his side, or pushing it along the floor. k: 0 to 1, how far he is into pushing
export const mopHands = k => (c, i) => { if (i && k < 1) { const u = c.at(-.30, 1.16, .20), v = c.at(-.04, 1.22, .23); return { p: u.map((a, j) => a + (v[j] - a) * k), f: c.dir(.35 * k, .10, 1), n: c.dir(1, 0, -.35 * k), pole: [.7, -.6, -.4], fold: .8 }; } if (i) return { p: c.at(-.04, 1.22, .23), f: c.dir(.35, .10, 1), n: c.dir(1, 0, -.35), pole: [.7, -.6, -.4], fold: .8 }; return k < .05 ? null : { p: c.at(.07, 1.00, .30), f: c.dir(-.45, -.1, .9), n: c.dir(-.9, 0, -.45), pole: [.7, -.6, -.3], fold: .8, w: k }; };
// and one with a camera on his right shoulder: a hand at the front of it and the other on the lens
export const filmHands = (c, i) => i ? { p: c.at(-.285, 1.60, .20), f: c.dir(.04, .08, 1), n: c.dir(1, 0, -.04), pole: [.75, -.65, .1], fold: .7 } : { p: c.at(-.10, 1.50, .24), f: c.dir(-.35, .10, .93), n: c.dir(-.10, .98, -.05), pole: [.60, -.75, .1], fold: .45 };
