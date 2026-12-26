// What happens around the game when something happens in it: sounds, crowd noise, captions and replays.
import { hit, isOn } from '../audio.js';
import { $ } from '../dom.js';
import { playerOfTheGame, statLine } from '../broadcast/stars.js';
// one sound for each event, with how hard it is where that matters
const SOUND = { bounce: e => ['bounce', e.v], squeak: () => ['squeak'], land: e => [e.floor ? 'block' : 'step'], bump: e => e.v > 1.6 && ['step'], rim: e => ['rim', e.v], glass: () => ['glass'], hang: () => ['rim', 1.5], drop: () => ['rim', 3], catch: () => ['catch'], rebound: () => ['catch'], block: () => ['block'], whistle: () => ['whistle'], tick: () => ['tick'], buzzer: () => ['buzz'], dunk: () => ['dunk'], score: e => !e.dunk && !e.given && ['swish'], goaltend: () => ['block'], tip: () => ['block'], poke: () => ['block'], tap: () => ['block'], dive: () => ['squeak'], grab: () => ['catch'] };
export class Reactions {
  constructor(app) { this.app = app; this.hype = this.cheer = .1; this.clear(); } // hype: how loud the crowd is, 0 to 1, and cheer: where it is heading
  clear() { this.timers = []; this.runs = [0, 0]; } // runs: points in a row
  later(sec, fn) { this.timers.push([sec, fn]); }
  get waiting() { return this.timers.length > 0; }
  // one frame of the crowd calming down
  settle(dt) { this.cheer += ((this.app.demo ? .12 : .16) - this.cheer) * (1 - Math.exp(-dt * .42)); this.hype += (this.cheer - this.hype) * (1 - Math.exp(-dt * 3)); }
  due(dt) { const T = this.timers; for (let i = T.length - 1; i >= 0; i--) if ((T[i][0] -= dt) <= 0) T.splice(i, 1)[0][1](); }
  // go through what the game has reported since last time
  events() {
    const { G, demo, squad, host } = this.app; for (const e of G.ev) {
      for (const c of squad.coaches) c.event(e.n, e); squad.sideline.event(e.n, e); squad.officials.event(e.n, e); squad.press.event(e.n, e); if (e.n === 'sub') { squad.dressSoon(e.i); continue; } if (e.n === 'eject' && !demo) this.later(.1, () => this.app.graphics.strip(e.i < 5 ? 0 : 1, e.name, 'ejected', 3)); if ((e.n === 'dq' || e.n === 'trouble') && !demo) this.later(1.4, () => this.app.graphics.strip(e.i < 5 ? 0 : 1, e.name, e.n === 'dq' ? 'fouled out' : 'one foul left', 3)); if (e.n === 'hot' && !demo) this.later(2.4, () => this.app.graphics.strip(e.i < 5 ? 0 : 1, e.name, 'heating up')); if (demo && !isOn()) continue; const s = SOUND[e.n] && SOUND[e.n](e); if (s) hit(...s);
      if (e.n === 'dive') { if (G.p[e.by].team === host) this.cheer = Math.max(this.cheer, .6); } else if (e.n === 'block' || e.n === 'steal' || e.n === 'charge') { const home = G.p[e.by].team === host; this.cheer = e.n === 'block' ? home ? .9 : .2 : home ? .7 : .15; } else if (e.n === 'technical' || e.n === 'flagrant' || e.n === 'dq') this.cheer = G.p[e.i].team === host ? .2 : .8; else if (e.n === 'dunk') this.app.director.shake = 1; else if (e.n === 'mark') this.app.marks.add(e.x, e.z, e.ok); else if (e.n === 'end') this.ending(e.win); else if (e.n === 'score') this.basket(e);
    } G.ev.length = 0;
  }
  basket(e) { const { G, demo, host, replay } = this.app; if (!demo && !G.o.solo && e.by != null) this.caption(e); this.cheer = e.team === host ? ((e.dunk || e.pts === 3) && !e.given ? 1 : .75) : .12; replay.consider(e); }
  // the caption would cover the message that says why a basket counts after goaltending
  caption(e) {
    const { G, graphics, director, teams } = this.app, p = G.p[e.by], runs = this.runs, was = runs[e.team]; if (!e.ft && !e.given) { graphics.strip(e.team, G.msg && G.msg.k === 'big' ? G.msg.txt : `${p.name} scores`, `${G.bench.box[p.pl.key].pts} pts`); if (e.dunk || e.pts === 3) director.pushTo = e.dunk ? 1 : .7; }
    runs[1 - e.team] = 0; runs[e.team] += e.pts; if (was < 8 && runs[e.team] >= 8) this.later(2.5, () => graphics.strip(e.team, `${teams[e.team].nick} run`, `${this.runs[e.team]} straight`, 2.4));
  }
  // the player of the game, once any replay is over, then the results
  ending(win) {
    const { app } = this; this.cheer = win === app.host ? 1 : .1; if (!app.broadcast) { this.later(2.6, () => app.match.results()); return; }
    const star = () => { if (app.replay.busy || app.graphics.wiping) { this.later(.5, star); return; } const { team, line } = playerOfTheGame(app.G); this.later(5.2, () => app.match.results()); app.graphics.wipe(team, () => { app.finale = true; $('hud').classList.add('cine', 'fin'); if (line) app.graphics.lower(team, line.pl.num, `${line.pl.first} ${line.pl.name}`, `Player of the game. ${statLine(line)}`); }); }; this.later(1.3, star);
  }
}
