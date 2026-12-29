// The sounds themselves: whether each is clean, as loud as it should be, and like what it stands for.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TAU, dice } from '../../src/math.js';
import { Bank, KINDS, SOUNDS, made, names, whole } from '../../src/sound/bank.js';
import { Filter, RATE, along, blank, filter, lay, level, loudness, noise, peak, ring } from '../../src/sound/wave.js';
import { echo } from '../../src/sound/music.js';

const one = {}, get = (n, i = 0) => (one[n + i] ||= whole(made(n, i)));
// how strong a sound is round a pitch, and the middle of all its pitches
const band = (x, f, q = 6) => loudness([filter(x.slice(), 'band', f, q)]), centre = x => { let a = 0, b = 0; for (let f = 60; f < 14000; f *= 1.26) { const v = band(x, f, 4) ** 2; a += v * Math.log(f); b += v; } return Math.exp(a / b); };
// How much of it lies in notes that are held, from 0 to 1: its spectrum over half a second at a time, and what sticks out of that by five decibels. A real car horn has .75 to .99, a real crowd that claps and shouts mostly less than .2
function held(x) {
  const N = 4096, H = N / 2, P = []; for (let s = 0; s + N <= x.length; s += H) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) { let j = 0; for (let b = 1, k = N >> 1; b < N; b <<= 1, k >>= 1) if (i & b) j |= k; re[j] = x[s + i] * (.5 - .5 * Math.cos(i / N * TAU)); }
    for (let L = 2; L <= N; L <<= 1) for (let k = 0; k < L / 2; k++) { const c = Math.cos(TAU * k / L), d = -Math.sin(TAU * k / L); for (let u = k; u < N; u += L) { const v = u + L / 2, a = re[v] * c - im[v] * d, b = re[v] * d + im[v] * c; re[v] = re[u] - a; im[v] = im[u] - b; re[u] += a; im[u] += b; } } P.push(re.slice(0, H).map((v, k) => v * v + im[k] * im[k])); }
  let notes = 0, all = 0; for (let a = 0; a + 8 <= P.length; a += 8) { const S = P[a].map((_, k) => { let v = 0; for (let j = a; j < a + 8; j++) v += P[j][k]; return v; }); for (let k = 26; k < 640; k++) { all += S[k]; if (S[k] > 3 * S.slice(k - 20, k + 21).sort()[20]) notes += S[k]; } } return notes / all;
}
// seconds until it has lost nearly all it had
const length = x => { let sum = 0, all = 0; for (const v of x) all += v * v; for (let i = 0; i < x.length; i++) if ((sum += x[i] * x[i]) > all * .97) return i / RATE; };

describe('the tools', () => {
  test('a filter lets through what it should', () => { const tone = f => blank(.3).map((_, i) => Math.sin(i * f * TAU / RATE)), left = (k, f) => loudness([filter(tone(f), k, 1000)]) / loudness([tone(f)]); assert.ok(left('low', 200) > .95 && left('low', 5000) < .06); assert.ok(left('high', 5000) > .95 && left('high', 200) < .06); assert.ok(left('band', 1000) > .95 && left('band', 100) < .2); assert.ok(Math.abs(new Filter('low', 500).next(0)) === 0); });
  test('a line goes through its points and stays level outside them', () => { const l = [[1, 2], [2, 4], [4, 0]]; assert.deepEqual([0, 1, 1.5, 3, 9].map(t => along(l, t)), [2, 2, 3, 2, 0]); });
  test('what runs over the end of a round sound goes on at its beginning', () => { const to = blank(.1), from = blank(.05).fill(1); lay(to, from, { at: .08, round: true }); assert.equal(to[0], 1); assert.equal(to[to.length - 1], 1); assert.equal(to[Math.round(.05 * RATE)], 0); const cut = blank(.1); lay(cut, from, { at: .08 }); assert.equal(cut[0], 0); });
  test('something struck sounds its note and dies away', () => { const x = ring(blank(1), [[440, 1, .1]]); assert.ok(band(x, 440) > band(x, 700) * 3); assert.ok(Math.abs(length(x) - .175) < .03); assert.equal(x[0], 0); });
  test('nothing goes over the top, however loud it is asked to be', () => { const x = [noise(.2, dice(3))]; whole(level(x, 3)); assert.ok(peak(x) < .96); });
});

describe('every sound', () => {
  for (const n of names) test(n, () => {
    const { n: count, loud, kind, loop } = SOUNDS[n], all = Array.from({ length: Math.min(count, 4) }, (_, i) => get(n, i)); assert.ok(KINDS.includes(kind));
    for (const x of all) { assert.ok(x.length < 3 && x.every(c => c.length === x[0].length)); assert.ok(x.every(c => c.every(Number.isFinite)), 'a number throughout'); assert.ok(peak(x) < .96); assert.ok(Math.abs(loudness(x) / loud - 1) < .15, `loudness ${loudness(x)}`); for (const c of x) { const mean = c.reduce((a, b) => a + b, 0) / c.length; assert.ok(Math.abs(mean) < .01, `it leans by ${mean}`); if (!loop) { assert.ok(Math.abs(c[0]) < .03, `starts with a click of ${c[0]}`); assert.ok(Math.abs(c[c.length - 1]) < .01, 'ends without one'); } } }
    for (let i = 1; i < all.length; i++) { const [a, b] = [all[i - 1][0], all[i][0]]; let same = 0; for (let k = 0; k < Math.min(a.length, b.length); k++) if (a[k] === b[k] && a[k]) same++; assert.ok(same < a.length * .02, 'no two versions alike'); }
  });
  test('comes out the same every time', () => assert.deepEqual(whole(made('rim', 2)), get('rim', 2)));
  test('that goes round does so without a click', () => { for (const n of names.filter(n => SOUNDS[n].loop)) for (const c of get(n)) { let most = 0; for (let i = 1; i < c.length; i++) most = Math.max(most, Math.abs(c[i] - c[i - 1])); assert.ok(Math.abs(c[0] - c[c.length - 1]) <= most, n); } });
});

describe('what they are like', () => {
  test('a ball on wood is low, with the ring of the air inside it', () => { for (let i = 0; i < 5; i++) { const [x] = get('bounce', i), late = x.slice(Math.round(.03 * RATE)); assert.ok(centre(x) < 400); assert.ok(length(x) < .16); assert.ok(band(late, 946, 8) > band(late, 700, 8), 'the first note of a ball of that size'); } });
  test('the net hisses, the rim rings, the glass thuds', () => { assert.ok(centre(get('swish')[0]) > 2500); assert.ok(centre(get('swish')[0]) > centre(get('cords')[0])); const [r] = get('rim'); assert.ok(centre(r) > centre(get('glass')[0])); assert.ok(band(r, 417) > band(r, 550)); });
  test('a dunk is the loudest thing on the floor, and lasts', () => { const d = get('dunk'); for (const n of names) if (SOUNDS[n].kind === 'court' && n !== 'dunk') assert.ok(loudness(d) > loudness(get(n)), n); assert.ok(length(d[0]) > .15); });
  test('shoes squeak high and land low', () => { for (let i = 0; i < 6; i++) assert.ok(centre(get('squeak', i)[0]) > 1300); assert.ok(centre(get('land')[0]) < 300); });
  test('a groan goes down, and a cheer is higher than a boo', () => { const [g] = get('groan'), n = g.length; assert.ok(centre(g.slice(0, n * .35)) > centre(g.slice(n * .6)) * 1.05); assert.ok(centre(get('cheer')[0]) > centre(get('boo')[0]) * 1.3); });
  test('no crowd sounds like car horns', () => { const t = blank(1); for (const f of [349, 440]) for (let h = 1; h < 12; h++) for (let i = 0; i < t.length; i++) t[i] += Math.sin(i * f * h * TAU / RATE) / h; assert.ok(held(t) > .9, 'which is what a horn does'); for (const n of ['murmur', 'roar', 'cheer', 'yay', 'groan', 'ooh', 'boo', 'defense', 'letsgo', 'rhythm']) for (let i = 0; i < Math.min(SOUNDS[n].n, 2); i++) { const [x] = get(n, i); assert.ok(held(x) < .15, `${n} holds a note: ${held(x)}`); assert.ok(band(x, 700, 1.4) > band(x, 220, 1.4) * 1.2, `${n} is shouted, not hummed`); } });
  test('the horns of the scoreboard are one low, rough note and no chord', () => { for (const [n, f] of [['buzzer', 120], ['horn', 151]]) { const [x] = get(n), on = [2, 3, 5, 7], sum = d => on.reduce((s, h) => s + band(x, f * (h + d), 60), 0); assert.ok(sum(0) > sum(.5) * 4, n); } });
  test('the stands are heard from both sides', () => { for (const n of ['murmur', 'roar', 'clapping', 'cheer', 'groan', 'boo', 'defense', 'street', 'night', 'surf']) { const [l, r] = get(n), a = loudness([l]) / loudness([r]); assert.ok(a > .6 && a < 1.6, `${n}: ${a}`); let same = 0, all = 0; for (let i = 0; i < l.length; i++) { same += l[i] * r[i]; all += (l[i] ** 2 + r[i] ** 2) / 2; } assert.ok(same / all < .85, `${n} isn’t the same on both`); } });
  test('the sea hisses more than the street, and the city at night is the lowest', () => { const [s, t, n] = ['surf', 'street', 'night'].map(k => centre(get(k)[0])); assert.ok(s > t && t > n, `${s}, ${t}, ${n}`); });
  test('claps in a chant are on the beat, with quiet between them', () => { const [x] = get('defense'), beat = x.length / 4, at = k => loudness([x.slice(k * beat, k * beat + .12 * RATE)]); assert.ok(at(2) > at(2.6) * 4 && at(3) > at(3.6) * 4 && at(0) > at(2.6) * 4); });
  test('an echo starts late and dies away', () => { const x = echo(dice(5), { sec: 1.5, late: .04, bright: 5000, first: 6 }); assert.equal(x.length, 2); const p = t => loudness([x[0].slice(t * RATE, (t + .1) * RATE)]); assert.ok(p(.05) > p(.5) * 3 && p(.5) > p(1.1) * 3); assert.ok(peak([x[0].slice(0, .008 * RATE)]) === 0); });
});

describe('making them', () => {
  test('goes in small steps, one of everything before any second version', () => {
    const b = new Bank(['tick', 'chime', 'hands', 'bounce']); let t = 0, first = -1, n = 0; while (!b.work(1, () => t += .4)) { n++; if (b.ready.hands.length > 1 && first < 0) { first = n; for (const k of ['tick', 'chime', 'bounce']) assert.ok(b.ready[k].length, k); } }
    assert.ok(n > 5); assert.ok(first > 0); assert.ok(b.done); assert.deepEqual(['tick', 'chime', 'hands', 'bounce'].map(k => b.ready[k].length), [1, 1, SOUNDS.hands.n, SOUNDS.bounce.n]); assert.equal(b.work(1), true);
  });
});
