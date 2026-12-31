// Where the hips go over the planted feet. The rig eases these offsets before
// solving the legs, so the feet and the ball keep their own targets.
import { clamp, sm, TAU } from '../math.js';
import { HANDLES } from '../animation/handles.js';
import { curve } from '../animation/dunks.js';
import { drawn } from './dribble.js';

export function balance(f, pose) {
  const { p, a, take, arm, cel, sp, own, ball, vl, vf } = f;
  if (f.impact && !f.lie) pose.nod = f.impact;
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
  if (a?.name === 'pass') return deliver(f, pose);
  if (take) return receive(f, pose);
  if (a?.name === 'shot' && !a.drib && p.got?.kind === 'ready') {
    // Carry the bend in the knees into an immediate catch-and-shoot.
    const set = 1 - sm(.13, .32, p.got.t);
    pose.sink += .135 * set;
    pose.seat += .078 * set;
  }
  if (f.exit && a?.name === 'shot') {
    // The first part of the shot still has the load of the last dribble.
    pose.sink += .07 * f.exit.k;
    pose.seat += .055 * f.exit.k;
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
  if (!f.work && !f.ag) plant(f, pose);
  if (own && ball.st === 'drib') {
    handle(f, pose);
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
}

// Over the outside shoe on the way into the turn, then past it. Use the
// direction of the impulse in the player's frame, including a reversal.
function plant({ p, c, s, way, stop, push, own }, pose) {
  if (stop) {
    const h = p.hl, load = stop * (1 - sm(.25, .53, h.t));
    const side = c * h.dx - s * h.dz;
    pose.seat += (.047 * stop + .068 * load) * (s * h.dx + c * h.dz);
    pose.shift -= .092 * load * side;
    pose.sink += .052 * load;
    pose.bow += .13 * load;
    return;
  }
  if (!push) return;
  const side = c * way.ax - s * way.az, forward = s * way.ax + c * way.az;
  const leave = way.stay ? sm(0, .14, way.t) : sm(way.on - .035, way.off, way.t);
  const load = push * (1 - leave) * way.room, drive = push * leave * way.room;
  const travel = (.085 * drive - .051 * load) * (own ? .6 : 1);
  pose.shift += travel * side;
  pose.seat -= travel * forward + .046 * push * (1 - way.room);
  pose.sink += .054 * load;
  pose.bow += .10 * load + (way.stay ? .13 * drive : 0);
  pose.twist += .21 * side * push;
  pose.nod = [-.07 * drive, -.07 * side * push, .36 * side * push];
}

function handle({ p, exit }, pose) {
  if (p.bk) {
    // Retreat over the back foot, catch the weight, then come up to shoot.
    const u = p.bk.t / p.bk.d, land = sm(.37, .85, u);
    pose.seat += .072 * sm(0, .34, u) * (1 - land);
    pose.shift -= .05 * p.sd * Math.sin(Math.PI * u);
    pose.sink += .055 * land;
    pose.nod = [-.10 * land, 0, 0];
  } else if (p.hs) {
    const u = p.hs.t / p.hs.d, look = sm(0, .33, u) * (1 - sm(.60, .86, u));
    pose.nod = [-.19 * look, 0, -.10 * p.hs.a * look];
    pose.shrug += .17 * look;
  } else if (p.cr) {
    const q = p.cr, turn = sm(.12, .56, q.t / q.d) * (1 - sm(.72, 1, q.t / q.d));
    pose.nod = [-.10 * turn, 0, q.b * .21 * turn];
  }
  if (!exit) return;
  const { k, side, back } = exit;
  pose.sink += (back ? .052 : .066) * k;
  pose.seat += (back ? .048 : -.05) * k;
  pose.bow += (back ? .06 : .14) * k;
  if (!back) pose.twist += .17 * side * k;
}

// Step into the release. A bounce pass goes down through the legs while
// an overhead pass comes up off the back foot before the wrists snap.
function deliver({ a, sp }, pose) {
  const u = a.t / a.rel, still = 1 - sm(.8, 3.6, sp);
  const load = sm(0, .45, u) * (1 - sm(.45, .94, u));
  const push = sm(.55, 1, u) * (1 - sm(a.rel + .07, a.end, a.t));
  pose.seat += .042 * load - .075 * push;
  pose.shift += a.side * (.04 * load - .025 * push);
  pose.sink += .028 * load;
  pose.round += .12 * push;
  if (a.kind === 'bounce') {
    const low = sm(0, .69, u) * (1 - sm(a.rel, a.end, a.t));
    pose.sink += .115 * low;
    pose.bow += .16 * low;
    pose.nod = [-.13 * low, 0, 0];
  } else if (a.kind === 'over' || a.kind === 'baseball') {
    pose.seat += still * (.067 * load - .06 * push);
    pose.shift += a.side * still * (.062 * load - .047 * push);
    pose.shrug += .32 * sm(.23, .68, u) * (1 - sm(a.rel, a.end, a.t));
  } else if (a.kind === 'push' || a.kind === 'hook' || a.kind === 'wrap') {
    pose.twist += a.side * (.15 * load - .20 * push);
    pose.bow += .11 * push;
  }
}

// Show the hands and move towards the pass before it arrives. On a wide
// catch, bring the weight back to centre with the ball, then square up.
function receive({ p, take }, pose) {
  const { k, kind, at } = take;
  const give = take.had ? sm(0, .105, p.got.t) : 0;
  const side = clamp(at[0], -.55, .55);
  pose.seat += k * (.13 * give - .055);
  pose.sink += .058 * give * k;
  pose.shift += side * .14 * k;
  if (kind === 'one' || kind === 'wide') {
    pose.shift += side * (.32 - .50 * give) * k;
    pose.sink += .063 * k;
    pose.twist += side * .46 * (1 - give) * k;
  } else if (kind === 'ready') {
    pose.sink += .083 * k;
    pose.seat += .055 * k;
    pose.nod = [-.12 * give * k, 0, 0];
  } else if (kind === 'low' || kind === 'high') {
    const low = kind === 'low';
    pose.seat += (low ? .092 : .045 * give) * k;
    pose.bow += (low ? .17 : .09 * give) * k;
    pose.sink += (low ? .065 : .12 * give) * k;
  }
}
