# Working on Open Court

Notes for anyone, person or AI agent, who changes the code. What the game does and how it is played is in [docs/how-to-play.md](docs/how-to-play.md).

## Running it

There is nothing to compile. Serve the repository root with any static file server and open it in a browser:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening the repository's own `index.html` straight from disk won't work, because browsers block modules and `fetch` on `file://`. The build gets round that by putting everything in one page.

three.js and the fonts load from CDNs, so you need to be online.

URL options: `?debug` adds a Debug section to the main menu, with the [animation viewer](docs/animation.md#animation-viewer) and a box that shows the frame rate; `?test` skips the render loop and exposes the game's internals as `window.T`; `?lang=fr` opens it in French, whatever was chosen before.

## Teams and players

The game comes with made-up teams only. Real teams, players and logos aren't part of this repository and shouldn't be added to it: keep them in a league file of your own.

## Layout

```
index.html            Page markup and the three.js import map
styles/               main.css for the game and its menus, league.css for league mode, debug.css for the animation viewer
src/
  main.js             Entry point: loads everything and runs the frame loop
  app/                The program: match flow, HUD, input, the team and roster editor, league files, and what sounds and captions follow a play
  render/             Stage, lights, baskets, players, benches, referees, photographers, markers and the picture itself
  camera/             Camera angles and movement
  broadcast/          Replays, introductions, cutaways and on-screen graphics
  league/             League mode without a page: contracts, trades, simulation, draft, the calendar
  office/             League mode's screens
  debug/              The animation viewer and the frame rate
  ui.js               Menus: clubs, line-ups, substitutions
  i18n.js, units.js   Words in the user's language, and heights, weights and distances in his units; see "Languages"
  audio.js            The sound, as the rest of the program uses it
  sound/              How every sound is made or fetched, and mixed (plain maths, except the mixer)
  shaders.js          Shared GLSL
  assets.js, dom.js, math.js   Loading, page helpers and shared maths
  game/               Rules, ball physics and AI; clubs, rosters, league files, and players' weights, builds and shoes
  animation/          Body, face, dunk and cloth motion (plain maths, no three.js); redraw.js draws over some captured clips
  characters/         Player and coach meshes, what men on the bench wear, and uniforms for referees and staff
  venue/              Arena, baskets, bench chairs, the scorer's table, stairs and tunnels, what lies about beside the court, and courtside fans; practice/ has the places to practice in, and practice/open/ what those outside are made of
  art/                Canvas-painted logos, uniforms, courts, sponsors and tattoos
assets/
  lang/               One table of translations for each language but English
  data/               Motion clips, player geometry and face shapes
  textures/           Shared body, shoe and floor textures
  heads/              Player head textures, named by head id; heads/close/ has each face at full resolution, with its bumps and shine
  coaches/<model>/    One folder per coach model; coaches/heads/ has alternative heads
  crowd/              Fan meshes and crowd images
  sounds/             Recordings of games, crowds and the ball, named by sound and version
  outside/            Surfaces, skies, leaves, trees and scanned objects for the courts outside
test/                 Tests for the game logic; see below
docs/league-files.md  The format of league files
docs/how-to-play.md   The player's guide: controls, rules, editing and league mode
docs/*.md             Notes on each part of the code; see "Notes on each part"
docs/screenshots/     The pictures in the README
scripts/build.js      Packs the game into one page, dist/index.html
scripts/site.js       Puts the website together in _site/; see "Website"
site/                 The website's page, styles and pictures
scripts/import-motion.js, scripts/motion/   Turn motion capture into clips; see docs/animation.md
scripts/strings.js    Finds the lines that need translating; see "Languages"
scripts/close-ups.py  Makes assets/heads/close/ from the Microsoft Rocketbox originals
scripts/heads.py      Makes a new head for the game from a Rocketbox original, or from the faces of others; see docs/characters.md
scripts/outside.py    Makes the surfaces, skies and leaves in assets/outside/ from Poly Haven's originals
scripts/things.js, scripts/things.py   Make the scanned objects there, the shapes first and then their pictures
scripts/trees.js      Grows the trees there with EZ-Tree
scripts/neck.py, scripts/smear.py   Mend the pictures of new heads; see docs/characters.md
scripts/sounds.js     Cuts the recordings in assets/sounds/ from the originals on Freesound
```

Asset paths in the code are relative to `index.html`, not to the module that loads them.

### How it fits together

Both halves of the code are built the same way: a small coordinator, and parts that each own their own state and are reached through it.

- `Game` in `src/game/game.js` keeps the clock, the score and the phases of play. The parts it is made of (`passing`, `shooting`, `defense`, `flight` and so on) each have a file of the same name; for example `G.fouls.pending` lives in `fouls.js`. Nothing in `src/game/` touches the page or three.js. It reports what happened as events in `G.ev`.
- `App` in `src/app/app.js` owns the game being shown and the parts that show it, and `step()` runs one frame. `reactions.js` turns the game's events into sounds, captions and replays, and `atmosphere.js` adds what the stands, the organist and the arena make of them.
- `Franchise` in `src/league/franchise.js` holds a league and moves it through the year. All of its state is plain data in `L.s`, which is what gets saved. The parts (`contracts`, `market`, `trades`, `medical` and so on) hold the rules of one area each, and like `src/game/`, nothing there touches the page. Money is in thousands of dollars.

The game rolls its own seeded dice (`G.rnd`), and gestures use a second set (`G.acting.r`). Adding, removing or reordering rolls changes every recorded replay. A league has its own dice (`L.dice`), saved with it.

These hold everywhere:

- Only what decides something may roll the game's dice or change where anybody is. Poses, the benches, the referees, celebrations, sound and the announcer only show what goes on: they have dice of their own, so a game plays out the same without them. The few exceptions, such as the hand a jump shot leaves from, are in the notes below.
- A man's looks and habits are worked out from his name, unless the user has set them, so the same man always comes out the same.
- In code that poses men, measure lengths with `len`, `len2`, `len3` and `gap` from `src/math.js`; `src/game/` stays with `Math.hypot`, or the recorded replays would drift.
- A new field on `Rig` or `Player` has to be named in its `declare()`.
- Anything new that moves needs a `boundingSphere` that is kept up to date, or `frustumCulled = false`.

## Notes on each part

These hold what isn't obvious from the code: why something is done the way it is, what to measure after a change, and which test checks it. Read the one for a part before you change it, and write what you learn there and not here.

| Read | Before you change |
| --- | --- |
| [docs/gameplay.md](docs/gameplay.md) | Rules, AI, set plays, defense, rebounds, fouls, the box score: `src/game/` |
| [docs/animation.md](docs/animation.md) | How anybody moves, a new move, dunk or celebration, the animation viewer: `src/animation/`, `src/debug/` |
| [docs/characters.md](docs/characters.md) | Faces, skin, hair, tattoos, bodies, clothes, a new head: `src/characters/` |
| [docs/rendering.md](docs/rendering.md) | The picture, its speed, the arena and the places to practice in: `src/render/`, `src/venue/`, `src/art/`, `src/shaders.js` |
| [docs/league.md](docs/league.md) | League mode, careers, clubs, rosters and league files: `src/league/`, `src/office/` |
| [docs/app.md](docs/app.md) | Menus, keys and gamepad, sound, replays and the announcer: `src/app/`, `src/sound/`, `src/broadcast/` |

## Languages

The English is in the code, and is the key to every other language: `tr('{name} scores', { name })` in `src/i18n.js` looks the line up in `assets/lang/<code>.json` and fills in the places. A line that isn't there stays English. `npm run strings` lists what is missing or no longer used in each language, `npm run strings -- fr --add` puts the missing lines into the file for you to translate, and `test/i18n.test.js` fails until that is done.

- Any new line that a player can read goes through `tr`, whole: never put a sentence together from pieces, because the order of words differs. Lines in tables are wrapped in `english()`, which only marks them for `npm run strings`, and go through `tr` where they are shown. The words in `index.html` are translated as the page opens; `data-t="no"` leaves an element alone.
- Give `tr` the words themselves, not a variable, or `npm run strings` can't find them. For tables that can't be marked, add them to `tables()` in `scripts/strings.js`.
- Where a number decides, write `tr({ one: '{n} rebound', other: '{n} rebounds' }, { n })`. The key is the second. In a translation any line with `n` can be `{ "one": ..., "other": ... }`, which is how French says 1er and 2e.
- Where the same English means two things, add what tells them apart after `##`: `Play##log`. It is never shown.
- Only translate what is on its way to the screen. Whatever is saved, compared or used as a key stays English, such as a player's style or an injury, and so do names, which users can change. `clubWords(team)` gives a line the nickname and the city.
- A game must play out the same in every language, and the test checks that it does.
- What a league saves and shows later, such as its news, is saved as a line and its values: `phrase('{name} retires at {n}.', { name, n })`. `told()` puts it into words on the screen, in whatever language is on by then. A value can be a phrase too, a list, or an amount from `cost()`. News in leagues saved before that is a finished sentence, which `told()` leaves as it is.
- `test/app/words.test.js` reads every screen of league mode in French at each time of the year, and fails if any English is left.

For a new language, add it to `LANGUAGES` in `src/i18n.js`, make a file with `{}` in it and run `npm run strings -- <code> --add`. If its typography has rules of its own, they go in `TIDY`. The fonts cover Latin letters only.

## Tests

The simulation runs without a browser. Use Node 22 or later and run `npm ci` before the full suite to install esbuild for the build test.

```sh
npm run test:quick            # a selection of short checks for local work
npm test                      # everything; takes well over ten minutes on four cores
node --test test/game/zone.test.js   # one file, while you work
npm run test:coverage         # the same, with a coverage table
npm run test:update-replays   # record the replays again
```

- `test:quick` selects files in `package.json` and skips tests whose names start with `simulation - `. Put costly setup inside those tests so skipping them also skips the work. The full suite and CI still run every test file.
- `test/game/` covers the rules, physics, controls and AI in `src/game/`, one file per area. `test/league/` covers league mode, up to several whole years at a time. `test/app/`, `test/broadcast/`, `test/camera/` and `test/render/` cover the parts of the program that don't draw. `test/sound/` measures every sound (how loud, how high, how long, whether it clicks) and checks the mixer against a stand-in for the browser's audio. Those that need a page or three.js get stand-ins from `test/page.js`, and `test/app/screens.js` adds what it takes to press the editor's buttons and fill in its forms.
- `test/replay.test.js` and `test/overtime.test.js` play whole games from fixed seeds, check the rules after every step and compare the result with `test/fixtures/replays.json`. A refactor should leave the recordings alone, and so should a change to how players move their bodies: the recordings have the score, the clock, the box score, where everybody is and who has the ball, but no poses. `test/replay-checks.js` uses those same games for the field and footwork checks. `test/game-motion.test.js` watches six games for smoothness, foot placement and holds. Other pose tests include `test/smooth.test.js`, `test/feet.test.js`, `test/body.test.js`, `test/joints.test.js` and those in `test/solid/`. If you meant to change how the game plays, record them again and check the diff.
- Tests marked `todo` describe known bugs. They are reported but don't fail the run.
- Use `G.unseen = true` only in long simulations that check rules, events or statistics without relying on a particular sequence of plays. Keep poses enabled when checking recorded replays, player movement on the screen or contact with the ball.
- CI runs `node scripts/test-shards.js 1 3` and the corresponding commands for parts 2 and 3. Each job runs two files at a time, longest first. The runner discovers all test files and uses `scripts/test-seconds.json` only to estimate their duration. Files without an estimate get one second. To rebalance after timing changes, use the `Test timing` lines from all three CI logs, rounded to seconds. Omit files taking a second or less.

## Builds and releases

Run `npm ci` once to install esbuild. `npm run build` minifies the styles and JavaScript modules, compresses JSON assets with gzip and packs the game into a single `dist/index.html`. It runs when opened straight from disk, and can also go on any static file server. The browser unpacks the JSON with `DecompressionStream`.

GitHub Actions runs the tests and the build on every pull request; a newer push cancels the run for the last one. Merging a pull request into `main` builds the merged commit and publishes a GitHub release with the build attached as a zip. To save minutes, the tests aren't run again then, but nothing is released unless they passed on the pull request's last commit. If `main` has moved a lot since then, merge it into the branch first, so that the two are tested together. Closing one without merging releases nothing.

A pull request that changes nothing but the website (the files in `.github/website-only.sh`) only runs the website's test, and merging it updates the website without releasing the game.

The bottom of the main menu shows which release it is. The workflows pass its tag to `scripts/build.js` and `scripts/site.js` as `BUILD`; anywhere else the menu says `dev`.

Each release adds one to the patch number of the last. To start a new minor or major version, raise `version` in `package.json` in the pull request.

### Website

Run `npm ci` once, then `npm run site` to build the front page in `_site/` and the game in `_site/play/`. The game loads one minified JavaScript bundle and one local stylesheet. Its assets stay separate and load on demand. The site build sets `import.meta.gzipJSON` so the loader requests `.json.gz` files and decompresses them in the browser. To look at it, run `python3 -m http.server 8000 -d _site`. All addresses are relative, so it works under any path.

After each release, and after a pull request that only changed the website, `.github/workflows/pages.yml` puts it on GitHub Pages. That needs **GitHub Actions** as the source under Settings > Pages. It can also be started by hand from the Actions tab.

- The clubs on the page come from the code. `site/img/clubs.webp` has the emblems, six in a row in the order of `TEAMS`, and has to be drawn again if one of them changes.
- It links to the repository and its latest release, which visitors can only open while the repository is public.
