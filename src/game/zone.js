// Zones: 2-3, 3-2, 1-3-1, 2-1-2 and the box-and-one. Each man guards a piece of the floor, which moves with the ball, and whoever is in it.
// Places are [across, out]: metres across the floor, as the team with the ball sees it, and metres out from the hoop.
import { clamp, hyp } from '../math.js';
import { clubWords, english, tr } from '../i18n.js';
// Where the five stand, from the point guard to the center, with the ball out front, on the right wing, and in the right corner. With the ball on the left it is all the other way round, and `other` says who changes parts with whom.
// odd: there is one man out front and not two, so the gaps are elsewhere
export const ZONES = [
  // two guards in front, the big men and the small forward along the baseline. It keeps them away from the basket and gives up threes
  { id: '', name: english('2-3'), top: [[-1.6, 6.3], [1.6, 6.3], [-4.2, 2.8], [4.2, 2.8], [0, 2.1]], wing: [[.5, 5.0], [4.6, 5.4], [-1.7, 2.4], [5.2, 2.0], [1.7, 1.8]], corner: [[.4, 4.5], [4.1, 4.0], [-.5, 1.9], [5.6, .9], [2.5, 1.0]], other: [1, 0, 3, 2, 4] },
  // three across the arc and two big men behind them. Good against shooters, thin near the basket
  { id: '32', name: english('3-2'), odd: true, top: [[0, 7.0], [-4.4, 5.6], [4.4, 5.6], [-2.6, 2.4], [2.6, 2.4]], wing: [[1.2, 5.6], [-1.8, 4.6], [5.4, 5.4], [-1.2, 2.0], [4.4, 1.9]], corner: [[1.0, 4.6], [-1.6, 3.6], [5.0, 3.8], [.4, 1.8], [5.6, .9]], other: [0, 2, 1, 4, 3] },
  // one in front, three across the middle, and the point guard running the baseline from corner to corner. Long arms in every passing lane, and two men at whoever has the ball in a corner
  { id: '131', name: english('1-3-1'), odd: true, top: [[0, 1.6], [-4.2, 4.6], [0, 7.2], [4.2, 4.6], [0, 4.0]], wing: [[3.6, 1.4], [-2.0, 2.6], [1.6, 6.2], [5.2, 5.0], [2.2, 3.6]], corner: [[6.0, .9], [-1.0, 2.0], [1.4, 4.6], [5.4, 3.0], [2.3, 1.6]], other: [0, 3, 2, 1, 4] },
  // like a 2-3 with the center at the free-throw line, against teams that play through the middle
  { id: '212', name: english('2-1-2'), top: [[-1.9, 6.4], [1.9, 6.4], [-3.3, 1.9], [3.3, 1.9], [0, 3.9]], wing: [[.3, 5.2], [4.7, 5.4], [-1.6, 1.9], [4.6, 1.7], [1.6, 3.5]], corner: [[.5, 4.7], [4.2, 3.9], [-.4, 1.8], [5.6, .9], [1.9, 2.4]], other: [1, 0, 3, 2, 4] },
  // four in a square, and one who follows their best man wherever he goes. The last of the five here is that one, whoever plays him: his place is by his man
  { id: 'box', name: english('Box-and-one'), chase: true, top: [[-1.8, 5.7], [1.8, 5.7], [-2.3, 2.1], [2.3, 2.1], [0, 6]], wing: [[.4, 4.9], [4.6, 5.2], [-.9, 2.0], [3.4, 1.9], [0, 6]], corner: [[.4, 4.2], [4.0, 3.9], [.2, 1.7], [5.5, .9], [0, 6]], other: [1, 0, 3, 2, 4] }
];
export const zoneOf = id => ZONES.find(z => z.id === id) || ZONES[0];
const REACH = 3, LEAN = .72; // how near his place an opponent has to be to count as in it, in metres; how far a man leaves it for him, 0 to 1
const POOR = 70; // a team whose shooters are below this from three on average is one to play it against
const INSIDE = 10, EVEN = 3; // how much better the big men have to score near the basket than the others shoot for a 2-1-2 to be best; with less than the second it is a 3-2
const HABIT = { 'Full-court pressure': '131', 'Run and gun': '131', 'Lockdown defense': '32', 'Pace and space': '32', 'Crash the glass': '212' }; // what a coach likes when nothing else speaks for one of them
const DENY = .12; // how far towards the ball the man who follows somebody in a box-and-one stands, 0 to 1
const mix2 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const ORDERS = (function all(l) { return l.length < 2 ? [l] : l.flatMap((x, i) => all(l.filter((_, j) => j !== i)).map(r => [x, ...r])); })([0, 1, 2, 3]); // every way to share out four men
// the five places for a ball at (a, o)
export function places(a, o, id = '') {
  const { top, wing, corner, other } = zoneOf(id), s = a < 0 ? -1 : 1, wide = clamp(Math.abs(a) / 6, 0, 1), low = wide * clamp((4.6 - o) / 3, 0, 1);
  return top.map((_, i) => { const k = s < 0 ? other[i] : i, [x, z] = mix2(mix2(s < 0 ? [-top[i][0], top[i][1]] : top[i], wing[k], wide), corner[k], low); return [x * s, z]; });
}
export class Zone {
  // ball: for each team, which of its men has the ball in his area. at: by player, where he should be, as [x, z] on the court. told: the zone of each team the user has been told about, or null
  // chaser: for each team, the key of the man who follows somebody in a box-and-one, and of whom he follows
  constructor(G) { this.G = G; this.ball = [0, 0]; this.at = []; this.told = [null, null]; this.chaser = [null, null]; }
  // has the coach of team t called for it?
  on(t) { return !this.G.o.solo && this.G.coaching.calls[t].guard === 'zone'; }
  shape(t) { return zoneOf(this.G.coaching.calls[t].shape); }
  odd(t) { return this.on(t) && !!this.shape(t).odd; }
  // Would it work for team t? It gives up threes to keep them away from the basket, so it depends on how well those on the floor shoot, and on how it has gone tonight
  suits(t) { const l = this.G.team(1 - t), sum = f => l.reduce((a, p) => a + f(p), 0); return sum(p => p.role < 4 ? p.a.three : 0) / 4 + (sum(p => p.st.tpm) - .35 * sum(p => p.st.tpa)) * 1.5 < POOR; }
  // Can team t leave everybody but q to four men? That takes a shooter to follow, and others who don't shoot
  alone(t, q) { const l = this.G.team(1 - t).filter(p => p !== q && p.role < 4); return l.reduce((s, p) => s + p.a.three, 0) / l.length < POOR - 3; }
  // which one the computer's coach goes to. hot: whom they have to stop, if there is somebody
  pick(t, hot) {
    const { G } = this, l = G.team(1 - t), mean = (f, k) => l.filter(f).reduce((a, p) => a + p.a[k], 0) / l.filter(f).length; if (hot && this.alone(t, hot)) return 'box';
    const more = mean(p => p.role > 2, 'fin') - mean(p => p.role < 3, 'three'); return more >= INSIDE ? '212' : more < EVEN ? '32' : HABIT[G.T[t].coach.style] || '';
  }
  // whom a box-and-one of team t is for
  follows(t) { const { G } = this, c = this.chaser[t]; return c && G.team(1 - t).find(q => q.key === c.of) || G.coaching.star(1 - t); }
  // Who takes which of the five places, by position. Everybody the one that goes with his own, but in a box-and-one the man who guards best follows their best one, as long as neither of them leaves the floor
  fill(t, Z) {
    const { G } = this, us = G.team(t); if (!Z.chase) { this.chaser[t] = null; return [0, 1, 2, 3, 4]; } const them = G.team(1 - t), c = this.chaser[t]; if (!c || !us.some(p => p.key === c.by) || !them.some(q => q.key === c.of)) { const q = G.coaching.star(1 - t), fit = p => p.a.def + p.a.spd * 2 - Math.abs(p.role - q.role) * 4 - (p.role > 3 ? 20 : 0); this.chaser[t] = { of: q.key, by: us.reduce((a, p) => fit(p) > fit(a) ? p : a).key }; }
    const i = us.findIndex(p => p.key === this.chaser[t].by); let k = 0; return us.map((_, j) => j === i ? 4 : k++);
  }
  // whose area the ball is in. He keeps it until it is clearly in another
  owner(a, o, was) {
    const s = a < 0 ? 0 : 1, more = i => i === was ? .8 : 0, d = hyp(a, o); if (d < 2.6 + more(4) && Math.abs(a) < 2.2 + more(4)) return 4; if (Math.abs(a) > 2.6 - more(2 + s) && o < 3.4 + more(2 + s)) return 2 + s; return was < 2 && Math.abs(a) < 1 ? was : s;
  }
  // the same for the other zones: whoever's place is nearest
  nearest(spots, a, o, was, not = -1) { let best = 0, least = Infinity; spots.forEach(([x, z], i) => { const c = hyp(x - a, z - o) - (i === was ? .8 : 0); if (i !== not && c < least) { least = c; best = i; } }); return best; }
  // while the other team has the ball: where everybody should be, and who is in whose area
  step() {
    const { G } = this, t = 1 - G.poss; if (!this.on(t)) { this.told[t] = this.chaser[t] = null; return; } if (!G.playing) return; const h = G.ball.own || G.ball.pass && G.ball.pass.to; if (!h || h.team === t) return; const o = 1 - t, d = G.dir(o), a = h.x * d, out = G.out(h), far = out > 10.5 || h.ob, Z = this.shape(t);
    if (G.o.user && t && this.told[t] !== Z.id && G.phase === 'live' && !far) { this.told[t] = Z.id; G.say(tr('{team} are in a zone: {shape}', { ...clubWords(G.T[t]), shape: tr(Z.name) })); }
    const us = G.team(t), them = G.team(o), fill = this.fill(t, Z), five = far ? places(0, 9, Z.id) : places(a, out, Z.id), spots = fill.map(k => five[k]), one = Z.chase ? fill.indexOf(4) : -1, star = one < 0 ? null : them.find(q => q.key === this.chaser[t].of);
    if (star && star !== h) { const l = G.dh(star) || 1, k = Math.max(0, l - 1.1) / l; spots[one] = star.ob ? [0, 6] : mix2([star.x * d * k, G.out(star) * k], [a, out], far ? 0 : DENY * clamp(hyp(star.x - h.x, star.z - h.z) / 4, 0, 1)); }
    const who = this.ball[t] = star === h ? one : Z.id ? this.nearest(spots, a, out, this.ball[t], one) : far ? (a < 0 ? 0 : 1) : this.owner(a, out, this.ball[t]), rest = [0, 1, 2, 3, 4].filter(i => i !== who), others = them.filter(q => q !== h), gap = (i, q) => hyp(spots[i][0] - q.x * d, spots[i][1] - G.out(q));
    let best = null, least = Infinity; for (const l of ORDERS) { let c = 0; for (let k = 0; k < 4; k++) c += Math.min(gap(rest[k], others[l[k]]), 6) - (G.mm[t][rest[k]] === others[l[k]].role ? .3 : 0) + (star && star !== h && rest[k] === one !== (others[l[k]] === star) ? 50 : 0); if (c < least) { least = c; best = l; } }
    const m = G.mm[t]; m[who] = h.role; rest.forEach((i, k) => { m[i] = others[best[k]].role; });
    us.forEach((p, i) => { let [x, z] = spots[i]; if (i === one && star !== h) { this.at[p.id] = { x: x * d, z: G.hoop(o) - z * d }; return; } if (i === who && !far) { const l = G.dh(h) || 1, k = Math.max(0, l - (l > 8.6 ? 1.9 : l > 6 ? 1.3 : 1)) / l; x = a * k; z = out * k; } else { const q = them[m[i]], n = clamp(1.6 - gap(i, q) / REACH, 0, 1) * LEAN, l = G.dh(q) || 1, k = Math.max(0, l - .9) / l; [x, z] = mix2([x, z], [q.x * d * k, G.out(q) * k], q.ob ? 0 : n); } this.at[p.id] = { x: x * d, z: G.hoop(o) - z * d }; });
  }
  // where p goes: to his place, quickly when the ball has moved
  play(p, h) { const { G } = this, w = this.at[p.id]; if (!w) return null; const far = hyp(w.x - p.x, w.z - p.z), b = G.ball; if (G.man(p) === h) this.poke(p, h); return G.ai.go(p, w.x, w.z, { sprint: far > 1.2, slow: .7, stop: .12, face: far < 4 ? [b.x, b.z] : null }); }
  // a hand at the ball now and then, less than a man who follows him everywhere
  poke(p, h) { const { G } = this, b = G.ball; if (b.st === 'drib' && !G.mine(p) && G.rnd() < .06 * G.dt * (p.team ? G.D.def : 1) * (h.cr ? 4 : 1) && hyp(p.x - b.x, p.z - b.z) < 1.1) G.defense.reach(p); }
  // --------------------------------------------------------------- playing against it
  // Where the four without the ball stand: in the gaps. One at the top, one on each wing or in the corner when the ball comes his way, one at the free-throw line, and the center along the baseline on the side of the ball
  gaps(p, h) {
    if (this.odd(1 - p.team)) return this.seams(p, h);
    const { G } = this, a = h.x * G.dir(p.team), o = G.out(h), s = a < -1 ? -1 : a > 1 ? 1 : p.x * G.dir(p.team) < 0 ? -1 : 1; if (p.role === 4) return [s * 3.1, .8]; if (p.role === 3) return h.role !== 4 && hyp(a, o - 4.9) < 2.4 ? [-s * 3.6, 3.2] : [clamp(a * .15, -1, 1), 4.9];
    if (p.role === 0) return Math.abs(a) < 3 && o > 6.5 ? [a < 0 ? 3.4 : -3.4, 7.4] : [clamp(a * .15, -1, 1), 8.0]; const side = p.role === 1 ? -1 : 1, near = hyp(side * 5.9 - a, 5.2 - o); return near < 3.2 ? o < 3 ? [side * 5.4, 5.6] : [side * 7.05, .6] : [side * 5.9, 5.2];
  }
  // Against one man out front it is two who stand there, on either side of him, with one in the corner on the side of the ball
  seams(p, h) {
    const { G } = this, a = h.x * G.dir(p.team), o = G.out(h), s = a < 0 ? -1 : 1, front = o > 6 && Math.abs(a) < 5; if (p.role === 4) return [(Math.abs(a) < 1 ? (p.x * G.dir(p.team) < 0 ? -1 : 1) : s) * 3.1, .8]; if (p.role === 3) return h.role !== 4 && hyp(a, o - 4.9) < 2.4 ? [-s * 3.6, 3.2] : [clamp(a * .15, -1, 1), 4.9];
    if (p.role === 0) return Math.abs(a) > 4 && o < 3.4 ? [s * 4.2, 7.0] : [-s * 3.0, 7.7]; const side = p.role === 1 ? -1 : 1; return side !== s ? [side * 5.9, h.role ? 4.6 : 5.0] : !front && o < 3 ? [side * 5.4, 5.6] : [side * 7.0, .7];
  }
}
