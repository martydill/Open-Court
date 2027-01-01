// The ball you see.
import * as THREE from 'three';
import * as S from '../shaders.js';
import { sm } from '../math.js';
import { CT } from '../game/court.js';
import { Grip } from '../characters/grip.js';
import { canvas } from '../art/canvas.js';

// Leave a clear border so the stamp fades cleanly through the mip levels.
function stamp() {
  return new THREE.CanvasTexture(canvas(512, 192, g => {
    g.translate(256, 110); g.transform(1, 0, -.18, 1, 0, 0);
    g.textAlign = 'center'; g.font = '900 102px Anton, sans-serif';
    g.save(); g.scale(448 / g.measureText('OPEN COURT').width, 1);
    g.lineWidth = 3; g.strokeText('OPEN COURT', 0, 37);
    g.fillText('OPEN COURT', 0, 37); g.restore();
    g.fillRect(-224, 50, 448, 6);
    for (const x of [-224, 64]) g.fillRect(x, -73, 160, 6);
    for (const x of [-36, 0, 36]) {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5, r = (i % 2 ? 7 : 16) * (x ? .75 : 1);
        g.lineTo(x + Math.sin(a) * r, -70 - Math.cos(a) * r);
      }
      g.fill();
    }
  }));
}

export class BallMesh {
  constructor(scene, uClay, zc) {
    this.zc = zc; this.axis = new THREE.Vector3(); this.roll = new THREE.Quaternion(); this.spin = null; this.flat = 0; this.stretch = new THREE.Matrix4();
    this.grip = new Grip();
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(CT.B, 64, 40), S.patchBall(new THREE.MeshStandardMaterial({ map: stamp() }), { uClay, uGrip: this.grip.ends, uGripCount: this.grip.count })); this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.geometry.computeBoundingSphere();
    this.mesh.geometry.boundingSphere.radius *= 1.12; // clearance for compression and the lowered centre
    scene.add(this.mesh);
  }
  get position() { return this.mesh.position; }
  get quaternion() { return this.mesh.quaternion; }
  // Scale after the rotation, so the short axis stays vertical no matter
  // how the seams turn. Preserve volume and keep the bottom on the court.
  get squash() { return this.flat; }
  set squash(flat) {
    const m = this.mesh;
    this.flat = flat;
    m.matrixAutoUpdate = !flat;
    if (!flat) return;
    const side = 1 / Math.sqrt(1 - flat);
    m.updateMatrix();
    m.matrix.premultiply(this.stretch.makeScale(side, 1 - flat, side)).setPosition(m.position.x, m.position.y - flat * CT.B, m.position.z);
  }
  follow(b) {
    const o = b.own, d = b.roll, [x, y, z] = b.drawn || [b.x, b.y, b.z];
    const contact = b.impact && y < CT.B + .12 ? sm(.018, .002, b.impact.age) : 0;
    const flat = contact ? .073 * sm(1.2, 8, b.impact.speed) * contact : 0;
    this.position.set(x, y + (CT.B - y) * contact, z + this.zc);
    if (!o) this.axis.set(...(b.turnAxis || b.ax));
    else if (b.upright) this.axis.set(0, 1, 0);
    else if (b.st === 'drib' && d && (d.wx || d.wz)) this.axis.set(d.wx, 0, d.wz);
    else this.axis.set(Math.cos(o.yaw), 0, -Math.sin(o.yaw));
    this.quaternion.premultiply(this.roll.setFromAxisAngle(this.axis.normalize(), b.spin - (this.spin ?? b.spin)));
    this.spin = b.spin;
    this.squash = flat;
  }
}
