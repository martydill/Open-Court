// The people closest to the floor are real 3D figures: twelve light meshes, each drawn many times, with sitting and
// cheering poses stored in a texture. Everyone farther back is a flat picture, softened by the background blur.
import * as THREE from 'three';
import { unpack } from '../animation/anim.js';
import { PALETTE } from '../shaders.js';
import { PANEL_LIGHT, LOWER_LIGHT } from './spill.js';
import { LANES } from './aisles.js';
import { CREW, castSection, limbWeights, seated } from './seated.js';
export { CREW };
const W = 2048;
export function fanData(J, map) { // once, when the game loads
  let total = 0; for (const p of J.people) { p.at = total; total += p.n * J.frames; } const H = Math.ceil(total / W), px = new Uint8Array(W * H * 4);
  for (const p of J.people) { const b = unpack(p.pos, ['uint8']); for (let i = 0, m = p.n * J.frames; i < m; i++) { const o = (p.at + i) * 4; px[o] = b[i * 3]; px[o + 1] = b[i * 3 + 1]; px[o + 2] = b[i * 3 + 2]; px[o + 3] = 255; } }
  const size = J.hi.map((v, k) => v - J.lo[k]);
  for (const p of J.people) limbWeights(px, p.at, p.n, J.lo, size);
  const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.UnsignedByteType); t.needsUpdate = true; t.keep = map.keep = true; map.flipY = false; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; map.needsUpdate = true;
  const geo = J.people.map(p => ({ uv: new THREE.BufferAttribute(unpack(p.uv, ['uint16']), 2, true), n0: new THREE.BufferAttribute(unpack(p.n0, ['int8']), 3, true), n1: new THREE.BufferAttribute(unpack(p.n1, ['int8']), 3, true), tee: new THREE.BufferAttribute(unpack(p.tee, ['uint8']), 1, true), idx: new THREE.BufferAttribute(unpack(p.idx, ['uint16']), 1), at: p.at, n: p.n, g: p.g })); return { J, map, pos: t, geo };
}
export const STAFF = [5, 6]; // for people at work, who don't cheer: black shirts, or the polos of the hosts' bench and the visitors'
const STANDS = [7, 9, 10]; // the men who look right on their feet all evening: one hand down, the other up by the ear
// seats: [x, y, z, yaw, light, side, team, stands] with side = which stretch of the building, so stretches out of view are skipped, and team: 2 the hosts' colours, 3 the visitors', CREW or one of STAFF. stands: he is on his feet; everybody on that side is, then
// Aisle seats also have [8] the route number and [9] its highest point.
// iA.z is a cheering threshold (9 for staff), -1 for a standing figure,
// or -2 minus the route number. Use a separate culling box for each route.
// low: they are close enough to the floor to be reflected in it, and are kept a second time for that. Returns the group, how many there are, look(frustum) to leave out whoever isn't in the picture, and the same for the reflection
export function buildFans(scene, D, seats, U, rnd, low) {
  const { J, geo } = D, mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: U.uBall ? { ARENA: 1 } : {}, uniforms: {
    ...U, map: { value: D.map }, tP: { value: D.pos }, uLo: { value: new THREE.Vector3(...J.lo) }, uSz: { value: new THREE.Vector3(...J.hi.map((h, i) => h - J.lo[i])) } },
    vertexShader: `
    precision highp int;
    attribute vec3 n0,n1;
    attribute float tee;
    attribute vec4 iP,iA,iT,iB; // iB: first texel, vertices, signed pose, group delay
    uniform sampler2D tP;
    uniform vec3 uLo,uSz;
    uniform float uT,uHype;
    varying vec2 vU;
    varying vec3 vN;
    varying float vTee,vL,vH,vF,vBody;
    flat varying vec3 vK;
    varying vec3 vSpill;
    #ifdef ARENA
      ${PANEL_LIGHT}${LOWER_LIGHT}
      uniform vec3 uBall;
      uniform vec4 uPlay;
      uniform float uShow;
      uniform vec4 uAt[${LANES}],uGait[${LANES}],uFeet[${LANES}];
    #endif
    vec4 fp(int f){
      int i=int(iB.x)+f*int(iB.y)+gl_VertexID;
      vec4 data=texelFetch(tP,ivec2(i%${W},i/${W}),0);
      return vec4(uLo+uSz*data.rgb,data.a);
    }
    mat2 yaw(float a){float c=cos(a),s=sin(a); return mat2(c,-s,s,c);}
    void main(){
      vec4 base=iP, gait=vec4(0.), feet=vec4(0.);
      float light=iT.x, seed=iA.w, phase=iA.y;
      float up=iA.z<0.?1.:smoothstep(-.05,.07,uHype*1.15-.08-iA.z);
      float turn=0., lean=0., burst=0., slump=0.;
      #ifdef ARENA
        bool passenger=iA.z < -1.;
        if(passenger){
          int id=int(-iA.z)-2;
          base=uAt[id]; gait=uGait[id]; feet=uFeet[id];
          light*=gait.y;
        }
        vec2 target=uBall.xz-base.xz;
        float range=length(target);
        vec2 local=yaw(-base.w)*target;
        turn=clamp(local.x/max(1.,range),-.86,.86)*(.48+.34*seed);
        float nearBall=1.-smoothstep(2.,10.+3.*seed,range);
        lean=nearBall*(.06+.10*seed)-.24*(1.-smoothstep(.5,2.6,range));
        // Propagate a play out from the point of contact. Visitors, even in
        // the same row, celebrate on the opposite play. Staff keep working.
        if(iA.z<=1. && iA.z!=-1.){
          float dist=distance(iP.xz,uPlay.xy);
          float lag=iB.z==0. ? .08+.43*seed : iB.w+.085*seed;
          float age=uPlay.z-lag-.018*dist;
          float localHeat=1.-smoothstep(3.,19.,dist);
          float pulse=smoothstep(0.,.38+.23*seed,age)*(1.-smoothstep(1.1+seed,2.4+seed,age));
          float response=pulse*abs(uPlay.w)*(.28+.95*localHeat)*uShow;
          bool awayFan=iT.y==3.;
          bool glad=awayFan==(uPlay.w<0.);
          float threshold=passenger?fract(phase):iA.z;
          burst=glad?response:0.;
          slump=glad?0.:response;
          float house=(awayFan?.085:uHype)*(.64+.25*seed);
          up=smoothstep(-.12,.10,house+burst*.88-.12-threshold);
          lean+=burst*.14+slump*(seed>.45?.26:-.22);
          turn+=.13*slump*sin(9.*age+phase);
          if(passenger) up=max(up,gait.x);
        }
        turn*=1.-gait.x;
        lean*=1.-gait.x;
      #endif
      vec3 eye=cameraPosition-base.xyz;
      bool low=eye.y>0.&&eye.y<2.5;
      if(low && iA.z!=-1.) up*=smoothstep(1.6,3.2,length(eye.xz));
      float s=.5+.5*sin(uT*(.46+seed*.46)+phase*7.);
      vec4 rest=fp(0),idle=fp(1);
      vec3 p=mix(rest.xyz,idle.xyz,smoothstep(0.,1.,s));
      vec3 n=mix(n0,n1,up);
      if(up>.001){
        float tt=mod(uT*(3.4+seed*1.4)+phase*3.,10.);
        tt=min(tt,10.-tt)*(1.-gait.x);
        int f=min(int(tt),4);
        vec3 b=mix(fp(2+f).xyz,fp(3+f).xyz,tt-float(f));
        b.z+=mix(.12,-.035,gait.x);
        p=mix(p,b,up);
        p.y+=up*up*(1.-gait.x)*abs(sin(uT*(5.6+seed*2.)+phase*2.))*(.046+.055*burst)*step(.45,seed);
      }
      #ifdef ARENA
        if(gait.x>0.){
          // Follow opposite treads with the two shoes. Flex the swinging
          // knee and counter-swing the shoulders as weight changes sides.
          float side=smoothstep(-.045,.045,p.x);
          vec2 foot=mix(feet.xy,feet.zw,side);
          float leg=1.-smoothstep(.12,.93,p.y);
          float knee=1.-smoothstep(0.,.38,abs(p.y-.49));
          p.z+=leg*foot.x+knee*max(0.,foot.y)*.76;
          p.y+=leg*foot.y;
          p.z-=gait.z*p.x*.39*smoothstep(.85,1.3,p.y);
          lean+=(.06+.06*gait.w)*gait.x;
        }
        float sit=1.-smoothstep(0.,.75,up);
        float neck=0.;
        if(iB.z!=0. && sit>0.){
          float pose=abs(iB.z), side=sign(iB.z);
          float arm=idle.a*sit, hand=sign(rest.x);
          // Nearby groups follow the rising ball at slightly different
          // heights. Suppress the extra movement with reduced motion.
          float watch=smoothstep(0.,1.12,uBall.y-2.18-3.*iB.w-.28*seed)*uShow;
          float ready=max(watch,min(1.,burst+slump));
          float settle=sit*(1.-ready);
          if(pose==1.){
            // Rest the elbows forward, with hands close over the knees.
            lean+=.36*sit;
            p.x-=hand*.086*arm;
            p.z+=.11*arm;
            p.y+=.028*arm;
          }else if(pose==2.){
            // Cross the ankles without shifting the knees.
            float shin=(rest.a*255.-128.)/127.*sit;
            p.x-=.165*shin;
            p.z+=.055*shin;
            lean-=.13*settle;
            p.z-=.05*arm;
          }else if(pose==3.){
            // Share a glance, returning to the court as the play develops.
            float glance=settle*mix(.6,smoothstep(-.65,.7,sin(uT*.92+phase)),uShow);
            turn=mix(turn,side*.98,glance);
            p.x+=side*.047*glance*smoothstep(.64,1.08,p.y);
            p.y+=.086*arm*glance;
          }else{
            // Settle on one hip with one forearm across the lap.
            float tuck=arm*step(0.,side*hand);
            p.x-=hand*.17*tuck;
            p.z-=.055*tuck;
            p.y+=.055*tuck;
            p.x+=side*.073*settle*smoothstep(.52,1.15,p.y);
          }
          lean+=watch*sit*(pose==1. ? .06 : .25);
          neck=-.70*lean-.14*watch*sit;
        }
        float hip=.58+.37*up, chest=smoothstep(hip,hip+.46,p.y);
        float head=smoothstep(hip+.51,hip+.74,p.y);
        mat2 twist=yaw(turn*(.29*chest+.71*head));
        p.xz=twist*p.xz; n.xz=twist*n.xz;
        mat2 pitch=yaw(-lean*chest);
        p.yz=pitch*(p.yz-vec2(hip,0.))+vec2(hip,0.);
        n.yz=pitch*n.yz;
        if(neck!=0. && head>0.){
          vec2 pivot=pitch*vec2(.56,0.)+vec2(hip,0.);
          mat2 look=yaw(-neck*head);
          p.yz=look*(p.yz-pivot)+pivot;
          n.yz=look*n.yz;
        }
        p.x+=chest*(.016*sin(uT*(1.6+seed)+phase)+burst*.045*sin(uT*5.+phase));
      #endif
      vF=dot(normalize(n+vec3(0.,.001,0.)),normalize(vec3(0.,.45,.8)));
      mat2 R=yaw(base.w);
      p*=iA.x; p.xz=R*p.xz; n.xz=R*n.xz;
      vSpill=vec3(0.);
      #ifdef ARENA
        if(base.y<1.5) vSpill=courtsideLight(base.xyz+p,normalize(n+vec3(0.,.001,0.)));
      #endif
      vH=p.y; vN=n; vU=uv; vTee=tee; vBody=step(fract(uv.x*4.),.6667); vL=light; vK=iT.yzw;
      gl_Position=low&&length(eye.xz)<.9?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(base.xyz+p,1.);
    }`,
    fragmentShader: `varying vec3 vSpill; uniform sampler2D map; uniform float uClay,uDim; uniform vec3 uTm,uTa; varying vec2 vU; varying vec3 vN; varying float vTee,vL,vH,vF,vBody; flat varying vec3 vK; ${PALETTE}
    void main(){ vec4 t=texture2D(map,vU); if(t.a<.42) discard; vec3 k=t.rgb; float gr=dot(k,vec3(.33));
     float skin=smoothstep(.28,.50,(k.r-k.b)/max(k.r,.02))*smoothstep(.10,.22,k.r)*step(k.g,k.r)*step(k.b,k.g+.02);
     // The last third of each atlas cell contains the head. Preserve
     // contrast around the eyes and add a little light reflected off the floor.
     float face=(1.-vBody)*skin;
     vec3 low=texture2D(map,vU,1.25).rgb;
     k+=face*.32*clamp(k-low,-.30*k,.30*k);
     k*=mix(vec3(1.),vK.y<.40?vec3(1.):vK.y<.72?vec3(.57,.49,.43):vec3(.29,.225,.185),skin);
     float tm=smoothstep(.86,.76,t.a)*step(.02,vTee+vBody); vec3 tc=vK.x>5.5?uTa:vK.x>4.5?uTm:vK.x>3.5?vec3(.045,.048,.056):vK.x>2.5?uTa:vK.x>1.5?uTm:cloth(vK.z); tc*=min(1.,.34/max(tc.r,max(tc.g,tc.b))); k=mix(k,(tc+.010)*(.45+min(gr,.5)*1.6),vK.x>.5?tm*.94:0.);
     vec3 n=normalize(vN+vec3(0.,1e-3,0.)); float lit=.22+.42*max(0.,n.y)+.72*max(0.,vF); k=min(k,vec3(.50)); k=mix(k,vec3(.30),uClay); gl_FragColor=vec4(k*(uDim*vL*(lit+face*vec3(.095,.074,.063))+1.2*vSpill)*mix(.35,1.,smoothstep(.05,.75,vH)),1.); }` });
  const poses = U.uBall ? seated(seats) : new Map();
  const crowds = geo.map(() => []), sec = new Map(); seats.forEach(q => { const s = q[8] == null ? q[5] : 64 + q[8]; if (!sec.has(s)) sec.set(s, []); sec.get(s).push(q); }); let n = 0;
  for (const L of sec.values()) {
    const cast = L[0][8] != null ? [0, 4, ...STANDS] : L[0][7] ? STANDS : geo.map((g, i) => i).sort(() => rnd() - .5).slice(0, 6);
    const by = castSection(L, poses, cast.length, rnd);
    by.forEach((Q, c) => { if (!Q.length) return; const m = geo[cast[c]], P = [], A = [], T = [], B = [], box = new THREE.Box3();
      for (const q of Q) {
        const [x, y, z, yaw, light, , team, stands, trip, landing] = q, w = rnd();
        P.push(x, y, z, yaw);
        A.push(.95 + rnd() * .1, rnd() * 9, trip != null ? -2 - trip : stands ? -1 : team >= CREW ? 9 : rnd(), stands ? 0 : rnd());
        T.push(light * (.85 + rnd() * .3), team || (w < .46 ? 2 : w < .50 ? 3 : w < .86 ? 1 : 0), rnd(), rnd());
        const [pose, lag] = poses.get(q) || [0, 0];
        B.push(m.at, m.n, pose, lag);
        box.expandByPoint(new THREE.Vector3(x, y + 1, z));
        if (landing) box.expandByPoint(new THREE.Vector3(landing[0], landing[1] + 1, landing[2]));
        n++;
      }
      const room = box.getBoundingSphere(new THREE.Sphere()); room.radius += 1.6; crowds[cast[c]].push({ n: Q.length, room, iP: P, iA: A, iT: T, iB: B }); }); }
  const made = () => new Figures(geo, crowds, mat), all = made(), out = { group: all.group, n, look: f => all.look(f) }; scene.add(all.group); if (low) { const under = made(); under.group.visible = false; scene.add(under.group); Object.assign(out, { under: under.group, lookUnder: f => under.look(f) }); } return out;
}
const PARTS = [['iP', 4], ['iA', 4], ['iT', 4], ['iB', 4]];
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
