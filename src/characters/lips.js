// Closes the mouth. On the shared head the lips stop about a millimetre short of each other, and each man's own shape opens that up further, so that everybody at rest had a black slot in his face with a jagged edge.
// Here both edges are laid along one smooth line, with the lower lip tucked in just behind the upper one, as real lips lie. Worked out for each man once his face is done, because no two mouths are alike.
import { sm } from '../math.js';
const CORNER = .0272, FADE = .0032; // how far out the lips still meet, and over what distance that fades, in metres
const TUCK = .0005, BACK = .0005; // how far the lower lip reaches up behind the upper one, and how far behind it that is
const YIELD = [1, 1, .50, .18]; // how much of the way the rows of points go along: the seam to the inside of the mouth, the edge, and two rows of lip
// The rows of points on both lips: [upper, lower], each a list of places, as { l: which of `at` lie there, x: how far out, row, edge: whether the other lip rests on it }. Everything goes by the shared head P, so it is the same for every man
export function lips(ix, end, uv, at, P) {
  const nth = new Map(Array.from(at, (v, i) => [v, i])), key = v => [0, 1, 2].map(q => Math.round(P[v * 3 + q] * 2e4)).join(), spots = new Map(), near = v => Math.abs(P[v * 3]) < .030 && P[v * 3 + 1] > 1.785 && P[v * 3 + 1] < 1.822 && P[v * 3 + 2] > .100;
  for (const v of new Set(ix.subarray(0, end))) { if (!near(v) || !nth.has(v)) continue; const k = key(v); if (!spots.has(k)) spots.set(k, { l: [], x: P[v * 3], y: P[v * 3 + 1], out: false, inside: false, by: new Set(), row: -1 }); const s = spots.get(k); s.l.push(nth.get(v)); if (uv[v * 2] > .3) s.out = true; else s.inside = true; }
  for (let i = 0; i < end; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (t.some(v => uv[v * 2] < .3)) continue; const s = t.map(v => spots.get(key(v))); for (const a of s) for (const b of s) if (a && b && a !== b) a.by.add(b); }
  let edge = [...spots.values()].filter(s => s.out && s.inside); edge.forEach(s => { s.row = 0; }); for (let row = 1; row < YIELD.length; row++) { const next = new Set(); for (const s of edge) for (const o of s.by) if (o.row < 0) next.add(o); edge = [...next]; edge.forEach(s => { s.row = row; }); }
  const all = [...spots.values()].filter(s => s.row >= 0), seam = all.filter(s => s.row === 0), mid = x => { let up = 9, low = -9; for (const s of seam) if (Math.abs(s.x - x) < .004) { up = Math.min(up, s.y > 1.8033 ? s.y : 9); low = Math.max(low, s.y <= 1.8033 ? s.y : -9); } return up < 9 && low > -9 ? (up + low) / 2 : 1.8033; };
  // the edge of the lower lip is its second row. That of the upper one is flat and takes in the first two, but the second climbs away from it on the way to the corners
  return [all.filter(s => s.y > mid(s.x)), all.filter(s => s.y <= mid(s.x))].map((half, below) => { const first = half.filter(s => s.row === 0).sort((a, b) => a.x - b.x), at_ = x => { const j = Math.max(1, first.findIndex(s => s.x >= x)), a = first[j - 1], b = first[j]; return a.y + (b.y - a.y) * Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x))); }; return half.map(({ l, x, y, row }) => ({ l, x, row, edge: below ? row === 1 : row === 0 || row === 1 && y < at_(x) + .0004 })); });
}
// The smooth curve that comes closest to the points [x, y]: a + bx + cx² + dx³ + ex⁴
function curve(pts) {
  const n = 5, A = Array.from({ length: n }, () => new Array(n + 1).fill(0)); for (const [x, y] of pts) { const u = x / CORNER, p = [1, u, u * u, u ** 3, u ** 4]; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += p[i] * p[j]; A[i][n] += p[i] * y; } }
  for (let i = 0; i < n; i++) { let m = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j; [A[i], A[m]] = [A[m], A[i]]; for (let j = 0; j < n; j++) if (j !== i) { const k = A[j][i] / A[i][i]; for (let q = i; q <= n; q++) A[j][q] -= k * A[i][q]; } }
  const c = A.map((r, i) => r[n] / r[i]); return x => { const u = x / CORNER; return c[0] + u * (c[1] + u * (c[2] + u * (c[3] + u * c[4]))); };
}
// A fitted polynomial locates the lips but misses the central lobe.
// Apply the same small wave to *both* edges after fitting, fading it
// into the fleshy part of each lip. Leave the mouth lining attached.
function contact(x, row, mouth) {
  const a = Math.abs(x);
  const dip = Math.exp(-((a / .0065) ** 3));
  const peak = Math.exp(-(((a - .009) / .0064) ** 2))
    + Math.exp(-(((a + .009) / .0064) ** 2));
  const side = Math.exp(-(((a - .017) / .0056) ** 2));
  const lift = mouth.roll ? .00049 + .17 * mouth.bow : .00049 + .105 * mouth.bow;
  const wave = lift * (.75 * peak - .86 * dip - .22 * side) + .17 * mouth.tilt * x / CORNER * peak;
  return wave * (row < 2 ? 1 : row === 2 ? .74 : .37);
}

// With the shut expression applied, both lips follow a single curve.
export function seal(d, rows, at, P, shut, mouth) {
  const where = (s, q) => s.l.reduce((t, i) => t + P[at[i] * 3 + q] + d[i * 3 + q] + shut[i * 3 + q], 0) / s.l.length, line = (l, q) => curve(l.filter(s => s.edge && Math.abs(s.x) < CORNER - .001).map(s => [s.x, where(s, q)])), [up, low] = rows, [uy, ly, uz, lz] = [line(up, 1), line(low, 1), line(up, 2), line(low, 2)];
  const move = []; rows.forEach((l, below) => { for (const s of l) {
    const a = Math.abs(s.x);
    const k = sm(CORNER, CORNER - FADE, a) * YIELD[s.row];
    // The last two rows turn into the cheek. Bring the top and bottom
    // of the fold together here, including the lining on its far side.
    const fold = mouth && s.row < 2 ? .83 * sm(.022, .026, a) * sm(.029, .0265, a) : 0;
    if (!(k > 0 || fold > 0)) continue;
    const mid = (uy(s.x) + ly(s.x)) / 2, by = below ? mid + TUCK - ly(s.x) : mid - uy(s.x);
    const end = Math.sign(s.x) * .022, corner = (uy(end) + ly(end)) / 2;
    const wave = mouth ? contact(s.x, s.row, mouth) : 0;
    let correction = s.edge ? mid + (below ? TUCK : 0) - where(s, 1) : by;
    if (mouth && s.edge) {
      // A quartic through the middle tends to shoot up past the last
      // lower lip sample. Ease into the cheek along a shorter arc.
      const blend = sm(.019, .025, a);
      const overlap = (.00071 + .00016 * sm(.012, .022, a)) * sm(.027, .024, a);
      const line = mid + blend * (corner - mid);
      correction = line + (below ? overlap : 0) - .0001 - where(s, 1);
    }
    // The outer rim just above the contact line can lift away under
    // the peaks of the upper lip. Round that short transition.
    if (mouth && !below && !s.edge && s.row === 1 && a < .015) {
      const follow = .66 * sm(.015, .009, a);
      correction += follow * (mid + .00039 - where(s, 1) - correction);
    }
    const tuck = below ? Math.min(0, uz(s.x) - BACK - lz(s.x)) * k : 0;
    let y = correction * k + wave;
    if (fold) {
      const meet = corner + .00017;
      y += fold * (meet - where(s, 1) - y);
    }
    move.push([s, y, tuck]);
  } }); for (const [s, y, z] of move) for (const i of s.l) { d[i * 3 + 1] += y; d[i * 3 + 2] += z; } return d;
}
