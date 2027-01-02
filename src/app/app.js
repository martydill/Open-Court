// The whole program: owns the game being shown and the parts that show it, and runs one frame.
import { $, calm, query, TEST, wait } from '../dom.js';
import { TEAMS } from '../game/league.js';
import { Game } from '../game/game.js';
import { MoveLib } from '../animation/anim.js';
import { crowd, listen, room } from '../audio.js';
import { lineup, loadFont } from '../ui.js';
import { Stage } from '../render/stage.js';
import { castTogether } from '../render/casting.js';
import { Squad } from '../render/squad.js';
import { BallMesh } from '../render/ball.js';
import { Markers } from '../render/markers.js';
import { ShotMarks } from '../render/shotmarks.js';
import { Pace } from '../render/quality.js';
import { Picture } from '../render/picture.js';
import { Director } from '../camera/director.js';
import { Graphics } from '../broadcast/graphics.js';
import { Announcer } from '../broadcast/announcer.js';
import { Replay } from '../broadcast/replay.js';
import { Cutaway } from '../broadcast/cutaway.js';
import { Intro } from '../broadcast/intro.js';
import { Showcase } from '../broadcast/showcase.js';
import { playerOfTheGame } from '../broadcast/stars.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Rumble } from './rumble.js';
import { Match } from './match.js';
import { Shift } from './shift.js';
import { KeyFocus } from './keyfocus.js';
import { PadMenu } from './padmenu.js';
import { FullScreen } from './fullscreen.js';
import { Reactions } from './reactions.js';
import { Atmosphere } from './atmosphere.js';
import { Office } from '../office/office.js';
import { Editor } from './editor.js';
import { clubs } from '../game/clubs.js';
import { rosters } from '../game/rosters.js';
import { Portraits } from '../render/portraits.js';
import { Viewer } from '../debug/viewer.js';
import { logos } from './logostore.js';
import { loadChoice, loadGraphics, store } from './settings.js';
import { pickKits } from './uniforms.js';
import { tr } from '../i18n.js';
const STEP = .0185; // the longest step the game takes at once, in seconds
export class App {
  // mode: menu, intro, play, pause, end, office (running a club or editing rosters; the court isn't drawn, only the men's pictures) or viewer (looking at animations, see debug/viewer.js). demo: a game nobody controls, as behind the menu, where showcase.js has one man pose. finale: the player of the game is on the screen.
  constructor(renderer, assets, { choice, phone, faces }) {
    this.renderer = renderer; this.lib = new MoveLib(assets.pack); this.choice = choice; this.mode = 'menu'; this.demo = true; this.finale = false; this.time = 0; this.booked = null; this.night = null; this.opened = ''; this.capture = null; // capture: who gets the next key or gamepad button instead of the page, see remap.js; night: follows a league game for the books; opened: the match-up everything is there for, 'none' while it changes and after one that did not load, or empty before the first
    this.onresume = () => { };
    this.teams = [TEAMS[choice.me], TEAMS[choice.op]]; this.kits = ['home', 'away']; this.host = choice.home ? 0 : 1; const stage = this.stage = new Stage(renderer, assets, this.teams, this.host, phone), { scene, skin, zc } = stage;
    this.match = new Match(this); this.G = this.demoGame(); this.squad = new Squad(this, assets, phone, faces); this.ball = new BallMesh(scene, skin.uClay, zc); this.markers = new Markers(scene, zc); this.marks = new ShotMarks(scene, zc); stage.actors = () => [this.ball.mesh, ...this.squad.meshes()]; castTogether(renderer, () => this.squad.bodies());
    this.picture = new Picture(renderer, stage, this.squad, this.ball, phone); this.picture.reducedMotion = calm; this.pace = new Pace(this.picture, loadGraphics(phone, TEST), this.mode === 'menu'); this.director = new Director(this); this.graphics = new Graphics(this); this.announcer = new Announcer(this); this.replay = new Replay(this); this.cutaway = new Cutaway(this); this.intro = new Intro(this); this.showcase = new Showcase(this); this.reactions = new Reactions(this); this.atmosphere = new Atmosphere(this); this.hud = new Hud(this); this.input = new Input(this, renderer.domElement); this.rumble = new Rumble(this); this.shift = new Shift(this); this.padMenu = new PadMenu(this); this.keyFocus = new KeyFocus(this, this.padMenu); this.portraits = new Portraits(this); this.office = new Office(this); this.editor = new Editor(this); this.viewer = new Viewer(this); this.fullScreen = new FullScreen(this);
    addEventListener('resize', () => this.resize()); this.resize(); this.match.listen();
  }
  static async loadTeams() {
    if (!TEST) { clubs.load(store('clubs')); rosters.load(store('rosters')); }
    const choice = loadChoice(TEST), teams = [TEAMS[choice.me], TEAMS[choice.op]];
    const phone = Math.min(screen.width, screen.height) < 600, faces = Squad.faceCache(phone), suits = Squad.loadCoaches(teams);
    // Only the selected lineup is visible. The test driver skips the menu loop
    // and can draw either team immediately.
    for (const team of TEST ? teams : [teams[0]]) {
      for (const p of lineup(choice, team).slice(0, 5)) faces.load(p.look.head).catch(() => { });
    }
    await Promise.all([!TEST && logos.load(), ...teams.map(loadFont)]);
    return { choice, phone, faces, suits };
  }
  static async create(renderer, assets, setup) {
    const app = new App(renderer, assets, setup);
    await app.openArena(null, { suits: setup.suits, onlyMine: !TEST });
    app.squad.dressAll(!TEST);
    app.squad.faces.trim(new Set());
    return app;
  }
  resize() { this.picture.resize(); this.squad.shells(this.picture.quality.hair); }
  setGraphics(preset, automatic) { const options = { preset, automatic }; store('graphics', options); this.pace.reset(options); this.resize(); }
  // --------------------------------------------------------------- what is being shown
  get playing() { return this.mode === 'play' && !this.replay.now && !this.G.over; }
  get broadcast() { return $('rp').checked && !calm; } // replays, cutaways and introductions
  get wantsIntro() { return this.broadcast && (!TEST || query.has('intro')); }
  get fixture() { return this.booked || this.choice; } // booked: a league game, { me, op, home, kit, teams: the two sides with tonight's rosters }; otherwise the match-up on the menu
  get matchUp() { const { me, op, home, id } = this.fixture; return [me, op, home, id, TEAMS[me].rev, TEAMS[op].rev].join(); } // rev: a club that has been edited needs its building and uniforms made again
  get isOpen() { return this.opened === this.matchUp; }
  // --------------------------------------------------------------- the game
  demoGame() { return this.makeGame({ user: false, len: 1e9 }); }
  makeGame(o) { return new Game(this.lib, { line: [this.match.roster(0), this.match.roster(1)], teams: this.teams, host: this.host, ...o }); }
  // Switch to another game, with nothing left over from the last. Without options it plays itself.
  newGame(o) { this.input.forget(); this.G = o ? this.makeGame(o) : this.demoGame(); this.squad.dressAll(); this.reactions.clear(); this.atmosphere.clear(); this.announcer.reset(); this.replay.clear(); this.cutaway.clear(); this.finale = false; this.director.reset(); this.graphics.cancelWipe(); this.graphics.hideLower(); this.graphics.hideStrip(); $('hud').classList.remove('rep', 'cine', 'fin'); this.hud.reset(); }
  // --------------------------------------------------------------- the place
  // everything that belongs to a match-up: building, floor, uniforms, faces, coaches. say(text) reports progress when it will take a while.
  async openArena(say, { suits, onlyMine = false } = {}) {
    const { fixture: choice, squad, matchUp } = this, teams = choice.teams || [TEAMS[choice.me], TEAMS[choice.op]];
    const host = choice.home ? 0 : 1, first = !this.opened, moved = !first && !this.isOpen;
    this.teams = teams; this.host = host; this.kits = pickKits(teams, [choice.kit.me, choice.kit.op], host);
    // Fetch faces and coaches while the fonts and building are being prepared.
    // Handle rejections immediately, even if a loading message takes a frame.
    const faces = Promise.allSettled([...this.match.heads(5, onlyMine)].map(squad.faces.load));
    if (moved) suits = Squad.loadCoaches(teams);
    if (!first) await Promise.all(teams.map(loadFont));
    if (first && !TEST) this.picture.compilePasses();
    if (moved) { if (say) await say(tr('Building {place}', { place: teams[host].arena.name })); this.opened = 'none'; this.stage.rebuild(teams, host); this.place(null); }
    if (say) await say(tr('Suiting up'));
    for (const face of await faces) if (face.status === 'rejected') throw face.reason;
    const starters = this.match.roster(0).slice(0, 5);
    if (!onlyMine) starters.push(...this.match.roster(1).slice(0, 5));
    const features = squad.features(starters);
    if (!first) await features;
    if (moved || first) await squad.hireCoaches(this.lib, teams, host, suits);
    if (moved) await this.compile(); this.opened = matchUp; this.match.nameBars();
  }
  // Everything there is to draw made ready behind the curtain, by as many threads as the browser has for it. Otherwise each thing is made ready when the camera first turns to it, and the picture stands still for a moment. If that takes too long, go on without
  compile() { return Promise.race([this.renderer.compileAsync(this.stage.scene, this.stage.camera).catch(() => {}), wait(8000)]); }
  // somewhere to practice, by its id in venue/practice/places.js, or the arena without one
  place(id) { this.stage.enter(id, this.ball.mesh.material, this.teams[0]); const { place } = this.stage; this.picture.exposure = place ? place.exposure : .86; this.picture.steady.cut(); this.marks.show(!!place && $('mk').checked); room(place); this.hud.resetBoard(); }
  // --------------------------------------------------------------- one frame
  step(dt) {
    if (this.pace.setMenu(this.mode === 'menu')) this.resize();
    const { replay, reactions, director } = this; this.time += dt; this.padMenu.step(dt); if (this.mode === 'office') { this.portraits.step(); return; } if (this.mode === 'viewer') { this.viewer.step(dt); return; } reactions.settle(dt); this.atmosphere.step(dt, this.mode !== 'pause'); if (this.mode === 'pause') {
      if (!replay.now) director.play(dt);
      // Keep the menu responsive while drawing the court at about 30 fps.
      if (!this.nextPausedDraw || this.time >= this.nextPausedDraw) {
        this.nextPausedDraw = Math.max(this.time, (this.nextPausedDraw || this.time) + 1 / 30);
        this.draw(0);
      }
      return;
    }
    this.nextPausedDraw = 0; this.graphics.step(dt, !!replay.now); this.announcer.step(dt); if (this.mode === 'intro') { this.intro.step(dt); return; } if (this.mode === 'menu') { this.showcase.step(dt); return; }
    if (this.shift.running) { this.shift.step(); return; } if (replay.now) { replay.step(dt); this.draw(dt); return; } if (this.mode === 'play') {
      this.input.read();
      if (this.mode === 'pause' || this.shift.running) return; // a gamepad press can stop play in this frame
    }
    if (!this.demo) reactions.due(dt); this.eachStep(dt, h => { this.G.step(h); if (this.night) this.night.watch(this.G); this.announcer.watch(this.G); reactions.events(); }); this.sync(); if (!this.demo) replay.recorder.add(this.G); this.stage.baskets.follow(this.G, this.ball.position); replay.wait(dt); this.film(dt); this.hud.update(); this.draw(dt);
  }
  // a slow frame is played as several short steps
  eachStep(dt, fn) { if (!(dt > 0)) return; const n = Math.ceil(dt / STEP); for (let i = 0; i < n; i++) fn(dt / n); }
  film(dt) { const { G, director } = this; if (G.over && (this.finale || !this.reactions.waiting)) { const { team, p } = playerOfTheGame(G); director.winner(p || G.p[team * 5], dt); } else { if (director.snap) director.cam.roll = 0; director.play(dt); this.cutaway.step(dt); } }
  sync() { this.squad.sync(); this.ball.follow(this.G.ball); this.ball.mesh.visible = this.squad.officials.carry(this.ball) || !this.G.jumpBall.waiting; }
  draw(dt) {
    const { stage, squad, ball, markers, director: { cam }, picture, reactions: { hype }, time } = this, again = !!this.replay.now; squad.shade(ball.mesh, again); this.director.apply(time, dt); stage.view(cam, again ? 0 : .5, !!this.intro.now); squad.view(stage.camera, cam.fov, dt); listen(cam); crowd(hype, this.atmosphere.hush); stage.stir(hype, time, ball.position, this.reactions.play, calm);
    const live = !calm && !this.demo && this.mode === 'play' && !again && !stage.inGym;
    const far = picture.quality.mirror > 2 || !again && cam.p.distanceTo(cam.t) > 6; picture.draw(cam, time, fn => markers.without(() => far ? squad.bald(fn) : fn()), live);
  }
  // cut short whatever is showing. False when there was nothing to skip.
  skip() { if (this.replay.now) { this.replay.end(true); return true; } if (this.mode === 'intro') { this.intro.end(); return true; } if (this.finale && this.G.over && this.reactions.waiting) { this.reactions.clear(); this.match.results(); return true; } return false; }
}
