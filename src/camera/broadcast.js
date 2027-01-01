// A tripod in the stands at midcourt. Only dragging moves its feet.
// The operator pans ahead of play, then works the lens more slowly than the head.
import { clamp, hyp, mix, sm, wrap } from '../math.js';
import { CT } from '../game/court.js';

// Tangent of the smallest vertical half-angle that includes a point, given the
// actual pan, tilt and screen shape. A player near the sideline can fill the
// frame even while the ball on the far wing looks close to him.
function room(p, t, aspect) {
  const dx = t.x - p.x, dz = t.z - p.z, r = hyp(dx, dz) || 1, d = hyp(r, p.y - t.y);
  const s = dx / r, c = dz / r, up = (p.y - t.y) / d, flat = r / d;
  return (q, y) => {
    const x = q.x - p.x, z = q.z - p.z, along = s * x + c * z, high = y - p.y;
    return Math.max(Math.abs(c * x - s * z) / aspect, Math.abs(up * along + flat * high)) / Math.max(.1, flat * along - up * high);
  };
}

export class Broadcast {
  constructor() {
    this.orbit = 0; this.tilt = 0; this.lens = 0;
    this.aim = { x: 0, y: 1, z: 0 };
  }
  follow(G, cam, view, { aspect, F, demo, cut }, dt) {
    const { p, t } = cam, { aim } = this, ease = rate => cut ? 1 : 1 - Math.exp(-rate * dt);
    this.orbit += wrap(view.yaw - this.orbit) * ease(12);
    this.tilt = mix(this.tilt, clamp(.40 + view.el, .24, 1.30), ease(12));
    const radius = Math.min(14.6, 15.8 * Math.cos(this.tilt));
    p.set(-radius * Math.cos(this.orbit), 1.1 + 15.8 * Math.sin(this.tilt), radius * 1.38 * Math.sin(this.orbit));

    // Follow the handler's body through dribbles. Cap the prediction at the
    // catch on a pass and leave headroom for the arc instead of chasing it up.
    const b = G.ball, a = b.own || b, c = F ? F.p : demo || G.ctrl.off ? a : G.ctrl;
    const shot = !b.own && !b.shot?.done && b.shot, hoop = G.hoop(F ? c.team : shot ? shot.team : G.poss);
    const lead = F ? 0 : b.own ? .14 : b.st === 'pass' ? clamp(b.pass.T - b.pass.t, 0, .28) : .16;
    const x = clamp(a.x + a.vx * lead, -CT.X, CT.X), z = clamp(a.z + a.vz * lead, -CT.Z, CT.Z);
    // Bias towards the nearer subject as they split, so both get equal screen space.
    const spread = hyp(a.x - c.x, a.z - c.z), da = hyp(p.x - a.x, p.z - a.z, p.y - 1), dc = hyp(p.x - c.x, p.z - c.z, p.y - 1);
    const split = sm(2, 9, spread), weight = split * da / (da + dc);
    const travel = sm(2, 7, hyp(a.vx, a.vz));
    const basket = F ? .5 : .18 * sm(16, 8, Math.abs(hoop - z)) * (1 - split);
    const forward = mix(2.6, 1.4, travel) * clamp(aspect / 1.65, .45, 1) * Math.min(1, da / 15);
    const tx = mix(x * (.92 - basket), c.x, weight), tz = mix(z + clamp((hoop - z) * (.18 + basket), -forward, forward), c.z, weight);
    const ty = F ? 1.65 : 1.03 + (shot ? .45 : 0) + (b.own ? 0 : .24 * clamp(b.y - 3, 0, 3));
    // Two stages soften starts and changes of direction without overshooting.
    const k = ease(15);
    aim.x = mix(aim.x, tx, k); aim.y = mix(aim.y, ty, k); aim.z = mix(aim.z, tz, k);
    t.lerp(aim, k);

    // When tilted up over the floor, orbit the play so the camera never
    // passes directly overhead and reverses the controls.
    const above = sm(.40, 1.30, this.tilt);
    p.x += t.x * above; p.z += t.z * above;
    const fit = room(p, t, aspect), player = Math.max(fit(c, .1), fit(c, 2.2));
    const action = fit(a, b.own ? 1 : b.y);
    const rim = fit({ x: 0, z: hoop }, CT.RIM);
    // Start widening outside the arc so a running shooter sees the target
    // before gathering. Keep the same framing through the release.
    const shooter = b.own || c;
    const approach = !F && (b.own || shot) ? sm(11, 7.8, hyp(shooter.x, hoop - shooter.z)) : 0;
    const shooting = F || shot || b.own?.act?.name === 'shot';
    // Work in tan(fov / 2) so the zoom slider scales the visible span.
    const normal = (.237 + .029 * travel + .014 * split) * Math.max(1, 1.08 / aspect) * view.zoom;
    // Open early for a jumper. On a half-court heave let the pan bring
    // the rim into view. A sudden switch of defender mustn't snap the zoom.
    const need = Math.max(player, action);
    const target = mix(Math.min(normal, this.lens || normal), rim / .88, approach);
    const want = Math.max(normal, need / .80, shooting ? Math.min(normal * 1.18, rim / .88) : 0, target);
    const eased = mix(this.lens, want, ease(want > this.lens ? 3.5 : 1.6));
    this.lens = cut ? want : Math.min(this.lens * Math.exp(dt * 1.6), Math.max(eased, need / .95, target));
    cam.fov = Math.atan(this.lens) * 360 / Math.PI;
  }
}
