import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { CT } from '../src/game/court.js';
import { CELEBRATIONS, ON_RIM } from '../src/animation/celebrations.js';
import { DUNKS, HANGS } from '../src/animation/dunks.js';
import { MOVES } from '../src/animation/moves.js';
import { PASSES, CATCHES } from '../src/animation/passes.js';
import { STANDS, TRICKS } from '../src/animation/idles.js';
import { CONTESTS, HANDS_UP } from '../src/animation/contests.js';
import { BOARDS, WAITING } from '../src/animation/boards.js';
import { REACHES } from '../src/animation/steals.js';
import { HOLDS } from '../src/animation/holds.js';
import { ENDS, KICKS } from '../src/animation/jumpers.js';
import { DIVES, FALLS } from '../src/animation/dives.js';
import { STEP, Take, catalogue, grouped, searchAnimations, record, seam } from '../src/debug/takes.js';
import { Orbit, smooth } from '../src/debug/orbit.js';
import { lib } from './helpers.js';

const L = lib(), LIST = catalogue(L), get = id => LIST.find(i => i.id === id), GUARD = TEAMS[0].roster[0], CENTER = TEAMS[3].roster[4], LEFTY = TEAMS.flatMap(t => t.roster).find(p => p.left);
// plays one through and says what went on in it
function play(id, man = GUARD, mirror = false) {
  const t = new Take(L, man, get(id), mirror), p = t.p, saw = { styles: new Set(), kinds: new Set(), moves: new Set(), gestures: new Set(), hands: new Set(), top: 0, seen: 0, bad: 0, hip: p.rig.L.C.Pelvis * 3, t, p };
  saw.frames = record(t, () => {
    const a = p.act, b = t.G.ball; if (a) { if (a.style) saw.styles.add(a.style); saw.kinds.add(a.kind || a.name); if (a.hand != null) saw.hands.add(a.hand); } if (p.cr) saw.moves.add(p.cr.k); for (const k of ['sp', 'bk', 'hs', 'post']) if (p[k]) saw.moves.add(k); if (p.A.g) saw.gestures.add(p.A.g.n);
    if (t.seen) saw.seen++; saw.top = Math.max(saw.top, p.rig.P[1]); if (![...p.rig.P, ...(t.seen ? [b.x, b.y, b.z] : [])].every(Number.isFinite)) saw.bad++; return Float32Array.from(p.rig.P);
  }); return saw;
}

describe('the list of animations', () => {
  test('search finds the finger spin by name or group and clears back to the whole list', () => {
    for (const q of ['ball Spin on finger', 'finger tricks', '  SPIN   ball  ']) assert.ok(searchAnimations(LIST, q).includes(get('trick-finger')), q);
    assert.deepEqual(searchAnimations(LIST, '   '), LIST);
    assert.deepEqual(searchAnimations(LIST, 'missing animation'), []);
  });
  test('has one of each, in groups', () => { assert.equal(new Set(LIST.map(i => i.id)).size, LIST.length); for (const [g, l] of grouped(LIST)) { assert.ok(g && l.every(i => i.name)); assert.equal(new Set(l.map(i => i.name)).size, l.length, `two of the same name under ${g}`); } });
  test('every dunk, stance, trick, celebration and clip is in it', () => {
    for (const k in DUNKS) assert.ok(get('dunk-' + k), k); for (const k in STANDS) assert.ok(get('stand-' + k), k); for (const k in PASSES) assert.ok(get('pass-' + k), k); for (const k in CATCHES) assert.ok(get('catch-' + k), k); for (const k in TRICKS) assert.ok(get('trick-' + k), k); for (const k in CELEBRATIONS) assert.ok(get('cheer-' + k), k); for (const k in ON_RIM) assert.ok(get('rim-' + k), k); for (const k in L.clips) if (!k.endsWith('~')) assert.ok(get('clip-' + k), k);
    for (const [id, T] of Object.entries({ contest: CONTESTS, hand: HANDS_UP, rebound: BOARDS, wait: WAITING, steal: REACHES, dive: DIVES, fall: FALLS, hold: HOLDS, legs: KICKS })) for (const k in T) assert.ok(get(`${id}-${k}`), `${id}-${k}`);
  });
  test('includes every follow-through and rim hang', () => {
    for (const k of ENDS) assert.ok(get('end-' + k), k);
    for (const k in HANGS) for (const id of k === 'still' ? ['hang-one', 'hang-two'] : ['hang-' + k]) assert.ok(get(id), id);
  });
  test('so is every move', () => { const by = { jumper: 'jumper', under: 'under', drop: 'drop-in', block: 'contest-high' }; for (const k in MOVES) assert.ok(get(by[k] || k), `${k} is a new move: add it to src/debug/takes.js`); });
});

describe('every animation plays', () => {
  for (const [g, l] of grouped(LIST)) test(g, () => {
    for (const { id, ball } of l) for (const [man, mirror] of [[GUARD, false], [CENTER, true]]) {
      const s = play(id, man, mirror), n = s.frames.length, far = Math.max(...s.frames.map(f => Math.max(Math.abs(f[s.hip]) - 7.6, Math.abs(f[s.hip + 2]) - 14.3))); assert.equal(s.bad, 0, `${id} has a joint nowhere`); assert.ok(n > 30 && n * STEP < 11, `${id} is ${n} frames long`); assert.equal(s.seen > 0, ball, `${id}: is there a ball?`);
      assert.ok(far < 0, `${id} leaves the floor by ${far.toFixed(1)} m`);
    }
  });
});

describe('what is on the label is what he does', () => {
  test('dunks: the right one, through the hoop, for a man who can’t dunk too', () => { const small = { ...GUARD, a: { ...GUARD.a, dunk: false, jmp: 50 } }; for (const k in DUNKS) for (const man of [GUARD, small]) { const s = play('dunk-' + k, man); assert.deepEqual([...s.styles], [k]); assert.ok(s.t.G.hoops.through[0] > 0, `${k} missed`); } });
  test('shots and layups', () => { for (const [id, k] of [['jumper', 'shot'], ['three', 'shot'], ['pullup', 'pullup'], ['drift', 'drift'], ['leaner', 'leaner'], ['onefoot', 'onefoot'], ['over', 'over'], ['quick', 'quick'], ['legs-heels', 'shot'], ['end-snap', 'shot'], ['fade', 'fade'], ['hook', 'hook'], ['stepback-shot', 'shot'], ['free', 'shot'], ['layup', 'layup'], ['euro', 'euro'], ['float', 'float'], ['roll', 'roll'], ['stretch', 'stretch'], ['scoop', 'scoop'], ['reverse', 'reverse'], ['clutch', 'clutch'], ['power', 'power'], ['tip', 'block']]) { const s = play(id); assert.deepEqual([...s.kinds], [k], id); assert.ok(s.t.G.hoops.through[0] > 0, `${id} missed`); } });
  test('up and under: a fake first, and then under the man it was meant for', () => { const s = play('under'); assert.deepEqual([...s.kinds], ['shot', 'under']); assert.ok(s.t.G.hoops.through[0] > 0); });
  test('a pump fake keeps the ball and the floor', () => { const s = play('pump'); assert.equal(s.t.G.ball.own, s.p); assert.ok(s.top < 1.2); });
  test('moves off the dribble', () => { for (const [id, k] of [['cross', 'cross'], ['cross-run', 'cross'], ['behind', 'behind'], ['switch', 'switch'], ['spin', 'sp'], ['hesitate', 'hs'], ['hang', 'hs'], ['legs', 'legs'], ['inout', 'inout'], ['double', 'double'], ['double-run', 'double'], ['push', 'push'], ['stepback', 'bk'], ['post', 'post'], ['drop-in', 'sp']]) assert.ok(play(id).moves.has(k), id); });
  test('gestures, and nothing besides', () => { for (const [id, k] of [['jab', 'jab'], ['sweep', 'sweep'], ['toss', 'toss'], ['call', 'call'], ...Object.keys(STANDS).map(k => ['stand-' + k, k]), ...Object.keys(TRICKS).map(k => ['trick-' + k, k])]) assert.deepEqual([...play(id).gestures], [k], id); });
  test('a rebound and a catch end with the ball in his hands', () => { for (const id of ['rebound-two', 'rebound-one', 'steal-pass', 'catch-chest', 'catch-one']) { const s = play(id); assert.equal(s.t.G.ball.own, s.p, id); } });
  test('contests, hands up, rebounds and steals: the one on the label', () => {
    const one = (id, k, look) => { const t = new Take(L, GUARD, get(id)), saw = new Set(); record(t, () => { const x = look(t.p); if (x) saw.add(x); }); assert.deepEqual([...saw], [k], id); };
    for (const k in CONTESTS) one('contest-' + k, k, p => p.act && p.act.show && p.act.show.kind); for (const k in BOARDS) one('rebound-' + k, k, p => p.act && p.act.show && p.act.show.kind); for (const k in HANDS_UP) one('hand-' + k, k, p => p.up && p.up.kind); for (const k in REACHES) one('steal-' + k, k, p => p.rq && p.rq.kind);
  });
  test('missed dunks bounce clear and the player gets back up after either fall', () => {
    for (const end of ['feet', 'seat', 'flat']) for (const mirror of [false, true]) {
      const { t, kinds, p } = play('miss-' + end, GUARD, mirror);
      assert.equal(t.G.practice.stats.m, 0);
      assert.ok(t.G.ball.rimT > 0 && t.G.hoops.through[0] < 0);
      assert.equal(kinds.has('seat'), end === 'seat');
      assert.equal(kinds.has('flat'), end === 'flat');
      assert.equal(p.act, null);
    }
  });
  test('the dunker is already off balance before the first foot comes down', () => {
    for (const id of ['miss-seat', 'miss-flat']) for (const mirror of [false, true]) {
      const t = new Take(L, GUARD, get(id), mirror), { p } = t;
      let airborne = 0, falling = 0, height = Infinity;
      record(t, () => {
        const a = p.act;
        if (!(a?.dunk && a.done || a?.name === 'fall' && a.t < .36)) return;
        const at = name => p.rig.bone(name, [0, 0, 0]);
        const hip = at('Pelvis'), left = at('L Foot'), right = at('R Foot');
        const ahead = q => (q[0] - hip[0]) * Math.sin(p.yaw) + (q[2] - hip[2]) * Math.cos(p.yaw);
        if (a.dunk && a.land - a.t > .06) return;
        assert.ok(hip[1] < height, id + ' stops dropping');
        height = hip[1];
        assert.ok(ahead(at('Head')) < -.14, id + ' straightens up');
        assert.ok(Math.max(ahead(left), ahead(right)) > .35, id + ' puts the feet back under him');
        if (a.dunk) {
          assert.ok(Math.min(left[1], right[1]) > .25 && Math.abs(left[1] - right[1]) > .08);
          airborne++;
        } else falling++;
      });
      assert.ok(airborne >= 2 && falling >= 5);
    }
  });
  test('hanging on the rim takes longer than letting go', () => assert.ok(play('hang-two').frames.length > play('dunk-two').frames.length + 40));
});

describe('a take', () => {
  test('uses his own hand, or the other one mirrored', () => { for (const id of ['jumper', 'layup', 'roll', 'reverse', 'dunk-one']) { assert.deepEqual([...play(id).hands], [1]); assert.deepEqual([...play(id, GUARD, true).hands], [0]); assert.deepEqual([...play(id, LEFTY).hands], [0]); assert.deepEqual([...play(id, LEFTY, true).hands], [1]); } });
  test('leaves the player it was made from alone', () => { const was = JSON.stringify(GUARD); play('fade', GUARD, true); assert.equal(JSON.stringify(GUARD), was); });
  test('is the same every time', () => { for (const id of ['drib-guarded', 'dunk-windmill', 'sprint']) assert.deepEqual(play(id).frames, play(id).frames, id); });
  test('of something that goes round ends close to where it began', () => {
    for (const { id, loop } of LIST) if (loop) {
      const { frames, p } = play(id), a = frames[0], b = frames.at(-1), hip = p.rig.L.C.Pelvis * 3; let most = 0; for (let i = 0; i < a.length; i += 3) most = Math.max(most, Math.hypot(a[i] - a[hip] - b[i] + b[hip], a[i + 1] - b[i + 1], a[i + 2] - a[hip + 2] - b[i + 2] + b[hip + 2])); assert.ok(most < .35, `${id} jumps ${most.toFixed(2)} m`);
    }
  });
  test('a loop is cut where the pose comes round again, going the same way', () => { const l = Array.from({ length: 60 }, (_, i) => [Math.sin(i * Math.PI / 10)]); assert.equal(seam(l, 5), 20); assert.equal(seam(l, 25), 40); });
});

describe('the camera', () => {
  const V = () => ({ set(x, y, z) { Object.assign(this, { x, y, z }); } }), shot = (o, at, aspect = 1.6, free = [0, 0, 1, 1]) => { const cam = { p: V(), t: V() }; o.aim(cam, at, aspect, free); return cam; };
  // where a point of the court lands in the picture, from 0 to 1 across and down
  const seen = ({ p, t, fov }, [x, y, z], aspect) => { const n = v => { const l = Math.hypot(...v); return v.map(a => a / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], f = n([t.x - p.x, t.y - p.y, t.z - p.z]), r = n(cr(f, [0, 1, 0])), u = cr(r, f), v = [x - p.x, y - p.y, z - p.z], dot = a => a[0] * v[0] + a[1] * v[1] + a[2] * v[2], h = Math.tan(fov * Math.PI / 360); return [.5 + dot(r) / dot(f) / h / aspect / 2, .5 - dot(u) / dot(f) / h / 2]; };
  test('keeps him in the middle of the free part of the picture', () => { const o = new Orbit(); for (const [aspect, free] of [[1.8, [.27, 0, 1, .8]], [.5, [0, 0, 1, .45]]]) for (const [dx, dy] of [[0, 0], [300, 40], [-500, 60]]) { o.turn(dx, dy); const [x, y] = seen(shot(o, [1, 1, 3], aspect, free), [1, 1, 3], aspect); assert.ok(Math.abs(x - (free[0] + free[2]) / 2) < 1e-6 && Math.abs(y - (free[1] + free[3]) / 2) < 1e-6, `${x}, ${y}`); } });
  test('comes nearer as it zooms, and stops', () => { const o = new Orbit(), far = () => o.distance(1.6, [0, 0, 1, 1]), d = far(); o.by(2); assert.ok(Math.abs(far() - d / 2) < 1e-9); o.by(1e9); assert.ok(far() > .3); o.by(1e-9); assert.ok(far() < 40); });
  test('never goes under the floor or over the top', () => { const o = new Orbit(); o.turn(0, -9999); assert.ok(shot(o, [0, 1, 0]).p.y > .1); o.turn(0, 9999); assert.ok(o.el < Math.PI / 2); });
  test('resets', () => { const o = new Orbit(), { yaw, el } = o; o.turn(99, 99); o.by(3); o.reset(); assert.deepEqual([o.yaw, o.el, o.zoom], [yaw, el, 1]); });
  test('follows a smooth path that keeps up with him', () => { const l = Array.from({ length: 50 }, (_, i) => [i * .1, i % 2]), s = smooth(l, 6); s.forEach((p, i) => assert.ok(Math.abs(p[0] - l[i][0]) < 1e-9)); assert.ok(Math.abs(s[25][1] - .5) < .1); });
});
test('the hoop he goes to is the one takes are staged for', () => assert.ok(Math.abs(new Take(L, GUARD, get('jumper')).G.hoop(0) - CT.HZ) < 1e-9));

describe('basketball footwork and celebration timing', () => {
  function motion(id, man, mirror = false) {
    const t = new Take(L, man, get(id), mirror), { p } = t;
    return record(t, () => {
      const at = name => p.rig.bone(name, [0, 0, 0]), l = at('L Foot'), r = at('R Foot');
      const width = (l[0] - r[0]) * Math.cos(p.yaw) - (l[2] - r[2]) * Math.sin(p.yaw);
      const hands = ['L', 'R'].map(side => at(side + ' Hand')[1] / p.s);
      return { fist: Math.min(...p.rig.sh.map(h => h.fist)), air: Math.min(p.rig.sole('L'), p.rig.sole('R')), width: width / p.s, hips: at('Pelvis')[1] / p.s, low: Math.min(...hands), high: Math.max(...hands) };
    });
  }
  for (const man of [GUARD, CENTER]) {
    test('both shuffles keep the trail foot inside the lead foot for ' + man.name, () => {
      for (const id of ['left', 'right']) assert.ok(motion(id, man).every(f => f.width > .12), id);
    });
    test('a backdown stays low and wide for ' + man.name, () => {
      const steps = motion('post', man).slice(24);
      assert.ok(steps.length && steps.every(f => f.width > .20 && f.hips < 1 && f.air < .015));
    });
    test('the arms drive before reaching running speed for ' + man.name, () => {
      assert.ok(motion('start', man).slice(38, 46).some(f => f.high > f.hips + .14));
    });
  }
  test('the fist rises twice and the crowd lift starts with a dip', () => {
    for (const mirror of [false, true]) {
      const pump = motion('cheer-pump', GUARD, mirror), crowd = motion('cheer-hype', GUARD, mirror);
      assert.ok(pump[40].fist > .90);
      assert.ok(pump[40].high > pump[54].high + .40 && pump[70].high > pump[54].high + .40);
      assert.ok(crowd[60].hips > crowd[42].hips + .04 && crowd[60].low > 1.85);
    }
  });
});

describe('triple threat and jab step', () => {
  for (const man of [GUARD, CENTER]) for (const mirror of [false, true]) {
    test(`${man.name} jabs with the ${mirror ? 'left' : 'right'} foot and keeps the other planted`, () => {
      const t = new Take(L, man, get('jab'), mirror), { p } = t;
      const frames = record(t, () => {
        const toe = side => p.rig.bone(side + ' Toe0', [0, 0, 0]);
        return { lead: toe(mirror ? 'L' : 'R'), pivot: toe(mirror ? 'R' : 'L'), hips: p.rig.P[1] };
      });
      const start = frames[12], plant = frames[42], end = frames[86];
      assert.ok(Math.abs(start.lead[0] - start.pivot[0]) > .40 * p.s);
      assert.ok(plant.lead[2] - start.lead[2] > .25 * p.s);
      assert.ok(plant.hips < start.hips - .05 * p.s);
      assert.ok(Math.abs(end.lead[2] - start.lead[2]) < .12 * p.s);
      for (const { pivot } of frames.slice(16, 75)) {
        assert.ok(Math.hypot(pivot[0] - start.pivot[0], pivot[2] - start.pivot[2]) < .04 * p.s);
      }
    });
  }
});
