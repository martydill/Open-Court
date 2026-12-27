// Scanned objects, from assets/outside/things.json: benches, bins, plants and whatever else lies about.
import * as THREE from 'three';
import { unpack } from '../../../animation/anim.js';
const shapes = new Map();
function shape(T, name, part) {
  const id = `${name}/${part}`; if (shapes.has(id)) return shapes.get(id); const n = T.mats.length, k = T.size / 32767, names = Object.keys(T.parts).filter(p => part === 'all' ? true : p.includes(part)); if (!names.length) throw new Error(`no ${part} in ${name}`);
  const out = names.flatMap(p => T.parts[p]).map(q => { const p = unpack(q.p, ['int16']), N = unpack(q.n, ['int8']), u = unpack(q.u, ['int16']), P = new Float32Array(p.length), M = new Float32Array(p.length), U = new Float32Array(u.length); for (let i = 0; i < p.length; i++) { P[i] = p[i] * k; M[i] = N[i] / 127; } for (let i = 0; i < u.length; i += 2) { const x = u[i] / 32767 * q.wrap; U[i] = n > 1 ? (q.m + Math.min(.998, Math.max(.002, x))) / n : x; U[i + 1] = 1 - u[i + 1] / 32767 * q.wrap; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(unpack(q.i, ['uint16']), 1)); return { m: q.m, g }; }); shapes.set(id, out); return out;
}
/* at: [x, y, z, ry, size] for each. part: one piece of a set. tint: a colour for all, or one for each. plant: it sways, and light comes through. lamp: how bright what is behind its glass shines */
export function put(site, light, S, name, at, { part = 'all', tint = null, plant = false, lamp = 0, rough = null } = {}) {
  if (!at.length) return []; const T = S.things[name]; if (!T) throw new Error('no such thing: ' + name); const o = new THREE.Object3D(), c = new THREE.Color(), looks = {}, map = S.tex[name], normalMap = site.phone ? null : S.tex[name + '_n'];
  return shape(T, name, part).filter(q => !T.mats[q.m].glass).map(({ m, g }) => {
    const { soft, rough: r, metal } = T.mats[m], look = looks[m] ||= name === 'lantern' && m === 2 ? new THREE.MeshBasicMaterial({ color: new THREE.Color(...(lamp ? [lamp, lamp * .74, lamp * .42] : [.9, .88, .8])) }) : light.dress(new THREE.MeshStandardMaterial({ map, ...(normalMap ? { normalMap } : {}), roughness: rough ?? Math.max(.12, r), metalness: Math.min(metal, .8), ...(soft || plant ? { alphaTest: soft ? .4 : 0, side: THREE.DoubleSide } : {}) }), { name: plant ? 'thing plant' : 'thing', wind: plant ? .03 : 0, leaf: plant });
    const mesh = new THREE.InstancedMesh(g.clone(), look, at.length); at.forEach(([x, y, z, ry = 0, k = 1], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(k); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); if (tint) mesh.setColorAt(i, c.setRGB(...(Array.isArray(tint[0]) ? tint[i % tint.length] : tint))); }); mesh.frustumCulled = false; mesh.name = name; return site.add(mesh);
  });
}
