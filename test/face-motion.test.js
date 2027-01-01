import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Face, EX } from '../src/animation/face.js';
import { empty } from './helpers.js';

// Hold gaze and idle gestures constant to measure the response to a play.
function scene(rate = 60) {
  const G = empty(), p = G.p[0], face = new Face(p);
  G.phase = 'live';
  face.fix = face.idle = face.bl = face.sigh = 20;
  face.target = () => null;
  face.br = 0;
  const tick = seconds => {
    for (let i = 0; i < Math.round(seconds * rate); i++) face.update(G, 1 / rate);
  };
  const weight = key => face.w[EX.indexOf(key)];
  return { G, p, face, tick, weight };
}

test('the shooter reacts once after the miss, even if a rebound cleared the shot', () => {
  for (const rate of [30, 60, 120]) {
    const { G, p, face, tick, weight } = scene(rate);
    const shot = G.ball.shot = { by: p, pts: 3 };
    tick(.30);
    assert.equal(face.reaction, null);
    shot.done = true;
    if (rate !== 60) G.ball.shot = null;
    tick(.25);
    assert.ok(weight('blink') > .7 && weight('blow') < -.2);
    tick(.4);
    assert.ok(weight('sad') > .6 && weight('blow') > .3);
    tick(1.6);
    G.ball.shot = null;
    tick(.3);
    assert.equal(face.reaction, null);
    assert.ok(weight('sad') < .01 && weight('blink') < .4);
  }
});

test('a late shot, a fouled miss and a teammate’s shot do not trigger a miss', () => {
  const { p, G, face, tick } = scene();
  for (const s of [{ by: p, late: true }, { by: p, fouled: true }, { by: G.p[1] }]) {
    G.ball.shot = s;
    tick(.1);
    G.ball.shot = null;
    tick(.25);
    assert.equal(face.reaction, null);
  }
});

test('a made shot lifts the brows before the smile, then yields to the next aim', () => {
  const { p, G, face, tick, weight } = scene();
  G.ball.shot = { by: p, pts: 3, scored: true, done: true };
  tick(.20);
  assert.ok(weight('brow') > .35 && weight('smile') < .08);
  tick(.45);
  assert.ok(weight('smile') > .25 && weight('brow') < .12);
  p.act = { name: 'shot', t: 0, rel: .45 };
  tick(.1);
  assert.equal(face.reaction, null);
});

test('the shooter braces on contact while the defender reacts to the call', () => {
  const { p, G, face, tick, weight } = scene();
  const defender = G.p[5], other = new Face(defender);
  other.target = () => null;
  other.bl = other.idle = other.sigh = 20;
  const shot = G.ball.shot = { by: p, pts: 2, fouled: true };
  G.fouls.onShot(defender, p, shot);
  tick(.13);
  assert.ok(weight('blink') > .8 && weight('effort') > .5);
  const value = key => other.w[EX.indexOf(key)];
  for (let i = 0; i < 17; i++) other.update(G, 1 / 60);
  assert.ok(value('brow') > .7 && value('focus') < .4);
  for (let i = 0; i < 32; i++) other.update(G, 1 / 60);
  assert.ok(value('focus') > .7 && value('jaw') > .17);
  shot.scored = shot.done = true;
  tick(.5);
  assert.equal(face.reaction.kind, 'make');
});

test('a substitute inherits neither a protest nor its fatigue', () => {
  const { G, p, face, tick, weight } = scene();
  p.st.pf++;
  p.en = .15;
  tick(.7);
  assert.ok(weight('focus') > .5 && face.heat > .25);
  p.pl = G.p[2].pl;
  p.st = G.p[2].st;
  p.en = 1;
  tick(.02);
  assert.equal(face.reaction, null);
  assert.equal(face.heat, 0);
  assert.ok(weight('focus') < .2);
});

test('fatigue deepens the intake and rounds the lips between plays', () => {
  const { G, p, face, tick, weight } = scene();
  G.phase = 'dead';
  p.A.g = { n: 'hips', t: 0 };
  p.en = .1;
  tick(4);
  const cycle = [];
  for (let i = 0; i < 60; i++) {
    tick(1 / 60);
    cycle.push({ jaw: weight('jaw'), blow: weight('blow') });
  }
  const peak = key => cycle.reduce((a, b) => a[key] > b[key] ? a : b);
  assert.ok(peak('jaw').jaw > .32);
  assert.ok(peak('blow').blow > .37 && peak('blow').jaw < peak('jaw').jaw);
  p.en = 1;
  tick(6);
  assert.ok(face.heat < .01 && weight('blow') < .01);
});

test('the celebration opens with a breath, peaks at the shout and finishes with an exhale', () => {
  const { G, p, face, weight } = scene();
  p.cel = { k: 'muscle', t: 0, len: 2.4 };
  const advance = until => {
    while (p.cel.t < until) {
      p.cel.t += 1 / 60;
      face.update(G, 1 / 60);
    }
  };
  advance(.25);
  const breath = weight('jaw');
  assert.ok(weight('brow') > .3 && weight('part') > .1);
  advance(.60);
  const peak = weight('jaw');
  assert.ok(peak > .78 && peak > breath + .45);
  advance(1.25);
  assert.ok(weight('jaw') < peak && weight('jaw') > .65);
  advance(1.93);
  assert.ok(weight('blow') > .15 && weight('jaw') < .3);
});

test('a held result cannot restart or close the eyes during a new shot', () => {
  const { G, p, face, tick, weight } = scene();
  G.ball.shot = { by: p, done: true, pts: 3 };
  tick(.20);
  assert.ok(weight('blink') > .65);
  p.act = { name: 'shot', t: .1, rel: .35 };
  tick(.15);
  assert.ok(weight('blink') < .4);
  p.act = null;
  tick(.2);
  assert.equal(face.reaction, null);
});
