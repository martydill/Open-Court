# Loose Ball

A 3D five-on-five basketball game that runs in the browser, built with [three.js](https://threejs.org).

## Running it

There is no build step. Serve the repository root with any static file server and open it in a browser with WebGL 2:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` straight from disk won't work, because browsers block modules and `fetch` on `file://`. three.js and the fonts load from CDNs, so you need to be online.

URL options: `?fps` shows the frame rate; `?test` skips the render loop and exposes the game's internals as `window.T`.

## Layout

```
index.html            Page markup and the three.js import map
styles/main.css       All styling
src/
  main.js             Entry point: loading, rendering, cameras, input, match flow
  ui.js               Menus: clubs, line-ups, substitutions
  audio.js            Synthesised sound
  shaders.js          Shared GLSL
  game/               Rules, ball physics and AI; clubs, rosters and player builds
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
```

Asset paths in the code are relative to `index.html`, not to the module that loads them.

## Tests

The simulation runs without a browser, so the tests need only Node 22 or later. There is nothing to install.

```sh
npm test                      # everything, in about 20 seconds
npm run test:coverage         # the same, with a coverage table
npm run test:update-replays   # record the replays again
```

- `test/game/` covers the rules, physics, controls and AI in `src/game/game.js`, one file per area.
- `test/replay.test.js` plays whole games from fixed seeds, checks the rules after every step and compares the result with `test/fixtures/replays.json`. A refactor should leave the recordings alone. If you meant to change how the game plays, record them again and check the diff.
- Tests marked `todo` describe known bugs. They are reported but don't fail the run.

## Licence

Code is under the [MIT License](LICENSE). Third-party material is listed in [credits.txt](credits.txt).
