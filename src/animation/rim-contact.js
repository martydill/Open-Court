// Read both previous poses before posing either man. Nothing measured from
// a bone is used to decide when the grip releases or where the player lands.
import { clamp, mix, sm } from '../math.js';

const legs = ['L ', 'R '];
const bone = (p, n) => p.rig.bone(n, [0, 0, 0]);
function distance(point, a, b) {
  const d = b.map((v, i) => v - a[i]), r = point.map((v, i) => v - a[i]);
  const u = clamp((d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1), 0, 1);
  return Math.hypot(...d.map((v, i) => r[i] - u * v));
}

function nearestLeg(p, q) {
  let gap = .24, caught;
  for (const [i, side] of legs.entries()) {
    const foot = bone(p, side + 'Foot'), toe = bone(p, side + 'Toe0');
    for (const [j, other] of legs.entries()) {
      const knee = bone(q, other + 'Calf'), ankle = bone(q, other + 'Foot');
      const d = Math.min(distance(foot, knee, ankle), distance(toe, knee, ankle), distance(knee, foot, toe));
      if (d < gap) { gap = d; caught = { i, j, t: 0, gap, q }; }
    }
  }
  return caught;
}

export function prepareRimContact(G, dt) {
  G.posing.dunker = null;
  for (const p of G.p) {
    const a = p.act;
    if (p.off || !a?.dunk || a.miss || a.lost) continue;
    G.posing.dunker = p;
    if (a.under && !a.avoid) {
      const q = a.under;
      const side = (q.x - p.x) * Math.cos(p.yaw) - (q.z - p.z) * Math.sin(p.yaw);
      a.avoid = { near: Math.abs(side) < .05 ? a.hand : side > 0 ? 0 : 1, t: 0 };
    }
    if (a.avoid) a.avoid.t += dt;
    if (a.body) a.hitTime = (a.hitTime || 0) + dt;
    if (a.snag) a.snag.t += dt;
    else if (a.hg && !a.dropped && a.under?.act?.name === 'fall' && !a.under.off) {
      a.snag = nearestLeg(p, a.under);
    }
    const q = a.screen;
    if (q && !q.off && !q.act) {
      const dx = q.x - p.x, dz = q.z - p.z;
      const along = dx * a.ux + dz * a.uz;
      const near = 1 - sm(.22, .74, Math.abs(dx * a.uz - dz * a.ux));
      a.vault = near * sm(a.off0 - .13, a.off0 + .12, a.t) *
        (1 - sm(.35, 1.26, along)) * sm(-1, -.35, along) * (1 - sm(.04, .40, a.rt || 0));
    } else a.vault = 0;
  }
}

// The low player folds over his planted feet. A shin that catches a shoe
// gives a little before the two legs separate again.
export function belowRim(shooter, f, pose) {
  const { p, W, dv } = f, a = shooter.act;
  if (f.own) return;
  const d = Math.hypot(p.x - shooter.x, p.z - shooter.z);
  // A player in the jumper's path pulls his arms in before contact.
  // Keep them at his sides as he ducks or starts to break his fall.
  if (!p.act && d < 1.55 && a.t > a.off0 - .18 && !a.dropped && !a.late) {
    const w = 1 - sm(.86, 1.55, d);
    for (let i = 0; i < 2; i++) {
      const g = i ? -1 : 1;
      pose.hands[i] = { p: W(g * .37, (.99 - .25 * (p === a.screen ? a.vault : 0)) * p.s, .02),
        f: dv(0, -1, .25), n: dv(-g, 0, 0), w, pole: [.80, -.3, -.4], soft: 14, rate: 14 };
    }
    pose.on = null;
  }
  if (a.screen === p && a.vault && !p.act) {
    const w = a.vault;
    pose.sink = (pose.sink || 0) + .32 * w;
    pose.bow = (pose.bow || 0) + .90 * w;
    pose.seat += .12 * w;
    pose.nod = [.28 * w, 0, 0];
  }
  // His feet come up as the shoulders hit the floor. The nearer shin
  // folds back under him if the dunker's shoe brushes it.
  if (a.under === p && pose.lie && p.act.kind === 'flat') {
    const t = p.act.t, rebound = sm(.32, .62, t) * (1 - sm(.67, 1.04, t));
    const j = (p.x - shooter.x) * Math.cos(p.yaw) - (p.z - shooter.z) * Math.sin(p.yaw) > 0 ? 2 : 0;
    pose.lie.legs[j] += .55 * rebound;
    pose.lie.legs[j + 1] -= .52 * rebound;
  }
  if (a.under === p && !p.act && p !== a.screen) {
    const duck = (1 - sm(.36, 1.25, d)) * sm(0, .15, a.rt || 0);
    pose.sink = (pose.sink || 0) + .22 * duck;
    pose.bow = (pose.bow || 0) + .58 * duck;
    pose.nod = [.24 * duck, 0, 0];
  }
  const link = a.snag;
  if (link?.q === p && pose.lie && link.t < .34) {
    const w = sm(0, .09, link.t) * (1 - sm(.11, .34, link.t));
    pose.lie.legs[link.j * 2] -= .22 * w;
    pose.lie.legs[link.j * 2 + 1] += .30 * w;
  }
}

// Add to the actual jump, with the leading knee and the trailing heel
// responding independently. Open the thighs at the hips, never the knees.
export function clearLegs(a, pose) {
  const v = a.vault || 0, q = a.under, link = a.snag;
  if (!v && !q && !link && !a.body) return;
  const k = a.dropped ? 1 - sm(.01, a.fall.duration * .88, a.dt) : 1;
  const t = a.hg;
  const flight = sm(a.off0, a.off0 + .16, a.t);
  const hit = a.body ? flight * sm(0, .12, a.hitTime) * (1 - sm(.04, .30, a.rt || 0)) * sm(1.5, 4.6, a.body.v) : 0;
  const ground = q?.act?.name === 'fall';
  const avoid = q ? sm(0, ground ? .38 : .19, a.avoid.t) * k : 0;
  const near = a.avoid?.near;
  const L = pose.legs;
  if (!L) return;
  const wind = a.exit ? sm(0, .18, t - a.exit.start) * k : 0;
  const guard = ground ? avoid * sm(.07, .38, t) : avoid;
  const wide = v * flight;
  if (L.length === 2) L.push(...L);
  pose.openLegs = [0, 0];
  for (let i = 0; i < 2; i++) {
    const lead = i === a.hand, j = i * 2;
    const up = link?.i === i ? sm(.025, .18, link.t) * (1 - sm(.23, .53, link.t)) * k : 0;
    const tuck = guard * (i === near ? 1 : .65);
    L[j] = mix(L[j], lead ? 1.12 : .71, wide) + hit * (lead ? .41 : .16);
    L[j + 1] = mix(L[j + 1], lead ? 1.28 : 1.52, wide) + hit * .39;
    L[j] = mix(L[j], .80 + .18 * Math.sin(5 * t + i), tuck) + up * .64;
    L[j + 1] = mix(L[j + 1], 1.54, tuck) + up * .56;
    pose.openLegs[i] = .80 * wide + .17 * hit + .28 * tuck + .31 * up + .13 * wind;
  }
  if (q) {
    pose.nod = [.24 * avoid, 0, 0];
    if (a.exit && a.dropped) {
      const step = a.dt - a.fall.duration;
      const brace = sm(-.16, .02, step) * (1 - sm(.04, .23, step));
      pose.landing = (pose.landing || 0) + .046 * brace;
      pose.turn = (pose.turn || 0) + Math.sign(a.exit.speed) * .24 * brace;
    }
  }
}
