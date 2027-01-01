// Head-and-shoulders pictures of players for the office screens, taken with the game's own models, light and lens while no game is on.
import { WOMEN } from '../mode.js';
import { Face } from '../animation/face.js';
const SIZE = 192, KEEP = 420;
export class Portraits {
  constructor(app) { this.app = app; this.done = new Map(); this.queue = []; this.G = null; } // done: pictures by man and shirt
  // the picture's address, or null; `then` is called once it is taken. team: the club whose shirt he wears
  get(p, team, then) { const key = [p.id, team.id, team.rev, p.num, p.age].join(), had = this.done.get(key); if (had) return had; this.queue.push({ key, p, team, then }); return null; }
  forget() { this.queue.length = 0; }
  // a studio: one man standing still under the lights at the middle of the court
  open() { const { app } = this; app.newGame(); app.place(null); const G = this.G = app.G, p = G.p[0]; G.phase = 'dead'; G.pt = 1e9; G.p.forEach((q, i) => { q.act = null; q.off = i > 0; q.x = i ? 60 : 0; q.z = i ? 60 : 1; q.yaw = 0; }); G.ball.st = 'free'; G.ball.own = null; Object.assign(G.ball, { x: 0, y: .12, z: -12, vx: 0, vy: 0, vz: 0, drawn: null });
    // Portraits only sync the squad. Park the displayed ball as well
    // so the previous play cannot leave it hovering beside the player.
    app.ball.follow(G.ball);
    app.stage.house(0); app.markers.hide(); for (const c of app.squad.coaches) c.mesh.visible = false; app.squad.sideline.show(false); app.squad.officials.show(false); for (let i = 0; i < 40; i++) G.poseAll(1 / 60); p.off = false; }
  close() { if (!this.G) return; for (const q of this.app.squad.players) q.key = ''; this.G = null; }
  // one picture a frame, for people still on the page
  step() {
    const { app } = this; if (!this.queue.length || this.busy) return; if (!this.G || app.G !== this.G) this.open(); let job; do job = this.queue.shift(); while (job && !job.then.wanted()); if (!job) return; const had = this.done.get(job.key); if (had) { job.then(had); return; } const { faces, closeUp } = app.squad, head = job.p.look.head;
    // On a small screen borrow the same single high-detail slot as
    // the featured player. Keep the regular picture for gameplay.
    if (WOMEN && closeUp && !closeUp.ready(head) && !job.fallback) {
      this.busy = true;
      closeUp.load(head).catch(() => { job.fallback = true; })
        .finally(() => { this.busy = false; this.queue.unshift(job); });
      return;
    }
    if (WOMEN && closeUp?.ready(head)) {
      closeUp.trim(new Set([head]), 0);
    } else if (!faces.ready(head)) {
      this.busy = true;
      faces.load(head).then(() => { this.busy = false; this.queue.unshift(job); }, () => { this.busy = false; });
      return;
    }
    this.take(job);
  }
  take({ key, p, team, then }) {
    const { app, G } = this, m = G.p[0], q = app.squad.players[0]; m.identify(p); m.rig.s = p.s; m.rig.shape(p.look.b); const scan = WOMEN && app.squad.closeUp?.ready(p.look.head) ? app.squad.closeUp : null;
    q.dress(p, team, 'home', scan); if (q.ready) { this.busy = true; q.ready.then(() => { this.busy = false; this.queue.unshift({ key, p, team, then }); }); return; } const a = .26 * (p.id % 2 ? 1 : -1); Object.assign(G.ball, { x: Math.sin(a) * 4, y: 2.10 * p.s, z: 1 + Math.cos(a) * 4 }); for (let i = 0; i < 20; i++) G.poseAll(1 / 60); /* he watches the ball, which is behind the camera, and needs a moment to turn his head */
    const { cam } = app.director, h = m.rig.bone('Head', [0, 0, 0]); cam.p.set(h[0] + Math.sin(a) * 1.32, h[1] + .06, h[2] + Math.cos(a) * 1.32); cam.t.set(h[0], h[1] + .031, h[2]);
    if (!m.face) m.face = new Face(m);
    m.face.portrait(cam.p.toArray());
    app.squad.sync(); app.squad.players.forEach((x, i) => { if (i) x.mesh.visible = false; });
    // The saved square uses the shorter side of the canvas. Preserve
    // the same headroom when the screen is taller than it is wide.
    const aspect = Math.min(1, app.stage.camera.aspect);
    cam.fov = 360 / Math.PI * Math.atan(Math.tan(11 * Math.PI / 180) / aspect);
    cam.roll = 0; app.director.shallow(5, cam.p.distanceTo(cam.t) - .10); /* on the face, not the middle of the head */ app.squad.faces.trim(new Set([p.look.head])); app.picture.steady.cut(); app.draw(1 / 60);
    const src = app.renderer.domElement, c = document.createElement('canvas'), n = Math.min(src.width, src.height); c.width = c.height = SIZE; c.getContext('2d').drawImage(src, (src.width - n) / 2, (src.height - n) / 2, n, n, 0, 0, SIZE, SIZE); const url = c.toDataURL('image/jpeg', .86); this.done.set(key, url); if (this.done.size > KEEP) this.done.delete(this.done.keys().next().value); then(url);
  }
}
