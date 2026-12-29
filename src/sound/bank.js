// Every sound there is: how many versions, which slider it belongs to, how loud it is, and how it is made. They are made while the menu is up, a little at a time. For some there are recordings, which come first: see recorded.js.
import { dice } from '../math.js';
import * as C from './court.js';
import * as F from './crowd.js';
import * as M from './music.js';
import * as O from './outside.js';
import { level } from './wave.js';
export const KINDS = ['court', 'crowd', 'music', 'signals']; // the sliders, besides the one for everything
// n: versions; loud: how loud at its strongest, see loudness() in wave.js; loop: it goes round; gap: seconds before it may be heard again, if not the usual; vary: how far the speed of each playing may be off, so that even one version doesn't repeat itself
export const SOUNDS = {
  whistle: { kind: 'signals', n: 6, loud: .10, make: C.whistle, vary: .01 }, bounce: { kind: 'court', n: 10, loud: .20, make: C.bounce, vary: .04 }, hands: { kind: 'court', n: 8, loud: .10, make: C.hands, vary: .08 }, squeak: { kind: 'court', n: 14, loud: .05, make: C.squeak, vary: .08, gap: .1 }, step: { kind: 'court', n: 10, loud: .08, make: C.step, vary: .1 }, land: { kind: 'court', n: 5, loud: .15, make: C.land, vary: .06 },
  swish: { kind: 'court', n: 6, loud: .16, make: C.swish, vary: .05 }, cords: { kind: 'court', n: 5, loud: .10, make: C.cords, vary: .06 }, rim: { kind: 'court', n: 8, loud: .22, make: C.rim, vary: .015 }, glass: { kind: 'court', n: 6, loud: .19, make: C.glass, vary: .03 }, dunk: { kind: 'court', n: 5, loud: .34, make: C.dunk, vary: .03 }, creak: { kind: 'court', n: 3, loud: .08, make: C.creak, vary: .05 }, spring: { kind: 'court', n: 3, loud: .17, make: C.spring, vary: .02 },
  swat: { kind: 'court', n: 5, loud: .22, make: C.swat, vary: .06 }, body: { kind: 'court', n: 5, loud: .13, make: C.body, vary: .08, gap: .7 }, buzzer: { kind: 'signals', n: 1, loud: .105, make: C.buzzer }, horn: { kind: 'signals', n: 1, loud: .095, make: C.shotHorn }, tick: { kind: 'signals', n: 1, loud: .05, make: C.tick }, chime: { kind: 'signals', n: 1, loud: .09, make: C.chime }, whoosh: { kind: 'signals', n: 3, loud: .08, make: C.whoosh, vary: .06 },
  murmur: { kind: 'crowd', n: 1, loud: .038, make: F.murmur, loop: true }, roar: { kind: 'crowd', n: 1, loud: .105, make: F.roar, loop: true }, clapping: { kind: 'crowd', n: 1, loud: .10, make: F.clapping, loop: true }, cheer: { kind: 'crowd', n: 3, loud: .16, make: F.cheer, vary: .03 }, yay: { kind: 'crowd', n: 4, loud: .11, make: F.yay, vary: .04 }, groan: { kind: 'crowd', n: 3, loud: .11, make: F.groan, vary: .04 }, ooh: { kind: 'crowd', n: 3, loud: .11, make: F.ooh, vary: .05 }, boo: { kind: 'crowd', n: 3, loud: .085, make: F.boo, vary: .04 }, fan: { kind: 'crowd', n: 16, loud: .04, make: F.fan, vary: .06 },
  defense: { kind: 'crowd', n: 1, loud: .11, make: F.defense, loop: true }, letsgo: { kind: 'crowd', n: 1, loud: .105, make: F.letsGo, loop: true }, rhythm: { kind: 'crowd', n: 1, loud: .10, make: F.rhythm, loop: true },
  riff: { kind: 'music', n: M.RIFF_COUNT, loud: .085, make: M.riff }, anthem: { kind: 'music', n: 1, loud: .17, make: M.anthem, loop: true }, track: { kind: 'music', n: M.TUNES, loud: .16, make: M.track, loop: true }, victory: { kind: 'music', n: 1, loud: .16, make: M.victory, loop: true },
  // new ones go at the end, because the place in this list decides the dice
  scuff: { kind: 'court', n: 8, loud: .05, make: O.scuff, vary: .1, gap: .1 }, street: { kind: 'crowd', n: 1, loud: .024, make: O.street, loop: true }, night: { kind: 'crowd', n: 1, loud: .024, make: O.night, loop: true }, surf: { kind: 'crowd', n: 1, loud: .05, make: O.surf, loop: true },
  beat: { kind: 'music', n: M.BEAT_COUNT, loud: .12, make: M.beat, loop: true }
};
export const names = Object.keys(SOUNDS), AIR = ['street', 'night', 'surf']; // AIR: what is heard outside all the time
const FIRST = ['beat', 'whistle', 'bounce', 'murmur', 'anthem', 'hands', 'step', 'squeak', 'swish', 'rim'];
const seed = (name, i) => (Math.imul(names.indexOf(name) * 64 + i + 1, 2654435761) >>> 2) + 1; // far apart, because dice that start close together roll alike at first
// one version of a sound, always the same one for the same i
export function* made(name, i) { const { make, loud } = SOUNDS[name], x = make(dice(seed(name, i)), i); return yield* level(x.next ? yield* x : x, loud); }
export const whole = work => { for (;;) { const { done, value } = work.next(); if (done) return value; } }; // all of it at once
export class Bank {
  // ready: the versions there are so far, by name. One of each sound comes first, those that are needed soonest before the others, and then the variety
  // held: names of recorded sounds, which aren't made up unless the recordings don't come
  constructor(order = names, held = []) { this.ready = Object.fromEntries(names.map(n => [n, []])); this.held = new Set(held); this.queue = []; this.now = null; this.add(order.filter(n => !this.held.has(n))); }
  add(l) { const at = ([n]) => (FIRST.indexOf(n) + 1 || 99); this.queue = [...this.queue, ...l.flatMap(n => Array.from({ length: SOUNDS[n].n }, (_, i) => [n, i]))].sort((a, b) => a[1] - b[1] || at(a) - at(b)); }
  // the recordings of a sound have come, or they won't
  take(name, versions) { this.held.delete(name); this.ready[name] = versions; }
  release(name) { if (this.held.delete(name)) this.add([name]); }
  // nothing to do just now
  get done() { return !this.now && !this.queue.length; }
  // works for about so many milliseconds. True once there is nothing left to do
  work(ms, clock = () => performance.now()) { const end = clock() + ms; while (!this.done) { if (!this.now) { const [name, i] = this.queue.shift(); this.now = { name, work: made(name, i) }; } const { done, value } = this.now.work.next(); if (done) { this.ready[this.now.name].push(value); this.now = null; } if (clock() >= end) break; } return this.done; }
}
