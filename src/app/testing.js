// window.T, for ?test: the program's insides under short names, so a script can drive it. Nothing else uses this.
import * as THREE from 'three';
import { TEAMS } from '../game/league.js';
import { Game } from '../game/game.js';
export function hooks(app) {
  const { stage, squad, director, graphics, match, replay, intro, hud, input } = app, { angles } = director; return {
    THREE, Game, TEAMS, app, lib: app.lib, renderer: app.renderer, scene: stage.scene, camera: stage.camera, cam: director.cam, view: angles.play, vw: director.at, stick: input.stick, PL: squad.players, coaches: squad.coaches, faces: squad.faces.map, face: squad.faces.get, loadFace: squad.faces.load, Sx: app.choice, M: match.menus,
    get G() { return app.G; }, set G(g) { app.G = g; }, get AR() { return stage.arena; }, get teams() { return app.teams; }, get busy() { return match.busy; }, get mode() { return app.mode; }, get rep() { return replay.now; }, get IN() { return intro.now; }, get cine() { return app.finale; },
    step: dt => app.step(dt), draw: dt => app.draw(dt), sync: () => app.sync(), rimSync: () => stage.baskets.follow(app.G, app.ball.position), play: () => match.play(), practice: (who, place) => match.practice(who, place), match: solo => match.prepare(solo), menu: () => match.menu(), pause: () => match.pause(), resume: () => match.resume(), results: () => match.results(), skip: () => app.skip(),
    place: id => app.place(id), openArena: say => app.openArena(say), dressAll: () => squad.dressAll(), dressNow: i => squad.dress(i), kitFor: () => app.kits, uiOf: () => ({ line: [match.roster(0), match.roster(1)], teams: app.teams }), house: k => stage.house(k), project: (x, y, z) => stage.project(x, y, z), updateHud: () => hud.update(),
    playCam: dt => director.play(dt), orbit: (dx, dy) => director.orbit(dx, dy), setView: (n, quiet) => angles.set(n, quiet), strip: (...a) => graphics.strip(...a), lower: (t, ...a) => t ? graphics.lower(t - 1, ...a) : graphics.hideLower(), wipe: (t, fn) => graphics.wipe(t, fn), startIntro: then => intro.start(then), endIntro: slow => intro.end(slow), intro: dt => intro.step(dt),
    setDemo: v => { app.demo = v; }, setMode: m => { app.mode = m; }, setRep: r => { replay.next = r; }, setSnap: () => { director.snap = true; }, wall: v => { app.time = v; }
  };
}
