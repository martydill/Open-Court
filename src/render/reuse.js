// Puts a mesh's triangles in an order that lets the graphics card use its points again. It keeps only the last few points it has worked out; a triangle whose corners are among them costs almost nothing, and one whose corners aren't has them all worked out once more. The people here bend, stretch and fold a point at a time, four times a frame.
// The triangles stay the same, corner for corner, so the picture does too. The method is Tipsify (Sander, Nehab and Barczak, 2007): go round one point after another, and on to a neighbour that is still remembered.
const KEEPS = 16; // points a card can be counted on to remember
// ix: the triangles. parts: how many numbers of it belong to each part that is drawn by itself, in turn; anything beyond them stays as it is. Returns a new list.
export function reuse(ix, parts = [ix.length]) { const out = ix.slice(); let o = 0; for (const n of parts) { tidy(ix, o, n, out); o += n; } return out; }
function tidy(ix, from, n, out) {
  if (n < 6) return; let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, ix[from + i]);
  // the triangles round each point: list[at[v]] to list[at[v + 1]]. left: how many of them are still to come
  const at = new Uint32Array(top + 2), left = new Uint32Array(top + 1), list = new Uint32Array(n); for (let i = 0; i < n; i++) left[ix[from + i]]++; for (let v = 0; v <= top; v++) at[v + 1] = at[v] + left[v]; const put = at.slice(); for (let i = 0; i < n; i++) list[put[ix[from + i]]++] = i / 3 | 0;
  const seen = new Uint32Array(top + 1), done = new Uint8Array(n / 3), back = []; let now = KEEPS + 1, next = 0, o = from, v = ix[from]; // seen: when each point was last worked out. back: where to go on from when stuck
  while (v >= 0) {
    const near = []; for (let k = at[v]; k < at[v + 1]; k++) { const t = list[k]; if (done[t]) continue; done[t] = 1; for (let q = 0; q < 3; q++) { const w = ix[from + t * 3 + q]; out[o++] = w; near.push(w); back.push(w); left[w]--; if (now - seen[w] > KEEPS) seen[w] = now++; } }
    // on to the neighbour that will be forgotten soonest, if there is time to finish with it first
    let best = -1; v = -1; for (const w of near) if (left[w]) { const age = now - seen[w], p = age + 2 * left[w] <= KEEPS ? age : 0; if (p > best) { best = p; v = w; } }
    while (v < 0 && back.length) { const w = back.pop(); if (left[w]) v = w; } while (v < 0 && next < n) { const w = ix[from + next++]; if (left[w]) v = w; }
  }
}
