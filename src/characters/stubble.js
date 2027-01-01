// Short beards and brows in close-ups. Each root keeps its triangle and its place
// on it, so it follows the same expression shapes as the skin underneath.
import * as THREE from 'three';
import { sm } from '../math.js';
import { WOMEN } from '../mode.js';
import { bearded, dice, fullBeard, paint, shaves } from './complexion.js';
import { likeness } from './likeness.js';

// Height of the darkest strip through the centre of the scanned brows.
const lowBrows = new Set('a16 k26 a13 k19 p07 k29 m03'.split(' '));
const highBrows = new Set('O5 a14 a17 k08 k10 k11 k13 k17 m02 m04 w01 a09 a21 k06 D2 k07'.split(' '));
export function grooming(p) {
  const portrait = likeness(p);
  if (portrait) return portrait;
  const { head } = p.look, marks = paint(p);
  const arch = WOMEN ? .602 : lowBrows.has(head) ? .593 : highBrows.has(head) ? .602 : .598;
  // Include hair that's already in the photograph, unless it was shaved.
  if (fullBeard(head)) marks.beard = [1, 1, 1, 1];
  else if (bearded(head) && !shaves(p)) marks.beard = [1, 1, ...marks.beard.slice(2)];
  const density = marks.beard.some(Boolean) ? .53 + .47 * marks.thick : 0;
  return { paint: marks, hair: { arch, density, length: .76 + .24 * marks.thick } };
}

// Inside the painted stubble (BEARD in shaders.js). x and y are in heights
// of the close-up, measured from the middle of the face and the lower edge.
function density(x, y, { low, beard }) {
  const a = Math.abs(x), top = .330 - .068 * low + .20 * sm(.20, .37, a);
  const jaw = sm(.125, .162, a) * sm(Math.min(.545, top + .037), top - .052, y) * sm(.410, .343, a);
  const chin = sm(1.05, .64, Math.hypot(x / .156, (y - .123) / .116));
  const lip = sm(.377, .351, y + a * a) * sm(.138, .108, a) * sm(.273, .312, y);
  const bare = sm(1.06, 1.32, Math.hypot(x / .112, (y - .285) / (y > .285 ? .031 : .040)));
  const edge = y - .78 * a * a;
  const strap = sm(.105, .16, edge) * sm(.355, .285, a);
  const sides = jaw * Math.max(beard[3], beard[2] * (1 - strap));
  return Math.max(sides, chin * beard[1], lip * beard[0]) * bare * sm(.031, .085, edge);
}

// The arch follows the brow in the photograph. The inner hairs stand up,
// then sweep towards the temple and narrow to a tail above the outer lid.
function browDensity(x, y, arch) {
  const a = Math.abs(x), curve = arch - 1.85 * (a - .12) ** 2;
  const width = (WOMEN ? .013 : .017) - .009 * sm(.12, .21, a);
  return sm(.037, .069, a) * sm(.214, .164, a) * sm(width, .003, Math.abs(y - curve));
}

export function stubble(p, P, N, uv, tris, { hair, paint }) {
  const rand = dice(p, 137), root = [], dir = [], tri = [], bary = [];
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i], b = tris[i + 1], c = tris[i + 2], j = 3 * a;
    if (P[j + 1] < 1.72 || P[j + 1] > (hair.arch ? 1.92 : 1.89) || P[j + 2] < -.015) continue;
    const brow = hair.arch && P[j + 1] > 1.863 && P[j + 2] > .059;
    if (!brow && !hair.density) continue;
    // Sample uniformly by surface area. A finely triangulated lip should
    // have no more follicles per square centimetre than a broad cheek.
    const x = P[3 * b] - P[j], y = P[3 * b + 1] - P[j + 1], z = P[3 * b + 2] - P[j + 2];
    const u = P[3 * c] - P[j], v = P[3 * c + 1] - P[j + 1], w = P[3 * c + 2] - P[j + 2];
    const area = .5 * Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u);
    const n = Math.floor(area * (brow ? 4210000 : 370000 * hair.density) + rand());
    for (let k = 0; k < n; k++) {
      const t = Math.sqrt(rand()), A = 1 - t, B = t * rand(), C = t - B;
      const at = (m, q, stride = 3) => A * m[a * stride + q] + B * m[b * stride + q] + C * m[c * stride + q];
      const h = at(uv, 0, 2) * 2 - 1, l = at(uv, 1, 2) * 2 - 928 / 1024;
      if (rand() >= (brow ? browDensity(h, l, hair.arch) : density(h, l, paint)) || at(P, 2) < .022) continue;
      const nx = at(N, 0), ny = at(N, 1), nz = at(N, 2), norm = Math.max(1, Math.hypot(nx, ny, nz));
      let dx, dy, dz, size;
      if (brow) {
        const turn = sm(.05, .165, Math.abs(h));
        dx = Math.sign(h) * (.45 + turn * .55);
        dy = .92 - 1.26 * turn + (rand() - .5) * .57;
        // Project along the brow ridge and lift just clear of the skin.
        const rise = (.23 - (dx * nx + dy * ny) / norm) / norm;
        dx += rise * nx; dy += rise * ny; dz = rise * nz;
        size = (WOMEN ? .0016 : .0021) + rand() * .00189;
      } else {
        const out = (.44 + .47 * rand()) / norm, lip = l > .28 && Math.abs(h) < .14;
        dx = nx * out + (lip ? Math.sign(h) * .85 : -h) + (rand() - .5) * .84;
        dy = ny * out - .78; dz = nz * out + (rand() - .5) * .33;
        size = (.0008 + .00145 * rand()) * (lip ? .77 : 1) * hair.length;
      }
      const length = size / Math.hypot(dx, dy, dz);
      root.push(at(P, 0), at(P, 1), at(P, 2));
      dir.push(length * dx, length * dy, length * dz);
      tri.push(a, b, c);
      bary.push(A, B, C);
    }
  }
  return { root, dir, tri, bary };
}

// A tapered ribbon per bristle. Below a pixel, lower its opacity as it
// narrows, then leave just the painted beard on the face at court distance.
export function buildStubble(hairs, expr, weights, tint) {
  const g = new THREE.InstancedBufferGeometry();
  // Two sections before the tapered end let the brows follow the
  // rounded orbital rim. The same control points soften the beard.
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    -1, 0, 0, 1, 0, 0, -1, .40, 0, 1, .40, 0, -1, .75, 0, 1, .75, 0, 0, 1, 0
  ], 3));
  g.setIndex([0,1,2,2,1,3,2,3,4,4,3,5,4,5,6]);
  for (const [name, data] of Object.entries(hairs)) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(data), 3));
  g.instanceCount = hairs.root.length / 3;
  const mat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false,
    uniforms: {
      tEx: { value: expr }, uW: { value: weights }, uNear: { value: 0 },
      uTint: { value: new THREE.Vector3(...(tint ? tint.map(v => v * .58) : [.007, .0045, .0035])) }
    },
    vertexShader: `
      attribute vec3 root,dir,tri,bary;
      uniform sampler2D tEx; uniform float uW[11],uNear; varying float vAlpha;
      vec3 moved(float v,int e){ int i=int(v+.5),width=textureSize(tEx,0).x; return texelFetch(tEx,ivec2(i%width,i/width+e*6),0).xyz; }
      void main(){
        vec3 p=root;
        for(int e=0;e<11;e++) if(abs(uW[e])>.004)
          p+=uW[e]*(bary.x*moved(tri.x,e)+bary.y*moved(tri.y,e)+bary.z*moved(tri.z,e));
        vec3 eye=(modelViewMatrix*vec4(p,1.)).xyz, hair=mat3(modelViewMatrix)*dir;
        float px=max(.00010,-eye.z/(450.*projectionMatrix[1][1]));
        vec2 side=normalize(vec2(-hair.y,hair.x)+1e-8);
        float t=position.y, k=t*(1.-t);
        float seed=fract(dot(bary,vec3(37.3,81.9,23.4)));
        float width=(.000068+.000039*seed)*(1.-.8*t*t);
        float coverage=max(width,.64*px);
        eye+=t*hair;
        eye+=mat3(modelViewMatrix)*vec3(0.,k*length(dir)*(.30+.32*seed),k*.0008);
        eye.xy+=position.x*side*coverage;
        vAlpha=uNear*width/coverage*(.48+.32*seed)*(1.-.68*t*t);
        gl_Position=projectionMatrix*vec4(eye,1.);
      }`,
    fragmentShader: `
      varying float vAlpha; uniform vec3 uTint;
      void main(){
        gl_FragColor=vec4(uTint,vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  return new THREE.Mesh(g, mat);
}
