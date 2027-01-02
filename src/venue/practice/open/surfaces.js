// What things outside are made of, by the names a Heap uses. Pictures are laid on in metres, and their colour is multiplied by that of the piece.
import * as THREE from 'three';
import { ctex, canvas } from '../../../art/canvas.js';
import { SIGNS } from './facades.js';
import { curtain, glass } from './panes.js';
// metres one picture covers
const SIZE = { brick: 2, brick2: 3, plaster: 2, asphalt: 4, road: 3, concrete: 2.5, hex: 1.6, grass: 2.1, path: 1.3, sand: 1.8, planks: 1.8, tar: 7 };
// Big patches of light and dark, so that a picture laid a hundred times doesn't show. k: how strong
const patchy = k => `{ float a=vn(vOW.xz*.11+vOW.y*.13+3.),b=vn(vOW.xz*.47+vOW.y*.31+9.),c=vn(vOW.xz*1.9+vOW.y*1.1); diffuseColor.rgb*=1.+(a*.5+b*.32+c*.18-.5)*${k.toFixed(2)}; }`;
// rain runs down walls: streaks, and dirt towards the ground
const WALL = `{ float w=dot(vOW.xz,vec2(1.,1.3)); float s=vn(vec2(w*2.3,vOW.y*.13)),t=vn(vec2(w*.35,vOW.y*.22)); diffuseColor.rgb*=1.-.30*smoothstep(.45,.95,s)*.8-.22*(t-.4); diffuseColor.rgb*=mix(vec3(.62,.60,.57),vec3(1.),smoothstep(0.,1.1,vOW.y+t*.5-uFoot)); }`;
const JOINTS = `{ vec2 g=vOW.xz/1.52,f=abs(fract(g)-.5),aa=fwidth(g)*.8; float j=max(smoothstep(.494-aa.x,.497,f.x),smoothstep(.494-aa.y,.497,f.y))*clamp(.012/max(aa.x,aa.y),0.,1.); diffuseColor.rgb*=(1.-.62*j)*(.86+.28*fract(sin(dot(floor(g),vec2(12.99,78.23)))*4375.5)); float gum=smoothstep(.035,.02,length(fract(vOW.xz*.9+vn(floor(vOW.xz*.9)))-.5)+step(vn(floor(vOW.xz*.9)*7.3),.62)); diffuseColor.rgb*=1.-.45*gum; }`;
export function surfaces(light, S, { night = 0, foot = 0, rooms = {}, towers = {}, names = null, lit = 1, street = null } = {}) {
  const phone = light.site.phone, out = {}, std = (n, o, dress = {}) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, ...o }); m.userData.u = { uFoot: { value: foot } }; out[n] = light.dress(m, { name: n, head: 'uniform float uFoot;', ...dress }); return m; };
  const pic = (n, bumps = 1, k = 1) => {
    if (!S.tex[n]) return null;
    const r = 1 / (SIZE[n] * k), map = S.tex[n].clone();
    map.repeat.set(r, r);
    if (phone) return { map };
    const normalMap = S.tex[n + '_n'].clone();
    normalMap.repeat.set(r, r);
    return { map, normalMap, normalScale: new THREE.Vector2(bumps, bumps) };
  };
  const put = (n, p, o = {}, d = {}) => { if (p) std(n, { ...p, ...o }, d); };
  put('brick', pic('brick', 1.2), { roughness: .92 }, { body: WALL }); put('brick2', pic('brick2', 1.2), { roughness: .92 }, { body: WALL }); put('stone', pic('plaster', .8), { roughness: .86 }, { body: patchy(.35) }); put('plaster', pic('plaster', 1), { roughness: .88 }, { body: WALL });
  put('road', pic('road', .9), { roughness: .93 }, { ground: true, body: patchy(.7) }); put('asphalt', pic('asphalt', .9), { roughness: .92 }, { ground: true, body: patchy(.5) }); put('walk', pic('concrete', 1), { roughness: .90 }, { ground: true, body: patchy(.35) + JOINTS }); put('concrete', pic('concrete', 1), { roughness: .9 }, { body: patchy(.5) }); put('hex', pic('hex', 1), { roughness: .88 }, { ground: true, body: patchy(.6) }); put('tar', pic('tar', 1), { roughness: .84 }, { body: patchy(.7) }); put('path', pic('path', 1), { roughness: .95 }, { ground: true, body: patchy(.5) });
  put('plank', pic('planks', 1.1), { roughness: .82 }, { body: patchy(.3) }); put('deck', pic('planks', 1.1), { roughness: .82 }, { ground: true, body: patchy(.45) });
  if (S.tex.grass) { const p = pic('grass', 1); std('grass', { ...p, roughness: .95 }, { ground: true, head: `uniform float uFoot; uniform sampler2D uBare;`, body: `{ float a=vn(vOW.xz*.09+3.),b=vn(vOW.xz*.41+9.),c=vn(vOW.xz*2.1),d=a*.45+b*.35+c*.2; vec3 far=texture2D(map,vMapUv*.23).rgb; diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb*far,.45); diffuseColor.rgb*=mix(vec3(.50,.92,.34),vec3(.88,1.10,.50),d)*(.82+.5*c*.5); diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uBare,vMapUv*1.6).rgb*.95,smoothstep(.60,.76,d+(c-.5)*.25)*.75); }` }).userData.u.uBare = { value: S.tex.path }; }
  std('paint', { roughness: .48, metalness: .05 }, { body: patchy(.12) }); std('metal', { roughness: .42, metalness: .55 }, { body: patchy(.25) }); std('iron', { roughness: .5, metalness: .25 }); std('cloth', { roughness: .92, side: THREE.DoubleSide }); std('glassy', { roughness: .08, metalness: 0, envMapIntensity: 1.6 }); std('road line', { roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, { ground: true, body: '{ float w=vn(vOW.xz*3.1)*.5+vn(vOW.xz*17.)*.5; diffuseColor.rgb*=mix(.35,1.,smoothstep(.25,.55,w)); }' });
  out.lamp = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(...(night ? [7, 4.8, 2.6] : [.95, .93, .86])) });
  out.pane = glass(light, { night, on: night ? .55 : .10, ...rooms }); out.tower = curtain(light, { night, on: night ? .42 : .03, ...towers });
  const list = names || SIGNS; out.sign = light.dress(new THREE.MeshStandardMaterial({ map: ctex(canvas(1024, 96 * list.length, (c, w, h) => { const r = h / list.length; c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; list.forEach((t, i) => { c.font = `${i % 3 === 1 ? 'italic 700 64px Georgia, serif' : '66px Anton, Impact, sans-serif'}`; c.fillStyle = ['#f4ead2', '#ffffff', '#f2c14e', '#f7f3e8'][i % 4]; c.fillText(t, w / 2, (i + .54) * r, w - 40); }); })), alphaTest: .4, roughness: .5, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true }), { name: 'sign' }); if (night) { out.sign.emissiveMap = out.sign.map; out.sign.emissiveIntensity = 1.6; }
  if (street || lit < 1) for (const m of Object.values(out)) if (m.isMeshStandardMaterial) Object.assign(m.userData.u ||= {}, { uLit: { value: lit }, ...(street ? { uStreet: { value: new THREE.Vector4(...street, foot) } } : {}) });
  return out;
}
// turn everything on a heap into meshes. air: names of what throws no shadow
export function pile(site, H, mats, air = []) { const made = []; for (const n in H.b) { if (!H.b[n].i.length) continue; if (!mats[n]) throw new Error('nothing is made of ' + n); const o = site.mesh(H.geometry(n), mats[n], false); o.name = n; if (air.includes(n) || n === 'road line') o.userData.air = true; made.push(o); } for (const n in mats) if (!H.b[n]) mats[n].dispose(); return made; }
// a stretch of ground from x0 to x1 and z0 to z1
export const ground = (H, n, x0, x1, z0, z1, y = 0, c = [1, 1, 1]) => H.quad(n, [x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], { c, uv: [x0, -z1] });
