// What the score, the clock, the buttons and the meter say at each moment of a game.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { el, clearPage } from '../page.js';
import { empty, game, put, run, until } from '../helpers.js';
const { Hud } = await import('../../src/app/hud.js');

// board: what the building's screens were last told, and how often the big one was painted. marks: the ring under him, the arrow over him and the man a pass would find
function show(G, { demo = false, playing = true, host = 0 } = {}) {
  clearPage(); const board = { painted: 0 }, marks = {}, app = { G, demo, playing, host, time: 0, shift: { out: false }, rumble: { perfect() { marks.shook = (marks.shook || 0) + 1; } }, markers: { over: (p, on) => { marks.over = on; }, under: (p, on, e, low) => { Object.assign(marks, { energy: e, low }); }, aim: p => { marks.mate = p; }, place: q => { marks.goal = q; } }, stage: { project: () => [500, 300, true], arena: { clock: (...a) => { board.clock = a; }, board: (...a) => { board.painted++; board.big = a; }, arrow: way => { board.arrow = way; } } } }; app.hud = new Hud(app); app.hud.update(); return { app, G, hud: app.hud, board, marks, again() { app.hud.update(); } };
}
const text = id => el(id).textContent, words = () => ['bS', 'bP', 'bM'].map(id => el(id).firstChild.textContent);
const mine = (o = {}) => { const G = empty({ user: true, ...o }), p = put(G.p[0], 0, 4); G.poss = 0; G.phase = 'live'; G.give(p, 'drib'); return G; };

describe('score and clock', () => {
  test('minutes and seconds, then tenths in the last ten', () => { for (const [left, says] of [[45, '0:45'], [44.99, '0:44'], [10, '0:10'], [9.96, '10.0'], [9.44, '9.4'], [.26, '0.3']]) { const G = mine(); G.clock = G.after + left; show(G); assert.equal(text('clk'), says); } const G = mine({ len: 2880 }); G.clock = G.after + 605; show(G); assert.equal(text('clk'), '10:05'); });
  test('the shot clock counts whole seconds, rounded up', () => { const G = mine(); G.sc = 23.2; const { again } = show(G); assert.equal(text('sc'), '24'); assert.ok(!el('sc').classes.has('low')); G.sc = 5; again(); assert.equal(text('sc'), '5'); assert.ok(el('sc').classes.has('low')); G.phase = 'dead'; again(); assert.ok(!el('sc').classes.has('low'), 'nobody hurries during a stoppage'); });
  test('the shot clock is dark when the quarter ends first, on every screen', () => { const G = mine(); G.sc = 20; G.clock = G.after + 19.5; const { board, again } = show(G); assert.equal(text('sc'), ''); assert.equal(board.clock[0], ''); G.clock = G.after + 20; again(); assert.equal(text('sc'), '20'); });
  test('the last ten seconds of a quarter stand out, while the ball is live', () => { const G = mine(), { again } = show(G), low = () => { again(); return el('hud').classes.has('low5'); }; assert.ok(!low()); G.clock = G.after + 10; assert.ok(low()); G.phase = 'dead'; assert.ok(!low()); });
  test('quarters, the halves of a one-minute game, and overtimes', () => { for (const [len, per, says] of [[180, 1, 'Q1'], [180, 4, 'Q4'], [180, 5, 'OT'], [180, 6, 'OT2'], [60, 1, 'H1'], [60, 2, 'H2'], [60, 3, 'OT']]) { const G = mine({ len }); G.per = per; show(G); assert.equal(text('per'), says); } });
  test('the building shows the hosts first, whoever the user is', () => { for (const host of [0, 1]) { const G = mine(); G.score = [12, 9]; const { board } = show(G, { host }); assert.deepEqual([text('sa'), text('sb')], ['12', '9']); assert.deepEqual(board.big.slice(0, 2), host ? ['9', '12'] : ['12', '9']); } });
  test('the big screen is painted once a second, or when somebody scores', () => { const G = mine(); G.clock = G.after + 30.9; const { board, again } = show(G); assert.equal(board.painted, 1); for (const t of [30.7, 30.4, 30.1]) { G.clock = G.after + t; again(); } assert.equal(board.painted, 1); G.score[0] = 2; again(); assert.equal(board.painted, 2); G.clock = G.after + 29.9; again(); assert.equal(board.painted, 3); });
  test('the arrow on the table is for the team that starts the next quarter', () => { for (const [per, first, next] of [[1, 0, 1], [1, 1, 0], [2, 0, 1], [3, 0, 0], [3, 1, 1]]) { const G = mine(); G.per = per; G.first = first; const { board } = show(G); assert.equal(board.arrow, G.dir(next), `quarter ${per}`); } });
  test('the pause screen has the score and the clock too, as it stands in front of them', () => { const G = mine(); G.score = [12, 9]; G.per = 2; G.clock = G.after + 83; show(G); assert.deepEqual(['pzA', 'pzB', 'pzC'].map(text), [`${G.T[0].abbr} 12`, `${G.T[1].abbr} 9`, 'Q2  1:23']); });
  test('one mark for each timeout left, and none when they are gone', () => { const G = mine(); G.coaching.left = [2, 0]; show(G); assert.equal(el('tA').style['--n'], 2); assert.ok(!el('tA').hidden); assert.ok(el('tB').hidden); });
  test('a changed score is noticed; the first one shown is not news', () => { const G = mine(), { again } = show(G); assert.equal(el('sa').played.length, 0); again(); assert.equal(el('sa').played.length, 0); G.score[0] = 3; again(); assert.equal(el('sa').played.length, 1); assert.equal(el('sb').played.length, 0); });
  test('the game behind the menu only shows in the building', () => { const { board } = show(game(), { demo: true }); assert.ok(board.clock); assert.equal(text('clk'), ''); });
});

describe('messages', () => { test('come up in their own style and go away again', () => { const G = mine(); G.say('Halftime', 'big'); const { again } = show(G); assert.equal(text('toast'), 'Halftime'); assert.equal(el('toast').className, 'on big'); G.msg = null; again(); assert.equal(el('toast').className, ''); });
  test('a whistle says what it was for and whose ball it is', () => { const G = mine(); G.halfcourt.call('8 second violation'); const { again } = show(G); assert.equal(text('toast'), `8 second violation. ${G.T[1].nick} ball`); assert.equal(el('toast').className, 'on warn'); G.msg = null; again(); assert.equal(el('toast').className, 'warn'); });
  test('and stays up after the cut to the throw-in', () => { const G = mine(); G.halfcourt.call('8 second violation'); const { again } = show(G); until(G, () => G.phase === 'inb', 3); run(G, 1); again(); assert.equal(text('toast'), `8 second violation. ${G.T[1].nick} ball`); assert.equal(el('toast').className, 'on warn'); run(G, 1); assert.equal(G.msg, null); });
  test('but nobody’s ball before free throws, a jump ball, a break or a timeout', () => { for (const set of [G => { G.next.ft = {}; }, G => { G.next.tip = true; }, G => { G.brk = true; }, G => { G.coaching.now = 0; }]) { const G = mine(); G.dead('Whistle', 1); set(G); show(G); assert.equal(text('toast'), 'Whistle'); } });
});

describe('the touch buttons', () => {
  test('say what they would do', () => {
    const G = mine(), { again } = show(G); assert.deepEqual(words(), ['Shoot', 'Pass', 'Move']); assert.ok(!el('bR').hidden); G.give(G.p[1], 'drib'); G.ctrl = G.p[0]; again(); assert.deepEqual(words(), ['Shoot', 'Pass', 'Move'], 'a teammate has it'); assert.ok(el('bR').hidden);
    G.give(G.p[5], 'drib'); again(); assert.deepEqual(words(), ['Jump', 'Switch', 'Steal']); G.poss = 0; G.ball.own = null; G.ball.st = 'free'; G.phase = 'tip'; again(); assert.deepEqual(words(), ['Jump', 'Switch', 'Steal']);
  });
  test('a catch, a shot and a rebound each offer the actions available then', () => {
    const G = mine(), { again } = show(G), q = put(G.p[1], 4, 5);
    G.passing.pass(G.ctrl, q); until(G, () => G.ball.st === 'pass', 1); again();
    assert.equal(words()[0], 'Shoot'); assert.ok(el('bP').hidden && el('bM').hidden);
    until(G, () => G.ball.own === q, 2); again(); assert.ok(!el('bP').hidden && !el('bM').hidden);
    G.controls.press('shoot'); until(G, () => G.ball.shot, 2); again();
    assert.deepEqual(words().slice(0, 2), ['Jump', 'Switch']); assert.ok(!el('bP').hidden && el('bM').hidden && el('bL').hidden);
  });
  test('in a career, ask for the ball when a teammate has it and shoot when the pass comes back', () => {
    const G = mine(), p = G.ctrl, q = put(G.p[1], 4, 5);
    G.o.lock = p.key; G.find(); const { again } = show(G);
    G.give(q); again(); assert.ok(el('bS').hidden && el('bM').hidden && !el('bP').hidden);
    assert.equal(words()[1], 'Ball'); assert.ok(!el('bR').hidden);
    G.passing.pass(q, p); until(G, () => G.ball.st === 'pass', 1); again();
    assert.ok(!el('bS').hidden && el('bP').hidden && el('bR').hidden);
    G.give(G.p[5]); again(); assert.ok(el('bP').hidden && !el('bM').hidden && !el('bS').hidden);
  });
  test('at the line there is only Shoot', () => { const G = mine(), { again } = show(G); assert.ok(!el('bP').hidden); G.freeThrows.setup({ p: G.p[0], n: 1 }); again(); assert.ok(el('bP').hidden && el('bM').hidden && !el('bS').hidden); G.phase = 'live'; again(); assert.ok(!el('bP').hidden && !el('bM').hidden); });
  test('Jump stays hidden until the opponent releases the last free throw', () => {
    for (const then of [null, { t: 1 }]) {
      const G = mine(), { again } = show(G), p = G.p[5];
      G.freeThrows.setup({ p, n: 2, then });
      const check = hidden => { again(); assert.equal(el('bS').hidden, hidden); assert.equal(el('bP').hidden, hidden); };
      check(true);
      until(G, () => p.st.fta === 1);
      check(true);
      until(G, () => G.ball.own === p);
      check(true);
      until(G, () => p.st.fta === 2);
      check(false);
      assert.equal(words()[0], 'Jump');
    }
  });
  test('are others in practice', () => { const G = game({ user: true, solo: true }), { again } = show(G); assert.deepEqual(words(), ['Shoot', 'Spot', 'Move']); assert.ok(el('bR').hidden); Object.assign(G.ball, { own: null, st: 'free' }); again(); assert.deepEqual(words(), ['Jump', 'Ball', 'Move']); });
  test('the screen button stays lit while somebody is coming to screen', () => { const G = mine(), { again } = show(G); assert.ok(!el('bR').classes.has('called')); G.controls.press('screen'); assert.ok(G.picks.cur); again(); assert.ok(el('bR').classes.has('called')); G.picks.clear(); again(); assert.ok(!el('bR').classes.has('called')); });
  test('on defense the same button is for screens, and your own man has the ring', () => { const G = mine(), { again, marks } = show(G); assert.equal(text('bR'), 'Screen'); G.give(put(G.p[6], 0, -5), 'drib'); G.ctrl = G.p[1]; again(); assert.equal(text('bR'), 'Screens'); assert.ok(!el('bR').hidden); assert.equal(marks.mate, G.p[6]); G.matchups.assign(0, G.p[8], G.p[1]); again(); assert.equal(marks.mate, G.p[8]); G.phase = 'dead'; again(); assert.equal(marks.mate, null); assert.ok(el('bR').hidden); });
  test('close to the hoop with a man on him it posts up', () => { const G = mine(); put(G.p[0], 0, 9); put(G.p[5], 0, 9.8); show(G); assert.equal(G.post.can(G.p[0]), true); assert.equal(text('bR'), 'Post up'); });
});

describe('hints', () => {
  const says = (G, o) => { show(G, o); return text('ib'); };
  test('there are none in ordinary play, or when the game isn’t his to play', () => { assert.equal(says(mine()), ''); const G = mine(); G.p[0].used = true; assert.match(says(G), /No dribble left/); assert.equal(says(G, { playing: false }), ''); });
  test('at the line: which shot it is, and whose', () => {
    const G = mine(); G.freeThrows.setup({ p: G.p[0], n: 2 }); assert.equal(says(G), 'Free throw 1 of 2', 'the referee still has the ball'); until(G, () => G.ball.own === G.p[0], 3); assert.equal(says(G), 'Free throw 1 of 2. Hold Space'); G.freeThrows.cur.i = 1; assert.equal(says(G), 'Free throw 2 of 2. Hold Space'); G.freeThrows.setup({ p: G.p[5], n: 2 }); assert.equal(says(G), 'Free throw 1 of 2'); Object.assign(G.freeThrows.cur, { i: 1, gone: 1 }); assert.equal(says(G), 'Free throw 1 of 2', 'still the first while it is in the air');
  });
  test('they name the button he has, and on a touch screen the word that stands on it', () => {
    const G = mine(), { app, again } = show(G), said = last => { app.input = { last }; again(); return text('ib'); }; G.freeThrows.setup({ p: G.p[0], n: 1 }); until(G, () => G.ball.own === G.p[0], 3); assert.deepEqual(['keys', 'pad', 'touch'].map(said), ['Space', 'X', 'Shoot'].map(b => `Free throw 1 of 1. Hold ${b}`));
    G.phase = 'live'; G.coaching.timeout(0); said('touch'); assert.equal(text('ib'), `Press ${words()[0]} to play on`); assert.equal(said('keys'), 'Press Space to play on');
    app.shift = { out: true, gone: false }; assert.equal(said('touch'), 'You are on the bench. Press Skip to go to your next turn'); assert.equal(words()[0], 'Skip'); assert.ok(el('hud').classes.has('bench')); assert.equal(said('pad'), 'You are on the bench. Press X to go to your next turn');
    app.shift = { out: false }; G.coaching.now = null; G.inbounds.setup(0, G.inbounds.spot(7, 0)); assert.equal(said('keys'), 'Press E to call for the ball'); assert.ok(!el('hud').classes.has('bench'));
  });
  test('only Jump is offered at tip-off, with a hint until he jumps', () => {
    const G = game({ user: true, tip: true }), { app, again } = show(G);
    assert.equal(text('ib'), 'Press Space as the ball comes down');
    app.input = { last: 'touch' }; again(); assert.equal(text('ib'), 'Press Jump as the ball comes down');
    assert.ok(el('bP').hidden && el('bM').hidden && !el('bS').hidden);
    run(G, 1.3); G.controls.press('shoot'); again(); assert.equal(text('ib'), '');
    until(G, () => G.phase === 'live', 3); again(); assert.ok(!el('bP').hidden && !el('bM').hidden);
    assert.equal(says(game({ user: false, tip: true })), '');
  });
  test('a timeout can be cut short', () => { const G = mine(); assert.ok(G.coaching.timeout(0)); assert.match(says(G), /play on/); });
  test('his own throw-in, once the man is in his place', () => { const G = mine(); G.inbounds.setup(0, G.inbounds.spot(7, 0)); assert.match(says(G), /call for the ball/); G.inbounds.cur.ready = false; assert.equal(says(G), ''); G.inbounds.setup(1, G.inbounds.spot(7, 0)); assert.equal(says(G), ''); });
});

describe('a loose ball', () => {
  const loose = () => { const G = empty({ user: true }); G.phase = 'live'; G.poss = 0; G.ctrl = put(G.p[0], 0, 0); Object.assign(G.ball, { x: 0, y: .12, z: 1.9 }); return G; };
  test('the button says Dive while he can', () => { const G = loose(), { again } = show(G); assert.deepEqual(words(), ['Jump', 'Switch', 'Dive']); G.ball.z = 6; G.t += 1; again(); assert.notEqual(words()[2], 'Dive'); });
  test('on the floor with it he is told to pass, and shown to whom', () => { const G = loose(); put(G.p[1], 2, 3); G.rnd = () => .1; G.controls.press('move'); until(G, () => G.scramble.down(G.ctrl), 1); const { marks } = show(G); assert.match(text('ib'), /^Pass/); assert.ok(marks.mate && marks.mate.team === 0); });
});

describe('the man he plays', () => {
  test('his energy shows, and a warning when it is low', () => { const G = mine(); G.p[0].en = .5; const { marks, again } = show(G); assert.equal(text('enN'), G.p[0].name); assert.equal(el('enB').style.transform, 'scaleX(0.500)'); assert.ok(!marks.low); G.p[0].en = .2; again(); assert.ok(marks.low); assert.ok(el('en').classes.has('lo')); });
  test('without fatigue there is nothing to show', () => { const G = mine({ fat: false }); G.p[0].en = .1; const { marks } = show(G); assert.ok(el('en').hidden); assert.equal(marks.energy, 1); });
  test('the man a pass would find is marked while he has the ball', () => { const G = mine(); put(G.p[2], 3, 6); const { marks, app, again } = show(G); assert.equal(marks.mate, G.passing.best(G.ctrl)); assert.ok(marks.mate); app.playing = false; again(); assert.equal(marks.mate, null); });
});

describe('the meter', () => {
  test('the free throw hint follows the button and the verdict uses the visible green zone', () => {
    const G = mine(), { again } = show(G);
    G.freeThrows.setup({ p: G.ctrl, n: 1 });
    G.controls.press('shoot');
    until(G, () => G.controls.meter?.v >= 1);
    again();
    assert.equal(text('ib'), 'Free throw 1 of 1. Release in the green');
    const fill = +el('mf').style.transform.match(/[\d.]+/)[0] * 100;
    const bottom = parseFloat(el('mg').style.bottom);
    assert.ok(fill >= bottom && fill <= bottom + parseFloat(el('mg').style.height));
    G.controls.release('shoot');
    again();
    assert.equal(text('ib'), 'Free throw 1 of 1');
    until(G, () => G.ball.shot);
    again();
    assert.equal(text('fb'), 'Perfect release');
  });
  test('rises with the shot, and says how it went', () => {
    const G = mine(), { again, marks } = show(G); assert.ok(el('meter').hidden); G.controls.press('shoot'); run(G, .3); again(); assert.ok(!el('meter').hidden); const half = +el('mf').style.transform.match(/[\d.]+/)[0]; assert.ok(half > .2 && half < .7); assert.equal(text('fb'), '');
    const m = G.controls.meter; for (const [good, cls] of [[2, 'good'], [1, 'ok'], [0, 'bad']]) { Object.assign(m, { res: 'Verdict ' + good, good, val: 1 }); again(); assert.equal(el('meter').className, cls); assert.equal(text('fb'), 'Verdict ' + good); assert.equal(el('fb').className, 'on ' + cls); } assert.equal(marks.shook, 1, 'only the perfect one is felt'); G.controls.meter = null; again(); assert.ok(el('meter').hidden); assert.equal(el('fb').className, '');
  });
});

test('practice counts makes, threes and the streak', () => { const G = game({ user: true, solo: true }), { board, again } = show(G); assert.deepEqual(['pm', 'pp', 'pt', 'ps'].map(text), ['0/0', '0%', '0/0', '0']); Object.assign(G.practice.stats, { a: 3, m: 2, ta: 2, tm: 1, streak: 2 }); again(); assert.deepEqual(['pm', 'pp', 'pt', 'ps'].map(text), ['2/3', '67%', '1/2', '2']); assert.deepEqual(board.clock, ['2', 'STREAK']); });

describe('a set play', () => {
  const called = () => { const G = game({ user: true, seed: 5, len: 600 }); G.setup(0, 'top'); G.p[0].x = 3; G.plays.last.half = 'pin'; G.controls.press('play'); return G; };
  test('marks where to take the ball and says what to do, and the button calls it off', () => { const G = called(); let s = show(G); assert.equal(el('bL').textContent, 'Play'); assert.ok(!el('bL').hidden); assert.equal(s.marks.goal, null); until(G, G => G.plays.cur, 3); s = show(G); assert.deepEqual(s.marks.goal, G.plays.spot); assert.equal(el('ib').textContent, 'Take the ball to the marked place'); assert.equal(el('bL').textContent, 'Call off'); G.controls.press('play'); s = show(G); assert.equal(s.marks.goal, null); assert.equal(el('ib').textContent, ''); assert.equal(el('bL').textContent, 'Play'); });
  test('has no button on defense or in practice', () => { const G = called(); G.give(G.p[5], 'drib'); const { marks } = show(G); assert.ok(el('bL').hidden); assert.equal(marks.goal, null); show(game({ user: true, solo: true })); assert.ok(el('bL').hidden); });
});
