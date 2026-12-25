// Face pictures, fetched when a player first needs one and dropped again when there are too many.
// Each is { map } for the whole head and, unless told to do without, { near, relief }: the face at full resolution, and its bumps and shine.
import { tex } from '../assets.js';
export class FaceCache {
  constructor(max, close) { this.max = max; this.close = close; this.map = new Map(); this.get = this.get.bind(this); this.load = this.load.bind(this); }
  ready(k) { const f = this.map.get(k); return !!(f && f.t); }
  get(k) { const f = this.map.get(k); f.at = performance.now(); return f.t; }
  // one that fails is forgotten, so that it can be asked for again
  load(k) { if (!this.map.has(k)) this.map.set(k, { t: null, p: this.fetch(k).then(t => { this.map.get(k).t = t; return t; }, e => { this.map.delete(k); throw e; }) }); return this.map.get(k).p; }
  // the close-ups are a refinement, so a face without them is still a face
  async fetch(k) { const extra = (f, srgb) => this.close ? tex(`assets/heads/close/${f}`, srgb).catch(e => { console.warn(e); return null; }) : null, [map, near, relief] = await Promise.all([tex(`assets/heads/${k}.jpg`, 1), extra(k + '.webp', 1), extra(k + '_n.jpg')]); return near && relief ? { map, near, relief } : { map }; }
  // the ones in `keep` stay
  trim(keep) { const M = this.map; if (M.size <= this.max + 4) return; for (const [k, f] of [...M].sort((a, b) => (a[1].at || 0) - (b[1].at || 0))) { if (M.size <= this.max) break; if (!keep.has(k) && f.t) { for (const t of Object.values(f.t)) t.dispose(); M.delete(k); } } }
}
