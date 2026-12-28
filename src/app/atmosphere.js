// What an arena adds to the sound of a game: cheers and groans, chants, boos, single voices, the organist, music in the stoppages, and the steps of the ten men. On the menu it plays the beats.
// It only listens to the game and has dice of its own, so a game plays out the same without it.
import * as audio from '../audio.js';
import { clamp } from '../math.js';
const SEATS = { x: 13, z: 19 }, AGAIN = 1.1; // where the voices come from, and seconds before the stands answer again, unless it matters more
const CHANT = { defense: [20, 5], letsgo: [21, 7], rhythm: [21, 7] }; // between which seconds of the shot clock each is heard
const ROUNDS = 2; // how many times each beat on the menu goes round before another comes
const RUN = 2.2; // metres a second: slower steps aren't heard
export class Atmosphere {
  // hush: how much of the crowd's noise is left. music and chant: what goes on now { name, h: how to stop it }. voice: how strong the last answer from the stands was, and how long ago
  constructor(app, sound = audio, r = Math.random) { this.app = app; this.sound = sound; this.r = r; this.music = this.chant = null; this.clear(); }
  clear() { this.end('music', .4); this.end('chant', .3); this.hush = 1; this.voice = { v: 0, t: 9 }; this.wait = 2; this.poss = null; this.plan = null; this.rest = 0; this.later = []; this.down = []; this.broke = false; }
  // nobody watches the practice gym, and the game behind the menu is only in the background
  get crowded() { const { app } = this; return !app.demo && !app.G.o.solo; }
  // 0 to 1: how much hangs on every shot
  tension(G = this.app.G) { return G.o.len > 1e8 ? 0 : clamp(1 - G.clock / Math.min(60, G.o.len / 3), 0, 1) * clamp(1.4 - Math.abs(G.score[0] - G.score[1]) / 9, 0, 1); }
  // --------------------------------------------------------------- what goes on for a while
  // start `name` in the place of whatever is on, or nothing. Asked again every frame, because it may not have been made yet, or the sound was off
  go(what, name, how) { const now = this[what]; if (now && now.name === name) return; this.end(what, what === 'music' ? .7 : .4); const h = name && this.sound.play(name, how); if (h) this[what] = { name, h }; }
  end(what, sec) { const now = this[what]; this[what] = null; if (now) now.h.stop(sec); }
  // --------------------------------------------------------------- the stands answer
  // sec: after a moment
  say(name, v = 1, sec = 0) { if (sec) { this.later.push([sec, name, v]); return; } const { voice } = this; if (voice.t < AGAIN && v <= voice.v) return; this.voice = { v, t: 0 }; this.sound.play(name, { v }); }
  event(e) {
    if (!this.crowded) return; const { app, r } = this, { G, host } = app, home = i => G.p[i].team === host, more = .25 * this.tension(G);
    if (e.n === 'score') { if (e.given) return; const big = e.dunk || e.pts === 3; if (e.team === host) { if (e.ft) this.say('yay', .5); else this.say(big ? 'cheer' : 'yay', Math.min(1, (big ? .8 : .7) + more)); } else if (e.dunk) this.say('ooh', .7); else if (!e.ft && r() < .45 + more * 2) this.say('groan', .5 + more * 2); }
    else if (e.n === 'block') { this.say('ooh', .85); if (home(e.by)) this.say('cheer', .75 + more, .3); }
    else if (e.n === 'steal') { if (home(e.by)) this.say('yay', .75); else if (r() < .4) this.say('groan', .5); }
    else if (e.n === 'fall') this.say('ooh', .5);
    else if (e.n === 'dive') this.say(home(e.by) ? 'yay' : 'ooh', .55);
    else if (e.n === 'ankle') this.say('ooh', .9);
    else if (e.n === 'rebound') { const s = G.p[e.by].team; if (!e.off && s !== host && r() < .2 + more * 2.4) this.say('groan', .35 + more * 2); }
    else if (e.n === 'charge') this.say(home(e.by) ? 'yay' : 'boo', .7);
    else if (e.n === 'whistle') { const p = G.fouls.pending; if (p ? p.p.team !== host : G.next && G.next.t !== host && r() < .5) if (r() < .6 + more) this.say('boo', .5 + more * 2, .35); }
    else if (e.n === 'technical' || e.n === 'flagrant' || e.n === 'dq' || e.n === 'eject') this.say(home(e.i) ? 'boo' : 'yay', .9, .2);
    else if (e.n === 'hot') { if (home(e.i)) this.say('yay', .6, .6); }
    else if (e.n === 'end') { const won = e.win === host; this.say(won ? 'cheer' : 'groan', 1.1); if (won) { this.say('cheer', 1, 2.2); this.say('yay', .9, 4.6); } }
  }
  // --------------------------------------------------------------- one frame
  // on: false while the game is paused
  step(dt, on = true) {
    const { app, crowded } = this, { G } = app, menu = app.mode === 'menu'; this.voice.t += dt; if (menu && this.music && this.music.h.turns >= ROUNDS) this.end('music', .3); this.go('music', menu ? 'beat' : on && crowded ? this.tune(G) : null, { v: 1, fade: .15 }); this.go('chant', on && crowded && app.mode === 'play' ? this.cry(G) : null, { v: .9, fade: .9 }); if (!on) return;
    for (let i = this.later.length - 1; i >= 0; i--) if ((this.later[i][0] -= dt) <= 0) { const [, name, v] = this.later.splice(i, 1)[0]; this.say(name, v); }
    const F = G.phase === 'ft' && G.freeThrows.cur, to = F && crowded && F.p.team === app.host ? .4 : 1; this.hush = menu ? 0 : this.hush + (to - this.hush) * (1 - Math.exp(-dt * 2.2)); // nobody is in the stands on the menu
    if (app.mode === 'play' && !app.replay.now) this.feet(G); if (!crowded) return;
    if (G.brk && !this.broke && app.mode === 'play') this.sound.play('riff', { v: 1 }); this.broke = G.brk; this.rest -= dt; if ((this.wait -= dt) <= 0) { this.wait = 1.5 + this.r() * 6 * (1.2 - app.reactions.hype); this.somebody(this.hush < .7 ? .35 : .25 + .75 * this.r()); }
  }
  somebody(v) { const a = this.r() * Math.PI * 2; this.sound.play('fan', { v, at: { x: Math.sin(a) * SEATS.x, y: 3, z: Math.cos(a) * SEATS.z } }); }
  // which music belongs to the moment
  tune(G) { const { app } = this; if (app.mode === 'intro') return 'anthem'; if (G.over) return G.score[app.host] > G.score[1 - app.host] ? 'victory' : null; return G.coaching.now != null && app.mode === 'play' ? 'track' : null; }
  // What they shout together. It is decided once, when a team gets the ball: more often when the game is close and late
  cry(G) {
    const { app, r } = this; if (G.phase !== 'live' || app.replay.now) { if (G.phase !== 'made' && G.phase !== 'inb') this.plan = null; return null; }
    if (G.poss !== this.poss) { this.poss = G.poss; const k = r(), more = this.tension(G); this.plan = this.rest > 0 ? null : G.poss !== app.host ? k < .36 + more * .5 ? 'defense' : null : k < .14 + more * .2 ? 'letsgo' : k < .26 + more * .2 ? 'rhythm' : k < .5 ? 'riff' : null; if (this.plan) this.rest = 12 * (1 - more); }
    if (this.plan === 'riff') { if (G.sc < 21) { this.plan = null; this.sound.play('riff', { v: .85 }); } return null; } const [from, to] = CHANT[this.plan] || [0, 0]; return this.plan && G.sc <= from && G.sc > to ? this.plan : null;
  }
  // a step is heard when a foot comes down, harder the faster he runs
  feet(G) { for (const p of G.p) { const F = p.rig.ft; if (p.off || !F) continue; const v = Math.hypot(p.vx, p.vz); for (let k = 0; k < 2; k++) { const i = p.id * 2 + k, on = F[k].on; if (on && !this.down[i] && v > RUN && !p.act) this.sound.play('step', { v: clamp(.12 + v * .085, 0, .8), at: p }); this.down[i] = on; } } }
}
