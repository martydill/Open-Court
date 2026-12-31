// Short curly hair is cut by a barber: where it ends, how it fades, and that the shader and the mesh agree about both.
import './page.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/game/league.js';
import { FACE, barber, bleached, edgeAt, lengthAt, shaven } from '../src/characters/barber.js';
import { sm } from '../src/math.js';
import { refinement } from '../src/characters/likeness.js';
const { BARBER } = await import('../src/shaders.js');
const men = TEAMS.flatMap(t => t.roster), cut = men.map(p => [p, barber(p)]).filter(m => m[1]);
// a place on the head at rest: how far round from the nose, in degrees, and how high
const at = (a, y, r = .085) => [Math.sin(a / 57.2958) * r, y, Math.cos(a / 57.2958) * r];

test('only a crop with an explicit taper gets clipped sides on straight hair', () => {
  for (const p of men) {
    const style = p.look.hair?.[0], taper = refinement(p)?.taper;
    if (taper) {
      assert.equal(style, 'crop');
      assert.equal(barber(p).kind, taper);
      assert.equal(barber({ ...p, look: { ...p.look, hair: ['swept'] } }), null);
    } else assert.equal(!!barber(p), !!style && !['crop', 'swept'].includes(style), p.name);
  }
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
// The side of a head, lit as `shade` says for a place (degrees round, height): 0 is as dark as his hair, 1 as light as his forehead
const side = shade => { const l = []; for (let a = 30; a < 140; a += 2) for (let y = 1.69; y < 1.95; y += .004) { const k = .01 + .19 * shade(a, y); l.push({ at: at(a, y), c: [k, k, k] }); } return l; }, SKIN = [.2, .2, .2], look = (shade, cut = { bare: true, full: false }) => shaven(side(shade), SKIN, .01, cut), dim = c => (c[0] - .01) / .19;
const jaw = (a, y) => y < 1.822 && a < 74 ? .1 : .9, burn = (a, y) => a > 50 && a < 66 && y > 1.812 ? 0 : .9; // a jaw in the shade, and sideburns that come down in front of the ear
test('the shade of a jaw is not taken for sideburns, or it would get a patch of the colour of his temple', () => {
  assert.equal(look(() => .9).off, 0); assert.equal(look(jaw).off, 0); assert.equal(look((a, y) => y < 1.86 && a < 80 ? .15 : .9).off, 0, 'nor is a beard that goes up to the ears');
});
test('sideburns in the photograph go, unless they run into a beard that is there too', () => {
  assert.equal(look(burn).off, 1); assert.equal(look(burn, { bare: false, full: false }).off, 1); assert.equal(look(burn, { bare: false, full: true }).off, 0);
});
test('what is put in place of them is skin, and never the colour of the hair', () => {
  for (const wide of [16, 24, 40]) { const { sides } = look((a, y) => a > 42 && a < 42 + wide && y > 1.812 ? 0 : .8); for (const c of sides) assert.ok(dim(c) > .5, `${wide}: ${sides.map(dim)}`); }
  assert.ok(look((a, y) => burn(a, y) && (y < 1.838 ? .6 : .9)).sides[3].every(v => v < .15), 'on the cheek it is as dark as the stubble there');
});
test('a thick band of hair down to the jaw is covered with the skin in front of it, or it shows as a stripe', () => {
  const band = look((a, y) => y < 1.825 ? .4 : a > 43 && a < 66 ? 0 : a > 66 ? .95 : .7), near = (c, v, what) => assert.ok(Math.abs(dim(c) - v) < .02, `${what}: ${dim(c)}`);
  assert.equal(band.band, 1); near(band.sides[0], .7, 'temple'); near(band.sides[1], .7, 'above it'); near(band.sides[3], .4, 'stubble'); assert.equal(look(() => .9).band, 0); assert.equal(look(jaw).band, 0);
});
test('his neck gets the colour of the plain skin below the shade that his hair throws', () => {
  const { sides } = look((a, y) => a < 90 ? .9 : y > 1.79 ? 0 : y > 1.742 ? .3 : .75); assert.ok(Math.abs(dim(sides[4]) - .75) < .02, `foot of the neck: ${dim(sides[4])}`); assert.ok(dim(sides[2]) > .7, `nape: ${dim(sides[2])}`);
});
test('the shader has room for every colour that is found', () => assert.equal(+BARBER.match(/uBare2\[(\d)\]/)[1], look(() => .9).sides.length));

test('bleached locks have dark roots, a graduated transition and light tips', () => {
  const blond = [.55, .36, .14], at = y => bleached([0, y, 0], blond);
  assert.deepEqual(at(1.88), [.020, .013, .009]);
  for (let i = 0; i < 3; i++) {
    assert.ok(at(1.88)[i] < at(1.93)[i] && at(1.93)[i] < at(1.975)[i]);
    assert.ok(Math.abs(at(1.975)[i] - blond[i]) < 1e-9);
  }
});
