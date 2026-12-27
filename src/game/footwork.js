// The steps between standing and running: which of them a man is in, and how far. The steps themselves are in animation/steps.js.
// It only watches how he moves and has dice of its own, and nothing in the game goes by what it says, so a game plays out the same without it.
import { clamp, dice, hyp, wrap } from '../math.js';
import { STEPS, stepName } from '../animation/steps.js';
const OFF = 2.4, SLOW = 1.2, SURE = .45; // a first step takes him off at this pace at least, from no more than that, and begins once he has gained this much: many a man only shifts a little. All in m/s
const LAG = .5, RUSH = 2.6; // how slowly and how fast a clip may go by to keep up with him
const SIDE = [.75, 2.3]; // a way to go counts as sideways between these, in radians from where he faces. Beyond the second he backs off, which nobody was captured doing
const SLIDE = 4; // and he only slides if that is no faster than this. To go faster he opens his hips and runs
const FAR = { shove: .65, swing: .9 }; // how badly his feet may be placed for a slide, see apart. If they are worse, his stride simply sets in
const RAN = 4.2, SETTLED = .38; // he settles in a way of his own if he came at this speed at least, and begins to this long after he put his foot down to stop
export class Footwork {
  constructor(G) { this.G = G; this.r = dice(977); }
  // f: the pose being built, see posing.js. Fills in f.step: { name, t, from, way, still }, or leaves it empty
  step(f, dt) {
    const { p, a, own, sp } = f, w = p.want, was = p.fw; p.fw = null; if (sp > 1.8) { p.vw = Math.atan2(p.vx, p.vz); p.vt = 0; } else p.vt = (p.vt ?? 9) + dt; if (a || !p.topv || !w || p.stun > 0 || p.emo || p.sp || p.bk || p.hs || p.cr || p.post || p.up || p.down || f.work || f.screen || own && f.ball.st !== 'drib') { p.low = sp; return; }
    const m = hyp(w.x, w.z), to = Math.atan2(w.x, w.z), going = !p.halts && m * p.topv > OFF; p.low = sp > (p.low ?? sp) + 2 ? sp : Math.min(p.low ?? sp, sp); // the slowest he has been since he last got going
    const q = was && (STEPS[was.k].out ? this.goes(was, p, sp, to) : sp < SLOW && !going) ? was : going ? this.start(f, to, m * p.topv) : this.stop(f); if (!q) return; const S = STEPS[q.k], c = this.G.L.clips[q.name];
    const from = q.t; q.s += sp * dt / (p.s * p.rig.leg); q.t = S.out ? clamp(this.G.L.along(q.name, q.s), q.t + LAG * dt, q.t + RUSH * dt) : q.t + dt; if (q.t >= (S.out ? S.out[0] : c.dur - .02)) { f.out = S.out && S.out[1]; return; }
    if (S.out && sp > .8) q.dir = Math.atan2(p.vx, p.vz); p.fw = q; f.step = { name: q.name, t: q.t, from, way: S.legs && !own ? clamp(wrap(q.dir - p.yaw), -1.9, 1.9) : 0, still: !S.out }; f.stop = 0; f.halt = null;
  }
  // He gets going: a slide if he guards somebody and goes sideways, otherwise the first steps of a run. Upright or out of a crouch, and with which foot first, goes by how he stands
  start(f, to, pace) {
    const { p, own, sp } = f; if (p.low > SLOW || sp < p.low + SURE || sp > p.low + SURE + 1.2 || Math.cos(Math.atan2(p.vx, p.vz) - to) < .7) return null; const rel = wrap(to - p.yaw), far = Math.abs(rel), slide = pace < SLIDE && p.want.face && !own && f.near < 7.5 && far > SIDE[0] && far < SIDE[1]; if (own ? far > .8 : !slide && p.want.face && far > SIDE[1] - .3) return null;
    if (slide) { const k = p.vw != null && Math.cos(p.vw - to) < -.3 && p.vt < .35 ? 'swing' : 'shove'; return this.apart(p, stepName(k, Math.sign(rel)), p.yaw) > FAR[k] ? null : this.begin(k, Math.sign(rel), to); } let best = null, low = Infinity; for (const k of ['go', 'low']) for (const side of [1, -1]) { const d = this.apart(p, stepName(k, side), to) + (k === (own || f.def ? 'go' : 'low') ? .08 : 0); if (d < low) { low = d; best = [k, side]; } } return this.begin(...best, to);
  }
  // How far his feet are from where a clip begins, with his hips turned the way he will go. The one that stays down longer counts for more: the other is about to move anyway
  apart(p, name, to) {
    const { L } = this.G, F = L.feet(name), D = L.clips[name].down, c = Math.cos(to), s = Math.sin(to), S = p.s, h = p.rig.bone('Pelvis', [0, 0, 0]); return [0, 1].reduce((sum, k) => { const v = p.rig.bone(k ? 'R Toe0' : 'L Toe0', [0, 0, 0]), x = (v[0] - h[0]) / S, z = (v[2] - h[2]) / S; return sum + hyp(c * x - s * z - F[k * 3], s * x + c * z - F[k * 3 + 2]) * clamp(D[k][0][0] > .1 ? .3 : D[k][0][1] * 4, .3, 1.4); }, 0);
  }
  // he has pulled up out of a run, and settles
  stop({ p, own, sp }) { const h = p.hl; return own || !h || h.t < SETTLED || h.t > SETTLED + .12 || h.from < RAN || sp > .3 ? null : this.begin(this.r() < .5 ? 'skid' : 'pull', this.r() < .5 ? 1 : -1, 0); }
  begin(k, side, dir) { const name = stepName(k, side); return { k, name, t: this.G.L.clips[name].ev.still, s: 0, dir }; }
  // whether he still does what the start was begun for
  goes(q, p, sp, to) { const rel = Math.abs(wrap(q.dir - p.yaw)); return !p.halts && Math.cos(to - q.dir) > 0 && (q.t < .2 || sp > .9) && (STEPS[q.k].legs || rel > SIDE[0] - .25 && rel < SIDE[1] + .25); }
}
