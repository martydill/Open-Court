// The ball you see.
import * as THREE from 'three';
import * as S from '../shaders.js';
import { CT } from '../game/court.js';
export class BallMesh {
  constructor(scene, wood, uClay, zc) {
    this.zc = zc; this.uRot = { value: new THREE.Matrix3() }; this.axis = new THREE.Vector3(); this.roll = new THREE.Quaternion(); this.m4 = new THREE.Matrix4(); this.spin = null;
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(CT.B, 48, 32), S.patchBall(new THREE.MeshStandardMaterial({ color: 0xffffff, map: wood, roughness: .5 }), { uClay, vRot: this.uRot })); this.mesh.castShadow = this.mesh.receiveShadow = true; scene.add(this.mesh);
  }
  get position() { return this.mesh.position; }
  get quaternion() { return this.mesh.quaternion; }
  // put it where the game has it, and turn it by as much as it has spun since
  follow(b) { const o = b.own; const [x, y, z] = b.drawn || [b.x, b.y, b.z]; this.position.set(x, y, z + this.zc); this.axis.set(...(o ? b.upright ? [0, 1, 0] : [Math.cos(o.yaw), 0, -Math.sin(o.yaw)] : b.ax)).normalize(); this.quaternion.premultiply(this.roll.setFromAxisAngle(this.axis, b.spin - (this.spin ?? b.spin))); this.spin = b.spin; }
  // its pattern is painted in the shader, which needs to know how it is turned as the camera sees it
  faceTo(camera) { this.mesh.updateMatrixWorld(); this.uRot.value.setFromMatrix4(this.m4.multiplyMatrices(camera.matrixWorldInverse, this.mesh.matrixWorld)); }
}
