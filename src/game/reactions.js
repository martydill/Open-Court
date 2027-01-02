// Read the other player's movement after the game has chosen both actions.
// These offsets never feed the aim, takeoff or collision calculations.
import { landRebound } from './rebounding.js';
import { clamp, hyp, sm, TAU } from '../math.js';

export function react(G, f, pose) {
  const { p, a, own, arm, ball, take } = f;
  if (G.phase !== 'live' || f.lie || f.cel || p.emo || f.rest) return;
  if (a?.name === 'block' && arm?.hands === 'inTheAir') {
    if (a.bit && !arm.slap) fooled(f, pose);
    if (arm.s.board) contest(f, pose, a, arm.s);
    return;
  }
  if (a) return;
  if (arm?.hands === 'chin') return contest(f, pose, arm.q.a, arm.s);
  if (arm || f.hold || p.reel || f.impact || p.stun > 0) return;
  const pick = G.picks.cur;
  if (pick?.by === p && !take && !own && (pick.st === 'pop' || pick.st === 'roll')) {
    return release(G, f, pose, pick);
  }
  if (f.screen || p.post || p.sp || p.hs || p.bk || p.cr || f.ag && f.ag.n !== 'call') return;
  const h = ball.own;
  if (!own && !take && !f.ag && !f.work && !f.recoil && !G.o.solo) {
    if (ball.st === 'pass') {
      // The head takes time to turn. Look a little ahead of a fast pass.
      const lead = clamp(ball.pass.T - ball.pass.t, 0, .065);
      pose.look = [ball.x + ball.vx * lead, ball.y, ball.z + ball.vz * lead];
    }
    if (ball.st === 'drib' || ball.st === 'hold' || ball.st === 'pass') {
      offBall(G, f, pose);
    }
  }
  if (h && f.def && !take && !f.work && !f.recoil && h.team !== p.team) {
    if (h.act?.fake) return stay(f, pose, h);
    if (p.A.ctx === 'onBall' && !h.act && (ball.st === 'drib' || ball.st === 'hold')) contain(f, pose, h);
    if (ball.st === 'drib') recover(f, pose, h);
  }
  // Run the break only while the ball is moving towards the attacking end.
  // A pass can lead a runner even after the rest of the defense is back.
  if (take && !take.had) return outlet(f, pose);
  if (G.o.solo || !h || h.team !== G.poss || ball.st !== 'drib' || G.sc < 18) return;
  const dir = G.dir(h.team), run = sm(2.2, 5.3, dir * h.vz) * sm(2, 5, f.vf);
  if (!run) return;
  if (own || f.def && (h.z - p.z) * dir > 0 && f.near < 6) {
    // The ball handler already leans over the dribble. Leave space
    // between shoulder and wrist for a change of hand at full speed.
    const k = run * (own ? .4 : 1 - sm(3.5, 6, f.near));
    const stride = Math.cos(TAU * (p.rig.phase - .41));
    pose.bow += (own ? .10 : .19) * k;
    pose.seat -= .067 * k;
    pose.twist += .16 * stride * k;
    pose.nod = [-.13 * k, .04 * stride * k, 0];
  }
}

// Load the outside leg before a slide. As the handler gets level, let
// the recovery turn or the sprint take over the shoulders and hips.
function contain({ p, s, c, sp, ball }, pose, h) {
  const x = h.x - p.x, z = h.z - p.z;
  const ready = sm(.24, .93, s * x + c * z) * (1 - sm(1.75, 3.05, hyp(x, z))) * (1 - sm(2, 4.5, sp));
  if (!ready) return;
  const cut = clamp(c * (x + .14 * h.vx) - s * (z + .14 * h.vz), -1, 1);
  const hand = clamp((c * (ball.x - h.x) - s * (ball.z - h.z)) * 2, -1, 1);
  const low = ready * (1 - sm(1.05, 1.65, ball.y / h.s));
  pose.shift += .064 * cut * ready;
  pose.twist += (.15 * hand + .12 * cut) * ready;
  pose.bow += .10 * low;
  pose.seat += .05 * low;
  pose.sink += .044 * low;
  pose.shrug += .19 * (ready - low);
}

// Keep a passing lane open on offense. On help defense, keep both the
// ball and the assignment in view, even two passes away from the play.
function offBall(G, f, pose) {
  const { p, s, c, ball, def, sp, near, stop, push, H } = f;
  const { ctx, seed } = p.A;
  if (def ? ctx !== 'help' && ctx !== 'deny' : ctx !== 'offReady' && ctx !== 'offIdle') return;
  const ready = (1 - sm(1.2, 3.4, sp)) * (1 - Math.max(stop, push));
  const mark = def ? G.man(p) : p.A.who;
  const side = mark ? clamp((c * (mark.x - p.x) - s * (mark.z - p.z)) / 1.4, -1, 1) : 0;
  const toward = (c * (ball.x - p.x) - s * (ball.z - p.z)) / Math.max(.3, near);
  const time = G.t * (1.85 + seed * .7) + TAU * seed;
  const breath = Math.sin(time), sway = Math.sin(time * .63 + p.id);
  const alert = def ? .80 + .20 * (1 - sm(3, 8, near)) : .48 + .52 * (1 - sm(5, 12, near));

  if (def && mark && ball.st !== 'pass') {
    // Glance across to the cutter without looking down on every bounce.
    // Blend directions so a distant ball doesn't swamp a nearby opponent.
    const dx = mark.x - p.x, dz = mark.z - p.z, d = Math.max(.4, hyp(dx, dz));
    const glance = (.14 + .52 * sm(.36, .92, sway)) * (1 - sm(4, 6, sp));
    const k = (1 - glance) / Math.max(.4, near);
    pose.look = [p.x + 4 * (k * (ball.x - p.x) + glance * dx / d), 1.43 * p.s,
      p.z + 4 * (k * (ball.z - p.z) + glance * dz / d)];
  }
  if (!ready) return;
  const load = ready * alert;
  // Hips stay between the shoes. Let the rig release the stagger into
  // its walking blend and leave the push-off and stopping steps alone.
  if (!pose.base && !f.cut && !f.halt) {
    pose.base = { wide: (def ? .63 : .50) + .05 * seed, stag: .10 * (def ? side : toward), out: .14 };
  }
  pose.seat += (def ? .082 : .052) * load;
  pose.sink += ((def ? .097 : .065) + .012 * breath) * load;
  pose.bow += ((def ? .21 : .14) - .018 * breath) * load;
  pose.shift += (.047 * sway + .04 * (def ? side : toward)) * load;
  pose.twist += (def ? .22 * side : .18 * toward) * load;
  pose.shrug += .075 * (1 + breath) * load;

  // One hand in the passing lane, the other feeling for the cutter.
  // A waiting receiver shows the hand furthest from the defender.
  // The arm solver measures reach from the last shoulder position. Wait
  // one frame for it to be valid after a player is placed on the floor.
  if (f.offer || p.rig.sx == null || hyp(p.x - p.rig.sx, p.z - p.rig.sz) > .6) return;
  const room = sm(.80, 1.45, p.A.nd);
  for (let i = 0; i < 2; i++) {
    if (H[i]) continue;
    const sign = i ? -1 : 1;
    const high = .5 + .5 * sign * (def ? -side : clamp(toward - side, -1, 1));
    const lift = high * (.82 + .18 * breath);
    const wrist = def ? [.43 + .20 * room, -.42 + .40 * lift, .13 + .22 * lift]
      : [.28 + .09 * high, -.43 + .30 * lift, .17 + .23 * lift];
    G.arms.arm(f, i, wrist, [.62, -.66, -.37], load * (.50 + .39 * room), 9, [-.31, -.26, .88]);
    H[i].calm = true;
    pose.grip[i] = 0;
  }
}

// Stay on the floor and show one hand. Follow the ball back down on the
// reverse part of the fake, keeping the off hand low against the drive.
function stay({ p, c, s, H }, pose, h) {
  const x = h.x - p.x, z = h.z - p.z, d = hyp(x, z);
  const k = sm(.14, .34, h.act.t) * (1 - sm(1.6, 2.45, d)) * sm(.1, .7, s * x + c * z);
  if (!k) return;
  const side = Math.sign(c * x - s * z) || (h.pl.left ? -1 : 1);
  const hand = H[side > 0 ? 0 : 1];
  if (!hand) return;
  hand.p[1] += (1.97 * p.s - hand.p[1]) * k;
  hand.p[0] -= c * side * .24 * k;
  hand.p[2] += s * side * .24 * k;
  hand.rate += 10 * k;
  hand.w += .15 * k;
  pose.seat -= .08 * k;
  pose.twist -= .22 * side * k;
  pose.shrug += .44 * k;
  pose.nod = [-.17 * k, 0, 0];
}

function fooled({ a, arm }, pose) {
  const t = a.t, g = arm.s.side;
  const up = sm(.16, .38, t) * (1 - sm(.47, .70, t));
  const land = sm(.46, a.land, t) * (1 - sm(a.land, a.end, t));
  // The contest carries him forward. Split the legs for balance, then
  // turn back to the ball as his hands come down.
  pose.turn += g * (.26 * up - .20 * land);
  pose.nod = [.31 * land, .10 * g * up, -.26 * g * up];
  const i = g > 0 ? 0 : 2;
  pose.legs[i] += .29 * up;
  pose.legs[3 - i] += .42 * up;
  pose.round += .56 * land;
}

// In the lane, open the near shoulder once the dribbler gets level.
// When both are sprinting, let the arms pump instead of shuffling sideways.
function recover({ p, s, c, vf, H }, pose, h) {
  const x = h.x - p.x, z = h.z - p.z, d = hyp(x, z), speed = hyp(h.vx, h.vz);
  if (d > 3.5 || speed < 2) return;
  const past = (x * h.vx + z * h.vz) / speed;
  const k = sm(-1.45, .08, past) * sm(2, 4, speed) * (1 - sm(1.6, 3.5, d));
  const side = clamp((c * x - s * z) / .78, -1, 1), turn = side * k;
  const push = sm(1.2, 4, vf);
  pose.shift += .096 * turn;
  pose.twist += .52 * turn;
  pose.seat -= .082 * push * k;
  pose.nod = [-.08 * k, -.13 * turn, .36 * turn];
  for (const hand of H) if (hand) hand.w *= 1 - push * k;
}

function contest({ arm }, pose, a, show) {
  const { crowd = 0, rival = 0 } = show, t = a.t;
  if (show.again) {
    // A second effort comes straight out of the previous landing.
    // Lift the shoulders early and keep the eyes up during the reload.
    const spring = 1 - sm(.18, .36, t);
    pose.shrug += .52 * spring;
    pose.nod = [-.26 * spring, 0, 0];
    pose.round += .37 * spring;
  }
  if (crowd) {
    // Shoulder to shoulder, gather away from the other jumper and come
    // down on the outside leg. The hands still track the incoming ball.
    const up = sm(.15, .33, t) * (1 - sm(.52, .73, t)) * crowd;
    const down = sm(.46, .76, t) * (1 - sm(.83, 1.19, t)) * crowd;
    const i = rival > 0 ? 0 : 2;
    if (pose.legs) {
      pose.legs[i] += .24 * up;
      pose.legs[i + 1] += .26 * up;
      pose.legs[3 - i] += .16 * up;
    }
    pose.turn -= rival * (.16 * up + .28 * down);
    pose.shift -= rival * .09 * down;
    pose.round += .40 * down;
    pose.nod = [(pose.nod?.[0] || 0) + .12 * down, -.16 * rival * up, rival * .20 * up];
    if (arm.hands === 'chin') pose.seat += .09 * down;
  }
  if (a.bump?.start != null) landRebound(pose, a, rival || show.side);
  if (a.tipped) {
    // Keep the tapping shoulder high through the follow-through.
    const k = 1 - sm(.58, .79, t);
    pose.shrug += .54 * k;
    pose.nod = [-.23 * k, 0, 0];
  }
}

function release(G, f, pose, pick) {
  const { t, side, st } = pick, roll = st === 'roll';
  const load = sm(0, .12, t) * (1 - sm(.12, .32, t));
  const open = sm(.08, .35, t) * (1 - sm(.58, 1.02, t));
  if (t >= 1.02) return;
  // Unfold from the brace. Roll with the inside shoulder down or
  // step out facing the passer with both hands ready for a shot.
  pose.shift += side * (.074 * load - .04 * open);
  pose.seat += .086 * load - (roll ? .065 : 0) * open;
  pose.sink += .085 * load + (roll ? 0 : .05) * open;
  pose.bow += (roll ? .23 : .09) * load;
  pose.twist -= side * (.42 * load + (roll ? .38 : .17) * open);
  pose.nod = [-.11 * open, .09 * side * load, -.30 * side * open];
  for (const i of [0, 1]) {
    const target = i === (side > 0 ? 1 : 0);
    const wrist = roll ? target ? [.39, .32, .31] : [.42, -.34, .10] : [.25, -.09, .47];
    const unfold = sm(0, .22, t);
    G.arms.arm(f, i, wrist, [.54, -.7, -.26], 1 - sm(.60, 1.02, t), 15, [-.43, .18, .86]);
    const h = f.H[i];
    if (unfold < 1) {
      const folded = G.posing.hands.folded(f, i);
      h.p = h.p.map((v, j) => folded[j] + (v - folded[j]) * unfold);
    }
    h.calm = true;
    f.F[i] = .94;
  }
}

function outlet({ p, take, ball, c, s, vf }, pose) {
  const from = ball.pass?.from;
  if (from?.x == null || vf < 3.5) return;
  const side = clamp((c * (from.x - p.x) - s * (from.z - p.z)) / 2, -1, 1);
  const k = sm(3.5, 5.6, vf) * take.k;
  // Look over the shoulder, keep running through the catch.
  pose.twist += (.62 * side - pose.twist) * k;
  pose.shift *= 1 - .65 * k;
  pose.nod = [-.09 * k, -.09 * side * k, .39 * side * k];
  pose.seat -= .053 * k;
}
