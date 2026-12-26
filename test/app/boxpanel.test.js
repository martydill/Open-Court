// What the box score of a game being played shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { game } from '../helpers.js';
const { BoxPanel, linesOf, totalOf, foulWords } = await import('../../src/app/boxpanel.js');
const all = (e, ok, out = []) => { if (!e || typeof e === 'string') return out; if (ok(e)) out.push(e); for (const k of e.kids) all(k, ok, out); return out; }, text = e => typeof e === 'string' ? e : [e.textContent || '', ...e.kids.map(text)].join(' ').replace(/\s+/g, ' ').trim();

test('the starters come first, then whoever has come on, and nobody who hasn’t', () => {
  const G = game(), [six, seven] = G.bench.pool[0].slice(5, 7), out = G.p[2].pl; G.bench.tick(30); G.bench.bring(G.p[2], seven); G.bench.tick(10); G.bench.bring(G.p[1], six); G.bench.tick(5); G.bench.line(G.bench.pool[0][7]);
  const l = linesOf(G, 0); assert.deepEqual(l.map(r => r.pl.key), [...G.bench.starters[0], seven, six].map(p => p.key)); assert.deepEqual(l.map(r => r.time), [45, 40, 30, 45, 45, 15, 5]); assert.equal(l.find(r => r.pl === out).on, false); assert.equal(l.filter(r => r.on).length, 5);
});
test('the team’s line adds them up', () => { const G = game(); Object.assign(G.p[0].st, { pts: 5, tov: 2, fgm: 2, fga: 4 }); Object.assign(G.p[3].st, { pts: 3, tov: 1, fgm: 1, fga: 1 }); const s = totalOf(linesOf(G, 0)); assert.deepEqual([s.pts, s.tov, s.fgm, s.fga, s.reb], [8, 3, 3, 5, 0]); });
test('it says how many team fouls there are, and what the next one costs', () => {
  const G = game({ len: 720 }); G.per = 1; assert.equal(foulWords(G, 1), 'Team fouls this quarter: 0.'); for (let i = 0; i < 4; i++) G.fouls.charge(G.p[5]); assert.equal(foulWords(G, 1), 'Team fouls this quarter: 4. The next one gives free throws.'); G.per = 5; assert.match(foulWords(G, 1), /in overtime: 0/); assert.match(foulWords(game({ len: 60 }), 0), /this half/);
});
test('the panel shows the game so far, and goes back to where it was opened', () => {
  clearPage(); const G = game(), log = [], app = { G, match: { show: p => log.push(p) } }; new BoxPanel(app); G.score = [7, 9]; Object.assign(G.p[1].st, { pts: 7, tov: 3 }); G.bench.tick(65); el('bx1').onclick(); assert.deepEqual(log, ['boxp']);
  const [mine, theirs] = el('bxL').kids; assert.match(text(mine), new RegExp(`${G.T[0].nick} 7`)); assert.match(text(theirs), new RegExp(`${G.T[1].nick} 9`)); const row = all(mine, e => e.tagName === 'TR').find(e => text(e).includes(G.p[1].name)); assert.match(text(row), /On the floor 1:05 7 0-0 0-0 0-0 0 0 0 0 3 0$/); assert.equal(all(mine, e => e.tagName === 'TR').length, 7);
  for (const [t, s] of [mine, theirs].entries()) { const [b] = all(s, e => e.classes.has('tbl')); assert.equal(b.attrs.tabindex, '0', 'the keyboard can scroll it'); assert.equal(b.attrs['aria-label'], `${G.T[t].nick} box score`); }
  el('bxX').onclick(); assert.equal(log.at(-1), 'pausep'); assert.equal(document.activeElement, el('bx1')); el('bx2').onclick(); el('bxX').onclick(); assert.equal(log.at(-1), 'endp'); assert.equal(document.activeElement, el('bx2'));
});
test('whoever fouled out is marked', () => { clearPage(); const G = game({ dq: 3 }), p = G.p[6], app = { G, match: { show() { } } }; new BoxPanel(app); for (let i = 0; i < 3; i++) G.fouls.charge(p); el('bx1').onclick(); const row = all(el('bxL').kids[1], e => e.tagName === 'TR').find(e => text(e).includes(p.name)); assert.match(text(row), /Out of the game .* 3$/); assert.doesNotMatch(text(row), /On the floor/); });
