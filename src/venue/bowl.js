// The shape of the seating: rings with round corners, one behind another, and the straight lines that cut through them, for the stairs and the two tunnels.
// Metres from the middle of the court. d: how far behind the boards. w: how far to the side of a line, to the right as you look at it from the floor.
import { ROW } from '../game/court.js';
export const HX = ROW.x + 1.32, HZ = 17.725, ROUND = 2.2, SX = HX - ROUND, SZ = HZ - ROUND; // where the boards stand, the radius of their corners, and where the straight parts end
export const STAIR = 1.15, ELBOW = .32, GAP = 1.6; // how wide the stairs are, the room left beside them, and half the opening behind each basket
export const TUNNEL = { w: 2.8, h: 2.6, deep: 5 }; // deep: how far it goes on under the seats
const R2 = Math.SQRT1_2, TURNS = 10;
// { x, z: where it crosses the boards, nx, nz: the way up, tunnel: 1 for the hosts' and -1 for the visitors', each in the corner by their bench }
export const LINES = [
  ...[-1, 1].flatMap(s => [-12.4, -4.2, 4.2, 12.4].map(z => ({ x: s * HX, z, nx: s, nz: 0, tunnel: 0 }))), ...[-1, 1].flatMap(s => [-5.2, 5.2].map(x => ({ x, z: s * HZ, nx: 0, nz: s, tunnel: 0 }))),
  ...[-1, 1].flatMap(sx => [-1, 1].map(sz => ({ x: sx * (SX + ROUND * R2), z: sz * (SZ + ROUND * R2), nx: sx * R2, nz: sz * R2, tunnel: sx > 0 ? sz : 0 })))
];
export const along = (l, d, w = 0) => [l.x + l.nx * d - l.nz * w, l.z + l.nz * d + l.nx * w];
// how far to the side of a line a place is, or Infinity if the line is on another side of the building
export const aside = (l, x, z) => (x - l.x) * l.nx + (z - l.z) * l.nz < -2 ? Infinity : Math.abs((z - l.z) * l.nx - (x - l.x) * l.nz);
// whether there is room for a seat there. under: this row is low enough for the tunnels to cut through it
export const seatAt = (x, z, under) => LINES.every(l => aside(l, x, z) > (l.tunnel && under ? TUNNEL.w : STAIR) / 2 + ELBOW);
// How many of the lowest rows a tunnel cuts through. rows: [{ d, y, u }], where u is 1 in the upper deck
export const cutRows = rows => rows.findIndex(r => r.y > TUNNEL.h + .1);
// Front edges of the two treads per row, shared by the stairs and the walking feet.
export const treadStart = row => row.d - .1, treadHalf = row => row.d + .38;
// Points round the ring at distance d, as [x, z, how far round, what is between it and the next: 0 seats, 1 a tunnel, 2 the back of a basket]. Point i is always on the same line out from the floor, whatever d is
export function edge(d) {
  const r = ROUND + d, out = []; let s = 0; const put = (x, z, open) => { const q = out[out.length - 1]; if (q) s += Math.hypot(x - q[0], z - q[1]); out.push([x, z, s, open]); };
  for (let k = 0; k < 4; k++) {
    const sx = k === 0 || k === 3 ? 1 : -1, sz = k < 2 ? 1 : -1, end = k % 2 === 1; // side or end first, then the corner after it
    if (end) for (const x of [SX, GAP, -GAP]) put(-sx * x, sz * (HZ + d), x === GAP ? 2 : 0); else put(sx * (HX + d), -sz * SZ, 0);
    const from = k * Math.PI / 2, way = LINES.some(l => l.tunnel && Math.sign(l.x) === sx && Math.sign(l.z) === sz), half = way ? Math.asin(Math.min(1, TUNNEL.w / 2 / r)) : Math.PI / 4 / 5;
    for (let i = 0; i < TURNS; i++) { const m = Math.PI / 4, a = from + (i < 4 ? (m - half) * i / 4 : i < 6 ? m - half + half * (i - 4) : m + half + (m - half) * (i - 6) / 4); put(sx * SX + Math.cos(a) * r, sz * SZ + Math.sin(a) * r, way && (i === 4 || i === 5) ? 1 : 0); }
  }
  const [a] = out, z = out[out.length - 1]; out.around = s + Math.hypot(a[0] - z[0], a[1] - z[1]); return out;
}
