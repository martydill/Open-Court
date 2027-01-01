// Personal movement cues. A substitution brings the incoming player's
// rhythm with it. Nothing here advances the game or its random streams.
import { clamp, sm, TAU } from '../math.js';
import { own } from './traits.js';

const styles = new WeakMap();
export function gait(pl) {
  let g = styles.get(pl);
  if (!g) {
    const size = clamp(.6 * ((pl.pos ?? 2) - 2) / 2 + .4 * ((pl.lb || 220) - 220) / 48, -1, 1);
    g = {
      // Quicker guards travel lower. Long strides use a wider shoulder swing.
      low: clamp(.52 - .34 * size + .19 * own(pl, 81), 0, 1),
      swing: 1 + .17 * size + .23 * own(pl, 82),
      delay: .5 + .24 * size + .22 * own(pl, 83),
      bounce: .82 + .29 * own(pl, 84) - .14 * size
    };
    styles.set(pl, g);
  }
  return g;
}

// Metres at the hips, radians at the trunk. Run this before the rig solves
// the feet and arms so the plant and the ball still have the final say.
export function travel(f, pose) {
  const { p, own, a, tf, sp, vl, vf, push, way, stop } = f;
  if (pose.touchdown) {
    pose.touchdown.settle = gait(p.pl).delay + .24 * tf;
    return;
  }
  if (a || f.lie || f.work || f.arm || f.hold || f.offer || f.take || f.cel || f.poise ||
      f.screen || f.ag || f.rest || p.emo || p.reel || p.post || p.sp || p.cr || p.bk || p.hs || p.stun > 0) return;

  const { low, swing, delay, bounce } = gait(p.pl);
  if (own) {
    if (f.ball.st !== 'drib' || f.firstBounce || f.exit) return;
    // Dip into the bounce with the ball, then lead the returning hand
    // with the shoulder. Keep the dribble period and wrist targets intact.
    const beat = TAU * (p.drp - .055 * delay);
    const dip = (.5 - .5 * Math.cos(beat)) * bounce;
    pose.sink += .018 * low + .031 * dip;
    pose.twist += p.sd * .085 * Math.sin(beat) * bounce;
    pose.shift += p.sd * .019 * dip;
    return;
  }

  const run = sm(1.3, 4.4, vf), tired = tf * sm(.45, 2.5, sp);
  const shuffle = f.def ? sm(.25, 1.55, Math.abs(vl)) * (1 - sm(3.2, 5, f.near)) * (1 - run) : 0;
  const step = Math.cos(TAU * (p.rig.phase - .41));
  pose.armDrive = swing * (1 - .22 * tired);
  pose.round += .23 * tired;
  pose.pitch += (.092 * low - .026) * run + .085 * tired;
  pose.twist += .115 * swing * step * run;
  pose.shift += .021 * step * run;
  pose.sink += .026 * low * run + .015 * tired;
  // Travel over the leading knee without turning the chest away from the ball.
  pose.sink += shuffle * (.018 + .041 * low);
  pose.seat += shuffle * (.022 + .028 * low);
  pose.shift += shuffle * .046 * clamp(vl / 2.5, -1, 1);

  if (stop) {
    const load = stop * sm(.10, .20, p.hl.t) * (1 - sm(.23, .32 + .15 * delay, p.hl.t));
    pose.seat += .048 * load;
    pose.sink += (.04 + .028 * low) * load;
    pose.round += .15 * load;
  } else if (push) {
    // The chest turns before the pelvis follows. Release the loaded hip
    // later on heavier frames and let the far shoulder drive the exit.
    const side = f.c * way.ax - f.s * way.az;
    const release = sm(way.on, way.off + .045 * delay, way.t);
    const load = push * (1 - release), drive = push * release;
    pose.sink += (.066 + .04 * low) * load;
    pose.seat += .056 * load;
    pose.shift += way.room * side * (.034 * drive - .031 * load);
    pose.twist += side * (.26 * load - .11 * drive);
    pose.bow += .12 * drive;
  }
}
