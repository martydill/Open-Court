// The breaks in the stands: stairs with lit edges and a handrail, and the two tunnels the teams come out of, one by each bench.
import * as THREE from 'three';
import { PANEL_LIGHT, LOWER_LIGHT, UPPER_LIGHT } from './spill.js';
import { along, cutRows, LINES, STAIR, treadHalf, treadStart, TUNNEL } from './bowl.js';
import { logo } from '../art/logos.js';
import { canvas, ctex } from '../art/canvas.js';
import { lin } from '../game/league.js';
const RAIL = .92, EDGE = .045, WALL = .72, THICK = .10; // heights of the handrail and of the tunnel's wall above the seats beside it, depth of the lit strip on a step, and how thick the wall is
// Where the ushers stand: two at each tunnel, and one at the foot of every other flight. [x, y, z, yaw, which group]
export function ushers(rows) {
  const out = [], put = (l, d, w, y, k) => { const [x, z] = along(l, d, w); out.push([x, y, z, Math.atan2(-l.nx, -l.nz), k]); };
  LINES.filter(l => l.tunnel).forEach((l, i) => { for (const s of [-1, 1]) put(l, -.5, s * (TUNNEL.w / 2 + .15), .01, 20 + i); }); LINES.filter(l => !l.tunnel).forEach((l, i) => { if (i % 2 === 0) put(l, rows[0].d + .25, 0, rows[0].y + .01, 22 + (i >> 2)); }); return out;
}
// rows: the bowl's rows, { d, y, u }. reach(i): how much light row i gets. teams: the hosts and the visitors. warm: the colour of the arena's lamps. uDim: how far the house lights are up
export function buildStairs(scene, zc, { rows, reach, teams, warm, uDim, spill }) {
  const pos = [], col = [], quad = (a, b, c, d, k, glow = 0) => { for (const p of [a, b, c, a, c, d]) { pos.push(p[0], p[1], p[2]); col.push(...(p[3] || k), glow); } };
  const put = (l, d, w, y, k) => { const [x, z] = along(l, d, w); return [x, y, z + zc, k]; }, gray = (k, c = [.92, .96, 1]) => c.map(v => v * k), low = cutRows(rows), cut = rows.findIndex(r => r.u);
  // a thin bar from one place to another, four-sided
  const bar = (a, b, t, k) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.hypot(...u), e = Math.abs(u[1]) > .9 * n ? [1, 0, 0] : [0, 1, 0], cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], unit = p => { const m = Math.hypot(...p); return p.map(v => v / m * t / 2); }, s = unit(cross(u, e)), f = unit(cross(u, s)), at = (p, i, j) => p.map((v, m) => m < 3 ? v + s[m] * i + f[m] * j : v); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j], m, all) => { const [p, q] = all[(m + 1) % 4]; quad(at(a, i, j), at(a, p, q), at(b, p, q), at(b, i, j), k.map(v => v * [.7, .85, 1.25, .85][m])); }); };
  for (const l of LINES) {
    const h = STAIR / 2;
    rows.forEach((r, i) => {
      if (l.tunnel && i < low) return; const n = rows[i + 1], step = n && n.u === r.u ? (n.y - r.y) / 2 : 0, f = reach(i), top = gray(.115 * f), face = gray(.050 * f), lit = warm.map(v => v * (r.u ? .30 : .85)), d0 = treadStart(r), d1 = treadHalf(r), d2 = n && step ? treadStart(n) : r.d + .76;
      const tread = (a, b, y) => { quad(put(l, a, -h, y), put(l, a, h, y), put(l, b, h, y), put(l, b, -h, y), top); quad(put(l, a - .004, -h, y + .004), put(l, a - .004, h, y + .004), put(l, a + EDGE, h, y + .004), put(l, a + EDGE, -h, y + .004), lit, 1); quad(put(l, a - .006, -h, y - .03), put(l, a - .006, h, y - .03), put(l, a - .006, h, y + .004), put(l, a - .006, -h, y + .004), lit, 1); };
      const riser = (d, a, b) => quad(put(l, d, -h, a), put(l, d, h, a), put(l, d, h, b), put(l, d, -h, b), face); tread(d0, step ? d1 : d2, r.y + .008); if (step) { riser(d1, r.y, r.y + step); tread(d1, d2, r.y + step + .008); riser(d2 - .003, r.y + step, n.y); }
    });
    // the handrail, in lengths of four rows with room to step across between them
    for (let i = l.tunnel ? low + 1 : 1; i + 3 < cut || cut < 0 && i + 3 < rows.length; i += 5) { const k = i => gray(.15 * reach(i)), foot = j => put(l, rows[j].d + .1, 0, rows[j].y), head = j => put(l, rows[j].d + .1, 0, rows[j].y + RAIL); for (const j of [i, i + 3]) bar(foot(j), head(j), .05, k(j)); bar(head(i), head(i + 3), .055, k(i)); const mid = j => { const p = head(j); p[1] -= RAIL * .48; return p; }; bar(mid(i), mid(i + 3), .035, k(i)); }
    if (l.tunnel) tunnel(l);
  }
  function tunnel(l) {
    const team = teams[l.tunnel > 0 ? 0 : 1], club = lin(team.col[0]), h = TUNNEL.w / 2, D = rows[low].d - .1, end = D + TUNNEL.deep, first = rows[0].d - .5, wall = (d, k) => club.map(v => (v * .75 + .02) * k), side = r => r.y + WALL;
    quad(put(l, -.12, -h, .012), put(l, -.12, h, .012), put(l, end, h, .012), put(l, end, -h, .012), wall(0, .8)); // the carpet
    for (const s of [-1, 1]) {
      const w = s * h, o = s * (h + THICK), pts = [[first, WALL + .12], ...rows.slice(0, low).map(r => [r.d + .33, side(r)]), [D, side(rows[low - 1]) + .2]];
      pts.slice(1).forEach(([b, yb], i) => { const [a, ya] = pts[i], k = wall(a, 1.25 - i / low * .5), kb = wall(b, 1.2 - i / low * .5), dark = v => v.map(c => c * .45); quad(put(l, a, w, 0, dark(k)), put(l, b, w, 0, dark(kb)), put(l, b, w, yb, kb), put(l, a, w, ya, k)); quad(put(l, a, o, 0), put(l, b, o, 0), put(l, b, o, yb), put(l, a, o, ya), dark(k)); quad(put(l, a, w, ya), put(l, b, w, yb), put(l, b, o, yb), put(l, a, o, ya), gray(.5)); });
      quad(put(l, first, w, 0), put(l, first, o, 0), put(l, first, o, WALL + .12), put(l, first, w, WALL + .12), gray(.4));
      // the passage behind it, lit from above
      const near = warm.map((v, i) => v * .16 + club[i] * .35), far = warm.map((v, i) => v * .34 + club[i] * .20); quad(put(l, D, w, 0, near.map(v => v * .5)), put(l, end, w, 0, far.map(v => v * .6)), put(l, end, w, TUNNEL.h, far), put(l, D, w, TUNNEL.h, near), near, .5);
    }
    quad(put(l, D, -h, TUNNEL.h), put(l, D, h, TUNNEL.h), put(l, end, h, TUNNEL.h), put(l, end, -h, TUNNEL.h), gray(.05)); for (let i = 0; i < 3; i++) { const a = D + .7 + i * 1.5; quad(put(l, a, -.55, TUNNEL.h - .02), put(l, a, .55, TUNNEL.h - .02), put(l, a + .5, .55, TUNNEL.h - .02), put(l, a + .5, -.55, TUNNEL.h - .02), warm.map(v => v * 2.6), 1); }
    quad(put(l, end, -h, 0), put(l, end, h, 0), put(l, end, h, TUNNEL.h), put(l, end, -h, TUNNEL.h), warm.map((v, i) => v * .20 + club[i] * .25), .5); for (const s of [-1, 1]) quad(put(l, end - .02, s * .04, 0), put(l, end - .02, s * .92, 0), put(l, end - .02, s * .92, 2.15), put(l, end - .02, s * .04, 2.15), gray(.045), .5); // doors at the far end
    // the front of the seats above, and the sign on it
    const top = rows[low].y + .95, e = h + THICK; quad(put(l, D, -e, TUNNEL.h), put(l, D, e, TUNNEL.h), put(l, D, e, top), put(l, D, -e, top), wall(0, .5)); quad(put(l, D, -e, top), put(l, D, e, top), put(l, D + .1, e, top), put(l, D + .1, -e, top), gray(.4)); sign(l, D - .03, TUNNEL.h + .06, top - .08, team);
  }
  function sign(l, d, y0, y1, team) {
    const w = TUNNEL.w / 2 - .04, home = l.tunnel > 0, H = Math.round(1024 * (y1 - y0) / (w * 2)), map = ctex(canvas(1024, H, (g, W, H) => { g.fillStyle = '#07090b'; g.fillRect(0, 0, W, H); g.strokeStyle = team.col[0]; g.lineWidth = 14; g.strokeRect(7, 7, W - 14, H - 14); const s = H * .74; logo(g, team, 40 + s / 2, H / 2, s); const x = 70 + s, wide = W - x - 40; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; if (home) { g.font = `700 ${H * .20}px "Saira Extra Condensed", sans-serif`; g.fillText('HOME OF THE', x, H * .24, wide); g.font = `${H * .46}px "${team.kit.font}", Anton, Impact, sans-serif`; g.fillText(team.nick.toUpperCase(), x, H * .63, wide); } else { g.font = `${H * .46}px Anton, Impact, sans-serif`; g.fillText('VISITORS', x, H * .54, wide); } })), at = (a, y) => { const [x, z] = along(l, d, a); return [x, y, z + zc]; };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([at(-w, y0), at(w, y0), at(w, y1), at(-w, y1)].flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, color: new THREE.Color(1.5, 1.5, 1.5) })); scene.add(m);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(col, 4)); g.computeBoundingSphere();
  // tone: colour, and how much of it stays when the house lights go down
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uDim, ...spill },
    vertexShader: `${PANEL_LIGHT}${UPPER_LIGHT}${LOWER_LIGHT}
      attribute vec4 tone; varying vec4 vC; varying vec3 vSpill;
      void main(){
        vC=tone;
        vec3 spill=ribbonLight(position)+courtsideLight(position,vec3(0.,1.,0.));
        vSpill=(1.-tone.a)*(.12+min(tone.rgb,vec3(.18)))*spill;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `uniform float uDim; varying vec4 vC; varying vec3 vSpill;
      void main(){ gl_FragColor=vec4(vC.rgb*mix(uDim,1.,vC.a)+vSpill,1.); }`
  }));
  scene.add(mesh); return mesh;
}
