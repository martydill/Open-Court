// Reads a BVH motion file: a skeleton, then one line of numbers per frame. Matrices are row-major 3x3 arrays.
export const mul = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
export const turn = (m, v) => [0, 3, 6].map(i => m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2]);
export const flip = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; // the inverse of a rotation
export const about = ([x, y, z], t) => { const c = Math.cos(t), s = Math.sin(t), k = 1 - c; return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k]; };
const AXIS = { X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] };

export function readBvh(text) {
  const cut = text.search(/^\s*MOTION\s*$/m); if (cut < 0) throw new Error('not a BVH file: no MOTION section');
  const joints = [], stack = []; let channels = 0, end = false;
  for (const line of text.slice(0, cut).split('\n')) {
    const w = line.trim().split(/\s+/);
    if (w[0] === 'ROOT' || w[0] === 'JOINT') joints.push({ name: w.slice(1).join(' '), parent: stack.at(-1) ?? -1, offset: [0, 0, 0], ch: [] });
    else if (w[0] === 'End') end = true;
    else if (w[0] === '{') stack.push(end ? null : joints.length - 1);
    else if (w[0] === '}') { stack.pop(); end = false; }
    else if (w[0] === 'OFFSET' && !end) joints.at(-1).offset = w.slice(1, 4).map(Number);
    else if (w[0] === 'CHANNELS') for (const c of w.slice(2)) joints.at(-1).ch.push([c, channels++]);
  }
  const body = text.slice(cut), count = +/Frames:\s*(\d+)/.exec(body)[1], [head, step] = /Frame Time:\s*([\d.eE+-]+)/.exec(body);
  const n = body.slice(body.indexOf(head) + head.length).trim().split(/\s+/).map(Number); if (n.length < count * channels) throw new Error(`BVH file ends early: ${Math.floor(n.length / channels)} of ${count} frames`);
  return { joints, count, dt: +step, frames: i => n.slice(i * channels, (i + 1) * channels) };
}

// where every joint is in one frame, in the file's own units: world rotation R and position P, by name
export function pose(bvh, i) {
  const f = bvh.frames(i), out = {}, all = [];
  for (const j of bvh.joints) {
    let m = [1, 0, 0, 0, 1, 0, 0, 0, 1], p = [...j.offset];
    for (const [c, k] of j.ch) if (c.endsWith('position')) p['XYZ'.indexOf(c[0])] = f[k] + (j.parent < 0 ? 0 : j.offset['XYZ'.indexOf(c[0])]); else m = mul(m, about(AXIS[c[0]], f[k] * Math.PI / 180));
    const up = all[j.parent], q = up ? { R: mul(up.R, m), P: turn(up.R, p).map((v, k) => v + up.P[k]) } : { R: m, P: p }; all.push(q); out[j.name] = q;
  } return out;
}
