// The people closest to the floor are real 3D figures: twelve light meshes, each drawn many times, with sitting and
// cheering poses stored in a texture. Everyone farther back is a flat picture, softened by the background blur.
import * as THREE from 'three';
import { unpack } from '../animation/anim.js';
import { PALETTE } from '../shaders.js';
const W = 2048;
export function fanData(J, map) { // once, when the game loads
  let total = 0; for (const p of J.people) { p.at = total; total += p.n * J.frames; } const H = Math.ceil(total / W), px = new Uint8Array(W * H * 4);
  for (const p of J.people) { const b = unpack(p.pos, ['uint8']); for (let i = 0, m = p.n * J.frames; i < m; i++) { const o = (p.at + i) * 4; px[o] = b[i * 3]; px[o + 1] = b[i * 3 + 1]; px[o + 2] = b[i * 3 + 2]; px[o + 3] = 255; } }
  const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.UnsignedByteType); t.needsUpdate = true; t.keep = map.keep = true; map.flipY = false; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; map.needsUpdate = true;
  const geo = J.people.map(p => ({ uv: new THREE.BufferAttribute(unpack(p.uv, ['uint16']), 2, true), n0: new THREE.BufferAttribute(unpack(p.n0, ['int8']), 3, true), n1: new THREE.BufferAttribute(unpack(p.n1, ['int8']), 3, true), tee: new THREE.BufferAttribute(unpack(p.tee, ['uint8']), 1, true), idx: new THREE.BufferAttribute(unpack(p.idx, ['uint16']), 1), at: p.at, n: p.n, g: p.g })); return { J, map, pos: t, geo };
}
export const CREW = 4, STAFF = [5, 6]; // for people at work, who don't cheer: black shirts, or the polos of the hosts' bench and the visitors'
const STANDS = [7, 9, 10]; // the men who look right on their feet all evening: one hand down, the other up by the ear
// seats: [x, y, z, yaw, light, side, team, stands] with side = which stretch of the building, so stretches out of view are skipped, and team: 2 the hosts' colours, 3 the visitors', CREW or one of STAFF. stands: he is on his feet; everybody on that side is, then
// low: they are close enough to the floor to be reflected in it, and are kept a second time for that. Returns the group, how many there are, look(frustum) to leave out whoever isn't in the picture, and the same for the reflection
export function buildFans(scene, D, seats, U, rnd, low) {
  const { J, geo } = D, mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: D.map }, tP: { value: D.pos }, uLo: { value: new THREE.Vector3(...J.lo) }, uSz: { value: new THREE.Vector3(...J.hi.map((h, i) => h - J.lo[i])) }, uT: U.uT, uHype: U.uHype, uClay: U.uClay, uDim: U.uDim, uTm: U.uTm, uTa: U.uTa },
    vertexShader: `precision highp int; attribute vec3 n0,n1; attribute float tee; attribute vec4 iP,iA; attribute vec4 iT; attribute vec2 iB; uniform sampler2D tP; uniform vec3 uLo,uSz; uniform float uT,uHype; varying vec2 vU; varying vec3 vN; varying float vTee,vL,vH; flat varying vec3 vK;
    vec3 fp(float f){ int i=int(iB.x)+int(f)*int(iB.y)+gl_VertexID; return uLo+uSz*texelFetch(tP,ivec2(i%${W},i/${W}),0).rgb; }
    void main(){ vec3 e=cameraPosition-iP.xyz; float away=length(e.xz); bool low=e.y>0.&&e.y<2.5; float up=iA.z<0.?1.:smoothstep(-.05,.07,uHype*1.15-.08-iA.z)*(low?smoothstep(1.6,3.2,away):1.),s=.5+.5*sin(uT*(.35+iA.w*.3)+iA.y*7.); float tt=mod(uT*(3.4+iA.w*1.4)+iA.y*3.,10.); tt=tt>5.?10.-tt:tt; float f=min(floor(tt),4.);
     vec3 a=mix(fp(0.),fp(1.),smoothstep(0.,1.,s)); vec3 p=a; if(up>.001){ vec3 b=mix(fp(2.+f),fp(3.+f),tt-f); b.z+=.12; p=mix(a,b,up); p.y+=up*abs(sin(uT*6.5+iA.y*2.))*.07*step(.45,iA.w); }
     vec3 n=mix(n0,n1,up); float c=cos(iP.w),q=sin(iP.w); mat2 R=mat2(c,-q,q,c); p*=iA.x; p.xz=R*p.xz; n.xz=R*n.xz; vH=p.y; vN=n; vU=uv; vTee=tee; vL=iT.x; vK=iT.yzw; gl_Position=low&&away<.9?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(iP.xyz+p,1.); }`,
    fragmentShader: `uniform sampler2D map; uniform float uClay,uDim; uniform vec3 uTm,uTa; varying vec2 vU; varying vec3 vN; varying float vTee,vL,vH; flat varying vec3 vK; ${PALETTE}
    void main(){ vec4 t=texture2D(map,vU); if(t.a<.42) discard; vec3 k=t.rgb; float gr=dot(k,vec3(.33));
     float skin=smoothstep(.28,.50,(k.r-k.b)/max(k.r,.02))*smoothstep(.10,.22,k.r)*step(k.g,k.r)*step(k.b,k.g+.02);
     // The last third of each atlas cell contains the head. Preserve
     // contrast around the eyes and add a little light reflected off the floor.
     float face=(1.-vBody)*skin;
     vec3 low=texture2D(map,vU,1.25).rgb;
     k+=face*.32*clamp(k-low,-.30*k,.30*k);
     k*=mix(vec3(1.),vK.y<.40?vec3(1.):vK.y<.72?vec3(.57,.49,.43):vec3(.29,.225,.185),skin);
     float tm=smoothstep(.86,.76,t.a)*step(.02,vTee+vBody); vec3 tc=vK.x>5.5?uTa:vK.x>4.5?uTm:vK.x>3.5?vec3(.045,.048,.056):vK.x>2.5?uTa:vK.x>1.5?uTm:cloth(vK.z); tc*=min(1.,.34/max(tc.r,max(tc.g,tc.b))); k=mix(k,(tc+.010)*(.45+min(gr,.5)*1.6),vK.x>.5?tm*.94:0.);
     vec3 n=normalize(vN+vec3(0.,1e-3,0.)); float lit=.20+.50*max(0.,n.y)+.62*max(0.,dot(n,normalize(vec3(-sign(vK.x)*0.,.72,0.))))*.3; k=min(k,vec3(.50)); k=mix(k,vec3(.30),uClay); gl_FragColor=vec4(k*uDim*vL*(lit+face*vec3(.095,.074,.063))*mix(.35,1.,smoothstep(.05,.75,vH)),1.); }` });
  // nobody gets up right in front of the camera, and it doesn't look through anybody's head
  // light reaches the stands from the floor in front of them and the rig above
  mat.vertexShader = mat.vertexShader.replace('varying float vTee,vL,vH;', 'varying float vTee,vL,vH,vF,vBody;').replace('vTee=tee;', 'vTee=tee; vBody=step(fract(uv.x*4.),.6667); vF=dot(normalize(n+vec3(0.,1e-3,0.)),normalize(vec3(sin(iP.w)*.8,.45,cos(iP.w)*.8)));');
  mat.fragmentShader = mat.fragmentShader.replace('varying float vTee,vL,vH;', 'varying float vTee,vL,vH,vF,vBody;').replace(/float lit=.*?\.3;/, 'float lit=.22+.42*max(0.,n.y)+.72*max(0.,vF);');
  const crowds = geo.map(() => []), sec = new Map(); seats.forEach(q => { const s = q[5]; if (!sec.has(s)) sec.set(s, []); sec.get(s).push(q); }); let n = 0;
  for (const L of sec.values()) { const cast = L[0][7] ? STANDS : geo.map((g, i) => i).sort(() => rnd() - .5).slice(0, 6), by = cast.map(() => []); let last = -1; L.forEach(q => { let c = Math.floor(rnd() * cast.length); if (c === last) c = (c + 1) % cast.length; last = c; by[c].push(q); });
    by.forEach((Q, c) => { if (!Q.length) return; const m = geo[cast[c]], P = [], A = [], T = [], B = [], box = new THREE.Box3();
      for (const [x, y, z, yaw, light, , team, stands] of Q) { const w = rnd(); P.push(x, y, z, yaw); A.push(.95 + rnd() * .1, rnd() * 9, stands ? -1 : team >= CREW ? 9 : rnd(), stands ? 0 : rnd()); T.push(light * (.85 + rnd() * .3), team || (w < .46 ? 2 : w < .50 ? 3 : w < .86 ? 1 : 0), rnd(), rnd()); B.push(m.at, m.n); box.expandByPoint(new THREE.Vector3(x, y + 1, z)); n++; }
      const room = box.getBoundingSphere(new THREE.Sphere()); room.radius += 1.6; crowds[cast[c]].push({ n: Q.length, room, iP: P, iA: A, iT: T, iB: B }); }); }
  const made = () => new Figures(geo, crowds, mat), all = made(), out = { group: all.group, n, look: f => all.look(f) }; scene.add(all.group); if (low) { const under = made(); under.group.visible = false; scene.add(under.group); Object.assign(out, { under: under.group, lookUnder: f => under.look(f) }); } return out;
}
const PARTS = [['iP', 4], ['iA', 4], ['iT', 4], ['iB', 2]];
// Everybody with the same figure is drawn in one go, whichever stretch of the stands he is in. Only those in stretches that are in the picture are handed over, and handed over again when that changes.
// crowds: for each figure the stretches it is in, as { n: how many, room: what they keep within, iP, iA, iT, iB: their numbers one after the other }
export class Figures {
  constructor(geo, crowds, mat) {
    this.group = new THREE.Group(); this.all = []; crowds.forEach((list, i) => { if (!list.length) return; const m = geo[i], g = new THREE.InstancedBufferGeometry(), n = list.reduce((a, s) => a + s.n, 0); g.index = m.idx; for (const [k, a] of [['position', m.n0], ['uv', m.uv], ['n0', m.n0], ['n1', m.n1], ['tee', m.tee]]) g.setAttribute(k, a);
      for (const [k, z] of PARTS) { const a = new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(s => s[k])), z); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = n; const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; this.group.add(mesh); let at = 0; this.all.push({ mesh, whole: PARTS.map(([k]) => g.attributes[k].array.slice()), list: list.map(({ n, room }) => { at += n; return { from: at - n, n, room, on: true }; }) }); });
  }
  // frustum: what the camera sees
  look(frustum) {
    for (const { mesh, whole, list } of this.all) { let same = true; for (const s of list) { const on = frustum.intersectsSphere(s.room); if (on !== s.on) { s.on = on; same = false; } } if (same) continue; let n = 0; const g = mesh.geometry; for (const s of list) if (s.on) { PARTS.forEach(([k, z], i) => g.attributes[k].array.set(whole[i].subarray(s.from * z, (s.from + s.n) * z), n * z)); n += s.n; } for (const [k] of PARTS) g.attributes[k].needsUpdate = true; g.instanceCount = n; mesh.visible = n > 0; }
  }
}
