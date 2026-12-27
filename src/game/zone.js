// The 2-3 zone: two guards in front, the big men and the small forward along the baseline. Each guards a piece of the floor, which moves with the ball, and whoever is in it.
// Places are [across, out]: metres across the floor, as the team with the ball sees it, and metres out from the hoop.
import { clamp, hyp } from '../math.js';
import { clubWords, tr } from '../i18n.js';
// Where the five stand with the ball out front, on the right wing, and in the right corner. With the ball on the left it is all the other way round, and two of each pair change parts
const TOP = [[-1.6, 6.3], [1.6, 6.3], [-4.2, 2.8], [4.2, 2.8], [0, 2.1]], WING = [[.5, 5.0], [4.6, 5.4], [-1.7, 2.4], [5.2, 2.0], [1.7, 1.8]], CORNER = [[.4, 4.5], [4.1, 4.0], [-.5, 1.9], [5.6, .9], [2.5, 1.0]], OTHER = [1, 0, 3, 2, 4];
const REACH = 3, LEAN = .72; // how near his place an opponent has to be to count as in it, in metres; how far a man leaves it for him, 0 to 1
const POOR = 70; // a team whose shooters are below this from three on average is one to play it against
const mix2 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const ORDERS = (function all(l) { return l.length < 2 ? [l] : l.flatMap((x, i) => all(l.filter((_, j) => j !== i)).map(r => [x, ...r])); })([0, 1, 2, 3]); // every way to share out four men
// the five places for a ball at (a, o)
export function places(a, o) {
  const s = a < 0 ? -1 : 1, wide = clamp(Math.abs(a) / 6, 0, 1), low = wide * clamp((4.6 - o) / 3, 0, 1);
  return TOP.map((_, i) => { const k = s < 0 ? OTHER[i] : i, [x, z] = mix2(mix2(s < 0 ? [-TOP[i][0], TOP[i][1]] : TOP[i], WING[k], wide), CORNER[k], low); return [x * s, z]; });
}
export class Zone {
  // ball: for each team, which of its men has the ball in his area. at: by player, where he should be, as [x, z] on the court. told: the team the user has been told about
  constructor(G) { this.G = G; this.ball = [0, 0]; this.at = []; this.told = [false, false]; }
  // has the coach of team t called for it?
  on(t) { return !this.G.o.solo && this.G.coaching.calls[t].guard === 'zone'; }
  // Would it work for team t? It gives up threes to keep them away from the basket, so it depends on how well those on the floor shoot, and on how it has gone tonight
  suits(t) { const l = this.G.team(1 - t), sum = f => l.reduce((a, p) => a + f(p), 0); return sum(p => p.role < 4 ? p.a.three : 0) / 4 + (sum(p => p.st.tpm) - .35 * sum(p => p.st.tpa)) * 1.5 < POOR; }
  // whose area the ball is in. He keeps it until it is clearly in another
  owner(a, o, was) {
    const s = a < 0 ? 0 : 1, more = i => i === was ? .8 : 0, d = hyp(a, o); if (d < 2.6 + more(4) && Math.abs(a) < 2.2 + more(4)) return 4; if (Math.abs(a) > 2.6 - more(2 + s) && o < 3.4 + more(2 + s)) return 2 + s; return was < 2 && Math.abs(a) < 1 ? was : s;
  }
  // while the other team has the ball: where everybody should be, and who is in whose area
  step() {
    const { G } = this, t = 1 - G.poss; if (!this.on(t)) { this.told[t] = false; return; } if (!G.playing) return; const h = G.ball.own || G.ball.pass && G.ball.pass.to; if (!h || h.team === t) return; const o = 1 - t, d = G.dir(o), a = h.x * d, out = G.out(h), far = out > 10.5 || h.ob;
    if (G.o.user && t && !this.told[t] && G.phase === 'live' && !far) { this.told[t] = true; G.say(tr('{team} are in a zone', clubWords(G.T[t]))); }
    const spots = far ? places(0, 9) : places(a, out), us = G.team(t), them = G.team(o), who = this.ball[t] = far ? (a < 0 ? 0 : 1) : this.owner(a, out, this.ball[t]), rest = [0, 1, 2, 3, 4].filter(i => i !== who), others = them.filter(q => q !== h), gap = (i, q) => hyp(spots[i][0] - q.x * d, spots[i][1] - G.out(q));
    let best = null, least = Infinity; for (const l of ORDERS) { let c = 0; for (let k = 0; k < 4; k++) c += Math.min(gap(rest[k], others[l[k]]), 6) - (G.mm[t][rest[k]] === others[l[k]].role ? .3 : 0); if (c < least) { least = c; best = l; } }
    const m = G.mm[t]; m[who] = h.role; rest.forEach((i, k) => { m[i] = others[best[k]].role; });
    us.forEach((p, i) => { let [x, z] = spots[i]; if (i === who && !far) { const l = G.dh(h) || 1, k = Math.max(0, l - (l > 8.6 ? 1.9 : l > 6 ? 1.3 : 1)) / l; x = a * k; z = out * k; } else { const q = them[m[i]], n = clamp(1.6 - gap(i, q) / REACH, 0, 1) * LEAN, l = G.dh(q) || 1, k = Math.max(0, l - .9) / l; [x, z] = mix2([x, z], [q.x * d * k, G.out(q) * k], q.ob ? 0 : n); } this.at[p.id] = { x: x * d, z: G.hoop(o) - z * d }; });
  }
  // where p goes: to his place, quickly when the ball has moved
  play(p, h) { const { G } = this, w = this.at[p.id]; if (!w) return null; const far = hyp(w.x - p.x, w.z - p.z), b = G.ball; if (G.man(p) === h) this.poke(p, h); return G.ai.go(p, w.x, w.z, { sprint: far > 1.2, slow: .7, stop: .12, face: far < 4 ? [b.x, b.z] : null }); }
  // a hand at the ball now and then, less than a man who follows him everywhere
  poke(p, h) { const { G } = this, b = G.ball; if (b.st === 'drib' && !G.mine(p) && G.rnd() < .06 * G.dt * (p.team ? G.D.def : 1) * (h.cr ? 4 : 1) && hyp(p.x - b.x, p.z - b.z) < 1.1) G.defense.reach(p); }
  // --------------------------------------------------------------- playing against it
  // Where the four without the ball stand: in the gaps. One at the top, one on each wing or in the corner when the ball comes his way, one at the free-throw line, and the center along the baseline on the side of the ball
  gaps(p, h) {
    const { G } = this, a = h.x * G.dir(p.team), o = G.out(h), s = a < -1 ? -1 : a > 1 ? 1 : p.x * G.dir(p.team) < 0 ? -1 : 1; if (p.role === 4) return [s * 3.1, .8]; if (p.role === 3) return h.role !== 4 && hyp(a, o - 4.9) < 2.4 ? [-s * 3.6, 3.2] : [clamp(a * .15, -1, 1), 4.9];
    if (p.role === 0) return Math.abs(a) < 3 && o > 6.5 ? [a < 0 ? 3.4 : -3.4, 7.4] : [clamp(a * .15, -1, 1), 8.0]; const side = p.role === 1 ? -1 : 1, near = hyp(side * 5.9 - a, 5.2 - o); return near < 3.2 ? o < 3 ? [side * 5.4, 5.6] : [side * 7.05, .6] : [side * 5.9, 5.2];
  }
}
