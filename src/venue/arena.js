// Arena: bowl, animated crowd, lighting rig, LED boards, scoreboard. Everything is built in code.
import * as THREE from 'three';
import { NOISE, PALETTE, patchCourt } from '../shaders.js';
import { buildFans, CREW } from './fans.js';
import { courtArt, centerArt, WOODS } from '../art/court.js';
import { logo } from '../art/logos.js';
import { canvas, ctex } from '../art/canvas.js';
import { buildHoop } from './hoop.js';
import { bowlChairs, buildChairs } from './chairs.js';
import { FLOOR, recede } from '../render/order.js';
import { behindBench, buildCourtside } from './courtside.js';
import { cutRows, edge, HX, HZ, ROUND, seatAt } from './bowl.js';
import { boardLights, boardMaterial } from './led.js';
import { LOWER, PANEL_LIGHT, UPPER_LIGHT, ribbon } from './spill.js';
import { buildRig, hang } from './rigging.js';
import { LANES, routes, walk } from './aisles.js';
import { buildStairs, ushers } from './stairs.js';
import { buildClutter } from './clutter.js';
import { free } from './practice/site.js';
import { CUSHION, Press } from '../animation/press.js';
import { paintSponsor, sponsorsOf } from '../art/sponsors.js';
import { lum, lin } from '../game/league.js';
import { dice } from '../math.js';
import { CONF, DIVS, LEAGUE } from '../game/league.js';
const DV = t => DIVS[t.conf][t.div].toUpperCase(), CONFN = t => CONF[t.conf].toUpperCase();
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const FONT = t => `"${t.kit.font}", Anton, Impact, sans-serif`, mixc = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export function buildArena(world, tex, rimZ, U, team, away, phone) {
  const A0 = team.arena, TEAL = team.court.paint, ORG = lum(team.col[1]) > .02 && lum(team.col[1]) < .75 ? team.col[1] : team.col[2], seatC = lin(A0.seat), warm = lin(A0.light), club = lin(lum(team.col[0]) < .02 ? ORG : team.col[0]), scene = new THREE.Group(); world.add(scene); tex.wood.keep = tex.crowd.keep = true;
  const base = rimZ + 1.6, zc = base - 14.325, out = { update: [], lights: [] };
  // ---- court
  const mid = ctex(centerArt(team, phone ? 768 : 1024)), art = ctex(courtArt(team, phone ? 1400 : 2048));
  U.uZc.value = zc;
  const floorM = patchCourt(new THREE.MeshStandardMaterial({ map: tex.wood, roughness: 1, envMapIntensity: 1 }), Object.assign(U, { uWood: { value: tex.wood }, uLogo: { value: mid }, uArt: { value: art }, uTint: { value: new THREE.Vector3(...WOODS[team.court.wood]) }, uRimZ: { value: rimZ } }));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 42), floorM); floor.rotation.x = -Math.PI / 2; floor.position.z = zc; floor.receiveShadow = true; floor.renderOrder = FLOOR; world.add(floor); out.floor = floor;

  // ---- bowl: rounded-rectangle rings extruded into rows
  const hx = HX, hz = HZ;
  const ring = (d, n) => { const r = 2.2 + d, X = hx + d, Z = hz + d, sx = X - r, sz = Z - r, q = Math.PI * r / 2, L = 4 * (sx + sz) + 4 * q, P = []; for (let i = 0; i < n; i++) { let s = i / n * L, x, z, nx, nz; const segs = [[2 * sz, 0], [q, 1], [2 * sx, 2], [q, 3], [2 * sz, 4], [q, 5], [2 * sx, 6], [q, 7]]; let k = 0; while (s > segs[k][0] && k < 7) { s -= segs[k][0]; k++; } const a = s / r;
      if (k == 0) { x = X; z = -sz + s; nx = 1; nz = 0; } else if (k == 1) { nx = Math.cos(a); nz = Math.sin(a); x = sx + r * nx; z = sz + r * nz; } else if (k == 2) { x = sx - s; z = Z; nx = 0; nz = 1; } else if (k == 3) { nx = -Math.sin(a); nz = Math.cos(a); x = -sx + r * nx; z = sz + r * nz; } else if (k == 4) { x = -X; z = sz - s; nx = -1; nz = 0; } else if (k == 5) { nx = -Math.cos(a); nz = -Math.sin(a); x = -sx + r * nx; z = -sz + r * nz; } else if (k == 6) { x = -sx + s; z = -Z; nx = 0; nz = -1; } else { nx = Math.sin(a); nz = -Math.cos(a); x = sx + r * nx; z = -sz + r * nz; } P.push([x, z + zc, nx, nz]); } return [P, L]; };
  const rows = [], shape = A0.shape, deck = (n, d0, y0, dd, dy, u, curve = .004) => { for (let i = 0; i < n; i++) rows.push({ d: d0 + i * dd, y: y0 + i * dy + i * i * curve, u }); return rows[rows.length - 1]; }; let top, cut;
  if (shape === 'steep') { top = deck(18, .55, .12, .86, .40, 0, .006); cut = rows.length; deck(22, top.d + 2.0, top.y + 3.0, .80, .62, 1); } else if (shape === 'club') { top = deck(15, .55, .12, .86, .36, 0); cut = rows.length; deck(17, top.d + 3.6, top.y + 6.4, .84, .56, 1); } else if (shape === 'low') { top = deck(19, .55, .12, .88, .34, 0); cut = rows.length; } else { top = deck(24, .55, .12, .86, .36, 0); cut = rows.length; deck(17, top.d + 4.2, top.y + 5.6, .84, .56, 1); }
  const pos = [], col = [], idx = [], low = cutRows(rows); const quad = (a, b, c, d, k) => { const o = pos.length / 3; pos.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) col.push(...k); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  // open: the tunnels go through here
  const strip = (d0, y0, d1, y1, k, open) => { const A = edge(d0), B = edge(d1); A.forEach((a, i) => { if (open && a[3] === 1) return; const j = (i + 1) % A.length; quad([a[0], y0, a[1] + zc], [A[j][0], y0, A[j][1] + zc], [B[j][0], y1, B[j][1] + zc], [B[i][0], y1, B[i][1] + zc], k); }); };
  // how much light reaches row i: some by the floor, and soon very little, so that the court is the bright place and the players stand out from the stands
  const reach = i => rows[i].u ? .09 : THREE.MathUtils.lerp(1.5, .16, Math.pow(i / cut, .55));
  const dimc = (c, k) => c.map(x => .004 + x * k), up = rows[cut], last = rows[rows.length - 1], wallY = last.y + (shape === 'low' ? 11 : 9);
  rows.forEach((r, i) => { const n = rows[i + 1], k = r.u ? .15 : .42 * reach(i); strip(r.d - .1, r.y, r.d + .76, r.y, [.020 * k, .021 * k, .024 * k], i < low); if (n && n.u === r.u) strip(r.d + .76, r.y, r.d + .76, n.y, dimc(seatC, .42 * k), i < low); });
  strip(rows[0].d - .1, 0, rows[0].d - .1, rows[0].y, dimc(seatC, .3), true);
  if (up) { const f = shape === 'club' ? 5.2 : up.y - top.y - (shape === 'steep' ? 2.0 : 3.1); strip(top.d + .8, top.y, top.d + .8, top.y + f, dimc(seatC, .10)); strip(top.d + .8, top.y + f, up.d - .5, top.y + f, [.004, .004, .005]); strip(up.d - .5, top.y + f, up.d - .5, up.y + .9, dimc(seatC, .16)); }
  if (shape === 'club') { const [P] = ring(top.d + .72, 72); P.forEach((q, i) => { if (i % 6 === 5) return; const n = P[(i + 1) % 72], h = [.55, .8, .35, 1, .65][i * 7 % 5], c = mixc(warm, club, i % 6 === 0 ? .55 : .12).map(x => x * h * .30); for (const l of [0, 1]) quad([q[0], top.y + .55 + l * 2.25, q[1]], [n[0], top.y + .55 + l * 2.25, n[1]], [n[0], top.y + 2.35 + l * 2.25, n[1]], [q[0], top.y + 2.35 + l * 2.25, q[1]], c); }); }
  strip(last.d + .8, last.y, last.d + .8, wallY, shape === 'low' ? dimc(seatC, .16) : [.003, .003, .004]);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); bg.setIndex(idx); bg.computeVertexNormals();
  const upper = ribbon(shape, up, last);
  const spill = {
    uLedOn: U.uLedOn, uZc: U.uZc, uLower: U.uLower, uUpper: { value: new Float32Array(24) },
    uRibbon: { value: new THREE.Vector4(ROUND + upper.d, upper.bottom, upper.top, upper.brightness) }
  };
  // The long concrete faces span several panels. Evaluate the falloff
  // per pixel here so neighbouring ads don't blend across a whole wall.
  scene.add(new THREE.Mesh(bg, new THREE.ShaderMaterial({
    vertexColors: true, side: THREE.DoubleSide, uniforms: spill,
    vertexShader: `varying vec3 vWall,vTone;
      void main(){ vWall=position; vTone=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `${PANEL_LIGHT}${UPPER_LIGHT}
      varying vec3 vWall,vTone;
      void main(){ gl_FragColor=vec4(vTone+(.13+min(vTone,vec3(.08)))*ribbonLight(vWall),1.); }`
  })));

  // ---- crowd: instanced billboards playing captured sit / clap / cheer frames
  const R = dice(77), I = { p: [], a: [], t: [] };
  const front = []; const seat = (x, y, z, l, face) => { I.p.push(x, y, z, face); I.a.push(Math.floor(R() * 24), R() * 9, R(), .92 + R() * .16); const g = R(); I.t.push(l * (.8 + g * .45), R(), R()); };
  rows.forEach((r, i) => { const n0 = Math.floor(ring(r.d + .3, 4)[1] / .56), [P] = ring(r.d + .3, n0); P.forEach((q, j) => { if (!seatAt(q[0], q[1] - zc, i < low) || R() < .045) return; if (i < 5 && Math.abs(q[0]) < 1.5 && (q[1] > base || q[1] < 2 * zc - base)) return; const fall = reach(i); if (i < (phone ? 3 : 5) && tex.fans) { const an = Math.atan2(q[0] / hx, (q[1] - zc) / hz); front.push([q[0] + (R() - .5) * .06, r.y - .02, q[1] + (R() - .5) * .06, Math.atan2(-q[2], -q[3]), fall, Math.floor((an / Math.PI + 1) * 11.999), i ? 0 : behindBench(q[0], q[1] - zc, j)]); return; } seat(q[0] + (R() - .5) * .1, r.y - .04, q[1] + (R() - .5) * .1, fall * 1.4, Math.atan2(q[2], q[3])); }); });
  bowlChairs(scene, front, seatC);
  for (const [x, y, z, yaw, k] of ushers(rows)) front.push([x, y, z + zc, yaw, reach(0) * .9, 24 + k, CREW, true]);
  // team benches in front of the first row, on the side the camera sees. Who sits there is up to render/sideline.js
  out.bench = buildChairs(scene, zc, [{ team, e: 1 }, { team: away, e: -1 }], dice(41));
  const cg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1.6, 2.4); cg.index = pl.index; cg.attributes.position = pl.attributes.position; cg.attributes.uv = pl.attributes.uv; cg.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(I.p), 4)); cg.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(I.a), 4)); cg.setAttribute('iT', new THREE.InstancedBufferAttribute(new Float32Array(I.t), 3)); cg.instanceCount = I.p.length / 4;
  const trips = routes(rows, front, zc, reach), tripData = () => ({ value: new Float32Array(LANES * 4) });
  const crowdU = {
    ...spill,
    uBall: { value: V(0, 1, zc) }, uPlay: { value: new THREE.Vector4(0, 0, 5, 0) },
    uGoal: { value: -1 }, uShow: { value: 1 }, uAt: tripData(), uGait: tripData(), uFeet: tripData(),
    map: { value: tex.crowd }, uT: { value: 0 }, uHype: { value: 0 }, uFl: { value: 0 }, uDim: { value: 1 }, uClay: U.uClay, uTm: { value: new THREE.Vector3(...club) }, uTa: { value: new THREE.Vector3(...lin(lum(away.col[0]) < .02 ? away.col[1] : away.col[0])) } };
  out.walk = (time, calm) => {
    for (const trip of trips) walk(trip, calm ? -trip.delay : time, crowdU.uAt.value, crowdU.uGait.value, crowdU.uFeet.value);
  };
  out.walk(0, true);
  const crowdM = new THREE.ShaderMaterial({ uniforms: crowdU, side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: `${PANEL_LIGHT}${UPPER_LIGHT}
    varying vec3 vSpill; attribute vec4 iP,iA;attribute vec3 iT;varying vec2 vU;varying vec3 vL;varying float vH;varying float vSd;varying float vX;varying float vUp;uniform float uT,uHype;
    void main(){ float up=step(iA.z,uHype*1.15-.08); float tt=uT*(8.+iA.y*.35)+iA.y*3.; float f=mod(floor(tt),16.);f=f>8.?16.-f:f; float sit=floor(mod(uT*.23+iA.y,3.)); float fr=mix(sit,3.+f,up);
     float cx=mod(iA.x,2.)*12.+fr, cy=floor(iA.x*.5); vU=vec2((cx+clamp(uv.x,.01,.99))/24.,1.-(cy+1.-clamp(uv.y,.006,.994))/12.);
     vec3 c=iP.xyz; vec3 d=normalize(vec3(cameraPosition.x-c.x,0.,cameraPosition.z-c.z)); vec3 n=vec3(-sin(iP.w),0.,-cos(iP.w)); d=normalize(mix(n,d,.72)); vec3 r=vec3(d.z,0.,-d.x);
     float hop=up*abs(sin(uT*6.5+iA.y*2.))*.10*step(.45,iT.y); vec3 w=c+(r*position.x+vec3(0.,position.y+1.10+hop,0.))*iA.w; vSpill=ribbonLight(w); vH=uv.y; vUp=up; vX=uv.x; vSd=iT.z; vL=vec3(iT.x); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec3 vSpill; uniform sampler2D map;uniform float uFl,uT,uClay,uDim;uniform vec3 uTm,uTa;varying vec2 vU;varying vec3 vL;varying float vH,vSd,vX,vUp;${NOISE}${PALETTE}
    void main(){vec4 c=texture2D(map,vU);float a=smoothstep(.25,.6,c.a);if(a<.3)discard;vec3 k=c.rgb*c.rgb*(1.25-.25*c.rgb);// Keep some warmth in the faces of the seated and standing crowd.
     float head=1.-smoothstep(.055,.11,length(vec2((vX-.5)*.68,vH-mix(.55,.70,vUp))));
     float skin=head*smoothstep(.012,.10,k.r-k.b);
     k*=1.+skin*vec3(.085,.052,.038);
     k=mix(k,vec3(dot(k,vec3(.33))),mix(.16-.10*skin,1.,uClay));{ float gr=dot(k,vec3(.33)),bn=step(1.5,vSd),fk=fract(vSd*7.31),fan=step(.22,fk); float tee=smoothstep(.0,.015,vH-mix(.285,.385,vUp))*(1.-smoothstep(.0,.012,vH-mix(.482,.612,vUp)))*max(bn,fan); vec3 tc=vSd>3.||(bn<.5&&fk>.955)?uTa:bn>.5||fk>.60?uTm:cloth(fract(vSd*31.7)); tc*=min(1.,.30/max(tc.r,max(tc.g,tc.b))); k=mix(k,(tc+.012)*(.35+gr*3.2),tee*mix(.86,.96,bn)); } k*=mix(.35,1.12,smoothstep(.12,.72,vH));k=mix(vec3(dot(k,vec3(.33))),k,mix(.58,1.,smoothstep(.1,1.3,vL.x)));vec3 l=vL*mix(vec3(.80,.92,1.10),vec3(1.12,1.,.86),fract(vSd));
     float tw=step(.9996,h11(vSd*917.+floor(uT*13.)))*uFl*smoothstep(.085,.0,length(vec2((vX-.5)*1.6,(vH-.47)*2.4))); gl_FragColor=vec4(k*(l*uDim+.35*vSpill)+tw*vec3(14.,16.,18.),a);}` });
  const crowd = new THREE.Mesh(cg, crowdM); crowd.frustumCulled = false; scene.add(crowd); out.fans = tex.fans ? buildFans(scene, tex.fans, front, crowdU, R) : null; out.crowdU = crowdU; out.crowd = crowd;

  buildStairs(scene, zc, { rows, reach, teams: [team, away], warm, uDim: crowdU.uDim, spill });

  // ---- LED boards: courtside and the ribbon between decks. Every other stretch is the club's, and the rest are sponsors, four on each
  const words = [team.city.toUpperCase(), team.words[0], team.nick.toUpperCase(), team.words[1]], shadeC = (h, k) => '#' + [1, 3, 5].map(i => Math.round(Math.min(255, parseInt(h.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join(''), LC = [TEAL, shadeC(TEAL, .45), ORG, shadeC(TEAL, .7)];
  const [led, high] = sponsorsOf(team).map(paid => ctex(canvas(4096, 128, (g, w, h) => { let x = 0; const seg = w / 8; for (let n = 0; n < 8; n++) { if (n % 2) { paintSponsor(g, paid[n >> 1], x, seg, h, canvas); x += seg; continue; } const i = n >> 1, c = LC[i % 4]; g.fillStyle = c; g.fillRect(x, 0, seg + 1, h); const ink = lum(c) > .36 ? '#10151a' : i % 4 === 1 ? shadeC(ORG, 1.25) : '#ffffff'; g.fillStyle = ink; g.font = `80px ${FONT(team)}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(words[(i * 3) % 4], x + seg / 2 + 44, h / 2 + 6, seg * .70); logo(g, team, x + 58, h / 2, 104); x += seg; } }), true));
  out.lightBoards = boardLights([led, high], lin(ORG), crowdU);
  const ledM = (k, sc, map = led) => boardMaterial(map, k, sc, lin(ORG), crowdU);
  const band = ({ d, bottom: y0, top: y1, brightness }, map, gaps) => { const P = edge(d), p = [], u = [], ix = []; P.forEach((q, i) => { const n = P[(i + 1) % P.length]; if (gaps && q[3]) return; const o = p.length / 3; p.push(q[0], y0, q[1] + zc, n[0], y0, n[1] + zc, n[0], y1, n[1] + zc, q[0], y1, q[1] + zc); const a = q[2] / P.around, b = (n[2] || P.around) / P.around; u.push(a, 0, b, 0, b, 1, a, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); scene.add(new THREE.Mesh(g, ledM(brightness, 3, map))); };
  band(LOWER, led, true);
  band(upper, high, false);
  // ---- the scorer's table and the seats on the floor
  const { arrow, fans: guests } = buildCourtside(scene, zc, { team, fans: tex.fans, crowdU, ledM, shade: 2.2, plain: phone, bench: phone && out.bench.seats }, dice(59)); out.arrow = arrow; out.guests = guests; buildClutter(scene, zc, { team, away, sits: new Press(phone).men.filter(m => m.kind === 'photo'), cushion: CUSHION, plain: phone }, dice(83));

  // ---- roof, truss and the lighting rig
  const H = 17.5, box = (w, h, d, x, y, z, into, ry = 0, rz = 0) => { const b = new THREE.BoxGeometry(w, h, d); if (rz) b.rotateZ(rz); if (ry) b.rotateY(ry); b.translate(x, y, z); into.push(b); };
  const merge = gs => { const P = [], Nn = []; gs.forEach(g => { const n = g.index ? g.toNonIndexed() : g; P.push(...n.attributes.position.array); Nn.push(...n.attributes.normal.array); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); return g; };
  const flatC = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c.map(x => x * k)), side: THREE.DoubleSide }), addG = (list, m) => { if (list.length) scene.add(new THREE.Mesh(merge(list), m)); }, rf = A0.roof; let sky = [.0012, .0016, .0022];
  out.showRig = buildRig(scene, zc, H, warm, club, rf);
  const arch = (n, r, h, w, t, into, z) => { for (let i = 0; i < n; i++) { const a = Math.PI * i / n, b = Math.PI * (i + 1) / n, x0 = -Math.cos(a) * r, y0 = Math.sin(a) * h, x1 = -Math.cos(b) * r, y1 = Math.sin(b) * h; box(Math.hypot(x1 - x0, y1 - y0) + .1, t, w, (x0 + x1) / 2, H - 1 + (y0 + y1) / 2, z, into, 0, Math.atan2(y1 - y0, x1 - x0)); } };
  if (rf === 'timber') { const ribs = [], pl = []; for (let z = -30; z <= 30; z += 5) arch(14, 30, 11, .5, 1.1, ribs, zc + z); for (let i = 1; i < 14; i++) { const a = Math.PI * i / 14; box(.26, .4, 62, -Math.cos(a) * 30, H - .6 + Math.sin(a) * 11, zc, pl); } addG(ribs, flatC([.30, .145, .052], .62)); addG(pl, flatC([.24, .12, .045], .42)); sky = [.034, .016, .006]; }
  if (rf === 'dome') { const ribs = []; for (let k = 0; k < 20; k++) { const an = k * Math.PI / 10; for (let i = 0; i < 9; i++) { const a = i / 9 * 1.45, b = (i + 1) / 9 * 1.45, f = t => [Math.cos(t) * 40, H - 3 + Math.sin(t) * 14], [r0, y0] = f(a), [r1, y1] = f(b), g = new THREE.BoxGeometry(Math.hypot(r1 - r0, y1 - y0) + .1, .5, .3); g.rotateZ(Math.atan2(y1 - y0, r1 - r0)); g.translate((r0 + r1) / 2, (y0 + y1) / 2, 0); g.rotateY(an); g.translate(0, 0, zc); ribs.push(g); } } addG(ribs, flatC(mixc(club, [.5, .5, .5], .6), .20)); for (const [r, y, k] of [[5.4, H + 10.8, 5], [14, H + 9.6, .9], [24, H + 7.6, .5]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .12, 6, 60), flatC(mixc(warm, club, .5), k)); m.rotation.x = Math.PI / 2; m.position.set(0, y, zc); scene.add(m); } sky = mixc(club, [.1, .1, .1], .5).map(x => x * .035); }
  if (rf === 'sails') { for (let i = 0; i < 8; i++) { const g = new THREE.PlaneGeometry(27, 6.6, 14, 4), P = g.attributes.position; for (let v = 0; v < P.count; v++) { const x = P.getX(v), y = P.getY(v); P.setZ(v, -Math.cos(x / 27 * Math.PI) * 2.2 + Math.cos(y / 6.6 * Math.PI) * -.9); } g.rotateX(Math.PI / 2); const c = lin([team.col[0], '#e8e6df', ORG, '#e8e6df'][i % 4]); for (const e of [-1, 1]) { const m = new THREE.Mesh(g, flatC(c, i % 2 ? .20 : .42)); m.position.set(e * 13.4, H + 3.4 + (i % 2) * .8, zc - 26 + i * 7.4); m.rotation.z = e * -.16; scene.add(m); } } }
  if (rf === 'grid') { const bm = [], pn = []; for (let x = -28; x <= 28; x += 5.6) box(.6, 2.2, 66, x, H + 3.2, zc, bm); for (let z = -33; z <= 33; z += 5.5) box(58, 2.2, .6, 0, H + 3.2, zc + z, bm); for (let i = -5; i < 5; i++) for (let k = -6; k < 6; k++) if ((i * 3 + k * 5 + 40) % 4 === 0) box(4.4, .06, 4.3, i * 5.6 + 2.8, H + 4.1, zc + k * 5.5 + 2.75, pn); addG(bm, flatC([.035, .038, .043], 1.6)); addG(pn, flatC(mixc(warm, club, .30), 1.0)); }
  if (rf === 'halo') { for (const [rx, rz, y, k, c] of [[9.5, 15, H + 1.4, 3.4, warm], [15, 21, H + 3.0, 2.2, club], [21, 27.5, H + 4.6, 1.3, lin(ORG)]]) { class E extends THREE.Curve { getPoint(t) { const a = t * Math.PI * 2; return V(Math.cos(a) * rx, 0, Math.sin(a) * rz); } } const m = new THREE.Mesh(new THREE.TubeGeometry(new E(), 90, .20, 6, true), flatC(c, k)); m.position.set(0, y, zc); scene.add(m); } }
  if (rf === 'fins') { const f = [[], []]; for (let z = -31; z <= 31; z += 1.55) { const i = Math.round((z + 31) / 1.55); box(56, 1.5 + Math.sin(i * .45) * .9, .16, 0, H + 3.6 + Math.sin(i * .45) * .8, zc + z, f[i % 4 === 0 ? 1 : 0]); } addG(f[0], flatC(mixc(seatC, [.4, .3, .2], .4), .24)); addG(f[1], flatC(club, .60)); }
  if (rf === 'night') { const n = 700, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (i * 73.13 % 90) - 45; p[i * 3 + 1] = 25.5 + (i * 7.7 % 1); p[i * 3 + 2] = zc + (i * 41.7 % 96) - 48; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(1.6, 1.8, 2.4), size: .16 }))); const ln = [[], []]; for (let i = 0; i < 6; i++) { box(.10, .10, 58, -25 + i * 10, H + 2.6 + (i % 2) * 1.2, zc, ln[i % 2]); } addG(ln[0], flatC(club, 2.6)); addG(ln[1], flatC(lin(ORG), 2.4)); }
  if (rf === 'glass') { const st = [], pa = []; for (let z = -30; z <= 30; z += 6) arch(12, 29, 10, .22, .34, st, zc + z); for (let i = 1; i < 12; i++) { const a = Math.PI * i / 12; box(.16, .16, 60, -Math.cos(a) * 29, H - 1 + Math.sin(a) * 10, zc, st); } for (let i = 3; i < 9; i++) for (let k = 0; k < 10; k++) { const a = Math.PI * (i + .5) / 12, g = new THREE.BoxGeometry(7.0, .02, 5.6); g.rotateZ(Math.PI / 2 - a); g.translate(-Math.cos(a) * 29.3, H - .8 + Math.sin(a) * 10.2, zc - 27 + k * 6); pa.push(g); } addG(st, flatC([.14, .15, .16], .9)); addG(pa, flatC(mixc([.10, .20, .42], warm.map(x => x * .5), .22), .75)); }
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(120, 130), new THREE.MeshBasicMaterial({ color: new THREE.Color(...sky) })); roof.rotation.x = Math.PI / 2; roof.position.set(0, rf === 'timber' || rf === 'glass' || rf === 'dome' ? 29.5 : 27, zc); scene.add(roof);
  // banners over both ends
  { const N = 6, bt = ctex(canvas(1536, 512, (g, w, h) => { const r = dice(team.id * 71 + 13), yr = () => 1968 + Math.floor(r() * 56); for (let i = 0; i < N; i++) { const x = i * 256; g.fillStyle = i % 2 ? TEAL : lum(team.court.apron) === lum(TEAL) ? ORG : team.court.apron; g.fillRect(x + 10, 0, 236, h - 40); g.beginPath(); g.moveTo(x + 10, h - 41); g.lineTo(x + 128, h - 2); g.lineTo(x + 246, h - 41); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 5; g.strokeRect(x + 24, 14, 208, h - 74); const ink = lum(g.fillStyle.length === 7 ? g.fillStyle : TEAL) > .36 ? '#111' : '#fff'; g.fillStyle = ink; g.textAlign = 'center'; if (i < 4) { logo(g, team, x + 128, 128, 158); g.font = `40px ${FONT(team)}`; g.fillText([DV(team), CONFN(team), DV(team), (LEAGUE.name || 'League').toUpperCase()][i], x + 128, 260, 190); g.font = `34px ${FONT(team)}`; g.fillText('CHAMPIONS', x + 128, 304, 190); g.font = `74px ${FONT(team)}`; g.fillText(String(yr()), x + 128, 394, 190); } else { g.font = `190px ${FONT(team)}`; g.fillText(String(Math.floor(r() * 54) + 1), x + 128, 250, 180); g.font = '34px Anton, sans-serif'; g.fillText(['RETIRED', 'FOREVER'][i - 4], x + 128, 340, 190); g.fillText(String(yr()), x + 128, 390, 190); } } })); const P = [], Uu = [], ix = []; for (const e of [-1, 1]) for (let i = 0; i < 12; i++) { const k = i % N, x = -9.6 + i * 1.74, y = 12.7 + (rf === 'dome' ? .6 : 0), z = zc + e * (shape === 'low' ? 20.5 : 21.5), o = P.length / 3, w = .72, h = 2.9; P.push(x - w, y, z, x + w, y, z, x + w, y + h, z, x - w, y + h, z); const a = k / N, b = (k + 1) / N; e > 0 ? Uu.push(b, 0, a, 0, a, 1, b, 1) : Uu.push(a, 0, b, 0, b, 1, a, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uu, 2)); g.setIndex(ix); scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: bt, transparent: true, alphaTest: .4, side: THREE.DoubleSide, forceSinglePass: true, color: new THREE.Color(.42, .42, .42) }))); }
  const o = new THREE.Object3D();
  // soft light shafts
  const sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, -.5, 0), new THREE.ShaderMaterial({ transparent: true, forceSinglePass: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: crowdU.uT }, vertexShader: 'varying vec2 vUv;varying float vI;void main(){vUv=uv;vI=float(gl_InstanceID);vec3 p=position;p.x*=mix(4.2,.7,uv.y);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}', fragmentShader: `varying vec2 vUv;varying float vI;uniform float uT;${NOISE}void main(){float x=abs(vUv.x-.5)*2.;float a=pow(1.-x,2.)*pow(vUv.y,1.6)*smoothstep(1.,.93,vUv.y);a*=.65+.5*vn(vec2(vUv.x*3.+vI*7.,vUv.y*2.5+uT*.05+vI));gl_FragColor=vec4(vec3(${mixc([.72, .86, 1], warm, .5).map(x => x.toFixed(3)).join()})*a*.060,1.);}` }), 14);
  let k = 0; for (const x of [-13, 13]) for (let i = 0; i < 7; i++) { o.position.set(x, H - .62, zc + (i - 3) * 5); o.rotation.set(0, Math.PI / 2, 0); o.rotateX(x > 0 ? -.52 : .52); o.scale.set(1, 13, 1); o.updateMatrix(); sh.setMatrixAt(k++, o.matrix); } sh.frustumCulled = false; sh.renderOrder = 5; scene.add(sh); out.shafts = sh;

  // ---- hanging scoreboard
  const sbC = canvas(1024, 576, () => { }), sbT = ctex(sbC); out.per = 'GAME'; out.board = (h, v, clock) => { const g = sbC.getContext('2d'), f = FONT(team); g.fillStyle = '#05090c'; g.fillRect(0, 0, 1024, 576); const q = g.createLinearGradient(0, 0, 1024, 0); q.addColorStop(0, TEAL); q.addColorStop(1, away.court.paint); g.fillStyle = q; g.fillRect(0, 0, 1024, 116); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `62px ${f}`; g.fillText(A0.name.toUpperCase(), 512, 62, 940); logo(g, team, 150, 262, 210); logo(g, away, 874, 262, 210); g.font = '176px Anton, Impact, sans-serif'; g.fillStyle = '#fff'; g.fillText(h, 352, 278, 190); g.fillText(v, 672, 278, 190); g.fillStyle = '#ffb347'; g.font = '104px Anton, Impact, sans-serif'; g.fillText(clock, 512, 478); g.fillStyle = '#c9d4da'; g.font = '58px Anton, Impact, sans-serif'; g.fillText(team.abbr, 150, 440); g.fillText(away.abbr, 874, 440); sbT.needsUpdate = true; };
  const sb = new THREE.Group(), sm = new THREE.MeshBasicMaterial({ map: sbT, color: new THREE.Color(1.5, 1.5, 1.5) }), dark = new THREE.MeshBasicMaterial({ color: 0x040506 }), bk = A0.board, scr = (w, h, r, y, t, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sm), g = new THREE.Group(); m.position.set(0, y, r); m.rotation.x = t; g.add(m); g.rotation.y = i * Math.PI / 2; sb.add(g); }, halo = (r, h, y, k, sc) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48, 1, true), ledM(k, sc, high)); m.position.y = y; sb.add(m); };
  if (bk === 'wide') { for (const i of [0, 2]) scr(10.5, 4.4, 2.1, .2, .10, i); for (const i of [1, 3]) scr(4.0, 2.25, 5.2, 0, .10, i); sb.add(new THREE.Mesh(new THREE.BoxGeometry(10.2, 4.6, 3.9), dark)); halo(5.9, .5, 2.9, 1.6, 1); } else if (bk === 'drum') { for (let i = 0; i < 4; i++) { const g = new THREE.CylinderGeometry(4.3, 3.9, 3.5, 20, 1, true, -Math.PI / 4 + .06, Math.PI / 2 - .12), m = new THREE.Mesh(g, sm); m.rotation.y = i * Math.PI / 2; sb.add(m); } sb.add(new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.8, 3.9, 40), dark)); halo(4.6, .6, 2.3, 1.7, 1); halo(4.1, .5, -2.1, 1.5, 1); } else if (bk === 'ring') { for (let i = 0; i < 4; i++) scr(4.8, 2.7, 2.42, -.2, .14, i); sb.add(new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.2, 4.6), dark)); halo(6.6, 1.0, 1.9, 1.8, 2); halo(7.4, .35, 3.1, 1.4, 1); } else { for (let i = 0; i < 4; i++) scr(6.6, 3.7, 3.32, 0, .12, i); halo(4.6, .7, 2.5, 1.6, 1); sb.add(new THREE.Mesh(new THREE.BoxGeometry(6.4, 5.2, 6.4), dark)); }
  hang(sb, H - 11.6); sb.position.set(0, 11.6, zc); scene.add(sb); out.sb = sb; recede(scene);

  // ---- hoop
  const { hoop, clock } = buildHoop(team, rimZ, TEAL, ORG); world.add(hoop); out.clock = clock;
  out.hoop = hoop; out.zc = zc; out.base = base; out.bowl = [scene]; out.dispose = () => { for (const o of [scene, floor, hoop]) { world.remove(o); free(o); } mid.dispose(); art.dispose(); }; return out;
}
