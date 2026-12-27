// The playbook: set plays for five men, and running them.
// A play is a cast and a list of steps. h has the ball at the start, s is the man it is for, b helps him, and x, y and z spread the floor.
// Places are [across, out]: metres across the floor and metres out from the hoop, for a play that goes to the right. To the left it is all the other way round.
import { clamp, hyp } from '../math.js';
import { english, tr } from '../i18n.js';
// cast: how well a man suits a part, asked in this order; the others take what is nearest. plain: how much easier it is to see coming than the rest. fits: how much a team likes the play with these men, for the computer's coach; 0 is not at all
// A step ends when the men in `wait` are where they should be, when the ball gets to the man it is for, or after `max` seconds. What it can hold:
//   go      where men move to, and stay until told otherwise       run     men who run for it, through one place after another
//   screen  who screens whose man, on his way where; near is about where, for the drawing          pick    who screens for the man with the ball; `to` is about where that lets him go, and the screener steps out to `out`
//   pass    whom to throw to, the first choice first. shot: only when he is free to shoot          seal    who asks for the ball near the hoop
export const PLAYS = [
  { id: 'pop', name: english('Pick and pop'), about: english('A big man who can shoot screens for the ball, then steps out for a three.'), fits: ({ s }) => (s.a.three - 68) / 8,
    cast: { s: p => p.a.three + (p.role > 2 ? 14 : 0) + p.role }, steps: [
      { go: { h: [.6, 8.2], s: [2.6, 6.0], x: [-6.6, 3.0], y: [6.95, .5], z: [-3.0, .7] }, wait: ['s'], max: 2.6, say: english('Wait for the screen') },
      { pick: 's', to: [3.8, 4.6], out: [-2.2, 7.35], pass: ['s'], shot: true, max: 6, say: english('Run your man into the screen') }] },
  { id: 'pin', name: english('Off a screen'), plain: .2, about: english('A shooter runs off a screen near the basket and out to the wing.'), fits: ({ s }) => (s.a.three - 72) / 7,
    cast: { s: p => p.a.three + p.a.spd * 2 - (p.role > 3 ? 12 : 0), b: p => p.role * 8 + p.s * 40 }, steps: [
      { go: { h: [-1.0, 8.1], s: [2.9, .9], b: [3.4, 4.6], x: [-6.95, .6], y: [-5.8, 5.2] }, wait: ['s', 'b'], max: 3.4 },
      { screen: ['b', 's', [5.4, 5.5]], near: [3.3, 2.7], max: 1.8, say: english('Wait for the screen') },
      { run: { s: [[5.4, 5.5]] }, pass: ['s'], shot: true, max: 2.8, then: { b: [2.9, .9] } }] },
  { id: 'give', name: english('Give and go'), about: english('Throw it in to a big man, cut past him, and get it back at the rim.'), fits: ({ h }) => .4 + (h.a.fin - 70) / 20,
    cast: { b: p => p.a.iq * .6 + p.a.han * .4 + (p.role > 2 ? 16 : 0) }, steps: [
      { go: { h: [5.6, 5.6], b: [1.0, 6.3], x: [-6.95, .6], y: [-5.8, 5.2], z: [6.95, .5] }, wait: ['b'], max: 2.8 },
      { pass: ['b'], max: 2.4 },
      { run: { h: [[2.6, 4.3], [.7, .8]] }, pass: ['h'], shot: true, max: 2.4 }] },
  { id: 'post', name: english('Post up'), about: english('Your strongest scorer holds his man off near the basket and gets the ball there.'), fits: ({ s }, G) => G.post.edge(s) * 6,
    cast: { s: (p, G) => G.post.edge(p) * 60 + p.leans.post * 8 }, steps: [
      { go: { h: [5.6, 5.7], s: [2.75, 2.4], x: [-5.8, 5.2], y: [-6.95, .6], z: [-.8, 8.0] }, seal: 's', pass: ['s'], max: 5.5 }] },
  { id: 'lob', name: english('Back-door lob'), plain: .42, about: english('A screen behind his man sends a high jumper to the rim for an alley-oop.'), fits: ({ s }) => s.a.dunk ? (s.a.jmp - 72) / 7 : 0,
    cast: { s: p => p.a.dunk ? p.a.jmp + p.a.fin * .3 : -99, b: p => p.role * 9 + p.a.three * .1 }, steps: [
      { go: { h: [-1.8, 8.0], s: [4.6, 6.8], b: [3.0, 3.4], x: [-6.95, .6], y: [-6.0, 4.8] }, wait: ['s', 'b'], max: 3.4 },
      { screen: ['b', 's', [.5, .6]], near: [3.5, 5.0], max: 1.8, say: english('Wait for the screen') },
      { run: { s: [[.5, .6]] }, pass: ['s', 'b'], shot: true, max: 2.4, then: { b: [4.2, 6.8] } }] },
  { id: 'gap', name: english('Beat the zone'), about: english('The ball goes to the wing and into the middle, then out to whoever a zone left alone.'), zone: true, fits: () => 1.5,
    cast: { s: p => p.a.three, y: p => p.a.three, b: p => p.a.iq + (p.role > 2 ? 10 : 0) }, steps: [
      { go: { h: [-.8, 8.0], x: [5.9, 5.3], s: [6.95, .6], b: [.2, 4.9], y: [-5.9, 5.2] }, wait: ['x', 'b', 's'], max: 3 },
      { pass: ['x'], max: 2.4 }, { pass: ['s', 'b'], max: 2.4 }, { pass: ['s', 'y', 'h'], shot: true, max: 2.4 }] }
];
export const playOf = id => PLAYS.find(p => p.id === id) || null;
const PAUSE = .9, HOLD = .85; // seconds the user has to press again for another play; how long a screen stands once the man has left
const RATE = { 'Motion offense': .62, 'Run and gun': .26, 'Balanced': .45 }; // how often a team runs one of these; .4 for the rest
const others = l => l.length < 2 ? [l] : l.flatMap((q, i) => others(l.filter((_, j) => j !== i)).map(r => [q, ...r])); // every order they can come in
export class Plays {
  // cur: the play being run { t: team, play, side, men by part, i: which step, at: seconds into it, ball: who has it, place and path by part, screen }. still: the man who is standing as a screen
  // got: who last had the ball from a play to shoot it, and when
  // known: how familiar each team's plays are to the other side. Every time makes one more so, and the rest a little less
  // asked: when the user last pressed the button. last: the play he ran last. thought: the computer's coach has made up his mind for this trip
  constructor(G) { this.G = G; this.cur = null; this.asked = -9; this.last = null; this.thought = false; this.side = -1; this.known = [{}, {}]; this.got = null; }
  get still() { return this.cur && this.cur.still || null; }
  running(t) { return this.cur && this.cur.t === t ? this.cur : null; }
  // it is called and hasn't been played out
  on(t) { return !!this.running(t) || !!this.G.coaching.calls[t].set; }
  // --------------------------------------------------------------- calling one
  // The user's button: the play he ran last, and with every press after that the next one. During a play it calls it off
  press() {
    const { G } = this, c = G.coaching.calls[0], ids = PLAYS.map(p => p.id); if (G.o.solo) return; if (this.running(0)) { this.over(); G.say(tr('Play called off')); return; }
    const from = ids.indexOf(this.last || ids[0]), i = c.set ? (ids.indexOf(c.set) + 1) % ids.length : from, id = c.set && i === from ? '' : ids[i]; this.asked = G.t; G.coaching.call(0, { set: id }); G.say(id ? tr(playOf(id).name) : tr('No play'));
  }
  // the men for a play that starts with h. named: whom the coach wants it for
  cast(play, h, named) {
    const { G } = this, men = { h }, left = G.team(h.team).filter(q => q !== h && !q.off); if (left.length < 4) return null;
    for (const k in play.cast) { const f = play.cast[k], q = k === 's' && left.includes(named) ? named : left.reduce((a, p) => f(p, G) > f(a, G) ? p : a); men[k] = q; left.splice(left.indexOf(q), 1); } men.rest = left; return men;
  }
  // Which side it goes to, and who of the rest stands where: whatever takes the least running
  begin(play, h) {
    const { G } = this, t = h.team, d = G.dir(t), men = this.cast(play, h, G.coaching.named(t)); if (!men) return false; const { rest } = men, go = play.steps[0].go, free = Object.keys(go).filter(k => !men[k]); delete men.rest;
    let best = null, least = Infinity; for (const side of [1, -1]) for (const l of others(rest)) { const m = { ...men }; free.forEach((k, i) => { m[k] = l[i]; }); let c = 0; for (const k in go) c += hyp(go[k][0] * side - m[k].x * d, go[k][1] - G.out(m[k])); if (c < least) { least = c; best = { side, men: m }; } }
    this.cur = { t, play, ...best, i: -1, at: 0, ball: h, place: {}, path: {}, screen: null, still: null, left: 0, reader: null }; const l = this.known[t]; for (const k in l) l[k] *= .85; l[play.id] = (l[play.id] || 0) + 1; for (const p of G.team(t)) { p.cut = null; p.drv = 0; } G.picks.clear(); G.post.seal = null; if (!t) this.last = play.id; this.enter(0); G.emit('play', { t, id: play.id }); return true;
  }
  // --------------------------------------------------------------- from step to step
  get now() { return this.cur.play.steps[this.cur.i]; }
  flip([x, o]) { return [x * this.cur.side, o]; }
  enter(i) {
    const { G, cur: P } = this, s = P.play.steps[i]; if (!s) { this.over(); return; } P.i = i; P.at = 0; for (const k in s.go) P.place[k] = this.flip(s.go[k]); if (s.pick) { P.place.h = this.flip(s.to); G.picks.call(P.ball, { by: P.men[s.pick], side: -P.side, out: this.flip(s.out) }); }
    if (s.seal) G.post.seal = { by: P.men[s.seal], side: P.side, t: 0, set: false }; if (s.screen) { const [by, of, to] = s.screen; P.screen = { by: P.men[by], of: P.men[of], to: this.flip(to) }; }
    if (s.shot && !s.seal) this.read(P, s); for (const k in s.run) { P.path[k] = s.run[k].map(w => this.flip(w)); P.place[k] = P.path[k].at(-1); if (P.still && P.screen.of === P.men[k]) { P.path[k].unshift(this.round(P)); P.left = G.t; } } // off the screen, shoulder to shoulder
  }
  over() { const { G, cur: P } = this; if (!P) return; this.cur = null; if (P.play.steps.some(s => s.seal) && G.post.seal && G.ball.st !== 'pass') G.post.seal = null; G.coaching.call(P.t, { set: '' }); }
  step(dt) {
    const { G, cur: P } = this, b = G.ball, h = b.own; if (G.o.solo) return; if (G.poss !== this.side) { this.side = G.poss; this.thought = false; for (const l of this.known) for (const k in l) l[k] *= .97; } if (P) { this.follow(P, dt); return; }
    if (G.phase !== 'live' || !h || h.team !== G.poss) return; const t = G.poss, c = G.coaching.calls[t]; if (G.coaching.bot(t)) this.choose(t, h); if (c.set && this.ready(h)) this.begin(playOf(c.set), h);
  }
  // is it time to start? The ball is in front of the defense, and he is free to play
  ready(h) { const { G } = this, b = G.ball; return G.out(h) < 11 && G.out(h) > 3 && !h.act && !h.post && (h.holdT > .3 || G.mine(h)) && b.st !== 'act' && b.st !== 'pact' && G.tactics.left > 6 && (h.team > 0 || G.t - this.asked > PAUSE); }
  // while it is being run: has the ball gone where it should, and is everybody where he should be?
  follow(P, dt) {
    const { G } = this, b = G.ball, h = b.own, s = this.now, { men } = P; P.at += dt; if (G.phase !== 'live') { this.cur = null; if (G.phase === 'made') G.coaching.call(P.t, { set: '' }); return; } // after a whistle it starts again
    if (G.poss !== P.t || b.st === 'free' || b.st === 'act' || G.team(P.t).some(p => p.off)) { this.over(); return; } if (P.still && P.left && G.t - P.left > HOLD) this.release(P);
    if (h && h !== P.ball) { const i = P.play.steps.findIndex((q, i) => i >= P.i && q.pass && q.pass.some(k => men[k] === h)); P.ball = h; if (i >= 0 && (P.play.steps[i].shot || h === men.s)) this.got = { p: h, t: G.t }; if (i < 0) this.over(); else this.enter(i + 1); return; } if (!h) return; if (G.mine(h) && G.dh(h) < 4.6 || s.pick && P.at > .1 && !G.picks.cur || s.seal && !G.post.seal) { this.over(); return; } // he has seen something better, or the screen has come and gone
    const late = P.at > s.max * (G.mine(h) && s.pass ? 1.8 : 1); if (s.pass) { if (late) this.over(); return; } if (late || (s.screen ? P.still : s.wait.every(k => this.there(P, k)))) this.enter(P.i + 1);
  }
  there(P, k) { const { G } = this, p = P.men[k], [x, o] = P.place[k]; return hyp(p.x * G.dir(P.t) - x, G.out(p) - o) < .8; }
  release(P) { const then = this.now && this.now.then; for (const k in then) P.place[k] = this.flip(then[k]); P.still = P.screen = null; P.left = 0; }
  // --------------------------------------------------------------- the other side
  // The man guarding the helper may see what is coming and get there first, which leaves the helper open. Clever ones do more often, and all of them if they have seen it before
  read(P, s) { const { G } = this, e = G.guard(P.men[s.pick || 'b'] || P.ball); P.reader = !G.zone.on(e.team) && !G.mine(e) && G.rnd() < clamp(.2 + (P.play.plain || 0) + (e.a.iq - 72) / 90 + .16 * this.again(P.t, P.play.id), .05, .9) ? e : null; }
  // how much they have seen of this play; 0 the first time
  again(t, id = this.running(t) && this.cur.play.id) { return Math.max(0, (this.known[t][id] || 0) - 1); }
  // where he goes then: in front of the man who runs, or up against the one who steps out
  guess(p) {
    const { G, cur: P } = this; if (!P || P.reader !== p || G.phase !== 'live') return null; const s = this.now, d = G.dir(P.t), k = s.run ? Object.keys(s.run)[0] : s.pick; if (!k || s.pick && !this.popped) return null; const q = P.men[k], [a, o] = s.pick ? [q.x * d, G.out(q)] : P.place[k], w = { x: a * d, z: G.hoop(P.t) - o * d }, h = P.ball, to = o > 3 ? { x: 0, z: G.hoop(P.t) } : q, l = hyp(to.x - w.x, to.z - w.z) || 1;
    const x = w.x + (to.x - w.x) / l * .9, z = w.z + (to.z - w.z) / l * .9; return G.ai.go(p, x, z, { sprint: true, slow: .6, stop: .12, face: hyp(x - p.x, z - p.z) < 2 ? [h.x, h.z] : null });
  }
  // --------------------------------------------------------------- without the ball
  // where p goes, as something for AI.go, or null if he has no part in a play
  move(p) {
    const { G, cur: P } = this; if (!P || p.team !== P.t || G.phase !== 'live') return null; const k = Object.keys(P.men).find(k => P.men[k] === p); if (!k) return null; if (P.screen && P.screen.by === p) return this.block(P, p);
    const d = G.dir(P.t), l = P.path[k]; if (l && l.length > 1 && hyp(p.x * d - l[0][0], G.out(p) - l[0][1]) < .55) l.shift(); const w = l ? l[0] : P.place[k]; if (!w) return null; const x = w[0] * d, z = G.hoop(P.t) - w[1] * d, far = hyp(x - p.x, z - p.z); return G.ai.go(p, x, z, { sprint: l ? far > .8 : far > 2.2, slow: l ? l.length > 1 ? .1 : .7 : 1, stop: .2, face: l || far > 2.6 ? null : [G.ball.x, G.ball.z] });
  }
  // he gets in the way of the man guarding the one he screens for, and stands there
  block(P, p) {
    const { G } = this, { of, to } = P.screen, e = G.guard(of), stay = { x: 0, z: 0, face: [e.x, e.z], sprint: false }; if (P.still) return stay; const d = G.dir(P.t), tx = to[0] * d - e.x, tz = G.hoop(P.t) - to[1] * d - e.z, l = hyp(tx, tz) || 1, x = e.x + tx / l * .74, z = e.z + tz / l * .74, far = hyp(x - p.x, z - p.z);
    if (far < .3 || far < .6 && P.at > 1.1) { P.still = p; p.vx = p.vz = 0; return stay; } return G.ai.go(p, x, z, { sprint: far > 1.4, slow: .5, stop: .08, face: far < 2 ? [e.x, e.z] : null });
  }
  // the place next to the screen for the man who runs off it: on the side he comes from, away from his own man
  round(P) { const { G } = this, d = G.dir(P.t), b = P.still, { of, to } = P.screen, bx = b.x * d, bo = G.out(b), ux = to[0] - bx, uo = to[1] - bo, l = hyp(ux, uo) || 1, s = (of.x * d - bx) * -uo + (G.out(of) - bo) * ux < 0 ? -1 : 1; return [bx - uo / l * s * .7, bo + ux / l * s * .7]; }
  // --------------------------------------------------------------- with the ball
  // whom the ball should go to next, once it is time
  next(t) { const P = this.running(t), s = P && this.now; if (!s || !s.pass || s.pick && !this.popped || s.seal && !this.sealed) return null; const l = s.pass.map(k => P.men[k]).filter(q => q !== P.ball); return s.shot ? l.find(q => this.free(P.ball, q, s)) || l[0] || null : l.find(q => this.G.spacing.laneRisk(P.ball, q) < .35) || l[0] || null; }
  // the shot the play was for: he has just got it, and shouldn't wait for a better one
  meant(p) { const { got } = this; return !!got && got.p === p && this.G.t - got.t < 1.5; }
  get popped() { const K = this.G.picks.cur; return !!K && K.st === 'pop'; }
  get sealed() { const S = this.G.post.seal; return !!S && S.set; }
  // can p throw it to q now, and is it worth it? A long pass is in the air for a while, so there must be nobody near it
  free(p, q, s) {
    const { G, cur: P } = this, risk = G.spacing.laneRisk(p, q), op = G.spacing.openness(q); if (G.lobs.open(p, q)) return true; if (!s.shot) return risk < .35 + P.at * .12; if (risk > (hyp(p.x - q.x, p.z - q.z) > 8 ? .15 : .42)) return false; if (G.dh(q) < 3) return op > .85; const [x, o] = P.place[Object.keys(P.men).find(k => P.men[k] === q)] || [q.x, G.out(q)];
    return op > 1.05 && (s.pick || hyp(q.x * G.dir(q.team) - x, G.out(q) - o) < 1.5);
  }
  // The computer has the ball: undefined if the play leaves it to him, null after a pass, or where to go
  act(p) {
    const { G } = this, P = this.running(p.team), s = P && this.now; if (!s || P.ball !== p) return undefined; if (s.seal) { if (G.post.feed(p)) return null; } else if (s.pass && p.holdT > .3 && P.at > .1) { const q = this.next(p.team); if (q && this.free(p, q, s)) { G.passing.pass(p, q); return null; } } if (s.pick) return undefined;
    const k = Object.keys(P.men).find(k => P.men[k] === p), d = G.dir(p.team), [x, o] = P.place[k] || [p.x * d, G.out(p)]; p.pr = [x, o]; p.drv = 0; return G.ai.go(p, x * d, G.hoop(p.team) - o * d, { slow: 1.4, stop: .4, face: [0, G.hoop(p.team)], sprint: false });
  }
  // --------------------------------------------------------------- for the user
  // where on the court he should take the ball, if he isn't there yet
  get spot() { const { G } = this, P = this.running(0); if (!P || !G.mine(P.ball) || this.now.pick || this.now.shot && P.play.id !== 'post') return null; const k = Object.keys(P.men).find(k => P.men[k] === P.ball), w = P.place[k]; return w && !this.there(P, k) ? { x: w[0] * G.dir(0), z: G.hoop(0) - w[1] * G.dir(0) } : null; }
  // what he should do now
  get hint() { const { G } = this, P = this.running(0); if (!P || !G.mine(P.ball) || P.ball.act || G.ball.own !== P.ball || this.now.pick && !G.picks.cur) return ''; const s = this.now, q = this.next(0); if (q) return s.shot ? this.free(P.ball, q, s) ? tr('Pass to {name} now', { name: q.name }) : tr('Look for {name}', { name: q.name }) : tr('Pass to {name}', { name: q.name }); return s.say ? tr(s.say) : (this.spot ? tr('Take the ball to the marked place') : tr('Wait for them to get there')); }
  // --------------------------------------------------------------- the computer's coach
  // once each time down the floor: run something? What suits the five best is likeliest, and against a zone something made for it
  choose(t, h) {
    const { G } = this, c = G.coaching.calls[t], plan = G.tactics.plan(t); if (this.thought || c.set || c.play || G.out(h) > 10.5 || h.holdT < .3) return; this.thought = true; if (plan.keep || plan.hurry || plan.wait || G.tactics.left < 12 || G.offense.numbers(h)) return;
    if (G.rnd() >= (RATE[G.T[t].coach.style] ?? .4)) return; const zone = G.zone.on(1 - t), l = PLAYS.map(q => { const men = this.cast(q, h); return !men || !zone && q.zone ? 0 : clamp(q.fits(men, G), 0, 2) * (zone ? q.zone ? 3 : .3 : 1); }), sum = l.reduce((a, w) => a + w, 0); let r = G.rnd() * sum; if (sum <= 0) return; const i = l.findIndex(w => (r -= w) < 0); if (i >= 0) G.coaching.call(t, { set: PLAYS[i].id });
  }
}
