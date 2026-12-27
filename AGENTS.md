# Working on Loose Ball

Notes for anyone, person or AI agent, who changes the code. What the game does and how it is played is in [docs/how-to-play.md](docs/how-to-play.md).

## Running it

There is nothing to compile. Serve the repository root with any static file server and open it in a browser:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening the repository's own `index.html` straight from disk won't work, because browsers block modules and `fetch` on `file://`. The build gets round that by putting everything in one page.

three.js and the fonts load from CDNs, so you need to be online.

URL options: `?fps` shows the frame rate; `?debug` adds the [animation viewer](#animation-viewer) to the main menu; `?test` skips the render loop and exposes the game's internals as `window.T`; `?lang=fr` opens it in French, whatever was chosen before.

## Teams and players

The game comes with made-up teams only. Real teams, players and logos aren't part of this repository and shouldn't be added to it: keep them in a league file of your own.

## Animation viewer

**Animation viewer**, under Debug on the main menu once `?debug` is added to the address, shows any player from any team doing anything the game can animate: running, dribbling, shots, layups, every dunk, post play, defense, stances, tricks with the ball, and the captured clips by themselves. Drag the slider to scrub, or go frame by frame. **Mirrored** does it with the other hand.

| | Mouse and keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Turn the camera | Drag | Right stick | Drag |
| Zoom | Wheel | RT and LT | Pinch |
| Play or pause | Space | Play button | Play button |
| One frame back or forward | Left and Right, or , and . | −1 and +1 buttons | −1 and +1 buttons |
| Reset the camera | Double-click | Reset camera button | Reset camera button |
| Leave | Esc | B | Back button |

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
  debug/              The animation viewer
  ui.js               Menus: clubs, line-ups, substitutions
  i18n.js, units.js   Words in the user's language, and heights, weights and distances in his units; see "Languages"
  audio.js            The sound, as the rest of the program uses it
  sound/              How every sound is made and mixed (plain maths, except the mixer)
  shaders.js          Shared GLSL
  assets.js, dom.js, math.js   Loading, page helpers and shared maths
  game/               Rules, ball physics and AI; clubs, rosters, league files, and players' weights, builds and shoes
  animation/          Body, face, dunk and cloth motion (plain maths, no three.js)
  characters/         Player and coach meshes, what men on the bench wear, and uniforms for referees and staff
  venue/              Arena, baskets, bench chairs, the scorer's table, stairs and tunnels, what lies about beside the court, practice gym and courtside fans
  art/                Canvas-painted logos, uniforms, courts and sponsors
assets/
  lang/               One table of translations for each language but English
  data/               Motion clips, player geometry and face shapes
  textures/           Shared body, shoe and floor textures
  heads/              Player head textures, named by head id; heads/close/ has each face at full resolution, with its bumps and shine
  coaches/<model>/    One folder per coach model; coaches/heads/ has alternative heads
  crowd/              Fan meshes and crowd images
test/                 Tests for the game logic; see below
docs/league-files.md  The format of league files
docs/how-to-play.md   The player's guide: controls, rules, editing and league mode
docs/screenshots/     The pictures in the README
scripts/build.js      Packs the game into one page, dist/index.html
scripts/import-motion.js, scripts/motion/   Turn motion capture into clips; see "Adding a move"
scripts/strings.js    Finds the lines that need translating; see "Languages"
scripts/close-ups.py  Makes assets/heads/close/ from the Microsoft Rocketbox originals
scripts/heads.py      Makes a new head for the game from a Rocketbox original, or from the faces of others; see "Adding a head"
scripts/neck.py       Mends gaps at the back and side of the neck in the face textures
scripts/smear.py      Rebuilds the skin at the edge of some faces, where the originals are smeared
```

Asset paths in the code are relative to `index.html`, not to the module that loads them.

### How it fits together

Both halves of the code are built the same way: a small coordinator, and parts that each own their own state and are reached through it.

- `Game` in `src/game/game.js` keeps the clock, the score and the phases of play. The parts it is made of (`passing`, `shooting`, `defense`, `flight` and so on) each have a file of the same name; for example `G.fouls.pending` lives in `fouls.js`. Nothing in `src/game/` touches the page or three.js. It reports what happened as events in `G.ev`.
- Keys and gamepad buttons are listed in `src/app/bindings.js`. The controls page is drawn from that list and from the lines in `guide.js`, so a new button or move needs a line there.
- `PadMenu` in `src/app/padmenu.js` takes a gamepad round every menu, by looking at where the buttons are on the page. A new screen works without doing anything, as long as it uses real buttons and lists and marks the one that leaves it with `data-back`. Escape presses that button too.
- `KeyFocus` in `src/app/keyfocus.js` does the same for the keyboard and screen readers: when a screen is drawn afresh or another comes, it finds the control he was on, or a good one to begin with. A message for somebody who can't see the page goes through `announce` in `src/dom.js`.
- `App` in `src/app/app.js` owns the game being shown and the parts that show it, and `step()` runs one frame. `reactions.js` turns the game's events into sounds, captions and replays, and `atmosphere.js` adds what the stands, the organist and the arena make of them.
- There are no sound files. `src/sound/bank.js` lists every sound: which slider it belongs to, how many versions it has and how loud it is. `court.js`, `crowd.js` and `music.js` make them with the tools in `wave.js`, a few milliseconds at a time while the menu is up. Anything that takes long is a generator that yields often, so that it holds up no frame. `mixer.js` plays them: it picks a version that wasn't just heard, puts it on the side where it happened and adds the echo of the arena or the gym. For a recording in place of a made-up sound, `make` only has to return its channels, at `RATE` samples a second. The numbers for how loud are measured, not guessed, so listen to a whole game after changing one.
- `Highlights` in `src/broadcast/highlights.js` decides which plays are shown again, and `replay.js` shows them: a list of clips, one after the other. A play is never cut away from while the ball is live, so a block, a steal or a man left standing waits for the basket it leads to, or the whistle. `Recorder` keeps seven seconds; whatever is shown has to fit in that, along with the wait before it. For the angles by a play (9 and 10), `clearest` picks the side from which nobody is in the way.
- `Showcase` in `src/broadcast/showcase.js` is what stands behind the main menu: the best man of the club that is chosen, in a spotlight. It changes his shirt when the choice changes, but the building only when a game is played.
- `Rumble` in `src/app/rumble.js` turns the game's events into the gamepad's vibration, for the man the user plays only. `FEEL` lists them.
- `Atmosphere` in `src/app/atmosphere.js` has dice of its own and only listens, so a game plays out the same with the sound on or off. Chants are decided once for each trip down the floor. `src/app/soundpanel.js` is the page with the volumes; a new kind of sound needs a line in `KINDS`, `VOLUMES`, `SLIDERS`, `WET` and `index.html`.

- `Picture` in `src/render/picture.js` draws a frame, and `quality.js` says at what size. With Ultra on, `steady.js` shifts the camera a fraction of a pixel each frame and blends the result into the last picture. To find where each thing was, it needs to know how far it has moved: `motion.js` works that out for the players, hair, coaches, benches and ball, and the camera's own movement covers the rest. Anything new that moves by itself and isn't added there will look a little softer. `smear.js` uses the same movement for motion blur.
- `gloss.js` draws the floor's reflection a second time, spread out as lacquer spreads whatever is far above it. The floor blends from the sharp one to that by distance, so shoes stay crisp and the lamps in the roof become long streaks. `shade.js` darkens where men stand close or an arm lies against a chest, from the depths of the finished picture; phones and the lower quality levels go without.
- `reach` in `src/venue/arena.js` says how much light each row of the stands gets. It falls off quickly on purpose, and the rows in the dark lose some of their color, so that the players stand out.
- `order.js` decides what is drawn first: people, then the floor, then the building behind them, so that little is worked out only to be covered. Everything that moves also carries a `boundingSphere`, kept up to date each frame, and is left out of any picture (shadows, reflection or the frame itself) that it can't be seen in. Something new that moves needs one too, or `frustumCulled = false`.
- `App.compile` gets every shader ready while the loading screen or the curtain is still up. three.js would otherwise compile each one when the camera first turns to it, and the game would stop for a moment. A see-through material that shows both sides of something flat should have `forceSinglePass`, or it is drawn twice.
- `Franchise` in `src/league/franchise.js` holds a league and moves it through the year. All of its state is plain data in `L.s`, which is what gets saved. The parts (`contracts`, `market`, `trades`, `medical` and so on) hold the rules of one area each, and like `src/game/`, nothing there touches the page. Money is in thousands of dollars.
- A trade is plain data too: the clubs, what each one sends, and, where needed, where each thing goes, the terms on picks, cash and new contracts. `src/league/trades.js` says whether it is legal and what each club thinks of it. `src/league/picks.js` keeps track of picks that are owed or can be swapped, and settles them after the lottery.
- `Turnovers` in `src/game/turnovers.js` remembers who had the ball last. `give()` and `dead()` tell it when the other team gets the ball, and a shot, a stoppage or the end of a period wipes it clean, so a new way to lose the ball needs nothing more as long as it goes through those two. `src/app/boxpanel.js` shows the box score during a game.
- `Scramble` in `src/game/scramble.js` is everything about a loose ball: who dives for it, what he does with it on the floor, two men with hold of it (`tie`) and loose-ball fouls. A man on the floor is in the act `dive`, one who pulls at the ball on his feet in the act `tie`. A steal off the dribble or a tipped pass often only sets the ball free; `poked` remembers who did it, and `taken()` gives him the steal if his side picks it up. A held ball puts `tip` into `G.next`, and `src/game/jumpball.js` throws the ball up at that circle, so nothing should assume that a jump ball is in the middle of the floor: `G.jumpBall.cur` has `x` and `z`. How often all of it happens is set by the numbers at the top of the file.
- `foulLimit` in `src/game/fouls.js` says how many fouls put a man out of a single game of a given length, and `G.o.dq` is the number a game goes by (none if it is left out). Whoever is out, through fouls, an ejection or an injury, is in `bench.out`, and `helpOff()` replaces him at the next stoppage.
- `Chart` in `src/game/chart.js` counts every shot and where it was taken from, and `src/game/areas.js` says which area that is. Simulated games only know whether a shot was at the rim, from mid-range or a three, so `src/league/charts.js` gives each a place that suits it and the player. It rolls its own dice, so that charts change nothing else in a league. `src/app/shotview.js` draws them.
- `Log` in `src/game/log.js` is the play-by-play. Whatever decides something, such as a foul or a steal, tells it so with a call of its own, next to the one that counts it in the box score; it doesn't use the events in `G.ev`, because the recorded replays count those. A shot is written down when it is known whether it went in. `test/game/log.test.js` checks that the lines add up to the box score, so anything new that is counted there needs a line too. `src/app/logview.js` draws it.
- `src/broadcast/announcer.js` puts the announcer's words on the screen during a game, and `commentary.js` finds them. He reads the play-by-play as it is written: the `kind` of a line, and the names and the shot that come with it, say what happened. A new kind of line is read out as it stands until it gets words of its own in `Commentary.line`. When a lot happens at once, what weighs less is left out, but never a basket. His dice are his own.
- `src/league/stats.js` turns box scores into club totals, advanced figures and game logs. Each player’s season line also counts what his side did while he was on, so usage and the like stay right when he is traded. `src/league/records.js` keeps the records.
- `Staff` in `src/league/staff.js` measures everybody who works for a club against the league's average, so coaches and staff move clubs up and down but leave scores, injuries and growth across the league as they were. `DO` holds what each skill is worth.
- `Training` in `src/league/training.js` brings part of each year's growth or decline during the season, and `People.grow` brings the rest in the summer. If you give more to one, take it from the other. `Locker` in `src/league/locker.js` holds character, chemistry and promises. Character isn't saved: it is worked out from a player's number.
- `src/league/founders.js` levels the clubs' rosters for a new league so that each position has as many good men as the next, then puts the user's edits on top. Exhibition games use the rosters in `src/game/league.js` with those edits.
- `rosters` in `src/game/rosters.js` changes the men and clubs in `TEAMS` in place and saves only what differs from the way they came. A player's body, skin, shoes, badges and leanings are worked out from his name, so a renamed man keeps the old one for that in `look.who`. Leanings the user has set are in `lean`. `Editor` in `src/app/editor.js` draws the screens, with the building blocks in `src/office/parts.js`.
- `clubs` in `src/game/clubs.js` does the same for the clubs and the league's names, and `src/app/clubeditor.js` draws those screens. Each change raises the club's `rev`, which tells whatever keeps pictures of it to make them again. Load the clubs before the rosters, because players wear their club's colors.
- `src/game/leaguefile.js` turns the league into a file and back, without a page. `read()` changes nothing: it returns a plan with notes on what was left out or made up, and `apply()` carries it out. `src/app/transfer.js` picks the files, finds the logos and shows the plan. Players from a file are made-up players to `rosters`; the ones they replace are set aside in `rosters.cut` until a reset.
- A club's `logo` is only the id of a picture. The pictures are in a database of their own in the browser (`src/app/logostore.js`) and, while the game runs, in `pictures` in `src/art/logos.js`.
- A league keeps its own list of who plays in which division in `L.s.map`, so use `L.clubs`, not `TEAMS`, for a club's `conf` and `div` in `src/league/` and `src/office/`.
- Several players can share a head, but not its face. `src/characters/bones.js` gives each man, from his name, the eyes, nose and mouth of three others of about his coloring, some of the jaw and brow of two more, and then proportions of his own: the chin, cheekbones, the bridge and wings of the nose, the ears, and halves that don't quite match. `PARTS` says how far each part reaches; nothing below the jaw moves, so the neck still fits. `test/bones.test.js` checks that no seam opens and no skin turns inside out.
- `src/characters/skull.js` then shapes the whole head: one of the faces in `SHAPES` (oval, long, round, square, heart, diamond), and how high, wide and deep the skull is and how its crown and back are rounded. It is a bend of the space the head is in (`bend`), not a list of points, so hair and headbands go through the same one and fit. Everything that goes by a height on the head, such as the hairline, uses the place from before the bend: `vRest` in the shaders (`aSkull` is how far each point has moved), `aHome` in the hair and `home` in `players.js`. An eye moves in one piece with its lids. `eased` holds back cheeks and jaws that would come out too wide (`WIDEST`), because some scans are broad to begin with. `UNIT` sets how much heads differ, and `test/bones.test.js` holds that to about what it is among real men.
- `src/render/skinpress.js` lays the pictures of the same three features over his own (`KIN` in the shaders), so that shape and skin agree. The lenders' close-ups are fetched by `FaceCache.lend`, and only the last few are kept. Until they arrive he has his own features; `S.ready` in `src/characters/players.js` is a promise while that is so, which portraits wait for. Phones and the benches get the bones but not the pictures. Six of the heads that come with a goatee can lose it (`GOATEE` in `complexion.js`).
- The bump texture `skinpress.js` makes has the hollows of the skin in its alpha, worked out from the bumps: pores, wrinkles and the line between the lips take less light and shine less. Shine also follows the oil on forehead, nose and chin, and is softened with distance so that it doesn't sparkle.
- The color of the eyes comes from `iris` in `complexion.js`, and that of the skin is warmed or cooled a little by `undertone`. `src/characters/lashes.js` also draws the shade of the upper lid and the wet line of the lower one, on the eyeball.
- Several players can share a head, but not its skin. `src/characters/complexion.js` works out each man's pores, lines, pits and scars from his name, and his beard, eyebrows, freckles and moles too. `src/render/skinpress.js` presses the first into the head's bump texture and paints the others on its close-up when he is dressed. Phones skip this and use one plain bump texture for everybody.
- A head with pictures in `assets/heads/close/` also has finer skin, eyes and a softer hairline (`uFine` in the shaders). Phones don't load those pictures, so they keep the plainer look.
- Short hair (`fade` and `crop`) is the hair in the photograph of the head, with thin shells over it for an outline (`src/characters/hair.js`). `INKED` in the shaders finds it by how dark it is, and by whether the skin around it is dark too, or a freckle would count as hair. It gives it another color if the player's differs. Longer cuts cover the photograph with hair of their own. How many players wear them is set by `LONG` in `src/game/league.js`.
- In a close-up, `Stage.view` turns on a soft lamp by the camera (`uFace`), and `Lights.focus` draws the shadows finer over a smaller area.
- `src/characters/bearing.js` gives each man a face of his own at rest, from his name: one of the looks in `LOOKS` (easy, stern, sleepy and so on), a little uneven from left to right, with his own width of mouth and fullness of lips. It is built into the shape of his head. `src/animation/face.js` moves it from there: small habits while play is quiet, and his own way of celebrating.
- `src/characters/fit.js` puts right, once at loading, what is wrong with the shared player mesh: it lays the shoulder straps on the skin, evens out the armholes, closes the gaps in the neck and the face, knits the tear across the forehead and matches the neck to the head. `src/characters/headband.js` shapes a headband round each man's own head.
- All players are one mesh. `src/game/physique.js` works out each man's girths from his height, weight and body fat, then his frame from his name: sloping or square shoulders, a tapered or nearly straight trunk, high or low calves, more muscle above or below the hips. `src/characters/flesh.js` holds those shapes and moves the mesh's points. `test/proportions.test.js` measures the finished bodies in centimetres, arms and trunks above all; if you change how bodies are worked out, raise `BODIES` so that saved leagues get the new ones. Whatever his frame, his body still adds up to his listed weight, and the skeleton stays the same, so a game plays out the same.
- `src/characters/waist.js` fits the top of the shorts to the shirt when the mesh is loaded, and makes the two move together there, so the shirt stays tucked in on every build.
- `src/characters/drape.js` gives each man's shorts folds of their own, from his name. It takes the folds modelled into the shared mesh out of it at loading; when a man is dressed, each leg gets them back mirrored, moved or from the other leg, with a few drawn ones (`KINDS`) on top and shade in the hollows. It also moves the ripples at the hem and the fine creases in the shader (`uHang`, `uLay`). The shorts are .8 of their picture round, so a crease pattern has to repeat a multiple of 1.25 times across the picture or it shows a seam in front.
- `src/render/sideline.js` seats everybody who isn't on the floor on the two benches, with two assistant coaches and three trainers a side. A phone draws light figures from the crowd in place of the trainers. `animation/reserve.js` decides how each of them sits and what he does when something happens in the game, and `animation/sitting.js` bends his body to it. The benches only watch: they have their own dice, so a game plays out the same with or without them.
- `src/animation/errand.js` takes a man from one place to sit to another. `bench.due` in `src/game/bench.js` says who the coach means to bring on at the next stoppage; he walks over, sits on the floor in front of the scorer's table and gets up at the whistle, and the man he replaces walks back to his chair. The change itself happens at the cut, and so do the user's own, which wait in `bench.asked` until then. The coach rests a starter once he has been on for about a sixth of the game and at least 80 seconds, or sooner if he is exhausted, and brings the starters back to finish it; the numbers are at the top of `src/game/bench.js`. After a dunk or a three, men with a towel round their neck swing it over their heads. `animation/towel.js` is the cloth and `render/towels.js` draws it. The photographers' flashes at a dunk are in `animation/press.js`, and stay off for anybody who has asked for less movement.
- `src/animation/referees.js` decides where the three referees stand, when they run, which signals they give and who holds the ball while play is stopped. `animation/upright.js` turns that into a pose and `src/render/officials.js` draws them, with one of the staff standing by each bench. They only watch the game and have their own dice, so it plays out the same without them. `characters/uniform.js` makes their shirts and the staff's polos from one of the coach models.
- `src/animation/press.js` decides what the people at the ends of the floor do: photographers sitting behind the baseline, a man with a television camera in each corner away from the benches, and four people with mops who wipe the lanes during timeouts and breaks. `src/render/press.js` draws them and what they hold; those at one end share their bodies and clothes with those at the other. A phone has fewer photographers and no mops. They have their own dice too, but a loose ball comes back off the photographers (`PRESS` in `game/court.js`).
- `Rig` in `src/animation/anim.js` eases a man from one pose to the next. When a clip or gesture starts, stops or gives way to the next, `carry` goes on from the pose he was in and lets the difference melt away. `handover` does the same for a hand that is sent somewhere else, `heading` for the way he faces and `sidle` turns his hips to run when he moves sideways too fast to slide. A path that has been drawn, such as a dunk's or a dribble move's, sets `exact` on the hand so that it stays on the ball. `test/smooth.test.js` counts how often anybody jerks in a game.
- Posing the ten men is most of what a step of the game costs. Two things keep it fast. Lengths there are measured with `len`, `len2`, `len3` and `gap` from `src/math.js`, because `Math.hypot` is several times as slow; `src/game/` stays with `Math.hypot`, or the recorded replays would drift. And `declare()` in `Rig` and `Player` names every field a man may come to have, so that the browser finds ten objects of one kind. `test/shapes.test.js` fails if a new one is missing there.
- Nobody's limbs go through him. `src/animation/trunk.js` knows how much room his trunk, head and legs take up, for every build, and `Rig` goes by it once a pose is ready: `clear` takes an arm round him, `yield` brings his shoulder forward when he reaches across his chest, `cross` lays one folded forearm on the other and `part` keeps his legs apart. None of them moves faster than a man can (`SWING`, `FLING`). A ball that would be in him is only drawn elsewhere, at `b.drawn` (see `src/game/flight.js`), and the game goes on from where it really is. How far a man reaches goes by `rig.shoulder`, which doesn't know that the shoulder came forward. So nothing here changes a game.
- `SPOTS` in `src/game/court.js` is where the five stand on offense. `Offense.spotFor` moves them around the ball, and the numbers at the top of `src/game/offense.js` set how choosy a man is. After changing any of them, look at where the shots come from (`G.chart.list`), over games of 20 minutes or more: in short ones, the last shots of the quarters drown out the rest.
- `EDGE` in `src/game/court.js` is how close to a line the middle of a man may come. `mind` in `src/game/movement.js` slows everybody down before it, and the computer's man with the ball a little earlier; `sideline` blows the whistle for one who has the ball and a foot on the line. That goes by where he is, not by how his feet are drawn, so that poses still change no game. A place that somebody is sent to should be at least `EDGE.stay` inside the lines.
- `ROW.x` in `src/game/court.js` is how far from the middle the benches, the scorer's table and the front seats begin. The chairs, coaches, boards, stands and staff all go by it, so change that one number to move them; only the lettering on the apron (`art/court.js`) is placed on its own. Loose balls come back from it, so record the replays again afterwards. `venue/clutter.js` makes what lies about: cases, cables, the ball rack and the kit bags.
- `src/venue/bowl.js` is the shape of the stands: the rings of seats, the lines the stairs run along and the two tunnels in the corners by the benches. `venue/stairs.js` builds the stairs, handrails, tunnels and their signs from it and says where the ushers stand, and `venue/arena.js` leaves those places free of seats. Every other stretch of the boards is a sponsor's, from the made-up companies in `src/art/sponsors.js`; each club has eight of them.
- `Office` in `src/office/office.js` draws the screens for a league and takes the user to the floor and back. `league/live.js` makes the two sides for a game and turns the result into a box score; `app/night.js` follows the game while it is played.
- `src/debug/` is the animation viewer. `takes.js` lists every animation and stages each one in a game with one man in it, by asking the game for the shot or move as a player would, so what you see is what the game does. A pose depends on the ones before it, so `viewer.js` plays a take through once when it is chosen, keeps every frame, and scrubs through those. Dunks, stances, tricks and clips are listed by themselves; `test/viewer.test.js` fails if a new entry in `moves.js` isn't.

The game rolls its own seeded dice (`G.rnd`), and gestures use a second set (`G.acting.r`). Adding, removing or reordering rolls changes every recorded replay. A league has its own dice (`L.dice`), saved with it.

### Adding a move

Every move with the ball, apart from dunks, is an entry in `src/animation/moves.js`: the clip it plays, its timing, when a player can use it, and what it does to the shot, the defender and the ball. The comments there explain each field. Dunks have their own table in `dunks.js`. They are drawn as key poses on a captured jump, so a new one needs no motion capture, and the newer ones were drawn from photographs. The table only draws the way up. `throwDown` in `src/game/dunking.js` finishes all of them alike: from where the ball is cocked, his arm swings over the front of the ring and drives it down through the middle, and `onRim` in `src/game/hands.js` lets his hand go on down after it before it hooks the rim or comes off. How high he jumps follows from that, so that his wrist gets over the ring. The throw-down tests in `test/dunks.test.js` check it for every dunk. `free` says where the arm without the ball goes, `HANGS` what the legs do on the rim, and `chooseDunk`, `chooseLob` and `choosePutback` which one fits the moment. The body is turned to face the rim, or away from it, whichever way the captured man was facing. Layups other than the plain one are drawn the same way in `layups.js`, from photographs of real ones: a finger roll, one stretched out high, a scoop round a blocker, a reverse, a double clutch and a power layup off two feet. Each is a path for the ball and the shooting hand, one for the other hand, a turn, a lean and the legs, and `src/game/finishing.js` puts them on him. `test/layups.test.js` checks that no joint is forced, that the hand stays on the ball and that nothing goes through the rim. Jump shots are drawn on top of the captured one in `jumpers.js`, again from photographs: a pull-up, a drift to the side, a leaner, a fadeaway off one foot, a shot from behind the head and a quick one. The same file has what differs from player to player, which `league.js` hands out: what his legs do in the air and how he follows through. The captured man himself turns almost side on and stays bent at the knees, which real shooters don't, so `SQUARE`, `HANG` and `TALL` in that file take most of it out of the body again without moving the ball. In the air `aimLeg` in `anim.js` also turns each leg at the hip until the knee points at the hoop, or a bent leg would kick out sideways; `point` holds some of that back. `test/jumpers.test.js` checks them, and how square and how straight he is. Dribble moves without a clip are drawn in `handles.js`: between the legs, in and out, the double crossover, push and pull, and a hesitation with the ball hung high. Each says which hand touches the ball where and when, when it meets the floor in between, how low he gets and where his feet go. `src/game/dribble.js` works out the rest, and won't let a hand reach further for the ball than the arm goes. `test/handles.test.js` checks his joints, his hands and that the ball stays clear of his legs. Passes and catches are in `passes.js`: where the ball and both hands go, how he turns, leans and bends his knees, how safe each pass is and when he throws it. `src/game/passing.js` picks one and works out where the ball goes, and `src/game/throws.js` puts it on him, measured from his shoulders wherever they are. So that a pose never changes a game, a pass is counted from where it would leave him if he stood up straight; the difference is gone after a moment in the air. `test/passes.test.js` checks his joints and hands, and `test/game/passing.test.js` the rest. Contests, rebounds and steals are in `contests.js`, `boards.js` and `steals.js`: jumping at a shot with one arm or two, across or from behind, a hand up on his feet, the swing through a blocked shot, four ways to go up for a rebound and the way down with it, boxing out, and five ways to go for the ball. All but the way down are places for his hands, measured from the middle of his shoulders, with how he turns, leans and bends; the jumps are drawn on the captured one. `src/game/arms.js` picks one that fits and puts it on him. It has dice of its own and only shows what `defense.js` and `flight.js` have decided, so a new one changes no game. The exception is `bring`, which says where a rebound is on its way down. `test/arms.test.js` checks all of them. Dives for a loose ball are in `dives.js`: how far his whole body is tipped forward, how his back and legs bend, and how high he is. `Rig.settle` in `anim.js` then lays him on the floor by whatever part of him is lowest, so a new one can't sink into it. `src/game/sprawl.js` puts them on him, along with the tug over a held ball, and `test/dives.test.js` checks them. Which dive it is changes how far he reaches, so it is rolled with the game's dice. Alley-oops are thrown from `src/game/lobs.js`, tip-ins and putback dunks are in `putbacks.js`, post play is in `post.js`, and pump fakes, which reuse the start of the jump shot, are in `fakes.js`.

Ways of standing about are in `src/animation/idles.js`: arms folded in several ways, hands behind the back or on the hips, a nod along to the music, and tricks with the ball such as spinning it on a finger. They are drawn too, by saying where on his body each hand goes, so a new one is an entry in `STANDS` or `TRICKS`. `acting.js` says when somebody does one in a game, and `intro.js` picks them for the introductions.

`src/animation/joints.js` holds what elbows, wrists, shoulders and knees can do. Whatever a pose asks for, the rig stops at those limits: an elbow moves to where the shoulder allows it, a hand that can't turn far enough slides round the ball, and a knee only bends along its own hinge. `test/joints.test.js` checks every dunk, layup and jump shot, and a stretch of a game.

`test/solid.js` plays every animation in the viewer with four builds and both hands, and measures whether an arm, a leg or the ball is in him, how his shoulders and knees are bent and how fast he moves. The files in `test/solid/` share the list, and a new animation is in it as soon as the viewer has it. `LIMITS` says how much of each there may be and `KNOWN` which animations are let off a little, so mend an animation and don't add to that list.

A move can reuse a clip the game already has, as the fadeaway does with the jump shot. To add a new one from motion capture:

1. Get the performance as a BVH file whose first frame is a T-pose facing +z. The cgspeed release of the CMU database is ready to use, and Mixamo's joint names are understood too. An FBX file has to be converted first, for example in Blender.
2. Add a recipe to `scripts/motion/clips.json`: the file, the seconds to cut (`from`, `to`), and which way he should face (`face`: `travel`, `follow`, `start` or `end`). `ball` lists which hand has the ball and when, as `["R", 0, 0.36]`; between two hands the ball goes by the floor. `loop` makes a clip that repeats.
3. Run `npm run motion -- <folder of BVH files> [clip ...]`. It writes `assets/data/moves.json` and says how clean each clip is: feet that slide, joints that jump, a ball that flies too fast. Naming clips rebuilds only those. The motion files themselves aren't kept in the repository.
4. Add the entry to `moves.js`. Jump shots go in the slot `jumper` and changes of hand in `change`; give the move `when` and `odds` for the computer, and `ask` for the user. Other kinds of move still need code of their own in `src/game/`.
5. Credit the source in `credits.txt`, and record the replays again.

Left-handed versions are made when the game loads.

### Adding a head

All heads use one layout, so the picture of any of them fits the shape of any other. `assets/heads/<id>.jpg` is the whole head, `assets/heads/close/` holds the close-ups, and `assets/data/faces.json` holds the shape and the color of the body that goes with it. `scripts/heads.py` makes them; it needs Python with Pillow and NumPy.

- **From a Microsoft Rocketbox head:** add the original to `SOURCE` in `scripts/close-ups.py`, and to `SCANS` in `scripts/heads.py` with a head of about the same skin, which lends its neck and chest. Then run `python3 scripts/heads.py scan <Rocketbox checkout> <id>` and `python3 scripts/close-ups.py <Rocketbox checkout> <id>`.
- **From heads the game has:** add a line to `KIN` in `scripts/heads.py` that says whose skin, eyes, nose and mouth it gets, and run `python3 scripts/heads.py kin <id>`. This needs no other files.
- **Hair:** short cuts show the hair in the picture, so a head whose hair is only painted flat needs somebody else's. Add it to `HAIR` in `scripts/heads.py` and run `python3 scripts/heads.py hair <id>`, once, after the steps above and before any `kin` that uses it.

Then add the id to `LATER` in `src/game/league.js`, to `BALD` if it has no painted hair, and to `DARK_EYES` in `src/characters/players.js` if a light face should never get light eyes. If it comes with a beard, add it to `FULL` or `ROUND_MOUTH` in `src/characters/complexion.js`, so that a second one isn't painted on top and its mouth isn't lent to anybody. A longer list gives some players another face.

### Languages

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

The simulation runs without a browser, so the tests need only Node 22 or later. There is nothing to install.

```sh
npm test                      # everything, in about three minutes
npm run test:coverage         # the same, with a coverage table
npm run test:update-replays   # record the replays again
```

- `test/game/` covers the rules, physics, controls and AI in `src/game/`, one file per area. `test/league/` covers league mode, up to several whole years at a time. `test/app/`, `test/broadcast/`, `test/camera/` and `test/render/` cover the parts of the program that don't draw. `test/sound/` measures every sound (how loud, how high, how long, whether it clicks) and checks the mixer against a stand-in for the browser's audio. Those that need a page or three.js get stand-ins from `test/page.js`, and `test/app/screens.js` adds what it takes to press the editor's buttons and fill in its forms.
- `test/replay.test.js` plays whole games from fixed seeds, checks the rules after every step and compares the result with `test/fixtures/replays.json`. A refactor should leave the recordings alone, and so should a change to how players move their bodies: the recordings have the score, the clock, the box score, where everybody is and who has the ball, but no poses. Poses are checked by tests of their own, such as `test/smooth.test.js`, `test/feet.test.js`, `test/body.test.js`, `test/joints.test.js` and those in `test/solid/`. If you meant to change how the game plays, record them again and check the diff.
- Tests marked `todo` describe known bugs. They are reported but don't fail the run.

## Builds and releases

`npm run build` packs the styles, code and assets into a single `dist/index.html`. It runs when opened straight from disk, and can also go on any static file server.

GitHub Actions runs the tests and the build on every pull request; a newer push cancels the run for the last one. Merging a pull request into `main` builds the merged commit and publishes a GitHub release with the build attached as a zip. To save minutes, the tests aren't run again then, but nothing is released unless they passed on the pull request's last commit. If `main` has moved a lot since then, merge it into the branch first, so that the two are tested together. Closing one without merging releases nothing.

Each release adds one to the patch number of the last. To start a new minor or major version, raise `version` in `package.json` in the pull request.
