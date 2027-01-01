// One basket: rim, glass, shot clock, net, and the padded steel it all hangs from. Everything is built in code.
import * as THREE from 'three';
import { canvas, ctex } from '../art/canvas.js';
import { logo } from '../art/logos.js';
import { lum, lin } from '../game/league.js';
import { CT } from '../game/court.js';
import { HOOKS } from '../render/net.js';
import { enamel as finish, prints } from './enamel.js';
import { clamp, dice, sm } from '../math.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), AHEAD = V(0, 0, 1);

// --------------------------------------------------------------- shapes
// A box with rounded edges. Its texture coordinates are in metres, so a grain is the same size on every part.
export function slab(w, h, d, r = .01, s = 2) {
  const n = 2 * s + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, p = V(), q = V(), size = V(w, h, d); r = Math.min(r, w / 2, h / 2, d / 2);
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i); const side = Math.abs(N.getX(i)) > .5 ? 0 : Math.abs(N.getY(i)) > .5 ? 1 : 2;
    for (const k of ['x', 'y', 'z']) q[k] = p[k] - Math.sign(p[k]) * .5 / n; q.normalize(); for (const k of ['x', 'y', 'z']) p[k] = Math.sign(p[k]) * (size[k] / 2 - r) + q[k] * r;
    P.setXYZ(i, p.x, p.y, p.z); N.setXYZ(i, q.x, q.y, q.z); U.setXY(i, side ? p.x : p.z, side === 1 ? p.z : p.y);
  }
  return g;
}
// anything drawn along z, laid between two points
const along = (g, a, b) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(AHEAD, b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
// a square tube that keeps its sides upright
export function beam(a, b, w, h, r = .008) { const d = b.clone().sub(a), g = slab(w, h, d.length(), r, 1); g.rotateX(-Math.atan2(d.y, Math.hypot(d.x, d.z))); g.rotateY(Math.atan2(d.x, d.z)); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
export const rod = (a, b, r, n = 14) => along(new THREE.CylinderGeometry(r, r, a.distanceTo(b), n).rotateX(Math.PI / 2), a, b);
export const hose = (pts, r, n = 40, k = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, k);
const bolt = (p, dir, r = .009, h = .008) => along(new THREE.CylinderGeometry(r, r, h, 6).rotateX(Math.PI / 2), p.clone().addScaledVector(dir, -h / 2), p.clone().addScaledVector(dir, h / 2));

// Collects shapes by material, so that a basket of a few hundred parts takes about one draw call for each material.
export class Parts {
  constructor() { this.by = new Map(); }
  add(m, g, x = 0, y = 0, z = 0) { if (x || y || z) g.translate(x, y, z); if (!this.by.has(m)) this.by.set(m, []); this.by.get(m).push(g); return g; }
  into(group, behind = false) {
    for (const [m, list] of this.by) {
      const P = [], N = [], U = [], C = [], I = []; for (const g of list) {
        const at = P.length / 3, p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv.array; for (const v of p) P.push(v); for (const v of n) N.push(v); for (const v of u) U.push(v); if (g.index) for (const i of g.index.array) I.push(at + i); else for (let i = 0; i < p.length / 3; i++) I.push(at + i);
        for (let i = 0; i < p.length; i += 3) { const k = (.5 + .5 * clamp(p[i + 1] / .8, 0, 1)) * (.8 + .2 * clamp(n[i + 1] + 1, 0, 1)); C.push(k, k, k); } g.dispose(); // less light reaches the floor and the undersides
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (m.vertexColors) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
      const o = new THREE.Mesh(g, m); o.castShadow = !m.transparent && !m.isMeshBasicMaterial; o.receiveShadow = !m.isMeshBasicMaterial; if (behind) o.userData.behind = true; group.add(o);
    }
  }
}

// --------------------------------------------------------------- surfaces
// vinyl: a leather-like grain, as a normal map that repeats every 12 cm
let vinyl;
function grain() {
  if (vinyl) return vinyl; const S = 256, K = 26, R = dice(77), px = Array.from({ length: K * K }, () => [R(), R()]), H = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * K, v = y / S * K, a = Math.floor(u), b = Math.floor(v); let d1 = 9, d2 = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = px[(b + j + K) % K * K + (a + i + K) % K], d = Math.hypot(a + i + q[0] - u, b + j + q[1] - v); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } H[y * S + x] = Math.min(1, (d2 - d1) * 2.6); }
  const D = new Uint8Array(S * S * 4), at = (x, y) => H[(y + S) % S * S + (x + S) % S]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const n = V((at(x - 1, y) - at(x + 1, y)) * .55, (at(x, y - 1) - at(x, y + 1)) * .55, 1).normalize(), o = (y * S + x) * 4; D[o] = n.x * 127 + 128; D[o + 1] = n.y * 127 + 128; D[o + 2] = n.z * 127 + 128; D[o + 3] = 255; }
  vinyl = new THREE.DataTexture(D, S, S); vinyl.wrapS = vinyl.wrapT = THREE.RepeatWrapping; vinyl.repeat.set(8.3, 8.3); vinyl.magFilter = THREE.LinearFilter; vinyl.minFilter = THREE.LinearMipmapLinearFilter; vinyl.generateMipmaps = true; vinyl.anisotropy = 8; vinyl.keep = true; vinyl.needsUpdate = true; return vinyl;
}
// Glass that has been wiped and hit by a few thousand balls. Brighter is hazier and duller; v runs up the board.
let smears;
function haze() {
  if (smears) return smears; const R = dice(41);
  smears = new THREE.CanvasTexture(canvas(1024, 600, (g, w, h) => {
    g.fillStyle = 'rgb(44,44,44)'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
    for (let i = 0; i < 70; i++) { const x = R() * w, y = R() * h, r = 90 + R() * 260, a = R() * 6; g.strokeStyle = `rgba(255,255,255,${.008 + R() * .014})`; g.lineWidth = 10 + R() * 34; g.beginPath(); g.arc(x, y, r, a, a + .5 + R()); g.stroke(); }
    for (let i = 0; i < 34; i++) { const x = w / 2 + (R() + R() - 1) * w * .30, y = h * .58 + (R() + R() - 1) * h * .36, r = 22 + R() * 16, q = g.createRadialGradient(x, y, r * .2, x, y, r); q.addColorStop(0, `rgba(255,255,255,${.02 + R() * .035})`); q.addColorStop(.8, `rgba(255,255,255,${.015 + R() * .03})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    for (const [x0, y0, x1, y1] of [[0, 0, 0, 60], [0, h, 0, h - 90], [0, 0, 50, 0], [w, 0, w - 50, 0]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    prints(g, w, h);
  })); smears.anisotropy = 8; smears.keep = true; return smears;
}
// Clear where nothing is reflected and bright where something is; ordinary transparency would fade the reflections too.
export function glassy() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xbfdcd6, roughness: .62, roughnessMap: haze(), alphaMap: haze(), opacity: .30, ior: 1.52, transparent: true, premultipliedAlpha: true, depthWrite: false });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
    float grazing=pow(1.-saturate(dot(normal,geometryViewDir)),4.);
    float edge=min(min(vAlphaMapUv.x,1.-vAlphaMapUv.x)*1.83,min(vAlphaMapUv.y,1.-vAlphaMapUv.y)*1.067);
    float bevel=1.-smoothstep(.002,.016,edge);
    float cover=clamp(diffuseColor.a+.16*grazing+.16*bevel,0.,.48);
    vec3 pane=mix(totalDiffuse,vec3(.052,.155,.126),.76*bevel);
    gl_FragColor=vec4(pane*cover+totalSpecular*(1.3+.44*grazing),cover);
  `).replace('#include <premultiplied_alpha_fragment>', ''); }; return m;
}
// Everything printed on the padding and the steel, on one sheet 1024 px wide. Each place is [x, y, w, h], with room between
// them so that they don't run together when they are drawn small.
const ART = { city: [0, 0, 1024, 224], nick: [0, 224, 512, 160], mark: [0, 384, 512, 512], plate: [528, 396, 280, 112], warn: [832, 396, 192, 192], glass: [584, 776, 320, 64], weight: [528, 592, 256, 128] };
function printed(team, ink) {
  const font = `"${team.kit.font}", Anton, Impact, sans-serif`, small = '"Saira Extra Condensed", Anton, sans-serif';
  return ctex(canvas(1024, 896, g => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; const say = ([x, y, w, h], t, f, c, k = .94, dy = 0) => { g.fillStyle = c; g.font = f; g.fillText(t, x + w / 2, y + h / 2 + dy, w * k); };
    say(ART.city, team.city.toUpperCase(), `176px ${font}`, ink, .96, 10); say(ART.nick, team.nick.toUpperCase(), `132px ${font}`, ink, .96, 8); logo(g, team, 256, 640, 440);
    let [x, y, w, h] = ART.plate; g.fillStyle = '#c9ccce'; g.fillRect(x, y, w, h); g.fillStyle = '#15181b'; g.fillRect(x + 5, y + 5, w - 10, h - 10); say(ART.plate, 'OPEN COURT', `700 66px ${small}`, '#e9ebec', .84, -14); say(ART.plate, 'PORTABLE BACKSTOP  OC-10', `600 24px ${small}`, '#9aa2a7', .84, 34);
    [x, y, w, h] = ART.warn; g.fillStyle = '#f2b90f'; g.fillRect(x, y, w, h); g.fillStyle = '#111'; g.fillRect(x + 8, y + 8, w - 16, 48); say([x, y, w, 64], 'WARNING', `700 40px ${small}`, '#f2b90f'); g.beginPath(); g.moveTo(x + 52, y + 76); g.lineTo(x + 88, y + 136); g.lineTo(x + 16, y + 136); g.fill(); say([x + 16, y + 84, 72, 52], '!', `700 44px ${small}`, '#f2b90f'); g.fillStyle = '#222'; for (let i = 0; i < 4; i++) g.fillRect(x + 100, y + 80 + i * 16, 76 - i % 2 * 18, 6); for (let i = 0; i < 2; i++) g.fillRect(x + 16, y + 150 + i * 14, 160 - i * 50, 6);
    say(ART.glass, 'OPEN COURT', `700 58px ${small}`, '#f4f4f1', .94, 4); say(ART.weight, '100 KG', `700 84px ${small}`, '#aab0b4', .9, 6);
  }));
}
// a printed panel facing the court, then turned: ry about the upright, rz in its own plane
function panel([x, y, w, h], width, height, ry = 0, rz = 0) { const g = new THREE.PlaneGeometry(width, height), U = g.attributes.uv; for (let i = 0; i < 4; i++) U.setXY(i, (x + U.getX(i) * w) / 1024, 1 - (y + (1 - U.getY(i)) * h) / 896); if (rz) g.rotateZ(rz); return g.rotateY(Math.PI + ry); }

// --------------------------------------------------------------- the shot clock's display
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' }, DW = 512, DH = 256;
// seven-segment figures h pixels tall, centred on (x, y); the segments that are off can just be seen
function figures(g, text, x, y, h, on, off) {
  const w = h * .54, t = h * .135, gap = h * .17, wide = c => /\d/.test(c) ? w : t; let X = x - ([...text].reduce((s, c) => s + wide(c) + gap, 0) - gap) / 2; const T = y - h / 2, bar = (ax, ay, bx, by) => { const ux = Math.sign(bx - ax), uy = Math.sign(by - ay), e = t * .56, k = t / 2, q = 1.5; g.beginPath(); [[ax + ux * q, ay + uy * q], [ax + ux * e + uy * k, ay + uy * e + ux * k], [bx - ux * e + uy * k, by - uy * e + ux * k], [bx - ux * q, by - uy * q], [bx - ux * e - uy * k, by - uy * e - ux * k], [ax + ux * e - uy * k, ay + uy * e - ux * k]].forEach(p => g.lineTo(...p)); g.fill(); };
  for (const c of text) {
    if (/\d/.test(c)) { const l = X + t / 2, r = X + w - t / 2, a = T + t / 2, m = T + h / 2, b = T + h - t / 2, S = { a: [l, a, r, a], b: [r, a, r, m], c: [r, m, r, b], d: [l, b, r, b], e: [l, m, l, b], f: [l, a, l, m], g: [l, m, r, m] }; for (const k in S) { g.fillStyle = SEG[c].includes(k) ? on : off; bar(...S[k]); } }
    else { g.fillStyle = on; for (const d of c === ':' ? [.3, .7] : [.93]) g.fillRect(X, T + h * d - t / 2, t, t); }
    X += wide(c) + gap;
  }
}
function drawClock(g, shot, time) {
  g.fillStyle = '#050505'; g.fillRect(0, 0, DW, DH); figures(g, shot, DW / 2, 96, 142, '#ff2a10', '#1c0503'); if (/\d/.test(time)) figures(g, time, DW / 2, 216, 52, '#ffb012', '#1a1002'); else { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffb012'; g.font = '700 66px "Saira Extra Condensed", Anton, sans-serif'; g.fillText(time, DW / 2, 218); }
  g.fillStyle = 'rgba(0,0,0,.42)'; for (let i = 0; i < DW; i += 6) g.fillRect(i, 0, 1.6, DH); for (let i = 0; i < DH; i += 6) g.fillRect(0, i, DW, 1.6); // the gaps between the lamps
}

// --------------------------------------------------------------- the rim
// The mount stays on the glass. Everything else turns about the pin along
// the x axis, including the ties at the top of the recorded net.
export function buildRim(hoop, front, rimZ, enamel, iron) {
  const pivot = .36, height = 3, gauge = .009, radius = CT.R + gauge;
  const both = fn => { fn(-1); fn(1); };
  const fixed = (m, g, x = 0, y = 0, z = 0) => front.add(m, g, x, y, rimZ + z);
  const ring = new Parts(), rg = new THREE.Group();
  rg.name = 'rim';
  rg.position.set(0, height, rimZ + pivot);
  const add = (m, g, x = 0, y = 0, z = 0) => ring.add(m, g, x, y - height, z - pivot);

  // The spring cover slopes back from the rim to a short foot above the
  // pad. Draw its side profile in (z, y), then extrude across the board.
  fixed(enamel, slab(.194, .134, .013, .005), 0, 2.990, .373);
  const cover = new THREE.Shape();
  cover.moveTo(.268, 3.000);
  cover.lineTo(.319, 2.934);
  cover.lineTo(.365, 2.934);
  cover.lineTo(.365, 3.015);
  cover.lineTo(.306, 3.015);
  cover.closePath();
  const housing = new THREE.ExtrudeGeometry(cover, { depth: .156, bevelSize: .005, bevelThickness: .005, bevelSegments: 3 });
  fixed(enamel, housing.rotateY(-Math.PI / 2), .078);
  // The upper lip follows the plate so the fixed cover stays below the
  // top surface even at the full breakaway angle.
  const lip = new THREE.Shape();
  lip.moveTo(.252, 3.018);
  lip.lineTo(.267, 2.999);
  lip.lineTo(.318, 3.018);
  lip.closePath();
  add(enamel, new THREE.ExtrudeGeometry(lip, { depth: .164, bevelSize: .002, bevelThickness: .002, bevelSegments: 2 }).rotateY(-Math.PI / 2), .082);
  both(s => {
    fixed(enamel, rod(V(s * .080, height, pivot), V(s * .087, height, pivot), .013, 20));
    fixed(iron, bolt(V(s * .087, height, pivot), V(s, 0, 0), .006, .002));
  });

  // Keep the playing surface and the dunker's grip on the same circle.
  const tube = new THREE.TorusGeometry(radius, gauge, 20, 128).rotateX(Math.PI / 2);
  const uv = tube.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + 2);
  add(enamel, tube, 0, CT.RIM);
  netTies(add, enamel, iron);

  // The broad breakaway plate flares into the rear arc of the rim.
  // Its inner edge sits outside the cable so the ties can hang freely.
  const top = new THREE.Shape(), arc = 1.44, inner = .241, outer = .245;
  top.moveTo(-.086, .363);
  top.lineTo(.086, .363);
  top.lineTo(.086, .27);
  top.quadraticCurveTo(.087, .246, .124, .22);
  top.bezierCurveTo(.193, .174, .234, .118, outer * Math.sin(arc), outer * Math.cos(arc));
  top.absarc(0, 0, inner, Math.PI / 2 - arc, Math.PI / 2 + arc);
  top.lineTo(-outer * Math.sin(arc), outer * Math.cos(arc));
  top.bezierCurveTo(-.234, .118, -.193, .174, -.124, .22);
  top.quadraticCurveTo(-.087, .246, -.086, .27);
  top.closePath();
  const slot = new THREE.Path();
  slot.absarc(-.014, .285, .01, Math.PI / 2, 3 * Math.PI / 2);
  slot.absarc(.014, .285, .01, -Math.PI / 2, Math.PI / 2);
  top.holes.push(slot);
  const plate = new THREE.ExtrudeGeometry(top, { depth: .036, bevelSize: .001, bevelThickness: .001, bevelSegments: 2, curveSegments: 16 });
  // Taper the reinforcement into the round tube on each side. In the
  // extrusion's coordinates y runs towards the glass and z downwards.
  const p = plate.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = sm(.03, .214, p.getY(i));
    p.setZ(i, .005 + (p.getZ(i) - .005) * (.12 + .88 * t));
  }
  plate.computeVertexNormals();
  add(enamel, plate.rotateX(Math.PI / 2), 0, CT.RIM + .005);
  add(iron, slab(.064, .006, .035, .002, 1), 0, 3.039, .285);
  add(iron, bolt(V(0, 3.043, .285), UP, .008, .004));
  ring.into(rg);
  hoop.add(rg);
}

// A cable runs through an interrupted sleeve welded under the ring.
// In each gap a loop wraps round the cable and meets the two free cords.
function netTies(add, enamel, iron) {
  const step = 2 * Math.PI / HOOKS, gap = .035, r = .235, y = 3.036;
  const anchor = .225171; // radius of the first row in game.json

  const cotton = new THREE.MeshStandardMaterial({ color: 0xf5f5f2, roughness: .95 });
  const sleeve = new THREE.TorusGeometry(r, .0052, 8, 10, step - 2 * gap).rotateX(Math.PI / 2);
  const wire = rod(V(r, y, -.01), V(r, y, .01), .002, 8);
  const tie = hose([
    V(anchor, y, -.002), V(r, y + .004, -.002), V(r + .005, y, 0),
    V(r, y - .005, .002), V(anchor, y, .002)
  ], .003, 12, 7);
  for (let i = 0; i < HOOKS; i++) {
    const a = i * step;
    add(enamel, sleeve.clone().rotateY(a - gap), 0, y);
    add(iron, wire.clone().rotateY(a));
    add(cotton, tie.clone().rotateY(a));
  }
}
// what a rim is painted with, and the steel in it
export const rimPaint = () => [finish(), new THREE.MeshStandardMaterial({ color: 0x6b747b, roughness: .45, metalness: .6, vertexColors: true })];

// --------------------------------------------------------------- the basket
// paint: the club's court colour, for the padding. accent: its trim. Returns the basket at the +z end and clock(shot, time).
// Parts marked userData.behind stand between the glass and the crowd, and are hidden when the camera looks down from above back there.
export function buildHoop(team, rimZ, paint, accent) {
  const hoop = new THREE.Group(), std = (color, roughness, metalness = 0, o) => new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors: true, ...o }), dye = (c, k) => new THREE.Color(...lin(c).map(x => x * k + .004)), soft = { normalMap: grain(), normalScale: new THREE.Vector2(.5, .5) }, dark = lum(paint) > .36;
  const pad = std(dye(paint, .66), .5, 0, soft), trim = std(dye(accent, .7), .5, 0, soft), steel = std(0x4a5259, .38, .55), black = std(0x0b0c0d, .62), chrome = std(0xc3c9cd, .2, 1), alloy = std(0x9da4a8, .34, .85);
  const [enamel, iron] = rimPaint(), white = std(0xf0f0ee, .5, 0, { vertexColors: false, side: THREE.DoubleSide }), glass = glassy(), lamp = new THREE.MeshBasicMaterial();
  const art = new THREE.MeshStandardMaterial({ map: printed(team, dark ? '#111111' : '#f4f4f1'), roughness: .5, transparent: true, alphaTest: .15, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const face = canvas(DW, DH, () => { }), lit = ctex(face), screen = new THREE.MeshBasicMaterial({ map: lit, color: new THREE.Color(3.2, 3.2, 3.2) });
  const Z = rimZ + .381, front = new Parts(), rear = new Parts(), F = front.add.bind(front), B = rear.add.bind(rear), P = (x, y, z) => V(x, y, Z + z), both = fn => { fn(-1); fn(1); };
  const W = 1.83, H = 1.067, y0 = 2.9, yc = y0 + H / 2, y1 = y0 + H;

  // ---- the board: glass in an alloy frame, painted lines on its face, and a strip of lamps round the edge
  { const g = new THREE.Mesh(new THREE.BoxGeometry(W, H, .013), glass); g.position.set(0, yc, Z + .0085); hoop.add(g); }
  const outline = (w, h, y, t) => { for (const s of [-1, 1]) { F(white, new THREE.PlaneGeometry(w, t), 0, y + s * (h - t) / 2, Z - .001); F(white, new THREE.PlaneGeometry(t, h - 2 * t), s * (w - t) / 2, y, Z - .001); } }; outline(W - .034, H - .034, yc, .05); outline(.61, .457, 3.048 + .457 / 2, .05);
  both(s => { F(alloy, slab(.016, H + .032, .05, .004, 1), s * (W / 2 + .008), yc, Z + .021); F(alloy, slab(W, .016, .05, .004, 1), 0, yc + s * (H / 2 + .008), Z + .021); F(lamp, new THREE.BoxGeometry(.013, H - .008, .008), s * (W / 2 - .0085), yc, Z + .003); });
  F(lamp, new THREE.BoxGeometry(W - .03, .013, .008), 0, y1 - .0085, Z + .003);
  F(art, panel(ART.glass, .20, .04), .70, y0 + .105, Z - .002);

  buildRim(hoop, front, rimZ, enamel, iron);

  // ---- padding along the bottom edge and up the corners
  for (const [a, b] of [[-.952, -.462], [-.460, -.001], [.001, .460], [.462, .952]]) B(pad, slab(b - a, .072, .086, .024), (a + b) / 2, 2.884, Z + .012); both(s => B(pad, slab(.058, .30, .086, .022), s * .931, 3.066, Z + .012));

  // ---- the steel behind the glass
  both(s => { B(steel, slab(.045, H, .045, .006, 1), s * .335, yc, Z + .062); B(steel, beam(P(s * .335, 3.52, .066), P(s * .90, 3.90, .040), .030, .030)); B(steel, beam(P(s * .335, 3.36, .066), P(s * .90, 2.96, .040), .030, .030)); for (const y of [2.94, 3.93]) B(chrome, bolt(P(s * .335, y, .088), V(0, 0, 1), .011, .010)); });
  for (const y of [2.945, 3.545]) B(steel, slab(.67, .045, .045, .006, 1), 0, y, Z + .062); B(steel, slab(.30, .28, .018, .004, 1), 0, 3.02, Z + .036);
  both(s => { B(steel, slab(.016, .56, .13, .006, 1), s * .150, 3.26, Z + .125); for (const y of [3.06, 3.44]) { B(chrome, rod(P(s * .137, y, .15), P(s * .170, y, .15), .019)); B(iron, rod(P(s * .158, y, .15), P(s * .163, y, .15), .032, 20)); } }); B(steel, slab(.30, .05, .05, .006, 1), 0, 3.26, Z + .10);

  // ---- the arms: one deep box below and a pair of tubes above, which keep the board upright as they swing
  const lo0 = P(0, 3.06, .15), lo1 = P(0, 1.90, 2.72), hi0 = P(0, 3.44, .15), hi1 = P(0, 2.36, 2.72), on = (a, b, t, x = 0, y = 0) => a.clone().lerp(b, t).add(V(x, y, 0));
  B(steel, beam(lo0, lo1, .15, .19, .016)); B(pad, beam(on(lo0, lo1, .60, 0, -.012), on(lo0, lo1, .965, 0, -.012), .225, .265, .035)); for (const t of [.60, .965]) B(trim, beam(on(lo0, lo1, t - .008, 0, -.012), on(lo0, lo1, t + .008, 0, -.012), .231, .271, .036)); both(s => B(steel, beam(on(hi0, hi1, 0, s * .115), on(hi0, hi1, 1, s * .115), .055, .08, .010)));
  for (const t of [.2, .5, .8]) B(steel, beam(on(hi0, hi1, t, -.115), on(hi0, hi1, t, .115), .04, .05)); both(s => { B(iron, slab(.004, .11, .30, .002, 1).rotateX(.42), s * .0765, 2.985, Z + .31); for (let i = 0; i < 3; i++) B(chrome, bolt(on(lo0, lo1, .035 + i * .035, s * .081), V(s, 0, 0), .009, .007)); });
  both(s => B(art, panel(ART.plate, .30, .12, -s * Math.PI / 2).rotateX(.424), s * .0765, on(lo0, lo1, .30).y, on(lo0, lo1, .30).z));

  // ---- the lift: two rams from the base to the arm
  both(s => { const a = P(s * .155, .74, 3.72), b = P(s * .155, 2.12, 2.93), m = on(a, b, .62); B(black, rod(a, m, .042, 20)); B(iron, rod(on(a, b, .60), on(a, b, .64), .050, 20)); B(chrome, rod(m, b, .021, 16)); B(iron, rod(on(a, b, 0, -.05), on(a, b, 0, .05), .036, 16)); B(iron, rod(on(a, b, 1, -.05), on(a, b, 1, .05), .034, 16)); });

  // ---- the mast, padded in front and at the sides, with the arms pinned through its top
  both(s => { B(steel, slab(.055, 2.02, .20, .010, 1), s * .165, 1.55, Z + 2.80); B(steel, slab(.014, .74, .34, .010, 1), s * .200, 2.13, Z + 2.80); for (const y of [1.90, 2.36]) { B(chrome, rod(P(s * .19, y, 2.72), P(s * .226, y, 2.72), .022, 18)); B(iron, rod(P(s * .207, y, 2.72), P(s * .214, y, 2.72), .042, 24)); } for (const [y, z] of [[1.84, 2.92], [2.12, 2.92], [2.42, 2.92]]) B(chrome, bolt(P(s * .210, y, z), V(s, 0, 0), .012, .010)); });
  B(steel, slab(.36, .06, .20, .008, 1), 0, 2.545, Z + 2.80); B(steel, slab(.33, .05, .12, .008, 1), 0, 1.1, Z + 2.86);
  for (const [y, h] of [[.985, .60], [1.505, .42]]) { B(pad, slab(.56, h, .13, .042, 3), 0, y, Z + 2.605); both(s => B(pad, slab(.115, h, .36, .036), s * .275, y, Z + 2.815)); } B(trim, slab(.545, .022, .118, .010, 1), 0, 1.290, Z + 2.605); both(s => { B(trim, slab(.100, .022, .34, .010, 1), s * .275, 1.290, Z + 2.815); });
  B(art, panel(ART.mark, .38, .38), 0, 1.505, Z + 2.538); B(art, panel(ART.nick, .44, .1375), 0, 1.0, Z + 2.538);

  // ---- the base: a steel sledge on wheels inside a skirt of pads, with its ballast on the back
  B(steel, slab(1.00, .09, 1.80, .010, 1), 0, .125, Z + 3.22); B(steel, slab(.98, .46, 1.68, .012, 1), 0, .37, Z + 3.22); both(s => { for (const z of [2.52, 3.94]) { B(black, rod(P(s * .40, .055, z), P(s * .47, .055, z), .055, 20)); B(alloy, rod(P(s * .465, .055, z), P(s * .473, .055, z), .026, 16)); } });
  B(pad, slab(1.18, .60, .15, .045, 3), 0, .345, Z + 2.327); B(trim, slab(1.166, .035, .138, .012, 1), 0, .040, Z + 2.327); both(s => { for (let i = 0; i < 2; i++) B(pad, slab(.12, .60, .855, .038, 3), s * .53, .345, Z + 2.835 + i * .862); B(trim, slab(.108, .035, 1.70, .012, 1), s * .53, .040, Z + 3.266); });
  { const g = slab(.93, .10, .42, .040, 3); g.rotateX(-.30); B(pad, g, 0, .665, Z + 2.42); } both(s => B(pad, slab(.115, .10, .72, .036), s * .400, .652, Z + 2.86)); // over the front edge and beside the mast
  B(iron, slab(.80, .012, 1.04, .003, 1), 0, .606, Z + 3.52); for (let i = 0; i < 4; i++) B(i % 2 ? steel : iron, slab(.78, .046, .36, .008, 1), 0, .640 + i * .049, Z + 3.93); both(s => { B(chrome, rod(P(s * .30, .60, 3.93), P(s * .30, .872, 3.93), .012, 12)); B(chrome, bolt(P(s * .30, .842, 3.93), UP, .024, .020)); });
  B(art, panel(ART.weight, .24, .12), 0, .72, Z + 3.7455); B(art, panel(ART.city, 1.02, 1.02 * 224 / 1024), 0, .365, Z + 2.2505); both(s => { B(art, panel(ART.nick, .66, .206, -s * Math.PI / 2), s * .5915, .36, Z + 2.835); B(art, panel(ART.mark, .44, .44, -s * Math.PI / 2), s * .5915, .35, Z + 3.697); B(art, panel(ART.warn, .085, .085, -s * Math.PI / 2), s * .2085, 2.26, Z + 2.86); });
  B(black, slab(.20, .26, .11, .012, 1), 0, .80, Z + 3.17); B(alloy, slab(.17, .23, .006, .002, 1), 0, .80, Z + 3.228); // the box the cables go to

  // ---- the shot clock, on two posts above the board
  const cy = 4.40, cz = .20, cw = .76, ch = .44, cd = .42; B(black, slab(cw, ch, cd, .020), 0, cy, Z + cz); both(s => { B(steel, slab(.035, .40, .035, .004, 1), s * .24, 4.05, Z + .062); B(steel, slab(.035, .035, .16, .004, 1), s * .24, 4.17, Z + .12); });
  const bezel = (w, h, turn, x, z) => { for (const g of [slab(w, .022, .016, .005, 1).translate(0, h / 2, 0), slab(w, .022, .016, .005, 1).translate(0, -h / 2, 0), slab(.022, h, .016, .005, 1).translate(w / 2, 0, 0), slab(.022, h, .016, .005, 1).translate(-w / 2, 0, 0)]) B(iron, g.rotateY(turn), x, cy, z); }, show = (w, u, turn, x, z) => { const g = new THREE.PlaneGeometry(w, .35), U = g.attributes.uv; for (let i = 0; i < 4; i++) U.setX(i, .5 + (U.getX(i) - .5) * u); B(screen, g.rotateY(turn), x, cy, z); };
  show(.70, 1, Math.PI, 0, Z + cz - cd / 2 - .002); bezel(.72, .37, 0, 0, Z + cz - cd / 2 - .002); both(s => { show(.35, .5, s * Math.PI / 2, s * (cw / 2 + .002), Z + cz); bezel(.37, .37, Math.PI / 2, s * (cw / 2 + .002), Z + cz); });

  // ---- a remote camera looking down through the glass, and the cables
  B(steel, beam(P(.335, 3.72, .09), P(.60, 3.72, .16), .022, .022)); B(black, slab(.095, .085, .17, .012, 1).rotateX(-.35), .60, 3.79, Z + .19); B(iron, rod(P(.60, 3.765, .11), P(.60, 3.74, .045), .030, 18)); B(black, rod(P(.60, 3.7405, .0465), P(.60, 3.7395, .044), .024, 18));
  const down = x => [on(hi0, hi1, .06, x, .048), on(hi0, hi1, .35, x, .046), on(hi0, hi1, .65, x, .046), on(hi0, hi1, .95, x, .050), P(x * .8, 2.20, 2.97), P(x * .5, 1.50, 2.95), P(x * .3, .98, 3.12), P(x * .2, .90, 3.17)];
  B(black, hose([P(.10, 4.20, .24), P(.12, 4.00, .17), P(.125, 3.65, .13), ...down(.115)], .0085, 90, 7)); B(black, hose([P(.60, 3.77, .275), P(.50, 3.66, .30), P(.25, 3.55, .22), ...down(.135)], .006, 90, 6)); B(black, hose([P(-.10, 4.20, .24), P(-.12, 4.00, .17), P(-.125, 3.65, .13), ...down(-.115)], .0085, 90, 7)); for (const t of [.16, .40, .62, .86]) both(s => B(black, beam(on(hi0, hi1, t - .003, s * .115), on(hi0, hi1, t + .003, s * .115), .062, .112, .010)));

  // ---- the dark patch where the base meets the floor
  { const S = 128, shade = new THREE.MeshBasicMaterial({ map: ctex(canvas(S, S, g => { g.filter = 'blur(7px)'; g.fillStyle = 'rgba(0,0,0,.85)'; g.fillRect(17, 17, S - 34, S - 34); })), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), o = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 2.42).rotateX(-Math.PI / 2), shade); o.position.set(0, .004, Z + 3.19); o.userData.behind = true; hoop.add(o); }
  front.into(hoop); rear.into(hoop, true);

  // the lamps come on when either clock runs out; practice shows a streak in place of the time
  const clock = (shot, time) => { drawClock(face.getContext('2d'), shot, time); lit.needsUpdate = true; const over = /\d/.test(time) && (shot !== '' && +shot === 0 || time === '0.0'); lamp.color.setRGB(...(over ? [1.9, 0, .012] : [.05, .004, .004])); };
  return { hoop, clock };
}
