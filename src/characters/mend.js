// The head's mesh has a few holes: a missing patch on either side of the neck by the collar, and cracks before the ears and along the jaw where two rows of points don't quite meet. This closes them.
const MOST = 8; // edges round a hole; anything longer is meant to be open
const eyes = (x, y, z) => z > .085 && y > 1.88 && y < 1.92;
// P: points, ix: the index, end: how much of it is the head. Returns the triangles to add, as points.
export function mend(P, ix, end) {
  const ids = new Map(), at = new Map(), W = v => { if (!at.has(v)) { const k = [0, 1, 2].map(q => Math.round(P[v * 3 + q] * 2e4)).join(); if (!ids.has(k)) ids.set(k, ids.size); at.set(v, ids.get(k)); } return at.get(v); };
  // edges with a triangle on one side only, by the place they start from
  const E = new Map(), from = new Map(), out = []; for (let i = 0; i < end; i += 3) for (let q = 0; q < 3; q++) { const a = ix[i + q], b = ix[i + (q + 1) % 3]; if (W(a) !== W(b)) E.set(W(a) + '_' + W(b), [a, b]); }
  for (const e of E.values()) { const [a, b] = e.map(W); if (E.has(b + '_' + a) || eyes(P[e[0] * 3], P[e[0] * 3 + 1], P[e[0] * 3 + 2])) continue; if (!from.has(a)) from.set(a, []); from.get(a).push(e); }
  const used = new Set();
  for (const l of from.values()) for (const e of l) {
    if (used.has(e)) continue; const goal = W(e[0]); let paths = [[e]], ring = null; // the shortest way round and back
    for (let n = 1; n < MOST && !ring; n++) { const next = []; for (const p of paths) for (const f of from.get(W(p.at(-1)[1])) || []) { if (used.has(f) || p.includes(f)) continue; const q = [...p, f]; if (W(f[1]) === goal) { ring = ring || q; } else next.push(q); } paths = next; }
    if (!ring) continue; for (const f of ring) used.add(f);
    // a fan from whichever corner keeps its triangles facing the same way
    const c = ring.map(f => f[0]).reverse(), n = c.length, norm = (a, b, d) => { const u = [0, 1, 2].map(q => P[b * 3 + q] - P[a * 3 + q]), v = [0, 1, 2].map(q => P[d * 3 + q] - P[a * 3 + q]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
    let best = null, most = -Infinity; for (let s = 0; s < n; s++) { const t = Array.from({ length: n - 2 }, (_, i) => [c[s], c[(s + i + 1) % n], c[(s + i + 2) % n]]), N = t.map(x => norm(...x)), sum = N.reduce((a, b) => a.map((x, q) => x + b[q])), worst = Math.min(...N.map(x => x[0] * sum[0] + x[1] * sum[1] + x[2] * sum[2])); if (worst > most) { most = worst; best = t; } }
    out.push(...best.flat());
  }
  return out;
}
