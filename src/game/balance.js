// Where the hips go over the planted feet. The rig eases these offsets before
// solving the legs, so the feet and the ball keep their own targets.
import { clamp, sm, TAU } from '../math.js';
import { HANDLES } from '../animation/handles.js';
import { curve } from '../animation/dunks.js';
import { drawn } from './dribble.js';
import { absorbStride } from './layup-landing.js';
import { GRAVITY } from './court.js';

export function balance(f, pose) {
  const { p, a, take, arm, cel, sp, own, ball, vl, vf } = f;
  // The rebound clip keeps running on its own clock after the catch.
  const jump = a || (arm?.hands === 'chin' && arm.q.a);
  if (jump && pose.act && !f.lie && !p.emo) landing(jump, pose, p.pl?.lb);
  if (f.impact && !f.lie) pose.nod = f.impact;
  if (f.bump && !f.lie) absorb(f, pose);
  if (a?.dunk || f.lie || p.emo) return;
  if (a?.name === 'layup') {
    absorbStride(a, pose);
    if (a.kind === 'under') {
      // Sell the first shoulder, then duck under the defender's arm.
      const fake = sm(0, .18, a.t) * (1 - sm(.20, .43, a.t));
      const duck = sm(.23, .47, a.t) * (1 - sm(.48, .71, a.t));
      const g = a.hand ? -1 : 1;
      pose.actLean += .15 * duck - .065 * fake;
      pose.nod = [.19 * duck - .09 * fake, -.13 * g * duck, .25 * g * fake];
    }
    return;
  }
  if (cel) {
    // Gather on the back foot, then put the weight behind the gesture.
    const { t, len, lead } = cel.q, g = lead ? -1 : 1;
    const load = sm(0, .14, t) * (1 - sm(.14, .36, t));
    const show = sm(.14, .42, t) * (1 - sm(len - .32, len, t));
    const still = 1 - sm(.4, 1.8, sp);
    pose.sink += .036 * load * still;
    // Settle after the shout. Leave gestures with a hand against the
    // face and the timed lift of both arms to their own body keys.
    if (cel.D.shout) {
      const start = cel.D.shout[0];
      const settle = sm(start, start + .23, t) * (1 - sm(start + .23, start + .48, t));
      pose.sink += .043 * settle * still;
      pose.seat += .042 * settle * still;
      pose.twist += g * (.12 * load - .10 * show) * still;
    }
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
  if (a?.name === 'shot' && !a.ft && !a.fake && a.t < .36) {
    if (a.drib) {
      // The last stride can be across the basket or away from it.
      // Follow its direction as the shooter squares up over the plant.
      const [x, z] = a.mv, speed = Math.hypot(x, z) || 1;
      const gather = sm(.8, 4, a.sp) * (1 - sm(.10, .30, a.t));
      const forward = (f.s * x + f.c * z) / speed, side = (f.c * x - f.s * z) / speed;
      pose.gatherLean = (.055 + .115 * forward) * gather;
      pose.seat += .057 * forward * gather;
      pose.shift -= .053 * side * gather;
      pose.nod = [-.13 * forward * gather, -.075 * side * gather, 0];
    }
    if (a.post) {
      // Keep the hips behind the eyes as the shot clip turns to the rim.
      const g = a.hand ? -1 : 1;
      const turn = sm(0, .12, a.t) * (1 - sm(.14, .36, a.t));
      pose.turn -= .18 * g * turn;
      pose.nod = [-.10 * turn, 0, .35 * g * turn];
    }
  }
  if (a) return;
  if (p.jt?.hit && !p.reel && !f.screen && !f.impact && !p.board && !p.post && !p.sp) stagger(f, pose, p.jt.hit);
  if (p.reel?.step && (!arm || arm.hands === 'raised') && !own && sp < 4) {
    const { step: side, k, t, force = 1 } = p.reel;
    const plant = sm(.06, .24, t) * (1 - sm(.29, .54, t)) * k;
    pose.recovery = { side, k: k * force * (1 - sm(2.4, 4, sp)), t };
    // Take the weight through the knee as the retreating shoe comes down.
    pose.sink += .061 * force * k * sm(.13, .23, t) * (1 - sm(.25, .43, t));
    pose.seat += .13 * plant;
    pose.shift += .115 * side * plant;
    pose.twist -= .29 * side * plant;
    pose.bow += .18 * sm(.19, .35, t) * (1 - sm(.37, .60, t)) * k;
  }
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
  if (own && (p.post || p.sp)) return pivot(p, pose);
  if (f.hold || f.screen) {
    const pressure = f.hold?.q?.k ?? f.hold?.reel ?? 1;
    pose.seat += f.screen ? .045 : .035 * pressure;
    pose.sink += f.screen ? .03 : .02 * pressure;
    pose.shift += .12 * (f.work?.bend || 0);
    // When a cutter and defender meet, give at the hip on contact,
    // then move the weight to the other leg to hold position.
    const q = f.hold?.q;
    if (q?.kind === 'feel' || q?.kind === 'fend') {
      const load = q.k * sm(0, .10, q.t) * (1 - sm(.13, .38, q.t));
      const brace = q.k * sm(.08, .34, q.t);
      pose.sink += .047 * load + .024 * brace;
      pose.seat += .042 * load;
      pose.shift += q.side * (.033 * brace - .046 * load);
      pose.twist -= q.side * .12 * load;
    }
    return;
  }
  if (!f.work && !f.ag) plant(f, pose);
  if (f.offer) {
    const { k, side, set } = f.offer;
    pose.twist += .32 * side * k;
    pose.shift += .065 * side * k;
    pose.sink += .045 * set;
    pose.nod = [-.10 * k, -.06 * side * k, .21 * side * k];
    return;
  }
  if (!own && !f.work && f.ag?.react) return respond(f, pose);
  if (!own && !f.work && !f.ag && f.sinceMiss < .68 && sp < 3) {
    // The opponent secured the rebound. Drop the shoulders for a beat,
    // yielding immediately to a sprint, contest or other play on the ball.
    const t = f.sinceMiss, k = sm(0, .19, t) * (1 - sm(.22, .65, t)) * (1 - sm(1, 3, sp));
    pose.nod = [.39 * k, 0, 0];
    pose.round += .52 * k;
    pose.bow += .14 * k;
    pose.sink += .052 * k;
  }
  if (own && ball.st === 'drib') {
    if (f.firstBounce) {
      const k = f.firstBounce, drive = sm(.01, .20, p.A.ds) * k;
      pose.sink += .095 * k;
      pose.seat += .05 * k - .103 * drive;
      pose.twist -= .19 * p.sd * drive;
      pose.bow += .16 * drive;
      pose.nod = [-.13 * drive, 0, 0];
    }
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
    // In practice settle over the hip carrying the ball, even on the off hand.
    pose.shift += (f.practiceHold ? .14 * p.A.bp[0] : .036 * p.sd) * still;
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

// A shoulder takes the impact before the hips move. The support knee
// loads, then the other shoe catches the weight in the direction of travel.
function stagger({ c, s, sp, own, arm, hold }, pose, { t, force, side, slide, nx, nz }) {
  const shoulder = force * sm(0, .065, t) * (1 - sm(.09, .26, t));
  const load = force * sm(.035, .18, t) * (1 - sm(.21, .44, t));
  const recover = force * sm(.19, .32, t) * (1 - sm(.32, .54, t));
  const across = c * nx - s * nz, back = -s * nx - c * nz;
  const turn = .24 * slide - .14 * across;
  pose.twist += turn * (shoulder - .55 * recover);
  pose.shrug = (pose.shrug || 0) + .48 * shoulder;
  pose.shift += across * (.105 * load - .04 * recover);
  pose.seat += .095 * back * load;
  pose.sink += .084 * load;
  pose.bow += .105 * recover;
  const step = sm(.32, .88, force) * (1 - sm(1.2, 3.6, sp));
  if (step && !own && !arm && !hold?.pair && !pose.halt && !pose.cut) {
    pose.recovery = { t, side, k: step, nx, nz };
  }
}

// Contact turns the ribs first. The legs trail the hit in the air and
// separate for balance. Keep the original takeoff, hand targets and arc.
function absorb({ a, bump: { side, strength, t } }, pose) {
  const air = sm(a.arc?.[0] ?? .60, (a.arc?.[0] ?? .60) + .15, a.t) * (1 - sm(a.land - .25, a.land, a.t));
  const kick = sm(.035, .20, t) * (1 - sm(.23, .46, t)) * strength * air;
  if (pose.legs && !a.dunk) {
    const near = side > 0 ? 0 : 2, far = 2 - near;
    pose.legs[near] += .22 * kick;
    pose.legs[near + 1] += .14 * kick;
    pose.legs[far] -= .16 * kick;
    pose.legs[far + 1] += .28 * kick;
  }
  if (!a.dunk) {
    // A glancing blow turns the ribs past the defender. Keep the shooting
    // hand on its original target and unwind before the landing.
    pose.contactTurn = (.28 * (a.body?.turn || 0) - .10 * side) * kick;
  }
  pose.round += .35 * kick;
}

function pivot({ post, sp, sd }, pose) {
  if (post) {
    const push = Math.sin(Math.PI * post.shove);
    const fake = sm(.05, .26, post.t) * (1 - sm(.27, .55, post.t));
    pose.seat += .045 + .037 * push;
    pose.shift += sd * (.039 - .087 * fake);
    pose.sink += .025 * (1 - push) + .04 * fake;
    pose.twist -= sd * (.23 * fake + .11 * push);
    pose.nod = [-.08 * fake, .09 * sd * fake, -.36 * sd * fake];
    return;
  }
  // Look through the turn first. Stay over the pivot foot until the
  // other foot has cleared, then transfer the weight into the new lane.
  const u = sp.t / sp.d, drop = sp.half != null;
  const load = 1 - sm(.08, .77, u), turn = sm(0, .27, u) * (1 - sm(.36, .84, u));
  pose.seat += (drop ? .064 : .035) * load;
  pose.shift += .039 * sp.a * load + .074 * sp.g * turn;
  pose.sink += .04 * load;
  pose.twist += .22 * sp.g * turn;
  pose.nod = [-.09 * turn, -.10 * sp.g * turn, .45 * sp.g * turn];
}

// Time in seconds relative to first sole contact. The action clock marks
// the end of flight, but the captured feet still have a little way to go.
function landing(a, pose, pounds = 215) {
  const block = a.name === 'block', finish = a.name === 'layup';
  if (!block && !finish && a.name !== 'shot') return;
  if (!a.land || a.fake || a.ft || a.down || a.hg && !a.dropped) return;
  const offset = block ? .055 : finish ? .018 : -.018;
  const elapsed = a.dropped ? a.dt - a.fall.duration : (a.t - a.land) / (a.dunk ? a.air : a.rate);
  const t = elapsed - offset;
  if (t < -.21) return;
  const side = block ? a.show?.rival || a.show?.side || 1 : a.hand ? -1 : 1;
  // A short drop is still accelerating when the step is planned. Use
  // the velocity at the floor rather than the slower midair sample.
  const down = a.dropped ? GRAVITY * a.fall.duration - a.fall.vy : null;
  pose.touchdown = { t, side, down, mass: clamp(pounds / 215, .65, 1.45) };
  if (a.stride && !a.stride.plant && a.stride.pace > 1.5) pose.touchdown.running = true;
  // The block clip already has its own deep crouch. Keep the shoulder
  // and ball work of a rebound independent of the foot taking the load.
  if (block) return;
  // A running finish rolls through the first foot. A two-foot takeoff
  // or a vertical drop from the rim loads both knees more deliberately.
  const plant = a.dunk && (a.hg || a.D.base === 'shot' || a.D.base === 'twoFoot');
  const load = plant ? .095 : a.dunk ? .048 : .065;
  const absorb = sm(-.03, load, t) * (1 - sm(load + .02, load + .185, t));
  const deep = a.heave || ['fade', 'onefoot', 'leaner', 'over'].includes(a.kind);
  const shot = deep ? .095 : a.kind === 'quick' ? .052 : .012;
  const depth = finish ? (plant ? .142 : a.dunk ? .106 : .084) : shot;
  const hit = finish && !a.dunk && a.body;
  const give = hit ? sm(1.5, 5, hit.v) * (1 - .75 * hit.k) : 0;
  pose.landing = (depth + .05 * give) * absorb;
  if (give) pose.contactTurn = (pose.contactTurn || 0) - .18 * (hit.turn || 0) * give * absorb;
  pose.nod = [.12 * absorb, -.09 * side * (a.kind === 'drift' ? a.sway : 1) * absorb, 0];
}

function respond({ ag, sp }, pose) {
  const { n, t, len, side } = ag, g = side ? -1 : 1;
  const show = sm(0, .27, t) * (1 - sm(len - .4, len, t));
  const still = 1 - sm(.4, 2.6, sp);
  const beat = Math.sin(t * 13) * show;
  if (n === 'deny' || n === 'angry') {
    const shake = Math.sin(t * 16) * show * (1 - sm(.65, 1.15, t));
    pose.nod = [(n === 'angry' ? .19 : -.18) * show, -.09 * g * show, .29 * shake];
    pose.shift += .084 * g * show * still;
    pose.seat += .076 * show * still;
    pose.shrug += .34 * show;
  } else if (n === 'clap' || n === 'clap2') {
    pose.bow += .14 * show;
    pose.nod = [.09 * beat, 0, 0];
    pose.sink += (.046 * show + .024 * beat) * still;
    pose.shift += .058 * g * show * still;
  } else if (n === 'pump' || n === 'arms') {
    pose.sink += .086 * sm(0, .15, t) * (1 - sm(.18, .42, t)) * still;
    pose.nod = [-.17 * show, 0, 0];
  }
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
    // Dribble clips already carry the shoulders through the stop. A second
    // turn pulls the wrist off its path as a hesitation becomes a crossover.
    if (own) return;
    // The rib cage keeps travelling over the braking leg for a beat
    // after the hips sit back. Ease the shoulders back on the recovery.
    const carry = load * sm(0, .17, h.t);
    pose.twist += .18 * side * carry;
    pose.round += .22 * h.ahead * carry;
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
