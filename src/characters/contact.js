// A gap between the animated grip and the displayed ball can be larger
// than a finger during a catch or a transition. Fit the whole hand first:
// moving individual vertices that far would split the fingers apart.
import { len3 } from '../math.js';

function samples({ bones, H }, side) {
  const at = name => H[side + name];
  const hand = at('Hand'), points = [];
  const add = (name, p, radius) => points.push({ bone: 16 * bones.indexOf(side + name), p, radius });
  add('Hand', hand, .022);
  for (let i = 0; i < 5; i++) {
    const root = 'Finger' + i, knuckle = at(root), mid = at(root + '1'), last = at(root + '2');
    add('Hand', hand.map((v, k) => (v + knuckle[k]) * .5), .017);
    add(root, knuckle, .014);
    add(root + '1', mid, .011);
    add(root + '2', last, .010);
    add(root + '2', last.map((v, k) => v + .8 * (v - mid[k])), .009);
  }
  return points;
}

export function handContact(pack) {
  const sides = [samples(pack, 'L '), samples(pack, 'R ')];
  const relative = new Float32Array(sides[0].length * 3);
  // j holds the displayed sphere. The next two texels hold independent
  // offsets for left and right, calculated afresh even on replay frames.
  return (bm, j, grip) => {
    for (let s = 0; s < 2; s++) {
      const out = j + 4 + 4 * s, points = sides[s];
      bm[out] = bm[out + 1] = bm[out + 2] = 0;
      if (!bm[j + 3]) continue;
      let near = true;
      for (let i = 0; i < points.length; i++) {
        const { bone, p } = points[i];
        for (let k = 0; k < 3; k++) {
          const m = bone + k;
          relative[3 * i + k] = bm[m] * p[0] + bm[m + 4] * p[1] + bm[m + 8] * p[2] + bm[m + 12] - bm[j + k];
        }
        if (!i && len3(relative[0], relative[1], relative[2]) > .39) { near = false; break; }
      }
      if (!near) continue;
      let x = 0, y = 0, z = 0;
      for (let pass = 0; pass < 4; pass++) {
        let moved = false;
        for (let i = 0; i < points.length; i++) {
          const a = relative[3 * i] + x, b = relative[3 * i + 1] + y, c = relative[3 * i + 2] + z;
          const d = len3(a, b, c), shift = bm[j + 3] + points[i].radius - d;
          if (shift <= .0001 || d < .001) continue;
          x += a * shift / d; y += b * shift / d; z += c * shift / d;
          moved = true;
        }
        if (!moved) break;
      }
      const scale = .105 / Math.max(.105, len3(x, y, z));
      bm[out] = x * scale; bm[out + 1] = y * scale; bm[out + 2] = z * scale;
      if (!grip) continue;
      // Each group starts in the palm. Follow the three segments from
      // knuckle to tip after the whole hand has settled against the ball.
      for (let root = 2; root < points.length; root += 5) {
        for (let i = root; i < root + 3; i++) {
          const k = i * 3;
          grip.add(relative[k] + bm[out], relative[k + 1] + bm[out + 1], relative[k + 2] + bm[out + 2], points[i].radius,
            relative[k + 3] + bm[out], relative[k + 4] + bm[out + 1], relative[k + 5] + bm[out + 2], points[i + 1].radius, bm[j + 3]);
        }
      }
    }
  };
}
