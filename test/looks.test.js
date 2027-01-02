// What tells one move from another at a glance, measured on the finished body: a crossover is low and wide, a hesitation stops, a dunk is at the end of a long arm.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DIVES, MEET, SHOVE } from '../src/animation/dives.js';
import { DUNKS } from '../src/animation/dunks.js';
import { TEAMS } from '../src/game/league.js';
import { CT } from '../src/game/court.js';
import { Take, catalogue, record } from '../src/debug/takes.js';
import { lib } from './helpers.js';

const L = lib(), LIST = catalogue(L), DEG = 180 / Math.PI, sub = (a, b) => a.map((v, i) => v - b[i]), len = a => Math.hypot(...a), angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.reduce((s, v, i) => s + v * b[i], 0) / len(a) / len(b)))) * DEG;
// plays it in the viewer, with either hand, and calls each(p, t, take) for every picture
const play = (id, each, mirrors = [false, true]) => { for (const m of mirrors) { const t = new Take(L, TEAMS[0].roster[0], LIST.find(i => i.id === id), m); record(t, () => each(t.p, t, m)); } };
const at = (p, n) => p.rig.bone(n, [0, 0, 0]), side = (p, v) => Math.cos(p.yaw) * (v[0] - p.x) - Math.sin(p.yaw) * (v[2] - p.z), fore = (p, v) => Math.sin(p.yaw) * (v[0] - p.x) + Math.cos(p.yaw) * (v[2] - p.z);
const elbow = (p, q) => { const [U, F, H] = ['UpperArm', 'Forearm', 'Hand'].map(n => at(p, `${q} ${n}`)); return angle(sub(F, U), sub(H, F)); }, seen = b => b.drawn || [b.x, b.y, b.z], sideOf = i => i ? 'R' : 'L';

describe('hands', () => {
  test('the hip hold follows the pelvis as his weight shifts', () => {
    const range = l => Math.max(...l) - Math.min(...l);
    for (const mirror of [false, true]) {
      const hips = [], ball = [];
      play('hold-hip', (p, t) => {
        if (t.t < 0) return; // The viewer first takes the ball from both hands to the hip.
        hips.push(side(p, at(p, 'Pelvis')));
        ball.push(side(p, seen(t.G.ball)));
      }, [mirror]);
      assert.ok(range(ball) > .025);
      assert.ok(range(ball.map((x, i) => x - hips[i])) < .6 * range(hips));
    }
  });
  test('folding, calling and pointing ease back into the resting pose', () => {
    for (const [id, limit] of [['stand-folded', 3.5], ['stand-held', 3.5], ['stand-low', 3.5], ['call', 5.5], ['point', 4]]) {
      for (const mirror of [false, true]) {
        let last, peak = 0;
        play(id, p => {
          const hands = ['L Hand', 'R Hand'].map(n => at(p, n));
          if (last) hands.forEach((v, i) => { peak = Math.max(peak, len(sub(v, last[i])) * 60); });
          last = hands;
        }, [mirror]);
        assert.ok(peak < limit, `${id} wrist reaches ${peak.toFixed(2)} m/s`);
      }
    }
  });
  test('hold-hip: the elbow stays beside him and the wrist cups the ball from the front', () => {
    play('hold-hip', (p, t) => {
      if (t.t < 0) return;
      const q = sideOf(p.A.grip === 'hip' ? 1 : 0);
      assert.ok(fore(p, at(p, q + ' Forearm')) > fore(p, at(p, q + ' UpperArm')) - .16 * p.s);
      assert.ok(fore(p, at(p, q + ' Hand')) > fore(p, seen(t.G.ball)));
      assert.ok(elbow(p, q) < 80);
    });
  });
  // joints and tips of the fingers, from the matrices the mesh is drawn with
  const bm = new Float32Array(L.bones.length * 16), fingers = (p, side = '') => { p.rig.write(bm); return L.bones.flatMap((b, i) => /Finger/.test(b.n) && b.n.startsWith(side) ? [[0, 1, 2].map(k => bm[i * 16 + k] * b.H[0] + bm[i * 16 + 4 + k] * b.H[1] + bm[i * 16 + 8 + k] * b.H[2] + bm[i * 16 + 12 + k])] : []); };
  // the hand comes round from somewhere else in the first moments, and may brush it then
  test('dunk fingers stay aligned on the ball and curl forward around the rim', () => {
    let holds = 0, wraps = 0;
    for (const id of ['dunk-alley', 'hang-one', 'hang-two']) {
      const last = [];
      play(id, p => {
        const r = p.rig;
        r.write(bm);
        for (const s of [0, 1]) {
          const { hd, pn, ax } = L.palms[s], hand = L.arm[s].Ha * 9, H = L.fH[s];
          for (let i = 3; i < 15; i++) {
            // Measure the posed segment in the palm's frame, independent of the wrist.
            const f = s * 15 + i, j = i % 3 === 2 ? i - 1 : i, v = sub(H[j + 1], H[j]);
            const d = v.map((_, k) => v.reduce((n, x, m) => n + x * r.F[f * 9 + k * 3 + m], 0));
            const local = d.map((_, k) => d.reduce((n, x, m) => n + x * r.G[hand + m * 3 + k], 0) / len(v));
            const dot = axis => local.reduce((n, x, k) => n + x * axis[k], 0);
            if (r.hk?.[s]?.dunk && r.cw[s] > .95) {
              assert.ok(Math.abs(dot(ax)) < .22, id + ' sideways bend');
              holds++;
            }
            const curl = Math.atan2(dot(pn), dot(hd)), prev = last[f];
            if (prev && r.hw[s] > .1 && r.hw[s] > prev.grip + .01) {
              const turn = curl - prev.curl;
              assert.ok(Math.atan2(Math.sin(turn), Math.cos(turn)) > -.05, id + ' backward curl');
              wraps++;
            }
            last[f] = { curl, grip: r.hw[s] };
          }
        }
      });
    }
    assert.ok(holds && wraps);
  });
  for (const id of ['hold', 'hold-hip', 'trick-palm', 'trick-tuck', 'trick-juggle', 'trick-finger', 'jumper', 'three', 'fade', 'layup', 'roll', 'euro', 'dunk-one', 'dunk-two', 'dunk-tomahawk', 'catch-chest']) test(`${id}: the fingers lie on the ball and not in it`, () => {
    let n = 0, bad = 0; play(id, (p, t) => { const b = t.G.ball; if (b.own !== p || b.st === 'drib' || t.t < -.5) return; n++; const d = Math.min(...fingers(p).map(v => len(sub(v, seen(b))))); if (d < CT.B - .015) bad++; assert.ok(d > CT.B - .07, `${((CT.B - d) * 100).toFixed(1)} cm deep at ${t.t.toFixed(2)}`); }); assert.ok(n > 20); assert.ok(bad < n * .02 + 18, `${bad} of ${n} pictures`);
  });
  for (const style of ['between', 'plant-between', 'mill360', 'plant-mill360', 'alleyrev', 'stand', 'stand1', 'standrev']) {
    test(style + ': he keeps contact through the gather, transfer or catch', () => {
      let frames = 0;
      play('dunk-' + style, (p, t) => {
        const a = p.act, b = t.G.ball;
        if (!a?.dunk || a.done || b.own !== p || a.t < (a.D.base === 'shot' ? .24 : .70)) return;
        for (const side of a.two ? ['L', 'R'] : ['']) {
          const gap = Math.min(...fingers(p, side).map(v => len(sub(v, seen(b))))) - CT.B;
          assert.ok(Math.abs(gap) < .04, `${side} fingers ${(gap * 100).toFixed(1)} cm off the ball at ${a.t.toFixed(3)}`);
        }
        frames++;
      });
      assert.ok(frames >= 10);
    });
  }
  test('he straightens for a self-toss and opens both hands under the ball', () => {
    const frames = [];
    play('toss', (p, t) => {
      if (p.A.g?.n !== 'toss') return;
      const ball = seen(t.G.ball), left = at(p, 'L Hand'), right = at(p, 'R Hand');
      frames.push({ high: ball[1], reach: fore(p, ball) - fore(p, at(p, 'Head')),
        width: side(p, left) - side(p, right), wrists: (left[1] + right[1]) / 2 });
    }, [false]);
    const peak = frames.reduce((a, b) => b.high > a.high ? b : a);
    const push = frames.slice(0, frames.indexOf(peak));
    assert.ok(peak.reach > .10, 'the ball comes up under his chin');
    assert.ok(peak.width > Math.min(...push.map(f => f.width)) + .08);
    assert.ok(Math.max(...push.map(f => f.wrists)) - Math.min(...push.map(f => f.wrists)) > .12);
  });
  test('his hands turn over as he throws the ball from one to the other', () => { let lo = 180, hi = 0; play('trick-juggle', (p, t) => { if (t.t < 1 || t.t > 5) return; const r = p.rig, A = r.L.arm[1], g = A.Ha * 9, a = Math.acos(Math.max(-1, Math.min(1, [0, 1, 2].reduce((q, k) => q + r.G[g + 3 + k] * A.pn[k], 0)))) * DEG; lo = Math.min(lo, a); hi = Math.max(hi, a); }, [false]); assert.ok(hi - lo > 25, `${(hi - lo).toFixed(0)} degrees`); });
});

describe('dribbles', () => {
  const swing = id => { let wide = 0, high = 0, low = 9, hip = 9; play(id, (p, t) => { const q = p.cr; if (!q) return; const b = seen(t.G.ball); wide = Math.max(wide, Math.abs(side(p, b))); high = Math.max(high, b[1]); hip = Math.min(hip, at(p, 'Pelvis')[1]); }); return { wide, high, hip }; };
  test('a crossover is lower and wider than a change of hands', () => { const c = swing('cross'), s = swing('switch'); assert.ok(c.wide > s.wide + .08, `${c.wide} against ${s.wide}`); assert.ok(c.hip < s.hip - .06, `${c.hip} against ${s.hip}`); assert.ok(c.high < s.high + .02, `${c.high} against ${s.high}`); });
  test('between the legs he stands with one foot well ahead as the ball goes through', () => { let far = 0; play('legs', (p, t) => { if (p.cr && t.G.ball.y < .3) far = Math.max(far, Math.abs(fore(p, at(p, 'L Foot')) - fore(p, at(p, 'R Foot')))); }); assert.ok(far > .5, `${far.toFixed(2)} m`); });
  for (const id of ['hesitate', 'hang']) test(`${id}: he all but stops, and then goes`, () => { let before = 0, slow = 9, after = 0; play(id, p => { const v = Math.hypot(p.vx, p.vz); if (p.hs) slow = Math.min(slow, v); else if (slow === 9) before = v; else after = Math.max(after, v); }, [false]); assert.ok(slow < before * .35, `${before.toFixed(1)} to ${slow.toFixed(1)} m/s`); assert.ok(after > before * .9, `${after.toFixed(1)} m/s after`); });
});

describe('shots', () => {
  for (const id of ['layup', 'layup-side', 'float']) test(`${id}: the guide hand separates below the head as the shooting knee drives up`, () => {
    for (const mirror of [false, true]) {
      let frames = 0;
      play(id, p => {
        const a = p.act;
        if (a?.name !== 'layup' || a.t < .74 || a.t > .82) return;
        const q = sideOf(a.hand), other = sideOf(1 - a.hand);
        assert.ok(at(p, other + ' Hand')[1] < at(p, 'Head')[1]);
        const lead = (at(p, q + ' Calf')[1] - at(p, other + ' Calf')[1]) / p.s;
        assert.ok(id === 'float' ? lead > .08 && lead < .25 : lead > .25);
        frames++;
      }, [mirror]);
      assert.ok(frames);
    }
  });
  for (const id of ['jumper', 'three', 'pullup', 'fade', 'drift']) test(`${id}: arms in line, legs hanging, and straight down again`, () => play(id, (p, t, m) => {
    const a = p.act; if (!a || a.name !== 'shot') return; const g = a.hand ? -1 : 1, q = sideOf(a.hand), o = sideOf(1 - a.hand), tag = `${a.t.toFixed(2)} s${m ? ', mirrored' : ''}`;
    const away = g * (side(p, at(p, `${q} Hand`)) - side(p, at(p, `${q} UpperArm`))); if (a.t > a.rel + .03) assert.ok(away < .20, `the shooting hand is ${away.toFixed(2)} m out at ${tag}`);
    const out = -g * (side(p, at(p, `${o} Forearm`)) - side(p, at(p, `${o} UpperArm`))); if (a.t > .25) assert.ok(out < .24, `the other elbow is ${out.toFixed(2)} m out at ${tag}`);
    for (const s of ['L', 'R']) { const [T, C, F] = ['Thigh', 'Calf', 'Foot'].map(n => at(p, `${s} ${n}`)), k = angle(sub(C, T), sub(F, C)); if (a.t > .55 && a.t < .85) { assert.ok(k < 46, `${s} knee bent ${k.toFixed(0)} degrees at ${tag}`); assert.ok(fore(p, F) - fore(p, at(p, 'Pelvis')) > -.24, `${s} foot behind him at ${tag}`); } if (a.t > a.land) assert.ok(Math.abs(side(p, C) - (side(p, T) + side(p, F)) / 2) < .09, `${s} knee to the side at ${tag}`); }
  }));
  test('a euro step is two long steps, one to each side, and there is time to see them', () => {
    play('euro', (p, t, m) => { const a = p.act; if (!a || a.kind !== 'euro') return; t.steps ||= { L: [], R: [] }; for (const q of ['L', 'R']) if (a.t < 1.05 && at(p, `${q} Toe0`)[1] < .07) t.steps[q].push([a.t, at(p, `${q} Foot`)]); if (a.done && !t.told) { t.told = true; const c = Math.cos(a.ea), s = Math.sin(a.ea), across = v => c * v[0] - s * v[2], [l, r] = ['L', 'R'].map(q => t.steps[q].filter(([u]) => u > .2)), mid = l => across(l[l.length >> 1][1]); for (const f of [l, r]) assert.ok(f.length * f.length > 80, `${f.length} pictures of it`); assert.ok(Math.abs(mid(l) - mid(r)) > .45, `${Math.abs(mid(l) - mid(r)).toFixed(2)} m apart${m ? ', mirrored' : ''}`); } });
  });
  test('up and under: down under the arm he drew, and then up on the other side of it', () => play('under', (p, t) => { const a = p.act; if (!a || a.kind !== 'under') return; const y = at(p, 'Head')[1]; t.low = Math.min(t.low ?? 9, y); if (a.done && !t.told) { t.told = true; assert.ok(t.low < 1.62 * p.s, `head at ${t.low.toFixed(2)} m`); assert.ok(y > t.low + .7); } }));
  for (const id of ['layup', 'roll', 'stretch', 'reverse', 'clutch', 'power', 'euro', 'under']) test(`${id}: at the end of a long arm`, () => play(id, (p, t, m) => { const a = p.act; if (!a || a.name !== 'layup' || a.done || a.t < a.rel - .06) return; t.least = Math.min(t.least ?? 180, elbow(p, sideOf(a.hand))); if (a.t > a.rel - .02) assert.ok(t.least < 45, `elbow bent ${t.least.toFixed(0)} degrees${m ? ', mirrored' : ''}`); }));
  for (const [k, d] of Object.entries(DUNKS)) if (d.lob && !d.two) test(`${k}: only one hand reaches for the catch`, () => {
    for (const mirror of [false, true]) {
      let frames = 0;
      play(`dunk-${k}`, p => {
        const a = p.act;
        if (!a?.dunk || Math.abs(a.t - d.meet) > .03) return;
        const head = at(p, 'Head')[1];
        assert.ok(at(p, sideOf(a.hand) + ' Hand')[1] > head);
        assert.ok(at(p, sideOf(1 - a.hand) + ' Hand')[1] < head);
        frames++;
      }, [mirror]);
      assert.ok(frames);
    }
  });
  test('wide tomahawk: the empty hand leads, then drops as the feet trade places', () => {
    for (const mirror of [false, true]) {
      let wound = false, down = false;
      play('dunk-backswing', (p, t) => {
        const a = p.act;
        if (!a?.dunk || a.done) return;
        const other = sideOf(1 - a.hand), ball = seen(t.G.ball), chest = at(p, 'Spine2');
        const guide = at(p, other + ' Hand')[1] - chest[1];
        const split = at(p, sideOf(a.hand) + ' Calf')[1] - at(p, other + ' Calf')[1];
        if (guide > .35 && Math.abs(side(p, ball)) > .42 && fore(p, ball) < fore(p, chest) - .2 && split > 0) wound = true;
        if (wound && guide < 0 && split < -.06 && fore(p, ball) > fore(p, chest) + .3) down = true;
      }, [mirror]);
      assert.ok(wound && down);
    }
  });
  for (const style of ['spinTwo', 'plant-spinTwo']) test(style + ': both hands pull to the side of the head and extend together', () => {
    for (const mirror of [false, true]) {
      let beside = false, high = false;
      play('dunk-' + style, (p, t) => {
        const a = p.act;
        if (!a?.dunk || a.done || a.t < .72) return;
        const b = seen(t.G.ball), y = b[1] - at(p, 'Spine2')[1];
        for (const q of ['L', 'R']) assert.ok(len(sub(at(p, q + ' Hand'), b)) < .30);
        if (Math.abs(side(p, b)) > .18 && y < .65) beside = true;
        if (beside && Math.abs(side(p, b)) < .07 && y > .80) high = true;
      }, [mirror]);
      assert.ok(beside && high);
    }
  });
  for (const style of ['switchHigh', 'switchLow']) test(style + ': the ball changes hands at the intended height', () => {
    for (const mirror of [false, true]) {
      let start = false, swap = false, end = false;
      play('dunk-' + style, (p, t) => {
        const a = p.act;
        if (!a?.dunk || a.done || a.t < .60) return;
        const b = seen(t.G.ball), gap = hand => len(sub(at(p, sideOf(hand) + ' Hand'), b));
        const from = gap(1 - a.hand), to = gap(a.hand);
        assert.ok(Math.min(from, to) < .25);
        if (from < .22 && to > .40) start = true;
        if (start && Math.abs(a.t - a.D.swap) < .015 && Math.max(from, to) < .25) {
          const height = b[1] - at(p, 'Spine2')[1];
          swap = style === 'switchHigh' ? height > .48 : height < .04;
        }
        if (swap && to < .22 && from > .40) end = true;
      }, [mirror]);
      assert.ok(start && swap && end);
    }
  });
  // some are cocked behind the head on purpose
  for (const k of Object.keys(DUNKS)) if (LIST.some(i => i.id === `dunk-${k}`)) test(`${k}: he brings it down with a long arm`, () => {
    let least = 180;
    for (const mirror of [false, true]) {
      let frames = 0;
      play(`dunk-${k}`, p => {
        const a = p.act; if (!a?.dunk) return;
        if (!a.done && a.t > a.rel - .14) least = Math.min(least, elbow(p, sideOf(a.hand)));
        if (!a.done || frames >= 2) return;
        // The ball crosses the ring between release and the next frame. Check both arms on a two-handed finish.
        for (const q of a.two ? ['L', 'R'] : [sideOf(a.hand)]) {
          const bend = elbow(p, q);
          assert.ok(bend < 60, `${q} elbow bent ${bend.toFixed(0)} degrees at the rim, frame ${frames}`);
        }
        frames++;
      }, [mirror]);
      assert.equal(frames, 2);
    }
    assert.ok(least < 40, `never straighter than ${least.toFixed(0)} degrees`);
  });
});

describe('changes of speed at 60 fps', () => {
  // Measure the distance from where the previous frame's velocity would
  // have taken the joint. A reversal can be a hitch even on a short path.
  function smooth(id, during, read, limit) {
    let frames = 0;
    play(id, (p, t) => {
      const now = read(p, t);
      if (t.before && during(p, t)) {
        const d = len(sub(sub(now, t.prev), sub(t.prev, t.before)));
        assert.ok(d < limit, `${id} jumps ${(d * 100).toFixed(1)} cm at ${t.t.toFixed(3)} s`);
        frames++;
      }
      t.before = t.prev; t.prev = now;
    });
    assert.ok(frames > 3, id);
  }
  test('the ball rises out of the last bounce into a running gather', () => {
    for (const id of ['dunk-one', 'dunk-two', 'dunk-glass', 'layup', 'runner']) {
      smooth(id, p => p.act && p.act.t < (p.act.t0 ?? 0) + .14, (p, t) => seen(t.G.ball), .17);
    }
  });
  test('the elbow rolls into an overhead swing without snapping sideways', () => {
    for (const id of ['dunk-plant-salute', 'dunk-standHook', 'dunk-spinHawk']) {
      smooth(id, p => p.act?.t < .60, p => p.act && at(p, sideOf(p.act.hand) + ' Forearm'), .17);
    }
  });
  test('the free arm moves smoothly through a windup, hand switch or reverse', () => {
    for (const k of ['halfMill', 'plant-sideMill', 'between', 'plant-spinBetween', 'switchHigh', 'switchLow', 'reverseScoop', 'plant-reverseStatue', 'alleyReverseOne']) {
      smooth('dunk-' + k, p => {
        const a = p.act;
        return a?.dunk && a.t > (a.D.swap ?? .60) && a.t < a.land;
      }, p => p.act?.dunk && at(p, sideOf(1 - p.act.hand) + ' Hand'), .08);
    }
  });
  test('the block foot rolls into a between-the-legs transfer', () => {
    for (const id of ['dunk-plant-between', 'dunk-plant-reverseBetween', 'dunk-plant-spinBetween']) {
      smooth(id, p => p.act?.t > .56 && p.act.t < .80, p => p.act && at(p, sideOf(p.act.hand) + ' Foot'), .14);
    }
  });
  test('the hips settle into the hang and ease out of it', () => {
    for (const id of ['hang-one', 'hang-two']) {
      smooth(id, p => p.act?.hg && (!p.act.dropped || p.act.dt < .10), p => at(p, 'Pelvis'), .045);
    }
  });
  test('the guarding arm swings up out of a hesitation', () => {
    for (const id of ['hesitate', 'hang']) for (const q of ['L', 'R']) {
      smooth(id, p => !p.hs && p.A.exit?.age < .10, p => at(p, q + ' Hand'), .12);
    }
  });
  test('a stepback brakes before the hips move away from the basket', () => {
    for (const id of ['stepback', 'stepback-shot']) {
      smooth(id, p => p.bk?.t < .15, p => at(p, 'Pelvis'), .055);
    }
  });
});

describe('dunk transitions at 60 fps', () => {
  // Measure the final joint orientations. A hand may be in a legal pose
  // on both frames and still turn half way over between them.
  const rotation = (p, bone) => {
    const i = L.C[bone] * 9;
    return Array.from(p.rig.G.subarray(i, i + 9));
  };
  const relative = (arm, hand) => hand.map((_, i) => {
    const row = Math.floor(i / 3), col = i % 3;
    return arm[row] * hand[col] + arm[row + 3] * hand[col + 3] + arm[row + 6] * hand[col + 6];
  });
  const turn = (a, b) => Math.acos(Math.max(-1, Math.min(1, (a.reduce((s, x, i) => s + x * b[i], 0) - 1) / 2))) * DEG;
  function changes(id, during, read, limit, distance = (a, b) => Math.abs(a - b)) {
    let frames = 0;
    play(id, (p, t) => {
      if (!p.act?.dunk || !during(p.act)) return;
      const now = ['L', 'R'].map(q => read(p, q));
      if (t.previous) {
        now.forEach((v, i) => {
          const d = distance(v, t.previous[i]);
          assert.ok(d < limit, `${id} ${sideOf(i)} changes by ${d.toFixed(1)} degrees at ${t.t.toFixed(3)} s`);
        });
        frames++;
      }
      t.previous = now;
    });
    assert.ok(frames > 3, id);
  }
  test('both feet stay planted through a standing gather', () => {
    for (const k of ['stand', 'stand1', 'standrev']) {
      let frames = 0;
      play('dunk-' + k, (p, t) => {
        if (!p.act?.dunk || p.act.t > .38) return;
        const feet = ['L', 'R'].map(q => at(p, q + ' Toe0'));
        t.plant ||= feet;
        feet.forEach((v, i) => {
          assert.ok(v[1] < .07 && len(sub(v, t.plant[i])) < .025, k + ' steps during the gather');
        });
        frames++;
      });
      assert.ok(frames > 20);
    }
  });
  test('the plant knee extends over several frames', () => {
    for (const k of ['one', 'two', 'plant-two', 'plant-statue', 'alley3']) changes('dunk-' + k, a => a.t >= .30 && a.t <= .65, (p, q) => {
      const [h, k, f] = ['Thigh', 'Calf', 'Foot'].map(n => at(p, q + ' ' + n));
      return angle(sub(k, h), sub(f, k));
    }, 25);
  });
  test('the forearm rolls into the gather', () => {
    for (const k of ['tomahawk', 'side', 'stand1', 'plant-side']) changes('dunk-' + k, a => a.t < (a.D.base === 'shot' ? .25 : .60),
      (p, q) => rotation(p, q + ' Forearm'), 40, turn);
  });
  test('on a one-handed dunk the free wrist sweeps down and settles beside the hip', () => {
    for (const id of ['dunk-one', 'dunk-plant-one']) {
      let frames = 0;
      play(id, p => {
        const a = p.act;
        if (!a?.dunk || a.t < .77 || a.t > 1.25) return;
        const q = sideOf(1 - a.hand), wrist = at(p, q + ' Hand'), shoulder = at(p, q + ' UpperArm');
        const out = (a.hand ? 1 : -1) * (side(p, wrist) - side(p, shoulder)) / p.s;
        assert.ok(out > .06 && out < .41, id + ' swings too far across or out');
        if (a.t < a.rel) assert.ok(wrist[1] < shoulder[1] - .09 * p.s);
        else if (a.t > 1.04) {
          assert.ok(Math.abs(fore(p, wrist) - fore(p, shoulder)) < .15 * p.s, id + ' swings forward again');
          assert.ok(elbow(p, q) > 20, id + ' locks the elbow');
          frames++;
        }
      });
      assert.ok(frames > 10, id);
    }
  });
  test('the free elbow stays open on the way to a two-handed hang', () => {
    let frames = 0;
    play('hang-one', p => {
      const a = p.act;
      if (!a?.dunk || !a.done || a.rt > .30) return;
      assert.ok(elbow(p, sideOf(1 - a.hand)) < 120);
      frames++;
    });
    assert.ok(frames > 10);
  });
  test('the wrist unwinds after the rim', () => {
    for (const k of ['reverse', 'reverse1', 'pump', 'standrev', 'alleyrev', 'putback3', 'plant-reverse']) changes('dunk-' + k, a => a.done && a.rt > .16,
      (p, q) => relative(rotation(p, q + ' Forearm'), rotation(p, q + ' Hand')), 26, turn);
  });
  test('the elbows fold gradually on the way down from a hang', () => {
    for (const item of LIST) if (item.group === 'Dunks' && /^(hang|rim)-/.test(item.id)) changes(item.id, a => a.dropped, elbow, 32);
  });
  test('the elbows fold gradually as the ball kicks back on a miss', () => {
    for (const item of LIST) if (item.group === 'Dunks' && item.id.startsWith('miss-')) changes(item.id, a => a.miss && a.done, elbow, 32);
  });
});

describe('on the floor', () => {
  for (const k of Object.keys(DIVES)) test(`${k}: he goes forward as he dives`, () => play(`dive-${k}`, (p, t) => { const a = p.act; if (!a || a.name !== 'dive') return; t.from ||= at(p, 'Pelvis'); if (a.t > MEET + .2 && !t.told) { t.told = true; const v = sub(at(p, 'Pelvis'), t.from), d = Math.hypot(v[0], v[2]); assert.ok(d > .55, `${d.toFixed(2)} m`); } }));
  test('a pass from there leaves both hands, and not before his arms go out', () => {
    let went = 0; play('dive-pass', (p, t) => { const a = p.act, b = t.G.ball; if (!a || !a.shove) return; if (b.own === p) { t.had = a.shove.t; t.near = Math.max(...['L', 'R'].map(q => len(sub(at(p, `${q} Hand`), seen(b))))); } else if (!t.told) { t.told = true; went++; assert.ok(t.had > SHOVE.go - .03, `${t.had.toFixed(2)} s`); assert.ok(t.near < .25, `${t.near.toFixed(2)} m from his hands`); } }); assert.equal(went, 2);
  });
});

describe('weight transfer and recovery', () => {
  // Compare the finished poses on either side of a game event, with either hand.
  function change(id, sample, check) {
    for (const mirror of [false, true]) {
      const frames = [];
      play(id, (p, t) => {
        if (t.t < 0) return;
        const hips = at(p, 'Pelvis');
        frames.push({ time: t.t, forward: fore(p, hips), height: hips[1], ...sample(p) });
      }, [mirror]);
      check(frames);
    }
  }
  const reach = p => (fore(p, at(p, 'L Hand')) + fore(p, at(p, 'R Hand'))) / 2;
  test('a cutter shows both hands before relaxing after the stop', () => {
    for (const id of ['cut-v', 'cut-backdoor', 'cut-curl', 'relocate']) change(id, p => ({
      hands: Math.min(...['L', 'R'].map(q => fore(p, at(p, q + ' Hand'))))
    }), frames => {
      const ready = frames.find(f => f.time > 1.20 && f.hands > .32);
      assert.ok(ready && ready.height < frames.at(-1).height - .06, id);
      assert.ok(frames.at(-1).hands < ready.hands - .12, id);
    });
  });
  test('a drop step carries the head past the pivot before straightening', () => {
    change('drop-in', p => ({ across: Math.abs(side(p, at(p, 'Head'))), spin: p.sp?.t }), frames => {
      const pivot = frames.find(f => f.spin > .12 && f.across > .14);
      assert.ok(pivot && pivot.height < frames.at(-1).height - .04);
    });
  });
  test('a leaner separates the feet in flight and bends again at touchdown', () => {
    change('leaner', p => ({
      shot: p.act?.t, landed: p.act && p.act.t - p.act.land,
      split: Math.abs(fore(p, at(p, 'L Foot')) - fore(p, at(p, 'R Foot')))
    }), frames => {
      assert.ok(frames.some(f => f.shot > .62 && f.shot < .8 && f.split > .20));
      assert.ok(frames.some(f => f.landed > .06 && f.landed < .2 && f.height < frames.at(-1).height - .05));
    });
  });
  test('after a dive one knee comes through and one hand leaves first', () => {
    change('dive-stretch', p => ({
      dive: p.act?.t, split: Math.abs(fore(p, at(p, 'L Foot')) - fore(p, at(p, 'R Foot'))),
      hands: Math.abs(at(p, 'L Hand')[1] - at(p, 'R Hand')[1])
    }), frames => {
      const knee = frames.find(f => f.dive > 1.1 && f.dive < 1.25 && f.split > .25);
      const push = frames.find(f => f.dive > 1.3 && f.dive < 1.48 && f.hands > .10);
      assert.ok(knee && push && push.height > knee.height);
    });
  });
  test('a shooter briefly drops his head on a miss, a protest leans back', () => {
    for (const id of ['react-miss', 'react-deny']) change(id, p => ({
      head: fore(p, at(p, 'Head'))
    }), frames => {
      const direction = id === 'react-miss' ? 1 : -1;
      assert.ok(frames.some(f => f.time < .8 && (f.head - frames[0].head) * direction > .06));
      assert.ok(Math.abs(frames.at(-1).head - frames[0].head) < .03);
    });
  });
  test('he brakes under his raised hand before extending to contest', () => {
    change('closeout', p => ({
      up: p.up?.t, above: Math.max(at(p, 'L Hand')[1], at(p, 'R Hand')[1]) - at(p, 'Head')[1]
    }), frames => {
      const brake = frames.find(f => f.up > .10 && f.forward < -.08);
      const high = frames.find(f => f.up > .28 && f.above > .26);
      assert.ok(brake && high && brake.time < high.time);
      assert.ok(high.forward > brake.forward + .08);
    });
  });
  test('after a poke the hips recover before the arm comes all the way back', () => {
    change('steal-poke', p => ({ swipe: p.rq?.t }), frames => {
      const reach = frames.find(f => f.swipe > .12), back = frames.find(f => f.swipe > .35);
      assert.ok(reach.forward > back.forward + .07);
      assert.ok(back.height < frames.at(-1).height - .05);
    });
  });
  test('he secures the rebound over bent knees before throwing the outlet', () => {
    change('outlet', p => ({
      landed: p.board && p.board.a.t >= p.board.a.land,
      release: p.act?.name === 'pass' && p.act.t >= p.act.rel
    }), frames => {
      const brace = frames.find(f => f.landed && f.forward < -.045 && f.height < .84);
      const pass = frames.find(f => f.release);
      assert.ok(brace && pass && pass.time > brace.time);
      assert.ok(pass.height > brace.height + .10 && pass.forward > brace.forward + .08);
    });
  });
  test('he loads for a catch and shoot before the pass arrives and stays low into the gather', () => {
    change('catch-shoot', p => ({ caught: p.got?.t, shot: p.act?.name === 'shot' }), frames => {
      const catchAt = frames.find(f => f.caught != null), gather = frames.find(f => f.shot);
      assert.ok(catchAt && gather && gather.time > catchAt.time);
      for (const f of frames) if (f.time >= catchAt.time - .15 && f.time <= gather.time + .07) assert.ok(f.height < .88);
    });
  });
  test('a wide catch shifts the hips towards the ball and back under the chest', () => {
    change('catch-wide', p => ({ caught: p.got?.t, across: side(p, at(p, 'Pelvis')) }), frames => {
      const meet = frames.find(f => f.caught != null), centre = frames.find(f => f.caught > .25);
      assert.ok(Math.abs(meet.across) > Math.abs(centre.across) + .07);
    });
  });
  test('the arms balance the hips as he brakes, then he stands back up', () => {
    change('stop', p => ({ hands: reach(p) }), frames => {
      const brake = frames.find(f => f.forward < -.08 && f.hands > .18);
      assert.ok(brake);
      assert.ok(frames.at(-1).forward > -.04 && frames.at(-1).height > brake.height);
    });
  });
  test('the crossover carries the free arm into the first stride, with or without a hesitation', () => {
    for (const id of ['cross-drive', 'hesitate-cross']) change(id, p => ({
      pause: !!p.hs, crossing: !!p.cr, hand: p.sd, speed: Math.hypot(p.vx, p.vz),
      guard: p.dw && fore(p, at(p, sideOf(1 - p.dw.i) + ' Hand'))
    }), frames => {
      const cross = frames.find(f => f.crossing);
      assert.ok(cross);
      assert.equal(frames.some(f => f.pause && f.time < cross.time), id === 'hesitate-cross');
      const out = frames.find(f => f.time > cross.time && !f.crossing);
      assert.equal(out.hand, -frames[0].hand);
      assert.ok(frames.some(f => f.time >= out.time && f.time < out.time + .18 && f.speed > 4 && f.guard > .45));
    });
  });
  test('the hips stay loaded from the last dribble into the shot gather', () => {
    for (const id of ['hesitate-pullup', 'stepback-shot']) change(id, p => ({
      move: !!(p.hs || p.bk), shot: p.act?.name === 'shot'
    }), frames => {
      const gather = frames.find(f => f.shot);
      assert.ok(frames.some(f => f.move && f.time < gather.time && f.time > gather.time - .15));
      for (const f of frames) if (f.time >= gather.time && f.time < gather.time + .12) assert.ok(f.height < .96);
    });
  });
  test('a chest pass carries his weight through the release', () => {
    change('pass-chest', p => ({ release: p.act && p.act.t - p.act.rel }), frames => {
      const gather = frames.find(f => f.release != null && f.release < -.08);
      const push = frames.find(f => f.release > .06);
      assert.ok(push.forward > gather.forward + .04);
      assert.ok(frames.at(-1).forward < push.forward - .05);
    });
  });
  test('he meets a chest pass, then gives ground and bends his knees', () => {
    change('catch-chest', p => ({ caught: p.got?.t }), frames => {
      const meet = frames.find(f => f.caught != null), give = frames.find(f => f.caught > .14);
      assert.ok(meet.forward > give.forward + .05);
      assert.ok(meet.height > give.height + .01);
    });
  });
  test('the shooting hand stays up while the guide arm comes down', () => {
    change('end-guide', p => {
      const a = p.act;
      if (!a || a.name !== 'shot') return {};
      const hand = i => at(p, sideOf(i) + ' Hand')[1];
      return { after: a.t - a.rel, lead: hand(a.hand) - hand(1 - a.hand) };
    }, frames => {
      const drop = frames.find(f => f.after > .34);
      assert.ok(drop.lead > .31, drop.lead);
    });
  });
  test('he sits back over bent knees through a defensive slide in either direction', () => {
    for (const id of ['guard-left', 'guard-right']) change(id, () => ({}), frames => {
      const mean = key => frames.reduce((sum, f) => sum + f[key], 0) / frames.length;
      assert.ok(mean('forward') < -.03);
      assert.ok(mean('height') < .83);
    });
  });
  test('the back heel kicks up on impact and settles as he slides', () => {
    change('dive-flat', p => ({
      dive: p.act?.t, left: at(p, 'L Foot')[1], right: at(p, 'R Foot')[1]
    }), frames => {
      const kick = frames.find(f => f.dive > .48), slide = frames.find(f => f.dive > .78);
      assert.ok(Math.abs(kick.left - kick.right) > .08);
      const heel = kick.left > kick.right ? 'left' : 'right';
      assert.ok(kick[heel] - slide[heel] > .16);
    });
  });
});
