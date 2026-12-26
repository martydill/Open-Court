// Who guards whom, how closely, and what a defense does about a screen: what the coach of each team has decided. Defense and Picks carry it out.
import { english, tr } from '../i18n.js';
export const SHOOTS = 76; // three-point rating of a man the computer's coach won't leave alone
export const SCREENS = ['', 'drop', 'switch', 'hedge'], SAID = { '': english('Screens: your team decides'), drop: english('Screens: drop back'), switch: english('Screens: switch'), hedge: english('Screens: hedge') };
const EDGE = 5, SHY = 60; // how much better a defender has to be before he moves him, and the three-point rating below which a man is left room
export class Matchups {
  // All three are for each team. men: by the key of an opponent, the key of the man told to guard him, for those who aren't with the man who plays their own position.
  // near: by the key of an opponent, 'tight' or 'loose', whoever guards him. screen: one of SCREENS, '' to leave it to the players
  constructor(G) { this.G = G; this.men = [{}, {}]; this.near = [{}, {}]; this.screen = ['', '']; }
  // Which opposing position each of the five guards. Orders about somebody on the bench wait until he is back, and whoever is left over takes whoever is left over
  order(t) {
    const { G } = this, us = G.team(t), m = [-1, -1, -1, -1, -1], free = r => !m.includes(r); for (const q of G.team(1 - t)) { const i = us.findIndex(p => p.key === this.men[t][q.key]); if (i >= 0 && m[i] < 0) m[i] = q.role; }
    m.forEach((r, i) => { if (r < 0 && free(i)) m[i] = i; }); m.forEach((r, i) => { if (r < 0) m[i] = [0, 1, 2, 3, 4].find(free); }); return m;
  }
  // p takes q, and whoever had q takes p's man. It counts from now on
  assign(t, q, p) {
    const { G } = this, m = this.order(t), i = p.role, j = m.indexOf(q.role), men = this.men[t]; if (i === j) return; [m[i], m[j]] = [m[j], m[i]];
    G.team(t).forEach((p, k) => { const q = G.team(1 - t)[m[k]]; for (const key in men) if (men[key] === p.key) delete men[key]; if (m[k] !== k) men[q.key] = p.key; else delete men[q.key]; }); G.mm[t] = m;
  }
  play(t, q, how) { if (how) this.near[t][q.key] = how; else delete this.near[t][q.key]; }
  reset(t) { this.men[t] = {}; this.near[t] = {}; this.G.mm[t] = this.order(t); }
  get plain() { return !Object.keys(this.men[0]).length && !Object.keys(this.near[0]).length; } // has the user left everybody with his own man?
  // how closely the other team means to guard him: 1 is tight, -1 gives him room. In a zone nobody belongs to anybody
  on(q) { return this.G.zone.on(1 - q.team) ? 0 : { tight: 1, loose: -1 }[this.near[1 - q.team][q.key]] || 0; }
  // the user goes through the ways to cover a screen while the other team has the ball
  next() { const { G } = this; if (G.zone.on(0)) { G.say(tr('In a zone nobody follows a screen')); return; } this.screen[0] = SCREENS[(SCREENS.indexOf(this.screen[0]) + 1) % SCREENS.length]; G.say(tr(SAID[this.screen[0]])); }
  // --------------------------------------------------------------- the computer's coach
  // At a break he puts a better defender on hot, the man who is hurting them, if he has one of about the size, and leaves room to those who can't shoot. Screens for a shooter are switched if both big men can guard somebody out there
  plan(t, hot) {
    const { G } = this; this.reset(t); this.screen[t] = ''; for (const q of G.team(1 - t)) if (q.a.three < SHY && q.role < 4) this.play(t, q, 'loose'); if (!hot) return;
    const now = G.guard(hot), best = G.team(t).filter(p => Math.abs(p.role - hot.role) < 2).reduce((a, p) => p.a.def > a.a.def ? p : a, now); if (best.a.def >= now.a.def + EDGE) this.assign(t, hot, best);
    if (hot.a.three >= SHOOTS) { this.play(t, hot, 'tight'); this.screen[t] = G.team(t).every(p => p.role < 3 || p.a.def > 62) ? 'switch' : 'hedge'; } else if (hot.role < 2) this.screen[t] = 'drop';
  }
}
