// What the announcer says about a game. He goes by the play-by-play (game/log.js) and by what he sees, and only finds the words; when they are shown is up to announcer.js.
// Everything here gives { text, weight, team }, or null when there is nothing to say. weight: 0 is only worth it while nothing else happens, 1 a miss or a rebound, 2 a turning point, 3 a basket or the end of a period.
import { feet } from '../game/areas.js';
import { nth, periodName, shotName } from '../game/log.js';
const NTH = ['first', 'second', 'third'], RUN = 8, DEEP = 30; // RUN: this many points in a row are worth a word; DEEP: feet
const MARKS = [[60, 'One minute'], [30, 'Thirty seconds'], [10, 'Ten seconds']]; // when the last period has this many seconds left
const seconds = s => { const n = Math.ceil(s); return n > 1 ? `${n} seconds` : 'a second'; };
const TWOS = { // by the name of the move, as in moves.js: on its way, in, and out
  hook: [n => `${n} with the hook...`, n => `The hook drops for ${n}.`, n => `${n} can’t get the hook to fall.`],
  float: [n => `${n} floats one up...`, n => `The floater is good for ${n}.`, n => `The floater won’t go for ${n}.`],
  fade: [n => `${n} fades away...`, n => `${n} hits the fadeaway!`, n => `${n} is off with the fadeaway.`],
  onefoot: [n => `${n}, off one leg...`, n => `${n} drops it in off one leg!`, n => `The one-legged fadeaway is off for ${n}.`],
  stepback: [n => `${n} steps back...`, n => `${n} steps back and hits!`, n => `The stepback won’t go for ${n}.`],
  pullup: [n => `${n} pulls up...`, n => `${n} pulls up and knocks it down.`, n => `The pull-up is no good for ${n}.`]
};
export class Commentary {
  // r: his dice, which are not the game's. was: the score before the last basket, and before: the same, but from before the first of several free throws; told: the score when he last gave it; run: points in a row for each side; used: the last way he put each kind of thing; said: remarks he has made
  constructor(r = Math.random) { this.r = r; this.was = [0, 0]; this.before = [0, 0]; this.told = ''; this.run = [0, 0]; this.used = {}; this.said = new Set(); }
  // one way of putting it, but not the same twice running
  pick(key, ways) { let i = Math.floor(this.r() * ways.length); if (i === this.used[key] && ways.length > 1) i = (i + 1) % ways.length; this.used[key] = i; return ways[i]; }
  // --------------------------------------------------------------- the play-by-play
  // l: a line that has just been written. G: the game as it is now
  line(G, l) {
    const say = (weight, ...ways) => ({ text: this.pick(l.kind, ways), weight, team: l.team }), { by, on, from } = l;
    switch (l.kind) {
      case 'made': return this.made(G, l);
      case 'miss': return this.missed(l);
      case 'block': return say(2, `Blocked by ${by}!`, `${by} sends it away!`, `${by} says no to ${on}!`, `${on} is turned away by ${by}!`);
      case 'board': return l.off ? say(1, `${by} keeps it alive!`, `Offensive rebound, ${by}.`, `${by} gets there first. Another chance!`) : say(1, `${by} with the rebound.`, `${by} pulls it down.`, `Rebound, ${by}.`);
      case 'steal': return from ? say(2, `Stolen by ${by}!`, `${by} takes it from ${from}!`, `${from} loses it to ${by}!`) : say(2, `${by} comes up with it!`, `Stolen by ${by}!`);
      case 'loose': return say(2, `${by} loses the ball!`, `${by} can’t hang on to it!`, `It gets away from ${by}!`);
      case 'foul': { const who = l.shooting ? `${by} fouls ${on} on the shot.` : l.loose ? this.pick('scramble', [`${by} runs into ${on} going after it. Loose-ball foul.`, `Loose-ball foul on ${by}.`]) : this.pick('foul', [`${by} fouls ${on}.`, `The whistle goes against ${by}.`, `Foul on ${by}.`]); return { text: who + this.trouble(l), weight: 2, team: l.team }; }
      case 'held': return say(2, `Held ball! ${by} and ${on} will jump for it.`, `${by} has a hand on it, so does ${on}, and nobody lets go. Jump ball!`);
      case 'charge': { const { text } = say(2, `Offensive foul on ${by}! ${on} stood his ground.`, `${by} runs over ${on}. Offensive foul!`); return { text: text + this.trouble(l), weight: 2, team: l.team }; }
      case 'sub': return say(0, `${by} checks in for ${l.off}.`, `${l.off} sits down, and ${by} comes on.`);
      case 'end': return this.ended(G, l);
      default: return { text: `${l.txt}.${l.score ? this.tail(G, l) : ''}`, weight: l.score ? 3 : 2, team: l.team };
    }
  }
  trouble({ n, gone, risk }) { return gone ? ' And that’s all for him, he has fouled out!' : risk ? ' One more and he is out of the game.' : n > 2 ? ` That’s his ${nth(n)}.` : ''; }
  made(G, l) {
    const { by: n, from, shot: s } = l, mark = s.mark; if (s.ft) return this.freeThrow(G, l, true); let text;
    if (s.given) text = `The basket counts for ${n}.`; else if (s.dunk) text = s.from ? from ? `${from} throws it up, ${n} throws it down!` : `The lob to ${n}, and he slams it!` : s.over ? this.pick('on', [`${n} dunks it right over ${s.over}!`, `${n} throws it down on ${s.over}!`, `${s.over} is in the way, and ${n} dunks it anyway!`]) : this.pick('dunk', [`${n} throws it down!`, `${n} with the slam!`, `What a dunk by ${n}!`, `${n} takes it to the rim and dunks it!`]);
    else if (s.pts === 3) text = mark && feet(mark) >= DEEP ? this.pick('deep', [`From way out, ${n}... yes!`, `${n} from another area code!`, `${feet(mark)} feet out, and ${n} hits it!`]) : this.pick('three', [`${n} hits the three!`, `${n} knocks it down!`, `${n} for three. Good!`, `${n} buries the three!`]);
    else if (s.kind === 'tip') text = `${n} tips it in!`; else if (s.over) text = this.pick('through', [`${n} goes right through ${s.over} and scores!`, `${n} takes the bump from ${s.over} and finishes!`, `Contact with ${s.over}, and ${n} still gets it to go!`]); else if (TWOS[s.kind]) text = TWOS[s.kind][1](n); else if (s.kind === 'reverse') text = `${n} with the reverse!`; else if (s.name === 'layup') text = this.pick('layup', [`${n} lays it in.`, `${n} gets to the rim and scores.`, `${n} finishes inside.`]);
    else text = this.pick('jumper', [`${n} hits the jumper.`, `${n} knocks it down${mark ? ` from ${feet(mark)} feet` : ''}.`, `The jumper is good for ${n}.`]);
    if (from && !(s.dunk && s.from)) text += this.pick('assist', [` ${from} found him.`, ` ${from} with the assist.`, ` Nice pass by ${from}.`]);
    if (l.clock <= 0) text = `At the buzzer! ${text}`; if (s.fouled) text += ' And he was fouled!'; return { text: text + this.tail(G, l, (s.line || s.by.st).pts), weight: 3, team: l.team };
  }
  freeThrow(G, l, good) { const { by: n, shot: { of } } = l, only = !of || of[1] === 1, which = only ? 'the free throw' : `the ${NTH[of[0] - 1]}`, last = !of || of[0] === of[1], text = good ? this.pick('ft', [`${n} makes ${which}.`, `${n} hits ${which}.`]) : `${n} misses ${which}.`; if (last && !good) this.before = this.was; return { text: good ? text + this.tail(G, l, 0, last) : text, weight: last ? 2 : 1, team: l.team }; }
  missed(l) {
    const { by: n, shot: s } = l; if (s.ft) return this.freeThrow(null, l, false); let text;
    if (s.dunk) text = `${n} misses the dunk!`; else if (s.over) text = this.pick('stood', [`${n} goes into ${s.over} and can’t finish.`, `${s.over} stands his ground, and ${n} misses.`]); else if (s.pts === 3) text = this.pick('off', [`${n} misses the three.`, `The three is no good for ${n}.`, `${n} can’t hit from deep.`]); else if (TWOS[s.kind]) text = TWOS[s.kind][2](n); else if (s.name === 'layup' || s.kind === 'tip') text = this.pick('rim', [`${n} can’t finish.`, `It won’t go down for ${n}.`]); else text = this.pick('short', [`${n} misses the jumper.`, `No good from ${n}.`]);
    return { text, weight: 1, team: l.team };
  }
  // what a basket means, in a sentence of its own. pts: what the man has now; whole: false while he has free throws left
  tail(G, l, pts = 0, whole = true) {
    const { score, team: t } = l, u = 1 - t, got = score[t] - this.was[t], old = this.before, before = old[t] - old[u], up = score[t] - score[u], nick = G.T[t].nick, run = this.run[t] + got; this.was = score.slice(); this.run[t] = run; this.run[u] = 0; if (!whole) return ''; this.before = this.was;
    if (!old[0] && !old[1]) return ` The ${nick} are on the board first.`; if (!up) { this.told = score.join(); return ` We’re tied at ${score[t]}.`; } if (before <= 0 && up > 0) { this.told = score.join(); return ` The ${nick} lead, ${score[t]} to ${score[u]}.`; }
    if (l.per >= G.quarters && l.clock < 60 && l.clock > 0) return ` ${this.margin(G, score)} with ${seconds(l.clock)} left.`; if (run >= RUN && run - got < RUN) return ` That’s ${run} straight for the ${nick}.`; if (pts >= 10 && Math.floor(pts / 10) > Math.floor((pts - got) / 10)) return ` He has ${pts}.`;
    return this.r() < .25 ? ` ${this.count(G, score)}` : '';
  }
  count(G, score) { this.told = score.join(); const t = score[1] > score[0] ? 1 : 0; return `${G.T[t].nick} ${score[t]}, ${G.T[1 - t].nick} ${score[1 - t]}.`; }
  margin(G, score) { this.told = score.join(); const d = score[0] - score[1]; return d ? `The ${G.T[d > 0 ? 0 : 1].nick} are up ${Math.abs(d)}` : 'It’s all even'; }
  ended(G, l) {
    const { score } = l, w = score[0] > score[1] ? 0 : 1; if (G.over) return { text: `It’s all over! The ${G.T[w].nick} win it, ${score[w]} to ${score[1 - w]}.`, weight: 3, team: w };
    return { text: l.per >= G.quarters ? `Tied at ${score[0]}, and we’re going to ${l.per > G.quarters ? 'another overtime' : 'overtime'}!` : `That’s the end of the ${periodName(l.per, G.quarters)}. ${score[0] === score[1] ? `We’re tied at ${score[0]}.` : this.count(G, score)}`, weight: 3, team: null };
  }
  // --------------------------------------------------------------- what he sees
  welcome(G, place) { const h = G.o.host ? 1 : 0; return { text: `Welcome to ${place}. The ${G.T[h].nick} take on the ${G.T[1 - h].nick}.`, weight: 2, team: null }; }
  // a shot has just gone up. Those at the rim are over before he can say anything
  shot(s) {
    const n = (s.line || s.by.st).pl.name, say = text => ({ text, weight: 0, team: s.team }); if (s.ft || s.dunk) return null; if (s.pts === 3) return say(s.mark && feet(s.mark) >= DEEP ? `${n} from way out...` : this.pick('up', [`${n} for three...`, `${n} from deep...`, `${n} lets it fly...`]));
    return TWOS[s.kind] ? say(TWOS[s.kind][0](n)) : /layup|tip/.test(shotName(s, s.mark)) ? null : say(`${n} with the jumper...`);
  }
  // the clock was at `was` a moment ago, in the same period
  clock(G, was) { if (G.per < G.quarters) return null; const m = MARKS.find(([s]) => was > s && G.toGo <= s); return m ? { text: `${m[1]} to go. ${this.margin(G, G.score)}.`, weight: 1, team: null } : null; }
  start(G) { return { text: G.per > G.quarters ? 'Overtime is under way.' : `The ${periodName(G.per, G.quarters)} is under way. ${this.margin(G, G.score)}.`, weight: 1, team: null }; }
  winding() { return { text: this.pick('sc', ['Five to shoot.', 'The shot clock is winding down.']), weight: 0, team: null }; }
  // Something to say while nothing happens. Each remark is made once, unless the numbers have changed
  idle(G) {
    const p = G.ball.own; if (!p) return null; const box = Object.values(G.bench.box), top = k => box.reduce((a, b) => b[k] > a[k] ? b : a), l = [], add = (text, team) => { if (!this.said.has(text)) l.push({ text, weight: 0, team }); }, pts = top('pts'), reb = top('reb'), side = q => G.bench.pool[0].includes(q.pl) ? 0 : 1;
    if (!G.halfcourt.front) return { text: this.pick('up court', [`${p.name} brings it up for the ${G.T[p.team].nick}.`, `Here come the ${G.T[p.team].nick}, ${p.name} with the ball.`]), weight: 0, team: p.team };
    if (pts.pts >= 8 && box.filter(q => q.pts === pts.pts).length === 1) add(`${pts.pl.name} leads everybody with ${pts.pts} points.`, side(pts)); if (reb.reb >= 5) add(`${reb.pl.name} has ${reb.reb} rebounds tonight.`, side(reb)); if (p.st.pts >= 6 && p.st !== pts) add(`${p.name} has ${p.st.pts} so far.`, p.team);
    for (const t of [0, 1]) { const [m, a] = box.filter(q => side(q) === t).reduce((o, q) => [o[0] + q.fgm, o[1] + q.fga], [0, 0]); if (a >= 12) add(`The ${G.T[t].nick} are ${m} of ${a} from the floor.`, t); }
    if (this.told !== G.score.join() && G.score[0] + G.score[1]) return { text: `${this.margin(G, G.score)} here in ${G.per > G.quarters ? 'overtime' : `the ${periodName(G.per, G.quarters)}`}.`, weight: 0, team: null };
    if (!l.length) return { text: this.pick('half court', [`The ${G.T[p.team].nick} work it around.`, `${p.name} looks the floor over.`, `${p.name} waits for something to open up.`]), weight: 0, team: p.team }; const c = l[Math.floor(this.r() * l.length)]; this.said.add(c.text); return c;
  }
}
