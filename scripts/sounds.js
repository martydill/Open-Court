// Cuts the recordings in assets/sounds/ out of longer ones from Freesound (freesound.org), all of them CC0. Needs ffmpeg.
//   node scripts/sounds.js <folder> [sound ...]
// The folder is where the originals are kept, as <id>.mp3; those that aren't there are fetched. Naming sounds makes only those again.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// who recorded each, which is part of the address; credits.txt has their names
const FROM = { 244348: 4468535, 264291: 1218676, 218318: 1480854, 412161: 2383873, 451642: 9133009, 488472: 9616576, 518048: 3663300, 538422: 11966684, 577098: 97550, 675319: 2524442, 678546: 14787385, 708443: 14789557, 719952: 13087660, 811910: 7414526, 859910: 7414526 };
// Each version is a cut, [id, from, seconds, more], or several laid over each other. more: rate (2 is an octave up), gain, at (seconds in), out (how long it fades), low and high (what it keeps)
const CROWD = { high: 120, out: .9 }, cuts = (id, at, sec, more) => at.map(t => [id, t, sec, more]);
export const CUTS = {
  bounce: [...cuts(859910, [.09, 1.08, 1.79, 2.79], .38, { out: .3 }), ...cuts(811910, [.87, 1.42, 2.07, 2.68, 3.34], .22, { out: .15 })],
  hands: cuts(451642, [4.43, 5.5, 6.65, 7.75, 8.8, 9.93, 10.97, 13.17], .11, { high: 160, out: .06 }),
  squeak: cuts(708443, [8.24, 9.28, 10.77, 12.79, 13.2, 16.08, 23.24, 28.06, 31.43, 34.26, 35.01, 38, 40.44], .15, { high: 2200, out: .07 }),
  swish: cuts(518048, [.22, .9, 1.62, 3.56, 4.14, 5.02], .38, { high: 200, out: .2 }),
  cords: cuts(518048, [2.21, 2.77], .32, { high: 200, out: .2 }),
  rim: cuts(244348, [.16, 1.71, 3.19, 4.54, 5.91], .62, { out: .35 }),
  glass: cuts(675319, [2.25, 5.56, 14.08, 15.88, 17.49, 20.33], .42, { out: .3 }),
  // the ball driven through and both hands on the ring: the rim, lower, on top of a heavy blow and the net
  dunk: [[.16, 1.08, .22], [1.71, 1.79, 1.62], [3.19, 2.79, 4.14], [4.54, .09, 5.02]].map(([rim, blow, net]) => [[244348, rim, .8, { rate: .8, out: .5 }], [859910, blow, .5, { rate: .6, gain: 1.6, out: .5 }], [518048, net, .38, { at: .07, gain: .5, high: 200, out: .2 }]]),
  whistle: [[218318, .09, 1.1, { out: .6 }], [538422, .02, .5, { out: .1 }], [218318, .09, .5, { rate: 1.03, out: .12 }]],
  buzzer: [[719952, 146.25, 1.15, { high: 700, out: .06 }]],
  horn: [[719952, 158.1, .75, { high: 700, out: .06 }]],
  // two school gyms, with the thousands of a big arena behind them
  cheer: [[[264291, 168.4, 5.4, CROWD], [577098, 2.1, 4, { ...CROWD, gain: .8 }]], [[264291, 183.1, 5.4, CROWD], [577098, 2.1, 4, { ...CROWD, gain: .8, rate: 1.07 }]], [[719952, 244.9, 4.6, CROWD], [264291, 144, 3, { ...CROWD, gain: .8 }], [577098, 2.1, 4, { ...CROWD, gain: .9, rate: .95 }]]],
  yay: [[264291, 143.95, 2.8, CROWD], [264291, 121.55, 3.3, CROWD], [719952, 52.3, 3.7, CROWD], [[719952, 244.9, 3.4, { ...CROWD, gain: .7 }], [264291, 144, 2.8, CROWD]]],
  groan: [[577098, 11.1, 3, CROWD], [577098, 11.1, 2.8, { ...CROWD, rate: .93 }]],
  ooh: [[577098, 2, 2.8, CROWD], [577098, 2, 3, { ...CROWD, rate: 1.06 }]],
  boo: [[577098, 16.7, 4.7, CROWD], [577098, 17, 4.2, { ...CROWD, rate: .94 }]],
  fan: [...cuts(678546, [2.2, 5.1, 9, 13.3, 17, 20.4], 1.3, { high: 200, low: 4800, out: .7 }), [488472, .1, 1.9, { high: 200, low: 4800, out: .4 }], [488472, 3.4, 1.7, { high: 200, low: 4800, out: .4 }]],
  murmur: [[412161, 29.6, 12.4, { high: 120, even: true }]],
  roar: [[412161, 51.4, 7.8, { high: 120, even: true }]],
  clapping: [[264291, 162.1, 5.8, { high: 200, even: true }]]
};
const STEREO = new Set(['cheer', 'yay', 'groan', 'ooh', 'boo', 'murmur', 'roar', 'clapping']);

const root = join(import.meta.dirname, '..', 'assets', 'sounds');
async function original(folder, id) {
  const f = join(folder, `${id}.mp3`); if (existsSync(f)) return f;
  const r = await fetch(`https://cdn.freesound.org/previews/${Math.floor(id / 1000)}/${id}_${FROM[id]}-hq.mp3`); if (!r.ok) throw new Error(`${id}: ${r.status}`); writeFileSync(f, Buffer.from(await r.arrayBuffer())); return f;
}
async function cut(folder, name, i, version) {
  const parts = Array.isArray(version[0]) ? version : [version], args = [], graph = [];
  for (const [k, [id, from, sec, { rate = 1, gain = 1, at = 0, out = .05, low = 0, high = 0, even = false } = {}]] of parts.entries()) {
    args.push('-ss', `${from}`, '-t', `${sec}`, '-i', await original(folder, id)); const long = sec / rate, F = ['aresample=48000']; if (rate !== 1) F.push(`asetrate=${Math.round(48000 * rate)}`, 'aresample=48000');
    if (high) F.push(`highpass=f=${high}`, `highpass=f=${high}`); if (low) F.push(`lowpass=f=${low}`); if (even) F.push('dynaudnorm=f=400:g=11:p=0.5:m=6'); else F.push('afade=t=in:d=0.004', `afade=t=out:st=${(long - out).toFixed(3)}:d=${out}:curve=qsin`);
    F.push(`volume=${gain}`, `adelay=${Math.round(at * 1000)}:all=1`, `aformat=channel_layouts=${STEREO.has(name) ? 'stereo' : 'mono'}`); graph.push(`[${k}]${F.join(',')}[p${k}]`);
  }
  graph.push(`${parts.map((_, k) => `[p${k}]`).join('')}amix=inputs=${parts.length}:normalize=0:duration=longest,alimiter=limit=0.89:level=1[out]`); // as loud as goes, because the game sets how loud it is by itself
  const f = join(root, `${name}-${i}.mp3`), r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args, '-filter_complex', graph.join(';'), '-map', '[out]', '-map_metadata', '-1', '-ar', '32000', '-b:a', STEREO.has(name) ? '112k' : '80k', f]); if (r.status) throw new Error(`${f}: ${r.stderr}`);
}
if (process.argv[1] === import.meta.filename) {
  const [folder, ...only] = process.argv.slice(2); if (!folder) throw new Error('Which folder are the originals in?'); mkdirSync(root, { recursive: true }); mkdirSync(folder, { recursive: true });
  for (const name of only.length ? only : Object.keys(CUTS)) { for (const f of readdirSync(root)) if (f.startsWith(`${name}-`)) rmSync(join(root, f)); for (const [i, v] of CUTS[name].entries()) await cut(folder, name, i, v); console.log(name, CUTS[name].length); }
}
