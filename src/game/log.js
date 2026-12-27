// The play-by-play: a line of words for everything that would be on an official's sheet, in the order it happened.
// It only listens. Whoever decides something tells it so, and it rolls no dice, so a game plays out the same with or without it.
import { clubWords, english, tr } from '../i18n.js';
import { distance } from '../units.js';
const NAMED = { tip: 'tip-in', float: 'floater', hook: 'hook shot', fade: 'fadeaway', onefoot: 'one-legged fadeaway', reverse: 'reverse layup', stepback: 'stepback jumper', pullup: 'pull-up jumper' }; // moves with a name of their own; the rest are layups and jump shots
const CLOSE = ['tip', 'reverse']; // named, and always at the rim, so nobody needs to hear from how far
export const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), a = what => `${/^((?!one)[aeiou]|8|11\b|18\b)/.test(what) ? 'an' : 'a'} ${what}`;
// What a shot is called in English, and how far away it was if that is worth saying: [name, metres or 0]. s: the shot, or the move that led to it; mark: what Chart.take gave
export function shotKind(s, mark) {
  if (s.dunk) return [s.from ? 'alley-oop dunk' : 'dunk', 0]; const three = !!mark && mark.pts === 3, plain = s.name === 'layup' ? 'layup' : 'jump shot', what = three ? s.kind === 'stepback' ? 'stepback three' : 'three-pointer' : NAMED[s.kind] || plain;
  return [what, !mark || !three && (what === 'layup' || CLOSE.includes(s.kind)) ? 0 : Math.hypot(mark.x, mark.o)];
}
export const SHOTS = ['dunk', 'alley-oop dunk', 'layup', 'jump shot', 'three-pointer', 'stepback three', ...Object.values(NAMED)].map(a); // all it can be, as tr() is given it
// The two together, in English
export function shotName(s, mark) { const [what, m] = shotKind(s, mark); return m ? `${distance(m)} ${what}` : what; }
// In a sentence, with its article. shot is for a language that puts the distance last
function aShot(s, mark) { const [what, m] = shotKind(s, mark), shot = tr(a(what)); if (!m) return shot; const far = distance(m); return tr('{a} {far} {what}', { a: a(far).split(' ')[0], far, what, shot }); }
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
  what(s) { return s.ft ? s.of ? tr('free throw {i} of {n}', { i: s.of[0], n: s.of[1] }) : tr('free throw') : aShot(s, s.mark); }
  // One he was fouled on was no shot, unless it went in
  missed() { const s = this.open; this.open = null; if (s && !s.scored && !s.fouled) this.write(s.team, tr('{name} misses {shot}', { name: this.shooter(s), shot: this.what(s) }), { kind: 'miss', by: this.shooter(s), shot: s }); }
  // from: whose pass it was, if that was an assist
  made(s, from) { const who = { name: this.shooter(s), shot: this.what(s) }, line = s.given ? tr('{name} is given {shot}', who) : tr('{name} makes {shot}', who); this.write(s.team, from ? tr('{line} ({from} assists)', { line, from: from.name }) : line, { kind: 'made', by: this.shooter(s), from: from && from.name, shot: s, score: this.G.score.slice() }); }
  // nobody shot it, but it went in
  fluke(t) { this.write(t, tr('The ball drops in for the {team}', clubWords(this.G.T[t])), { score: this.G.score.slice() }); }
  // act: how p was going up; mark: from where
  blocked(e, p, act, mark) { this.write(e.team, tr('{name} blocks {shot} by {other}', { name: e.name, shot: aShot(act, mark), other: p.name }), { kind: 'block', by: e.name, on: p.name }); }
  rebound(p, off) { this.write(p.team, off ? tr('{name} gets the offensive rebound', { name: p.name }) : tr('{name} gets the defensive rebound', { name: p.name }), { kind: 'board', by: p.name, off }); }
  // --------------------------------------------------------------- losing the ball, and the whistle
  // h lost it, unless it was nobody's yet, as with a miss somebody went up for
  stolen(p, h) { this.write(p.team, h ? tr('{name} steals the ball from {other}', { name: p.name, other: h.name }) : tr('{name} steals the ball', { name: p.name }), { kind: 'steal', by: p.name, from: h && h.name }); }
  // it got away from him, and nobody has said how. line: his in the box score
  loose(t, line) { this.write(t, tr('{name} loses the ball', { name: line.pl.name }), { kind: 'loose', by: line.pl.name }); }
  out(t) { this.write(t, tr('Out of bounds, {team} ball', clubWords(this.G.T[t])), { kind: 'out' }); }
  // his fouls so far, this one included. gone: that was his last. risk: the next one is
  tally(e) { const { G } = this, n = G.bench.line(e.pl).pf; return { n, gone: !!G.o.dq && n >= G.o.dq, risk: !!G.o.dq && n === G.o.dq - 1 }; }
  count(e) { const { n, gone } = this.tally(e); return gone ? tr('({nth} foul, and he is out)', { nth: nth(n), n }) : tr('({nth} foul)', { nth: nth(n), n }); }
  // loose: nobody had the ball, and both were after it
  foul(e, p, shot, loose) { const who = { name: e.name, other: p.name, count: this.count(e) }; this.write(e.team, shot ? tr('{name} fouls {other} on the shot {count}', who) : loose ? tr('{name} fouls {other} going for a loose ball {count}', who) : tr('{name} fouls {other} {count}', who), { kind: 'foul', by: e.name, on: p.name, shooting: !!shot, loose: !!loose, ...this.tally(e) }); }
  charge(p, e) { this.write(p.team, tr('Offensive foul on {name}, drawn by {other} {count}', { name: p.name, other: e.name, count: this.count(p) }), { kind: 'charge', by: p.name, on: e.name, ...this.tally(p) }); }
  // two men had hold of it. It is nobody's until they have jumped for it
  held(p, e) { this.write(null, tr('Held ball, {name} and {other}', { name: p.name, other: e.name }), { kind: 'held', by: p.name, on: e.name }); }
  // a change says nothing about a shot that was still up
  sub(t, on, off) { this.write(t, tr('{name} comes on for {other}', { name: on.name, other: off.name }), { aside: true, kind: 'sub', by: on.name, off: off.name }); }
  // --------------------------------------------------------------- the end of a period
  end() { const { G } = this; this.write(null, G.over ? tr('Final') : G.per === G.quarters ? tr('End of regulation') : inPeriod(G.per, G.quarters, english('End of the {nth} quarter'), english('End of the {nth} half'), english('End of overtime'), english('End of {nth} overtime')), { score: G.score.slice(), end: true, kind: 'end' }); }
}
// One of these lines, by which period it is: in one of four, in one of two, in overtime, or in a later one. They can use {nth}, {n} and what is in `more`
export function inPeriod(per, quarters, quarter, half, over, later = over, more = {}) { const extra = per - quarters, n = extra > 0 ? extra : per; return tr(extra > 1 ? later : extra > 0 ? over : quarters === 4 ? quarter : half, { nth: nth(n), n, ...more }); }
// 1st quarter, or 1st half in a game of two, or Overtime
export const periodName = (per, quarters) => inPeriod(per, quarters, english('{nth} quarter'), english('{nth} half'), english('Overtime'), english('{nth} overtime'));
