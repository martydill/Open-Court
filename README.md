# Harbor City basketball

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
```

Asset paths in the code are relative to `index.html`, not to the module that loads them.

## Licence

Code is under the [MIT License](LICENSE). Third-party material is listed in [credits.txt](credits.txt).
