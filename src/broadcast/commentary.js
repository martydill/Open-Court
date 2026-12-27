// What the announcer says about a game. He goes by the play-by-play (game/log.js) and by what he sees, and only finds the words; when they are shown is up to announcer.js.
// Everything here gives { text, weight, team }, or null when there is nothing to say. weight: 0 is only worth it while nothing else happens, 1 a miss or a rebound, 2 a turning point, 3 a basket or the end of a period.
import { feet } from '../game/areas.js';
import { inPeriod, nth, shotKind } from '../game/log.js';
import { clubWords, english, tr } from '../i18n.js';
import { distanceInWords } from '../units.js';
const NTH = [english('first'), english('second'), english('third')], RUN = 8, DEEP = 30; // RUN: this many points in a row are worth a word; DEEP: feet
const MARKS = [[60, english('One minute to go. {margin}.')], [30, english('Thirty seconds to go. {margin}.')], [10, english('Ten seconds to go. {margin}.')]]; // when the last period has this many seconds left
const seconds = s => { const n = Math.max(1, Math.ceil(s)); return tr({ one: 'a second', other: '{n} seconds' }, { n }); }, far = mark => distanceInWords(Math.hypot(mark.x, mark.o));
const TWOS = { // by the name of the move, as in moves.js: on its way, in, and out
  hook: [english('{name} with the hook...'), english('The hook drops for {name}.'), english('{name} can’t get the hook to fall.')],
  float: [english('{name} floats one up...'), english('The floater is good for {name}.'), english('The floater won’t go for {name}.')],
  fade: [english('{name} fades away...'), english('{name} hits the fadeaway!'), english('{name} is off with the fadeaway.')],
  onefoot: [english('{name}, off one leg...'), english('{name} drops it in off one leg!'), english('The one-legged fadeaway is off for {name}.')],
  stepback: [english('{name} steps back...'), english('{name} steps back and hits!'), english('The stepback won’t go for {name}.')],
  pullup: [english('{name} pulls up...'), english('{name} pulls up and knocks it down.'), english('The pull-up is no good for {name}.')]
};
export class Commentary {
  // r: his dice, which are not the game's. was: the score before the last basket, and before: the same, but from before the first of several free throws; told: the score when he last gave it; run: points in a row for each side; used: the last way he put each kind of thing; said: remarks he has made
  constructor(r = Math.random) { this.r = r; this.was = [0, 0]; this.before = [0, 0]; this.told = ''; this.run = [0, 0]; this.used = {}; this.said = new Set(); }
  // one way of putting it, but not the same twice running
  pick(key, ways) { let i = Math.floor(this.r() * ways.length); if (i === this.used[key] && ways.length > 1) i = (i + 1) % ways.length; this.used[key] = i; return ways[i]; }
  // --------------------------------------------------------------- the play-by-play
  // l: a line that has just been written. G: the game as it is now
  line(G, l) {
    const say = (weight, ...ways) => ({ text: this.pick(l.kind, ways), weight, team: l.team }), { by, on, from } = l, who = { name: by, other: on || from || l.off };
    switch (l.kind) {
      case 'made': return this.made(G, l);
      case 'miss': return this.missed(l);
      case 'block': return say(2, tr('Blocked by {name}!', who), tr('{name} sends it away!', who), tr('{name} says no to {other}!', who), tr('{other} is turned away by {name}!', who));
      case 'board': return l.off ? say(1, tr('{name} keeps it alive!', who), tr('Offensive rebound, {name}.', who), tr('{name} gets there first. Another chance!', who)) : say(1, tr('{name} with the rebound.', who), tr('{name} pulls it down.', who), tr('Rebound, {name}.', who));
      case 'steal': return from ? say(2, tr('Stolen by {name}!', who), tr('{name} takes it from {other}!', who), tr('{other} loses it to {name}!', who)) : say(2, tr('{name} comes up with it!', who), tr('Stolen by {name}!', who));
      case 'loose': return say(2, tr('{name} loses the ball!', who), tr('{name} can’t hang on to it!', who), tr('It gets away from {name}!', who));
      case 'foul': { const text = l.shooting ? tr('{name} fouls {other} on the shot.', who) : l.loose ? this.pick('scramble', [tr('{name} runs into {other} going after it. Loose-ball foul.', who), tr('Loose-ball foul on {name}.', who)]) : this.pick('foul', [tr('{name} fouls {other}.', who), tr('The whistle goes against {name}.', who), tr('Foul on {name}.', who)]); return { text: text + this.trouble(l), weight: 2, team: l.team }; }
      case 'held': return say(2, tr('Held ball! {name} and {other} will jump for it.', who), tr('{name} has a hand on it, so does {other}, and nobody lets go. Jump ball!', who));
      case 'charge': { const { text } = say(2, tr('Offensive foul on {name}! {other} stood his ground.', who), tr('{name} runs over {other}. Offensive foul!', who)); return { text: text + this.trouble(l), weight: 2, team: l.team }; }
      case 'sub': return say(0, tr('{name} checks in for {other}.', who), tr('{other} sits down, and {name} comes on.', who));
      case 'end': return this.ended(G, l);
      default: return { text: `${l.txt}.${l.score ? this.tail(G, l) : ''}`, weight: l.score ? 3 : 2, team: l.team };
    }
  }
  trouble({ n, gone, risk }) { return gone ? ' ' + tr('And that’s all for him, he has fouled out!') : risk ? ' ' + tr('One more and he is out of the game.') : n > 2 ? ' ' + tr('That’s his {nth}.', { nth: nth(n), n }) : ''; }
  made(G, l) {
    const { by: n, from, shot: s } = l, mark = s.mark, who = { name: n, from, other: s.over }, out = mark && { name: n, far: far(mark) }; if (s.ft) return this.freeThrow(G, l, true); let text;
    if (s.given) text = tr('The basket counts for {name}.', who); else if (s.dunk) text = s.from ? from ? tr('{from} throws it up, {name} throws it down!', who) : tr('The lob to {name}, and he slams it!', who) : s.over ? this.pick('on', [tr('{name} dunks it right over {other}!', who), tr('{name} throws it down on {other}!', who), tr('{other} is in the way, and {name} dunks it anyway!', who)]) : this.pick('dunk', [tr('{name} throws it down!', who), tr('{name} with the slam!', who), tr('What a dunk by {name}!', who), tr('{name} takes it to the rim and dunks it!', who)]);
    else if (s.pts === 3) text = mark && feet(mark) >= DEEP ? this.pick('deep', [tr('From way out, {name}... yes!', who), tr('{name} from another area code!', who), tr('{far} out, and {name} hits it!', out)]) : this.pick('three', [tr('{name} hits the three!', who), tr('{name} knocks it down!', who), tr('{name} for three. Good!', who), tr('{name} buries the three!', who)]);
    else if (s.kind === 'tip') text = tr('{name} tips it in!', who); else if (s.over) text = this.pick('through', [tr('{name} goes right through {other} and scores!', who), tr('{name} takes the bump from {other} and finishes!', who), tr('Contact with {other}, and {name} still gets it to go!', who)]); else if (TWOS[s.kind]) text = tr(TWOS[s.kind][1], { name: n }); else if (s.kind === 'reverse') text = tr('{name} with the reverse!', who); else if (s.name === 'layup') text = this.pick('layup', [tr('{name} lays it in.', who), tr('{name} gets to the rim and scores.', who), tr('{name} finishes inside.', who)]);
    else text = this.pick('jumper', [tr('{name} hits the jumper.', who), mark ? tr('{name} knocks it down from {far}.', out) : tr('{name} knocks it down.', who), tr('The jumper is good for {name}.', who)]);
    if (from && !(s.dunk && s.from)) text += this.pick('assist', [' ' + tr('{from} found him.', who), ' ' + tr('{from} with the assist.', who), ' ' + tr('Nice pass by {from}.', who)]);
    if (l.clock <= 0) text = tr('At the buzzer! {text}', { text }); if (s.fouled) text += ' ' + tr('And he was fouled!'); return { text: text + this.tail(G, l, (s.line || s.by.st).pts), weight: 3, team: l.team };
  }
  freeThrow(G, l, good) { const { by: n, shot: { of } } = l, only = !of || of[1] === 1, who = { name: n, nth: only ? '' : tr(NTH[of[0] - 1]) }, last = !of || of[0] === of[1], text = good ? this.pick('ft', only ? [tr('{name} makes the free throw.', who), tr('{name} hits the free throw.', who)] : [tr('{name} makes the {nth}.', who), tr('{name} hits the {nth}.', who)]) : only ? tr('{name} misses the free throw.', who) : tr('{name} misses the {nth}.', who); if (last && !good) this.before = this.was; return { text: good ? text + this.tail(G, l, 0, last) : text, weight: last ? 2 : 1, team: l.team }; }
  missed(l) {
    const { by: n, shot: s } = l; if (s.ft) return this.freeThrow(null, l, false); let text; const who = { name: n, other: s.over };
    if (s.dunk) text = tr('{name} misses the dunk!', who); else if (s.over) text = this.pick('stood', [tr('{name} goes into {other} and can’t finish.', who), tr('{other} stands his ground, and {name} misses.', who)]); else if (s.pts === 3) text = this.pick('off', [tr('{name} misses the three.', who), tr('The three is no good for {name}.', who), tr('{name} can’t hit from deep.', who)]); else if (TWOS[s.kind]) text = tr(TWOS[s.kind][2], { name: n }); else if (s.name === 'layup' || s.kind === 'tip') text = this.pick('rim', [tr('{name} can’t finish.', who), tr('It won’t go down for {name}.', who)]); else text = this.pick('short', [tr('{name} misses the jumper.', who), tr('No good from {name}.', who)]);
    return { text, weight: 1, team: l.team };
  }
  // what a basket means, in a sentence of its own. pts: what the man has now; whole: false while he has free throws left
  tail(G, l, pts = 0, whole = true) {
    const { score, team: t } = l, u = 1 - t, got = score[t] - this.was[t], old = this.before, before = old[t] - old[u], up = score[t] - score[u], us = clubWords(G.T[t]), run = this.run[t] + got; this.was = score.slice(); this.run[t] = run; this.run[u] = 0; if (!whole) return ''; this.before = this.was;
    if (!old[0] && !old[1]) return ' ' + tr('The {team} are on the board first.', us); if (!up) { this.told = score.join(); return ' ' + tr('We’re tied at {score}.', { score: score[t] }); } if (before <= 0 && up > 0) { this.told = score.join(); return ' ' + tr('The {team} lead, {a} to {b}.', { ...us, a: score[t], b: score[u] }); }
    if (l.per >= G.quarters && l.clock < 60 && l.clock > 0) return ' ' + tr('{margin} with {time} left.', { margin: this.margin(G, score), time: seconds(l.clock) }); if (run >= RUN && run - got < RUN) return ' ' + tr('That’s {run} straight for the {team}.', { ...us, run }); if (pts >= 10 && Math.floor(pts / 10) > Math.floor((pts - got) / 10)) return ' ' + tr('He has {pts}.', { pts });
    return this.r() < .25 ? ` ${this.count(G, score)}` : '';
  }
  count(G, score) { this.told = score.join(); const t = score[1] > score[0] ? 1 : 0; return tr('{team} {a}, {other} {b}.', { ...clubWords(G.T[t]), a: score[t], other: G.T[1 - t].nick, otherCity: G.T[1 - t].city, b: score[1 - t] }); }
  margin(G, score) { this.told = score.join(); const d = score[0] - score[1]; return d ? tr('The {team} are up {n}', { ...clubWords(G.T[d > 0 ? 0 : 1]), n: Math.abs(d) }) : tr('It’s all even'); }
  ended(G, l) {
    const { score } = l, w = score[0] > score[1] ? 0 : 1; if (G.over) return { text: tr('It’s all over! The {team} win it, {a} to {b}.', { ...clubWords(G.T[w]), a: score[w], b: score[1 - w] }), weight: 3, team: w };
    return { text: l.per > G.quarters ? tr('Tied at {score}, and we’re going to another overtime!', { score: score[0] }) : l.per === G.quarters ? tr('Tied at {score}, and we’re going to overtime!', { score: score[0] }) : `${inPeriod(l.per, G.quarters, english('That’s the end of the {nth} quarter.'), english('That’s the end of the {nth} half.'))} ${score[0] === score[1] ? tr('We’re tied at {score}.', { score: score[0] }) : this.count(G, score)}`, weight: 3, team: null };
  }
  // --------------------------------------------------------------- what he sees
  welcome(G, place) { const h = G.o.host ? 1 : 0; return { text: tr('Welcome to {place}. The {team} take on the {other}.', { place, ...clubWords(G.T[h]), other: G.T[1 - h].nick, otherCity: G.T[1 - h].city }), weight: 2, team: null }; }
  // a shot has just gone up. Those at the rim are over before he can say anything
  shot(s) {
    const n = (s.line || s.by.st).pl.name, say = text => ({ text, weight: 0, team: s.team }); if (s.ft || s.dunk) return null; if (s.pts === 3) return say(s.mark && feet(s.mark) >= DEEP ? tr('{name} from way out...', { name: n }) : this.pick('up', [tr('{name} for three...', { name: n }), tr('{name} from deep...', { name: n }), tr('{name} lets it fly...', { name: n })]));
    return TWOS[s.kind] ? say(tr(TWOS[s.kind][0], { name: n })) : /layup|tip/.test(shotKind(s, s.mark)[0]) ? null : say(tr('{name} with the jumper...', { name: n }));
  }
  // the clock was at `was` a moment ago, in the same period
  clock(G, was) { if (G.per < G.quarters) return null; const m = MARKS.find(([s]) => was > s && G.toGo <= s); return m ? { text: tr(m[1], { margin: this.margin(G, G.score) }), weight: 1, team: null } : null; }
  start(G) { return { text: G.per > G.quarters ? tr('Overtime is under way.') : inPeriod(G.per, G.quarters, english('The {nth} quarter is under way. {margin}.'), english('The {nth} half is under way. {margin}.'), '', '', { margin: this.margin(G, G.score) }), weight: 1, team: null }; }
  winding() { return { text: this.pick('sc', [tr('Five to shoot.'), tr('The shot clock is winding down.')]), weight: 0, team: null }; }
  // Something to say while nothing happens. Each remark is made once, unless the numbers have changed
  idle(G) {
    const p = G.ball.own; if (!p) return null; const who = { name: p.name, ...clubWords(G.T[p.team]) }, box = Object.values(G.bench.box), top = k => box.reduce((a, b) => b[k] > a[k] ? b : a), l = [], add = (text, team) => { if (!this.said.has(text)) l.push({ text, weight: 0, team }); }, pts = top('pts'), reb = top('reb'), side = q => G.bench.pool[0].includes(q.pl) ? 0 : 1;
    if (!G.halfcourt.front) return { text: this.pick('up court', [tr('{name} brings it up for the {team}.', who), tr('Here come the {team}, {name} with the ball.', who)]), weight: 0, team: p.team };
    if (pts.pts >= 8 && box.filter(q => q.pts === pts.pts).length === 1) add(tr('{name} leads everybody with {n} points.', { name: pts.pl.name, n: pts.pts }), side(pts)); if (reb.reb >= 5) add(tr('{name} has {n} rebounds tonight.', { name: reb.pl.name, n: reb.reb }), side(reb)); if (p.st.pts >= 6 && p.st !== pts) add(tr('{name} has {n} so far.', { name: p.name, n: p.st.pts }), p.team);
    for (const t of [0, 1]) { const [m, a] = box.filter(q => side(q) === t).reduce((o, q) => [o[0] + q.fgm, o[1] + q.fga], [0, 0]); if (a >= 12) add(tr('The {team} are {made} of {taken} from the floor.', { ...clubWords(G.T[t]), made: m, taken: a }), t); }
    if (this.told !== G.score.join() && G.score[0] + G.score[1]) return { text: inPeriod(G.per, G.quarters, english('{margin} here in the {nth} quarter.'), english('{margin} here in the {nth} half.'), english('{margin} here in overtime.'), undefined, { margin: this.margin(G, G.score) }), weight: 0, team: null };
    if (!l.length) return { text: this.pick('half court', [tr('The {team} work it around.', who), tr('{name} looks the floor over.', who), tr('{name} waits for something to open up.', who)]), weight: 0, team: p.team }; const c = l[Math.floor(this.r() * l.length)]; this.said.add(c.text); return c;
  }
}
