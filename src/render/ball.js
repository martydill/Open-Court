// The ball you see.
import * as THREE from 'three';
import * as S from '../shaders.js';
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
    this.zc = zc; this.axis = new THREE.Vector3(); this.roll = new THREE.Quaternion(); this.spin = null;
    this.grip = new Grip();
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(CT.B, 64, 40), S.patchBall(new THREE.MeshStandardMaterial({ map: stamp() }), { uClay, uGrip: this.grip.ends, uGripCount: this.grip.count })); this.mesh.castShadow = this.mesh.receiveShadow = true; scene.add(this.mesh);
  }
  get position() { return this.mesh.position; }
  get quaternion() { return this.mesh.quaternion; }
  // put it where the game has it, and turn it by as much as it has spun since
  follow(b) { const o = b.own; const [x, y, z] = b.drawn || [b.x, b.y, b.z]; this.position.set(x, y, z + this.zc); this.axis.set(...(o ? b.upright ? [0, 1, 0] : [Math.cos(o.yaw), 0, -Math.sin(o.yaw)] : b.ax)).normalize(); this.quaternion.premultiply(this.roll.setFromAxisAngle(this.axis, b.spin - (this.spin ?? b.spin))); this.spin = b.spin; }
}
