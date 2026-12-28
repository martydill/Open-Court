// Plays the sounds of a bank: how loud, from which side, with the echo of the place. Every kind of sound goes through a slider of its own, then all of them through one that keeps the loudest moments from crackling.
import { clamp, sm } from '../math.js';
import { RATE, blank, lay } from './wave.js';
import { AIR, KINDS, SOUNDS } from './bank.js';
const MOST = 40, AGAIN = .03, WET = { court: [.34, .5], crowd: [.16, 0], music: [.10, .1], signals: [.42, .5] }; // MOST: sounds at once; AGAIN: seconds before the same one may start again; WET: how much of each kind comes back from the walls, in the arena and where one practices
const OUT = .72, UP = 80; // OUT: takes back what the limiter adds; UP: where a slider leaves a sound as it was made
// from a slider, 0 to 100, to how much louder. Twice as far feels about twice as loud
export const gainOf = v => (v / UP) ** 2;
// an echo has to have as many samples a second as the machine plays. Every other sound may have its own number
const resample = (x, rate) => lay(blank(x.length / RATE * rate / RATE), x, { rate: RATE / rate });
export class Mixer {
  // echoes: what comes back from the arena, and from a gym
  constructor(ctx, bank, echoes, r = Math.random) { // ends: when each sound that is playing will be over
    this.ctx = ctx; this.bank = bank; this.r = r; this.here = null; this.buffers = {}; this.last = {}; this.bags = {}; this.ends = []; this.ear = null; this.loops = {}; const node = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    this.all = node(1); this.limit = ctx.createDynamicsCompressor(); for (const [k, v] of [['threshold', -9], ['knee', 8], ['ratio', 14], ['attack', .003], ['release', .18]]) this.limit[k].value = v; this.limit.connect(this.all).connect(ctx.destination); this.sum = node(OUT); this.sum.connect(this.limit);
    this.rooms = echoes.map((e, i) => { const c = ctx.createConvolver(), g = node(i ? 0 : 1); c.buffer = this.buffer(e.map(x => resample(x, ctx.sampleRate)), ctx.sampleRate); c.connect(g).connect(this.sum); return { c, g }; });
    this.kinds = Object.fromEntries(KINDS.map(k => { const dry = node(1); dry.connect(this.sum); WET[k].forEach((w, i) => { if (w) dry.connect(node(w)).connect(this.rooms[i].c); }); return [k, dry]; }));
  }
  get now() { return this.ctx.currentTime; }
  buffer(chans, rate = RATE) { const b = this.ctx.createBuffer(chans.length, chans[0].length, rate); chans.forEach((x, i) => b.getChannelData(i).set(x)); return b; }
  // --------------------------------------------------------------- sliders and places
  // v: { all, court, crowd, music, signals }, 0 to 100
  volumes(v) { this.all.gain.setTargetAtTime(gainOf(v.all), this.now, .03); for (const k of KINDS) this.kinds[k].gain.setTargetAtTime(gainOf(v[k]), this.now, .03); }
  // place: where he practices, with its echo (wet) and what is heard there all the time (air), or nothing for the arena
  room(place) { this.here = place; [place ? 0 : 1, place ? place.wet : 0].forEach((v, i) => this.rooms[i].g.gain.setTargetAtTime(v, this.now, .05)); }
  // where the camera is and which way it looks: { p, t } as the camera director has them
  listen(cam) { const x = cam.t.x - cam.p.x, z = cam.t.z - cam.p.z, d = Math.hypot(x, z) || 1; this.ear = { x: cam.p.x, y: cam.p.y, z: cam.p.z, fx: x / d, fz: z / d }; }
  // from there: how far to the side, -1 to 1, and how much is left of it over the distance. The microphones are by the court, so far away is never very soft
  place(at) { const e = this.ear; if (!e || !at) return { pan: 0, gain: 1 }; const x = at.x - e.x, z = at.z - e.z, d = Math.hypot(x, z, (at.y ?? 1) - e.y), side = z * e.fx - x * e.fz; return { pan: clamp(side / Math.max(d, 3) * 1.15, -.85, .85), gain: 1.12 - .6 * sm(3, 34, d) }; }
  // --------------------------------------------------------------- one sound
  // every version once before any comes again, and never the same one twice in a row
  choose(name) { const n = this.bank.ready[name].length; let b = this.bags[name]; if (!n) return -1; if (!b || !b.l.length) { const l = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } if (b && n > 1 && l[n - 1] === b.last) l.reverse(); b = this.bags[name] = { l, last: -1 }; } return b.last = b.l.pop(); }
  sample(name, i) { return (this.buffers[name] ||= [])[i] ||= this.buffer(this.bank.ready[name][i]); }
  // v: how hard, 0 to 1; at: where on the court; fade: seconds it takes to come up; t: when. What it returns can be stopped, and says how many times it has gone round (turns). Null when it isn't made yet, or when there is too much going on
  play(name, { v = 1, at = null, fade = 0, t = this.now } = {}) {
    if (name === 'squeak' && this.here && this.here.open) name = 'scuff'; // soles only squeak on wood
    const { kind, vary = 0, loop = false, gap = AGAIN } = SOUNDS[name], { ctx } = this; if (!loop) { this.ends = this.ends.filter(e => e > t); if (t - (this.last[name] ?? -9) < gap || this.ends.length >= MOST) return null; } const i = this.choose(name); if (i < 0) return null; this.last[name] = t;
    const s = ctx.createBufferSource(), g = ctx.createGain(), { pan, gain } = this.place(at), full = v ** 1.3 * gain; s.buffer = this.sample(name, i); s.loop = loop; s.playbackRate.value = 1 + (this.r() * 2 - 1) * vary; g.gain.setValueAtTime(fade ? 0 : full, t); if (fade) g.gain.setTargetAtTime(full, t, fade / 3); let end = s.connect(g);
    if (kind === 'court' && v < .7) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + 13000 * (v / .7) ** 2; end = end.connect(f); } if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; end = end.connect(p); } end.connect(this.kinds[kind]); s.start(t); // a soft touch is duller, not only quieter
    const h = { name, gain: g, get turns() { return (ctx.currentTime - t) / s.buffer.duration; }, stop: (sec = .3, t = this.now) => { if (h.over) return; h.over = true; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, sec / 4); s.stop(t + sec * 1.6); } }; if (!loop) this.ends.push(t + s.buffer.duration); return h;
  }
  // --------------------------------------------------------------- the stands, or what is heard outside
  // h: how excited they are, 0 to 1. hush: how much of their noise is left while they hold their breath
  crowd(h, hush = 1, t = this.now) {
    if (!this.loops.murmur && !this.bank.ready.murmur.length) return; const { here } = this, on = here ? 0 : hush, L = { murmur: (.75 + .35 * h) * on, roar: 1.15 * h ** 1.7 * on, clapping: .8 * sm(.35, .85, h) * on }; for (const k of AIR) if (this.loops[k] || here && here.air === k) L[k] = here && here.air === k ? 1 : 0;
    for (const k in L) { const l = this.loops[k] ||= this.play(k, { v: 0, t }); if (l) l.gain.gain.setTargetAtTime(L[k], t, L[k] > (l.was ?? 0) ? .14 : .5); if (l) l.was = L[k]; }
  }
}
