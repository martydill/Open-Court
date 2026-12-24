// Face pictures, fetched when a player first needs one and dropped again when there are too many.
import { tex } from '../assets.js';
export class FaceCache {
  constructor(max) { this.max = max; this.map = new Map(); this.get = this.get.bind(this); this.load = this.load.bind(this); }
  ready(k) { const f = this.map.get(k); return !!(f && f.t); }
  get(k) { const f = this.map.get(k); f.at = performance.now(); return f.t; }
  load(k) { if (!this.map.has(k)) this.map.set(k, { t: null, p: tex(`assets/heads/${k}.jpg`, 1).then(t => { this.map.get(k).t = t; return t; }) }); return this.map.get(k).p; }
  // the ones in `keep` stay
  trim(keep) { const M = this.map; if (M.size <= this.max + 4) return; for (const [k, f] of [...M].sort((a, b) => (a[1].at || 0) - (b[1].at || 0))) { if (M.size <= this.max) break; if (!keep.has(k) && f.t) { f.t.dispose(); M.delete(k); } } }
}
