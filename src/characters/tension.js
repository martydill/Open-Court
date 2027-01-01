// Read the pose being drawn, including interpolated replay poses. The
// first two values are elbow bend, the last two signed ankle flexion.
import { clamp, len3, sm } from '../math.js';

// Turn two rest axes with their respective bones. Normalising each
// removes differences in limb length and the player's overall height.
function angle(a, b, x, y, z, u, v, w) {
  return m => {
    const ax = x * m[a] + y * m[a + 4] + z * m[a + 8], bx = u * m[b] + v * m[b + 4] + w * m[b + 8];
    const ay = x * m[a + 1] + y * m[a + 5] + z * m[a + 9], by = u * m[b + 1] + v * m[b + 5] + w * m[b + 9];
    const az = x * m[a + 2] + y * m[a + 6] + z * m[a + 10], bz = u * m[b + 2] + v * m[b + 6] + w * m[b + 10];
    return (ax * bx + ay * by + az * bz) / Math.max(.0001, len3(ax, ay, az) * len3(bx, by, bz));
  };
}

export function tension(bones) {
  const sides = ['L ', 'R '].map((side, i) => {
    const bone = name => bones.indexOf(side + name) * 16, s = i ? -1 : 1;
    return {
      arm: angle(bone('UpperArm'), bone('Forearm'), s * .720, -.694, .022, s * .633, -.680, .369),
      ankle: angle(bone('Calf'), bone('Foot'), 0, 1, 0, 0, 0, 1)
    };
  });
  return (matrices, out) => {
    for (let i = 0; i < 2; i++) {
      out[i] = sm(.94, -.35, sides[i].arm(matrices));
      out[i + 2] = clamp(2 * sides[i].ankle(matrices), -1, 1);
    }
  };
}
