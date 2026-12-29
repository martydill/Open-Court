// What a league game on the floor hands to the books.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Night } from '../../src/app/night.js';
import { empty, DT } from '../helpers.js';

test('every quarter and every overtime is counted once', () => {
  const G = empty(), night = new Night({ host: 0 }, G, []), end = (a, b) => { G.score[0] += a; G.score[1] += b; G.phase = 'live'; G.next = null; G.clock = G.after + DT / 2; night.watch(G); G.ball.st = 'free'; G.step(DT); night.watch(G); G.ev.length = 0; };
  end(5, 2); end(1, 4); end(3, 3); end(2, 2); assert.equal(G.over, false); end(1, 1); end(4, 0); assert.equal(G.over, true);
  const r = night.report(G, 1); assert.deepEqual(r.quarters, [[5, 2], [1, 4], [3, 3], [2, 2], [1, 1], [4, 0]]); assert.equal(r.ot, 2); assert.deepEqual(r.score, [16, 12]);
});

test('how much of the game has gone goes on counting in overtime', () => {
  const G = empty({ len: 180 }); assert.equal(G.gone, 0); G.clock = 45; nearly(G.gone, .75); G.clock = 0; G.per = 4; nearly(G.gone, 1); G.per = 5; G.clock = G.extra; nearly(G.gone, 1); G.clock = 0; nearly(G.gone, 1 + G.extra / 180); G.per = 6; G.clock = G.extra; nearly(G.gone, 1 + G.extra / 180);
});

// a game somebody is following. go(d): d seconds pass; basket(t, n): team t scores n
function follow(game = { host: 0 }, omens = [], o = {}) { const G = empty(o), said = [], night = new Night({ ...game, graphics: { strip: (...a) => said.push(a) } }, G, omens); G.phase = 'live'; night.watch(G); return { G, night, said, go(d) { G.clock -= d; night.watch(G); G.ev.length = 0; }, basket(t, n) { G.score[t] += n; night.watch(G); }, sub(i, pl) { assert.ok(G.bench.bring(G.p[i], pl)); } }; }
const nearly = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('minutes are counted for whoever is on, and stretched to a full game', () => {
  const { G, night, go, sub } = follow({ host: 0 }, [], { len: 288 }), [first, sixth] = [G.p[0].pl, G.bench.pool[0][5]]; first.id = 1; sixth.id = 2; go(60); sub(0, sixth); go(30); const { box, len } = night.report(G, .5); assert.equal(len, 288); nearly(box[1].min, 10); nearly(box[2].min, 5); assert.equal(box[1].pl, undefined, 'and nothing of the man himself goes along');
});
test('plus and minus go to the men who were on when it was scored', () => {
  const { G, night, go, basket, sub } = follow(), [first, sixth, other] = [G.p[0].pl, G.bench.pool[0][5], G.p[5].pl]; [first, sixth, other].forEach((pl, i) => { pl.id = i; }); go(1); basket(0, 3); G.score[1] += 2; sub(0, sixth); go(1); basket(0, 2); const { box } = night.report(G, 1); assert.deepEqual([0, 1, 2].map(i => box[i].pm), [1, 2, -3]);
});
test('only rebounds of a team’s own misses count as offensive', () => { const { G, night, go } = follow(), p = G.p[3]; p.pl.id = 7; G.ev.push({ n: 'rebound', by: 3, off: true }, { n: 'rebound', by: 3, off: false }, { n: 'rebound', by: 3, off: true }); go(0); assert.equal(night.report(G, 1).box[7].orb, 2); });
test('the home club comes first, whichever side the user plays', () => { for (const host of [0, 1]) { const { G, night, basket } = follow({ host }); basket(0, 5); basket(1, 3); const r = night.report(G, 1); assert.deepEqual(r.score, host ? [3, 5] : [5, 3]); assert.deepEqual(r.quarters, [r.score]); } });
test('a man who is due to be hurt goes down when his time comes, while the ball is live', () => {
  const injury = { name: 'Sprained Ankle', days: 9 }, omen = { id: 42, at: .5, injury }, { G, night, said, go } = follow({ host: 0 }, [omen]); G.p[6].pl.id = 42; go(G.o.len * .4); assert.deepEqual(night.hurt, []); G.phase = 'dead'; go(G.o.len * .2); assert.deepEqual(night.hurt, []); G.phase = 'live'; go(0); assert.deepEqual(night.hurt, [omen]); assert.ok(G.bench.out.has(G.p[6].key)); assert.deepEqual(said, [[1, G.p[6].name, 'hurt: sprained ankle', 4]]); assert.equal(G.log.list.at(-1).txt, `${G.p[6].name} is hurt: sprained ankle`); go(1); assert.equal(night.report(G, 1).hurt.length, 1);
});
test('unless he sits: then it waits a while, and is forgotten', () => { const omen = { id: 43, at: .3, injury: { name: 'Illness' } }, { G, night, go } = follow({ host: 0 }, [omen]); go(G.o.len * .5); assert.equal(night.omens.length, 1); go(G.o.len * .2); assert.equal(night.omens.length, 0); assert.deepEqual(night.hurt, []); });
