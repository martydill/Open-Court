// Hair. Short cuts are the hair in the photograph of the head, with a few thin shells over it that make it stand up a little. The others are a solid mass shaped to the cut, wrapped in shells that are each a slice through curls, twists, cornrows or combed strands.
import { WOMEN } from '../mode.js';
import * as THREE from 'three';
import { clamp, sm } from '../math.js';
import { reuse } from '../render/reuse.js';
import { BARBER, CLOSE, INKED, NOISE, RIM } from '../shaders.js';
import { COMB, edgeAt, lengthAt, shaven } from './barber.js';

// shells: how many up close. core: how much of the height is solid, so nothing shows through from any distance. rough: how dull the surface is.
export const CUTS = {
  fade: { type: 'short', shells: 8, core: 0, rough: .85 }, fro: { type: 'coil', shells: 20, core: .74, rough: .9 }, top: { type: 'coil', shells: 20, core: .80, rough: .9 },
  twist: { type: 'twist', shells: 22, core: .34, rough: .8 }, crop: { type: 'crop', shells: 9, core: 0, rough: .7 }, braids: { type: 'braids', shells: 14, core: 0, rough: .7 }, swept: { type: 'swept', shells: 14, core: .55, rough: .5 }
};

// Every colour a pixel can have, as light; and one number for the place a point is in, the same for points closer than the mesh can tell apart
const LIGHT = Float64Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2), spotOf = (x, y, z) => ((Math.round(x * 2e4) + 65536) * 131072 + Math.round(y * 2e4) + 65536) * 131072 + Math.round(z * 2e4) + 65536;

// Hair grows where the face texture has hair painted. P, N: the head's points and normals, tris: its triangles, im: the face texture. gentle: hair that starts lower at its edge, without a step. bend: what gives the head its shape (skull.js). P is from before that, because heights on the head mean something here; the hair goes through it at the end. cut: from barber.js, if he has been to one; then that says where there is hair.
export function growHair(style, hgt, P, N, uv, tris, im, gentle, bend = p => p, cut = null, comb = 0, gathered = false) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S); const px = g.getImageData(0, 0, S, S).data;
  const look = (u, v) => { const x = clamp(Math.floor(u * S), 0, S - 1), y = clamp(Math.floor((1 - v) * S), 0, S - 1), i = (y * S + x) * 4; return [LIGHT[px[i]], LIGHT[px[i + 1]], LIGHT[px[i + 2]]]; }, paint = v => look(uv[v * 2], uv[v * 2 + 1]), lum = c => c[0] * .3 + c[1] * .5 + c[2] * .2;
  const used = [...new Set(tris)], mean = f => { const s = [0, 0, 0], l = used.filter(f); for (const v of l) paint(v).forEach((x, k) => { s[k] += x / l.length; }); return s; };
  const brow = mean(v => P[v * 3 + 2] > .10 && Math.abs(P[v * 3]) < .03 && P[v * 3 + 1] > 1.90 && P[v * 3 + 1] < 1.925), skin = Math.max(.02, lum(brow));
  // how bright the painted hair is next to the skin; fair hair can't be told from skin by brightness alone
  const hue = mean(v => P[v * 3 + 1] > 1.965), crown = lum(hue), fair = sm(.35, .60, crown / skin);
  const { sides, off, band } = shaven(used.map(v => ({ at: [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], c: paint(v) })), brow, crown, cut || {});
  // how surely each point is scalp, going by its place on the head and by the paint (softened, as the shader does)
  const L = 48; c.width = c.height = L; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, L, L); const soft = g.getImageData(0, 0, L, L).data, ink = v => { const i = (clamp(Math.floor((1 - uv[v * 2 + 1]) * L), 0, L - 1) * L + clamp(Math.floor(uv[v * 2] * L), 0, L - 1)) * 4; return [LIGHT[soft[i]], LIGHT[soft[i + 1]], LIGHT[soft[i + 2]]]; }, gold = brow[2] / Math.max(.002, brow[1]), yellow = c => sm(.96, .87, c[2] / Math.max(.002, c[1]) / gold); // fair hair is yellower than skin
  const scalp = v => { const ax = Math.abs(P[v * 3]), y = P[v * 3 + 1], z = P[v * 3 + 2], line = 1.865 + sm(.045, .085, z) * (.055 + sm(.055, .03, ax) * .012) - sm(-.008, -.026, z) * .080 - sm(-.05, -.09, z) * .012, b = -.010 - .010 * fair, ear = ax > .062 && y < 1.884 ? Math.max(sm(b, b - .008, z), sm(.030, .036, z)) : 1;
    // End pulled hair above the moving neck. Leave the hair a little
    // lower behind the ears, tapering towards the middle of the nape.
    const edge = WOMEN && (style === 'swept' || style === 'twist')
      ? Math.max(line, 1.832 - .014 * sm(.008, .046, ax)) : line;
    return sm(edge - .030, edge - .010, y) * ear;
  };
  const all = P.length / 3, M = new Float64Array(all); for (const v of used) M[v] = scalp(v); const trim = v => lengthAt([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], cut), sure = v => { const m = M[v]; if (cut) return Math.min(m, clamp(edgeAt([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], cut) / .012 + .5, 0, 1), style === 'fade' ? 1 : sm(.1, .7, trim(v))); const c = ink(v); return m * Math.max(1 - sm(.26, .97, lum(c) / skin), fair * sm(.35, .80, m) * yellow(c), sm(1.955, 1.985, P[v * 3 + 1]), sm(.02, -.03, P[v * 3 + 2]) * sm(1.830, 1.865, P[v * 3 + 1])); };
  // how far each point is from the edge of the hair, going over the skin: hair rises from its edge, wherever that is
  // All of this is by a point's number; spot: the first of those in the same place, which speaks for them
  const near = new Map(), spot = new Int32Array(all), hair = new Float64Array(all), D = new Float64Array(all); for (const v of used) { const k = spotOf(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); if (!near.has(k)) near.set(k, v); spot[v] = near.get(k); } for (const v of near.values()) { hair[v] = sure(v); D[v] = hair[v] < .45 ? 0 : 1; }
  const E = new Map(); for (let i = 0; i < tris.length; i += 3) for (let q = 0; q < 3; q++) { const a = spot[tris[i + q]], b = spot[tris[i + (q + 1) % 3]]; if (a !== b) E.set(Math.min(a, b) * all + Math.max(a, b), [a, b, Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2])]); }
  const edges = [...E.values()].filter(([a, b]) => D[a] || D[b]), n1 = edges.length, A = Int32Array.from(edges, e => e[0]), B = Int32Array.from(edges, e => e[1]), far = Float64Array.from(edges, e => e[2]), rise = (x, y, l) => { if (!D[x]) D[y] = Math.min(D[y], l * clamp((hair[y] - .45) / Math.max(.01, hair[y] - hair[x]), 0, 1) + 1e-5); }; for (let i = 0; i < n1; i++) { rise(A[i], B[i], far[i]); rise(B[i], A[i], far[i]); }
  for (let go = true, n = 0; go && n < 40; n++) { go = false; for (let i = 0; i < n1; i++) { const x = D[A[i]], y = D[B[i]], l = far[i]; if (x + l < y) { D[B[i]] = x + l; go = true; } else if (y + l < x) { D[A[i]] = y + l; go = true; } } }
  // each point: where it is, how far and which way the hair stands there, how surely it is scalp, its place in the texture
  const pts = [], at = new Int32Array(all).fill(-1), idx = [];
  const point = v => {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], top = sm(1.905, 1.965, y), w = spot[v] * 3, n = [N[w], N[w + 1], N[w + 2]].map(q => q / 127), o = [x, y - 1.895, z], dist = D[w / 3]; let h, d = n, tuft = 0;
    // round: a dome of that radius, met at the edge of the hair
    const round = r => Math.sqrt(1 - (1 - Math.min(1, dist / r)) ** 2);
    if (style === 'fro') { h = round(.060) * (.55 + .45 * sm(1.83, 1.96, y)); const l = Math.hypot(...o); d = n.map((q, k) => q * .5 + o[k] / l * .5); }
    else if (style === 'top') { const k = sm(1.920, 1.950, y); d = [n[0] * (1 - k) + k * x * 1.3, n[1] * (1 - k) + k, n[2] * (1 - k) + k * (z + .005) * .5]; h = .16 * round(.03) * (1 - k) + k * Math.max(.2, (1.992 + hgt * (.70 + z * .6) - y) / hgt) * round(.022); }
    else if (WOMEN && (style === 'swept' || style === 'twist')) {
      // Pulled back into the tie. Lay the front flat and gather the
      // volume behind the crown instead of lifting the fringe.
      const back = sm(.060, -.080, z), nape = back * sm(1.937, 1.808, y);
      h = round(.026) * ((style === 'twist' ? .38 : .245) + .40 * back) * (1 - .76 * nape);
      d = [n[0], n[1] + .58 * (1 - top), n[2] - .55 * top];
    }
    else if (style === 'twist') { h = round(.035) * (.28 + .72 * sm(1.87, 1.95, y)); d = [n[0], n[1] + .15 * top, n[2]]; }
    else if (style === 'swept') { h = round(.034) * (.26 + .74 * top) * (1 + .22 * sm(.03, .08, z) * top); d = [n[0], n[1] + .30 * top, n[2] - .42 * top]; }
    else if (style === 'braids') {
      // The plait takes up hair gradually as it goes back over the scalp.
      h = WOMEN ? (.055 + .81 * sm(0, .024, dist)) : .25 + .75 * round(.02);
    }
    else if (cut) h = round(.016) * (.05 + .95 * trim(v)) * (.42 + .58 * top); // as close at the sides as the clippers go
    else h = (.25 + .75 * round(.045)) * (.28 + .72 * top) * (1 - .6 * fair); // shorter at the sides, and on heads shaved to a stubble
    // Lift the longer side of a part and lay the other side flatter.
    // Both the shells and the roots of individual hairs use this offset.
    if (comb && style === 'crop') {
      const front = top * sm(-.045, .055, z);
      const part = comb * (sm(-.055, .055, x) - .5);
      h *= 1 + front * (Math.abs(comb) * .85 + 1.5 * part);
      // Even a very short crop has a tuft at the front. Fade it out at the edge.
      tuft = .006 * front * round(.024) * (.65 * Math.abs(comb) + part);
      d = [n[0] + comb * front, n[1], n[2] - .34 * front];
    }
    // Flatten hair where it is pulled tight across the crown. Leave
    // the gathered volume behind the head around the elastic.
    if (gathered) h *= 1 - (style === 'swept' ? .66 : .34) * sm(-.083, .024, z) * (.62 + .38 * top);
    let height = hgt * h + tuft;
    if (gentle && style !== 'braids') height *= .12 + .88 * sm(0, .020, dist);
    const l = height / Math.max(1e-6, Math.hypot(...d)); return { p: [x, y, z], t: d.map(q => q * l), m: M[v], k: hair[spot[v]], e: dist, u: [uv[v * 2], uv[v * 2 + 1]], n: [0, 0, 0] };
  };
  const each = []; for (const v of used) each[v] = point(v);
  // relax the outside of the mass a little, so the head's own bumps and the changes of length don't show as creases
  if (style !== 'top') for (let n = 0; n < 3; n++) { const T = new Float64Array(all * 4), pull = (x, y) => { if (D[x] < .008) return; const { p, t } = each[y], o = x * 4; T[o] += p[0] + t[0]; T[o + 1] += p[1] + t[1]; T[o + 2] += p[2] + t[2]; T[o + 3]++; }; for (let i = 0; i < n1; i++) { pull(A[i], B[i]); pull(B[i], A[i]); } for (const v of used) { const o = spot[v] * 4, t = [T[o], T[o + 1], T[o + 2], T[o + 3]], q = each[v]; if (!t[3]) continue; const w = spot[v] * 3, up = q => (q[0] * N[w] + q[1] * N[w + 1] + q[2] * N[w + 2]) / 127, was = up(q.t); q.t = q.t.map((x, k) => x + (t[k] / t[3] - q.p[k] - x) * .4); const lost = Math.max(0, was * .94 - up(q.t)); q.t = q.t.map((x, k) => x + N[w + k] / 127 * lost); } }
  for (let i = 0; i < tris.length; i += 3) { const t = [tris[i], tris[i + 1], tris[i + 2]]; if (Math.max(M[t[0]], M[t[1]], M[t[2]]) < .06) continue; for (const v of t) { if (at[v] < 0) { at[v] = pts.length; pts.push(each[v]); } idx.push(at[v]); } }
  // normals of the outside of the hair; points in the same place share one, so the texture's seams don't show
  const shade = tri => {
    const weld = new Map(); for (const q of pts) { const k = spotOf(...q.p); if (!weld.has(k)) weld.set(k, [0, 0, 0]); q.n = weld.get(k); q.n.fill(0); }
    for (let i = 0; i < tri.length; i += 3) { const a = pts[tri[i]], b = pts[tri[i + 1]], c = pts[tri[i + 2]], x = a.p[0] + a.t[0], y = a.p[1] + a.t[1], z = a.p[2] + a.t[2], ex = b.p[0] + b.t[0] - x, ey = b.p[1] + b.t[1] - y, ez = b.p[2] + b.t[2] - z, fx = c.p[0] + c.t[0] - x, fy = c.p[1] + c.t[1] - y, fz = c.p[2] + c.t[2] - z, u = ey * fz - ez * fy, v = ez * fx - ex * fz, w = ex * fy - ey * fx, add = n => { n[0] += u; n[1] += v; n[2] += w; }; add(a.n); if (b.n !== a.n) add(b.n); if (c.n !== a.n && c.n !== b.n) add(c.n); }
    for (const n of weld.values()) { const l = 1 / Math.max(1e-12, Math.hypot(...n)); for (let k = 0; k < 3; k++) n[k] *= l; }
  };
  shade(idx);
  // cut every triangle in four and round off the outside, for a smooth outline; the plain version follows it in the index, for players far away
  const fine = [], mid = new Map(), half = (a, b) => {
    const k = Math.min(a, b) * 1e6 + Math.max(a, b); if (mid.has(k)) return mid.get(k); const A = pts[a], B = pts[b], av = (x, y) => x.map((q, i) => (q + y[i]) / 2), tip = q => q.p.map((x, i) => x + q.t[i]), ta = tip(A), tb = tip(B), t = av(ta, tb), lift = [0, 0, 0];
    for (const [T, n] of [[ta, A.n], [tb, B.n]]) { const d = n[0] * (t[0] - T[0]) + n[1] * (t[1] - T[1]) + n[2] * (t[2] - T[2]); for (let i = 0; i < 3; i++) lift[i] -= n[i] * d * .4; }
    const p = av(A.p, B.p), q = { p, t: t.map((x, i) => x + lift[i] - p[i]), m: (A.m + B.m) / 2, k: (A.k + B.k) / 2, e: (A.e + B.e) / 2, u: av(A.u, B.u), n: [0, 0, 0] }; mid.set(k, pts.length); pts.push(q); return pts.length - 1;
  };
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = idx.slice(i, i + 3), d = half(a, b), e = half(b, c), f = half(c, a); fine.push(a, d, f, d, b, e, f, e, c, d, e, f); }
  // Break up the outline in locks. Swept hair follows the comb, while
  // coils bunch in shorter clumps. Work in scalp space across UV seams.
  if (style === 'swept' || style === 'fro' || style === 'twist' || style === 'top') {
    for (const q of pts) {
      const [x, y, z] = q.p, swept = style === 'swept';
      const along = swept ? (y - .15 * z) * 84 : (y - .38 * z) * 235;
      const lock = Math.sin(x * 328 + along + Math.sin(z * 94)) *
        Math.cos(x * 106 - along * .43 + z * (swept ? 36 : 205));
      // Open the crown without widening the temple fade. The coarse
      // shells, fine shells and roots all sample the same clumps.
      const crown = sm(1.887, 1.958, y) * sm(.003, .022, q.e);
      const tuft = Math.sin(x * 184 + z * 126) * Math.cos(132 * y - 208 * z);
      const lift = WOMEN ? (swept ? .04 : .14) : style === 'twist' ? .78 : swept ? .14 : .27;
      const scale = 1 + crown * Math.min(1, .032 / hgt) *
        (lift + (swept ? .12 : .28) * lock + (swept ? .06 : .19) * tuft);
      for (let i = 0; i < 3; i++) q.t[i] *= scale;
    }
  }
  shade(fine);
  const G = new THREE.InstancedBufferGeometry(), put = (n, f, k) => { const a = new Float32Array(pts.length * k); pts.forEach((q, i) => { const v = f(q); if (k > 1) a.set(v, i * k); else a[i] = v; }); G.setAttribute(n, new THREE.BufferAttribute(a, k)); }; for (const q of pts) { q.at = bend(q.p); const tip = bend(q.p.map((x, k) => x + q.t[k])); q.t = tip.map((x, k) => x - q.at[k]); } put('position', q => q.at, 3); put('aHome', q => q.p, 3); put('normal', q => q.n, 3); put('aT', q => q.t, 3); put('aM', q => q.m, 1); put('uv', q => q.u, 2); G.setIndex(reuse(fine).concat(reuse(idx)));
  G.root = { pts, tris: fine }; G.look = look; // for the single hairs (strands.js)
  G.fine = fine.length; G.skin = skin; G.brow = brow; G.gold = gold; G.sides = sides; G.off = off + band; G.fair = fair; G.paint = crown; G.crown = hue; G.coarse = idx.length;
  return G;
}

// What the hair looks like at one place in the mass. s: height through the loose outer part, 0 at the core and 1 at the tips.
// Sets dens (hair where it beats th), mid (the shape of the locks, used for light and shade) and tone (how light or dark this strand is).
const FIELD = {
  // tight curls: a cloud of small tufts
  coil: `vec3 q=vQ*360.; q+=(vec3(vn3(q*.45+3.),vn3(q*.45+17.),vn3(q*.45+31.))-.5)*2.6; float a=lod(vn3(q),fw*360.),b=lod(vn3(q*2.3+5.),fw*830.),c=lod(vn3(vQ*150.),fw*150.); mid=a*.55+c*.45; dens=a*.46+b*.26+c*.28; th=.17+s*.44; strand=.45*a+.55*b; tone=.85+.60*strand+.20*c;`,
  // two-strand twists: tapering ropes that lean this way and that
  twist: `
    // A twist winds around the scalp normal. Evaluate the same helix
    // at each shell height, with a separate pitch and lean per lock.
    vec3 axis=normalize(P-vec3(0.,1.886,.002));
    vec3 lean=vec3(vn3(P*38.),vn3(P*38.+9.),vn3(P*38.+21.))-.5;
    vec4 c=cell((P+.014*lean*vS*vS)*116.);
    vec3 arm=c.xyz-axis*dot(axis,c.xyz), turn=cross(axis,arm);
    float pitch=mix(510.,870.,c.w);
    float phase=vS*vL*pitch+c.w*24.;
    vec3 rope=arm*cos(phase)+turn*sin(phase);
    float radius=length(c.xyz);
    float twist=dot(rope,normalize(vec3(.71,.43,.5)));
    float ridge=1.-smoothstep(.011,.30,abs(twist));
    float clump=lod(vn3(rope*5.+c.w*17.),fw*530.);
    // Fine fibres wind together into the ridge. Filter by the
    // footprint across the lock, rather than its whole projected area.
    float fibre=lod(vn3(rope*13.+c.w*31.),fw*1040.);
    float filament=lod(vn(vec2(twist*23.+c.w*31.,radius*4.+phase*.12)),fw*1420.);
    float fuzz=lod(vn3(vQ*970.+c.w*13.),fw*970.);
    strand=.16*clump+.32*fibre+.22*fuzz+.30*filament;
    mid=1.-radius*1.13;
    dens=mid-.12*ridge+.27*(clump-.5)+.31*(fuzz-.5)+.18*(fibre-.5);
    th=.05+s*s*(.34+.34*c.w);
    tone=(.52+.57*c.w+1.21*(strand-.37)+.39*clump)*(1.-.31*ridge);
    tone*=mix(1.,.6+.86*filament,1.-far);
    mid=mix(.55,mid-.067*ridge+.105*(clump-.5)+.078*(strand-.5),1.-far*.75);
    hairT=normalize(normalMatrix*(axis+turn*pitch/116.+lean*.32));`,
  // cornrows: plaits running from the hairline to the neck, with bare partings between
  braids: WOMEN ? `
    // Two sections cross alternately at the centre of each plait.
    // Offset adjacent plaits along the comb line so the crossings
    // do not form bands across the head. Filter twists at a distance.
    vec2 w=comb(P);
    float drift=(vn(w*vec2(4.,31.))-.5)*.14;
    float u=12.*w.x+.5+drift, side=fract(u)-.5;
    float lock=floor(u), width=abs(side)*2.;
    float phase=w.y*122.+h11(lock)*3.+.95*abs(side)+.25*sign(side);
    float arc=.5+.5*cos(6.283185*phase);
    float twist=lod(arc,fw*220.);
    float fibre=lod(vn(vec2(54.*u,phase*2.+vS)),fw*860.);
    float ridge=sqrt(max(0.,1.-width*width*1.13));
    row=mix(1.-smoothstep(.70,.95,width),.90,.83*far);
    mid=ridge*(.71+.23*twist+.06*fibre);
    dens=mid+.17*(fibre-.5)+.24*far;
    th=.05+vS*.78;
    strand=.68*fibre+.32*twist;
    tone=.64+.50*fibre+.32*twist;` : `vec2 w=comb(P); float rw=w.x*10.+.5,rf=abs(fract(rw)-.5)*2.,pl=w.y*105.,v=abs(fract(pl+rf*.55)-.5)*2.,sd=abs(fract(pl*.5+rf*.4)-.5)*2.; float ln=lod(vn3(vec3(w.x*900.,w.y*260.,3.)),fw*800.); row=mix(1.-smoothstep(.62,.86,rf),.85,.8*far); mid=sqrt(max(0.,1.-rf*rf*1.35))*(.70+.30*mix(v,.5,far)); dens=mid+(ln-.5)*.12+.22*far; th=.06+vS*.80; strand=.65*ln+.35*sd; tone=.66+.38*ln+.30*sd;`,
  // combed back: strands lie along the head, gathered into locks
  swept: `vec2 w=comb(vQ);
    // Neighbouring locks curve together, but the fine strands drift apart.
    float flow=vn(w*vec2(8.,21.))-.5;
    w.x+=flow*.070+(vn(w*vec2(26.,38.)+5.)-.5)*.024;
    float lock=lod(vn(w*vec2(37.,22.)),fw*205.);
    float tuft=lod(vn(w*vec2(102.,38.)+lock),fw*530.);
    float thread=lod(vn(w*vec2(204.,48.)+vec2(tuft,vS*4.)),fw*980.);
    float loose=lod(vn3(vec3(w*vec2(303.,88.),vS*24.)),fw*1510.);
    // Use the projected width across the lock. Along its length a
    // shallow viewing angle can still resolve individual hairs.
    float phase=w.x*182.+tuft*1.4+flow*3.;
    float fibre=lod(vn(vec2(phase,w.y*67.)),fwidth(phase));
    strand=.34*thread+.18*tuft+.12*loose+.36*fibre;
    mid=.5+.40*(lock-.5)+.28*(tuft-.5)+.13*(thread-.5);
    dens=.19*lock+.23*tuft+.29*thread+.29*loose;
    th=.15+s*.46;
    tone=.94+.39*(strand-.5)+.54*(fibre-.5)+.09*(lock-.5);`,
  // Cut close. The colour is the photograph's, so these only say where there is a hair: curls too tight to see one by one
  short: `vec3 q=vQ*520.; q+=(vec3(vn3(q*.5+3.),vn3(q*.5+17.),vn3(q*.5+31.))-.5)*2.; float a=lod(vn3(q),fw*520.),b=lod(vn3(q*2.4+5.),fw*1250.); mid=.5+(a-.5)*.5; dens=a*.52+b*.48; th=.26+s*.40; strand=.55*a+.45*b; tone=.64+.72*strand;`,
  // short and straight: hairs that lie away from the crown
  crop: `vec2 w=crown(P); float sh=floor(vS*30.+.5),pr=fw/max(.02,length(P.xz-vec2(0.,-.03))); w.x+=(vn3(P*30.)-.5)*.10+(vn3(P*110.+7.)-.5)*.02; float a=lod(vn3(vec3(w.x*130.,w.y*70.,sh)),pr*80.),b=lod(vn3(vec3(w.x*300.,w.y*120.,sh+31.)),pr*170.); mid=.5+(a-.5)*.35; dens=a*.5+b*.5; th=.24+s*.42; tone=.74+.30*a+.26*b; strand=a*.4+b*.6;`
};

// Longer hair hides the photograph under a mass of its own
const LONG_HAIR = (type, under) => `
      // the hairline follows the one painted on the head
      vec3 lc=texture2D(tHead,vU,4.4).rgb; float ln=dot(lc,vec3(.3,.5,.2)),pt=1.-smoothstep(.26,.97,ln/uSkin); pt=max(pt,uFair*smoothstep(.35,.80,vM)*smoothstep(.96,.87,lc.b/max(lc.g,.002)/uGold)); float hm=vM*max(max(pt,smoothstep(1.955,1.985,P.y)),smoothstep(-.02,.03,-P.z)*smoothstep(1.830,1.865,P.y)); /* the crown and the back of the head always have hair, however faint the paint */ if(uTrim.x>.5) hm=vM*barbered(P,fw)*smoothstep(.35,.85,fadeAt(P)); else if(vS>.01) hm=max(hm,smoothstep(.0025,.0070,vL*vS)); /* hair that stands clear of the skin is never cut short */ if(uBand>.5) hm*=1.-smoothstep(1.922,1.925,P.y-.126*(P.z-.02))*(1.-smoothstep(1.949,1.952,P.y-.126*(P.z-.02)));
      ${WOMEN ? `// Break up the line of the first roots using the same
      // coordinates on each shell. Reduce the disturbance in the distance.
      float roots=vn3(P*vec3(340.,194.,270.))-.5;
      hm=clamp(hm+roots*.42*(1.-far)*4.*hm*(1.-hm),0.,1.);` : ''}
      // it thins out and gets shorter towards the edge
      float ed=vn3(P*vec3(1500.,420.,1500.))*.65+vn3(P*vec3(2900.,800.,2900.))*.35,aw=max(.06,min(fw*40.,.30)),edge=mix(smoothstep(ed*.60+.05,ed*.60+.65,hm),smoothstep(.25,.60,hm),far);
      th+=(1.-smoothstep(.05,.80,hm))*.85; float al=vS<.01?mix(smoothstep(ed*.60-.10,ed*.60+.70,hm),smoothstep(.10,.75,hm),far)*${type === 'braids' ? 'mix(.55,1.,row)' : '1.'}:max(smoothstep(th-aw,th+aw,dens),${type === 'braids' ? '0.' : 'step(s,.001)*smoothstep(.45,.75,hm)'})*edge*smoothstep(vS*.45-.08,vS*.45+.15,hm);
      if(al<.10) discard; diffuseColor.a=al;
      // light finds its way into the mass, and further into fair hair
      open=vS<.01?.12:mix(.45,1.,sqrt(s)); ${under ? 'open=.15;' : 'open=mix(open,1.,.55*smoothstep(.04,.30,dot(uCol,vec3(.3,.5,.2))));'} // where the paint is much darker than the hair, the sideburns take its colour; bleached hair is dark all round the sides, and at the roots
      vec3 col=mix(uCol,vec3(.022,.014,.010),uDark*max(1.-smoothstep(0.,uBleach>.5?.045:.075,P.y-(uBleach>.5?1.905:1.850)+(vn3(P*260.)-.5)*.022),.75*uBleach*(1.-smoothstep(0.,.5,s)))); diffuseColor.rgb=col*mix(.5,1.,open)*tone*(.70+.66*mid); ${type === 'braids' ? 'if(vS<.01) diffuseColor.rgb=mix(uScalp*.62,diffuseColor.rgb,row);' : ''} diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30),uClay);`;
// The rest of what a shell shows, after FIELD. Short hair is wherever the photograph has some, a hair at a time, so its edge is as ragged as the real one
const PHOTO = (type, under) => `
      float hm; vec4 pic=vec4(0.); if(uTrim.x>.5) hm=barbered(P,fw); else { pic=texture2D(tHead,vU); closeUp(vU); pic=mix(pic,texture2D(tNear,gQ),gK); float at=scalpAt(P)*smoothstep(1.800,1.840,P.y); hm=massed(inked(texture2D(tHead,vU,1.5).rgb,P,at),texture2D(tHead,vU,4.).rgb,P,at); } if(uBand>.5) hm*=1.-smoothstep(1.922,1.925,P.y-.126*(P.z-.02))*(1.-smoothstep(1.949,1.952,P.y-.126*(P.z-.02)));
      float aw=max(.07,min(fw*60.,.30)),al=smoothstep(th-aw,th+aw,dens-(1.-smoothstep(.10,.85,hm))*.5)*smoothstep(.04,.30,hm)*mix(1.,uTrim.x>.5?.50:.04,smoothstep(.25,.70,abs(dot(normalize(vNormal),normalize(vViewPosition))))); /* mostly along the outline: from above it is the photograph that shows */ al+=(lod(vn3(vQ*1100.+vS*7.3),fw*950.)-.5)*.34*smoothstep(.0002,.0005,fw)*step(.02,al); /* or each shell would end in a line of its own */ ${type === 'crop' ? 'al*=1.-uNear; /* close by, single hairs take over (strands.js) */' : ''} if(al<.06) discard; diffuseColor.a=al; open=mix(.85,1.,vS); ${under ? 'open*=.6;' : ''}
      vec3 col=min(pow(pic.rgb,vec3(.93))*vec3(1.08,1.07,1.07)*uTone,vec3(.78,.62,.54)); col=uTrim.x>.5?hairTone(P)*(1.+.5*waves(P)):dye(col,pic.rgb,1.,P); if(uTrim.x<.5) col=mix(col,uCol*(.7+.6*dens),(1.-uInk.z)*smoothstep(1.4,3.2,dot(pic.rgb,vec3(.3,.5,.2))/max(uInk.y,.002))); /* where skin shows through dark hair in the picture, the hair itself is no lighter */ diffuseColor.rgb=mix(col*tone,vec3(.30),uClay);`;

const inPhoto = type => type === 'short' || type === 'crop';
// How many shells to draw: n of them, but for the one on the scalp where the photograph shows there instead. inner: the inside of the hair, seen where it stands off the head. Only its solid part shows, which is the lowest loose shell and any within .02 of it.
export function layer(hair, inner, u, n, type) { u.uShells.value = n; hair.instanceCount = inPhoto(type) ? n - 1 : n; inner.instanceCount = (1 - Math.max(u.uCore.value, .12)) / Math.max(1, n - 2) < .02 ? 2 : 1; }
// under: the inside. It is drawn by itself, so that the rest can do without their backs.
export function patchHair(m, u, type, under) {
  const twisted = type === 'twist', combed = !['coil', 'twist', 'short'].includes(type), photo = inPhoto(type); m.side = under ? THREE.BackSide : THREE.FrontSide;
  const pulled = WOMEN && type === 'swept', centre = pulled ? '1.89' : '1.80';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aT,aHome; attribute float aM; varying float vS,vM,vL; varying vec2 vU; varying vec3 vRest,vQ; uniform float uShells,uCore,uBand; uniform vec3 uBend;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      // the outermost shell is drawn first, so what it covers costs little; the last one lies on the scalp
      { float i=${under ? 'uShells-2.-float(gl_InstanceID)' : 'float(gl_InstanceID)'}; vS=i>uShells-1.5?0.:1.-i/max(1.,uShells-2.)*(1.-max(uCore,.12)); } vM=aM; vU=uv; vL=length(aT); vRest=aHome; vec3 off=aT*vS;
      // a headband presses it flat, and it springs back up on either side
      if(uBand>.5){ float t=aHome.y-.126*(aHome.z-.02),k=mix(.10,1.,smoothstep(-.002,.012+vL*.5,max(1.919-t,t-1.955))); off*=k; vL*=k; } off+=normal*.0008; vQ=aHome+off; transformed+=off+uBend*vS*vS*vL*18.;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      #define FACES_LAMP(d) (dot(geometryNormal,d)>-.35) // as far as RE_Direct_Hair lets light through
      varying float vS,vM,vL; varying vec2 vU; varying vec3 vRest,vQ; uniform float uClay,uSkin,uBand,uFair,uCore; uniform vec3 uCol,uRim,uScalp; uniform float uFace; uniform float uBleach,uDark,uNear; uniform sampler2D tHead; uniform mat3 normalMatrix; ${photo ? 'uniform vec3 uTone;' + CLOSE : ''} ${INKED} ${NOISE} ${BARBER}
      float mid=0.,strand=.5,open=1.; vec3 hairT=vec3(0.);
      // detail finer than a pixel settles to its average instead of flickering
      float lod(float v,float w){ return mix(v,.5,smoothstep(.35,1.1,w)); }
      // nearest twist: the way to its middle, and a number of its own
      vec4 cell(vec3 p){ vec3 i=floor(p),f=fract(p); float d=9.; vec4 r=vec4(0.); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z),o=vec3(h31(i+g),h31(i+g+7.3),h31(i+g+13.1)),e=g+o*.7+.15-f; float k=dot(e,e); if(k<d){ d=k; r=vec4(e,o.x); } } return r; }
      // Longitude around the comb direction separates locks. The strands
      // from the nape and forehead converge at the back of the head.
      const vec3 COMB=vec3(${pulled ? COMB.join(',') : '0.,-.148,-.989'});
      vec2 comb(vec3 p){ p.y-=${centre}; float k=dot(p,COMB); return vec2(atan(p.x,p.y-COMB.y*k),k+.537); }
      vec2 crown(vec3 p){ p-=vec3(0.,1.90,-.03); return vec2(atan(p.x,p.z),.095*acos(clamp(p.y/length(p),-1.,1.))+.537); }`)
      .replace('#include <map_fragment>', `
      vec3 P=vRest; float fw=length(fwidth(vRest)),far=smoothstep(.0009,.0030,fw),dens=0.,th=0.,tone=1.,row=1.,s=max(0.,(vS-uCore)/(1.-uCore));
      { ${FIELD[type]} }
${photo ? PHOTO(type, under) : LONG_HAIR(type, under)}`)
      .replace('#include <normal_fragment_maps>', `{
        // Vary the sheen between small locks without moving the roots as the head turns.
        float lockTone=(vn3(vRest*vec3(195.,105.,195.))-.5)*(1.-far);
        strand=clamp(strand+lockTone*.56,0.,1.);
        diffuseColor.rgb*=1.+lockTone*.68;
        vec3 gx=dFdx(vRest),gy=dFdy(vRest); float dx=dFdx(mid),dy=dFdy(mid); vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); vec3 r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); vec3 g=(r1*dx+r2*dy)*sign(dt)/max(abs(dt),1e-9); float k=${type === 'swept' ? '.0011' : type === 'crop' ? '.0060' : type === 'short' ? '.0022' : twisted ? '.0028' : '.0045'},gl=length(g)*k; normal=normalize(normal-g*k*min(1.,.9/max(gl,1e-4))*(1.-.6*far));
        ${combed ? `vec3 pl=normalMatrix*${type === 'crop' ? 'cross(vec3(0.,-1.,0.),vec3(P.x,0.,P.z+.03))' : `cross(COMB,vec3(P.x,P.y-${centre},P.z))`}; hairT=normalize(cross(normal,normalize(pl))+normal*(strand-.5)*${type === 'crop' ? '.30' : '.68'});` : ''} }`)
      // light glances off strands in bands across them, and gets through curls rather than stopping at their edge
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void RE_Direct_Hair(const in IncidentLight l,const in vec3 gp,const in vec3 n,const in vec3 v,const in vec3 cn,const in PhysicalMaterial m,inout ReflectedLight r){
        float nl=dot(n,l.direction),wrap=saturate((nl+.35)/1.35); vec3 h=normalize(l.direction+v);
        ${twisted ? `
        // The narrow, neutral reflection and broader tinted one are
        // separated along the fibre. Stray hairs carry the rim light.
        float tl=dot(hairT,l.direction), lit=smoothstep(-.20,.44,nl);
        float a=dot(normalize(hairT+n*.12),h), b=dot(normalize(hairT-n*.23),h);
        float shine=pow(max(0.,1.-a*a),58.);
        float scatter=pow(max(0.,1.-b*b),13.);
        r.directDiffuse+=l.color*wrap*mix(wrap,sqrt(max(0.,1.-tl*tl)),.44)*BRDF_Lambert(m.diffuseContribution);
        r.directSpecular+=l.color*lit*(.08+2.3*strand*strand)*(.014*shine+(.002+.21*m.diffuseContribution)*scatter);`
        : combed ? `float tl=dot(hairT,l.direction),lit=smoothstep(-.25,.35,nl); vec3 t1=normalize(hairT+n*.10),t2=normalize(hairT-n*.16); float a=dot(t1,h),b=dot(t2,h);
        r.directDiffuse+=l.color*mix(wrap*wrap,sqrt(max(0.,1.-tl*tl))*wrap,.6)*BRDF_Lambert(m.diffuseContribution);
        r.directSpecular+=l.color*lit*${type === 'crop' ? '(pow(max(0.,1.-b*b),16.)*(m.diffuseContribution*.16+.0045))' : '(pow(max(0.,1.-a*a),58.)*.009+pow(max(0.,1.-b*b),12.)*(m.diffuseContribution*.12+.002))'}*(.13+2.25*strand*strand);`
        : `r.directDiffuse+=l.color*wrap*wrap*BRDF_Lambert(m.diffuseContribution); float d=saturate(dot(n,h)); r.directSpecular+=l.color*saturate(nl)*(pow(d,12.)*(.005+m.diffuseContribution*.10)+pow(d,46.)*.036*strand*strand);`} }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Hair`)
      .replace('#include <aomap_fragment>', `float ao=mix(.30,1.,open)*(.6+.6*mid); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*${photo ? '.30' : combed ? '.45' : '.25'}; reflectedLight.directSpecular*=ao; reflectedLight.directDiffuse*=mix(.35,1.,open)*(.7+.5*mid);
      ${WOMEN && combed ? `
        vec3 halfLamp=normalize(geometryViewDir+vec3(-.50,.68,.54));
        float align=dot(hairT,halfLamp)+.12;
        float shimmer=vn3(vRest*vec3(2850.,410.,1010.))-.5;
        float sheen=exp(-35.*pow(abs(align+.14*shimmer),2.))*(.20+.88*strand);
        reflectedLight.directSpecular+=vec3(.093,.079,.068)*ao*open*sheen*uFace;` : ''}`).replace('#include <opaque_fragment>', RIM('diffuseColor.rgb*.8+.02', 'open*.7') + '#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'hair-' + type + (under ? '-under' : ''); return m;
}
