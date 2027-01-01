// Individual hairs that lie over the mass of the hair when the camera is close. The mass alone looks like a cap: its outline is as smooth as the head's, and its edge a line.
// strands() decides where they are, without three.js. They grow where growHair (hair.js) found hair, and straight ones lie the way the hair in the photograph lies.
import * as THREE from 'three';
import { clamp, sm } from '../math.js';
import { RIM } from '../shaders.js';
import { dice } from './complexion.js';
import { COMB } from './barber.js';
import { WOMEN } from '../mode.js';

// n: guide budget. wide: root width in metres. long: its length, shortest and longest. curl: whether it is a curl, which has no direction. from: how far up in the mass it begins, 0 at the skin and 1 on the outside
export const LOCKS = {
  crop: { n: 13200, wide: .000175, long: [.009, .019], from: [0, .45] }, swept: { n: 10200, wide: .000175, long: [.022, .048], from: [.86, 1] },
  short: { n: 11600, wide: .000155, long: [.0014, .0030], from: [.36, .98], curl: true }, coil: { n: 19600, bundle: 4, wide: .00019, long: [.003, .007], from: [.76, .98], curl: true },
  twist: { n: 24600, bundle: 2, wide: .000205, long: [.0048, .0105], from: [.71, .96], curl: true }, braids: { n: WOMEN ? 7800 : 2100, wide: .00018, long: [.0020, .0050], from: [.7, 1], curl: true }
};
const OVER = .0022; // how far a hair may hang over the edge of the others

// Which way the lines in a picture run, all over it: at(u, v) gives the direction in the picture and how clear it is, from 0 to 1. d: the picture's pixels, S wide and high
export function grain(d, S, cell = 4) {
  const N = Math.ceil(S / cell), J = [0, 1, 2].map(() => new Float32Array(N * N)), l = (x, y) => { const i = (clamp(y, 0, S - 1) * S + clamp(x, 0, S - 1)) * 4; return d[i] * .3 + d[i + 1] * .5 + d[i + 2] * .2; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const gx = l(x + 1, y) - l(x - 1, y), gy = l(x, y + 1) - l(x, y - 1), c = (y / cell | 0) * N + (x / cell | 0); J[0][c] += gx * gx; J[1][c] += gx * gy; J[2][c] += gy * gy; }
  const sum = (k, x, y) => { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += J[k][clamp(y + j, 0, N - 1) * N + clamp(x + i, 0, N - 1)] * (i || j ? .5 : 1); return s; };
  return (u, v) => { const x = clamp(Math.floor(u * N), 0, N - 1), y = clamp(Math.floor((1 - v) * N), 0, N - 1), a = sum(0, x, y), b = sum(1, x, y), c = sum(2, x, y), t = .5 * Math.atan2(2 * b, a - c) + Math.PI / 2; return [Math.cos(t), -Math.sin(t), Math.hypot(a - c, 2 * b) / Math.max(1e-6, a + c)]; };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, along = (d, n) => { const k = dot(d, n); return unit([d[0] - n[0] * k, d[1] - n[1] * k, d[2] - n[2] * k]); };
// Every hair as a curve through three points, with the way out of the head and a colour. root: what growHair says about each point: p at rest, at and t on his own head (where it is, and how far the hair stands out), n the way out of the hair, k surely hair, e metres from its edge, u place in the picture; and tris. r: dice. grain: from above, for straight hair. tone(u, p): the colour of the hair at that place in the picture and on the head. grows(u, p): whether any grows there; the mesh alone is too coarse to say. band: he wears a headband
export function strands(type, { pts, tris }, r, { grain, tone, grows, band, comb = 0, wisps = 0, count = LOCKS[type].n } = {}) {
  // Concentrate a share of the existing budget on the transition from
  // a dense lock to the short, fine hairs at the temples and hairline.
  const gathered = WOMEN && (type === 'braids' || type === 'swept');
  const K = LOCKS[type], n = tris.length / 3, sum = new Float64Array(n), out = { a: [], b: [], c: [], up: [], tint: [], bend: [] }; let all = 0;
  for (let i = 0; i < n; i++) {
    const [a,b,c] = [0,1,2].map(q => pts[tris[i*3+q]]);
    // Locks spread out over the temples and the front of the crown.
    // Scatter by area there, where the individual hairs will be seen.
    const edge = p => [0,1,2].map(k => p.at[k]-a.at[k] + (K.bundle ? .94*(p.t[k]-a.t[k]) : 0));
    const x = edge(b), y = edge(c);
    const area = Math.hypot(x[1]*y[2]-x[2]*y[1], x[2]*y[0]-x[0]*y[2], x[0]*y[1]-x[1]*y[0]);
    const e = Math.min(a.e, b.e, c.e);
    const fringe = wisps * sm(.025, .073, a.p[2]) * sm(.012, .003, e);
    all += area * Math.max(a.k, b.k, c.k) * (1 + (gathered ? 5.5 + 12*fringe : K.bundle ? 1.15 : 1.6) * Math.exp(-((e / .009) ** 2)));
    sum[i] = all;
  }
  const pick = () => { const s = r() * all; let lo = 0, hi = n - 1; while (lo < hi) { const m = lo + hi >> 1; if (sum[m] < s) lo = m + 1; else hi = m; } return lo; };
  const bundle = K.bundle || 1;
  for (let i = 0; i < count && all > 0; i += bundle) {
    const T = pick(), q = [0, 1, 2].map(j => pts[tris[T * 3 + j]]); let u = r(), v = r(); const w1 = r(), w2 = r(), w3 = r(), w4 = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = [1 - u - v, u, v], mix = f => w[0] * f(q[0]) + w[1] * f(q[1]) + w[2] * f(q[2]), mix3 = f => [0, 1, 2].map(j => mix(o => f(o)[j]));
    const p = mix3(o => o.p), at = mix3(o => o.at), t = mix3(o => o.t), h = Math.hypot(...t), e = mix(o => o.e), k = mix(o => o.k); if (k < .45 || w4 > k * 1.15 || h < 3e-4) continue;
    const pu = mix(o => o.u[0]), pv = mix(o => o.u[1]); if (grows && !grows([pu, pv], p)) continue;
    if (band) { const s = p[1] - .126 * (p[2] - .02); if (s > 1.912 && s < 1.962) continue; }
    const up = unit(mix3(o => o.n)), from = K.from[0] + (K.from[1] - K.from[0]) * w1, long = K.long[0] + (K.long[1] - K.long[0]) * w2, root = at.map((x, j) => x + t[j] * from); let mid, tip;
    if (K.bundle) {
      // A small lock shares a direction and a length. Start down in
      // the shells and curl back over the outside, with the fibres
      // fanning out toward the tip. Grow less near the cut line.
      const spread = sm(.001, .014, e), length = long * (.47 + .53 * spread);
      const axis = unit(t), angle = w3 * 6.2832;
      const side = along([Math.cos(angle), .25, Math.sin(angle)], axis);
      const across = [axis[1]*side[2]-axis[2]*side[1], axis[2]*side[0]-axis[0]*side[2], axis[0]*side[1]-axis[1]*side[0]];
      const c = tone([pu, pv], p);
      for (let j = 0; j < bundle && i + j < count; j++) {
        const fan = r() - .5, turn = r() - .5, seed = r();
        // Let most fibres finish near the surface. A few longer
        // tips break the silhouette well away from the fade.
        const reach = length * (.38 + .53 * seed);
        const extra = h * (1 - from) * (.92 + .08 * w2);
        for (let k = 0; k < 3; k++) {
          const offset = length * (side[k] * turn + across[k] * fan);
          out.a.push(root[k] + .08 * offset);
          out.b.push(root[k] + axis[k] * extra + up[k] * reach + side[k] * length * .26 + .27 * offset);
          out.c.push(root[k] + axis[k] * extra + up[k] * reach * .31 + side[k] * length * .77 + .64 * offset);
        }
        const brightness = .61 + 1.20 * w3 + .58 * seed;
        out.up.push(...up);
        out.bend.push(18 * h * from * from, 18 * h);
        out.tint.push(c[0] * brightness, c[1] * brightness, c[2] * brightness, seed);
      }
      continue;
    }
    if (gathered && e < .012 && p[2] > .013 && w2 < .84) {
      // Follow the scalp tangent. The shorter hairs at the very edge
      // curl back across the forehead. The longer ones feed the tie.
      const alongHair = along(COMB, up);
      const across = [up[1]*alongHair[2]-up[2]*alongHair[1], up[2]*alongHair[0]-up[0]*alongHair[2], up[0]*alongHair[1]-up[1]*alongHair[0]];
      const temple = sm(.048, .076, Math.abs(p[0]));
      // A straight swept edge needs a few short locks curling back
      // over the forehead. Vary their reach in groups along the part.
      const fringe = wisps * sm(.025, .073, p[2]);
      const wave = Math.sin(410*p[0] + 74*p[1]);
      const turn = wave * .65 + (w3 - .5)*.72 + fringe * .38 * Math.cos(184*p[0]);
      const out = e < .006 + .002*fringe && w1 < .60 + .20*temple + .14*fringe;
      const length = (.003 + .009*w2) * (out ? .96 + fringe*(.40 + .29*wave) : 1);
      const lift = .0005 + .0017*w4;
      const sign = out ? -1 : 1;
      mid = root.map((x, j) => x + length*(.46*sign*alongHair[j]+.67*turn*across[j])+lift*up[j]);
      tip = root.map((x, j) => x + length*(sign*alongHair[j]+.39*turn*across[j])
        + (.14*lift - length*length/.19 - (out ? .73*h : 0))*up[j]);
    } else if (K.curl) { // up, over and back down, any way round
      const s = long * Math.min(1, .35 + h / .004), g = w3 * 6.2832, x = along([Math.cos(g), Math.sin(g) * .6, Math.sin(g)], up), y = [up[1] * x[2] - up[2] * x[1], up[2] * x[0] - up[0] * x[2], up[0] * x[1] - up[1] * x[0]]; mid = root.map((o, j) => o + up[j] * s * .9 + x[j] * s * .5); tip = root.map((o, j) => o + up[j] * s * (.1 + .5 * w4) + x[j] * s * .7 + y[j] * s * .6);
    } else {
      let d = type === 'swept' ? along(COMB, up) : along([p[0], -.25 * Math.hypot(p[0], p[2] + .03) - .01, p[2] + .03], up);
      if (grain && type === 'crop') { // from the picture to the head, by how the triangle lies in both
        const [A, B, C] = q, a1 = B.u[0] - A.u[0], b1 = B.u[1] - A.u[1], a2 = C.u[0] - A.u[0], b2 = C.u[1] - A.u[1], D = a1 * b2 - a2 * b1, [gu, gv, clear] = grain(pu, pv);
        if (Math.abs(D) > 1e-10) { const s = (gu * b2 - gv * a2) / D, z = (gv * a1 - gu * b1) / D; let g = along([0, 1, 2].map(j => (B.at[j] - A.at[j]) * s + (C.at[j] - A.at[j]) * z), up); if (dot(g, d) < 0) g = g.map(x => -x); const c = sm(.12, .5, clear) * sm(.008, .020, e); /* by the edge the clearest line in the picture is the edge itself */ d = along(d.map((x, j) => x * (1 - c) + g[j] * c), up); }
      }
      if (comb && type === 'crop') {
        const sweep = sm(1.905, 1.958, p[1]) * sm(-.048, .024, p[2]);
        d = along([d[0] + 1.6 * comb * sweep, d[1], d[2] - .46 * sweep], up);
      }
      const g = (w3 - .5) * (type === 'swept' ? .36 : .55), x = [up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]], s = Math.min(long, e + OVER * (.3 + w4)) * (type === 'crop' ? Math.min(1, .45 + h / .008) : 1), drop = s * s / .19; // the head curves away under it
      // A few loose hairs rise above the combed locks, away from the hairline.
      const loose = sm(.91, 1, w4) * sm(.005, .018, e);
      const rise = (type === 'swept' ? .0012 * sm(.002, .010, e) : 0) + h * (type === 'swept' ? .07 + .15 * w4 + .17 * loose : Math.max(0, 1.12 - from) * (.5 + .6 * w4)); mid = root.map((o, j) => o + (d[j] + x[j] * (g * .4 + (w1 - .5) * .20)) * s * .5 + up[j] * (rise * .85 - drop * .25)); tip = root.map((o, j) => o + (d[j] + x[j] * g) * s + up[j] * (rise - drop));
    }
    // The ribbon starts on a moving shell. Match its displacement there,
    // then let the unsupported end trail with the outer hairs.
    out.bend.push(18 * h * from * from, 18 * h);
    out.a.push(...root); out.b.push(...mid); out.c.push(...tip); out.up.push(...up); const c = tone([pu, pv], p), l = .68 + .62 * w3 * w3 + .12 * w4; out.tint.push(c[0] * l, c[1] * l, c[2] * l, w3);
  }
  return out;
}

// Each guide feeds a fan of independently curved ribbons. Keep the
// instance divisor common to all cuts, so they share shader programs.
export const FIBRES = 5;
export function strandCount(guides, quality, far) {
  // Draw a stable prefix, distributed across the whole scalp. At the
  // edge of the close-up, fall back to the single-guide cost.
  return Math.floor(guides * quality * (1 + (FIBRES - 1) * quality * sm(1.85, .65, far)));
}

export function buildStrands(type, S) {
  const LEVELS = LOCKS[type].bundle ? 10 : LOCKS[type].curl ? 7 : 5;
  const g = new THREE.InstancedBufferGeometry(), side = [], ix = []; for (let i = 0; i <= LEVELS; i++) { side.push(-1, i / LEVELS, 0, 1, i / LEVELS, 0); if (i < LEVELS) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(side, 3)); g.setIndex(ix); for (const [n, a, k] of [['aA', S.a, 3], ['aB', S.b, 3], ['aC', S.c, 3], ['normal', S.up, 3], ['aTint', S.tint, 4], ['aBend', S.bend, 2]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), k, false, FIBRES));
  g.instanceCount = FIBRES * S.a.length / 3; return g;
}
// u: uClay, uRim, uFace, uBend, uPix: how wide a pixel is a metre away, and uNear: how plainly they show, 0 to 1
export function patchStrands(m, type, u) {
  const K = LOCKS[type]; m.side = THREE.DoubleSide; m.transparent = m.forceSinglePass = true;
  // Fine flyaways blend over the opaque shells. Writing the depth of
  // a nearly transparent tip brings the stands behind it into focus.
  m.depthWrite = !WOMEN;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uWide: { value: K.wide } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aA,aB,aC; attribute vec2 aBend; attribute vec4 aTint; uniform vec3 uBend; uniform float uWide,uPix,uNear,uCount; varying vec3 vTan; varying vec4 vTint; varying vec2 vOn; varying float vThin;`)
      .replace('#include <begin_vertex>', `float t=position.y;
      // Turn out of the plane of the arch and back again. Short curls
      // hook round the tip, combed strands bend together in small locks.
      vec3 chord=aC-aA, sideDir=normalize(cross(normal,chord)+1.e-7);
      // Hash the instance once along the entire fibre. No dependence
      // on camera or frame. The three offsets are the root, control
      // point and tip deviations from the parent quadratic.
      vec3 rand=fract(vec3(float(gl_InstanceID))*vec3(.1031,.11369,.13787));
      rand+=dot(rand,rand.yzx+19.19);
      rand=fract((rand.xxy+rand.yzz)*rand.zyx);
      vec3 alongDir=cross(sideDir,normal);
      float span=min(${K.curl ? '.00165' : '.00155'},length(chord)*.4);
      vec3 fan=(sideDir*(rand.x-.5)+alongDir*(rand.y-.5))*span;
      vec3 root=aA+fan;
      vec3 mid=aB+fan*1.35+normal*span*(rand.z-.33);
      vec3 tip=aC+fan*1.75+chord*(rand.z-.58)*.26;
      float seed=fract(aTint.w+rand.z);
      float wave=${K.curl ? '(.69+.46*seed)' : '.068*sin(dot(aA,vec3(420.,150.,90.))+.7*seed)'};
      vec3 turn=sideDir*wave*length(chord);
      vec3 on=mix(mix(root,mid,t),mix(mid,tip,t),t)+turn*t*(1.-t)*(1.-2.*t);
      vec3 tangent=mix(mid-root,tip-mid,t)+turn*(.5-3.*t*(1.-t));
      ${K.bundle ? `// Wind round the arch. The envelope and its derivative
      // keep the ends attached and the sheen aligned with the helix.
      float pitch=8.+4.6*aTint.w+2.6*(rand.x-.5);
      float phase=pitch*t+3.14*aTint.w+1.7*(rand.y-.5);
      vec3 radial=sideDir*cos(phase)+normal*sin(phase);
      vec3 slope=pitch*(normal*cos(phase)-sideDir*sin(phase));
      float size=min(.006,length(chord)*(.62+.38*rand.y));
      on+=size*t*(1.-t)*radial;
      tangent+=.5*size*((1.-2.*t)*radial+t*(1.-t)*slope);` : ''}
      vec3 lift=normal*smoothstep(.91,1.,seed)*min(.0038,length(chord)*.63);
      vec3 sway=uBend*mix(aBend.x,aBend.y,t*t)+lift*t*t;
      vec3 tan_=normalize(tangent+(uBend*(aBend.y-aBend.x)+lift)*t+1.e-7);
      vec3 eye=-(modelViewMatrix*vec4(on+sway,1.)).xyz;
      float px=length(eye)*uPix,w=uWide*(.75+.53*rand.y)*(1.-.92*t*t),wide=max(w,px);
      vThin=w/wide*uNear*smoothstep(0.,max(1.,.055*uCount),uCount-float(gl_InstanceID));
      vOn=vec2(position.x,t); vTint=vec4(aTint.rgb*(.62+.82*rand.x),seed); vTan=normalize(normalMatrix*tan_);
      // Match the clearance of the shells above the scalp.
      vec3 transformed=on+normal*.0008+sway+normalize(cross(tan_,transpose(mat3(modelViewMatrix))*eye)+1e-7)*wide*.5*position.x;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      #define FACES_LAMP(d) (dot(geometryNormal,d)>-.35) // as far as RE_Direct_Strand lets light through
      uniform vec3 uRim; uniform float uClay,uFace; varying vec3 vTan; varying vec4 vTint; varying vec2 vOn; varying float vThin; vec3 hairT;`)
      .replace('#include <map_fragment>', `float open=smoothstep(-.15,.75,vOn.y); diffuseColor.rgb=mix(vTint.rgb*mix(.35,1.38,open),vec3(.30),uClay); diffuseColor.a=vThin*(1.-.32*vOn.x*vOn.x)*(1.-smoothstep(.64,1.,vOn.y)*.41)*smoothstep(0.,.12,vOn.y);`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal),nonPerturbedNormal=normal; hairT=normalize(vTan);')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void RE_Direct_Strand(const in IncidentLight l,const in vec3 gp,const in vec3 n,const in vec3 v,const in vec3 cn,const in PhysicalMaterial m,inout ReflectedLight r){
        float nl=dot(n,l.direction),wrap=saturate((nl+.35)/1.35),lit=smoothstep(-.25,.35,nl),tl=dot(hairT,l.direction); vec3 h=normalize(l.direction+v); float a=dot(normalize(hairT+n*.08),h),b=dot(normalize(hairT-n*.14),h);
        r.directDiffuse+=l.color*mix(wrap*wrap,sqrt(max(0.,1.-tl*tl))*wrap,${K.curl ? '.35' : '.22'})*BRDF_Lambert(m.diffuseContribution);
        // Backlit fibres transmit some of the lock colour around
        // the silhouette. The base stays occluded by its neighbours.
        float edge=pow(1.-saturate(dot(n,v)),2.)*saturate(-dot(l.direction,v));
        r.directDiffuse+=l.color*edge*(m.diffuseContribution*.72+.007);
        r.directSpecular+=l.color*lit*(pow(max(0.,1.-a*a),${K.curl ? '52.)*.026' : '76.)*.018'}+pow(max(0.,1.-b*b),12.)*(m.diffuseContribution*.20+.002))*(.3+1.4*vTint.w); }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Strand`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=mix(.45,.95,open); reflectedLight.indirectSpecular*=.35*open; reflectedLight.directDiffuse*=mix(.55,1.,open); reflectedLight.directSpecular*=open;')
      .replace('#include <opaque_fragment>', (WOMEN ? `
        // Offset the highlight along neighbouring fibres. Keep it
        // narrow enough that it separates strands in a dark lock.
        vec3 halfLamp=normalize(normalize(vViewPosition)+vec3(-.50,.68,.54));
        float align=dot(hairT,halfLamp)+.075+.17*(vTint.w-.5);
        float sheen=exp(-55.*align*align);
        outgoingLight+=vec3(.055,.046,.041)*sheen*open*uFace*(.45+vTint.w);` : '') + RIM('diffuseColor.rgb*.8+.02', 'open*.7') + '#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'strands-' + (K.bundle ? 'lock' : K.curl ? 'curl' : 'straight'); return m;
}
// his own dice for it, always the same for the same man
export const lots = p => dice(p, 139);
