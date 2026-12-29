// Resting hand detail. Measure on the plane of the palm so the relief
// stays on the back of the hand when the fingers curl around the ball.
import { sm } from '../math.js';
import { finest } from './finer.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const bell = x => Math.exp(-x * x);
const hands = pos => v => Math.abs(pos[v * 3]) > .622;

function palm(side, H, { hd, pn }) {
  const origin = H[side + ' Hand'];
  const across = [hd[1] * pn[2] - hd[2] * pn[1], hd[2] * pn[0] - hd[0] * pn[2], hd[0] * pn[1] - hd[1] * pn[0]];
  const joint = id => {
    const r = H[side + ' Finger' + id].map((x, i) => x - origin[i]);
    return [dot(r, hd), dot(r, across), dot(r, pn)];
  };
  const roots = ['1', '2', '3', '4'].map(joint);
  const hinges = ['11', '21', '31', '41'].map(joint);
  // Tendons fan out from the wrist. Each ridge runs into a rounded
  // knuckle and stops before the web between the fingers.
  function height(u, v, depth) {
    let h = 0;
    for (const [x, y, z] of roots) {
      const line = y * (.28 + .72 * u / x);
      h += (.00125 * bell((v - line) / .0055) * bell((u - .064) / .041)
        + .0027 * bell((u - x) / .013) * bell((v - y) / .009)) * sm(z, z - .009, depth);
    }
    for (const [x, y, z] of hinges) h += .00135 * bell((u - x) / .009) * bell((v - y) / .008) * sm(z, z - .006, depth);
    return h * sm(.006, .03, u);
  }
  return (pos, nor, o) => {
    const r = origin.map((x, k) => pos[o + k] - x);
    const u = dot(r, hd), v = dot(r, across), depth = dot(r, pn);
    const h = height(u, v, depth);
    if (h < .000001) return;
    const du = (height(u + .001, v, depth) - height(u - .001, v, depth)) / .002;
    const dv = (height(u, v + .001, depth) - height(u, v - .001, depth)) / .002;
    const n = pn.map((x, k) => nor[o + k] / 127);
    const facing = dot(n, pn);
    for (let k = 0; k < 3; k++) {
      pos[o + k] -= h * pn[k];
      n[k] += facing * (du * hd[k] + dv * across[k]);
    }
    const scale = 127 / (Math.hypot(...n) || 1);
    for (let k = 0; k < 3; k++) nor[o + k] = Math.round(n[k] * scale);
  };
}

// Two smoothing passes keep weights local to each finger. The arm's
// longer smoothing would spread the grip across neighbouring joints.
export function refineHands(mesh, from, to, { H, arm }) {
  const f = finest(mesh, mesh.ix, from, to, hands, .011, 0, 2);
  const left = palm('L', H, arm.L), right = palm('R', H, arm.R), inside = hands(f.pos);
  for (const v of new Set(f.ix.subarray(from, to + f.added))) {
    if (inside(v)) (f.pos[v * 3] > 0 ? left : right)(f.pos, f.nor, v * 3);
  }
  return f;
}
