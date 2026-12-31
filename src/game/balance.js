// Where the hips go over the planted feet. The rig eases these offsets before
// solving the legs, so the feet and the ball keep their own targets.
import { clamp, sm, TAU } from '../math.js';
import { HANDLES } from '../animation/handles.js';
import { curve } from '../animation/dunks.js';
import { drawn } from './dribble.js';

export function balance(f, pose) {
  const { p, a, take, arm, cel, sp, own, ball, vl, vf } = f;
  if (a?.dunk || a?.name === 'layup' || f.lie || p.emo) return;
  if (cel) {
    // Gather on the back foot, then put the weight behind the gesture.
    const { t, len, lead } = cel.q, g = lead ? -1 : 1;
    const load = sm(0, .14, t) * (1 - sm(.14, .36, t));
    const show = sm(.14, .42, t) * (1 - sm(len - .32, len, t));
    const still = 1 - sm(.4, 1.8, sp);
    pose.sink += .036 * load * still;
    pose.shift += g * (.048 * show - .033 * load) * still;
    pose.nod = [pose.nod[0] + .10 * load - .045 * show, pose.nod[1], pose.nod[2]];
    return;
  }
  if (a?.name === 'pass') {
    const load = sm(0, .45, a.t / a.rel) * (1 - sm(.45, .94, a.t / a.rel));
    const push = sm(.55 * a.rel, a.rel, a.t) * (1 - sm(a.rel + .07, a.end, a.t));
    pose.seat += .042 * load - .075 * push;
    pose.shift += a.side * (.04 * load - .025 * push);
    pose.sink += .028 * load;
    pose.round += .12 * push;
    return;
  }
  if (take) {
    // Meet the ball, then let the elbows and knees absorb it together.
    const give = take.had ? sm(0, .105, p.got.t) : 0;
    pose.seat += take.k * (.13 * give - .055);
    pose.sink += .058 * give * take.k;
    pose.shift += clamp(take.at[0], -.55, .55) * .14 * take.k;
    return;
  }
  if (a) return;
  if (arm) {
    const { hands, k, body } = arm;
    if (hands === 'reach' || hands === 'lane' || hands === 'raised') {
      pose.shift += .14 * body.bend;
      pose.seat -= (hands === 'raised' ? .025 : .062) * k;
    } else if (hands === 'chin' || hands === 'wait') {
      pose.seat += .05 * k;
      pose.sink += .028 * k;
    }
    return;
  }
  if (own && (p.post || p.sp?.half != null)) {
    // Keep the low dribble in time with each shove, then unweight the pivot.
    const load = p.post ? 1 : 1 - sm(.08, .8, p.sp.t / p.sp.d);
    const push = p.post ? Math.sin(Math.PI * p.post.shove) : 0;
    pose.seat += .045 * load + .037 * push;
    pose.shift += .039 * p.sd * load;
    pose.sink += .025 * (load - push);
    return;
  }
  if (f.hold || f.screen) {
    const pressure = f.hold?.q?.k ?? f.hold?.reel ?? 1;
    pose.seat += f.screen ? .045 : .035 * pressure;
    pose.sink += f.screen ? .03 : .02 * pressure;
    pose.shift += .12 * (f.work?.bend || 0);
    return;
  }
  if (own && ball.st === 'drib') {
    const q = drawn(p), guard = p.A.gk, beat = Math.cos(TAU * (p.drp - .25));
    // Load the outside leg just ahead of the shoulder fake.
    pose.shift += q ? .08 * curve(HANDLES[q.k].bend, q.t + .055, 1) * q.a * sm(.03, .14, q.t)
      : p.sd * (.026 + .013 * beat) * guard * (1 - sm(1, 2.7, sp));
    if (q) return;
    pose.seat += .048 * guard;
    pose.twist += p.sd * (.08 + .04 * beat) * sm(2.8, 5.5, vf);
    pose.sink += (.03 + .012 * beat) * guard;
    return;
  }
  if (f.def && f.near < 5 && !f.ag && !f.rest) {
    const ready = (1 - sm(3.4, 5, f.near)) * (1 - sm(3, 5, vf));
    pose.seat += .055 * ready;
    pose.sink += (.043 + .026 * sm(0, 2, Math.abs(vl))) * ready;
    pose.shift += .052 * clamp(vl / 2.6, -1, 1) * ready;
    return;
  }
  const still = 1 - sm(.1, 1.6, sp);
  if (own && !f.idle) {
    // A pivot carries the ball around with the hips. Stay centred under it.
    // On a rip, follow the ball across to keep some bend in the far elbow.
    const triple = p.A.pose.startsWith('triple'), g = f.ag;
    const through = g ? Math.sin(Math.PI * clamp(g.t / g.len, 0, 1)) : 0;
    if (g?.n.startsWith('pivot')) {
      // Rise out of triple threat and look over the turning shoulder.
      pose.nod = [0, 0, (g.n.endsWith('~') ? 1 : -1) * .24 * through];
      return;
    }
    pose.sink += (triple ? .03 : .023) * still;
    if (g?.n.startsWith('jab')) pose.seat -= .065 * through;
    if (g?.n === 'sweep') pose.shift += .20 * p.A.bp[0] * through;
    if (triple || g) return;
    pose.seat += .045 * still;
    pose.shift += .036 * p.sd * still;
  }
  // A small weight change over a breath, then shoulder counter-rotation in stride.
  const breath = Math.sin(p.rig.idleT * (2.2 + p.A.seed) + p.id);
  const stride = Math.cos(TAU * (p.rig.phase - .41));
  if (f.idle) {
    // Leave the shoulders in place when hands rest on the opposite arm
    // or balance a ball. Let the head follow the breath instead.
    const [pitch, roll, turn] = pose.nod || [0, 0, 0];
    pose.nod = [pitch + .046 * breath, roll + .026 * breath, turn];
    return;
  }
  pose.shift += .021 * breath * still;
  pose.shrug = (pose.shrug || 0) + .05 * (1 + breath) * still;
  pose.twist += (.053 * stride - .072 * clamp(vl / 3, -1, 1)) * (1 - still);
  pose.seat += .056 * f.stop - .046 * f.push;
}
