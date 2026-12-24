// A lighter version of a mesh for people far from the camera. Points close together become one, and triangles left without an area are dropped.
// It is only another list of triangles over the same points, so skinning, pictures and body shapes carry on working. Plain maths, no three.js.
// ix: triangles, in stretches of `groups` numbers each; cells: how close is close enough, in metres, for each stretch
export function coarsen(pos, uv, ix, groups, cells) {
  const out = [], sizes = []; let at = 0;
  groups.forEach((n, g) => {
    const c = cells[g], from = out.length, near = new Map(), rep = new Map(), of = v => {
      let r = rep.get(v); if (r !== undefined) return r; const o = v * 3, k = [0, 1, 2].map(q => Math.round(pos[o + q] / c)).join(), key = `${k},${Math.floor(uv[v * 2] * 6)},${Math.floor(uv[v * 2 + 1] * 6)}`; // points on either side of a seam in the picture stay apart
      r = near.get(key); if (r === undefined) near.set(key, r = v); rep.set(v, r); return r;
    }; for (let i = at; i < at + n; i += 3) { const a = of(ix[i]), b = of(ix[i + 1]), d = of(ix[i + 2]); if (a !== b && b !== d && a !== d) out.push(a, b, d); } at += n; sizes.push(out.length - from);
  }); return { index: new Uint16Array(out), groups: sizes };
}
