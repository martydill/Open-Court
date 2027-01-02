import { test } from 'node:test';
import assert from 'node:assert/strict';
import { poseTexture } from '../../src/render/pose.js';

test('the GPU pose carries translation in three texels and leaves the replay pose and controls intact', () => {
  const pose = Float32Array.of(
    0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 2, -3, 5, 1,
    2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 6, 7, 8, 1,
    9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24
  );
  const original = pose.slice();
  const sk = {
    computeBoneTexture() {
      this.boneMatrices = pose;
      this.boneTexture = { version: 1, image: { data: pose } };
    }
  };
  poseTexture(sk, 2);
  sk.update();
  const data = sk.boneTexture.image.data;
  assert.deepEqual(data.slice(0, 12), Float32Array.of(0, 1, 0, 2, -1, 0, 0, -3, 0, 0, 1, 5));
  assert.deepEqual(data.slice(16, 28), Float32Array.of(2, 0, 0, 6, 0, 2, 0, 7, 0, 0, 2, 8));
  assert.deepEqual(data.slice(32), original.slice(32));
  assert.deepEqual(sk.boneMatrices, original);

  // A second view of this frame reuses the packed pose. The next frame
  // refreshes both bones and controls in the same storage.
  pose[28] = -4;
  pose[47] = 1;
  sk.update();
  assert.equal(data[19], 6);
  sk.boneTexture.version++;
  sk.update();
  assert.equal(data[19], -4);
  assert.equal(data[47], 1);
});
