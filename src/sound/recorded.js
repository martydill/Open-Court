// The sounds that were recorded, in assets/sounds/: basketball games, a big arena and a gym. scripts/sounds.js cuts them.
// They are fetched while the menu is up. Whatever doesn't arrive is made up instead, by the functions in bank.js.
import { RATE, level, peak } from './wave.js';
import { SOUNDS, whole } from './bank.js';
// how many versions there are of each, and how loud it is at its strongest, measured like the others
export const RECORDED = {
  bounce: [9, .17], hands: [8, .10], squeak: [13, .05], swish: [6, .17], cords: [2, .10], rim: [5, .16], glass: [6, .10], dunk: [4, .28], whistle: [3, .10], buzzer: [1, .08], horn: [1, .08],
  cheer: [3, .16], yay: [4, .11], groan: [2, .11], ooh: [2, .095], boo: [2, .075], fan: [8, .04], murmur: [1, .032], roar: [1, .105], clapping: [1, .10]
};
export const fileOf = (name, i) => `assets/sounds/${name}-${i}.mp3`;
// An mp3 begins with a moment of silence, and not every browser takes it off. It has to go, or everything comes late
export function trim(chans) { const least = peak(chans) * .02, n = chans[0].length; let a = 0; while (a < n && chans.every(x => Math.abs(x[a]) < least)) a++; a = Math.max(0, a - Math.round(RATE * .002)); return chans.map(x => { const y = x.slice(a), up = Math.min(y.length, Math.round(RATE * .002)); for (let i = 0; i < up; i++) y[i] *= i / up; return y; }); }
// Makes a stretch of noise go round: its end melts into its beginning over so many seconds
export function round(chans, sec = .8) { const off = Math.round(RATE * .08), n = chans[0].length - 2 * off, m = Math.min(Math.round(sec * RATE), n >> 1); return chans.map(x => { const y = x.slice(off, off + n - m); for (let i = 0; i < m; i++) { const k = i / m * Math.PI / 2; y[i] = y[i] * Math.sin(k) + x[off + n - m + i] * Math.cos(k); } return y; }); }
export const ready = (name, chans) => whole(level(SOUNDS[name].loop ? round(chans) : trim(chans), RECORDED[name][1]));
// Gets all of them and hands them to the bank, a sound at a time. get: from an address to what is in the file; decode: from that to its channels, at RATE samples a second
export async function fetchRecorded(bank, get, decode, names = Object.keys(RECORDED)) {
  await Promise.all(names.map(async name => { try { const l = await Promise.all(Array.from({ length: RECORDED[name][0] }, async (_, i) => ready(name, await decode(await get(fileOf(name, i)))))); if (!l.every(c => peak(c) > 0)) throw new Error(`${name} is silent`); bank.take(name, l); } catch { bank.release(name); } }));
}
