// Isolate the user's steps from collisions and the other nine players' decisions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empty, put, DT } from '../helpers.js';

function court(defense = false) {
  const G = empty({ user: true, fat: true }), p = put(G.p[0], 0, 0);
  G.poss = defense ? 1 : 0;
  G.give(defense ? put(G.p[5], 0, 4) : p, 'drib');
  G.ctrl = p;
  function move(x, z, sprint = false, frames = 1, dt = DT) {
    G.controls.stick = { x, z, sprint };
    for (let i = 0; i < frames; i++) G.movement.step(p, dt);
    return Math.hypot(p.vx, p.vz);
  }
  return { p, move };
}

test('the stick has a dead zone, fine walking control and no diagonal speed bonus', () => {
  const { move } = court();
  assert.equal(move(.12, 0), 0);
  const walk = move(.51, 0, false, 30), run = move(1, 0, false, 30);
  assert.ok(walk > .35 * run && walk < .5 * run);
  assert.ok(Math.abs(court().move(1, 1, false, 30) - run) < 1e-6);
});

test('sprinting helps the first step, with less push at speed and when tired', () => {
  const { move } = court(), start = move(1, 0, true, 6);
  assert.ok(start > court().move(1, 0, false, 6));
  assert.ok(move(1, 0, true, 6) < 2 * start);
  const tired = court();
  tired.p.en = .12;
  assert.ok(tired.move(1, 0, true, 6) < start);
});

test('a reversal carries the runner forward before the push off the planted foot', () => {
  const { p, move } = court();
  move(1, 0, true, 40);
  const x = p.x;
  move(-1, 0, true, 6);
  assert.ok(p.x > x && p.vx > 0 && p.tox < 0);
  move(-1, 0, true, 24);
  assert.ok(p.vx < -1);
});

test('a heavier player needs more room to stop from the same speed', () => {
  function stop(lb) {
    const { p, move } = court();
    p.pl = { ...p.pl, lb };
    move(1, 0, true);
    p.x = 0;
    p.vx = 5;
    assert.equal(move(0, 0, false, 30), 0);
    return p.x;
  }
  assert.ok(stop(260) > stop(180));
});

test('a defender can slide faster than backpedaling and sprint out of the stance', () => {
  function target(x, z, sprint) {
    const { p, move } = court(true);
    move(x, z, sprint);
    return Math.hypot(p.tox, p.toz);
  }
  const side = target(1, 0);
  assert.ok(target(0, -1) < side && side < target(0, 1));
  assert.ok(target(1, 0, true) > side);
});

test('a cut covers about the same ground at 30, 60 and 120 steps per second', () => {
  function turn(hz) {
    const { p, move } = court();
    move(1, 0, true, hz / 2, 1 / hz);
    move(0, 1, true, hz / 2, 1 / hz);
    return p;
  }
  const ref = turn(60);
  for (const hz of [30, 120]) {
    const p = turn(hz);
    assert.ok(Math.hypot(p.x - ref.x, p.z - ref.z) < .1);
  }
});

test('a bump after coming to rest uses the same recovery as a bump before steering', () => {
  const idle = court(), stopped = court();
  stopped.move(1, 0, true, 10);
  assert.equal(stopped.move(0, 0, false, 30), 0);
  idle.p.vx = stopped.p.vx = 1;
  assert.equal(idle.move(0, 0), stopped.move(0, 0));
});

test('the first push builds, then eases into full speed without overshooting', () => {
  const { p, move } = court();
  const start = move(1, 0, true);
  move(1, 0, true, 2);
  const step = () => {
    const before = p.vx;
    return move(1, 0, true) - before;
  };
  const toe = step();
  assert.ok(toe > start);
  move(1, 0, true, 12);
  const middle = step();
  move(1, 0, true, 6);
  const late = step();
  assert.ok(late > 0 && late < .8 * middle && middle < toe);
  assert.equal(move(1, 0, true, 10), p.tox);
});

test('a right angle cut sheds the old stride before driving across it', () => {
  for (const side of [-1, 1]) {
    const { p, move } = court();
    const top = move(0, 1, true, 40);
    move(side, 0, true, 4);
    assert.ok(side * p.vx > 0 && top - p.vz > 1.25 * Math.abs(p.vx));
    assert.ok(p.vz > .7 * top);
    move(side, 0, true, 40);
    assert.equal(p.vx, side * top);
    assert.equal(p.vz, 0);
  }
});
