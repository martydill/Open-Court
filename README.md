# Loose Ball

A 3D five-on-five basketball game that runs in the browser, built with [three.js](https://threejs.org).

## Running it

To just play, download the zip from the [latest release](https://github.com/martydill/loose-ball/releases/latest), unpack it and open `index.html`. You need a browser with WebGL 2.

To work on the code, there is nothing to compile. Serve the repository root with any static file server and open it in a browser:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening the repository's own `index.html` straight from disk won't work, because browsers block modules and `fetch` on `file://`. The build gets round that by putting everything in one page.

Either way, three.js and the fonts load from CDNs, so you need to be online.

URL options: `?fps` shows the frame rate; `?test` skips the render loop and exposes the game's internals as `window.T`.

## Layout

```
index.html            Page markup and the three.js import map
styles/main.css       All styling
src/
  main.js             Entry point: loads everything and runs the frame loop
  app/                The program: match flow, HUD, input, and what sounds and captions follow a play
  render/             Stage, lights, baskets, players, markers and the picture itself
  camera/             Camera angles and movement
  broadcast/          Replays, introductions, cutaways and on-screen graphics
  ui.js               Menus: clubs, line-ups, substitutions
  audio.js            Synthesised sound
  shaders.js          Shared GLSL
  assets.js, dom.js, math.js   Loading, page helpers and shared maths
  game/               Rules, ball physics and AI; clubs, rosters, and players' weights and builds
  animation/          Body, face, dunk and cloth motion (plain maths, no three.js)
  characters/         Player and coach meshes
  venue/              Arena, practice gym and courtside fans
  art/                Canvas-painted logos, uniforms and courts
assets/
  data/               Motion clips, player geometry and face shapes
  textures/           Shared body, shoe and floor textures
  heads/              Player head textures, named by head id
  coaches/<model>/    One folder per coach model; coaches/heads/ has alternative heads
  crowd/              Fan meshes and crowd images
test/                 Tests for the game logic; see below
scripts/build.js      Packs the game into one page, dist/index.html
```

Asset paths in the code are relative to `index.html`, not to the module that loads them.

### How it fits together

Both halves of the code are built the same way: a small coordinator, and parts that each own their own state and are reached through it.

- `Game` in `src/game/game.js` keeps the clock, the score and the phases of play. The parts it is made of (`passing`, `shooting`, `defense`, `flight` and so on) each have a file of the same name; for example `G.fouls.pending` lives in `fouls.js`. Nothing in `src/game/` touches the page or three.js. It reports what happened as events in `G.ev`.
- `App` in `src/app/app.js` owns the game being shown and the parts that show it, and `step()` runs one frame. `reactions.js` turns the game's events into sounds, captions and replays.

The game rolls its own seeded dice (`G.rnd`), and gestures use a second set (`G.acting.r`). Adding, removing or reordering rolls changes every recorded replay.

## Tests

The simulation runs without a browser, so the tests need only Node 22 or later. There is nothing to install.

```sh
npm test                      # everything, in about 20 seconds
npm run test:coverage         # the same, with a coverage table
npm run test:update-replays   # record the replays again
```

- `test/game/` covers the rules, physics, controls and AI in `src/game/`, one file per area. `test/app/` covers the parts of the program that don't need a page.
- `test/replay.test.js` plays whole games from fixed seeds, checks the rules after every step and compares the result with `test/fixtures/replays.json`. A refactor should leave the recordings alone. If you meant to change how the game plays, record them again and check the diff.
- Tests marked `todo` describe known bugs. They are reported but don't fail the run.

## Builds and releases

`npm run build` packs the styles, code and assets into a single `dist/index.html`. It runs when opened straight from disk, and can also go on any static file server.

GitHub Actions runs the tests and the build on every pull request. Merging a pull request into `main` runs them again on the merged commit, then publishes a GitHub release with the build attached as a zip. Closing one without merging releases nothing.

Each release adds one to the patch number of the last. To start a new minor or major version, raise `version` in `package.json` in the pull request.

## Licence

Code is under the [MIT License](LICENSE). Third-party material is listed in [credits.txt](credits.txt).
