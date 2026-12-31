// What happens around the game when something happens in it: sounds, crowd noise, captions and replays.
import { hit, isOn } from '../audio.js';
import { CT } from '../game/court.js';
import { $ } from '../dom.js';
import { playerOfTheGame, statLine } from '../broadcast/stars.js';
import { clubWords, tr } from '../i18n.js';
// The sound of each event on the floor, and how hard it is, from 0 to 1. What the stands make of it is in atmosphere.js.
const SOUND = {
  bounce: e => ['bounce', Math.min(1, .12 + e.v * .125)], squeak: () => ['squeak', .45 + .55 * Math.random()], land: e => ['land', e.floor ? 1 : .75], bump: e => e.v > 1.6 && ['body', Math.min(1, e.v / 5)], rim: e => ['rim', Math.min(1, .2 + e.v * .13)], glass: () => ['glass', .8], hang: () => ['creak'], drop: () => ['spring', .8], catch: () => ['hands', .8], rebound: () => ['hands', 1], pass: () => ['hands', .35],
  block: () => ['swat', 1], tip: () => ['swat', .6], goaltend: () => ['swat', .8], steal: () => ['hands', .9], poke: () => ['swat', .55], tap: () => ['swat', .45], dive: () => ['squeak', 1], grab: () => ['hands', 1], whistle: () => ['whistle', 1], tick: () => ['tick'], buzzer: () => ['buzzer'], horn: () => ['horn'], dunk: () => ['dunk'], score: e => !e.dunk && !e.given && (e.clean || e.ft ? ['swish', 1] : ['cords', .9])
}, AT_HOOP = new Set(['rim', 'glass', 'hang', 'drop', 'dunk', 'score', 'goaltend']), NOWHERE = new Set(['whistle', 'tick', 'buzzer', 'horn']);
// where on the court it happened
const place = (e, { ball, p }) => NOWHERE.has(e.n) ? null : AT_HOOP.has(e.n) ? { x: 0, y: CT.RIM, z: ball.z < 0 ? -CT.HZ : CT.HZ } : e.z != null ? e : p[e.by] || ball;
// Signed by the side of the house. Use the same location as the sound, even with the mixer off.
const IMPACT = { block: .91, charge: .69, steal: .74, dive: .6, ankle: .78 };
export class Reactions {
  constructor(app) { this.app = app; this.hype = this.cheer = .1; this.clear(); } // hype: how loud the crowd is, 0 to 1, and cheer: where it is heading
  clear() { this.play = null; this.timers = []; this.runs = [0, 0]; } // runs: points in a row
  later(sec, fn) { this.timers.push([sec, fn]); }
  get waiting() { return this.timers.length > 0; }
  // one frame of the crowd calming down
  settle(dt) { if (this.play && (this.play.age += dt) > 4) this.play = null; this.cheer += ((this.app.demo ? .12 : .16) - this.cheer) * (1 - Math.exp(-dt * .42)); this.hype += (this.cheer - this.hype) * (1 - Math.exp(-dt * 3)); }
  due(dt) { const T = this.timers; for (let i = T.length - 1; i >= 0; i--) if ((T[i][0] -= dt) <= 0) T.splice(i, 1)[0][1](); }
  // go through what the game has reported since last time
  events() {
    const { G, demo, squad, host, rumble, replay } = this.app; for (const e of G.ev) {
      const score = e.n === 'score', strength = score ? e.ft ? .38 : e.dunk || e.pts === 3 || e.beat ? 1 : .78 : IMPACT[e.n];
      if (strength && !G.o.solo) {
        const { x, z } = place(e, G), home = (e.team ?? G.p[e.by].team) === host;
        this.play = { x, z, age: 0, strength: home ? strength : -strength, score };
      }
      for (const c of squad.coaches) c.event(e.n, e); squad.sideline.event(e.n, e); squad.officials.event(e.n, e); squad.press.event(e.n, e); if (!demo) rumble.event(e); if (e.n === 'sub') { squad.dressSoon(e.i); continue; } if (e.n === 'eject' && !demo) this.later(.1, () => this.app.graphics.strip(e.i < 5 ? 0 : 1, e.name, tr('ejected'), 3)); if ((e.n === 'dq' || e.n === 'trouble') && !demo) this.later(1.4, () => this.app.graphics.strip(e.i < 5 ? 0 : 1, e.name, e.n === 'dq' ? tr('fouled out') : tr('one foul left'), 3)); if (e.n === 'hot' && !demo) this.later(2.4, () => this.app.graphics.strip(e.i < 5 ? 0 : 1, e.name, tr('heating up'))); if (isOn()) { this.app.atmosphere.event(e); const s = SOUND[e.n] && SOUND[e.n](e); if (s) hit(s[0], s[1] ?? 1, place(e, G)); }
      if (e.n === 'dive') { if (G.p[e.by].team === host) this.cheer = Math.max(this.cheer, .6); } else if (e.n === 'block' || e.n === 'steal' || e.n === 'charge') { const home = G.p[e.by].team === host; this.cheer = e.n === 'block' ? home ? .9 : .2 : home ? .7 : .15; } else if (e.n === 'technical' || e.n === 'flagrant' || e.n === 'dq') this.cheer = G.p[e.i].team === host ? .2 : .8; else if (e.n === 'dunk') this.app.director.shake = 1; else if (e.n === 'mark') this.app.marks.add(e.x, e.z, e.ok); else if (e.n === 'end') this.ending(e.win); else if (e.n === 'score') this.basket(e); if (e.n !== 'score') replay.consider(e);
    } G.ev.length = 0; for (const by of G.antics.hits.splice(0)) if (isOn()) hit('glass', .7, place({ n: 'glass', by }, G)); // a palm on the backboard
  }
  basket(e) { const { G, demo, host, replay } = this.app; if (!demo && !G.o.solo && e.by != null) this.caption(e); this.cheer = e.team === host ? ((e.dunk || e.pts === 3) && !e.given ? 1 : .75) : .12; replay.consider(e); }
  // the caption would cover the message that says why a basket counts after goaltending
  caption(e) {
    const { G, graphics, director, teams } = this.app, p = G.p[e.by], runs = this.runs, was = runs[e.team]; if (!e.ft && !e.given) { graphics.strip(e.team, G.msg && G.msg.k === 'big' ? G.msg.txt : tr('{name} scores', { name: p.name }), tr('{n} pts', { n: G.bench.box[p.pl.key].pts })); if (e.dunk || e.pts === 3) director.pushTo = e.dunk ? 1 : .7; }
    runs[1 - e.team] = 0; runs[e.team] += e.pts; if (was < 8 && runs[e.team] >= 8) this.later(2.5, () => graphics.strip(e.team, tr('{team} run', clubWords(teams[e.team])), tr('{n} straight', { n: this.runs[e.team] }), 2.4));
  }
  // the player of the game, once any replay is over, then the results
  ending(win) {
    const { app } = this; this.cheer = win === app.host ? 1 : .1; if (!app.broadcast) { this.later(2.6, () => app.match.results()); return; }
    const star = () => { if (app.replay.busy || app.graphics.wiping) { this.later(.5, star); return; } const { team, line } = playerOfTheGame(app.G); this.later(5.2, () => app.match.results()); app.graphics.wipe(team, () => { app.finale = true; $('hud').classList.add('cine', 'fin'); if (line) app.graphics.lower(team, line.pl.num, `${line.pl.first} ${line.pl.name}`, tr('Player of the game. {line}', { line: statLine(line) })); }); }; this.later(1.3, star);
  }
}
