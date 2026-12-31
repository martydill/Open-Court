// What goes on in the head of a man on the bench: how he sits, what he watches, and what he does when something happens on the floor.
// It turns the game's events into instructions for a Sitter. Plain logic, no three.js. All its dice are its own, so the game plays out the same with or without a bench.
import { clamp, sm } from '../math.js';
const pick = (r, l) => l[Math.floor(r() * l.length) % l.length];
// how long each captured gesture is worth playing, in seconds
const LEN = { clap: 2.2, clap2: 2.4, pump: 2.0, arms: 2.4, wave: 2.0, deny: 2.0, angry: 2.0, face: 2.6, scratch: 2.6, cheer1: 1.7, cheer2: 1.7 };
export const POSTURES = { player: ['forward', 'forward', 'ready', 'back', 'folded', 'chin', 'sprawl'], spent: ['spent', 'spent', 'forward', 'back'], coach: ['notes', 'notes', 'ready', 'folded', 'chin'], staff: ['forward', 'ready', 'folded', 'back', 'chin'] };
const WAVE = 3; // seconds he swings a towel for
export class Reserve {
  // team: 0 or 1; coach: an assistant, who keeps his seat for most things, or 'staff' for one of the trainers; r: dice
  constructor(team, coach = false, r = Math.random) { Object.assign(this, { team, coach, r }); this.reset(); }
  // towel: whether he has one round his neck to wave. Somebody new in the chair. en: how much energy he has left, 0 to 1; near: how the men beside him sit
  reset(en = 1, near = []) { const { r } = this; this.en = this.was = en; this.stand = 0; this.want = 0; this.hold = 0; this.hop = 0; this.hopT = r() * 6; this.gest = null; this.trick = null; this.todo = []; this.talk = 0; this.talkTo = 0; this.chat = 0; this.jig = [0, 0]; this.jigT = 0; this.jigK = 0; this.wait = 1.5 + r() * 6; this.post = ''; this.lead = 0; this.sec = 0; this.final = 0; this.idle = 6 + r() * 14; this.look = null; this.edge = ''; this.amp = 0; this.hopTo = 0; this.gestUp = null; this.flag = 0; this.choose(true, undefined, near); }
  get tired() { return sm(.80, .35, this.en); }
  // in `t` seconds from now
  soon(t, fn) { this.todo.push([t, fn]); }
  play(clip, len) { this.gest = { clip, t: 0, len: len || LEN[clip] || 2 }; }
  sit(name, sec = 1.1) { if (name === this.post) return; this.post = name; this.lead = this.r() < .5 ? 0 : 1; this.sec = sec; }
  // another way to sit. next: which neighbouring chairs are empty, [left, right]; near: how the men beside him sit, which he won't copy
  choose(first, next = [false, false], near = []) {
    const { r } = this; this.wait = 7 + r() * 13; const spent = !this.coach && this.tired > .3 && r() < this.tired + .2, all = POSTURES[this.coach ? this.coach === 'staff' ? 'staff' : 'coach' : spent ? 'spent' : 'player'], ok = all.filter(n => n !== this.post && !near.includes(n) && (n !== 'sprawl' || next[0] || next[1])), n = pick(r, ok.length ? ok : all.filter(n => n !== 'sprawl')); this.sit(n, first ? .01 : .9 + r() * .8); if (n === 'sprawl') this.lead = next[0] && (!next[1] || r() < .5) ? 0 : 1;
  }
  // on his feet for `sec` seconds; up: how fast he rises
  rise(sec, clip, hop = 0) { this.want = 1; this.hold = Math.max(this.hold, sec); this.hopTo = hop; if (clip) this.gestUp = clip; this.trick = null; }
  // e: an event from the game, by: the team it belongs to
  event(n, e) {
    if (this.final) return; const { r, coach } = this, mine = e.team === this.team || e.by != null && (e.by < 5 ? 0 : 1) === this.team, late = .12 + r() * .5;
    if (n === 'score') { const big = e.dunk || e.pts === 3 || e.beat;
      if (mine && !coach && e.pts === 3 && !this.towel && r() < .44) {
        this.soon(late, () => {
          this.rise(3.2 + r(), 'clap2', .04);
          this.trick = { n: 'release', hand: r() < .8 ? 1 : 0, t: 0, len: 2.1 };
        });
        return;
      }
      if (mine) { if (big && this.towel && r() < .8) this.soon(late, () => { this.rise(4 + r() * 1.5, null, .09); this.flag = 1 + (r() < .75 ? 1 : 0); }); else if (big && r() < (coach ? .25 : .74 - .35 * this.tired)) this.soon(late, () => this.rise(2.6 + r() * 2.4, pick(r, e.dunk ? ['cheer1', 'pump', 'arms', 'cheer2'] : ['arms', 'clap2', 'pump', 'cheer2']), e.dunk ? .13 : .06)); else if (!e.ft && r() < (big ? .9 : .55) || e.ft && r() < .2) this.soon(late, () => this.play(pick(r, ['clap', 'clap', 'clap2', 'pump']))); }
      else if (!e.ft && r() < (big ? .6 : .22)) this.soon(late + .3, () => { if (r() < .35 && big && !coach) this.trick = { n: 'head', hand: 2, t: 0, len: 2.4 }; else this.play(pick(r, ['deny', 'face', 'deny'])); }); }
    else if (n === 'rebound' && e.off && mine && !coach && r() < .52) {
      this.soon(late * .6, () => {
        if (!this.trick && !this.gest && !this.want) this.trick = { n: 'lift', hand: 2, t: 0, len: 1.55 };
      });
    }
    else if (n === 'ankle' && !coach) {
      if (mine && r() < .76) this.soon(late * .65, () => {
        if (r() < .5) this.rise(1.9, 'cheer2', .08);
        else this.trick = { n: 'head', hand: 2, t: 0, len: 1.7 };
      });
      else if (!mine && r() < .4) this.soon(late, () => this.play('face'));
    }
    else if (n === 'charge') {
      if (mine && !coach && r() < .62) this.soon(late, () => this.rise(2.2 + r(), 'pump', .06));
      else if (!mine && r() < .48) this.soon(late, () => this.play(coach ? 'angry' : 'deny'));
    }
    else if (n === 'block' || n === 'steal') { if (mine) this.soon(late, () => n === 'block' && r() < .5 && !coach ? this.rise(1.8 + r() * 1.4, pick(r, ['pump', 'arms', 'cheer2']), .05) : r() < .7 && this.play(pick(r, ['clap', 'pump']))); }
    else if (n === 'dive') { if (mine && r() < .6) this.soon(late + .4, () => r() < .3 && !coach ? this.rise(1.6 + r(), 'clap2', .04) : this.play(pick(r, ['clap', 'clap2']))); } // nothing pleases a bench more than a man on the floor
    else if (n === 'whistle') { if (r() < .16) this.soon(late, () => this.play(pick(r, ['arms', 'deny', 'angry']))); }
    else if (n === 'off') { if (mine) this.soon(late, () => this.play(pick(r, ['clap', 'clap', 'clap2']))); } // one of his own has come off
    else if (n === 'timeout') this.soon(late, () => this.rise(2.4 + r(), 'clap'));
    else if (n === 'buzzer') { if (r() < .6) this.soon(late, () => this.rise(3 + r() * 3, 'clap')); }
    else if (n === 'end') { const won = e.win === this.team; this.soon(late, () => { this.final = won ? 1 : -1; if (won) this.rise(1e9, 'cheer1', .14); else this.sit(r() < .6 ? 'spent' : 'chin', 1.6); }); }
  }
  /* w: what he can see: { ball: [x, y, z], faces: heads of the men either side of him or null, [left, right], next: which chairs beside him are empty, near: how those two men sit, shot: a three by his side is in the air,
     calm: stay in the seat (the camera is right behind) } */
  think(dt, w) {
    const { r } = this; for (let i = this.todo.length - 1; i >= 0; i--) if ((this.todo[i][0] -= dt) <= 0) this.todo.splice(i, 1)[0][1](); if (w.calm) { this.want = 0; this.hold = 0; }
    // up and down
    if (this.want && (this.hold -= dt) < 0) this.want = 0; const rate = this.want ? 1 / (.62 + .5 * this.tired) : this.stand > 0 ? -1 / 1.15 : 0; this.stand = clamp(this.stand + rate * dt, 0, 1); const up = this.stand > .72; if (up && this.want && this.flag) { this.trick = { n: 'wave', hand: this.flag - 1, t: 0, len: WAVE }; this.gestUp = 'clap2'; this.flag = 0; } if (!this.want) this.flag = 0; if (up && this.want && this.gestUp && !this.gest && !this.trick) { this.play(this.gestUp); if (this.final > 0 || r() < .6) this.gestUp = pick(r, ['clap2', 'cheer1', 'pump', 'cheer2', 'clap', 'arms']); else this.gestUp = 'clap2'; } if (!this.want) this.gestUp = null;
    const hopTo = up && this.want ? this.hopTo || 0 : 0; this.amp = (this.amp || 0) + (hopTo - (this.amp || 0)) * (1 - Math.exp(-dt * 5)); this.hopT += dt * 8.6; this.hop = this.amp * Math.max(0, Math.sin(this.hopT)); if (this.want && this.hold < 1e6 && this.hopTo) this.hopTo = Math.max(0, this.hopTo - dt * .035);
    for (const k of ['gest', 'trick']) if (this[k] && (this[k].t += dt) > this[k].len) this[k] = null; const seated = this.stand < .05, free = seated && !this.want && !this.gest && !this.trick;
    // a three in the air brings him to the edge of the chair
    if (w.shot && !this.edge && seated && !this.final && this.r() < .75) { this.edge = this.post; this.sit('edge', .35); } if (!w.shot && this.edge) { if (seated && !this.want) { this.sit(this.edge, .9); this.edge = ''; this.wait = 3 + r() * 8; } }
    if (!this.final && !this.edge && free && (this.wait -= dt) < 0 || this.post === 'sprawl' && !w.next[this.lead]) this.choose(false, w.next, w.near);
    // little things to do with his hands
    if ((this.idle -= dt) < 0) { this.idle = 9 + r() * 18; if (free && !this.edge && !this.final && !this.coach) this.trick = r() < .55 ? { n: 'drink', hand: r() < .8 ? 1 : 0, t: 0, len: 4.2 } : { n: 'wipe', hand: r() < .7 ? 1 : 0, t: 0, len: 2.6 }; else if (free && !this.final) this.play(pick(r, ['scratch', 'face'])); }
    // a restless heel
    if ((this.jigT -= dt) < 0) { this.jigT = 4 + r() * 10; this.jigK = !this.coach && r() < .45 ? 1 + Math.floor(r() * 2) : 0; } this.jigP = (this.jigP || 0) + dt * 27; for (const i of [0, 1]) { const on = this.jigK === i + 1 && seated ? .22 + .22 * Math.sin(this.jigP) : 0; this.jig[i] += (on - this.jig[i]) * (1 - Math.exp(-dt * 30)); }
    // a word with the man beside him, now and then
    if ((this.chat -= dt) < 0) { const side = [0, 1].filter(i => w.faces[i]); if (this.talkTo || !side.length || !free || this.final || r() > .32) { this.talkTo = 0; this.chat = 5 + r() * 9; } else { this.talkTo = pick(r, side) ? -1 : 1; this.chat = 1.6 + r() * 3.2; } } const face = this.talkTo && w.faces[this.talkTo > 0 ? 0 : 1]; this.talk += ((face ? this.talkTo : 0) - this.talk) * (1 - Math.exp(-dt * 3.2));
    // the ball, with a lag; the floor when he has lost
    const to = face || w.ball, k = 1 - Math.exp(-dt * 7); if (!this.look) this.look = [...to]; else for (let i = 0; i < 3; i++) this.look[i] += (to[i] - this.look[i]) * k; return this;
  }
  // for Sitter.pose
  get doing() { const { stand, hop, gest, trick, look, jig, talk } = this; return { stand, hop, gest, trick, look, jig, talk, puff: this.tired, eyes: this.final < 0 ? 0 : talk && Math.abs(talk) > .4 ? 1 : undefined }; }
  get glad() { return this.final > 0 || !!(this.trick && ['wave', 'release', 'lift'].includes(this.trick.n)) || !!(this.gest && ['clap', 'clap2', 'pump', 'arms', 'cheer1', 'cheer2'].includes(this.gest.clip)); }
  get low() { return this.final < 0 || !!(this.gest && ['deny', 'face', 'angry'].includes(this.gest.clip) || this.trick && this.trick.n === 'head'); }
}
