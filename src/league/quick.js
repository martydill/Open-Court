// A game nobody plays: 48 minutes, possession by possession, from the same ratings the game on the floor uses. It keeps a full box score.
import { clamp } from '../math.js';
import { misfit } from './rotation.js';
export const blank = () => ({ min: 0, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, orb: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0, pm: 0 });
export const STATS = Object.keys(blank());
const LOOK = [1.04, 1.04, 1.02, .98, 1.0]; // how often each position has the ball in his hands to finish
// One side of a game. men: [{ p, min, slot, use, hot }]: minutes to play, place in the five (null on the bench), and for games already partly played, how much more
// he shot (use) and how much better (hot) than expected. style: the coach's five tendencies. edge: added to every shot, 0 for an even game.
export function side(men, style = [0, 0, 0, 0, 0], edge = 0) {
  return { style, edge, men: men.map(({ p, min, slot = null, use = 1, hot = 0 }) => {
    const a = p.a, off = slot == null ? 0 : misfit(p.pos, slot) * .8, low = (p.tir || 0) * .05 + (p.inj ? 3.5 : 0) - ((p.mor ?? 65) - 65) * .025 + off, r = k => a[k] - low, spd = (a.spd - 5.6) * 42 + 55 - low;
    const score = Math.max(r('three') * .92, 0) * .30 + r('mid') * .22 + r('fin') * .30 + r('han') * .18;
    return { p, min, slot, st: blank(), left: min, pf: 0, use: Math.exp(tame((score - 74) * .056)) * LOOK[p.pos] * use, hot, three: r('three'), mid: r('mid'), fin: r('fin') + (a.dunk ? 2 : -1), ft: clamp(a.ft / 100 + .015, .4, .94), han: r('han'), iq: r('iq'), spd,
      try3: clamp(.40 + (a.three - 74) * .0082 + [.02, .05, .03, -.04, -.12][p.pos], .01, .72), def: r('def'), rim: r('blk') * .7 + r('def') * .3, blk: Math.exp((r('blk') - 60) * .042), stl: Math.exp((r('def') - 77) * .035) * [1.25, 1.15, 1, .75, .65][p.pos], orb: Math.exp((r('reb') - 60) * .026) * [.5, .55, .85, 1.35, 1.65][p.pos], drb: Math.exp((r('reb') - 60) * .015) * [.82, .84, 1, 1.18, 1.28][p.pos], ast: Math.exp((r('han') * .55 + r('iq') * .45 - 74) * .072) * [1.7, 1.05, .9, .7, .75][p.pos], loose: Math.exp((76 - r('han')) * .018 + (75 - r('iq')) * .010), rash: 1.75 - a.iq / 108 + (p.pos > 2 ? .22 : 0) };
  }) };
}
const tame = x => x > .38 ? .38 + (x - .38) * .3 : x, mean = (l, f) => { let s = 0; for (const x of l) s += f(x); return s / l.length; };
// what five men are worth together
function unit(S, on) {
  const all = on.reduce((a, m) => a + m.use, 0); for (const m of on) m.w = Math.min(m.use, (all - m.use) * .5); // w: his share of the shots. However good he is, a third of them is about as much as one man can take
  const top = on.reduce((a, b) => b.rim > a.rim ? b : a), wide = mean(on, m => m.three), D = mean(on, m => m.def); return { on, wide, han: mean(on, m => m.han), pass: mean(on, m => m.iq * .5 + m.han * .5), d3: (D * .75 + mean(on, m => m.spd) * .25 - 77) * .0016, d2: (D * .55 + top.rim * .45 - 74) * .0024, press: S.style[2], orb: on.reduce((a, m) => a + m.orb, 0), drb: on.reduce((a, m) => a + m.drb, 0) };
}
// away: the visitors get no lift from the crowd. dice: { next }. Returns { score, ot, quarters, box: [[{ id, ...stats }], ...] }
export function play(home, away, dice, { neutral = false } = {}) {
  const S = [home, away], R = () => dice.next(), score = [0, 0], quarters = [], lift = neutral ? [0, 0] : [.0075, -.0075]; let on = [null, null], ot = 0, ball = R() < .5 ? 0 : 1;
  const pick = (l, w) => { let sum = 0; for (const m of l) sum += w(m); let r = R() * sum; for (const m of l) if ((r -= w(m)) < 0) return m; return l[l.length - 1]; };
  // the next five: whoever is furthest behind his minutes. rest: minutes still to play, this stretch included
  const five = (s, rest, first, close) => {
    const men = s.men, was = on[s === home ? 0 : 1], okay = m => m.pf < 6, value = m => { if (first) return m.slot != null ? 9 : 0; const due = m.left / rest; return (close && m.slot != null && m.min > 18 ? .55 : 0) + due + (was && was.on.includes(m) ? .10 : 0) + R() * .16 - (m.pf >= 5 && rest > 5 ? .6 : m.pf >= 4 && rest > 14 ? .3 : m.pf >= 3 && rest > 24 ? .3 : 0); };
    let l = men.filter(okay); if (l.length < 5) l = men; return unit(s, l.map(m => [value(m), m]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(x => x[1]));
  };
  const points = (t, m, n) => { score[t] += n; m.st.pts += n; for (const x of on[t].on) x.st.pm += n; for (const x of on[1 - t].on) x.st.pm -= n; }, foul = t => { const m = pick(on[t].on, x => x.rash); m.pf++; m.st.pf++; return m; };
  const line = (t, m, n) => { let last = false; for (let i = 0; i < n; i++) { m.st.fta++; if (last = R() < m.ft) { m.st.ftm++; points(t, m, 1); } } return last; };
  // one trip up the floor. Returns true when the same side keeps the ball
  const trip = (t, again) => {
    const O = on[t], D = on[1 - t], s = S[t], style = s.style, edge = s.edge + lift[t] + clamp(score[1 - t] - score[t], -25, 25) * .0016; // the side behind digs in, the side ahead eases off
    if (!again && R() < clamp(.128 - (O.han - 72) * .0015 - (O.pass - 75) * .0008 + (D.press) * .013 + (mean(D.on, m => m.def) - 77) * .0009 - edge * .15, .06, .22)) { const m = pick(O.on, x => x.loose * Math.pow(x.w, 1.25)); m.st.tov++; if (R() < .57) pick(D.on, x => x.stl).st.stl++; else if (R() < .22) { m.st.pf++; m.pf++; } return false; }
    if (R() < .036) { foul(1 - t); return !line(t, pick(O.on, x => x.w), 2) && R() < .15; } // a foul in the bonus
    if (R() < .062) foul(1 - t); const m = pick(O.on, x => x.w), st = m.st, three = R() < clamp(m.try3 * (1 + style[1] * .13) - (again ? .22 : 0), 0, .8), space = (O.wide - 72) * .0008, tough = (m.use > 2.6 ? (m.use - 2.6) * .008 : 0);
    if (three) {
      if (R() < .017) { foul(1 - t); return !line(t, m, 3) && R() < .2; } st.fga++; st.tpa++; if (R() < clamp(.349 + (m.three - 77) * .0039 + space * .4 + (O.pass - 75) * .0007 - D.d3 - tough + edge + m.hot, .05, .62)) { st.fgm++; st.tpm++; points(t, m, 3); if (R() < .84) assist(O, m, 1.05); return false; }
    } else {
      const rim = R() < clamp(.60 + (m.fin - m.mid) * .010 + style[4] * .07 + (again ? .25 : 0), .25, .95), hack = R() < (rim ? .150 : .040); const p = rim ? .602 + (m.fin - 77) * .0040 + space - D.d2 - tough + edge : .424 + (m.mid - 77) * .0037 - D.d2 * .5 - tough + edge, good = R() < clamp(p + m.hot - (hack ? .30 : 0), .08, .86);
      if (hack) foul(1 - t); if (hack && !good) return !line(t, m, 2) && R() < .2; st.fga++; if (good) { st.fgm++; points(t, m, 2); if (hack) line(t, m, 1); if (R() < (rim ? .56 : .44)) assist(O, m, 1); return false; }
      if (R() < (rim ? .27 : .08) * clamp(D.on.reduce((a, x) => a + x.blk, 0) / 5, .4, 2.2)) pick(D.on, x => x.blk).st.blk++;
    }
    if (R() < clamp(.236 * Math.pow(O.orb / 5.6 / (D.drb / 6), .55) * (1 + style[3] * .16), .10, .45)) { const r = pick(O.on, x => x.orb); r.st.orb++; r.st.reb++; return true; } if (R() < .92) pick(D.on, x => x.drb).st.reb++; return false; // or it goes out of bounds
  };
  const assist = (O, m, k) => { if (R() < clamp(k * (1 + (O.pass - 75) * .012), .4, 1.2)) { const l = O.on.filter(x => x !== m); pick(l, x => x.ast).st.ast++; } };
  const quick = 1 + (home.style[0] + away.style[0]) * .022; let owed = 0;
  const stretch = (mins, rest, first, close) => { on = [five(home, rest, first, close), five(away, rest, first, close)]; for (const u of on) for (const m of u.on) { m.st.min += mins; m.left -= mins; } owed += mins * 4.13 * quick; for (; owed > 0; owed--) { let again = false; for (let i = 0; i < 5; i++) if (!(again = trip(ball, again))) break; ball = 1 - ball; } };
  for (let q = 0; q < 4; q++) { const was = score.slice(); for (let i = 0; i < 6; i++) { const rest = 48 - q * 12 - i * 2; stretch(2, rest, q === 0 && i < 2 || q === 2 && i < 2, rest <= 4 && Math.abs(score[0] - score[1]) < 12); } quarters.push([score[0] - was[0], score[1] - was[1]]); }
  while (score[0] === score[1]) { const was = score.slice(); ot++; for (let i = 0; i < 2; i++) stretch(2.5, 5 - i * 2.5, false, true); quarters.push([score[0] - was[0], score[1] - was[1]]); }
  return { score, ot, quarters, box: S.map(s => s.men.filter(m => m.st.min > 0).map(m => ({ id: m.p.id, gs: m.slot != null ? 1 : 0, ...m.st }))) };
}
