// The body of somebody on his feet who isn't playing, a referee or one of the staff: how he walks, what his arms do, and how he holds the ball. Plain maths, no three.js.
import { len, len2, sm } from '../math.js';
import { STANDS, into, places } from './idles.js';
const GRIP = [.142, .085], sign = i => i ? -1 : 1, unit = v => { const l = len(v); return v.map(a => a / l); }; // GRIP: from the wrist to the middle of a ball in the hand, out of the palm and along the fingers
// how much of a signal shows at time t of it
const shown = s => s.t < 0 ? 0 : sm(0, .22, s.t) * (1 - sm(s.len - .3, s.len, s.t));
/* Both hands, for rig.update. m: { x, z, yaw, pose, sig: { n, t, len, way } } as in referees.js; ball: where the ball in his hands is, or null; hip: 0 to 1, how far it is from both hands to one hip, his right;
   up: he holds an arm up for as long as this lasts; tool(c, i): where hand i goes if he has something to work with, c being the places of idles.js */
export function hands(rig, m, { ball = null, hip = 0, up = false, tool = null } = {}) {
  if (tool) { const at = places(rig, m, true); return [0, 1].map(i => { const h = tool(at, i); return h && { w: 1, rate: 16, ...h }; }); }
  const c = Math.cos(m.yaw), s = Math.sin(m.yaw), W = (l, y, f) => [m.x + c * l + s * f, y, m.z - s * l + c * f], dv = (l, y, f) => [c * l + s * f, y, -s * l + c * f], H = [null, null], g = m.sig, k = g ? shown(g) : 0, high = (i, w) => { H[i] = { p: W(sign(i) * .20, 1.93, .06), f: dv(sign(i) * .04, 1, .05), n: dv(0, -.05, 1), w, pole: [.7, -.2, -.1], rate: 11 }; };
  if (ball) {
    for (const i of [0, 1]) { const q = sign(i), lone = i ? 0 : hip, n = unit(dv(-q * (i ? 1 - hip * .1 : 1), .25 * (1 - hip) + .3 * hip * i, .05)), f = unit(dv(i ? -hip * -.15 : 0, .10 - .80 * hip * i, 1 - .3 * hip * i)); H[i] = { p: ball.map((v, j) => v - n[j] * GRIP[0] - f[j] * GRIP[1]), f, n, on: GRIP, w: 1 - lone, pole: [.6, -.5 + .3 * hip * i, -.35 - .4 * hip * i], rate: 14 }; } return H;
  }
  if (k > 0) {
    if (g.n === 'stop') high(1, k); else if (g.n === 'three') { high(0, k); high(1, k); }
    else if (g.n === 'held') for (const i of [0, 1]) H[i] = { p: W(sign(i) * .25, 1.36, .36), f: dv(-sign(i) * .1, .12, 1), n: dv(-sign(i), 0, -.1), w: k, pole: [.6, -.75, -.2], rate: 11 }; // both hands out in front of him with the thumbs up: a jump ball. His hands don't close, so no fists
    else if (g.n === 'feed') for (const i of [0, 1]) H[i] = { p: W(sign(i) * .15, 1.10, .50), f: dv(sign(i) * .15, -.25, 1), n: dv(sign(i) * .3, -1, -.2), w: k, pole: [.6, -.5, -.35], rate: 14 }; // his hands after the ball he has just bounced to the shooter
    else if (g.n === 'point') { const i = -s * g.way > 0 ? 0 : 1, a = W(sign(i) * .20, 1.42, .02), d = unit([-Math.sign(m.x) * .15, .03, g.way]); H[i] = { p: a.map((v, j) => v + d[j] * .53), f: d, n: [0, -1, 0], w: k, pole: [.5, -.6, -.1], rate: 10 }; }
    else if (g.n === 'timeout') { H[1] = { p: W(-.03, 1.18, .34), f: dv(0, 1, .06), n: dv(1, 0, 0), w: k, pole: [.8, -.5, -.2], rate: 10 }; H[0] = { p: W(.17, 1.395, .35), f: dv(-1, 0, .02), n: dv(0, -1, 0), w: k, pole: [.9, .1, -.1], rate: 10 }; }
    return H;
  }
  if (up) { high(1, 1); return H; } const P = m.pose, S = P && STANDS[P.n]; if (!S) return H; const at = places(rig, m); for (const i of [0, 1]) { const h = S.hand(at, i, P.side); if (!h) continue; const w = into(P, h.late); if (h.clear) { const d = at.dir(0, 0, h.clear * (1 - w)); h.p = h.p.map((v, j) => v + d[j]); } H[i] = { ...h, w, rate: 30 }; } return H;
}
// Everything rig.update needs. look: what he watches; stroll: how much of his walk is an amble, 0 to 1; gest: a captured gesture { clip, t, len }
export function pose(rig, m, dt, { look, stroll = 0, gest = null, ...more }) {
  const c = Math.cos(m.yaw), s = Math.sin(m.yaw), vf = s * m.vx + c * m.vz, vl = c * m.vx - s * m.vz, P = m.pose, S = P && STANDS[P.n], sp = len2(vf, vl), [wide, ahead, out] = S ? S.feet : [];
  const H = hands(rig, m, more); return rig.update({ x: m.x, z: m.z, yaw: m.yaw, vf, vl, mode: S && S.base || (m.i % 2 ? 'idle2' : 'idle'), base: S && sp < .3 ? { wide, stag: P.side ? -ahead : ahead, out } : null, gest, stroll, look, lookW: .9, round: S && S.round ? S.round * into(P) : 0, pitch: sp > 4.6 ? .08 : 0, hands: H, grip: H.map(h => h && h.fold ? h.fold * (h.w ?? 1) : 0) }, dt);
}
