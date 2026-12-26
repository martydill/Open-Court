// The play-by-play: a line of words for everything that would be on an official's sheet, in the order it happened.
// It only listens. Whoever decides something tells it so, and it rolls no dice, so a game plays out the same with or without it.
import { feet } from './areas.js';
const NAMED = { tip: 'tip-in', float: 'floater', hook: 'hook shot', fade: 'fadeaway', onefoot: 'one-legged fadeaway', reverse: 'reverse layup', stepback: 'stepback jumper', pullup: 'pull-up jumper' }; // moves with a name of their own; the rest are layups and jump shots
const CLOSE = ['tip', 'reverse']; // named, and always at the rim, so nobody needs to hear from how far
export const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), a = what => `${/^([aeiou]|8|11\b|18\b)/.test(what) ? 'an' : 'a'} ${what}`;
// what a shot is called. s: the shot, or the move that led to it; mark: what Chart.take gave
export function shotName(s, mark) {
  if (s.dunk) return s.from ? 'alley-oop dunk' : 'dunk'; const three = !!mark && mark.pts === 3, plain = s.name === 'layup' ? 'layup' : 'jump shot', what = three ? s.kind === 'stepback' ? 'stepback three' : 'three-pointer' : NAMED[s.kind] || plain;
  return !mark || !three && (what === 'layup' || CLOSE.includes(s.kind)) ? what : `${feet(mark)} ft ${what}`;
}
export class Log {
  // list: [{ per, clock, team, txt, score, end, kind, ... }], oldest first. clock is what was left of the period; team is whose doing it was, or null; score is there when it changed or a period ended, and end is true for the latter
  // kind: what it was, with the names and the shot, for the announcer (see broadcast/commentary.js). A line without one speaks for itself
  // open: the shot in the air, which is a miss unless we hear otherwise. seen: the last one we have had, so that none is written down twice
  constructor(G) { this.G = G; this.list = []; this.open = this.seen = null; }
  // aside: it has nothing to do with the shot in the air, if there is one. Otherwise that has been decided by now
  write(team, txt, { aside = false, ...more } = {}) { const { G } = this; if (G.o.solo) return; if (!aside) this.missed(); this.list.push({ per: G.per, clock: G.toGo, team, txt, ...more }); }
  // --------------------------------------------------------------- shots
  // every step, once the ball has moved
  step() { const s = this.G.ball.shot; if (this.open && (this.open !== s || s.done)) this.missed(); if (s === this.seen) return; this.seen = s; if (s && s.by && !s.late && !s.scored) this.open = s; }
  // whoever took it, even if somebody else has come on in his place since
  shooter(s) { return (s.line || s.by.st).pl.name; }
  what(s) { return s.ft ? s.of ? `free throw ${s.of[0]} of ${s.of[1]}` : 'free throw' : a(shotName(s, s.mark)); }
  // One he was fouled on was no shot, unless it went in
  missed() { const s = this.open; this.open = null; if (s && !s.scored && !s.fouled) this.write(s.team, `${this.shooter(s)} misses ${this.what(s)}`, { kind: 'miss', by: this.shooter(s), shot: s }); }
  // from: whose pass it was, if that was an assist
  made(s, from) { this.write(s.team, `${this.shooter(s)} ${s.given ? 'is given' : 'makes'} ${this.what(s)}${from ? ` (${from.name} assists)` : ''}`, { kind: 'made', by: this.shooter(s), from: from && from.name, shot: s, score: this.G.score.slice() }); }
  // nobody shot it, but it went in
  fluke(t) { this.write(t, `The ball drops in for the ${this.G.T[t].nick}`, { score: this.G.score.slice() }); }
  // act: how p was going up; mark: from where
  blocked(e, p, act, mark) { this.write(e.team, `${e.name} blocks ${a(shotName(act, mark))} by ${p.name}`, { kind: 'block', by: e.name, on: p.name }); }
  rebound(p, off) { this.write(p.team, `${p.name} gets the ${off ? 'offensive' : 'defensive'} rebound`, { kind: 'board', by: p.name, off }); }
  // --------------------------------------------------------------- losing the ball, and the whistle
  // h lost it, unless it was nobody's yet, as with a miss somebody went up for
  stolen(p, h) { this.write(p.team, `${p.name} steals the ball${h ? ` from ${h.name}` : ''}`, { kind: 'steal', by: p.name, from: h && h.name }); }
  // it got away from him, and nobody has said how. line: his in the box score
  loose(t, line) { this.write(t, `${line.pl.name} loses the ball`, { kind: 'loose', by: line.pl.name }); }
  out(t) { this.write(t, `Out of bounds, ${this.G.T[t].nick} ball`, { kind: 'out' }); }
  // his fouls so far, this one included. gone: that was his last. risk: the next one is
  tally(e) { const { G } = this, n = G.bench.line(e.pl).pf; return { n, gone: !!G.o.dq && n >= G.o.dq, risk: !!G.o.dq && n === G.o.dq - 1 }; }
  count(e) { const { n, gone } = this.tally(e); return `(${nth(n)} foul${gone ? ', and he is out' : ''})`; }
  // loose: nobody had the ball, and both were after it
  foul(e, p, shot, loose) { this.write(e.team, `${e.name} fouls ${p.name}${shot ? ' on the shot' : loose ? ' going for a loose ball' : ''} ${this.count(e)}`, { kind: 'foul', by: e.name, on: p.name, shooting: !!shot, loose: !!loose, ...this.tally(e) }); }
  charge(p, e) { this.write(p.team, `Offensive foul on ${p.name}, drawn by ${e.name} ${this.count(p)}`, { kind: 'charge', by: p.name, on: e.name, ...this.tally(p) }); }
  // two men had hold of it. It is nobody's until they have jumped for it
  held(p, e) { this.write(null, `Held ball, ${p.name} and ${e.name}`, { kind: 'held', by: p.name, on: e.name }); }
  // a change says nothing about a shot that was still up
  sub(t, on, off) { this.write(t, `${on.name} comes on for ${off.name}`, { aside: true, kind: 'sub', by: on.name, off: off.name }); }
  // --------------------------------------------------------------- the end of a period
  end() { const { G } = this; this.write(null, G.over ? 'Final' : `End of ${G.per < G.quarters ? `the ${periodName(G.per, G.quarters)}` : G.per === G.quarters ? 'regulation' : periodName(G.per, G.quarters).toLowerCase()}`, { score: G.score.slice(), end: true, kind: 'end' }); }
}
// 1st quarter, or 1st half in a game of two, or Overtime
export function periodName(per, quarters) { const over = per - quarters; return over > 0 ? over > 1 ? `${nth(over)} overtime` : 'Overtime' : `${nth(per)} ${quarters === 4 ? 'quarter' : 'half'}`; }
