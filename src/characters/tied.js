// Long hair, attached to the same head transform as the scalp. Each lock
// follows its own centre line but the whole bundle costs one draw.
import * as THREE from 'three';
import { clamp } from '../math.js';
import { dice } from './complexion.js';
import { kind } from '../render/order.js';

const TAU = 2 * Math.PI;
function bundle(r, braid, bun, small) {
  const pos = [], nor = [], colors = [], index = [];
  const length = .215 + .115 * r(), count = bun ? 12 : braid ? 8 : 18;
  const steps = small ? 12 : braid ? 38 : 24, sides = small ? 5 : 8;
  for (let j = 0; j < count; j++) {
    const phase = j * 2.4, spread = Math.sqrt(j / count), wave = TAU * r();
    const size = .8 + .2 * r(), shade = .52 + .75 * r(), path = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, a = phase + t * (braid ? 2.1 : .8), curl = Math.sin(wave + 9 * t);
      if (bun) {
        const b = TAU * t + phase, rad = .012 + .029 * spread + .005 * Math.cos(phase * 3 + t * TAU);
        path.push(new THREE.Vector3(rad * Math.cos(b), rad * Math.sin(b) + .038, -.025 + .024 * Math.sin(phase * 3 + t * TAU)));
      } else {
        const w = spread * (.018 + .016 * Math.sin(Math.PI * t) + .013 * t);
        const plait = braid ? .0028 * Math.sin(13 * TAU * t + phase) : .009 * curl * t;
        path.push(new THREE.Vector3(w * Math.cos(a) + plait, .046 * Math.sin(t * Math.PI * 1.45) - length * size * t ** 1.45,
          -.018 - .112 * (1 - Math.exp(-5 * t)) + .034 * t + w * Math.sin(a) + .007 * t * curl));
      }
    }
    const base = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, p = path[i], dir = new THREE.Vector3().subVectors(path[Math.min(steps, i + 1)], path[Math.max(0, i - 1)]).normalize();
      const u = new THREE.Vector3().crossVectors(dir, bun ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0)).normalize();
      const v = new THREE.Vector3().crossVectors(dir, u);
      const radius = bun ? .016 : (braid ? .010 : .012) * (1 - .4 * t) * Math.min(1, (1 - t) * (braid ? 30 : 8));
      for (let k = 0; k < sides; k++) {
        const a = TAU * k / sides + (braid ? i * .6 : 0);
        const n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
        const tone = shade * (k % 2 ? 1.12 : .8);
        pos.push(p.x + n.x * radius, p.y + n.y * radius, p.z + n.z * radius);
        nor.push(n.x, n.y, n.z); colors.push(tone, tone, tone);
        if (!i) continue;
        const a0 = base + (i - 1) * sides, l = a0 + k, h = a0 + (k + 1) % sides;
        index.push(l, h, l + sides, h, h + sides, l + sides);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [key, values] of [['position', pos], ['normal', nor], ['color', colors]]) g.setAttribute(key, new THREE.Float32BufferAttribute(values, 3));
  g.setIndex(index); g.computeBoundingSphere();
  return g;
}

// The tie follows the skull exactly. A damped pendulum responds to changes
// in velocity, including the movement of the tie when the head turns.
export function tied(p, scalp, bend, small) {
  const [style, , color] = p.look.hair || [];
  if (!['braids', 'swept', 'twist'].includes(style)) return null;
  const r = dice(p, 313), bun = style === 'twist' || Math.abs(r() - .5) < .13;
  const root = new THREE.Vector3(...bend(bun ? [0, 1.973, -.039] : [0, 1.939, -.064]));
  const material = kind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .74, color: new THREE.Color(...color) }), 'hair');
  const mesh = new THREE.Mesh(bundle(r, style === 'braids', bun, small), material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
  scalp.add(mesh);
  const last = new THREE.Vector3(), point = last.clone(), velocity = last.clone(), delta = last.clone(), force = last.clone();
  const inverse = new THREE.Matrix3(), angle = new THREE.Euler(), speed = new THREE.Vector2();
  let ready = false;
  return {
    mesh,
    dispose() { scalp.remove(mesh); mesh.geometry.dispose(); material.dispose(); },
    place(dt) {
      const head = scalp.matrixWorld;
      point.copy(root).applyMatrix4(head);
      if (!ready || point.distanceToSquared(last) > .36 || dt > .1) {
        angle.set(0, 0, 0); speed.set(0, 0); velocity.set(0, 0, 0); ready = true;
      } else if (dt > 0) {
        delta.subVectors(point, last).divideScalar(dt);
        force.subVectors(delta, velocity).negate().applyMatrix3(inverse.setFromMatrix4(head).invert()).clampLength(0, 3);
        velocity.copy(delta);
        const impulse = bun ? .035 : .48;
        speed.x -= impulse * (force.z - .44 * force.y);
        speed.y += impulse * force.x;
        const steps = Math.ceil(dt * 120), h = dt / steps;
        for (let i = 0; i < steps; i++) {
          speed.x -= (angle.x * 78 + speed.x * 7) * h;
          speed.y -= (angle.z * 64 + speed.y * 6) * h;
          angle.x = clamp(angle.x + h * speed.x, -.12, .78);
          angle.z = clamp(angle.z + h * speed.y, -.78, .78);
        }
      }
      last.copy(point);
      mesh.matrix.makeRotationFromEuler(angle).setPosition(root);
      mesh.matrixWorld.multiplyMatrices(head, mesh.matrix);
    }
  };
}
