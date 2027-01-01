// Long hair, attached to the same head transform as the scalp. Each lock
// follows its own centre line but the whole bundle costs one draw.
import * as THREE from 'three';
import { clamp, dice as seeded, sm, TAU } from '../math.js';
import { dice } from './complexion.js';
import { tieDepth, tieStyle } from './barber.js';
import { fringe } from './fringe.js';
import { kind } from '../render/order.js';

// The same strip wraps around each lock at a different offset. Mipmaps
// average the fine strands back into the hair colour at game distance.
let grain;
function fibres() {
  if (grain) return grain;
  const w = 128, h = 32, data = new Uint8Array(w * h * 4), rand = seeded(71421);
  for (let x = 0; x < w; x++) {
    // A broader streak survives when several fibres share a pixel.
    const a = TAU * x / w, streak = 26 * Math.sin(7 * a + Math.sin(3 * a)) + 19 * Math.sin(11 * a);
    const base = 117 + 88 * rand() + streak, phase = TAU * rand();
    for (let y = 0; y < h; y++) {
      const l = Math.min(255, base + 27 * Math.sin(phase + TAU * y / h) + 12 * rand());
      data.set([l, l, l, 255], 4 * (y * w + x));
    }
  }
  grain = new THREE.DataTexture(data, w, h);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true; grain.needsUpdate = true;
  return grain;
}

function bundle(r, { braid, bun, length }, small) {
  const pos = [], nor = [], colors = [], index = [], uv = [], flow = [], across = [], back = [];
  const count = bun ? 12 : braid ? 9 : 38;
  const sweep = (r() - .5) * .061, waveSize = .004 + .011 * r(), fan = .012 + .008 * r();
  // On larger screens, break up the outline with fine strands. Keep
  // the same main locks and random sequence at both levels of detail.
  const loose = small ? 0 : bun ? 36 : braid ? 18 : 90;
  for (let j = 0; j < count + loose + (bun ? 0 : 1); j++) {
    const band = j === count + loose, loop = bun || band;
    const fine = !band && j >= count;
    const steps = band ? 24 : small ? (braid ? 28 : 12) : bun ? 60 : braid ? 84 : 28;
    const sides = fine ? 3 : small ? 5 : bun ? 14 : braid ? 9 : 7, ring = sides + 1;
    const phase = j * 2.4, wave = TAU * r();
    const spread = !fine ? Math.sqrt(j / count) : bun ? 1.43 + .28 * Math.sin(phase) : .94 + .22 * Math.sin(phase);
    const size = braid ? .93 + .07 * r() : .76 + .24 * r(), shade = .68 + .92 * r(), path = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, a = phase + t * .8, curl = Math.sin(wave + 9 * t);
      if (band) {
        // Round elastic in the same draw as the locks.
        path.push(new THREE.Vector3(.016 * Math.cos(TAU * t), .002 + .016 * Math.sin(TAU * t), -.023));
      } else if (bun) {
        const b = TAU * t, turn = 2 * b + phase, rad = .022 + .014 * spread * Math.cos(turn);
        const up = rad * Math.sin(b), depth = .018 * spread * Math.sin(turn);
        path.push(new THREE.Vector3(rad * Math.cos(b), .004 + .98 * up + .20 * depth, -.020 + .20 * up - .98 * depth));
      } else {
        // Open out beyond the elastic, turning the cross section from
        // vertical to horizontal as the locks fall behind the neck.
        const f = sm(.04, .54, t), turn = 1.57 * f;
        const w = spread * (.008 + fan * Math.sin(Math.PI * t) + .012 * t);
        let x = w * Math.cos(a) + .011 * curl * t, y = w * Math.sin(a) + .010 * t * curl;
        if (braid) {
          // Three sections crossing alternately over and under.
          const b = TAU * (4 * t + j / 3), plait = (.010 - .004 * t) * sm(.035, .16, t);
          x = plait * Math.sin(b) + .005 * spread * Math.cos(a);
          y = .62 * plait * Math.sin(2 * b) + .005 * spread * Math.sin(a);
        }
        const drift = (sweep + waveSize * Math.sin(7 * t)) * t * f;
        // A plait has less loft. Its weight brings the lower half
        // back towards the shoulder blades.
        const fall = length * size * t ** (braid ? 1.36 : 1.55);
        const reach = braid ? .076 : .100;
        path.push(new THREE.Vector3(drift + x,
          .032 * Math.sin(Math.PI * t) * Math.exp(-2 * t) - fall + y * Math.cos(turn),
          -reach * (1 - Math.exp(-.62 * t / reach)) + .031 * t * f - y * Math.sin(turn)
          + waveSize * Math.sin(fall * 40) * t));
      }
    }
    const base = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, p = path[i];
      const prev = i ? i - 1 : loop ? steps - 1 : 0, next = i < steps ? i + 1 : loop ? 1 : steps;
      const dir = new THREE.Vector3().subVectors(path[next], path[prev]).normalize();
      const u = new THREE.Vector3().crossVectors(dir, loop ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0)).normalize();
      const v = new THREE.Vector3().crossVectors(dir, u);
      const radius = band ? .0038 : bun ? .0115 : braid ? .009 * (1 - .44 * t) * (1 - sm(.88, 1, t))
        : (.012 - .004 * spread) * (1 - t ** 2) * (.77 + .23 * Math.sin(Math.PI * t));
      // A second vertex at the seam keeps the texture running along
      // the lock. The outer hairs come loose sooner than the centre.
      const width = fine ? radius * (.024 + .013 * Math.cos(wave)) : loop || braid ? radius : radius * (1 - .65 * sm(.68, 1, spread) * sm(.1, .85, t));
      for (let k = 0; k <= sides; k++) {
        const a = TAU * (k % sides) / sides + (braid && !band ? t * 19 : 0);
        const n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
        const tone = band ? .28 : shade * (1.40 + .22 * Math.cos(3 * a + phase)) * (.70 + .44 * spread);
        const groove = small ? 0 : Math.cos(4 * a + phase + TAU * t);
        const strand = width * (1 + (bun ? .087 : .041) * groove);
        pos.push(p.x + n.x * strand, p.y + n.y * strand, p.z + n.z * strand);
        flow.push(dir.x, dir.y, dir.z);
        uv.push(k / sides + .025 * Math.sin(TAU * t + wave) + spread, t);
        nor.push(n.x, n.y, n.z); colors.push(tone, tone, tone);
        if (!bun) {
          // A small second bend towards the ends. Leave the tie fixed.
          const flex = band ? 0 : .28 * length * size * t * t;
          across.push(flex, 0, 0);
          back.push(0, 0, -flex);
        }
        if (!i || k === sides) continue;
        const l = base + (i - 1) * ring + k;
        index.push(l, l + 1, l + ring, l + 1, l + 1 + ring, l + ring);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [key, values] of [['position', pos], ['normal', nor], ['color', colors], ['aFlow', flow]]) g.setAttribute(key, new THREE.Float32BufferAttribute(values, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (!bun) {
    g.morphTargetsRelative = true;
    g.morphAttributes.position = [across, back].map(a => new THREE.Float32BufferAttribute(a, 3));
  }
  g.setIndex(index); g.computeBoundingSphere();
  return g;
}

// Light stretches across the lock perpendicular to the strands.
// The same filtered pattern modulates colour and reflected light.
function sheen(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `
    #include <common>
    attribute vec3 aFlow;
    varying vec3 vFlow;
  `).replace('#include <begin_vertex>', `
    #include <begin_vertex>
    vFlow=normalMatrix*aFlow;
  `);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
    #include <common>
    varying vec3 vFlow;
  `).replace('#include <opaque_fragment>', `
    vec3 view=normalize(vViewPosition), tangent=normalize(vFlow);
    vec3 halfLight=normalize(view+vec3(-.55,.68,.51));
    float across=dot(tangent,halfLight);
    float light=pow(saturate(1.-across*across),17.);
    float back=dot(tangent,normalize(view+vec3(.43,.28,.86)));
    light+=.46*pow(saturate(1.-back*back),11.);
    float front=saturate(dot(normal,halfLight));
    // Preserve the broader groups of fibres as the fine grain
    // disappears into the mipmaps. The band is matte.
    float strands=smoothstep(.48,.83,sampledDiffuseColor.g);
    float acrossLock=.5+.5*cos(56.54867*vMapUv.x+1.8*sin(5.*vMapUv.y));
    float grain=mix(strands,acrossLock,.31*(1.-smoothstep(.014,.043,fwidth(vMapUv.x))));
    outgoingLight+=vec3(.058,.050,.044)*light*front*(.08+1.86*grain)*smoothstep(.31,.74,vColor.g);
    #include <opaque_fragment>
  `);
}

// The tie follows the skull exactly. A damped pendulum responds to changes
// in velocity, including the movement of the tie when the head turns.
export function tied(p, scalp, pts, small, bend) {
  const tie = tieStyle(p);
  if (!tie) return null;
  const { bun, braid, height } = tie;
  const root = new THREE.Vector3(0, height, tieDepth(pts, height));
  const color = p.look.hair[2];
  const material = kind(new THREE.MeshStandardMaterial({ map: fibres(), vertexColors: true, roughness: .72, color: new THREE.Color(...color) }), 'hair');
  if (!small) material.onBeforeCompile = sheen;
  const mesh = new THREE.Mesh(bundle(dice(p, 314), tie, small), material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
  scalp.add(mesh);
  const locks = fringe(p, bend, small);
  const front = locks && new THREE.Mesh(locks, material);
  if (front) {
    front.matrixAutoUpdate = front.matrixWorldAutoUpdate = false;
    front.castShadow = front.receiveShadow = true;
    scalp.add(front);
  }
  const last = new THREE.Vector3(), point = last.clone(), velocity = last.clone(), delta = last.clone(), force = last.clone();
  const inverse = new THREE.Matrix3(), angle = new THREE.Euler(), speed = new THREE.Vector2();
  const tips = new THREE.Vector2();
  let ready = false;
  return {
    mesh,
    dispose() {
      if (front) { scalp.remove(front); locks.dispose(); }
      scalp.remove(mesh); mesh.geometry.dispose(); material.dispose();
    },
    place(dt) {
      const head = scalp.matrixWorld;
      point.copy(root).applyMatrix4(head);
      if (!ready || point.distanceToSquared(last) > .36 || dt > .1) {
        angle.set(0, 0, 0); speed.set(0, 0); tips.set(0, 0); velocity.set(0, 0, 0); ready = true;
      } else if (dt > 0) {
        delta.subVectors(point, last).divideScalar(dt);
        force.subVectors(delta, velocity).negate().applyMatrix3(inverse.setFromMatrix4(head).invert()).clampLength(0, 3);
        velocity.copy(delta);
        const impulse = bun ? .035 : .48;
        speed.x -= impulse * (force.z - .44 * force.y);
        speed.y += impulse * force.x;
        const steps = Math.ceil(dt * 120), h = dt / steps;
        const follow = bun ? 0 : 1 - Math.exp(-h * (braid ? 14 : 10));
        for (let i = 0; i < steps; i++) {
          speed.x -= (angle.x * 78 + speed.x * 7) * h;
          speed.y -= (angle.z * 64 + speed.y * 6) * h;
          angle.x = clamp(angle.x + h * speed.x, -.12, .78);
          angle.z = clamp(angle.z + h * speed.y, -.78, .78);
          // The ends trail a turn and catch up once the head settles.
          tips.x += (angle.z - tips.x) * follow;
          tips.y += (angle.x - tips.y) * follow;
        }
      }
      last.copy(point);
      if (!bun) {
        mesh.morphTargetInfluences[0] = tips.x - angle.z;
        mesh.morphTargetInfluences[1] = tips.y - angle.x;
      }
      if (front) {
        front.matrixWorld.copy(head);
        front.morphTargetInfluences[0] = .55 * angle.z + .45 * tips.x;
        front.morphTargetInfluences[1] = Math.max(0, .55 * angle.x + .45 * tips.y);
      }
      mesh.matrix.makeRotationFromEuler(angle).setPosition(root);
      mesh.matrixWorld.multiplyMatrices(head, mesh.matrix);
    }
  };
}
