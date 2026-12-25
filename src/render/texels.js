// Keeps a lamp's shadow map on a grid. Plain maths, so it can be tested without a page.
// A map that slides along with the camera cuts every outline into texels in a new place each frame, and the shadows' edges crawl. If it only moves by whole texels, whatever stands still keeps the same edge.
// from: [x, y, z] from what the lamp looks at to the lamp. size: a texel, in metres. Returns a function that moves a point, by less than a texel, to the nearest one on the grid.
export function grid(from, size) {
  const unit = v => { const l = Math.hypot(...v); return v.map(c => c / l); }, z = unit(from), x = unit([z[2], 0, -z[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; // the map's own axes, as three's lookAt() turns them
  const off = (p, a) => { const s = p[0] * a[0] + p[1] * a[1] + p[2] * a[2]; return Math.round(s / size) * size - s; };
  return p => { const a = off(p, x), b = off(p, y); return p.map((c, i) => c + a * x[i] + b * y[i]); };
}
