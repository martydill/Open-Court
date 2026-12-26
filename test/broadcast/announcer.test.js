// The announcer: what he says about a play, and when it is on the screen.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { game, empty, put, DT, HOOP } from '../helpers.js';
import { REPLAYS } from '../replay.js';
const { Announcer } = await import('../../src/broadcast/announcer.js'), { Commentary } = await import('../../src/broadcast/commentary.js');

const always = v => () => v, talk = () => new Commentary(always(.5)); // .5: he doesn't add the score just for the sake of it
// a line of the play-by-play, as the game has it
const line = (G, o) => ({ per: 4, clock: 100, team: 0, txt: '', ...o }), shot = (G, more = {}) => ({ by: G.p[0], line: G.p[0].st, team: 0, pts: 2, name: 'shot', mark: { x: 0, o: 5, pts: 2 }, ...more });
const basket = (G, W, team, pts, o = {}) => { G.score[team] += pts; const p = G.p[team * 5], s = shot(G, { by: p, line: p.st, team, pts, ...o.shot }); p.st.pts += pts; return W.line(G, line(G, { kind: 'made', team, by: p.name, shot: s, score: G.score.slice(), ...o, shot: s })).text; };

describe('what a basket means', () => {
  test('is the first points, the lead, a tie, or nothing much', () => { const G = empty(), W = talk(), [a, b] = G.T.map(t => t.nick); assert.match(basket(G, W, 0, 2), new RegExp(`The ${a} are on the board first\\.$`)); assert.match(basket(G, W, 1, 2), /We’re tied at 2\.$/); assert.match(basket(G, W, 1, 3), new RegExp(`The ${b} lead, 5 to 2\\.$`)); assert.doesNotMatch(basket(G, W, 1, 2), /lead|tied|7/); });
  test('is a run, once', () => { const G = empty(), W = talk(), run = [3, 3, 2, 2].map(n => /That’s (\d+) straight/.exec(basket(G, W, 0, n))?.[1]); assert.deepEqual(run, [undefined, undefined, '8', undefined]); });
  test('is a round number for him', () => { const G = empty(), W = talk(); G.p[0].st.pts = 7; G.score = [20, 2]; W.was = W.before = [20, 2]; assert.match(basket(G, W, 0, 3), /He has 10\.$/); assert.doesNotMatch(basket(G, W, 0, 2), /He has/); });
  test('late in the game is how much there is to make up, and in how long', () => { const G = empty(), W = talk(); G.score = [20, 10]; W.was = W.before = [20, 10]; assert.match(basket(G, W, 1, 3, { clock: 11.2 }), new RegExp(`The ${G.T[0].nick} are up 7 with 12 seconds left\\.$`)); assert.match(basket(G, W, 1, 3, { clock: 0 }), /^At the buzzer!/); });
  test('waits for the last of his free throws, and goes by the score before the first', () => { const G = empty(), W = talk(); G.score = [4, 5]; W.was = W.before = [4, 5]; const one = i => basket(G, W, 0, 1, { shot: { ft: true, of: [i, 2] } }); assert.match(one(1), /the first\.$/); assert.match(one(2), new RegExp(`the second\\. The ${G.T[0].nick} lead, 6 to 5\\.$`)); });
});

describe('the words', () => {
  test('are never the same twice running', () => { const G = empty(), W = talk(), l = line(G, { kind: 'block', by: 'A', on: 'B' }); assert.notEqual(W.line(G, l).text, W.line(G, l).text); });
  test('for a held ball and a loose-ball foul name whoever was in it', () => { const G = empty(), W = talk(); for (let i = 0; i < 4; i++) { const t = W.line(G, line(G, { kind: 'held', team: null, by: 'A', on: 'B' })).text; assert.match(t, /A\b.*B\b/); assert.match(t, /jump/i); assert.match(W.line(G, line(G, { kind: 'foul', by: 'A', on: 'B', loose: true, n: 1 })).text, /oose-ball foul/); } });
  test('for his third foul and his last say so', () => { const G = empty(), W = talk(), foul = o => W.line(G, line(G, { kind: 'foul', by: 'A', on: 'B', ...o })).text; assert.doesNotMatch(foul({ n: 1 }), /That’s/); assert.match(foul({ n: 3 }), /That’s his 3rd\.$/); assert.match(foul({ n: 5, risk: true }), /One more and he is out/); assert.match(foul({ n: 6, gone: true }), /fouled out!$/); });
  test('for anything he has none for are those of the play-by-play', () => { const G = empty(), W = talk(); assert.equal(W.line(G, line(G, { txt: 'Shot clock violation' })).text, 'Shot clock violation.'); });
  test('for a shot on its way are for those from outside only', () => { const G = empty(), W = talk(), n = G.p[0].name; assert.equal(W.shot(shot(G)).text, `${n} with the jumper...`); assert.equal(W.shot(shot(G, { kind: 'hook' })).text, `${n} with the hook...`); assert.equal(W.shot(shot(G, { pts: 3, mark: { x: 0, o: 11, pts: 3 } })).text, `${n} from way out...`); for (const o of [{ name: 'layup' }, { dunk: true }, { kind: 'tip' }, { ft: true }]) assert.equal(W.shot(shot(G, o)), null); });
  test('for the clock come in the last period only', () => { const G = empty(), W = talk(); G.clock = 29.9; G.per = 3; assert.equal(W.clock(G, 30.1), null); G.per = 4; assert.match(W.clock(G, 30.1).text, /^Thirty seconds to go\./); assert.equal(W.clock(G, 29.95), null); });
  test('fill a silence, and make a remark once', () => {
    const G = empty(), W = talk(), p = put(G.p[0], 0, 5), q = G.p[6]; assert.equal(W.idle(G), null); G.phase = 'live'; G.poss = 0; G.give(p); assert.ok(W.idle(G).text.includes(p.name), 'on his way up'); G.halfcourt.front = true; q.st.pts = 9; G.score = [0, 9]; assert.match(W.idle(G).text, /are up 9 here in the 1st quarter/); const top = `${q.name} leads everybody with 9 points.`; assert.deepEqual([W.idle(G).text, W.idle(G).text].map(t => t === top), [true, false]);
  });
});

// what one seed's announcer says over a whole game. o: for the game
function hear(o, before = () => { }) {
  clearPage(); el('an1').checked = true; const G = game({ ...o }), app = { G, demo: false, host: 0, teams: G.T }; let r = 1; const A = new Announcer(app, () => (r = r * 16807 % 2147483647) / 2147483647), said = [], { show } = A; A.show = function (c) { said.push({ ...c, at: G.t }); show.call(this, c); }; before({ G, A, app });
  return { G, A, app, said, play(sec = 900) { for (let i = 0; i < sec * 60 && !G.over; i++) { G.step(DT); A.watch(G); G.ev.length = 0; A.step(DT); } for (let i = 0; i < 120 && G.over; i++) A.step(DT); } };
}
const rows = () => el('an').kids.filter(e => !e.gone).map(e => e.textContent);

describe('a whole game', () => {
  const { G, said, play } = hear({ ...REPLAYS.overtime.opts, tip: true }); play(); const all = said.map(c => c.text);
  test('has a beginning, overtime and an end', () => { assert.match(all[0], /^Welcome to /); assert.ok(all.some(t => /we’re going to overtime!/.test(t))); assert.ok(all.includes('Overtime is under way.')); const w = G.score[0] > G.score[1] ? 0 : 1; assert.equal(all.at(-1), `It’s all over! The ${G.T[w].nick} win it, ${G.score[w]} to ${G.score[1 - w]}.`); });
  test('makes sense in every line', () => { for (const t of all) { assert.ok(!/undefined|null|NaN|\[object/.test(t), t); assert.match(t, /[.!?]$/); assert.ok(t.length < 150, t); } });
  test('leaves out no basket, and time to read', () => { const score = G.log.list.filter(l => l.score && !l.shot?.ft).length; assert.equal(said.filter(c => c.weight === 3).length, score); said.forEach((c, i) => { if (i) assert.ok(c.at - said[i - 1].at > .35 || G.over && i === said.length - 1, c.text); }); assert.ok(said.length > G.log.list.length / 2); });
});
test('he changes nothing about a game', () => { const o = { seed: 5, len: 60, tip: true }, a = hear(o), b = game(o); a.play(20); for (let i = 0; i < 1200; i++) { b.step(DT); b.ev.length = 0; } assert.deepEqual([a.G.score, a.G.clock, a.G.ball.x, a.G.rnd()], [b.score, b.clock, b.ball.x, b.rnd()]); });

describe('the screen', () => {
  const start = () => { const s = hear({}); return { ...s, tell: (text, weight = 1, team = 0) => s.A.next.push({ text, weight, team, t: 0 }), pass(sec) { for (let i = 0; i < Math.round(sec * 60); i++) s.A.step(DT); } }; };
  test('has two lines, in the colour of whose doing it was, and clears by itself', () => { const { tell, pass, G } = start(); for (const t of ['a', 'b', 'c']) { tell(t, 1, 1); pass(1.2); } assert.deepEqual(rows(), ['b', 'c']); assert.equal(el('an').kids.at(-1).style['--k'], G.T[1].col[0]); pass(5); assert.deepEqual(rows(), []); });
  test('gives up on what is stale or has been overtaken, but never on a basket', () => { const { tell, pass } = start(); tell('before', 1); pass(.02); tell('up', 0); tell('miss', 1); tell('basket', 3); tell('rebound', 1); pass(.6); assert.deepEqual(rows(), ['before', 'basket']); pass(1); assert.deepEqual(rows(), ['basket', 'rebound']); const s = start(); s.tell('basket', 3); s.pass(.02); s.tell('up', 0); s.pass(5); assert.deepEqual(rows(), [], 'the shot was over before he had finished'); });
  test('goes blank when he is switched off, and he doesn’t catch up when he is back', () => { const { tell, pass, A, G } = start(); A.watch(G); tell('a'); pass(1); el('an1').checked = false; pass(.1); assert.deepEqual(rows(), []); G.log.write(0, 'x'); A.watch(G); el('an1').checked = true; A.watch(G); pass(1); assert.deepEqual(rows(), []); });
  test('stays empty in practice and behind the menu, and starts afresh with a new game', () => { for (const no of [{ demo: true }, { G: { o: { solo: true } } }]) { const { tell, pass, app } = start(); Object.assign(app, no); tell('a'); pass(1); assert.deepEqual(rows(), []); } const { tell, pass, A, G } = start(); A.watch(G); tell('a'); pass(3); A.reset(); assert.deepEqual(rows(), []); A.watch(G); assert.match(A.next[0].text, /^Welcome/); });
});
