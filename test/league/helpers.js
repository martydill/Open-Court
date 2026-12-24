// Leagues to test with. A seed fixes everything that happens in one.
import { Franchise } from '../../src/league/franchise.js';
export const league = (seed = 1, user = 4, settings) => Franchise.create({ seed, user, settings });
export const user = L => L.s.user;
// let days go by as somebody would who only presses the button
export function days(L, done) { const { s } = L; for (let i = 0; !done(s); i++) { if (i > 400) throw new Error('the calendar is stuck'); if (L.illegal()) L.tidy(); const r = L.playDay(); if (r.why) throw new Error(r.why); } return L; }
export const started = (seed, who) => { const L = league(seed, who); L.open(); return L; };
export const season = L => { if (L.s.phase === 'pre') { L.tidy(); L.open(); } return days(L, s => s.phase !== 'reg'); };
export const playoffs = L => days(L, s => s.phase !== 'post');
export function summer(L, each = () => { }) { L.toDraft(); each('draft'); L.draft.run(true); L.toOptions(); each('opts'); L.toFreeAgency(); each('fa'); while (L.s.phase === 'fa') L.summerDay(); each('pre'); return L; }
export const year = (L, each) => summer(playoffs(season(L)), each);
export const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
