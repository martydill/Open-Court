import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DUNKS, HANGS, curve, chooseDunk, chooseLob, choosePutback } from '../src/animation/dunks.js';
import { rolls, empty, put, until, CT, DT, HOOP } from './helpers.js';
import { strain } from '../src/animation/joints.js';

describe('curve', () => {
  const K = [[0, 1, 10], [1, 3, 20], [2, 2, 40]];
  test('passes through its keys', () => { for (const k of K) { assert.equal(curve(K, k[0], 1), k[1]); assert.equal(curve(K, k[0], 2), k[2]); } });
  test('holds the end values outside the range', () => { assert.equal(curve(K, -5, 1), 1); assert.equal(curve(K, 9, 1), 2); });
  test('is continuous across a key', () => assert.ok(Math.abs(curve(K, 1 - 1e-6, 1) - curve(K, 1 + 1e-6, 1)) < 1e-4));
  test('eases halfway between two flat keys', () => assert.equal(curve([[0, 0], [1, 1]], .5, 1), .5));
});

describe('dunk choreography', () => {
  for (const [name, d] of Object.entries(DUNKS)) test(`${name} is well formed`, () => {
    for (const k of ['ball', 'lean', 'legs', 'turn', 'free']) {
      if (!d[k] && (k === 'turn' || k === 'free')) continue;
      const keys = d[k];
      for (let i = 1; i < keys.length; i++) {
        assert.equal(keys[i].length, keys[0].length, `${k} changes shape`);
        assert.ok(keys[i][0] > keys[i - 1][0], `${k} keys out of order`);
      }
    }
    assert.ok(d.ball.at(-1)[0] < d.rel, 'the ball path must end before the release');
    assert.ok(d.rel < (d.land || 1.36)); if (d.spin) assert.ok(d.spin[0] < d.spin[1] && d.spin[1] < d.rel && Number.isInteger(d.spin[2]), 'he has to finish his turn before the release'); assert.match(d.say('Calder'), /Calder/);
  });
});

describe('chooseDunk', () => {
  const tally = o => { const c = {}; for (let i = 0; i < 1000; i++) { const k = chooseDunk(() => (i + .5) / 1000, { d: 3.5, free: 9, ...o }); c[k] = (c[k] || 0) + 1; } return c; };
  test('from a standstill he goes up strong, or with one hand or in reverse if he has the legs and the room', () => {
    assert.deepEqual(Object.keys(tally({ stand: true, d: 1.6 })).sort(), ['stand', 'stand1', 'standArch', 'standHook', 'standPump', 'standReverseOne', 'standrev']); assert.deepEqual(Object.keys(tally({ stand: true, d: 1.6, jmp: 60 })), ['stand']); assert.ok(!tally({ stand: true, d: 1.6, free: 1 }).standrev); assert.ok(!tally({ stand: true, d: .6 }).standrev);
    const c = tally({ stand: true, d: 1.6, free: 1 }); assert.ok(c.stand > c.stand1 * 3); for (const k in tally({})) assert.ok(DUNKS[k].base !== 'shot', k);
  });
  test('in traffic he keeps it simple', () => assert.deepEqual(Object.keys(tally({ free: 1 })).sort(), ['chin', 'double', 'knee', 'one', 'plant-chin', 'plant-double', 'plant-one', 'plant-punch', 'plant-side', 'plant-two', 'punch', 'side', 'two']));
  test('with some room more comes out, but no windmill', () => { const c = tally({ free: 2 }); assert.ok(c.tomahawk && c.reverse && !c.windmill); });
  test('in the open everything is on, showpieces first', () => {
    const c = tally({ free: 2.2 });
    const running = Object.keys(DUNKS).filter(k => !DUNKS[k].lob && !DUNKS[k].toss && DUNKS[k].base !== 'shot' && k !== 'knee');
    assert.deepEqual(Object.keys(c).sort(), running.sort());
    assert.ok(c.windmill > c.one);
  });
  test('the hardest turns and transfers need both space and elevation', () => {
    const open = tally({}), near = tally({ free: 2 }), short = tally({ d: 2.5 }), lower = tally({ jmp: 79 });
    for (const k of ['spinClutch', 'spinMillTwo', 'spinBetween', 'reverseBetween', 'reverseMill']) {
      for (const name of [k, 'plant-' + k]) {
        assert.ok(open[name] && !near[name] && !short[name] && !lower[name], name);
      }
    }
  });
  test('the two-foot gathers share the room and jump requirements of each finish', () => {
    const open = tally({}), high = tally({ jmp: 80 }), low = tally({ jmp: 70 });
    for (const [style, d] of Object.entries(DUNKS)) if (d.base === 'twoFoot') {
      assert.ok(open[style] > 0 && open[d.finish] > 0, style);
      assert.equal(!!high[style], !!high[d.finish], style);
      assert.equal(!!low[style], !!low[d.finish], style);
    }
    for (const d of [2.5, 4.5]) assert.ok(Object.keys(tally({ d })).every(k => DUNKS[k].base !== 'twoFoot'));
    assert.ok(tally({ big: true })['plant-two'] > open['plant-two']);
    // Repeating the family is rare enough for a single finish to get zero
    // samples. Count all three windups off two feet together.
    const hawks = c => ['plant-tomahawk', 'plant-backswing', 'plant-hatchet'].reduce((n, k) => n + (c[k] || 0), 0);
    for (const last of ['plant-tomahawk', 'plant-backswing', 'hatchet']) {
      const repeat = tally({ last });
      assert.ok(hawks(repeat) < .15 * hawks(open));
      assert.ok((repeat['plant-tomahawk'] || 0) < .15 * open['plant-tomahawk']);
    }
  });
  test('close take-offs rule out the long ones', () => {
    const m = tally({ d: 2.5 }); assert.ok(!m.windmill && !m.cradle && !m.spin360 && !m.between && !m.mill360 && !m.statue && !m.fly && !m.mill2); assert.ok(m.reverse && m.reverse1 && m.pump);
    const c = tally({ d: 2 }); assert.ok(!c.windmill && !c.reverse && !c.reverse1 && !c.pump && !c.clutch1 && !c.double);
  });
  test('better dunkers pick more elaborate finishes on the same approach', () => {
    const simple = dunk => { const c = tally({ dunk }); return c.one + c.two + c['plant-one'] + c['plant-two']; };
    assert.ok(simple(30) > simple(65)); assert.ok(simple(65) > simple(99));
  });
  test('only a good leaper turns all the way round', () => { assert.ok(tally({ jmp: 80 }).spin360); assert.ok(!tally({ jmp: 70 }).spin360); assert.ok(tally({ jmp: 70 }).cradle); assert.ok(tally({ jmp: 90 }).mill360 && !tally({ jmp: 80 }).mill360); assert.ok(tally({ jmp: 80 }).between && !tally({ jmp: 76 }).between); });
  for (const style of Object.keys(DUNKS).filter(k => DUNKS[k].toss)) test(style + ' needs space, distance and a clear angle to the glass', () => { const g = o => tally({ free: 5, d: 3.6, ...o })[style]; assert.ok(g({})); assert.ok(!g({ free: 3 })); assert.ok(!g({ d: 2.9 })); assert.ok(!g({ d: 4.6 })); assert.ok(!g({ side: 1.1 })); });
  test('a lob: big men with two hands, the rest with one, and the fancy ones only with room and a good jump', () => {
    const t = o => { const c = {}; for (let i = 0; i < 400; i++) { const k = chooseLob(() => (i + .5) / 400, { big: false, free: 5, ...o }); c[k] = (c[k] || 0) + 1; } return c; };
    assert.deepEqual(Object.keys(t({})).sort(), ['alley', 'alley2', 'alley3', 'alleyArch', 'alleyReach', 'alleyReverseOne', 'alleyWide', 'alleyrev']); assert.deepEqual(Object.keys(t({ free: 1 })).sort(), ['alley', 'alley2']); assert.deepEqual(Object.keys(t({ jmp: 65 })).sort(), ['alley', 'alley2']); assert.ok(t({}).alley > t({}).alley2 && t({ big: true }).alley < t({ big: true }).alley2); for (const k in t({})) assert.ok(DUNKS[k].lob && !k.startsWith('putback'), k);
  });
  test('a putback too: the tomahawk needs room and a jump', () => { const t = o => new Set(Array.from({ length: 200 }, (_, i) => choosePutback(() => (i + .5) / 200, { big: false, free: 5, ...o }))); assert.deepEqual([...t({})].sort(), ['putback', 'putback2', 'putback3', 'putback4', 'putbackArch', 'putbackReach']); for (const o of [{ free: .5 }, { jmp: 60 }]) assert.deepEqual([...t(o)].sort(), ['putback', 'putback2', 'putback4']); });
  test('a lob is never a choice of his own', () => { const c = { ...tally({}), ...tally({ free: 1 }), ...tally({ free: 1.8 }), ...tally({ big: true }) }; for (const k in c) assert.ok(!DUNKS[k].lob, k); });
  test('big men prefer two hands', () => { const a = tally({}), b = tally({ big: true }); assert.ok(b.two > a.two && b.windmill < a.windmill && b.reverse < a.reverse); });
  test('he rarely repeats the last one', () => { const a = tally({}), b = tally({ last: 'tomahawk' }); assert.ok(b.tomahawk < a.tomahawk * .15); });
  test('every pick is a dunk that exists', () => { for (const free of [1, 2, 5]) for (const d of [1.8, 2.5, 4]) for (const k in tally({ free, d })) assert.ok(DUNKS[k], k); });
  test('uses one roll', () => { const r = rolls([.1], NaN); assert.ok(DUNKS[chooseDunk(r, { free: 9, d: 3 })]); });
});

// plays a dunk and calls each(G, p, a) after every step until he lands
const NEW = ['scoop', 'clutch1', 'knee', 'arch', 'side', 'fly', 'mill2', 'stand1', 'standrev'];
function play(style, { left = false, x = 0, man = 0, jump, user = false, hung = null, held = 0 } = {}, each) {
  const still = DUNKS[style].base === 'shot', G = empty({ dunk: style, user }), p = put(G.p[man], x, HOOP - (still ? 1.6 : 3.4), { yaw: 0 }); p.yaw = Math.atan2(-p.x, HOOP - p.z); G.poss = 0; G.give(p, 'hold'); if (user) G.ctrl = p; G.poseAll(DT); G.flight.step(DT);
  if (jump != null) p.a = { ...p.a, jmp: jump };
  G.shooting.handed = () => left; G.acting.r = () => .99; G.rnd = () => .5; if (!still) p.vz = 4; G.dunks.start(p, still); const a = p.act; if (hung) a.hung = hung; until(G, () => p.act !== a, 6, () => { G.controls.held = a.hg < held; if (p.act === a) each(G, p, a); }); return a;
}
const sub = (a, b) => a.map((v, i) => v - b[i]), len = a => Math.hypot(...a), unit = a => a.map(v => v / (len(a) || 1)), at = (p, n) => p.rig.bone(n, [0, 0, 0]), bend = (p, q) => { const u = unit(sub(at(p, q + ' Forearm'), at(p, q + ' UpperArm'))), f = unit(sub(at(p, q + ' Hand'), at(p, q + ' Forearm'))); return [Math.acos(Math.max(-1, Math.min(1, u[0] * f[0] + u[1] * f[1] + u[2] * f[2]))) * 180 / Math.PI, u, f]; };
const axis = (p, j) => { const i = p.rig.L.C.Spine2 * 9; return [p.rig.G[i + j], p.rig.G[i + 3 + j], p.rig.G[i + 6 + j]]; }, inFront = (p, v) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), d = sub(v, at(p, 'Spine2')); return [c * d[0] - s * d[2], d[1], s * d[0] + c * d[2]]; };
describe('momentum after a dunk', () => {
  // Measure the finished pose relative to the direction of the throw-down.
  function turned(p, a, bone) {
    const { G, L } = p.rig, i = L.C[bone] * 9;
    const angle = Math.atan2(G[i + 2], G[i + 8]) - a.y0 - (a.back ? Math.PI : 0);
    return a.sdir * Math.atan2(Math.sin(angle), Math.cos(angle));
  }
  for (const style of ['spin360', 'mill360', 'plant-spinTwo', 'plant-spinBetween', 'reverse', 'standReverseOne']) {
    test(style + ' turns through release and slows before landing', () => {
      for (const left of [false, true]) {
        let before, release, mid, land;
        play(style, { left, x: .7, user: true }, (G, p, a) => {
          const u = (a.t - a.rel) / (a.land - a.rel);
          const hips = turned(p, a, 'Pelvis');
          if (u >= -.12) before ??= hips;
          if (a.done) release ??= hips;
          if (u >= .5) mid ??= hips;
          if (u >= 1) {
            land ??= hips;
            assert.ok(turned(p, a, 'Spine2') > (a.back ? .15 : .40), 'the shoulders follow the hips');
            assert.ok(Math.abs(hips - land) < .05, 'steady over the planted feet');
          }
        });
        assert.ok(before < release && Math.abs(release) < .10, 'still turning at the rim');
        assert.ok(mid - release > land - mid && land > mid && land < 1, 'eases to a stop');
      }
    });
  }
  test('catching the rim absorbs the rest of a 360 without restarting it on the drop', () => {
    let peak = 0, dropped = false;
    play('spinTwo', { user: true, held: .65 }, (G, p, a) => {
      G.antics.hanging = () => null;
      if (!a.done) return;
      const hips = turned(p, a, 'Pelvis');
      peak = Math.max(peak, hips);
      if (a.hg > .5) assert.ok(Math.abs(hips) < .05);
      if (a.dropped) dropped = true;
    });
    assert.ok(peak > .15 && dropped);
  });
  for (const style of ['one', 'plant-two', 'reverse', 'stand']) test(style + ' carries the approach through release and slows on landing', () => {
    let last, approach, release, landing, finish;
    play(style, { x: .7, user: true }, (G, p, a) => {
      const along = (p.x - a.ex) * a.ux + (p.z - a.ez) * a.uz;
      if (a.t < a.rel) approach = along - last;
      else if (release == null) release = along - last;
      else assert.ok(along - last <= 1.1 * approach, 'the faster drop must not speed up horizontal travel');
      if (a.t >= a.land) landing ??= along;
      finish = along; last = along;
    });
    assert.ok(approach > 0 && release > .9 * approach && release < 1.1 * approach);
    assert.ok(style === 'stand' ? landing > .2 && landing < .6 : landing > .85 && landing < 1.35);
    assert.ok(finish >= landing && finish - landing < .05);
  });
});

describe('a running takeoff', () => {
  for (const [style, D] of Object.entries(DUNKS)) if (!D.base) test(style + ': plants opposite the finishing hand and drives that knee up', () => {
    for (const left of [false, true]) {
      const G = empty({ dunk: style }), p = put(G.p[0], left ? -1 : 1, HOOP - 3.4, { vz: 4 });
      p.pl = { ...p.pl, left }; p.yaw = Math.atan2(-p.x, HOOP - p.z);
      G.poss = 0; G.give(p, 'hold'); G.poseAll(DT); G.flight.step(DT); G.acting.r = () => .5;
      G.dunks.start(p, false, D.lob && style);
      // Approach from the weak side. Only an incoming ball calls for the outside hand.
      const a = p.act, finishLeft = D.lob ? !left : left, plant = finishLeft ? 'R' : 'L', drive = finishLeft ? 'L' : 'R';
      assert.equal(a.hand, finishLeft ? 0 : 1);
      until(G, () => a.t >= .55, 1);
      assert.ok(at(p, plant + ' Toe0')[1] < .08, plant + ' foot down');
      assert.ok(at(p, drive + ' Toe0')[1] > .18, drive + ' foot up');
      until(G, () => a.t >= .71, 1);
      assert.ok(at(p, drive + ' Calf')[1] > at(p, plant + ' Calf')[1] + .05, drive + ' knee leads');
    }
  });
});

describe('a running two-foot takeoff', () => {
  for (const [style, D] of Object.entries(DUNKS)) if (D.base === 'twoFoot') test(style + ': both feet hold the floor before they push off together', () => {
    for (const left of [false, true]) {
      const G = empty({ dunk: style }), p = put(G.p[0], left ? -.8 : .8, HOOP - 3.4, { vz: 4 });
      p.yaw = Math.atan2(-p.x, HOOP - p.z);
      G.poss = 0; G.give(p, 'hold'); G.poseAll(DT); G.flight.step(DT);
      G.shooting.handed = () => left; G.dunks.start(p, false);
      const a = p.act, feet = () => ['L', 'R'].map(q => at(p, q + ' Toe0'));
      assert.equal(a.clip, left ? 'twoFoot~' : 'twoFoot');
      until(G, () => a.t >= .52, 1);
      const plant = feet(), hips = at(p, 'Pelvis')[1];
      assert.ok(Math.abs(plant[0][0] - plant[1][0]) > .22, 'feet apart');
      until(G, () => a.t >= .59, 1, () => {
        feet().forEach((toe, i) => {
          assert.ok(toe[1] < .06, 'toe on the floor');
          assert.ok(Math.hypot(toe[0] - plant[i][0], toe[2] - plant[i][2]) < .04, 'no sliding');
        });
      });
      assert.ok(at(p, 'Pelvis')[1] > hips + .10, 'hips rise over the plant');
      until(G, () => a.t >= .66, 1);
      assert.ok(feet().every(toe => toe[1] > .15), 'both feet clear');
    }
  });
});

describe('a drawn dunk', () => {
  for (const style of ['windmill', 'plant-windmill']) test(style + ' gathers with both hands and carries the ball on a bent arm before reaching', () => {
    for (const left of [false, true]) {
      let gathered = false, carried = false, reached = false;
      play(style, { left }, (G, p, a) => {
        if (a.t < .45 || a.done) return;
        const ball = [G.ball.x, G.ball.y, G.ball.z], distance = bone => len(sub(ball, at(p, bone)));
        const arm = a.hand ? 'R' : 'L', [angle] = bend(p, arm);
        if (a.t < .51) gathered ||= distance('L Hand') < .21 && distance('R Hand') < .21;
        if (a.t >= .70 && a.t <= .81) {
          assert.ok(angle > 45 && angle < 90, `elbow bent ${angle} degrees`);
          assert.ok(distance(arm + ' Hand') < .21);
          carried = true;
        }
        if (a.t > .91 && angle < 35 && distance(arm + ' UpperArm') > .70) reached = true;
      });
      assert.ok(gathered && carried && reached, left ? 'left' : 'right');
    }
  });
  for (const style of ['double', 'clutch1', 'pump']) test(style + ': the driving knee comes up with the dip and drops on the second reach', () => {
    for (const left of [false, true]) {
      let tucked = false, opened = false;
      play(style, { left }, (G, p, a) => {
        const knee = at(p, a.hand ? 'R Calf' : 'L Calf');
        const drop = (at(p, 'Pelvis')[1] - knee[1]) / p.s;
        if (a.t > .77 && a.t < .82 && G.ball.y < at(p, 'Spine2')[1] && drop < .15) tucked = true;
        if (tucked && !a.done && a.t > a.rel - .05 && drop > .30) opened = true;
      });
      assert.ok(tucked && opened);
    }
  });
  for (const style of ['tomahawk', 'statue', 'fly']) test(style + ': the knee leads while the dunking shoulder winds back, then that shoulder leads at the rim', () => {
    for (const left of [false, true]) {
      let wound = false, reached = false;
      play(style, { left }, (G, p, a) => {
        const [drive, other] = a.hand ? ['R', 'L'] : ['L', 'R'];
        const forward = name => inFront(p, at(p, name))[2] / p.s;
        const lead = joint => forward(drive + joint) - forward(other + joint);
        if (a.t >= .79 && a.t <= .82) {
          assert.ok(lead(' Calf') > .20);
          assert.ok(lead(' UpperArm') < 0);
          wound = true;
        }
        if (a.t >= a.rel - .03 && !a.done) {
          assert.ok(lead(' UpperArm') > .06);
          assert.ok(forward(other + ' Hand') < 0);
          reached = true;
        }
      });
      assert.ok(wound && reached);
    }
  });
  test('on the long jump he cocks the elbow in flight before extending over the rim', () => {
    for (const left of [false, true]) {
      let cocked = false, extended = false;
      play('fly', { left }, (G, p, a) => {
        if (a.t < .82 || a.done) return;
        const [angle] = bend(p, a.hand ? 'R' : 'L');
        if (a.t < .91 && angle > 80) cocked = true;
        if (cocked && a.t > .95 && angle < 35) extended = true;
      });
      assert.ok(extended);
    }
  });
  test('one-hand windup keeps the driving knee ahead and the free arm below the head', () => {
    for (const left of [false, true]) {
      let frames = 0;
      play('one', { left }, (G, p, a) => {
        if (a.t < .79 || a.t > .85) return;
        const [drive, other] = a.hand ? ['R', 'L'] : ['L', 'R'];
        assert.ok(at(p, drive + ' Calf')[1] > at(p, other + ' Calf')[1] + .10 * p.s);
        assert.ok(at(p, other + ' Hand')[1] < at(p, 'Head')[1]);
        frames++;
      });
      assert.ok(frames);
    }
  });
  for (const style of NEW) test(`${style}: neither shoulder is forced and the ball stays in his hands, clear of his head`, () => {
    for (const left of [false, true]) for (const man of [0, 4]) for (const x of [-.8, .8]) play(style, { left, man, x }, (G, p, a) => {
      if (a.done || a.t < DUNKS[style].ball[0][0] + .1) return;
      // The standing gather keeps the visible ball over the planted feet
      // while the simulation already moves him towards the rim.
      const b = G.ball.drawn || [G.ball.x, G.ball.y, G.ball.z], tag = `${left ? 'left' : 'right'}, player ${man}, at ${a.t.toFixed(2)}`;
      for (const [i, q] of ['L', 'R'].entries()) { const [, u, f] = bend(p, q), s = strain(axis(p, 0), axis(p, 1), axis(p, 2), u, f, i ? -1 : 1); assert.ok(s < 3.6, `${tag}: ${q} shoulder ${s.toFixed(1)}`); if (a.two || i === a.hand) { const d = len(sub(at(p, q + ' Hand'), b)); assert.ok(d < .30, `${tag}: ${q} hand ${(d * 100).toFixed(0)} cm from the middle of the ball`); } }
      assert.ok(len(sub(at(p, 'Head'), b)) > .25, `${tag}: the ball is in his face`);
    });
  });
  test('they look like what they are called', () => {
    const top = {}, see = (k, v) => { top[k] = Math.max(top[k] ?? -9, v); }; const watch = (style, f) => { for (const left of [false, true]) play(style, { left }, (G, p, a) => { if (!a.done) f(G, p, a, left ? 1 : -1, inFront(p, [G.ball.x, G.ball.y, G.ball.z])); }); };
    watch('scoop', (G, p, a, g, b) => { if (a.t < .72 && b[1] < .15) see('scoop', b[2]); }); assert.ok(top.scoop > .5, 'sweeps forward below the shoulder');
    watch('clutch1', (G, p, a, g, b) => { if (a.t > .62 && a.t < .69) see('first', b[1]); if (a.t > .74 && a.t < .81) see('dip', -b[1]); if (a.t > .88) see('second', b[1]); });
    assert.ok(top.first > .45 && top.dip > 0 && top.second > .6, 'raises it, pulls it down and raises it again');
    watch('knee', (G, p, a, g) => { const q = g < 0 ? 'R' : 'L', o = g < 0 ? 'L' : 'R'; see('knee', at(p, q + ' Calf')[1] - at(p, o + ' Calf')[1]); }); assert.ok(top.knee > .3, `one knee ${top.knee.toFixed(2)} above the other`);
    watch('arch', (G, p, a, g, b) => { if (a.t > .7) see('arch', -b[2]); }); assert.ok(top.arch > .12, `the ball ${top.arch.toFixed(2)} behind him`);
    watch('side', (G, p, a, g, b) => see('side', b[0] * g)); assert.ok(top.side > .6, `the ball ${top.side.toFixed(2)} out`);
    watch('mill2', (G, p, a, g, b) => { if (a.t > .5) see(b[1] < 0 ? 'low' : 'high', b[0] * g); }); assert.ok(top.low > .25 && top.high > .25, 'out to the side low, and still there on the way up');
    watch('fly', (G, p, a) => { const f = v => inFront(p, v)[2]; if (a.t > .75 && a.t < .95) see('fly', Math.abs(f(at(p, 'L Foot')) - f(at(p, 'R Foot')))); }); assert.ok(top.fly > .75, `his feet ${top.fly.toFixed(2)} apart`);
  });
  test('his free arm comes off the ball smoothly and is held out, not folded', () => {
    for (const style of ['side', 'fly', 'stand1']) for (const left of [false, true]) { let was = null, n = 0; play(style, { left }, (G, p, a) => { const o = 1 - a.hand ? 'R' : 'L', h = inFront(p, at(p, o + ' Hand')); if (was && a.t > DUNKS[style].ball[0][0]) assert.ok(len(sub(h, was)) < 13 * DT, `${style} at ${a.t.toFixed(2)}`); was = h; if (!a.done && a.t > a.rel - .15) { n++; assert.ok(bend(p, o)[0] < 80, `${style}: elbow at ${bend(p, o)[0].toFixed(0)}`); } }); assert.ok(n > 3); }
  });
});
test('a better jumper gets higher, and the same man gets more lift with a run-up', () => {
  for (const man of [0, 4]) {
    const rise = (style, jump) => {
      let peak = 0;
      play(style, { man, jump }, (G, p) => {
        const standing = p.rig.lift(p.rig.L.stand) * p.s;
        peak = Math.max(peak, at(p, 'Pelvis')[1] - standing);
        // Even fully upright, an ordinary jumper should have room above his head under the ring.
        if (jump === 55) assert.ok(2 * p.s + peak < CT.RIM - .08);
      });
      return peak;
    };
    let lastRun = 0, lastStand = 0;
    for (const jump of [55, 75, 95]) {
      const run = rise('two', jump), stand = rise('stand', jump);
      assert.ok(run > lastRun + .03 && stand > lastStand + .03, `player ${man} at ${jump}`);
      assert.ok(run > stand + .06, `player ${man} at ${jump}: ${run} running, ${stand} standing`);
      lastRun = run; lastStand = stand;
    }
  }
});

describe('the throw-down', () => {
  // the wrist, the knuckles and the ball over the ring, frame by frame; r is the frame in which he lets go
  const knuckles = (p, i) => { const { L, G } = p.rig, A = L.arm[i], m = A.Ha * 9; return at(p, (i ? 'R' : 'L') + ' Hand')[1] + .10 * (G[m + 3] * A.hd[0] + G[m + 4] * A.hd[1] + G[m + 5] * A.hd[2]) / len(A.hd); };
  const film = (style, o) => { const l = []; play(style, o, (G, p, a) => { if (a.D.meet && a.t < a.D.meet) return; l.push({ done: a.done, ball: G.ball.y - CT.RIM, hand: knuckles(p, a.hand) - CT.RIM, wrist: at(p, (a.hand ? 'R' : 'L') + ' Hand')[1] - CT.RIM, gap: len(sub(at(p, (a.hand ? 'R' : 'L') + ' Hand'), [G.ball.x, G.ball.y, G.ball.z])) }); }); return [l, l.findIndex(f => f.done)]; };
  for (const style of Object.keys(DUNKS).filter(k => !DUNKS[k].lob)) test(`${style}: the ball goes up over the ring and is driven down through it, and his hand goes down with it`, () => {
    for (const left of [false, true]) for (const man of [0, 1, 4]) {
      const [l, r] = film(style, { left, man, x: .5 }), tag = `${left ? 'left' : 'right'}, player ${man}: `, before = l.slice(Math.max(0, r - 12), r), top = Math.max(...before.map(f => f.ball)), last = l[r - 1]; assert.ok(top > .27, `${tag}the ball only gets ${(top * 100).toFixed(0)} cm over the ring`); assert.ok(top - last.ball > .08, `${tag}it comes down ${((top - last.ball) * 100).toFixed(0)} cm in his hand`);
      const v = (l[r - 1].ball - l[r - 2].ball) / DT; assert.ok(v < -2.2, `${tag}at ${v.toFixed(1)} m/s`); assert.ok(before.every(f => f.gap < .30) && l[r].gap < .30, `${tag}his hand comes off it`);
      // A low finish can clear the iron with the wrist below the centre of the ball.
      const high = Math.max(...before.map(f => f.wrist)); assert.ok(high > .08, `${tag}his wrist is ${(high * 100).toFixed(0)} cm over the ring`); for (let i = r; i < r + 4; i++) assert.ok(l[i].hand < l[i - 1].hand - .02, `${tag}his hand stops ${i - r} frames after the ball has gone, ${(l[i - 1].hand - l[i].hand).toFixed(3)}`); assert.ok(l[r + 3].hand < .04, `${tag}his fingers are not in the hoop: the knuckles are ${(l[r + 3].hand * 100).toFixed(0)} cm over the ring`);
    }
  });
});
describe('hanging on the rim', () => {
  test('each way is thigh and knee for both legs, within what they can do', () => { for (const [k, l] of Object.entries(HANGS)) { assert.equal(l.length, 4, k); for (const i of [0, 2]) assert.ok(l[i] > -.45 && l[i] < 1.8 && l[i + 1] >= 0 && l[i + 1] < 1.8, k); } });
  test('his legs go there smoothly and come back before he lands, whichever hand he dunked with', () => {
    const seen = {}; for (const hung in HANGS) for (const left of [false, true]) for (const style of ['one', 'two', 'reverse', 'fly']) {
      let was = null, mid = null; const a = play(style, { left, user: true, hung, held: .9 }, (G, p, a) => {
        G.antics.hanging = () => null; // he only hangs there: a chin-up tucks his knees, see antics.test.js
        if (a.hg) assert.ok(Number.isFinite(G.dunks.rimLift(p, a)), `${style} lost its lift on the rim`);
        const o = at(p, 'Pelvis'), f = ['L Foot', 'R Foot'].map(n => { const d = sub(at(p, n), o), c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [c * d[0] - s * d[2], d[1], s * d[0] + c * d[2]]; }); if (was && a.hg) f.forEach((v, i) => assert.ok(len(sub(v, was[i])) < 9 * DT, `${style}, ${hung}: foot at ${a.hg.toFixed(2)}`)); was = f; if (a.hg > .7 && !mid) mid = left ? [f[1], f[0]] : f;
        if (a.dropped && a.t > a.land) assert.ok(f.every(v => v[1] < -.55), `${style}, ${hung}: his feet are not under him`);
      }); assert.ok(a.hg > .8 && mid, `${style}, ${hung}`); if (style === 'two' && !left) seen[hung] = mid;
    }
    assert.ok(seen.swing.every(v => v[2] > .15) && seen.bow.every(v => v[2] < -.25)); assert.ok(seen.kick[1][1] - seen.kick[0][1] > .3); assert.ok(seen.tuck.every((v, i) => v[1] > seen.still[i][1] + .15));
  });
});
