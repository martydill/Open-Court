// How much of a joint's radius to restore when skinning compresses it.
// Bone weights identify the moving parts, including the forearm twist
// bones. A single bone cannot collapse the joint.
import { sm } from '../math.js';

export function support(pos, nor, si, sw, ix, [from, to], bones, H) {
  const offsets = new Float32Array(pos.length);
  const parts = bones.map(n => n.slice(2));
  for (const v of new Set(ix.subarray(from, to))) {
    const o = v * 3, side = pos[o] > 0 ? 'L ' : 'R ';
    const near = (name, a, b) => {
      const [x, y, z] = H[side + name];
      return sm(b, a, Math.hypot(pos[o] - x, pos[o + 1] - y, pos[o + 2] - z));
    };
    let influences = 0, finger = 0, arm = 0, leg = 0;
    for (let i = v * 4; i < v * 4 + 4; i++) {
      if (!sw[i]) continue;
      influences++;
      const part = parts[si[i]], w = sw[i] / 255;
      if (part.startsWith('Finger')) finger += w;
      if (/^(Hand|Fore|UpperArm|ArmRoot)/.test(part)) arm += w;
      if (part === 'Calf' || part === 'Thigh') leg += w;
    }
    if (influences < 2) continue;
    const radius = .005 * finger + arm * (.011 * near('Hand', .03, .079)
      + .021 * near('Forearm', .067, .115) + .014 * near('UpperArm', .065, .12))
      + leg * .024 * near('Calf', .075, .13);
    for (let k = o; k < o + 3; k++) offsets[k] = nor[k] * radius / 127;
  }
  return offsets;
}
