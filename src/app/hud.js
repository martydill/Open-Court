// The score, clock, buttons and meters over the picture, and the scoreboards in the building.
import { $, calm } from '../dom.js';
import { hit } from '../audio.js';
import { clamp } from '../math.js';
import { HOT } from '../game/heat.js';
import { clubWords, english, tr } from '../i18n.js';
import { nameOf, using } from './guide.js';
const NAMES = ['bad', 'ok', 'good'], percent = (m, a) => a ? Math.round(m / a * 100) + '%' : '0%'; // how well a shot was timed
export const clockText = s => s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : s >= 10 ? '0:' + Math.floor(s) : s.toFixed(1);
export class Hud {
  constructor(app) { this.app = app; this.board = ''; this.tick = 0; this.mate = null; this.words = []; this.reset(); } // words: what stands on the three big buttons. board: what the building's clock shows. mate: the man a pass would find.
  reset() { this.shown = {}; } // shown: what is on the page already, so it is only touched when something changes
  resetBoard() { this.board = ''; }
  put(id, v) { if (this.changed(id, v)) $(id).textContent = v; }
  changed(k, v) { if (this.shown[k] === v) return false; this.shown[k] = v; return true; }
  update() {
    const { G, demo, playing, shift } = this.app, vis = playing && !shift.out, solo = !!G.o.solo, c = G.ctrl, own = G.ball.own === c; if (solo) this.practice(G.practice.stats); else this.scoreboard(G); if (demo) return;
    this.score(G); this.message(G.msg); this.buttons(G, c, own, solo); this.energy(G, c, vis); this.app.markers.over(c, vis && !own && !solo, this.app.time); this.passTarget(G, vis && own && (!c.act || G.fakes.canPass(c) || G.scramble.down(c)) && !solo && G.phase !== 'ft', vis && !solo && G.poss === 1 && G.phase === 'live' && !!(G.ball.own || G.ball.pass)); this.put('ib', playing && shift.out ? shift.gone ? tr('You are out of the game. Press {shoot} to go to the end', this.names()) : tr('You are on the bench. Press {shoot} to go to your next turn', this.names()) : this.hint(G, vis)); this.meter(G.controls.meter, c, vis); this.verdict(G.controls.meter);
  }
  // --------------------------------------------------------------- score and clock
  practice(R) { const { arena } = this.app.stage; this.put('pm', `${R.m}/${R.a}`); this.put('pp', percent(R.m, R.a)); this.put('pt', `${R.tm}/${R.ta}`); this.put('ps', String(R.streak)); const k = 's' + R.streak + '|' + R.m; if (k !== this.board) { this.board = k; arena.clock(String(R.streak), tr('STREAK')); } }
  // the screens in the building; the big one is slow to paint, so once a second is enough
  scoreboard(G) {
    const { stage: { arena }, host } = this.app, [clock, shot] = this.clocks(G), score = G.score.join(), k = score + clock + shot; if (k === this.board) return; this.board = k; arena.clock(shot, clock); const next = G.per > 2 ? G.first : 1 - G.first; arena.arrow(G.jumpBall.waiting ? 0 : G.dir(next)); // on the scorer's table: whoever starts the next quarter
    const sec = this.changed('boardSec', Math.floor(G.toGo)), pts = this.changed('boardPts', score); if (sec || pts) arena.board(String(G.score[host]), String(G.score[1 - host]), `${this.quarter(G)}  ${clock}`);
  }
  // the shot clock goes dark when the quarter ends before it does
  clocks(G) { return [G.o.len > 1e6 ? '3:00' : clockText(G.toGo), G.sc > G.toGo ? '' : String(Math.ceil(G.sc))]; }
  quarter(G) { const over = G.per - G.quarters; return over > 0 ? over > 1 ? tr('OT{n}', { n: over }) : tr('OT') : tr(G.quarters === 4 ? 'Q{n}' : 'H{n}', { n: G.per }); }
  score(G) {
    [['sa', 'bh'], ['sb', 'bv']].forEach(([id, bar], i) => { const first = this.shown[id] == null, v = String(G.score[i]); if (this.shown[id] === v) return; this.put(id, v); if (first || calm) return; $(id).animate([{ transform: 'translateY(90%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,1.5,.4,1)' }); $(bar).animate([{ filter: 'brightness(2.4)' }, { filter: 'none' }], { duration: 900, easing: 'ease-out' }); });
    const [clock, shot] = this.clocks(G), live = G.phase === 'live'; $('hud').classList.toggle('low5', G.toGo <= 10 && live); ['tA', 'tB'].forEach((id, i) => { const n = G.coaching.left[i]; if (this.changed(id, n)) { $(id).style.setProperty('--n', n); $(id).hidden = !n; } }); this.put('per', this.quarter(G)); this.put('clk', clock); this.put('pzC', `${this.quarter(G)}  ${clock}`); ['pzA', 'pzB'].forEach((id, i) => this.put(id, `${G.T[i].abbr} ${G.score[i]}`)); /* and on the pause screen, which stands in front of the score */ this.put('sc', shot); $('sc').classList.toggle('low', G.sc <= 5 && live);
  }
  message(m) { if (!this.changed('msg', m || null)) return; const e = $('toast'); if (m) e.textContent = this.called(this.app.G, m); e.className = m ? 'on ' + m.k : e.className === 'on warn' ? 'warn' : ''; } // a whistle keeps its plate while it fades
  // what the whistle was for, and who throws the ball in because of it
  called(G, m) { const n = m.k === 'warn' && G.phase === 'dead' && !G.brk && G.coaching.now == null && G.next; return n && !n.ft && !n.tip ? tr('{call}. {team} ball', { call: m.txt, ...clubWords(G.T[n.t]) }) : m.txt; }
  // --------------------------------------------------------------- the player you control
  // the touch buttons say what they would do now
  buttons(G, c, own, solo) {
    const h = G.ball.own, loose = G.phase === 'live' && G.ball.st === 'free', dive = G.scramble.ready(c);
    const receiving = G.playing && G.ball.st === 'pass' && G.ball.pass?.to?.team === 0;
    const attack = own || !loose && G.poss === 0 && G.phase !== 'dead' && G.phase !== 'tip' && !(h && h.team);
    const helping = !!G.me && G.phase === 'live' && !own && h?.team === 0;
    const words = this.app.shift.out ? [english('Skip##button'), english('Pass'), english('Move')]
      : solo ? own || receiving ? [english('Shoot'), english('Spot'), english('Move')] : [english('Jump'), english('Ball'), english('Move')]
      : dive ? [english('Jump'), english('Switch'), english('Dive')]
      : attack ? [english('Shoot'), helping ? english('Ball') : english('Pass'), english('Move')]
      : [english('Jump'), english('Switch'), english('Steal')];
    this.words = words;
    if (this.changed('words', words.join())) ['bS', 'bP', 'bM'].forEach((id, i) => { $(id).firstChild.textContent = tr(words[i]); });

    const post = own && (!!c.post || G.post.can(c)), guards = !solo && !G.o.lock && G.poss === 1 && G.playing && !own;
    const screen = guards || helping || own && G.phase === 'live' && (post || !solo);
    const called = post ? !!c.post : !!G.picks.cur && (helping ? G.picks.cur.by : G.picks.cur.h) === c;
    this.put('bR', tr(guards ? 'Screens' : post ? 'Post up' : 'Screen'));
    if (this.changed('screen', screen)) $('bR').hidden = !screen;
    if (this.changed('called', called)) $('bR').classList.toggle('called', called);
    if (this.changed('out', this.app.shift.out)) $('hud').classList.toggle('bench', this.app.shift.out); // the first help waits until he is on the floor

    const ft = G.phase === 'ft' && G.freeThrows.cur;
    const atLine = ft && (ft.p.team === 0 || ft.i < ft.n);
    const waiting = atLine && ft.p.team === 1 && !this.app.shift.out;
    const single = this.app.shift.out || atLine || G.phase === 'tip' || G.coaching.now != null;
    const hideShoot = waiting || !single && (helping || receiving && G.ball.pass.to !== c);
    const hidePass = single || receiving || !!G.o.lock && !attack;
    const hideMove = single || receiving || loose && !dive || helping;
    if (this.changed('hideShoot', hideShoot)) $('bS').hidden = hideShoot;
    if (this.changed('hidePass', hidePass)) $('bP').hidden = hidePass;
    if (this.changed('hideMove', hideMove)) $('bM').hidden = hideMove;
    const book = !solo && !G.o.lock && attack && G.playing, on = !!G.plays.running(0); if (this.changed('book', book)) $('bL').hidden = !book; this.put('bL', tr(on ? 'Call off' : 'Play##button'));
  }
  energy(G, c, vis) { const e = G.o.fat ? c.en : 1, low = e < .22; this.app.markers.under(c, vis, e, low); $('en').hidden = !G.o.fat || !vis; const v = G.heat.of(c); this.put('enN', v >= HOT ? tr('{name}, hot', { name: c.name }) : v <= -HOT ? tr('{name}, cold', { name: c.name }) : c.name); $('enB').style.transform = `scaleX(${e.toFixed(3)})`; $('en').classList.toggle('lo', low); }
  // looked up again every sixth frame, so it doesn't flicker
  // without the ball it is the man he has to guard, which a switch or the coach may have changed, or in a zone the place where he should be
  passTarget(G, on, guards) { if (guards) { this.mate = G.zone.on(0) && G.zone.at[G.ctrl.id] || G.man(G.ctrl); this.app.markers.aim(this.mate); this.app.markers.place(null); return; } this.app.markers.place(on ? G.plays.spot : null); if (!on) this.mate = null; else if (this.tick++ % 6 === 0) this.mate = G.passing.best(G.ctrl); this.app.markers.aim(this.mate); }
  // what to call the buttons in a hint: a key, a gamepad button, or the word on the screen
  names() { const d = using(this.app.input), [shoot, pass] = this.words; return { shoot: nameOf('shoot', d, shoot), pass: nameOf('pass', d, pass) }; }
  hint(G, vis) {
    const I = G.phase === 'inb' && G.inbounds.cur;
    if (G.phase === 'ft' && vis) {
      const F = G.freeThrows.cur;
      if (G.controls.hold?.ft) return tr('Free throw {i} of {n}. Release in the green', { i: F.i + 1, n: F.n });
      if (G.mine(F.p) && G.ball.own === F.p && !F.p.act) return tr('Free throw {i} of {n}. Hold {shoot}', { i: F.i + 1, n: F.n, ...this.names() });
      return tr('Free throw {i} of {n}', { i: Math.min(F.n, F.i + (F.gone ? 0 : 1)), n: F.n });
    }
    const jump = G.jumpBall.cur;
    if (vis && G.phase === 'tip' && jump && jump.men[0] === G.his && jump.at[0] != null) return tr('Press {shoot} as the ball comes down', this.names());
    if (vis && G.coaching.now != null) return tr('Press {shoot} to play on', this.names());
    if (vis && G.phase === 'live' && G.scramble.down(G.ctrl)) return tr('Pass before somebody ties you up');
    if (vis && G.phase === 'live' && G.ball.own === G.ctrl && G.ctrl.used && !G.ctrl.act) return tr('No dribble left. Shoot or pass');
    if (vis && G.lane.warns(G.ctrl)) return tr('Get out of the lane');
    const play = vis && !G.o.solo && G.plays.hint; if (play) return play;
    return I && I.p.team === 0 && vis && I.ready && G.ball.own === I.p && !I.p.act ? tr('Press {pass} to call for the ball', this.names()) : '';
  }
  // --------------------------------------------------------------- the release meter
  hideMeter() { $('meter').hidden = true; }
  meter(M, c, vis) {
    const e = $('meter'), on = vis && M && (M.res || M.t > .05); e.hidden = !on; if (!on) return; if (M.p) this.shown.shooter = M.p; const h = (this.shown.shooter || c).rig.bone('Head', [0, 0, 0]), [x, y] = this.app.stage.project(...h); e.style.transform = `translate(${clamp(x + 34, 10, innerWidth - 40)}px,${clamp(y - 30, 60, innerHeight - 200)}px)`;
    $('mf').style.transform = `scaleY(${clamp((M.res ? M.val : M.v) / 1.2, 0, 1)})`; if (M.w) { $('mg').style.bottom = (1 - M.w) / 1.2 * 100 + '%'; $('mg').style.height = M.w * 2 / 1.2 * 100 + '%'; } e.className = M.res ? NAMES[M.good] : '';
  }
  verdict(M) { const e = $('fb'), res = M && M.res || null; if (!this.changed('verdict', res)) return; if (!res) { e.className = ''; return; } e.textContent = res; e.className = 'on ' + NAMES[M.good]; if (M.good === 2) { hit('chime'); this.app.rumble.perfect(); if (navigator.vibrate) try { navigator.vibrate(18); } catch (x) { } } }
}
