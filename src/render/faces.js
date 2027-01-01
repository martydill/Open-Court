// Face pictures, fetched when a player first needs one and dropped again when there are too many.
// Each is { map } for the whole head and, unless told to do without, { near, relief }: the face at full resolution, and its bumps and shine.
import { tex } from '../assets.js';
import { WOMEN } from '../mode.js';
const ROOT = WOMEN ? 'assets/heads/women' : 'assets/heads';
const LENT = 12; // how many heads that only lend a feature are kept
export class FaceCache {
  constructor(max, close) { this.max = max; this.close = close; this.map = new Map(); this.parts = new Map(); this.get = this.get.bind(this); this.load = this.load.bind(this); this.lend = this.lend.bind(this); }
  ready(k) { const f = this.map.get(k); return !!(f && f.t); }
  get(k) { const f = this.map.get(k); f.at = performance.now(); return f.t; }
  // one that fails is forgotten, so that it can be asked for again
  load(k) { if (!this.map.has(k)) this.map.set(k, { t: null, p: this.fetch(k).then(t => { this.map.get(k).t = t; return t; }, e => { this.map.delete(k); throw e; }) }); return this.map.get(k).p; }
  // the close-ups are a refinement, so a face without them is still a face
  async fetch(k) {
    const extra = (f, srgb) => this.close ? tex(`${ROOT}/close/${f}`, srgb).catch(e => { console.warn(e); return null; }) : null;
    const [map, near, relief] = await Promise.all([
      tex(`${ROOT}/${k}.jpg`, 1), extra(k + '.webp', 1), extra(k + '_n.jpg')
    ]);
    if (near && relief) return { map, near, relief };
    near?.dispose();
    relief?.dispose();
    return { map };
  }
  // The close-ups of players who only lend somebody a feature: a list like ids, with null where that has null, or a promise of it while they are fetched. They are needed for a moment, so only the last few are kept.
  lend(ids) {
    const l = ids.map(k => k && this.part(k)), all = () => l.map(f => f && f.t); if (l.every(f => !f || f.t)) { this.spare(); return all(); }
    for (const f of l) if (f) f.busy++; const free = () => { for (const f of l) if (f) f.busy--; }; return Promise.all(l.map(f => f && f.p)).then(() => { free(); return all(); }, e => { free(); throw e; });
  }
  part(k) {
    const own = this.map.get(k); if (own?.t?.near) return { t: own.t, p: own.p, busy: 0 }; let f = this.parts.get(k); if (!f) { f = { t: null, busy: 0, p: Promise.all([tex(`${ROOT}/close/${k}.webp`, 1), tex(`${ROOT}/close/${k}_n.jpg`)]).then(([near, relief]) => f.t = { near, relief }, e => { this.parts.delete(k); throw e; }) }; this.parts.set(k, f); } f.at = performance.now(); return f;
  }
  spare() { const M = this.parts; for (const [k, f] of [...M].sort((a, b) => a[1].at - b[1].at)) { if (M.size <= LENT) break; if (f.t && !f.busy) { f.t.near.dispose(); f.t.relief.dispose(); M.delete(k); } } }
  // Allow small bursts during substitutions. Portraits can release
  // the previous full-resolution scan as soon as the next one loads.
  trim(keep, slack = 4) { const M = this.map; if (M.size <= this.max + slack) return; for (const [k, f] of [...M].sort((a, b) => (a[1].at || 0) - (b[1].at || 0))) { if (M.size <= this.max) break; if (!keep.has(k) && f.t) { for (const t of Object.values(f.t)) t.dispose(); M.delete(k); } } }
}
