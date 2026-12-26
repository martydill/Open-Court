// Hot and cold hands: a man who keeps hitting shoots a little better and looks for his shot, and one who keeps missing shoots a little worse. It fades with time.
export const HOT = .8; // from here on he counts as hot, and from -HOT as cold
const MADE = [.42, .36, .20], MISS = [.28, .30, .20], BETTER = .08, WORSE = .05, FADE = 300; // threes, other jump shots and shots at the rim; what it does to a jump shot; seconds
const kind = s => s.pts === 3 ? 0 : s.d > 2.4 ? 1 : 2;
export class Heat {
  // by: how hot each man is, -1 to 1, by player key. last: the shot in the air
  constructor(G) { this.G = G; this.by = {}; this.last = null; }
  of(p) { return this.by[p.key] || 0; }
  // what it does to his chance of making a jump shot
  hand(p) { const v = this.of(p); return 1 + v * (v > 0 ? BETTER : WORSE); }
  made(p, s) { const was = this.of(p), v = this.by[p.key] = Math.min(1, Math.max(0, was) + MADE[kind(s)]); if (was < HOT && v >= HOT) this.G.emit('hot', { i: p.id, name: p.name }); }
  missed(p, s) { const v = this.of(p); this.by[p.key] = Math.max(-1, (v > 0 ? v * .35 : v) - MISS[kind(s)]); }
  // A shot is judged once: when it is over, or when there is another. One he was fouled on, that came too late or that counts because of goaltending says nothing about his hand
  judge(s) { if (!s || !s.by || s.ft || s.late || s.judged) return; s.judged = true; if (s.scored) { if (!s.given) this.made(s.by, s); } else if (!s.fouled) this.missed(s.by, s); }
  step(dt) {
    const { G } = this, s = G.ball.shot; if (G.o.solo) return; if (this.last !== s) this.judge(this.last); if (s && (s.done || s.scored)) this.judge(s); this.last = s;
    if (G.phase === 'live') { const k = Math.exp(-dt / FADE); for (const i in this.by) this.by[i] *= k; }
  }
  // a break between quarters
  cool() { for (const i in this.by) this.by[i] *= .5; }
}
