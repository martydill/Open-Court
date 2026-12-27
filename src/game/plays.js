// Running the set plays in playbook.js: calling one, taking five men through it step by step, what the other side makes of it, and when the computer's coach uses one.
import { clamp, hyp } from '../math.js';
import { PLAYS, bookOf, fond, playOf } from './playbook.js';
import { tr } from '../i18n.js';
export { PLAYS, playOf };
const PAUSE = .9, HOLD = .85; // seconds the user has to press again for another play; how long a screen stands once the man has left
const NEAR = 1.5; // how close he has to be for the ball to go from hand to hand, in metres
const ENTRY = .8; // seconds he looks for a clean pass in to a big man before he throws a harder one
const LATE = 2.4, LOOK = 1.1; // with so many seconds left any shot will do; how long he looks only at the men the play is for when he comes off a screen
const TURN = .75; // seconds he gives each man a play may end with before he looks at the next as well
const RATE = { 'Motion offense': .62, 'Run and gun': .26, 'Balanced': .45 }; // how often a team runs one of these; .4 for the rest
const THROWN = { base: .8, side: .55 }, SURE = .85; // how often it has something ready for a throw-in near the basket, and how often for the last shot
const CALLS = 6; // how many the user's button goes through; the panel has them all
const others = l => l.length < 2 ? [l] : l.flatMap((q, i) => others(l.filter((_, j) => j !== i)).map(r => [q, ...r])); // every order they can come in
export const isThrow = kind => kind === 'base' || kind === 'side';
export const slot = kind => isThrow(kind) ? 'inb' : 'set'; // where in Coaching.calls a play of this kind is called
export class Plays {
  // cur: the play being run { t: team, play, side, thrown: it starts with a throw-in, men by part, i: which step, at: seconds into it, ball: who has it, place and path by part, wait: a step whose runs and screens come once the ball has gone round a screen }.
  //   screens: those that are being set { by, of, to, there: the place if it is fixed, still: he stands }; left: when the men they are for ran
  // got: who last had the ball from a play to shoot it, and when
  // known: how familiar each team's plays are to the other side. Every time makes one more so, and the rest a little less
  // asked: when the user last pressed the button. last: the play he ran last, by section. sheet: what his button goes through at the moment { kind, ids }. thought: the computer's coach has made up his mind for this trip
  constructor(G) { this.G = G; this.cur = null; this.asked = -9; this.last = {}; this.sheet = null; this.thought = false; this.side = -1; this.known = [{}, {}]; this.got = null; }
  // is he standing as a screen in a play?
  stands(p) { return !!this.cur && this.cur.screens.some(c => c.still && c.by === p); }
  running(t) { return this.cur && this.cur.t === t ? this.cur : null; }
  // it is called and hasn't been played out
  on(t) { return !!this.running(t) || !!this.G.coaching.calls[t].set; }
  // --------------------------------------------------------------- calling one
  // the throw-in team t has, or is about to have, in front of the basket it attacks: 'base' or 'side', or '' if there is none
  throwing(t) {
    const { G } = this, n = G.phase === 'dead' ? G.next : null, s = n ? n.t === t && !n.ft && !n.tip && n.s : G.phase === 'inb' && G.poss === t && G.inbounds.cur; return s ? this.near(t, s) : '';
  }
  near(t, s) { return !this.G.o.solo && s.z * this.G.dir(t) > 1 ? s.k : ''; }
  // which section of the book is called for now
  kind(t) { const { G } = this; return this.throwing(t) || (G.poss === t && G.tactics.last(t) ? 'last' : G.zone.on(1 - t) ? 'zone' : 'half'); }
  // how much team t would want each play of a section with h on the ball, as [play, weight], the best first. need: how many points the last shot has to bring, 0 for any
  weigh(t, kind, h, need = 0) {
    const { G } = this, team = G.T[t], named = G.coaching.named(t); return bookOf(team).filter(q => q.kind === kind).map(q => {
      const men = this.cast(q, h, named), w = men ? clamp(q.fits(men, G), 0, 2) * (fond(team, q) ? 1.3 : 1) / (1 + .5 * this.again(t, q.id)) : 0; return [q, w * (!need || !q.need ? 1 : need === q.need ? 2 : need === 3 ? .1 : .5)]; }).sort((a, b) => b[1] - a[1]);
  }
  // The user's button: the play he ran last in a moment like this, then those that suit the five on the floor best. During a play it calls it off
  press() {
    const { G } = this, c = G.coaching.calls[0]; if (G.o.solo) return; if (this.running(0)) { this.over(); G.say(tr('Play called off')); return; }
    const kind = this.kind(0), key = slot(kind), now = c[key]; if (!now || !this.sheet || this.sheet.kind !== kind || !this.sheet.ids.includes(now)) { const h = isThrow(kind) ? G.inbounds.thrower(0) : G.ball.own && G.ball.own.team === 0 ? G.ball.own : G.p[0]; this.sheet = { kind, ids: [...new Set([now, this.last[kind], ...this.weigh(0, kind, h, G.tactics.need(0)).map(([q]) => q.id)].filter(Boolean))].slice(0, CALLS) }; }
    const { ids } = this.sheet, id = now ? ids[ids.indexOf(now) + 1] || '' : ids[0]; this.asked = G.t; G.coaching.call(0, { [key]: id }); G.say(id ? tr(playOf(id).name) : tr('No play'));
  }
  // the men for a play that starts with h. named: whom the coach wants it for
  cast(play, h, named) {
    const { G } = this, men = { h }, left = G.team(h.team).filter(q => q !== h && !q.off); if (left.length < 4) return null;
    for (const k in play.cast) { const f = play.cast[k], q = k === 's' && left.includes(named) ? named : left.reduce((a, p) => f(p, G) > f(a, G) ? p : a); men[k] = q; left.splice(left.indexOf(q), 1); } men.rest = left; return men;
  }
  // Which side it goes to, unless that is given, and who of the rest stands where: whatever takes the least running
  begin(play, h, way) {
    const { G } = this, t = h.team, d = G.dir(t), men = this.cast(play, h, G.coaching.named(t)); if (!men) return false; const { rest } = men, go = play.steps[0].go, free = Object.keys(go).filter(k => !men[k]), thrown = isThrow(play.kind); delete men.rest;
    let best = null, least = Infinity; for (const side of way ? [way] : [1, -1]) for (const l of others(rest)) { const m = { ...men }; free.forEach((k, i) => { m[k] = l[i]; }); let c = 0; for (const k in go) c += hyp(go[k][0] * side - m[k].x * d, go[k][1] - G.out(m[k])); if (c < least) { least = c; best = { side, men: m }; } }
    this.cur = { t, play, thrown, ...best, i: -1, at: 0, ball: h, place: {}, path: {}, wait: null, screens: [], left: 0, reader: null }; const l = this.known[t]; for (const k in l) l[k] *= .85; l[play.id] = (l[play.id] || 0) + 1; for (const p of G.team(t)) { p.cut = null; p.drv = 0; } G.picks.clear(); G.post.seal = null; if (!t) this.last[play.kind] = play.id;
    this.enter(0); if (thrown) { delete this.cur.place.h; G.coaching.call(t, { inb: '' }); } G.emit('play', { t, id: play.id }); return true;
  }
  // A throw-in in front of the basket, at s: everybody is about to be put in his place for it. The user's team does what he called, if that is for this side of the floor
  throwIn(t, s, h) {
    const { G } = this, c = G.coaching.calls[t], kind = this.near(t, s); this.cur = null; if (!kind) return false; let q = playOf(c.inb); if (!q || q.kind !== kind) q = null;
    if (!q && G.coaching.bot(t)) { const need = G.tactics.need(t); if (!G.tactics.plan(t).keep && G.rnd() < (need ? SURE : THROWN[kind])) q = this.draw(this.weigh(t, kind, h, need)); } return !!q && this.begin(q, h, s.x * G.dir(t) < 0 ? -1 : 1);
  }
  // one of them by weight, or null if none is any good
  draw(l) { let r = this.G.rnd() * l.reduce((a, [, w]) => a + w, 0); const hit = l.find(([, w]) => w > 0 && (r -= w) < 0); return hit ? hit[0] : null; }
  // --------------------------------------------------------------- from step to step
  get now() { return this.cur.play.steps[this.cur.i]; }
  part(p) { const { men } = this.cur; return Object.keys(men).find(k => men[k] === p); }
  flip([x, o]) { return [x * this.cur.side, o]; }
  enter(i) {
    const { G, cur: P } = this, s = P.play.steps[i]; if (!s) { this.over(); return; } P.i = i; P.at = 0; P.wait = null; if (s.drive && !G.mine(P.ball)) { P.ball.drv = 1.7; this.over(); return; } for (const k in s.go) { P.place[k] = this.flip(s.go[k]); delete P.path[k]; }
    if (s.pick) this.callPick(s); else if (G.picks.cur && P.play.steps[i - 1]?.pick) G.picks.clear(); if (s.seal) { const [x] = P.place[s.seal]; G.post.seal = { by: P.men[s.seal], side: Math.sign(x) || P.side, t: 0, set: false }; } if (s.shot && !s.seal) this.read(P, s); if (s.pick) P.wait = s; else this.send(s);
    if (P.screens.length && !s.screen && !P.screens.some(c => s.run && s.run[this.part(c.of)] || s.hand && P.men[s.hand] === c.of)) this.release(P);
  }
  // the screen comes from the side that lets him go where he should
  callPick(s) {
    const { G, cur: P } = this, k = this.part(P.ball), [x, o] = P.place[k] || [P.ball.x * G.dir(P.t), G.out(P.ball)], [a, b] = this.flip(s.to), side = -o * (a - x) + x * (b - o) > 0 ? 1 : -1; P.place[k] = [a, b]; G.picks.call(P.ball, { by: P.men[s.pick], side, out: s.out && this.flip(s.out), roll: !s.out });
  }
  // the men who screen and those who run
  send(s) {
    const { G, cur: P } = this; if (s.screen) { P.screens = s.screen.map(([by, of, to, near, there]) => ({ by: P.men[by], of: P.men[of], to: this.flip(to), there: there ? this.flip(near) : null, still: false })); P.left = 0; }
    for (const k in s.run) { const l = P.path[k] = s.run[k].map(w => this.flip(w)); P.place[k] = l.at(-1); this.off(P, k, l); } if (s.hand) { P.path[s.hand] = []; this.off(P, s.hand, P.path[s.hand]); if (!P.path[s.hand].length) delete P.path[s.hand]; }
  }
  // off the screens, shoulder to shoulder
  off(P, k, l) { const mine = P.screens.filter(c => c.of === P.men[k]); if (!mine.length) return; P.left = this.G.t; if (l.length < 2) l.unshift(...mine.filter(c => c.still).map(c => this.round(P, c))); }
  over() { const { G, cur: P } = this; if (!P) return; this.cur = null; if (P.play.steps.some(s => s.seal) && G.post.seal && G.ball.st !== 'pass') G.post.seal = null; if (!P.thrown) G.coaching.call(P.t, { set: '' }); }
  step(dt) {
    const { G, cur: P } = this, b = G.ball, h = b.own; if (G.o.solo) return; if (G.poss !== this.side) { this.side = G.poss; this.thought = false; for (const l of this.known) for (const k in l) l[k] *= .97; } if (P) { this.follow(P, dt); return; }
    if (G.phase === 'inb') { this.late(); return; } if (G.phase !== 'live' || !h || h.team !== G.poss) return; const t = G.poss, c = G.coaching.calls[t]; if (G.coaching.bot(t)) this.choose(t, h); if (c.set && this.ready(h)) this.begin(playOf(c.set), h);
  }
  // the user has called something with the man already waiting to throw it in
  late() { const { G } = this, I = G.inbounds.cur, q = playOf(G.coaching.calls[0].inb); if (!q || !I || I.p.team || !I.ready || I.p.act || this.near(0, I) !== q.kind || G.t - this.asked < PAUSE || G.ball.own !== I.p) return; this.begin(q, I.p, I.x * G.dir(0) < 0 ? -1 : 1); I.t = Math.min(I.t, 1); }
  // is it time to start? The ball is in front of the defense, and he is free to play
  ready(h) { const { G } = this, b = G.ball, q = playOf(G.coaching.calls[h.team].set); return G.out(h) < 11 && G.out(h) > 3 && !h.act && !h.post && (h.holdT > .3 || G.mine(h)) && b.st !== 'act' && b.st !== 'pact' && G.tactics.left > (q && q.kind === 'last' ? 3 : 6) && (h.team > 0 || G.t - this.asked > PAUSE); }
  // while it is being run: has the ball gone where it should, and is everybody where he should be?
  follow(P, dt) {
    const { G } = this, b = G.ball, h = b.own, s = this.now, { men } = P; P.at += dt; if (G.phase !== 'live' && !(P.thrown && G.phase === 'inb')) { this.cur = null; if (G.phase === 'made') G.coaching.call(P.t, { set: '' }); return; } // after a whistle it starts again
    if (G.poss !== P.t || b.st === 'free' || b.st === 'act' || G.team(P.t).some(p => p.off)) { this.over(); return; } const d = G.dir(P.t); for (const k in P.path) { const l = P.path[k], p = men[k]; if (l.length > 1 && hyp(p.x * d - l[0][0], G.out(p) - l[0][1]) < .55) l.shift(); } if (P.screens.length && P.left && G.t - P.left > HOLD) this.release(P);
    if (h && h !== P.ball) { this.moved(P, h); return; } if (!h) return; if (G.mine(h) && G.dh(h) < this.close(P, h) || s.pick && P.at > .1 && !G.picks.cur || s.seal && !G.post.seal) { this.over(); return; } // he has seen something better, or the screen has come and gone
    if (P.wait && this.popped) { P.wait = null; this.send(s); } if (s.pick && !s.pass && this.popped && G.picks.cur.t > .35) { this.enter(P.i + 1); return; } const late = P.at > s.max * (G.mine(h) && s.pass && !s.or ? 1.8 : 1) || s.drive && P.at > 1.2;
    if (s.pass || s.hand || s.pick || s.drive) { if (late) { if (s.or) this.enter(P.i + 1); else this.over(); } return; } if (late || (s.screen ? P.screens.every(c => c.still) : s.wait.every(k => this.there(P, k)))) this.enter(P.i + 1);
  }
  // somebody else has the ball: a man the play wanted to have it, now or later on, or it is over
  moved(P, h) {
    const l = P.play.steps, i = l.findIndex((q, i) => i >= P.i && (q.hand && P.men[q.hand] === h || q.pass && q.pass.some(k => P.men[k] === h))); P.ball = h; if (i < 0) { this.over(); return; } if (l[i].shot && !l[i].or || h === P.men.s && !l[i + 1]) this.got = { p: h, t: this.G.t }; if (l[i].or && l[i].shot || !l[i + 1]) this.over(); else this.enter(i + 1);
  }
  // how near the basket the user's man may come before it counts as going there on his own
  close(P, h) { const w = P.place[this.part(h)]; return w ? Math.min(4.6, hyp(...w) - 1.2) : 4.6; }
  there(P, k, near = .8) { const { G } = this, p = P.men[k], [x, o] = P.place[k]; return hyp(p.x * G.dir(P.t) - x, G.out(p) - o) < near; }
  release(P) { const then = this.now && this.now.then; for (const k in then) { P.place[k] = this.flip(then[k]); delete P.path[k]; } P.screens = []; P.left = 0; }
  // --------------------------------------------------------------- the other side
  // The man guarding the helper may see what is coming and get there first, which leaves the helper open. Clever ones do more often, and all of them if they have seen it before
  read(P, s) { const { G } = this, by = P.men[s.pick] || P.screens.length && P.screens[0].by || P.men.b || P.ball, e = G.guard(by); P.reader = !G.zone.on(e.team) && !G.mine(e) && G.rnd() < clamp(.2 + (P.play.plain || 0) + (e.a.iq - 72) / 90 + .16 * this.again(P.t, P.play.id), .05, .9) ? e : null; }
  // how much they have seen of this play; 0 the first time
  again(t, id = this.running(t) && this.cur.play.id) { return Math.max(0, (this.known[t][id] || 0) - 1); }
  // where he goes then: in front of the man who runs, or up against the one who steps out
  guess(p) {
    const { G, cur: P } = this; if (!P || P.reader !== p || G.phase !== 'live' && G.phase !== 'inb') return null; const s = this.now, d = G.dir(P.t), k = s.pick || s.run && Object.keys(s.run)[0]; if (!k || s.pick && !this.popped) return null; const q = P.men[k], [a, o] = s.pick ? [q.x * d, G.out(q)] : P.place[k], w = { x: a * d, z: G.hoop(P.t) - o * d }, h = P.ball, to = o > 3 ? { x: 0, z: G.hoop(P.t) } : q, l = hyp(to.x - w.x, to.z - w.z) || 1;
    const x = w.x + (to.x - w.x) / l * .9, z = w.z + (to.z - w.z) / l * .9; return G.ai.go(p, x, z, { sprint: true, slow: .6, stop: .12, face: hyp(x - p.x, z - p.z) < 2 ? [h.x, h.z] : null });
  }
  // --------------------------------------------------------------- without the ball
  // where p goes, as something for AI.go, or null if he has no part in a play
  move(p) {
    const { G, cur: P } = this; if (!P || p.team !== P.t || G.phase !== 'live' && G.phase !== 'inb') return null; const k = this.part(p); if (!k) return null; const c = P.screens.find(c => c.by === p); if (c) return this.block(P, p, c);
    const d = G.dir(P.t), l = P.path[k]; if (this.now.hand === k && !(l && l.length)) return this.fetch(P, p); const w = l && l.length ? l[0] : P.place[k]; if (!w) return null; const x = w[0] * d, z = G.hoop(P.t) - w[1] * d, far = hyp(x - p.x, z - p.z); if (this.now.hand === k && far < .6) { delete P.path[k]; return this.fetch(P, p); }
    return G.ai.go(p, x, z, { sprint: l ? far > .8 : far > 2.2, slow: l ? l.length > 1 ? .1 : .7 : 1, stop: .2, face: l || far > 2.6 ? null : [G.ball.x, G.ball.z] });
  }
  // he comes by for the ball, on the side away from the basket, so that the man who hands it to him is in his defender's way
  fetch(P, p) { const { G } = this, h = P.ball, z = G.hoop(P.t), l = hyp(h.x, h.z - z) || 1; return G.ai.go(p, h.x + h.x / l * .8, h.z + (h.z - z) / l * .8, { sprint: true, slow: .3, stop: .1 }); }
  // he gets in the way of the man guarding the one he screens for, or goes to the place they agreed on, and stands there
  block(P, p, c) {
    const { G } = this, { of, to, there } = c, e = G.guard(of), stay = { x: 0, z: 0, face: [e.x, e.z], sprint: false }; if (c.still) return stay; const d = G.dir(P.t), hz = G.hoop(P.t), tx = to[0] * d - e.x, tz = hz - to[1] * d - e.z, l = hyp(tx, tz) || 1, x = there ? there[0] * d : e.x + tx / l * .74, z = there ? hz - there[1] * d : e.z + tz / l * .74, far = hyp(x - p.x, z - p.z);
    if (far < .3 || far < .6 && P.at > 1.1) { c.still = true; p.vx = p.vz = 0; return stay; } return G.ai.go(p, x, z, { sprint: far > 1.4, slow: .5, stop: .08, face: far < 2 ? [e.x, e.z] : null });
  }
  // the place next to a screen for the man who runs off it: on the side he comes from, away from his own man
  round(P, { by: b, of, to }) { const { G } = this, d = G.dir(P.t), bx = b.x * d, bo = G.out(b), ux = to[0] - bx, uo = to[1] - bo, l = hyp(ux, uo) || 1, s = (of.x * d - bx) * -uo + (G.out(of) - bo) * ux < 0 ? -1 : 1; return [bx - uo / l * s * .7, bo + ux / l * s * .7]; }
  // --------------------------------------------------------------- with the ball
  // whom the ball should go to next, once it is time
  next(t) {
    const P = this.running(t), s = P && this.now; if (!s) return null; if (s.hand) return P.men[s.hand]; if (!s.pass || s.pick && !this.popped || s.seal && !this.sealed) return null;
    const gone = s.pick ? this.G.picks.cur.t * 2 : P.at, l = s.pass.filter((k, i) => gone > i * TURN).map(k => P.men[k]).filter(q => q !== P.ball); return s.shot ? l.find(q => this.free(P.ball, q, s)) || l[0] || null : l.find(q => this.G.spacing.laneRisk(P.ball, q) < .35) || l[0] || null;
  }
  // the shot the play was for: he has just got it, and shouldn't wait for a better one
  meant(p) { const { got } = this; return !!got && got.p === p && this.G.t - got.t < 1.5; }
  // How much better than usual a shot has to be for p to take it before the play has come to the one it is for. At the end of a period nothing but that one will do, as long as there is time
  patience(p, left) { const P = this.running(p.team), s = P && this.now; return !s || P.ball !== p || s.pick || s.drive || this.meant(p) ? 0 : P.play.kind === 'last' && left > LATE ? 9 : s.shot ? .1 : .3; }
  // Does p look at q? Coming off a screen, he looks first at those the play is for
  sees(p, q) { const P = this.running(p.team), s = P && this.now; return !s || P.ball !== p || !s.pick || !this.popped || this.G.picks.cur.t > LOOK || !!s.pass && s.pass.includes(this.part(q)); }
  // the ball has gone round the screen, and whoever set it is on his way to the basket or out to the arc
  get popped() { const K = this.G.picks.cur; return !!K && (K.st === 'pop' || K.st === 'roll'); }
  get sealed() { const S = this.G.post.seal; return !!S && S.set; }
  // can p throw it to q now, and is it worth it? A long pass is in the air for a while, so there must be nobody near it
  free(p, q, s) {
    const { G, cur: P } = this, risk = G.spacing.laneRisk(p, q), op = G.spacing.openness(q), far = hyp(p.x - q.x, p.z - q.z); if (s.hand) return far < NEAR && hyp(p.vx, p.vz) < 2.5; if (G.lobs.open(p, q)) return true; if (!s.shot) return risk < .35 + P.at * .12 || this.entry(p, q); if (risk > (far > 8 ? .15 : s.pick ? .55 : .42)) return false; if (G.dh(q) < 3) return op > .85; const [x, o] = P.place[this.part(q)] || [q.x * G.dir(q.team), G.out(q)];
    return op > 1.05 && (s.pick && !(s.run && s.run[this.part(q)]) || hyp(q.x * G.dir(q.team) - x, G.out(q) - o) < 1.5);
  }
  // In to a man with his defender on his back: after a moment he throws it over or under the one who guards him, as long as nobody else is in the way
  entry(p, q) { const { G } = this; return this.cur.at > ENTRY && G.out(q) < 6 && this.there(this.cur, this.part(q), 1.5) && G.post.clear(p, q, G.guard(p)); }
  // The computer has the ball: undefined if the play leaves it to him, null after a pass, or where to go
  act(p) {
    const { G } = this, P = this.running(p.team), s = P && this.now; if (!s || P.ball !== p) return undefined; if (s.seal) { if (G.post.feed(p)) return null; const q = this.next(p.team); if (q && p.holdT > .3 && this.entry(p, q)) { G.passing.pass(p, q); return null; } } else if ((s.pass || s.hand) && p.holdT > .3 && P.at > .1) { const q = this.next(p.team); if (q && this.free(p, q, s)) { G.passing.pass(p, q); return null; } } if (s.pick) return undefined;
    const k = this.part(p), d = G.dir(p.team), [x, o] = P.place[k] || [p.x * d, G.out(p)]; p.pr = [x, o]; p.drv = 0; return G.ai.go(p, x * d, G.hoop(p.team) - o * d, { slow: 1.4, stop: .4, face: [0, G.hoop(p.team)], sprint: false });
  }
  // the man who throws it in: whom to, if it is time, or null to wait for them
  thrown(p) { const { G } = this, P = this.running(p.team), s = P && P.thrown && this.now; if (!s || P.ball !== p || !s.pass || P.at < .25) return null; const q = this.next(p.team); return q && this.free(p, q, s) ? q : null; }
  // --------------------------------------------------------------- for the user
  // where on the court he should go, if he isn't there yet: with the ball, or for a throw-in
  get spot() {
    const { G } = this, P = this.running(0); if (!P) return null; const c = G.ctrl, d = G.dir(0), at = w => ({ x: w[0] * d, z: G.hoop(0) - w[1] * d }), k = this.part(c); if (G.phase === 'inb') { if (!G.o.user || !k || !P.place[k] || this.there(P, k) && !(P.path[k] && P.path[k].length > 1)) return null; return at(P.path[k] && P.path[k].length ? P.path[k][0] : P.place[k]); }
    if (!G.mine(P.ball) || this.now.pick || this.now.shot || this.now.drive) return null; return P.place[k] && !this.there(P, k) ? at(P.place[k]) : null;
  }
  // what he should do now
  get hint() {
    const { G } = this, P = this.running(0); if (!P) return ''; const s = this.now; if (G.phase === 'inb') return G.o.user && this.spot ? tr('Run to the marked place') : s.screen && P.screens.some(c => c.of === G.ctrl) ? tr('Wait for the screen') : ''; if (!G.mine(P.ball) || P.ball.act || G.ball.own !== P.ball || s.pick && !G.picks.cur) return ''; if (s.drive) return tr('Take your man on');
    const q = this.next(0); if (q) return s.shot || s.hand ? this.free(P.ball, q, s) ? tr('Pass to {name} now', { name: q.name }) : tr('Look for {name}', { name: q.name }) : tr('Pass to {name}', { name: q.name }); return s.say ? tr(s.say) : (this.spot ? tr('Take the ball to the marked place') : tr('Wait for them to get there'));
  }
  // --------------------------------------------------------------- the computer's coach
  // once each time down the floor: run something? What suits the five best is likeliest, and against a zone something made for it. For the last shot he waits until it is time
  choose(t, h) {
    const { G } = this, c = G.coaching.calls[t], plan = G.tactics.plan(t), { left } = G.tactics; if (this.thought || c.set || G.out(h) > 10.5 || h.holdT < .3) return; if (G.tactics.last(t)) { if (plan.keep || !plan.hurry && left > plan.wait) return; this.thought = true; if (left > 3.5 && G.rnd() < SURE) this.use(t, this.weigh(t, 'last', h, G.tactics.need(t))); return; }
    if (c.play) return; this.thought = true; if (plan.keep || plan.hurry || plan.wait || left < 12 || G.offense.numbers(h) || G.rnd() >= (RATE[G.T[t].coach.style] ?? .4)) return; const half = this.weigh(t, 'half', h); this.use(t, G.zone.on(1 - t) ? [...this.weigh(t, 'zone', h), ...half.map(([q, w]) => [q, w * .06])] : half);
  }
  use(t, l) { const q = this.draw(l); if (q) this.G.coaching.call(t, { set: q.id }); }
}
