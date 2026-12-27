// Short curly hair is cut by a barber: where it ends, how it fades, and that the shader and the mesh agree about both.
import './page.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { FACE, barber, edgeAt, lengthAt } from '../src/characters/barber.js';
import { sm } from '../src/math.js';
const { BARBER } = await import('../src/shaders.js');
const men = TEAMS.flatMap(t => t.roster), cut = men.map(p => [p, barber(p)]).filter(m => m[1]);
// a place on the head at rest: how far round from the nose, in degrees, and how high
const at = (a, y, r = .085) => [Math.sin(a / 57.2958) * r, y, Math.cos(a / 57.2958) * r];

test('curly hair is cut, straight hair and shaved heads are left as they were photographed', () => {
  for (const p of men) assert.equal(!!barber(p), !!p.look.hair && !['crop', 'swept'].includes(p.look.hair[0]), p.name);
  assert.equal(barber({ ...men[0], look: { ...men[0].look, hair: null } }), null);
});
test('a man keeps his barber when he changes club, and no two go home with the same cut', () => {
  const [p, b] = cut[3]; assert.deepEqual(barber({ ...p, num: '99', key: 'L7' }), b); assert.equal(new Set(cut.map(([, c]) => JSON.stringify(c))).size, cut.length); assert.ok(new Set(cut.map(([, c]) => c.kind)).size === 5);
});
test('the forehead, temples, face and neck are bare, and the crown and back are not', () => {
  for (const [p, b] of cut) { for (const [a, y] of [[0, 1.93], [30, 1.93], [40, 1.90], [60, 1.86], [70, 1.83], [150, 1.775]]) assert.ok(edgeAt(at(a, y), b) < 0, `${p.name} at ${a}, ${y}`); for (const [a, y] of [[0, 1.965], [70, 1.96], [100, 1.93], [180, 1.90], [180, 1.82]]) assert.ok(edgeAt(at(a, y), b) > 0, `${p.name} at ${a}, ${y}`); }
});
test('hair only gets longer on the way up, and a high fade is shaved higher than a low one', () => {
  for (const [, b] of cut) for (const a of [90, 180]) { let was = 0; for (let y = 1.78; y < 2; y += .005) { const l = lengthAt(at(a, y), b); assert.ok(l >= was && l <= 1); was = l; } assert.equal(was, 1); }
  const mean = k => { const l = cut.filter(([, c]) => c.kind === k).map(([, c]) => c.low); return l.reduce((a, v) => a + v, 0) / l.length; }; assert.ok(mean('taper') < mean('low') && mean('low') < mean('mid') && mean('mid') < mean('high'));
});
test('the skin and the hair on it end in the same place', () => {
  const body = n => BARBER.match(new RegExp(`float ${n}\\(vec3 p\\)\\{(.*)\\}\\n`))[1].replace(/float /g, 'let '), Q = ['p', 'uEdge', 'uTrim', 'abs', 'min', 'max', 'mix', 'smoothstep', 'atan', 'roundAt'], glsl = n => new Function(...Q, body(n)), on = (f, p, b) => f({ x: p[0], y: p[1], z: p[2] }, { x: b.line, y: b.back, z: b.round, w: b.crisp }, { x: 1, y: b.low, z: b.span, w: b.drop }, Math.abs, Math.min, Math.max, (x, y, t) => x + (y - x) * t, sm, Math.atan2, q => Math.atan2(Math.abs(q.x), q.z) * 57.2958);
  const edge = glsl('hairEdge'), fade = glsl('fadeAt'); for (const [, b] of cut.slice(0, 40)) for (let a = -180; a < 180; a += 17) for (let y = 1.77; y < 1.99; y += .013) { const p = at(a, y); assert.ok(Math.abs(on(edge, p, b) - edgeAt(p, b)) < 1e-6, `${a}, ${y}`); assert.ok(Math.abs(on(fade, p, b) - lengthAt(p, b)) < 1e-6, `${a}, ${y}`); } assert.ok(FACE.nape < FACE.bottom);
});
