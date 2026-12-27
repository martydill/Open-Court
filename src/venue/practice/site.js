// What the places to practice in are put together from: walls that are only seen from inside, shapes that share a draw call, and the things that lie about in several of them.
import * as THREE from 'three';
import { canvas, ctex } from '../../art/canvas.js';
import { patchCourt } from '../../shaders.js';
import { floorOf } from '../../art/groundcourts.js';
import { WOODS } from '../../art/court.js';
import { lin } from '../../game/league.js';
// throw away everything drawn in here, except for textures that are marked to be kept
export const free = (o, spare) => o.traverse(m => { if (m.geometry) m.geometry.dispose(); for (const q of [].concat(m.material || [])) { if (q === spare) continue; for (const k in q) if (q[k] && q[k].isTexture && !q[k].keep) q[k].dispose(); if (q.uniforms) for (const k in q.uniforms) { const t = q.uniforms[k].value; if (t && t.isTexture && !t.keep) t.dispose(); } q.dispose(); } if (m.isInstancedMesh) m.dispose(); });
// a colour made lighter or darker
export const shade = (h, k) => '#' + [1, 3, 5].map(i => Math.round(Math.min(255, parseInt(h.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');
export const color = (hex, k = 1) => new THREE.Color(...lin(hex).map(x => x * k));
// something that shines by itself: a wall with its shading painted on, a window or a lamp
export const glow = (t, k = 1) => new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k, k, k) });
export const lit = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: color(hex, k) });
export const picture = (w, h, draw, repeat) => ctex(canvas(Math.round(w), Math.round(h), draw), repeat);
// one shape in one colour, for join(). tone(x, y, z, normal) may shade it from point to point
export function tint(g, hex, tone) {
  const c = Array.isArray(hex) ? hex : lin(hex), n = g.attributes.position.count, C = new Float32Array(n * 3), P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < n; i++) { const k = tone ? tone(P.getX(i), P.getY(i), P.getZ(i), [N.getX(i), N.getY(i), N.getZ(i)]) : 1; C.set(c.map(x => x * k), i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g;
}
// many shapes as one. Those without a colour are white
export function join(list) {
  const size = list.reduce((a, g) => [a[0] + g.attributes.position.count, a[1] + (g.index ? g.index.count : g.attributes.position.count)], [0, 0]), P = new Float32Array(size[0] * 3), N = new Float32Array(size[0] * 3), U = new Float32Array(size[0] * 2), C = new Float32Array(size[0] * 3).fill(1), I = new Uint32Array(size[1]); let v = 0, n = 0;
  for (const g of list) { const { position: p, normal, uv, color: c } = g.attributes; P.set(p.array, v * 3); N.set(normal.array, v * 3); if (uv) U.set(uv.array, v * 2); if (c) C.set(c.array, v * 3); const m = g.index ? g.index.count : p.count; for (let i = 0; i < m; i++) I[n + i] = v + (g.index ? g.index.array[i] : i); v += p.count; n += m; g.dispose(); }
  const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.BufferAttribute(a, w)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
export const block = (w, h, d, x, y, z, hex, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return hex ? tint(g, hex) : g; };
// a round bar between two points
export function bar(a, b, r, hex, n = 8) { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...p.add(q).multiplyScalar(.5).toArray()); return hex ? tint(g, hex) : g; }

export class Site {
  // x runs across the floor and z along it, both from the middle. floor and hoop stay empty where the arena's will do. time: seconds, for what moves by itself, and moves: what to call every frame
  constructor(world, { zc, rimZ, court, tex, ball, phone, team, place }) { Object.assign(this, { world, zc, rimZ, court, tex, ball, phone, team, place }); this.group = new THREE.Group(); this.group.position.z = zc; world.add(this.group); this.floor = null; this.hoop = null; this.sides = []; this.moves = []; this.time = { value: 0 }; }
  add(o) { this.group.add(o); return o; }
  mesh(g, m, shadow) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = !!shadow; return this.add(o); }
  // seen from one side only, so that a camera that backs out of the room still looks in. ry: the way it faces, 0 for +z
  wall(w, h, m, x, y, z, ry = 0) { const o = this.mesh(new THREE.PlaneGeometry(w, h), m, false); o.position.set(x, y, z); o.rotation.y = ry; return o; }
  // plain coloured shapes, standing in the light of the lamps
  solid(list, { rough = .8, metal = 0, shadow = true } = {}) { return this.mesh(join(list), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal }), shadow); }
  // the same without any light on them
  flat(list, k = 1) { return this.mesh(join(list), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(k, k, k) }), false); }
  // leave something out once the camera is past `at` along 'x', 'y' or 'z' on that side, where it would stand in the way
  hide(o, axis, side, at) { this.sides.push([o, axis, side, at]); return o; }
  // the painted floor, or bare ground with paint on it. The arena's own is used without one
  // light, stone: outside, the Daylight it lies in, and what the ground is like close up: [picture, bumps, metres it covers]
  lay(id = this.place.id, wide = 26, long = 42, light = null, stone = null) {
    const { zc, phone, team, place } = this, f = floorOf(id, team, phone ? 1400 : 2048), open = !f.wood, m = new THREE.MeshStandardMaterial({ map: open ? null : this.tex.wood, roughness: 1, envMapIntensity: 1 }); if (open) m.defines = { ...m.defines, OPEN: '' }; if (stone) m.defines.STONE = ''; const vec = c => ({ value: new THREE.Vector3(...c) }); this.art = [ctex(f.half), ctex(f.mid)];
    patchCourt(m, { ...this.court, uWood: { value: this.tex.wood }, uArt: { value: this.art[0] }, uLogo: { value: this.art[1] }, uTint: vec(open ? lin(f.ground) : WOODS[f.wood]), uLine: vec(lin(f.line)), uWorn: { value: f.worn }, uPool: { value: place.night || 0 }, uRimZ: { value: this.rimZ }, uZc: { value: zc }, ...(stone ? { uStone: { value: stone[0] }, uStoneN: { value: stone[1] }, uStoneK: { value: 1 / stone[2] } } : {}) }); if (light) light.dress(m, { name: 'court', ground: true });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(wide, long).rotateX(-Math.PI / 2), m); this.floor.receiveShadow = true; this.add(this.floor);
  }
  show(on) { this.group.visible = on; if (this.hoop) this.hoop.visible = on; }
  update(p, time) { this.time.value = time; for (const fn of this.moves) fn(time); for (const [o, axis, side, at] of this.sides) o.visible = p[axis] * side < at; }
  dispose() { this.world.remove(this.group); free(this.group, this.ball); for (const t of this.art || []) t.dispose(); if (this.daylight) this.daylight.dispose(); if (this.hoop) { this.world.remove(this.hoop); free(this.hoop); } }
}

// --------------------------------------------------------------- what lies about
// three shelves of balls, seen from the side x is on
export function rack(site, x, z, R, seen = 10.4) {
  const o = new THREE.Object3D(), g = new THREE.Group(), met = new THREE.MeshStandardMaterial({ color: 0x9aa0a2, roughness: .35, metalness: .7 }), bars = []; for (const e of [-.13, .13]) { for (const f of [-.72, .72]) bars.push(bar([e, .06, f], [e, 1.26, f], .016)); for (const y of [.30, .66, 1.02]) bars.push(bar([e, y, -.72], [e, y, .72], .016)); }
  const frame = new THREE.Mesh(join(bars), met); frame.castShadow = true; g.add(frame); const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(.1195, 24, 16), site.ball, 14); let k = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) { if (i === 2 && j === 3) continue; o.position.set(0, .405 + i * .36, (j - 2) * .262); o.rotation.set(R() * 6, R() * 6, R() * 6); o.updateMatrix(); balls.setMatrixAt(k++, o.matrix); }
  balls.castShadow = balls.receiveShadow = true; g.add(balls); g.position.set(x, 0, z); site.add(g); site.hide(g, 'x', Math.sign(x), seen); return g;
}
// lamps on the ceiling: the housings and what shines in them
export function lamps(site, at, housing, bulb, power, warm = [1, .95, .84]) {
  const o = new THREE.Object3D(), a = new THREE.InstancedMesh(housing, new THREE.MeshBasicMaterial({ color: 0x55595a, side: THREE.DoubleSide }), at.length), b = new THREE.InstancedMesh(bulb, new THREE.MeshBasicMaterial({ color: new THREE.Color(...warm.map(c => c * power)) }), at.length); at.forEach((p, i) => { o.position.set(...p); o.updateMatrix(); a.setMatrixAt(i, o.matrix); b.setMatrixAt(i, o.matrix); }); return [site.add(a), site.add(b)];
}
// soft shading for a wall painted w by h: darker at the floor, in the corners and under the roof
export function corners(c, w, h, k = 1) {
  let q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, `rgba(20,16,10,${.42 * k})`); q.addColorStop(.12, `rgba(20,16,10,${.10 * k})`); q.addColorStop(.72, 'rgba(20,16,10,0)'); q.addColorStop(1, `rgba(8,10,10,${.46 * k})`); c.fillStyle = q; c.fillRect(0, 0, w, h);
  q = c.createLinearGradient(0, 0, w, 0); q.addColorStop(0, `rgba(10,8,5,${.42 * k})`); q.addColorStop(.09, 'rgba(10,8,5,0)'); q.addColorStop(.91, 'rgba(10,8,5,0)'); q.addColorStop(1, `rgba(10,8,5,${.42 * k})`); c.fillStyle = q; c.fillRect(0, 0, w, h);
}
// a double door with a sign over it, standing on y with its left side at x; S pixels to a metre
export function doors(c, x, y, S, main = '#7a5230') { c.fillStyle = shade(main, .72); c.fillRect(x, y - 2.25 * S, 1.9 * S, 2.25 * S); c.fillStyle = main; c.fillRect(x + 5, y - 2.18 * S, .9 * S - 6, 2.18 * S); c.fillRect(x + .95 * S + 2, y - 2.18 * S, .9 * S - 6, 2.18 * S); c.fillStyle = '#cfe6ea'; for (const e of [.55, 1.1]) c.fillRect(x + e * S, y - 1.75 * S, .22 * S, .6 * S); c.fillStyle = '#b8b8b2'; for (const e of [.15, 1.12]) c.fillRect(x + e * S, y - 1.08 * S, .6 * S, 5); c.fillStyle = '#c33'; c.fillRect(x + .55 * S, y - 2.62 * S, .8 * S, .26 * S); c.fillStyle = '#fff'; c.font = `${.2 * S}px Anton, Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EXIT', x + .95 * S, y - 2.48 * S); }
// painted blocks, bw by bh metres, over the whole of a wall
export function blocks(c, w, h, S, R, base, bw = .4, bh = .2) { c.fillStyle = base; c.fillRect(0, 0, w, h); bw *= S; bh *= S; for (let y = 0, i = 0; y < h; y += bh, i++) for (let x = (i % 2) * -bw / 2; x < w; x += bw) { const v = R(); c.fillStyle = v < .5 ? `rgba(70,62,48,${v * .11})` : `rgba(255,252,240,${(v - .5) * .20})`; c.fillRect(x, y, bw, bh); c.fillStyle = 'rgba(66,60,50,.20)'; c.fillRect(x, y, bw, 1.4); c.fillRect(x, y, 1.4, bh); } }
// upright pads on a wall from x0 to x1
export function pads(c, x0, x1, y, S, hex) { for (let x = x0 * S; x < x1 * S - 1; x += .8 * S) { const q = c.createLinearGradient(x, 0, x + .8 * S, 0); q.addColorStop(0, shade(hex, .62)); q.addColorStop(.12, shade(hex, 1.2)); q.addColorStop(.6, hex); q.addColorStop(1, shade(hex, .55)); c.fillStyle = q; c.fillRect(x, y - 2.05 * S, .8 * S - 2, 1.95 * S); } }
