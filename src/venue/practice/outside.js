// What is outside: the sky, trees and palms, the city, fences, benches and lamp posts.
import * as THREE from 'three';
import { NOISE } from '../../shaders.js';
import { lin } from '../../game/league.js';
import { bar, block, join, picture, tint } from './site.js';
const TAU = Math.PI * 2, FAR = 108; // metres to the sky, which has to be nearer than the camera can see
// top, low: colours overhead and at the horizon. ground: below it. sun: where it is, [x, y, z], and glare its colour. clouds, stars: how many, 0 to 1
export function sky(site, { top, low, ground, sun, glare, power = 1, clouds = 0, cloud = '#ffffff', stars = 0, disc = .9994 }) {
  const c = (h, k = power) => ({ value: new THREE.Vector3(...lin(h).map(x => x * k)) }), m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uTop: c(top), uLow: c(low), uGround: c(ground), uGlare: c(glare, 1), uCloud: c(cloud), uSun: { value: new THREE.Vector3(...sun).normalize() }, uIs: { value: new THREE.Vector3(clouds, stars, disc) }, uT: site.time },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform vec3 uTop,uLow,uGround,uGlare,uCloud,uSun,uIs;uniform float uT;${NOISE}
    float puff(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}
    void main(){vec3 d=normalize(vD);float h=d.y,s=max(dot(d,uSun),0.);vec3 k=mix(uLow,uTop,pow(clamp(h,0.,1.),.52));k=mix(k,uGround,smoothstep(.0,-.05,h));
     if(uIs.x>0.&&h>.01){vec2 p=d.xz/(h+.16)*1.15+uT*.004;float q=puff(p),w=smoothstep(1.-uIs.x*.62,1.12-uIs.x*.45,q+.18)*smoothstep(.01,.16,h);float dense=puff(p+uSun.xz*.10);k=mix(k,uCloud*mix(1.10,.66,smoothstep(.35,.75,dense)),w*.9);}
     if(uIs.y>0.&&h>.03){vec2 p=vec2(atan(d.z,d.x)*60.,h*62.);vec2 i=floor(p);float r=h21(i),l=length(fract(p)-.5-.3*vec2(h21(i+3.)-.5,h21(i+5.)-.5));k+=step(1.-.05*uIs.y,r)*smoothstep(.13,.0,l)*vec3(.9,1.,1.25)*(.4+2.2*h21(i+9.))*smoothstep(.03,.4,h);}
     k+=uGlare*((pow(s,6.)*.10+pow(s,40.)*.22+pow(s,420.)*.8)*(1.-.88*uIs.y)+smoothstep(uIs.z,uIs.z+.0003,s)*7.)*smoothstep(-.06,.02,h);gl_FragColor=vec4(k,1.);}` });
  const o = site.mesh(new THREE.SphereGeometry(FAR, 48, 32), m, false); o.renderOrder = -2; o.frustumCulled = false; return o;
}
// --------------------------------------------------------------- trees
// a spray of leaves, clear around it
const spray = (leaf, R) => picture(256, 256, (c, w) => { for (let i = 0; i < 170; i++) { const a = R() * TAU, r = Math.sqrt(R()) * w * .42, x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r, k = .55 + R() * .6, l = 11 + R() * 11; c.save(); c.translate(x, y); c.rotate(R() * TAU); c.fillStyle = `rgb(${leaf.map(v => Math.min(255, v * k)).join()})`; c.beginPath(); c.ellipse(0, 0, l, l * .42, 0, 0, TAU); c.fill(); c.restore(); } });
// at: [x, z, height] for each. sun: where the light comes from. Crowns are sprays of leaves on a few round clumps, light on the sunny side and dark inside
export function trees(site, at, R, { leaf = [116, 146, 62], bark = '#5b4a3a', sun = [-.5, .75, -.4], light = 1 } = {}) {
  const each = site.phone ? 110 : 260, n = at.length * each, o = new THREE.Object3D(), m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: spray(leaf, R), alphaTest: .42, side: THREE.DoubleSide }), n), S = new THREE.Vector3(...sun).normalize(), v = new THREE.Vector3(), col = new THREE.Color(), trunks = []; let k = 0;
  for (const [x, z, h] of at) {
    const base = h * .34, clumps = Array.from({ length: 7 }, (_, i) => { const a = i * 2.4 + R(), r = i ? h * (.12 + R() * .10) : 0; return [Math.cos(a) * r, h * (i ? .46 + i * .055 : .80), Math.sin(a) * r, h * (.19 + R() * .06)]; }), lean = (R() - .5) * .3;
    trunks.push(bar([x, -.1, z], [x + lean, h * .55, z], h * .022, bark, 9)); for (const [a, y, b] of clumps.slice(1, 5)) trunks.push(bar([x + lean * .7, base, z], [x + a, y, z + b], h * .010, bark, 6));
    for (let i = 0; i < each; i++) {
      const [a, y, b, r] = clumps[i % clumps.length]; v.set(R() - .5, R() - .42, R() - .5).normalize(); const out = r * (.72 + R() * .34), size = h * (.09 + R() * .06); o.position.set(x + a + v.x * out, y + v.y * out * .85, z + b + v.z * out); o.lookAt(o.position.x + v.x + (R() - .5) * 1.8, o.position.y + v.y + (R() - .5) * 1.8, o.position.z + v.z + (R() - .5) * 1.8); o.rotateZ(R() * TAU); o.scale.setScalar(size); o.updateMatrix(); m.setMatrixAt(k, o.matrix);
      const up = (o.position.y - h * .4) / (h * .55), q = (.62 + 1.25 * Math.max(0, v.dot(S)) + .55 * Math.max(0, up)) * (.85 + R() * .3) * light; m.setColorAt(k++, col.setRGB(q * 1.02, q, q * (.80 + R() * .15)));
    }
  }
  m.frustumCulled = false; return [site.add(m), site.solid(trunks, { shadow: false })];
}
// a palm leaf seen flat: a rib down the middle with blades either side
const frond = R => picture(512, 128, (c, w, h) => { c.lineCap = 'round'; for (const e of [-1, 1]) for (let i = 0; i < 46; i++) { const u = i / 46, x = 14 + u * (w - 40), l = h * .47 * Math.sin(Math.min(1, u * 2.6 + .22) * Math.PI / 2) * (1 - u * u * .72), k = .65 + R() * .5; c.strokeStyle = `rgb(${92 * k},${128 * k},${52 * k})`; c.lineWidth = 6.5 - u * 2.5; c.beginPath(); c.moveTo(x, h / 2); c.quadraticCurveTo(x + 18, h / 2 + e * l * .5, x + 44 * (1 - u * .4), h / 2 + e * l); c.stroke(); } c.strokeStyle = '#8b9a4e'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w - 14, h / 2); c.stroke(); });
export function palms(site, at, R, { light = 1, warm = [1, 1, 1] } = {}) {
  const leaves = [], trunks = []; for (const [x, z, h] of at) {
    const bend = .8 + R() * 1.6, way = R() * TAU, spot = u => [x + Math.cos(way) * bend * u * u, h * u, z + Math.sin(way) * bend * u * u], n = 9; for (let i = 0; i < n; i++) trunks.push(bar(spot(i / n), spot((i + 1.06) / n), .19 - .008 * i, i % 2 ? '#8a745a' : '#7a654d', 10)); const [tx, ty, tz] = spot(1);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.39996 + R() * .4, rise = .95 - i * .095, l = 2.5 + R() * .7, g = new THREE.PlaneGeometry(l, .95, 9, 2), P = g.attributes.position, U = g.attributes.uv; for (let v = 0; v < P.count; v++) { const u = U.getX(v), s = P.getY(v), d = l * u * (1 - .12 * u), y = Math.sin(rise) * d - (1.05 + .3 * R() * 0 + .5 * (1 - rise)) * u * u * l * .42 - Math.abs(s) * .34, f = Math.cos(rise) * d + .05; P.setXYZ(v, tx + Math.cos(a) * f - Math.sin(a) * s, ty + y, tz + Math.sin(a) * f + Math.cos(a) * s); }
      const k = (.55 + .45 * Math.max(0, rise)) * (.85 + R() * .3) * light; leaves.push(tint(g, warm.map(c => c * k)));
    }
    for (let i = 0; i < 5; i++) trunks.push(tint(new THREE.SphereGeometry(.13, 10, 8).translate(tx + Math.cos(i * 1.3) * .2, ty - .16, tz + Math.sin(i * 1.3) * .2), '#6b5a2e'));
  }
  return [site.mesh(join(leaves), new THREE.MeshBasicMaterial({ map: frond(R), vertexColors: true, alphaTest: .35, side: THREE.DoubleSide }), false), site.solid(trunks, { shadow: false })];
}
// --------------------------------------------------------------- the city
// Blocks with rows of windows. list: [x, z, width, depth, top, base, kind], where kind picks a front, a strip of the picture four windows wide. cell: the size of a window and the wall round it. fog: what far ones fade into, and from how many metres on
export function city(site, list, front, { fog, from = 30, to = 110, light = 1, side = [.8, 1, .62, .9], cell = [3, 3] } = {}) {
  const f = lin(fog), shapes = []; for (const [x, z, w, d, top, base, kind = 0] of list) {
    const h = top - base, far = Math.min(1, Math.max(0, (Math.hypot(x, z) - from) / (to - from))) * .85, g = new THREE.BoxGeometry(w, h, d).translate(x, base + h / 2, z), U = g.attributes.uv, N = g.attributes.normal, c = new Float32Array(U.count * 3);
    for (let i = 0; i < U.count; i++) { const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), long = Math.abs(nx) > .5 ? d : w, k = light * (1 - far) * (ny > .5 ? .9 : nx > .5 ? side[0] : nx < -.5 ? side[1] : nz > .5 ? side[2] : side[3]); if (Math.abs(ny) > .5) U.setXY(i, (kind + .004) / 4, .004); else U.setXY(i, (kind + .5 + (U.getX(i) - .5) * Math.min(.96, Math.max(1, Math.round(long / cell[0])) / 8)) / 4, U.getY(i) * Math.round(h / cell[1]) / 16); c.set([k, k, k], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.userData.far = far; shapes.push(g);
  }
  const fars = new Float32Array(shapes.reduce((a, g) => a + g.attributes.position.count, 0)); let at = 0; for (const g of shapes) { const n = g.attributes.position.count; fars.fill(g.userData.far, at, at + n); at += n; } const g = join(shapes); g.setAttribute('aFar', new THREE.BufferAttribute(fars, 1));
  const m = new THREE.MeshBasicMaterial({ map: front, vertexColors: true }); m.onBeforeCompile = s => { s.uniforms.uFog = { value: new THREE.Vector3(...f) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFar;varying float vFar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFar=aFar;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFar;uniform vec3 uFog;').replace('#include <opaque_fragment>', 'outgoingLight+=uFog*vFar;\n#include <opaque_fragment>'); }; return site.mesh(g, m, false);
}
// Four fronts next to each other, 8 windows across and 16 floors up. walls: their colours. on: how many windows are lit, and how warm
export const fronts = (R, walls, { on = 0, glass = '#5f7f95', trim = 'rgba(255,255,255,.16)', brick = false } = {}) => picture(2048, 1024, (c, w, h) => {
  const W = w / 4, cw = W / 8, ch = h / 16; walls.forEach((hex, k) => {
    c.fillStyle = hex; c.fillRect(k * W, 0, W, h); if (brick && k < 3) for (let y = 0; y < h; y += 8) for (let x = (y / 8 % 2) * -9; x < W; x += 18) { c.fillStyle = R() < .5 ? `rgba(0,0,0,${R() * .16})` : `rgba(255,240,220,${R() * .10})`; if (x >= 0 && x < W - 17) c.fillRect(k * W + x, y, 17, 7); }
    for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) { const x = k * W + i * cw + cw * (k === 3 ? .08 : .24), y = j * ch + ch * .2, a = cw * (k === 3 ? .84 : .52), b = ch * .62, lit = R() < on; const dim = .35 + R() * .65; c.fillStyle = lit ? `rgb(${[[255, 206, 128], [255, 226, 176], [255, 190, 110], [214, 228, 255]][Math.floor(R() * R() * 4)].map(v => Math.round(v * dim)).join()})` : glass; c.fillRect(x, y, a, b); if (!lit) { c.fillStyle = `rgba(255,255,255,${R() * .16})`; c.fillRect(x, y, a, b * (.3 + R() * .5)); } c.fillStyle = trim; c.fillRect(x - 3, y + b, a + 6, 4); if (k !== 3) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + a / 2 - 1.5, y, 3, b); c.fillRect(x, y, a, 4); } }
  });
}, true);
// --------------------------------------------------------------- beside the court
const links = () => picture(128, 128, (c, w) => { c.strokeStyle = '#fff'; c.lineWidth = 6.5; c.lineCap = 'square'; for (const [a, b] of [[0, 1], [1, 0]]) for (const o of [-1, 0, 1]) { c.beginPath(); c.moveTo(-8 + o * w, a ? w + 8 : -8); c.lineTo(w + 8 + o * w, b ? w + 8 : -8); c.stroke(); } }, true);
// Chain-link all round, X and Z from the middle and high metres tall. It is seen from inside only, so the camera can stand behind it. gaps: [side, from, to] along it is left open, with side one of 'x+', 'x-', 'z+', 'z-'
export function fence(site, X, Z, high, { hex = '#b7bdc0', steel = '#7d8589', sides = ['x+', 'x-', 'z+', 'z-'], power = 1, mesh = .85 } = {}) {
  const map = links(), m = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(...lin(hex).map(v => v * power)), transparent: true, opacity: mesh, depthWrite: false }); for (const s of sides) {
    const e = s[1] === '+' ? 1 : -1, end = s[0] === 'z', long = 2 * (end ? X : Z), g = new THREE.PlaneGeometry(long, high), U = g.attributes.uv; for (let i = 0; i < 4; i++) U.setXY(i, U.getX(i) * long / .11, U.getY(i) * high / .11); const o = site.mesh(g, m, false); o.position.set(end ? 0 : e * X, high / 2, end ? e * Z : 0); o.rotation.y = end ? (e > 0 ? Math.PI : 0) : -e * Math.PI / 2; o.renderOrder = 2;
    const l = [], at = (u, y) => end ? [u, y, e * (Z + .05)] : [e * (X + .05), y, u], n = Math.round(long / 3); for (let i = 0; i <= n; i++) l.push(bar(at(-long / 2 + i * long / n, 0), at(-long / 2 + i * long / n, high + .05), .036, steel)); for (const y of [.06, high / 2, high]) l.push(bar(at(-long / 2, y), at(long / 2, y), .024, steel)); site.hide(site.solid(l, { rough: .5, metal: .4, shadow: false }), s[0], e, (end ? Z : X) - .2);
  }
}
// slats on two feet. ry: which way it faces, 0 for +z
export function bench(x, z, ry, wood = '#8f6237', iron = '#2c3033') { const l = [], put = g => { g.rotateY(ry); g.translate(x, 0, z); l.push(g); }; for (let i = 0; i < 3; i++) put(block(1.8, .04, .12, 0, .45, -.14 + i * .14, wood)); for (let i = 0; i < 2; i++) put(block(1.8, .11, .035, 0, .66 + i * .16, -.27 - i * .03, wood)); for (const e of [-.75, .75]) { put(block(.06, .44, .36, e, .22, 0, iron)); put(block(.05, .5, .04, e, .68, -.25, iron)); } return l; }
// a tall post with lamps on it that look at the court. Returns its shapes and where the lamps shine: [x, y, z]
export function floodlight(x, z, high, steel = '#4a5055') { const l = [bar([x, 0, z], [x, high, z], .11, steel, 12)], at = [], e = -Math.sign(x), f = -Math.sign(z); l.push(bar([x - .9, high, z], [x + .9, high, z], .05, steel)); for (const d of [-.62, 0, .62]) { l.push(block(.5, .34, .2, x + d, high + .12, z + f * .1, '#23272a')); at.push([x + d + e * .02, high + .12, z + f * .215]); } return [l, at]; }
