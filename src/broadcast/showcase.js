// Behind the menu the best starter holds the ball, with teammates in the shadows.
import { WOMEN } from '../mode.js';
import { $, calm } from '../dom.js';
import { POSN, TEAMS } from '../game/league.js';
import { tr } from '../i18n.js';
import { lineup, loadFont } from '../ui.js';
import { pickKits } from '../app/uniforms.js';
const byRating = (a, b) => b.ovr - a.ovr;
const PREFETCH = .1; // let quick taps pass before fetching a lineup
const HOW = ['palm', 'tuck', 'juggle', 'finger'];
// Turn the formation towards the women's camera and bring the nearest
// teammates inside the edges of a phone screen.
const ANGLE = WOMEN ? .66 : 0;
const MATES = [
  ['folded', WOMEN ? -.56 : -1.25, -2.3],
  ['hips', WOMEN ? .58 : 1.3, -2.5],
  ['behind', -2.5, -3.5],
  ['front', 2.55, -3.7]
].map(([pose, x, z]) => [pose, x * Math.cos(ANGLE) + z * Math.sin(ANGLE), z * Math.cos(ANGLE) - x * Math.sin(ANGLE)]);
const AT = { x: 0, z: -4.6 }, DARK = .60, WAIT = .35, AWAY = 40; // where he stands, how far the house lights are down, how long a new choice has to stand before he changes, and out of everybody's sight
export class Showcase {
  constructor(app) { this.app = app; this.G = null; this.star = null; this.turn = 0; this.t = 0; this.was = ''; this.pending = null; }
  // the clubs on the menu, and who starts for yours
  get choice() { const { me, op, home, kit, line } = this.app.choice; return [me, op, home, kit.me, kit.op, line[TEAMS[me].id], TEAMS[me].rev].join('|'); }
  // After the first menu frame, prepare the opponents one model per frame.
  // Stop as soon as the menu needs those same models for a different lineup.
  async warmOpponents() {
    const { app, choice } = this, { G, squad } = app;
    const five = G.team(1);
    try { await Promise.all(five.map(p => squad.faces.load(p.pl.look.head))); }
    catch { return; } // Play retries missing faces through openArena.
    for (const p of five) {
      await new Promise(requestAnimationFrame);
      if (app.mode !== 'menu' || app.match.busy || app.G !== G || this.pending || this.choice !== choice) return;
      squad.dress(p.id);
    }
  }
  // Load during the pause after a selection. Only the current request can
  // advance on a menu frame, even if an older download finishes last.
  async prepare(next) {
    const { app } = this, { choice, squad } = app, { me, op, home, kit } = choice;
    const teams = [TEAMS[me], TEAMS[op]], host = home ? 0 : 1;
    const kits = pickKits(teams, [kit.me, kit.op], host);
    const five = lineup(choice, teams[0]).slice(0, 5);
    // An opponent change can leave our automatic uniform unchanged.
    // Keep the shot running in that case.
    if (teams[0] === app.teams[0] && teams[0].rev === this.rev && kits[0] === app.kits[0]
        && five.every((pl, i) => pl === this.G.p[i].pl)) {
      app.teams = teams; app.host = host; app.kits = kits;
      this.was = next.choice; this.pending = null;
      return;
    }
    const [star, ...mates] = five.map((_, i) => i).sort((a, b) => byRating(five[a], five[b]));
    await Promise.all([loadFont(teams[0]), squad.features(five),
      squad.closeUp?.load(five[star].look.head).catch(e => console.warn(e)),
      ...five.map(pl => squad.faces.load(pl.look.head))]);
    next.ready = { teams, host, kits, five, star, mates };
  }
  change(dt) {
    const { app } = this, { squad } = app, choice = this.choice;
    if (app.mode !== 'menu' || app.match.busy || choice === this.was) { this.pending = null; return; }
    if (this.pending?.choice !== choice) this.pending = { choice, elapsed: 0 };
    const next = this.pending;
    next.elapsed += dt;
    if (next.elapsed < PREFETCH) return;
    if (!next.loading) {
      next.loading = this.prepare(next).catch(e => {
        // Keep the last complete lineup and retry a failed face once.
        if (next.retried) { console.warn(e); return; }
        next.retried = true;
        next.loading = null;
        next.elapsed = 0;
      });
    }
    if (!next.ready) return;
    const { teams, host, kits, five, star, mates } = next.ready;
    // The opponents are out of shot. Dress one teammate per frame on
    // their models while the old five keep moving in their own uniforms.
    if (mates.length) {
      const i = mates.pop();
      squad.players[i + 5].dress(five[i], teams[0], kits[0]);
      return;
    }
    if (next.elapsed < WAIT) return;
    const players = squad.players;
    const swap = (a, b) => { [players[a], players[b]] = [players[b], players[a]]; };
    // Reuse the featured model (and its phone close-up) even when the
    // best starter plays a different position. Swap in the other four.
    swap(this.star.id, star);
    for (let i = 0; i < five.length; i++) if (i !== star) swap(i, i + 5);
    app.teams = teams; app.host = host; app.kits = kits; app.G = app.demoGame();
    squad.queue.length = 0;
    this.pose();
    squad.dress(star);
    squad.faces.trim(new Set(five.map(pl => pl.look.head)));
    app.picture.steady.cut();
  }
  pose() {
    const { app } = this, { G, stage } = app;
    const [star, ...mates] = G.team(0).sort((a, b) => byRating(a.pl, b.pl));
    const stand = (p, x, z) => Object.assign(p, { x, z, yaw: 0, vx: 0, vz: 0, act: null, cr: null, ob: false });
    this.G = G; this.star = star; app.squad.feature(star);
    this.was = this.choice; this.rev = app.teams[0].rev; this.pending = null;
    G.phase = 'dead'; G.pt = 1e9; G.next = null; for (const p of G.team(1)) { stand(p, AWAY, AWAY); p.off = true; } stand(star, AT.x, AT.z); mates.forEach((p, i) => { const [how, x, z] = MATES[i]; stand(p, AT.x + x, AT.z + z); G.acting.strike(p, how, 2 + i * .7, i % 2); }); G.give(star, 'hold'); G.acting.strike(star, HOW[this.turn++ % HOW.length], 1, 1);
    for (let i = 0; i < 40; i++) G.idle(1 / 60); stage.house(DARK); stage.spotlight(AT.x, AT.z, 2.3, DARK); app.markers.hide(); $('heN').textContent = star.pl.num; $('heA').textContent = `${star.pl.first} ${star.pl.name}`; $('heB').textContent = tr('{position}, {n} overall', { position: tr(POSN[star.pl.pos]), n: star.pl.ovr }); $('hero').style.setProperty('--k', app.teams[0].col[0]);
  }
  step(dt) {
    const { app } = this;
    if (app.G !== this.G) { this.t = 0; this.pose(); }
    else this.change(dt);
    this.t += dt; app.eachStep(dt, h => app.G.idle(h)); app.sync(); this.aim(); app.hud.update(); app.markers.hide(); app.draw(dt);
  }
  // The player fills the space beside the menu, or above it on a tall screen.
  aim() {
    const { director } = this.app, { cam, tall, camera } = director, s = this.star.s, h = this.star.rig.bone('Head', [0, 0, 0]);
    // Frame the women's lineup at eye level in three-quarter view so the
    // face and tied hair are visible even on a small screen.
    const wide = !tall && innerWidth >= 800, swing = calm ? 0 : (WOMEN ? .09 : .16) * Math.sin(this.t * .21);
    const r = WOMEN ? (tall ? 3.1 : 2.75) * s : (tall ? 4.3 : 3.15);
    const down = WOMEN ? (tall ? .70 : .46) : (tall ? .98 : .56), y = h[1] - down * s;
    cam.roll = 0; cam.fov = tall ? 40 : 34;
    const off = wide ? Math.tan(cam.fov * Math.PI / 360) * r * camera.aspect * .40 : 0;
    const a = swing + (WOMEN ? ANGLE + Math.atan(off / r) : (tall ? .30 : .26)), sin = Math.sin(a), cos = Math.cos(a);
    cam.p.set(AT.x + sin * r - off * cos, WOMEN ? h[1] + .08 * s : y - .12, AT.z + cos * r + off * sin);
    cam.t.set(AT.x - off * cos, y, AT.z + off * sin); director.shallow(2, r - .10 * s);
  }
}
