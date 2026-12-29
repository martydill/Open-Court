// The game's sound, as the rest of the program uses it. Some sounds are recorded and are fetched while the menu is up; src/sound/ makes the others meanwhile, and the mixer plays them.
import { dice } from './math.js';
import { Bank, names } from './sound/bank.js';
import { Mixer } from './sound/mixer.js';
import { echo } from './sound/music.js';
import { RECORDED, fetchRecorded } from './sound/recorded.js';
import { RATE } from './sound/wave.js';
let ctx = null, mix = null, on = false, here = null, levels = null; const Offline = globalThis.OfflineAudioContext, bank = new Bank(names, Offline ? Object.keys(RECORDED) : []); // without it nothing can read the recordings
// Makes the sounds in the gaps between frames, faster once somebody waits to hear them
const SLICE = 3, HURRY = 9, IDLE = globalThis.requestIdleCallback; let going = false;
function make() { if (going) return; going = true; const more = left => { if (bank.work(Math.max(on ? HURRY : SLICE, Math.min(12, left ? left.timeRemaining() : 0)))) going = false; else next(); }, next = () => { if (IDLE) IDLE(more, { timeout: 40 }); else setTimeout(more, 12); }; next(); }
// the built page carries its files in elements named by path, see assets.js
const get = async u => { const r = await fetch(document.getElementById(u)?.textContent ?? u); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.arrayBuffer(); };
const decode = async b => { const c = new Offline(1, 1, RATE), s = await new Promise((ok, no) => { c.decodeAudioData(b, ok, no); }); return Array.from({ length: s.numberOfChannels }, (_, i) => s.getChannelData(i).slice()); };
let asked = false;
export function prepare() { make(); if (Offline && !asked) { asked = true; fetchRecorded(bank, get, decode).then(make); } }
export function sound(yes) {
  if (yes && !ctx) { const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; const c = new C(); mix = new Mixer(c, bank, [echo(dice(5), { sec: 1.9, late: .045, bright: 5200, first: 9 }), echo(dice(9), { sec: 1.1, late: .016, bright: 7000, first: 14 })]); ctx = c; if (levels) mix.volumes(levels); prepare(); }
  if (ctx) yes ? ctx.resume() : ctx.suspend(); on = yes && !!ctx; if (on) mix.room(here);
}
export const isOn = () => on;
// place: where he practices, one of PLACES in venue/practice/places.js, or nothing for the arena
export function room(place) { here = place; if (mix) mix.room(place); }
export function volumes(v) { levels = v; if (mix) mix.volumes(v); }
export function crowd(h, hush) { if (on) mix.crowd(h, hush); }
export function listen(cam) { if (on) mix.listen(cam); }
// One sound, or one that goes on until it is stopped: see SOUNDS in sound/bank.js for their names and Mixer.play for how. Null when there is nothing to hear
export const play = (name, how) => on ? mix.play(name, how) : null;
export const hit = (name, v = 1, at = null) => play(name, { v, at });
