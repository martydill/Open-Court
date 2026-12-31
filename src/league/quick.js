// A game nobody plays: 48 minutes, possession by possession, from the same ratings the game on the floor uses. It keeps a full box score.
import { clamp } from '../math.js';
import { misfit } from './rotation.js';
import { leanings } from '../game/traits.js'; // on the whole men lean a little away from threes, by .13
export const blank = () => ({ min: 0, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, orb: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0, pm: 0 });
export const STATS = Object.keys(blank());
const LOOK = [1.02, 1.03, 1.02, .97, 1.34]; // how often each position has the ball in his hands to finish
const HANDLE = [86, 78, 74, 64, 46]; // the ball handling to expect of each position
const CARE = [1, 1, 1, .8, .55, .35, 0]; // how freely a man still fouls, by how many he has. With six he is only waiting to be replaced
// What no rating shows: some big men see every pass and some guards chase every rebound. -1 to 1, most near 0, always the same for the same man.
export const gift = (p, k) => { const h = n => { const x = Math.sin((p.id + 1) * 127.1 + k * 311.7 + n * 74.7) * 43758.5453; return x - Math.floor(x); }; return h(1) + h(2) - 1; };
const rare = g => g + g ** 3 * 1.2; // the few who have the gift in full are something else
// One side of a game. men: [{ p, min, slot, use, hot }]: minutes to play, place in the five (null on the bench), and for games already partly played, how much more
// he shot (use) and how much better (hot) than expected. style: the coach's five tendencies. edge: added to every shot, 0 for an even game.
export function side(men, style = [0, 0, 0, 0, 0], edge = 0) {
  return { style, edge, men: men.map(({ p, min, slot = null, use = 1, hot = 0 }) => {
    const a = p.a, off = slot == null ? 0 : misfit(p.pos, slot) * .8, low = (p.tir || 0) * .05 + (p.inj ? 3.5 : 0) - ((p.mor ?? 65) - 65) * .025 + off, r = k => a[k] - low, spd = (a.spd - 5.6) * 42 + 55 - low;
    const score = Math.max(r('three') * .92, 0) * .30 + r('mid') * .22 + r('fin') * .30 + r('han') * .18;
    return { p, min, slot, tries: '', st: blank(), left: min, pf: 0, use: Math.exp(tame((score - 74) * .066)) * (p.pos === 4 ? 1 + (LOOK[4] - 1) * clamp((82 - score) / 12, 0, 1) : LOOK[p.pos]) * use, hot, three: r('three'), mid: r('mid'), fin: r('fin') + (a.dunk - 25) * .06 - 1, ft: clamp(a.ft / 100 + .015, .4, .94), han: r('han'), iq: r('iq'), spd,
      try3: clamp(.415 + (a.three - 74) * .0070 + [.02, .05, .03, -.04, -.12][p.pos] + (leanings(p).three + .13) * .07, .01, .62), def: r('def'), rim: r('blk') * .7 + r('def') * .3, blk: Math.exp((r('blk') - 60) * .039), stl: Math.exp((r('def') - 77) * .035) * [1.25, 1.15, 1, .75, .65][p.pos], orb: Math.exp((r('reb') - 60) * .022 + gift(p, 1) * .3) * [.5, .55, .85, 1.25, 1.65][p.pos], drb: Math.exp(ease((r('reb') - 60) * .012 + tame((score - 74) * .056) * .4 + rare(gift(p, 1)) * .45 + rare(gift(p, 4)) * [.8, .75, .7, .45, .4][p.pos], .75)) * [.92, .90, 1, 1.1, 1.3][p.pos], ast: Math.exp(((r('han') - HANDLE[p.pos]) * .5 + (r('iq') - 76) * .5) * .085 + tame((score - 74) * .056) * .7 + rare(gift(p, 2)) * .65 + rare(gift(p, 4)) * .95) * [2.7, 1.4, 1.15, .95, 1.1][p.pos], draw: Math.exp(tame((score - 74) * .056) * .7 + (r('fin') - 80) * .014 + gift(p, 3) * .6) * 1.04, loose: Math.exp((76 - r('han')) * .014 + (75 - r('iq')) * .010) * [1.4, 1.08, 1, .95, .9][p.pos], rash: 1.75 - a.iq / 108 + (p.pos > 2 ? .22 : 0) };
  }) };
}
const ease = (x, most) => x > most ? most + (x - most) * .35 : x;
const tame = x => x > .48 ? .48 + (x - .48) * .3 : x, mean = (l, f) => { let s = 0; for (const x of l) s += f(x); return s / l.length; };
// what five men are worth together
function unit(S, on) {
  const all = on.reduce((a, m) => a + m.use, 0); for (const m of on) m.w = Math.min(m.use, (all - m.use) * m.most); // w: his share of the shots. However good he is, a third of them is about as much as one man can take on a usual night
  const top = on.reduce((a, b) => b.rim > a.rim ? b : a), wide = mean(on, m => m.three), D = mean(on, m => m.def); return { on, wide, han: mean(on, m => m.han), pass: mean(on, m => m.iq * .5 + m.han * .5), d3: (D * .75 + mean(on, m => m.spd) * .25 - 77) * .0016, d2: (D * .55 + top.rim * .45 - 74) * .0024, press: S.style[2], orb: on.reduce((a, m) => a + m.orb, 0), drb: on.reduce((a, m) => a + m.drb, 0) };
}
// away: the visitors get no lift from the crowd. dice: { next }. Returns { score, ot, quarters, box: [[{ id, ...stats }], ...], tries }. tries: each side's shots as [[id, letters]], for charts.js: r by the rim, m from mid-range, t for three, and a capital when it went in
export function play(home, away, dice, { neutral = false, big = false } = {}) {
  const S = [home, away], R = () => dice.next(), score = [0, 0], quarters = [], lift = neutral ? [0, 0] : [.0075, -.0075]; let on = [null, null], ot = 0, ball = R() < .5 ? 0 : 1;
  // some nights everything runs through a man, and some nights nothing does
  const night = k => Math.exp((R() + R() - 1) * k); for (const s of S) for (const m of s.men) { m.use *= night(.5); m.most = .51 * night(.45); m.ast *= night(.6); m.drb *= night(.4); m.hot += (R() + R() - 1) * .05; }
  // soft: over a long season nobody is hopeless every night, and the best clubs coast against the worst
  // the better side tonight gets a little more out of everything, and more again in the playoffs, when nobody is caught unprepared
  const level = S.map(s => s.men.reduce((a, m) => a + m.p.ovr * m.min, 0) / s.men.reduce((a, m) => a + m.min, 0)), gap = (level[0] - level[1]) * (big ? .0045 : .0007), soft = big ? 0 : clamp(Math.abs(level[0] - level[1]) - 3, 0, 6) * .004 * Math.sign(level[0] - level[1]); lift[0] += gap - soft; lift[1] -= gap - soft; let left = 99; // left: trips to come in the last minutes
  const pick = (l, w) => { let sum = 0; for (const m of l) sum += w(m); let r = R() * sum; for (const m of l) if ((r -= w(m)) < 0) return m; return l[l.length - 1]; };
  // the next five: whoever is furthest behind his minutes. rest: minutes still to play, this stretch included
  const five = (s, rest, first, close) => {
    const men = s.men, was = on[s === home ? 0 : 1], okay = m => m.pf < 6, value = m => { if (first) return m.slot != null ? 9 : 0; const due = m.left / rest, over = rest <= 6 && Math.abs(score[0] - score[1]) > 19; if (over) return (m.slot != null ? 0 : 1) + (m.min > 0 ? .3 : 0) + R() * .5 - (m.p.ovr - 75) * .02; return (close && m.slot != null && m.min > 18 ? .55 : 0) + due + (was && was.on.includes(m) ? .10 : 0) + R() * .16 - (m.pf >= 5 && rest > 5 ? .6 : m.pf >= 4 && rest > 14 ? .3 : m.pf >= 3 && rest > 24 ? .3 : 0); };
    let l = men.filter(okay); if (l.length < 5) l = men; return unit(s, l.map(m => [value(m), m]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(x => x[1]));
  };
  const points = (t, m, n) => { score[t] += n; m.st.pts += n; for (const x of on[t].on) x.st.pm += n; for (const x of on[1 - t].on) x.st.pm -= n; }, foul = t => { const m = pick(on[t].on, x => x.rash * (CARE[x.pf] ?? 0)); m.pf++; m.st.pf++; return m; };
  const line = (t, m, n) => { let last = false; for (let i = 0; i < n; i++) { m.st.fta++; if (last = R() < m.ft) { m.st.ftm++; points(t, m, 1); } } return last; };
  // one trip up the floor. Returns true when the same side keeps the ball
  const trip = (t, again) => {
    const O = on[t], D = on[1 - t], s = S[t], style = s.style, edge = s.edge + lift[t] + clamp(score[1 - t] - score[t], -45, 45) * .0018 + (left < 7 ? clamp(score[1 - t] - score[t], -3, 3) * .022 : 0); // the side behind digs in, the side ahead eases off, and at the end it runs the clock down instead of looking for a good shot
    if (!again && R() < clamp(.128 - (O.han - 72) * .0015 - (O.pass - 75) * .0008 + (D.press) * .013 + (mean(D.on, m => m.def) - 77) * .0009 - edge * .15, .06, .22)) { const m = pick(O.on, x => x.loose * Math.pow(x.w, 1.25)); m.st.tov++; if (R() < .57) pick(D.on, x => x.stl).st.stl++; else if (R() < .22 && m.pf < 6) { m.st.pf++; m.pf++; } return false; }
    if (R() < .036) { foul(1 - t); return !line(t, pick(O.on, x => x.w * x.draw), 2) && R() < .15; } // a foul in the bonus
    if (R() < .062) foul(1 - t); const m = pick(O.on, x => x.w), st = m.st, down = left < 5 ? score[1 - t] - score[t] : 0, three = down === 3 ? R() < .85 : R() < clamp(m.try3 * (1 + style[1] * .13) - (again ? .22 : 0) - (down === 1 || down === 2 ? .35 : 0), 0, .8), space = (O.wide - 72) * .0008, tough = (m.use > 2.6 ? (m.use - 2.6) * .008 : 0), last = left <= 1, rush = last && down > -1 && down < 4 ? .09 : 0; // the last shot is a hard one, and there is no time for another
    if (three) {
      if (R() < .017) { foul(1 - t); return !line(t, m, 3) && R() < .2; } st.fga++; st.tpa++; const good = R() < clamp(.355 + (m.three - 77) * .0037 + space * .4 + (O.pass - 75) * .0007 - D.d3 - tough + edge - rush + m.hot, .05, .62); m.tries += good ? 'T' : 't'; if (good) { st.fgm++; st.tpm++; points(t, m, 3); if (R() < .84) assist(O, m, 1.05); return false; }
    } else {
      const rim = R() < clamp(.60 + (m.fin - m.mid) * .010 + style[4] * .07 + (again ? .25 : 0), .25, .95), hack = R() < (rim ? .150 : .040) * m.draw; const p = rim ? .602 + (m.fin - 77) * .0040 + space - D.d2 - tough + edge : .424 + (m.mid - 77) * .0037 - D.d2 * .5 - tough + edge, good = R() < clamp(p + m.hot - rush - (hack ? .30 : 0), .08, .86);
      if (hack) foul(1 - t); if (hack && !good) return !line(t, m, 2) && R() < .2; st.fga++; m.tries += rim ? good ? 'R' : 'r' : good ? 'M' : 'm'; if (good) { st.fgm++; points(t, m, 2); if (hack) line(t, m, 1); if (R() < (rim ? .56 : .44)) assist(O, m, 1); return false; }
      if (R() < (rim ? .27 : .08) * clamp(D.on.reduce((a, x) => a + x.blk, 0) / 5, .4, 2.2)) pick(D.on, x => x.blk).st.blk++;
    }
    if (last) return false; if (R() < clamp(.236 * Math.pow(O.orb / 5.6 / (D.drb / 6), .55) * (1 + style[3] * .16), .10, .45)) { const r = pick(O.on, x => x.orb); r.st.orb++; r.st.reb++; return true; } if (R() < .92) pick(D.on, x => x.drb).st.reb++; return false; // or it goes out of bounds
  };
  const assist = (O, m, k) => { if (R() < clamp(k * (1 + (O.pass - 75) * .012), .4, 1.2)) { const l = O.on.filter(x => x !== m); pick(l, x => x.ast).st.ast++; } };
  const quick = 1 + (home.style[0] + away.style[0]) * .022; let owed = 0;
  const stretch = (mins, rest, first, close) => { on = [five(home, rest, first, close), five(away, rest, first, close)]; for (const u of on) for (const m of u.on) { m.st.min += mins; m.left -= mins; } owed += mins * 4.13 * quick; for (; owed > 0; owed--) { left = close && rest === mins ? owed : 99; let again = false; for (let i = 0; i < 5; i++) if (!(again = trip(ball, again))) break; ball = 1 - ball; } };
  // men come and go every four minutes and once in between, after one, two or three, so that they play whole minutes, odd ones as often as even
  for (let q = 0; q < 4; q++) { const was = score.slice(); for (let i = 0; i < 3; i++) { const rest = 48 - q * 12 - i * 4, cut = 1 + Math.floor(R() * 3); for (const [mins, to] of [[cut, rest], [4 - cut, rest - cut]]) stretch(mins, to, i === 0 && q % 2 === 0, rest <= 4 && Math.abs(score[0] - score[1]) < 12); } quarters.push([score[0] - was[0], score[1] - was[1]]); }
  while (score[0] === score[1]) { const was = score.slice(); ot++; const cut = 2 + Math.floor(R() * 2); stretch(cut, 5, false, true); stretch(5 - cut, 5 - cut, false, true); quarters.push([score[0] - was[0], score[1] - was[1]]); }
  return { score, ot, quarters, box: S.map(s => s.men.filter(m => m.st.min > 0).map(m => ({ id: m.p.id, gs: m.slot != null ? 1 : 0, ...m.st }))), tries: S.map(s => s.men.filter(m => m.tries).map(m => [m.p.id, m.tries])) };
}
