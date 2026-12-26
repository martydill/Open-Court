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

URL options: `?fps` shows the frame rate; `?debug` adds the [animation viewer](#animation-viewer) to the main menu; `?test` skips the render loop and exposes the game's internals as `window.T`.

**Ultra graphics**, on the main menu and the pause screen, is for a computer with a strong graphics card. The game normally draws up to 2.4 million pixels and stretches them to fit; Ultra draws up to 8.3 million, which is every pixel of a 1440p or 4K screen, and blends each frame with the ones before it so that fine edges and glints don't shimmer. It also blurs what moves fast, as a television camera does, unless your system asks for reduced motion. If the frame rate can't hold, the picture is made simpler until it does, as it always is. Turn the setting off and on to try again from the top. Phones and tablets don't have it.

**Camera angles** are Behind, Close, Cinema, Side and High. Press C, Y on a gamepad or the camera button to change, or choose one on the pause screen. Cinema stays low behind your player's shoulder, turns towards the hoop or the ball by itself, and blurs whatever is far from him. It doesn't sway or lean if your system asks for reduced motion.

**Controls**, on the main menu and the pause screen, lists every move for a keyboard, a gamepad or a touch screen. The buttons are:

| | Keyboard | Gamepad |
| --- | --- | --- |
| Run, sprint | W A S D or the arrow keys, Shift | Left stick, RT or RB |
| Shoot; jump on defense | Space or J | X |
| Pass; switch player on defense | E or K | A |
| Dribble move; steal on defense | Q or L | B |
| Call for a screen; post up near the basket; choose how to cover screens on defense | F or I | LB |
| Call a play | R or U | LT |
| Turn the camera, change its angle | Drag with the mouse, C | Right stick, Y |
| Timeout | T | View or Back |
| Pause | Esc or P | Menu or Start |

In the menus and in league mode, move with the left stick or the D-pad. A chooses, B goes back, LB and RB change the page, and the right stick scrolls. A drop-down list is changed in place: press A, move up or down, and press A again, or B to leave it as it was.

On a touch screen, drag on the left to run and on the right to turn the camera, and tap a teammate to pass to him. The buttons say what they would do at that moment.

**With the ball**, hold Shoot to rise and let go at the top. A quick tap is a pump fake: a defender who falls for it jumps, and you can shoot, pass or drive past him. If you were already dribbling when you faked, that dribble is used up and you can only shoot or pass. Press Pass at any time before the ball leaves your hand to turn a shot or a layup into a pass.

**How a jump shot looks** depends on the moment, and the release is always the same. Shoot on the run and he pulls up with a heel kicked behind him; shoot while moving across the floor and he drifts that way with his legs apart. Pull the stick away from the hoop for a fadeaway, or push it at a man in your way to lean into him. With a hand right in his face he takes the ball back over his head, and a man whose shot is one quick motion hardly leaves the floor when he catches the ball far out. Leaning in and fading are a little harder to make, but a defender bothers them less. Players also differ from each other: how high and how far back they take the ball, how far the body is turned, what the legs do in the air, and how the hands follow through.

**Off the dribble**, the Move button does what the moment allows. On its own it is a crossover. Pull the stick away from the hoop for a stepback, run straight at the hoop for a hesitation, and press twice for a spin. A player who handles the ball well has more. Standing still with a man on him, he puts it between his legs and goes the way you push by the time it is through. Pushing to the side the ball is already on, he fakes the crossover and keeps it (in and out), or at a walk crosses over and straight back. Sprinting to the other side, he goes behind his back, and the best, with a man on them, push the ball out ahead and snatch it across with the other hand. The double crossover and the push and pull fool a defender more often than a plain crossover but take twice as long; the ball is harder to steal between the legs or on an in and out. The computer picks from the same moves.

**On the way to the hoop**, how a player lays it in depends on the moment: a finger roll or a long stretch when the way is clear, a scoop or a double clutch round a man who could block it, a reverse when he comes from the side, and a power layup off both feet when he is already underneath.

**Dunks** depend on the moment too. With somebody at the rim he goes over the top with a knee up, swings the ball round from the side or keeps it simple. With a little room he brings it from behind his head. In the open come the windmills, reverses, 360s and a long glide with his legs apart, though some of those need a good jump. From a standstill he goes up with two hands, or with one or in reverse if he jumps well enough. An alley-oop can be a tomahawk or a reverse, and a putback a tomahawk. Hold Shoot to hang on the rim: he may tuck his heels up, swing his legs, throw one up or arch his back.

**Close to the basket** with a defender on you, the Screen button (F, or the left bumper) turns into Post up. Your player turns his back and leans on his man: push toward the hoop to back him down, which a big player does to a small one far more easily than the other way round. From there Shoot is a hook shot, or a turnaround if you pull the stick away from the hoop, off one foot if he shoots well enough; Move is a drop step past him, to the side you push; and a tap of Shoot is a fake, with a second press to step through if he jumps. Press Post up again, or sprint, to get out of it. The computer throws the ball in to its big men when they have the better of their defender, and may send a second man at whoever is posting up, which leaves somebody open.

**When a teammate misses**, press Shoot to jump for the rebound. Let go and your player brings the ball down; keep holding and, if he gets a hand on it near the rim, he tips it back up. If he can dunk, is close with nobody in his way, and you press just as the ball comes off the rim, he goes up and dunks it. The computer's players do all of this too.

**The jump ball** starts every game, and any overtime. You play the man who jumps: press Shoot as the ball comes down, so that he is at the top of his jump when it gets to him. Height helps, but good timing beats it. If you don't press anything he jumps by himself, a little late.

**Quarters** end when the clock says so, or when a shot already on its way comes down. The scoreboard shows the time left in the quarter. The team that starts with the ball also starts the last quarter, and the other team starts the two between. A one-minute game has two halves. If the score is level at the end, overtime lasts a minute.

**On offense** the computer’s teams spread the floor, with men on the wings and in one corner or both, and line up either way round from one trip to the next. When somebody drives and the way is shut, he looks for an open man outside or pulls up for a shot from mid-range if he is good at it. An open three straight from a pass is what they like best. A guarded one off the dribble is for when the clock runs down.

**Near the end** the computer plays the score and the clock. It runs the clock down when it leads, holds for the last shot when it is close, looks for threes when only a three will do, and fouls on purpose when it can't afford to wait. From the second foul of that last stretch, every foul means free throws. It also holds for the last shot of the other quarters.

**Timeouts** stop the clock, let everybody catch his breath and give you time to change things. Press T, View or Back on a gamepad, or go through Coaching on the pause screen. You need the ball, or a stoppage. Each team has one in a one-minute game, two in three minutes, three in five and seven in 48; overtime brings new ones. The marks under the score show how many are left. Near the end of the game, a timeout in your own half moves the ball up into the front court.

**Coaching** is open at any time, from the pause screen or in a timeout:

- **Pace**: push the ball, or slow down and wait for a better shot.
- **Defense**: pressure the ball all over the floor, protect the paint, play a 2-3 zone, or double their most dangerous player. Each leaves something else open.
  - In the *2-3 zone* two men guard the front and three the baseline. Everybody covers an area that moves with the ball instead of following a man, and the ring on the floor shows where your player should be. It keeps teams away from the basket and gives up more threes, so it suits opponents who can't shoot. Screens and match-ups don't count while you play it.
  - Against a zone, teammates you don't control stand in its gaps: around the arc, at the free-throw line and along the baseline.
- **Screens**: what your team does when the man with the ball gets a screen. The Screen button changes it during play while the other team has the ball.
  - *Drop back*: the big man stays near the basket. It shuts the way to the basket better than anything else, and leaves the most room for whoever set the screen.
  - *Switch*: the two defenders trade men. Nobody is left open at first, but a guard often ends up on a big man. If your own player is one of the two, the game tells you whom you have now.
  - *Hedge*: the big man jumps out at the ball until his teammate has caught up. The man with the ball gets the least room, but there is less in the way if he gets past.
  - *Our style*: the players decide each time, and never trade your own man.
- **Match-ups**: who guards each opponent, and how closely. *Tight* takes away his shot and makes him easier to drive past, and that defender helps less. *Give room* does the opposite, so it suits somebody who can't shoot. How closely doesn't change how you move your own player. Orders about somebody who sits down wait until he comes back.
- **Next play**: opens the playbook, with a drawing of each play. Choose one, and whom it is for, or leave that to your team. Without a play, the man you choose gets the ball and a teammate comes to screen for him. It lasts for one trip down the floor.

The computer's coach does the same. He stops the game after eight points in a row against his team and to set up a late shot, and at breaks he may send two men at you if you are doing most of the scoring, though not on Rookie. Except on Rookie he also puts a better defender on whoever is hurting his team, guards a shooter tight, and gives room to those who can't shoot. If hardly any of the five on the floor can, or their threes haven't been falling, he may go to the zone, and the game tells you when he does.

**Shot chart** in the pause menu, and after the game, shows where every shot was taken, with a dot for a basket and a cross for a miss. Choose a team, or one player.

**Set plays** can be called during play too. Press Play (R, the left trigger or the button on a touch screen) for the one you ran last, and again for the next one. It starts a moment later, once you have the ball in front of the defense. A yellow ring shows where to take the ball, the line above your player says what to do, and Pass finds the man the play is for. Press Play again to call it off, or just do something else. There are six:

| Play | What happens |
| --- | --- |
| Pick and pop | A big man who can shoot screens for the ball, then steps out for a three |
| Off a screen | A shooter runs off a screen near the basket and out to the wing |
| Give and go | You throw it in to a big man, cut past him, and get it back at the rim |
| Post up | Your strongest scorer gets the ball with his back to the basket |
| Back-door lob | A screen behind his man sends a high jumper to the rim for an alley-oop |
| Beat the zone | The ball goes to the wing and into the middle, then out to whoever a zone left alone |

The man guarding the screener may see a play coming and leave his own man to stop it, so look for the one he left. Clever defenders do that more often, and everybody does if you keep calling the same play. The computer's teams run these plays too, the ones that suit their players and some coaches more than others.

While you are on defense, the ring on the floor shows the man you are guarding.

**Rules** the referees call: fouls, including offensive fouls for running over a defender who was standing there, goaltending, out of bounds, the 24-second clock, eight seconds to cross half-way, going back over it, five seconds to throw in, three seconds in the lane, and flagrant and technical fouls.

**Goaltending** is touching a shot above the ring while it is on its way down to the basket. If a defender does it, the basket counts. If a teammate of the shooter does, it doesn't, and the other team gets the ball. Once the ball has hit the rim anybody may go for it. Your man touches whatever he jumps into, so don't go up late under a shot. Computer players get it wrong too, now and then.

**Three seconds** is as long as anybody may stand in the painted lane while the ball is in that half. On offense it costs you the ball. A shot starts the count again, and the man with the ball is let off while he is on his way to the basket. On defense it is a technical foul, unless you are within reach of somebody you could be guarding or the ball is in the lane too. The game tells you when it is time to get out.

**Flagrant fouls** are hard hits on a man going to the basket, so jumping into him at full speed is a risk. He shoots his free throws and his team keeps the ball. The worst ones, or a second one in the same game, get a player sent off.

**Technical fouls** give the other team one shot, taken by its best shooter, and then play goes on from where it was. Hang on the rim for too long after a dunk with nobody under you and you get one. Computer players now and then get one for arguing. The second one gets a player sent off, but three seconds on defense doesn't count towards that.

**Badges** are things a player does better than his ratings say. There are eight, and nobody has more than three:

| Badge | What it does |
| --- | --- |
| Deadeye | Shoots threes from deeper, and a hand in his face bothers him less |
| Shot maker | Hits two-point jump shots with a man on him |
| Acrobat | Finishes layups and floaters in traffic |
| Ankle breaker | Defenders fall for his dribble moves more often |
| Needle threader | His passes are hard to pick off |
| Pickpocket | Takes the ball off dribblers and out of passing lanes |
| Rim wall | Blocks more of the shots he goes up for |
| Glass cleaner | Gets his hands on rebounds others can't reach |

They work for the player you control too. **Leanings** are what a player likes to do when the computer plays him: take threes, attack the rim, post up, or make his own shot with stepbacks and fadeaways. Two players with the same ratings can lean different ways. Both are on a player's card in the menus and in league mode, where a prospect has to be watched twice before you know them. They follow from his ratings, so he can earn a badge as he improves and lose it as he fades. You can also set what a player likes to do yourself, under Tendencies in the player editor or in a league file, and then it stays that way. In a simulated league game only the liking for threes counts.

**Hot and cold hands**: a player who keeps hitting shoots jump shots a little better, up to 8%, and one who keeps missing a little worse, up to 5%. A miss cools a hot player, a basket ends a cold spell, and both fade with time. The game says when somebody is heating up, and the name over your energy bar shows when your player is hot or cold.

## Editing teams and players

Press **Edit** on the main menu, or **Edit team and roster** on a club's page.

- **A team**: its city, nickname, short name, colors, logo, uniforms, court, arena, coach, crowd signs, and what it still owes players it has waived, for league mode. A logo can be your own picture, one of the emblems in the game, or the team's letters.
- **The league**: its name, its conferences and divisions, and which teams play in them.

- **Players between clubs**: trade one for another, move him to a club, release him, or sign a free agent. A club has 8 to 15 players. The first five start; **Swap places** changes the order.
- **A player**: his name, number, position, style, shooting hand, height, weight, build, ratings, face, skin tone, hair and what he wears. His overall rating follows from the rest. You can also set his age, potential, seasons played and contract for league mode.
- **New players**: **Create a player** makes one up for you to change.
- **Import and export**: a league file holds teams, players and logos, one team or all thirty. You see what a file would change before it does. [docs/league-files.md](docs/league-files.md) describes the format, so you can make your own.
- **Taking it back**: undo the edits to one team or player, delete somebody you created, or reset the teams, the rosters or both.

Single games, practice and every league you start from then on use these teams and players. A league already under way shows the new names, colors and logos but keeps its players, and new divisions begin with its next season. Edits and logos are saved in the browser.

The game comes with made-up teams only. Real teams, players and logos aren't part of this repository and shouldn't be added to it: keep them in a league file of your own.

## League mode

Press **League** on the main menu to take over one of the thirty clubs and run it from year to year. You can play your own games on the floor or simulate them. Everybody else's are simulated.

- **A year** has a training camp with preseason games, an 82-game season with a trade deadline, a cup and an All-Star weekend, a play-in and playoffs, awards, a draft with a lottery, contract options and three weeks of free agency.
- **The League Cup** is played inside the season: six groups of five on Friday nights in the autumn, then quarterfinals, semifinals and a final in December. Every game but the final also counts in the standings.
- **All-Star weekend** has the Rising Stars, a three-point contest, a dunk contest and the All-Star game, which are simulated. Injured All-Stars are replaced. Through the season there are players of the week and players, rookies and coaches of the month.
- **Money** follows a simplified version of the NBA's rules: a soft cap, luxury tax, two aprons, Bird rights, the mid-level and other exceptions, maximum and minimum salaries, restricted free agents, waivers and salary matching in trades.
- **Trades** can be between two clubs or three. A first-round pick can be protected (top 4, top 8 or the lottery) or offered as a right to swap, cash can go into a deal, and in free agency a club can sign its own free agent and trade him. Clubs look at which positions they need, trade up and down on draft night, and bring you offers of their own. If two clubs can’t agree or the rules stop them, the trade desk can look for a third.
- **Statistics** go beyond averages: true shooting, usage, efficiency ratings, and every club’s offense and defense per 100 possessions with its place in the league. Every game has a box score until the next training camp, so each player has a game log. Records are kept for single games, playoff games, seasons and careers, for the league and for each club.
- **Shot charts** show where every player and club shoots from, area by area, in orange where he does better than the league and blue where he does worse. A player’s is on his page. Those of the clubs, with the shots they allow, are under League, Statistics. Your own games, playoff games and the cup final also show every single shot under the box score.
- **The books** keep box scores, awards, champions, career totals and a Hall of Fame.
- **Your job**: the roster, starters and minutes, playing style, coaches and staff, contracts, trades, scouting, training and injuries. The owner sets a goal each year and can let you go.
- **Coaches and staff**: a head coach, an assistant, a trainer and a head scout. The head coach helps at both ends of the floor, brings a playing style, and affects morale and how fast players improve. The assistant improves players, the trainer keeps them fit, and the scout sets how many scouting trips you get and how far to trust the reports. The owner gives you a staff budget. Anybody you let go is paid until the contract ends or another club hires them. Other clubs hire and fire too.
- **Development**: ratings move every four weeks during the season as well as in the summer. Young players improve faster with minutes, good teachers, hard work and an older leader who plays near their position. Roster > Development shows who is rising or slipping.
- **Personality and chemistry**: players can be loyal, follow the money, lead, sulk over a small role and so on. Chemistry grows with time together, leaders and happy players, and is worth a few wins either way. You can promise a player a starting place, twenty minutes a night or that he will stay. Kept promises build trust, and broken ones cost you.
- **Games you play** may be 3 to 48 minutes long. A short game counts as a full one: the winner stands, and the league works out a 48-minute score and box score that lean on what happened on the floor. A 48-minute game is entered as it was. Pause to simulate the rest.

Leagues are saved in the browser (IndexedDB) after everything you do. Settings can export one to a file.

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
  audio.js            Synthesised sound
  shaders.js          Shared GLSL
  assets.js, dom.js, math.js   Loading, page helpers and shared maths
  game/               Rules, ball physics and AI; clubs, rosters, league files, and players' weights, builds and shoes
  animation/          Body, face, dunk and cloth motion (plain maths, no three.js)
  characters/         Player and coach meshes, what men on the bench wear, and uniforms for referees and staff
  venue/              Arena, baskets, bench chairs, the scorer's table, stairs and tunnels, what lies about beside the court, practice gym and courtside fans
  art/                Canvas-painted logos, uniforms, courts and sponsors
assets/
  data/               Motion clips, player geometry and face shapes
  textures/           Shared body, shoe and floor textures
  heads/              Player head textures, named by head id; heads/close/ has each face at full resolution, with its bumps and shine
  coaches/<model>/    One folder per coach model; coaches/heads/ has alternative heads
  crowd/              Fan meshes and crowd images
test/                 Tests for the game logic; see below
docs/league-files.md  The format of league files
scripts/build.js      Packs the game into one page, dist/index.html
scripts/import-motion.js, scripts/motion/   Turn motion capture into clips; see "Adding a move"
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
- `PadMenu` in `src/app/padmenu.js` takes a gamepad round every menu, by looking at where the buttons are on the page. A new screen works without doing anything, as long as it uses real buttons and lists and marks the one that leaves it with `data-back`.
- `App` in `src/app/app.js` owns the game being shown and the parts that show it, and `step()` runs one frame. `reactions.js` turns the game's events into sounds, captions and replays.

- `Picture` in `src/render/picture.js` draws a frame, and `quality.js` says at what size. With Ultra on, `steady.js` shifts the camera a fraction of a pixel each frame and blends the result into the last picture. To find where each thing was, it needs to know how far it has moved: `motion.js` works that out for the players, hair, coaches, benches and ball, and the camera's own movement covers the rest. Anything new that moves by itself and isn't added there will look a little softer. `smear.js` uses the same movement for motion blur.
- `gloss.js` draws the floor's reflection a second time, spread out as lacquer spreads whatever is far above it. The floor blends from the sharp one to that by distance, so shoes stay crisp and the lamps in the roof become long streaks. `shade.js` darkens where men stand close or an arm lies against a chest, from the depths of the finished picture; phones and the lower quality levels go without.
- `Franchise` in `src/league/franchise.js` holds a league and moves it through the year. All of its state is plain data in `L.s`, which is what gets saved. The parts (`contracts`, `market`, `trades`, `medical` and so on) hold the rules of one area each, and like `src/game/`, nothing there touches the page. Money is in thousands of dollars.
- A trade is plain data too: the clubs, what each one sends, and, where needed, where each thing goes, the terms on picks, cash and new contracts. `src/league/trades.js` says whether it is legal and what each club thinks of it. `src/league/picks.js` keeps track of picks that are owed or can be swapped, and settles them after the lottery.
- `Chart` in `src/game/chart.js` counts every shot and where it was taken from, and `src/game/areas.js` says which area that is. Simulated games only know whether a shot was at the rim, from mid-range or a three, so `src/league/charts.js` gives each a place that suits it and the player. It rolls its own dice, so that charts change nothing else in a league. `src/app/shotview.js` draws them.
- `src/league/stats.js` turns box scores into club totals, advanced figures and game logs. Each player’s season line also counts what his side did while he was on, so usage and the like stay right when he is traded. `src/league/records.js` keeps the records.
- `Staff` in `src/league/staff.js` measures everybody who works for a club against the league's average, so coaches and staff move clubs up and down but leave scores, injuries and growth across the league as they were. `DO` holds what each skill is worth.
- `Training` in `src/league/training.js` brings part of each year's growth or decline during the season, and `People.grow` brings the rest in the summer. If you give more to one, take it from the other. `Locker` in `src/league/locker.js` holds character, chemistry and promises. Character isn't saved: it is worked out from a player's number.
- `src/league/founders.js` levels the clubs' rosters for a new league so that each position has as many good men as the next, then puts the user's edits on top. Exhibition games use the rosters in `src/game/league.js` with those edits.
- `rosters` in `src/game/rosters.js` changes the men and clubs in `TEAMS` in place and saves only what differs from the way they came. A player's body, skin, shoes, badges and leanings are worked out from his name, so a renamed man keeps the old one for that in `look.who`. Leanings the user has set are in `lean`. `Editor` in `src/app/editor.js` draws the screens, with the building blocks in `src/office/parts.js`.
- `clubs` in `src/game/clubs.js` does the same for the clubs and the league's names, and `src/app/clubeditor.js` draws those screens. Each change raises the club's `rev`, which tells whatever keeps pictures of it to make them again. Load the clubs before the rosters, because players wear their club's colors.
- `src/game/leaguefile.js` turns the league into a file and back, without a page. `read()` changes nothing: it returns a plan with notes on what was left out or made up, and `apply()` carries it out. `src/app/transfer.js` picks the files, finds the logos and shows the plan. Players from a file are made-up players to `rosters`; the ones they replace are set aside in `rosters.cut` until a reset.
- A club's `logo` is only the id of a picture. The pictures are in a database of their own in the browser (`src/app/logostore.js`) and, while the game runs, in `pictures` in `src/art/logos.js`.
- A league keeps its own list of who plays in which division in `L.s.map`, so use `L.clubs`, not `TEAMS`, for a club's `conf` and `div` in `src/league/` and `src/office/`.
- Several players can share a head, but not its skin. `src/characters/complexion.js` works out each man's pores, lines, pits and scars from his name, and his beard, eyebrows, freckles and moles too. `src/render/skinpress.js` presses the first into the head's bump texture and paints the others on its close-up when he is dressed. Phones skip this and use one plain bump texture for everybody.
- A head with pictures in `assets/heads/close/` also has finer skin, eyes and a softer hairline (`uFine` in the shaders). Phones don't load those pictures, so they keep the plainer look.
- Short hair (`fade` and `crop`) is the hair in the photograph of the head, with thin shells over it for an outline (`src/characters/hair.js`). `INKED` in the shaders finds it by how dark it is and gives it another color if the player's differs. Longer cuts cover the photograph with hair of their own. How many players wear them is set by `LONG` in `src/game/league.js`.
- In a close-up, `Stage.view` turns on a soft lamp by the camera (`uFace`), and `Lights.focus` draws the shadows finer over a smaller area.
- `src/characters/bearing.js` gives each man a face of his own at rest, from his name: one of the looks in `LOOKS` (easy, stern, sleepy and so on), a little uneven from left to right, with his own width of mouth and fullness of lips. It is built into the shape of his head. `src/animation/face.js` moves it from there: small habits while play is quiet, and his own way of celebrating.
- `src/characters/fit.js` puts right, once at loading, what is wrong with the shared player mesh: it lays the shoulder straps on the skin, evens out the armholes, closes the gaps in the neck and the face and matches the neck to the head. `src/characters/headband.js` shapes a headband round each man's own head.
- All players are one mesh. `src/game/physique.js` works out each man's girths from his height, weight and body fat, then his frame from his name: sloping or square shoulders, a tapered or nearly straight trunk, high or low calves, more muscle above or below the hips. `src/characters/flesh.js` holds those shapes and moves the mesh's points. `test/proportions.test.js` measures the finished bodies in centimetres, arms and trunks above all; if you change how bodies are worked out, raise `BODIES` so that saved leagues get the new ones. Whatever his frame, his body still adds up to his listed weight, and the skeleton stays the same, so a game plays out the same.
- `src/characters/waist.js` fits the top of the shorts to the shirt when the mesh is loaded, and makes the two move together there, so the shirt stays tucked in on every build.
- `src/render/sideline.js` seats everybody who isn't on the floor on the two benches, with two assistant coaches and three trainers a side. A phone draws light figures from the crowd in place of the trainers. `animation/reserve.js` decides how each of them sits and what he does when something happens in the game, and `animation/sitting.js` bends his body to it. The benches only watch: they have their own dice, so a game plays out the same with or without them.
- `src/animation/errand.js` takes a man from one place to sit to another. `bench.due` in `src/game/bench.js` says who the coach means to bring on at the next stoppage; he walks over, sits on the floor in front of the scorer's table and gets up at the whistle, and the man he replaces walks back to his chair. The change itself happens at the cut. The coach rests a starter once he has been on for about a sixth of the game and at least 80 seconds, or sooner if he is exhausted, and brings the starters back to finish it; the numbers are at the top of `src/game/bench.js`. After a dunk or a three, men with a towel round their neck swing it over their heads. `animation/towel.js` is the cloth and `render/towels.js` draws it. The photographers' flashes at a dunk are in `animation/press.js`, and stay off for anybody who has asked for less movement.
- `src/animation/referees.js` decides where the three referees stand, when they run, which signals they give and who holds the ball while play is stopped. `animation/upright.js` turns that into a pose and `src/render/officials.js` draws them, with one of the staff standing by each bench. They only watch the game and have their own dice, so it plays out the same without them. `characters/uniform.js` makes their shirts and the staff's polos from one of the coach models.
- `src/animation/press.js` decides what the people at the ends of the floor do: photographers sitting behind the baseline, a man with a television camera in each corner away from the benches, and four people with mops who wipe the lanes during timeouts and breaks. `src/render/press.js` draws them and what they hold; those at one end share their bodies and clothes with those at the other. A phone has fewer photographers and no mops. They have their own dice too, but a loose ball comes back off the photographers (`PRESS` in `game/court.js`).
- `SPOTS` in `src/game/court.js` is where the five stand on offense. `Offense.spotFor` moves them around the ball, and the numbers at the top of `src/game/offense.js` set how choosy a man is. After changing any of them, look at where the shots come from (`G.chart.list`), over games of 20 minutes or more: in short ones, the last shots of the quarters drown out the rest.
- `ROW.x` in `src/game/court.js` is how far from the middle the benches, the scorer's table and the front seats begin. The chairs, coaches, boards, stands and staff all go by it, so change that one number to move them; only the lettering on the apron (`art/court.js`) is placed on its own. Loose balls come back from it, so record the replays again afterwards. `venue/clutter.js` makes what lies about: cases, cables, the ball rack and the kit bags.
- `src/venue/bowl.js` is the shape of the stands: the rings of seats, the lines the stairs run along and the two tunnels in the corners by the benches. `venue/stairs.js` builds the stairs, handrails, tunnels and their signs from it and says where the ushers stand, and `venue/arena.js` leaves those places free of seats. Every other stretch of the boards is a sponsor's, from the made-up companies in `src/art/sponsors.js`; each club has eight of them.
- `Office` in `src/office/office.js` draws the screens for a league and takes the user to the floor and back. `league/live.js` makes the two sides for a game and turns the result into a box score; `app/night.js` follows the game while it is played.
- `src/debug/` is the animation viewer. `takes.js` lists every animation and stages each one in a game with one man in it, by asking the game for the shot or move as a player would, so what you see is what the game does. A pose depends on the ones before it, so `viewer.js` plays a take through once when it is chosen, keeps every frame, and scrubs through those. Dunks, stances, tricks and clips are listed by themselves; `test/viewer.test.js` fails if a new entry in `moves.js` isn't.

The game rolls its own seeded dice (`G.rnd`), and gestures use a second set (`G.acting.r`). Adding, removing or reordering rolls changes every recorded replay. A league has its own dice (`L.dice`), saved with it.

### Adding a move

Every move with the ball, apart from dunks, is an entry in `src/animation/moves.js`: the clip it plays, its timing, when a player can use it, and what it does to the shot, the defender and the ball. The comments there explain each field. Dunks have their own table in `dunks.js`. They are drawn as key poses on a captured jump, so a new one needs no motion capture, and the newer ones were drawn from photographs. `free` says where the arm without the ball goes, `HANGS` what the legs do on the rim, and `chooseDunk`, `chooseLob` and `choosePutback` which one fits the moment. The body is turned to face the rim, or away from it, whichever way the captured man was facing. Layups other than the plain one are drawn the same way in `layups.js`, from photographs of real ones: a finger roll, one stretched out high, a scoop round a blocker, a reverse, a double clutch and a power layup off two feet. Each is a path for the ball and the shooting hand, one for the other hand, a turn, a lean and the legs, and `src/game/finishing.js` puts them on him. `test/layups.test.js` checks that no joint is forced, that the hand stays on the ball and that nothing goes through the rim. Jump shots are drawn on top of the captured one in `jumpers.js`, again from photographs: a pull-up, a drift to the side, a leaner, a fadeaway off one foot, a shot from behind the head and a quick one. The same file has what differs from player to player, which `league.js` hands out: what his legs do in the air and how he follows through. `test/jumpers.test.js` checks them. Dribble moves without a clip are drawn in `handles.js`: between the legs, in and out, the double crossover, push and pull, and a hesitation with the ball hung high. Each says which hand touches the ball where and when, when it meets the floor in between, how low he gets and where his feet go. `src/game/dribble.js` works out the rest, and won't let a hand reach further for the ball than the arm goes. `test/handles.test.js` checks his joints, his hands and that the ball stays clear of his legs. Alley-oops are thrown from `src/game/lobs.js`, tip-ins and putback dunks are in `putbacks.js`, post play is in `post.js`, and pump fakes, which reuse the start of the jump shot, are in `fakes.js`.

Ways of standing about are in `src/animation/idles.js`: arms folded in several ways, hands behind the back or on the hips, a nod along to the music, and tricks with the ball such as spinning it on a finger. They are drawn too, by saying where on his body each hand goes, so a new one is an entry in `STANDS` or `TRICKS`. `acting.js` says when somebody does one in a game, and `intro.js` picks them for the introductions.

`src/animation/joints.js` holds what elbows, wrists, shoulders and knees can do. Whatever a pose asks for, the rig stops at those limits: an elbow moves to where the shoulder allows it, a hand that can't turn far enough slides round the ball, and a knee only bends along its own hinge. `test/joints.test.js` checks every dunk, layup and jump shot, and a stretch of a game.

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

Then add the id to `LATER` in `src/game/league.js`, to `BALD` if it has no painted hair, and to `DARK_EYES` in `src/characters/players.js` if a light face should never get light eyes. If it comes with a beard, add it to `FULL` or `ROUND_MOUTH` in `src/characters/complexion.js`, so that a second one isn't painted on top. A longer list gives some players another face.

## Tests

The simulation runs without a browser, so the tests need only Node 22 or later. There is nothing to install.

```sh
npm test                      # everything, in about two minutes
npm run test:coverage         # the same, with a coverage table
npm run test:update-replays   # record the replays again
```

- `test/game/` covers the rules, physics, controls and AI in `src/game/`, one file per area. `test/league/` covers league mode, up to several whole years at a time. `test/app/`, `test/broadcast/`, `test/camera/` and `test/render/` cover the parts of the program that don't draw. Those that need a page or three.js get stand-ins from `test/page.js`, and `test/app/screens.js` adds what it takes to press the editor's buttons and fill in its forms.
- `test/replay.test.js` plays whole games from fixed seeds, checks the rules after every step and compares the result with `test/fixtures/replays.json`. A refactor should leave the recordings alone, and so should a change to how players move their bodies: the recordings have the score, the clock, the box score, where everybody is and who has the ball, but no poses. Poses are checked by tests of their own, such as `test/feet.test.js`, `test/body.test.js` and `test/joints.test.js`. If you meant to change how the game plays, record them again and check the diff.
- Tests marked `todo` describe known bugs. They are reported but don't fail the run.

## Builds and releases

`npm run build` packs the styles, code and assets into a single `dist/index.html`. It runs when opened straight from disk, and can also go on any static file server.

GitHub Actions runs the tests and the build on every pull request. Merging a pull request into `main` runs them again on the merged commit, then publishes a GitHub release with the build attached as a zip. Closing one without merging releases nothing.

Each release adds one to the patch number of the last. To start a new minor or major version, raise `version` in `package.json` in the pull request.

## Licence

Code is under the [MIT License](LICENSE). Third-party material is listed in [credits.txt](credits.txt).
