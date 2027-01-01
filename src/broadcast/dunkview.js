// Choose a single slow-motion angle from the recorded play. Coordinates
// here are court metres, both for choosing a view and for showing it.
import { clamp, mix, sm } from '../math.js';
import { CT } from '../game/court.js';

export function dunkView(v, side, team, u, b, tall) {
  const d = team ? -1 : 1, hz = d * CT.HZ;
  const look = (x, y, z, k, height, m, fov, roll = 0) => ({
    x, y, z: hz + d * z, tx: mix(b.x, 0, k), ty: height, tz: mix(b.z, hz, m), fov, roll
  });
  if (v === 1) return look(side * mix(3.3, 2.5, u), mix(.7, 1.3, u), -mix(2.1, 1.5, u),
    tall ? .05 : .35, clamp(b.y - .55, 1.2, 2.5), tall ? .05 : .3, tall ? 70 : 50);
  if (v === 2) return look(-side * mix(1.5, 1.1, u), mix(.55, .8, u), mix(.9, 1.25, u),
    .3, clamp(b.y - .35, 1.4, 2.8), .2, tall ? 78 : 60, side * .05);
  if (v === 3) {
    const a = mix(-.5, .55, u) * side;
    return look(Math.sin(a) * 3.9, mix(1.5, 2.3, u), -Math.cos(a) * 3.9,
      .4, clamp(b.y - .5, 1.3, 2.4), .4, tall ? 66 : 48);
  }
  return look(side * mix(2.2, 1.7, u), mix(4.3, 4, u), -mix(.6, .3, u),
    .3, clamp(b.y - .7, 1.1, 2.4), .25, tall ? 74 : 56, -side * .06);
}

// Project onto the camera plane, keeping depth for the sightline test.
// Units are half the height of the frame, even on an upright phone.
function lens(c) {
  const dx = c.tx - c.x, dy = c.ty - c.y, dz = c.tz - c.z;
  const flat = Math.hypot(dx, dz), length = Math.hypot(flat, dy);
  const cos = Math.cos(c.roll), sin = Math.sin(c.roll), focal = 1 / Math.tan(c.fov * Math.PI / 360);
  return (point, radius) => {
    const x = point.x - c.x, y = point.y - c.y, z = point.z - c.z;
    const across = (z * dx - x * dz) / flat, along = (x * dx + z * dz) / flat;
    const up = (flat * y - along * dy) / length, depth = (flat * along + dy * y) / length;
    const k = focal / Math.max(depth, .1);
    return { x: k * (across * cos + up * sin), y: k * (up * cos - across * sin), depth, r: k * radius };
  };
}

// How much a projected limb obscures a target. Count only what lies
// between the lens and the target, including the dunker's own body.
function cover(p, a, b) {
  if (Math.max(a.depth, b.depth) < .15 || Math.min(a.depth, b.depth) >= p.depth) return 0;
  const dx = b.x - a.x, dy = b.y - a.y;
  const u = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  const depth = mix(a.depth, b.depth, u);
  if (depth < .15 || depth > p.depth - .08) return 0;
  const r = mix(a.r, b.r, u);
  return sm(r + p.r, r - .5 * p.r, Math.hypot(p.x - a.x - dx * u, p.y - a.y - dy * u));
}

const distance = (p, b) => Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z);
function cost(frame, clip, view, aspect, tall) {
  const { ball, time, players } = frame, u = clamp((time - clip.a) / (clip.b - clip.a), 0, 1);
  const project = lens(dunkView(view, clip.side, clip.team, u, ball, tall));
  const edge = p => sm(.87, 1.04, Math.max((Math.abs(p.x) + p.r) / aspect, Math.abs(p.y) + p.r));
  const rim = project({ x: 0, y: CT.RIM, z: clip.team ? -CT.HZ : CT.HZ }, CT.R);
  const target = project(ball, CT.B), hand = project(frame.hand, .07);
  let hidden = 0, grip = 0;
  for (const [a, b, radius] of players) {
    const start = project(a, radius), end = project(b, radius);
    hidden = Math.max(hidden, cover(target, start, end));
    grip = Math.max(grip, cover(hand, start, end));
  }
  // It is fine to find the hoop during the gather. Keep it in frame
  // through the throw-down and still see the player's face on the way up.
  const finish = sm(clip.score - .33, clip.score - .12, time);
  return 12 * hidden + 3 * grip + 12 * edge(target) + 3 * edge(hand)
    + 5 * finish * edge(rim) + edge(project(frame.head, .10));
}

function pose(sample, id, bones, players) {
  const { ball, time, matrices, size } = sample;
  const limb = [], hands = [];
  let head;
  for (let i = 0; i < players.length; i++) {
    if (players[i].off) continue;
    // Rig.write stores each joint relative to its rest position.
    const joint = name => {
      const index = bones[name], j = size * i + 16 * index, [x, y, z] = players[i].rig.L.bones[index].H;
      const at = k => matrices[j + k] * x + matrices[j + 4 + k] * y + matrices[j + 8 + k] * z + matrices[j + 12 + k];
      return { x: at(0), y: at(1), z: at(2) };
    };
    const hips = joint('Pelvis');
    if (i !== id && distance(hips, ball) > 5) continue;
    const neck = joint('Neck'), skull = joint('Head'), scale = players[i].s;
    skull.y += .1 * scale;
    limb.push([hips, neck, .16 * scale], [skull, skull, .1 * scale]);
    if (i === id) head = skull;
    for (const side of ['L ', 'R ']) {
      const knee = joint(side + 'Calf'), wrist = joint(side + 'Hand');
      limb.push([joint(side + 'Thigh'), knee, .10 * scale], [knee, joint(side + 'Foot'), .06 * scale]);
      if (i === id) hands.push(wrist);
      else {
        const elbow = joint(side + 'Forearm');
        limb.push([joint(side + 'UpperArm'), elbow, .062 * scale], [elbow, wrist, .05 * scale]);
      }
    }
  }
  const hand = distance(hands[0], ball) < distance(hands[1], ball) ? hands[0] : hands[1];
  return { ball, time, players: limb, head, hand };
}

export function chooseView(recorder, players, clip, aspect, tall, zc, roll) {
  const fallback = 1 + Math.floor(roll * 4), player = players[clip.id];
  if (!player?.rig || player.off || !recorder.n || recorder.size < player.rig.L.bones.length * 16 || recorder.players.length !== players.length) return fallback;
  const bones = Object.fromEntries(player.rig.L.bones.map(({ n }, i) => [n, i]));
  const samples = [];
  for (let i = 0; i <= 12; i++) {
    const frame = recorder.sample(mix(clip.a, clip.score, i / 12), zc);
    if (frame && frame.time !== samples.at(-1)?.time) samples.push(pose(frame, clip.id, bones, players));
  }
  if (samples.length < 3) return fallback;
  const scores = [1, 2, 3, 4].map(view => samples.reduce((sum, f) => sum + cost(f, clip, view, aspect, tall), 0));
  // Keep variety among equally clear choices without cutting mid-action.
  const limit = Math.min(...scores) + .75;
  const clear = [1, 2, 3, 4].filter(v => scores[v - 1] <= limit);
  return clear[Math.floor(roll * clear.length)] ?? fallback;
}
