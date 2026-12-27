// Behind the menu: the best man of the club you play as, alone in a spotlight with the ball, and his teammates in the dark behind him.
import { $, calm } from '../dom.js';
import { POSN, TEAMS } from '../game/league.js';
import { tr } from '../i18n.js';
import { loadFont } from '../ui.js';
import { pickKits } from '../app/uniforms.js';
const HOW = ['palm', 'tuck', 'juggle', 'finger'], MATES = [['folded', -1.25, -2.3], ['hips', 1.3, -2.5], ['behind', -2.5, -3.5], ['front', 2.55, -3.7]]; // what he does with the ball, one after the other from visit to visit, and how and where the others stand, from him
const AT = { x: 0, z: -4.6 }, DARK = .78, WAIT = .35, AWAY = 40; // where he stands, how far the house lights are down, how long a new choice has to stand before he changes, and out of everybody's sight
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
    const { app } = this, { G, stage } = app, [star, ...mates] = G.team(0).slice().sort((a, b) => b.pl.ovr - a.pl.ovr), stand = (p, x, z) => Object.assign(p, { x, z, yaw: 0, vx: 0, vz: 0, act: null, cr: null, ob: false }); this.G = G; this.star = star; this.t = 0; this.was = this.choice; this.due = 0;
    G.phase = 'dead'; G.pt = 1e9; G.next = null; for (const p of G.team(1)) stand(p, AWAY, AWAY); stand(star, AT.x, AT.z); mates.forEach((p, i) => { const [how, x, z] = MATES[i]; stand(p, AT.x + x, AT.z + z); G.acting.strike(p, how, 2 + i * .7, i % 2); }); G.give(star, 'hold'); G.acting.strike(star, HOW[this.turn++ % HOW.length], 1, 1);
    for (let i = 0; i < 40; i++) G.idle(1 / 60); stage.house(DARK); stage.spotlight(AT.x, AT.z, 2.3, DARK); app.markers.hide(); $('heN').textContent = star.pl.num; $('heA').textContent = `${star.pl.first} ${star.pl.name}`; $('heB').textContent = tr('{position}, {n} overall', { position: tr(POSN[star.pl.pos]), n: star.pl.ovr }); $('hero').style.setProperty('--k', app.teams[0].col[0]);
  }
  step(dt) {
    const { app } = this; if (app.G !== this.G) this.pose(); else if (this.choice !== this.was) { if ((this.due += dt) > WAIT) { this.was = this.choice; this.due = 0; this.change(); } } this.t += dt; app.eachStep(dt, h => app.G.idle(h)); app.sync(); this.aim(); app.hud.update(); app.markers.hide(); app.draw(dt);
  }
  // He fills the side of a wide screen that the menu leaves free, and the top of a tall one
  aim() {
    const { director } = this.app, { cam, tall, camera } = director, s = this.star.s, h = this.star.rig.bone('Head', [0, 0, 0]), a = (calm ? 0 : .16 * Math.sin(this.t * .21)) + (tall ? .30 : .26), r = tall ? 4.3 : 3.15, wide = !tall && innerWidth >= 800, half = Math.tan((tall ? 40 : 34) * Math.PI / 360) * r, off = wide ? half * camera.aspect * .40 : 0, y = h[1] - (tall ? .98 : .56) * s, sin = Math.sin(a), cos = Math.cos(a);
    cam.roll = 0; cam.fov = tall ? 40 : 34; cam.p.set(AT.x + sin * r - off * cos, y - .12, AT.z + cos * r + off * sin); cam.t.set(AT.x - off * cos, y, AT.z + off * sin); director.shallow(5, r);
  }
}
