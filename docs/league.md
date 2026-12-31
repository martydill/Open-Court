# League mode, clubs and rosters

Notes for changes to `src/league/`, `src/office/`, and the clubs, rosters and league files in `src/game/`. The format of the files is in [league-files.md](league-files.md). Start with [AGENTS.md](../AGENTS.md).

## League selection

`src/mode.js` reads the URL once, before the shared roster and its dependents initialize. Switching modes starts a fresh page. The original storage keys belong to the men’s game. The women’s game has its own roster, club, matchup and game option keys and its own IndexedDB databases.

`src/game/women.js` supplies the markets, palettes, names and scan pools. Use the active team count for rankings, pick ownership and draft order. The 15-team schedule draws a ring of teams. Every pair meets three times, plus a fourth game for neighbours. Each club hosts 22 games. The Cup has three groups of five. Playoff series use rounds 1, 3 and 4 so that round 4 always means the finals. Run `node --test test/game/women.test.js` to exercise a season through the draft and summer.

## League mode

Dunking ranges from 25 to 99. A 25 means the player cannot dunk. Older rosters and franchise saves use a flag. `migrateDunk` converts it once, giving dunkers a weighted average of Jumping (65%) and Finishing (35%).

- `Career` in `src/league/career.js` is a player's career: a league with `L.s.me`, in which the user is one man and runs no club. `L.boss` is the club the user runs, and -1 in a career, so whatever asks whether the user decides something goes by `L.boss`; `L.s.user` is only the club whose games he follows. A free agent's `tid` is -1 too, so check that first. The file has the coach's trust, points for ratings, offers and the end, and `franchise.js` calls it at each turn of the year. It rolls dice only in a career, so that ordinary leagues stay as they were. `fair` there is what a man of a given rating usually does in a game, and was measured; `test/league/career.test.js` checks it. `src/office/career.js` draws its screens.
- A trade is plain data too: the clubs, what each one sends, and, where needed, where each thing goes, the terms on picks, cash and new contracts. `src/league/trades.js` says whether it is legal and what each club thinks of it. `src/league/picks.js` keeps track of picks that are owed or can be swapped, and settles them after the lottery.
- `src/league/stats.js` turns box scores into club totals, advanced figures and game logs. Each player’s season line also counts what his side did while he was on, so usage and the like stay right when he is traded. `src/league/records.js` keeps the records.
- `Staff` in `src/league/staff.js` measures everybody who works for a club against the league's average, so coaches and staff move clubs up and down but leave scores, injuries and growth across the league as they were. `DO` holds what each skill is worth.
- `Training` in `src/league/training.js` brings part of each year's growth or decline during the season, and `People.grow` brings the rest in the summer. If you give more to one, take it from the other. `Locker` in `src/league/locker.js` holds character, chemistry and promises. Character isn't saved: it is worked out from a player's number.
- `src/league/founders.js` levels the clubs' rosters for a new league so that each position has as many good men as the next, then puts the user's edits on top. Exhibition games use the rosters in `src/game/league.js` with those edits.
- A league keeps its own list of who plays in which division in `L.s.map`, so use `L.clubs`, not `TEAMS`, for a club's `conf` and `div` in `src/league/` and `src/office/`.
- `Office` in `src/office/office.js` draws the screens for a league and takes the user to the floor and back. `league/live.js` makes the two sides for a game and turns the result into a box score; `app/night.js` follows the game while it is played.
- **All players** in `src/office/players.js` uses `L.people.all` for a league or career, and the current rosters and free agents for Edit. Draft prospects have only a scouting range. Sorting and filtering use the upper end of that range, as on the draft board. Individual ratings stay hidden so the order cannot give them away. `test/app/players.test.js` checks the list and its sorting.

## Editing clubs and rosters

- `recast` sets the starting hair and skin tint for Simon Lucero and Tobin Ashby on head `k19` after the usual head selection. These are editable roster values. The sculpt and facial hair follow the original name and head as described in [characters.md](characters.md).

- `rosters` in `src/game/rosters.js` changes the men and clubs in `TEAMS` in place and saves only what differs from the way they came. A player's body, skin, shoes, badges and leanings are worked out from his name, so a renamed man keeps the old one for that in `look.who`. Leanings the user has set are in `lean`. `Editor` in `src/app/editor.js` draws the screens, with the building blocks in `src/office/parts.js`.
- `clubs` in `src/game/clubs.js` does the same for the clubs and the league's names, and `src/app/clubeditor.js` draws those screens. Each change raises the club's `rev`, which tells whatever keeps pictures of it to make them again. Load the clubs before the rosters, because players wear their club's colors.
- `src/game/leaguefile.js` turns the league into a file and back, without a page. `read()` changes nothing: it returns a plan with notes on what was left out or made up, and `apply()` carries it out. `src/app/transfer.js` picks the files, finds the logos and shows the plan. Players from a file are made-up players to `rosters`; the ones they replace are set aside in `rosters.cut` until a reset.
- A club's `logo` is only the id of a picture. The pictures are in a database of their own in the browser (`src/app/logostore.js`) and, while the game runs, in `pictures` in `src/art/logos.js`.
