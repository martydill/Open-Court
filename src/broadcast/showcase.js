// Behind the menu the best starter holds the ball, with teammates in the shadows.
import { WOMEN } from '../mode.js';
import { $, calm } from '../dom.js';
import { POSN, TEAMS } from '../game/league.js';
import { tr } from '../i18n.js';
import { loadFont } from '../ui.js';
import { pickKits } from '../app/uniforms.js';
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
  constructor(app) { this.app = app; this.G = null; this.star = null; this.turn = 0; this.t = 0; this.was = ''; this.due = 0; this.job = 0; }
  // the clubs on the menu, and who starts for yours
  get choice() { const { me, op, home, kit, line } = this.app.choice; return [me, op, home, kit.me, line[TEAMS[me].id], TEAMS[me].rev].join('|'); }
  // the clubs changed on the menu: his shirt changes at once, the building not before somebody wants to play
  async change() {
    const { app } = this, { me, op, home, kit } = app.choice, job = ++this.job, teams = [TEAMS[me], TEAMS[op]]; await loadFont(teams[0]); if (job !== this.job || app.mode !== 'menu' || app.match.busy) return;
    app.teams = teams; app.host = home ? 0 : 1; app.kits = pickKits(teams, [kit.me, kit.op], app.host); app.G = app.demoGame(); app.squad.queue.length = 0; this.pose();
    app.squad.dress(this.star.id); for (const p of app.G.team(0)) if (p !== this.star) app.squad.dressSoon(p.id);
  }
  pose() {
    const { app } = this, { G, stage } = app, [star, ...mates] = G.team(0).slice().sort((a, b) => b.pl.ovr - a.pl.ovr), stand = (p, x, z) => Object.assign(p, { x, z, yaw: 0, vx: 0, vz: 0, act: null, cr: null, ob: false }); this.G = G; this.star = star; app.squad.feature(star); this.t = 0; this.was = this.choice; this.due = 0;
    G.phase = 'dead'; G.pt = 1e9; G.next = null; for (const p of G.team(1)) stand(p, AWAY, AWAY); stand(star, AT.x, AT.z); mates.forEach((p, i) => { const [how, x, z] = MATES[i]; stand(p, AT.x + x, AT.z + z); G.acting.strike(p, how, 2 + i * .7, i % 2); }); G.give(star, 'hold'); G.acting.strike(star, HOW[this.turn++ % HOW.length], 1, 1);
    for (let i = 0; i < 40; i++) G.idle(1 / 60); stage.house(DARK); stage.spotlight(AT.x, AT.z, 2.3, DARK); app.markers.hide(); $('heN').textContent = star.pl.num; $('heA').textContent = `${star.pl.first} ${star.pl.name}`; $('heB').textContent = tr('{position}, {n} overall', { position: tr(POSN[star.pl.pos]), n: star.pl.ovr }); $('hero').style.setProperty('--k', app.teams[0].col[0]);
  }
  step(dt) {
    const { app } = this; if (app.G !== this.G) this.pose(); else if (this.choice !== this.was) { if ((this.due += dt) > WAIT) { this.was = this.choice; this.due = 0; this.change(); } } this.t += dt; app.eachStep(dt, h => app.G.idle(h)); app.sync(); this.aim(); app.hud.update(); app.markers.hide(); app.draw(dt);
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
