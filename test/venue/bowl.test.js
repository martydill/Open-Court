// The breaks in the stands: that the stairs and tunnels are clear of the seats, the cameras and the floor, and that the rows stop neatly at a tunnel's walls.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
import { ROW } from '../../src/game/court.js';
import { TEAMS, lum } from '../../src/game/league.js';
const { along, aside, cutRows, edge, HX, HZ, LINES, seatAt, STAIR, TUNNEL } = await import('../../src/venue/bowl.js'), { places, crew } = await import('../../src/venue/courtside.js'), { ushers } = await import('../../src/venue/stairs.js'), { SPONSORS, sponsorsOf } = await import('../../src/art/sponsors.js');
const rows = Array.from({ length: 24 }, (_, i) => ({ d: .55 + i * .86, y: .12 + i * .36 + i * i * .004, u: 0 })), near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

describe('the rings of seats', () => {
  test('go all the way round, inside one another', () => { for (const d of [0, 1, 8, 20]) { const P = edge(d); assert.equal(P.length, edge(0).length); assert.equal(Math.max(...P.map(p => p[0])), HX + d); assert.equal(Math.max(...P.map(p => p[1])), HZ + d); P.slice(1).forEach((p, i) => assert.ok(p[2] > P[i][2])); assert.ok(P.around > P[P.length - 1][2]); } });
  test('stop at the walls of the two tunnels, whichever row it is', () => { for (const d of [-.05, .45, 3, 7]) { const P = edge(d), cut = P.map((p, i) => [p, P[(i + 1) % P.length]]).filter(([p]) => p[3] === 1); assert.equal(cut.length, 4); for (const l of LINES.filter(l => l.tunnel)) { const mine = cut.flat().filter(p => aside(l, p[0], p[1]) < 5).map(p => aside(l, p[0], p[1])); near(Math.max(...mine), TUNNEL.w / 2); near(Math.min(...mine), 0); } } });
  test('leave the boards open behind the baskets', () => { const P = edge(0), gap = P.filter(p => p[3] === 2); assert.equal(gap.length, 2); for (const [x] of gap) assert.ok(Math.abs(x) < ROW.gap); });
});

describe('stairs and tunnels', () => {
  test('nobody sits on them', () => { for (const l of LINES) for (const d of [.5, 4, 12]) { assert.ok(!seatAt(...along(l, d), false)); assert.ok(!seatAt(...along(l, d, STAIR / 2 + .2), false)); assert.equal(seatAt(...along(l, d, TUNNEL.w / 2), true), !l.tunnel); assert.ok(seatAt(...along(l, d, TUNNEL.w / 2 + .4), true)); } });
  test('are on every side, the two tunnels by the benches', () => { assert.equal(LINES.filter(l => l.tunnel).length, 2); for (const l of LINES) { near(Math.hypot(l.nx, l.nz), 1); if (l.tunnel) assert.ok(l.x > 0 && Math.sign(l.z) === l.tunnel); } });
  test('a man can walk through a tunnel, and no seat on the floor is in his way', () => { assert.ok(rows[cutRows(rows)].y > TUNNEL.h); for (const l of LINES.filter(l => l.tunnel)) for (const { x, z } of [...places(), ...crew()]) for (let d = -2; d < 0; d += .25) { const [a, b] = along(l, d); assert.ok(Math.hypot(a - x, b - z) > .6); } });
  test('a handrail stays under any camera over the seats', () => { for (const l of LINES) for (const r of rows.slice(0, 9)) { const [x, z] = along(l, r.d); const row = Math.max(0, Math.abs(x) - 10.6, Math.abs(z) - 17.7); if (Math.abs(l.nx * l.nz) < .1) assert.ok(1.95 + row * .5 > r.y + .92 + .3); } });
  test('the ushers keep off the floor, out of the seats and out of the mouth of the tunnel', () => { const all = ushers(rows); assert.ok(all.length >= 8); for (const [x, , z, yaw] of all) { assert.ok(Math.abs(x) > ROW.x || Math.abs(z) > ROW.z); assert.ok(Math.sin(yaw) * x + Math.cos(yaw) * z < 0); for (const s of [...places(), ...crew()]) assert.ok(Math.hypot(s.x - x, s.z - z) > .6); for (const l of LINES) if (l.tunnel) assert.ok(aside(l, x, z) > 1.2); } });
});

describe('the sponsors', () => {
  test('an arena has eight different ones, always the same', () => { for (const t of TEAMS) { const l = sponsorsOf(t).flat(); assert.equal(new Set(l).size, 8); assert.deepEqual(sponsorsOf(t).flat(), l); } });
  test('all of them are seen somewhere', () => { assert.equal(new Set(TEAMS.flatMap(t => sponsorsOf(t).flat())).size, SPONSORS.length); });
  test('light letters on a dark board', () => { for (const [name, , board, ink] of SPONSORS) assert.ok(lum(ink) > lum(board) + .3 && lum(board) < .35, name); });
});
