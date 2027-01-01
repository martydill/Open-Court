// Roll the upper over the edge of the ankle opening. Its outside is
// just proud of the leather and its inner lining reaches towards the sock.
const ROLL = [
  [-.002, -.008, .91, -.42], [.001, -.004, 1, 0], [.0005, -.001, .83, .56],
  [-.002, .001, .33, .94], [-.006, .001, -.33, .94], [-.009, -.001, -.8, .6],
  [-.010, -.005, -1, 0], [-.010, -.018, -.98, -.20]
];

export function padCollars(mesh, from, to, extra) {
  // Weld the UV splits by position. Edges used once form the opening.
  const { pos: p, ix } = mesh;
  const key = v => [0, 1, 2].map(k => Math.round(1000 * p[v * 3 + k])).join();
  const edges = new Map();
  for (let i = from; i < to; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = ix[i + j], b = ix[i + (j + 1) % 3];
      if (Math.min(p[3*a+1], p[3*b+1]) < .085) continue;
      const A = key(a), B = key(b), k = A < B ? A + '/' + B : B + '/' + A;
      if (!edges.delete(k)) edges.set(k, [a, b]);
    }
  }
  const rims = new Map(), cols = ROLL.length;
  function strip(v) {
    const id = key(v);
    if (rims.has(id)) return rims.get(id);
    const base = (p.length + extra.pos.length) / 3;
    rims.set(id, base);
    const [x, y, z] = p.subarray(v * 3, v * 3 + 3);
    const dx = x - Math.sign(x) * .13, dz = z + .018, radius = Math.hypot(dx, dz);
    for (const [i, [out, rise, horizontal, vertical]] of ROLL.entries()) {
      extra.pos.push(x + out * dx / radius, y + rise, z + out * dz / radius);
      const scale = 127 / Math.hypot(horizontal, vertical);
      extra.nor.push(...[horizontal * dx / radius, vertical, horizontal * dz / radius].map(f => Math.round(scale * f)));
      // U above two carries the original lip height for low tops.
      extra.uv.push(2 + y, i / (cols - 1));
      extra.si.push(...mesh.si.subarray(v*4, v*4+4));
      extra.sw.push(...mesh.sw.subarray(v*4, v*4+4));
    }
    return base;
  }
  for (const [a, b] of edges.values()) {
    const s = strip(a), t = strip(b);
    for (let j = 0; j < cols - 1; j++) {
      const u = s + j, v = t + j;
      extra.ix.push(u, u + 1, v, v, u + 1, v + 1);
    }
  }
}
