// Celebrations and taunts: who does one after a big play, which one, and where that puts his hands, his trunk and his eyes. What each looks like is in animation/celebrations.js.
// It only shows what has already happened and has dice of its own, so none of it changes a game. The user's own man does them too: they take nothing out of his hands, and end as soon as there is something to do.
import { clamp, dice, hyp, mix, sm } from '../math.js';
import { CT } from './court.js';
import { CELEBRATIONS, ON_RIM, OUT, along, choose, handOf, taste, trunk, within } from '../animation/celebrations.js';
import { places } from '../animation/idles.js';
const BOTH = [0, 1], sign = i => i ? -1 : 1, unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, square = (v, f) => { const d = v[0] * f[0] + v[1] * f[1] + v[2] * f[2]; return unit(v.map((q, k) => q - f[k] * d)); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const OFTEN = { block: .80, dunk: .62, three: .30, two: 0 }; // how often a man who shows as much as most does one, before anything that makes the moment bigger
const WAIT = { block: 3, dunk: 3, three: 1.8, two: 1.8 }; // seconds after the play until it is too late for one
const FAST = 5.2, STILL = .6; // metres a second: too fast for one that takes both arms, and slow enough to move his feet for it
const PULL = .36, GLASS = .381, TIPS = .165; // how far a chin-up lifts him, in metres; how far behind the middle of the ring the glass is; how far the pads of his fingers are from his wrist
const UPRIGHT = .35, flexes = D => !!(D.both || D.lead).tight; // a man who shows off his arms on the run straightens up for it, by so much in radians. Leaning into his run, he would turn his biceps to the front, and nobody would see how high they stand
export class Antics {
  // pick: a celebration to show whatever the moment, and rim the same for one on the rim. last: the latest by anybody. hits: who has slapped the glass since somebody last looked; it is no event of the game, which only shows it
  constructor(G) { this.G = G; this.r = dice(31); this.pick = null; this.rim = null; this.last = null; this.hits = []; this.tastes = new WeakMap(); }
  taste(p) { let t = this.tastes.get(p.pl); if (!t) this.tastes.set(p.pl, t = taste(p.pl)); return t; }
  // --------------------------------------------------------------- a big play
  // He has scored. What makes it bigger: a hot hand, a foul on top, a close game near its end, and the clock running out as it dropped
  scored(p, s) {
    const { G } = this, kind = s.dunk ? 'dunk' : s.pts === 3 ? 'three' : 'two', solo = G.o.solo; if (s.ft) return; const close = !solo && G.tactics.late && Math.abs(G.score[0] - G.score[1]) <= 6, more = solo ? (G.practice.stats.streak % 3 === 2 ? .3 : -.12) : (G.heat.of(p) > .55 ? .25 : 0) + (close ? .40 : 0) + (s.fouled ? .40 : 0) + (G.toGo <= 0 ? 1 : 0);
    this.roll(p, kind, more, G.guard(p));
  }
  blocked(p, of) { this.roll(p, 'block', 0, of); }
  roll(p, kind, more, of) { const { r } = this, { flash } = this.taste(p), u = r(); if (u < (OFTEN[kind] + more) * flash) this.start(p, kind, of); }
  // p.due: the play he is about to celebrate, when it was and how long he waits. He does it once he is back on his feet
  start(p, kind, of = null) { p.due = { kind, of, at: this.G.t, wait: .12 + .22 * this.r() }; }
  // show this one, now. lead: the hand that leads
  strike(p, k, lead = p.pl.left ? 0 : 1, of = null) { p.due = null; p.cel = { k, t: 0, at: this.G.t, len: CELEBRATIONS[k].len, lead, of }; }
  // --------------------------------------------------------------- frame by frame
  // Is there something he has to do instead? The ball, the man he guards, or anything his arms are needed for
  busy(f) {
    const { G } = this, { p, a, own, ball: b, near, def } = f; if (own || a || p.emo || p.off || p.stun > 0 || p.rt > 0 || p.cr || p.sp || p.reel || f.work || f.hold || f.take || f.screen || G.phase === 'ft' || G.phase === 'tip' || b.st === 'pass' && b.pass.to === p) return true;
    return G.phase === 'live' && !G.o.solo && (b.st === 'free' && !b.shot && near < 4 || def && near < 5.5);
  }
  // p.cel: the one he is doing: { k, t: seconds since he began, len, lead: the hand that leads, of: the man he did it to }. Returns what it asks of the rest of him, or nothing
  step(f, dt) {
    const { G } = this, { p } = f, d = p.due, busy = this.busy(f); let q = p.cel;
    if (q && G.t - q.at > .3) q = p.cel = null; // nobody was looking for a while
    if (d) { if (G.t - d.at > WAIT[d.kind]) p.due = null; else if (!busy && !q && (d.wait -= dt) <= 0 && (d.kind !== 'block' || G.phase !== 'live' || G.o.solo || G.ball.own && G.ball.own.team === p.team)) { const k = this.pick || choose(d.kind, this.taste(p).likes, this.last, this.r, f.sp > FAST - 1 ? 0 : G.phase === 'dead' || G.o.solo ? 1 : .35); /* he will have to run back in a moment, unless play has stopped */ this.last = k; this.strike(p, k, p.pl.left ? 0 : 1, d.of); q = p.cel; } }
    if (!q) return null; q.t += dt; q.at = G.t; if (f.own || f.a || p.emo || q.t >= q.len) { p.cel = null; return null; } if (busy || f.sp > FAST + .6 && !CELEBRATIONS[q.k].run) q.len = Math.min(q.len, q.t + OUT * .7); if (f.work || f.hold) return null; // what else he is doing shows at once, and this melts away under it
    const D = CELEBRATIONS[q.k], g = sign(q.lead), w = within(q), low = 1 - sm(.4, 1.8, f.sp), [twist, lean, bend, sink, bow, shrug] = trunk(D, q.t).map(v => v * w), h = D.head ? D.head(q.t) : [0, 0, 0];
    return { q, D, twist: twist * g, lean: flexes(D) ? lean - UPRIGHT * w * sm(1, 3, f.sp) : lean, bend: bend * g, sink: Math.max(0, sink) * low, bow: bow * low, shrug: Math.max(0, shrug), head: [h[0] * w, h[1] * g * w, h[2] * g * w], feet: f.sp < STILL && q.len - q.t > .2 ? { wide: D.feet[0], stag: D.feet[1] * g, out: .16 } : null };
  }
  // where his eyes go, in world space
  eyes({ p, W, c, s, cel: { q, D } }) {
    const g = sign(q.lead); if (D.look === 'foe' && q.of && !q.of.off) { const x = q.of.x - p.x, z = q.of.z - p.z, l = hyp(x, z); if (l > .4 && s * x + c * z > -.3 * l) return [q.of.x, 1.72 * q.of.s, q.of.z]; }
    if (D.look === 'arm') return p.rig.bone(q.lead ? 'R Forearm' : 'L Forearm', [0, 0, 0]).map((v, k) => k === 1 ? v + .12 : v); return D.look === 'crowd' ? W(g * 3.4, 3.3, 7) : D.look === 'up' ? W(0, 6.4, 7) : D.look === 'down' ? W(g * .5, 1.05 * p.s, 1.5) : W(0, 1.74 * p.s, 6);
  }
  hands(f) {
    const { p, W, dv, H, F, cel: { q, D } } = f, { rig } = p, S = p.s, x = rig.sx == null ? 0 : p.x - rig.sx, z = rig.sz == null ? 0 : p.z - rig.sz, moved = v => [v[0] + x, v[1], v[2] + z]; let body = null; const on = () => body ||= places(rig, p); // places on him are where they were a frame ago, and he may be running
    for (const i of BOTH) {
      const h = handOf(D, i, q.lead); if (!h) continue; const g = sign(i), [l, u, w, a, b, c, d, e, n] = along(h, q.t), his = h.at === 'arm' && flexes(D) /* a flex goes with his chest, which leans and turns as he runs. Upright over a chest that leans, his forearms would be turned further back than a shoulder lets them */, dir = h.at === 'face' ? on().turnHead : h.at === 'chest' || his ? on().turn : dv, v = unit(dir(g * a, b, c)), m = square(dir(g * d, e, n), v); let at;
      if (h.at === 'arm') { const k = S * rig.armL, o = moved(rig.shoulder(i)), t = dir(g * l * k, u * k, w * k); at = o.map((y, j) => y + t[j]); }
      else if (h.at === 'other') { const o = i ? 'L ' : 'R ', from = rig.bone(o + 'Forearm', [0, 0, 0]), to = rig.bone(o + 'Hand', [0, 0, 0]), t = dv(0, u * S, w * S); at = moved(from.map((y, j) => mix(y, to[j], l) + t[j])); }
      else at = moved(on()[h.at](g * l, u, w));
      const r = h.ring ? rig.L.ring[i] : h.tip ? [h.tip, 0, h.shape === 'point' ? rig.L.tip[i][2] : 0] : null; if (r) { const side = cross(v, m); at = at.map((y, j) => y - (v[j] * r[0] + m[j] * r[1] + side[j] * r[2]) * S); } // the forefinger is not in the middle of his hand
      const k = within(q, h.late) * (D.run && h === D.off ? 1 - sm(1.5, 3.5, f.sp) : 1); /* that arm swings as he runs */ H[i] = { p: at, f: v, n: m, w: k, pole: h.low ? h.low.map((y, j) => mix(y, h.pole[j], sm(-.12, .20, u))) : h.pole, rate: 30, tip: h.shape === 'point' ? k : 0, shape: h.shape, tight: (h.tight || 0) * k, up: h.at === 'arm' ? 1 : 0 }; if (his) { const o = H[i].pole, t = dir(g * o[0], o[1], o[2]), c = Math.cos(rig.yaw), s = Math.sin(rig.yaw); H[i].pole = [(c * t[0] - s * t[2]) * g, t[1], s * t[0] + c * t[2]]; } F[i] = h.shape === 'open' ? .8 * k : 0;
    }
  }
  // --------------------------------------------------------------- on the rim
  // Choose once as the ball goes through, before the other hand starts towards the rim.
  hanging(p, a) {
    if (a.rim !== undefined) return a.rim;
    const { flash, likes } = this.taste(p), fits = k => !a.back && (ON_RIM[k].two || !a.two) && (a.user || a.hang >= ON_RIM[k].least);
    const choices = Object.keys(ON_RIM).filter(fits), show = this.r() < .70 * flash;
    // Give even a player who prefers two hands a chance to ride out a one-handed finish.
    const weight = k => likes[k] + (ON_RIM[k].free ? 1 : 0);
    let pick = this.r() * choices.reduce((n, k) => n + weight(k), 0);
    const k = this.rim || (show && choices.find(k => (pick -= weight(k)) <= 0));
    return a.rim = k ? { k, t: 0 } : null;
  }
  // A hang begins at the catch. Wait a moment for a chin-up or slap in case the user lets go.
  onRim(p, a, dt) {
    const q = this.hanging(p, a); if (!q) return null;
    const D = ON_RIM[q.k], wait = a.user && !D.legs ? .22 : 0;
    if (a.hg > wait && !a.dropped || q.t > 0 && a.dropped) q.t += dt;
    const off = a.dropped ? 1 - sm(0, .24, a.dt) : 1, slap = D.slap(q.t);
    if (slap > .97 && !q.hit) { q.hit = true; this.hits.push(p.id); }
    const turn = D.turn ? D.turn(q.t) * off * (D.free && !a.hand ? -1 : 1) : 0;
    return { D, t: q.t, turn, up: D.up(q.t) * off, slap: slap * off };
  }
  lift(p, r) { return r ? r.up * PULL * p.s : 0; }
  // From its place on the ring to the glass and back again, out round the side of the ring. The pads of his fingers land first, because that is as far as an arm gets while the other holds him up
  slap({ p, dv, H, F }, i, { slap: k }) {
    const h = this.G.hoop(p.team), g = sign(i), sg = Math.sign(h), S = p.s, q = H[i], side = dv(g, 0, 0), v = unit([side[0] * .12, 1, sg * .80]), m = square([0, -.45, sg], v), glass = [side[0] * .40, CT.RIM - .02, h + sg * (GLASS - .012)], round = 4 * k * (1 - k), to = (a, b) => a.map((y, j) => mix(y, b[j], k));
    q.p = to(q.p, glass.map((y, j) => y - v[j] * TIPS * S)).map((y, j) => y + round * (j === 1 ? -.09 : side[j] * .07)); q.f = unit(to(q.f, v)); q.n = square(to(q.n, m), q.f); q.wrap *= 1 - sm(0, .10, k); if (k > .02) q.on = null; q.pole = to(q.pole, [.75, -.55, -.10]); q.rate = 30; F[i] = mix(F[i], 1, sm(0, .3, k));
  }
}
