# League files

A league file is a JSON text file with teams, players and logos. **Edit > Import** on the main menu reads one, and **Edit > Export** writes one. Use them to share a league you made, or to bring in one that somebody else made.

The easiest way to start is to export the league, change the file and import it again.

The game comes with made-up teams, and nothing in this repository describes real ones. What you import stays in your browser. If you make a file with real teams, players or logos, it's up to you to have the right to use and share them, so please don't add such files to this repository.

## A short example

```json
{
  "format": "open-court-league",
  "version": 1,
  "name": "Northern Lights League",
  "teams": [
    {
      "city": "Halifax",
      "nickname": "Schooners",
      "abbreviation": "HAL",
      "conference": "East",
      "division": "Maritime",
      "colors": ["#123c69", "#f2c14e", "#ffffff"],
      "logo": "schooners.png",
      "arena": { "name": "Harbour Gardens" },
      "coach": { "name": "Mora Quill", "style": "Pace and space" },
      "players": [
        { "name": "Alo Ravel", "number": 7, "position": "PG", "height": "6'3\"", "weight": 195, "age": 24, "overall": 84 },
        { "name": "Bix Tarn", "number": 21, "position": "F-C", "height": "208 cm", "weight": "110 kg", "ratings": { "rebounding": 90, "threePoint": 35 } }
      ]
    }
  ]
}
```

Only `format` and `version` are required. The game keeps or makes up whatever a file leaves out. It leaves out what it can't use, and lists that before you confirm the import.

## Logos

`logo` can be any of these:

- **The name of a picture file**, such as `"schooners.png"`. Choose the pictures together with the league file when you import.
- **A web address** that begins with `https://`. The game says which sites the logos are on and asks before it gets them, since that shows those sites your internet address. It only works if the site lets other pages use its pictures. If it doesn't, save the picture and use its file name.
- **The picture itself**, as a `data:image/...` address. Exports use this, so one file has everything.

A picture without a `logo` line to go with it is matched by its file name: the nickname, the short name, or the city and nickname, as in `halifax-schooners-logo.png`. To add logos to teams that are already in the game, import only the pictures.

PNG, SVG, WebP, JPEG and GIF work in every browser. Pictures over 512 pixels are made smaller. Transparent backgrounds look best. A team without a logo gets its short name in a ring.

## The league

| Field | What it is |
|---|---|
| `format`, `version` | Always `"open-court-league"` and `1`. Older files say `"loose-ball-league"`, which still works |
| `name` | The league's name |
| `conferences` | Two of `{ "name": "East", "divisions": ["A", "B", "C"] }`. Without it, the names come from the teams |
| `teams` | Up to 30. The league always has 30, so fewer teams replace only some of those in the game |
| `freeAgents` | Players without a team |

A team replaces the one in the game with the same nickname, city or short name, in that order. A new team takes the place of the team you were looking at, then any place that is left.

There are always two conferences of three divisions with five teams each. If a file puts more than five in a division, the rest go where there is room.

## A team

| Field | What it is |
|---|---|
| `city`, `nickname`, `abbreviation` | The names. The abbreviation has up to 4 letters |
| `conference`, `division` | Where it plays |
| `colors` | Up to three, as `#rrggbb`, with the main color first. Uniforms, floor and seats follow from them |
| `logo` | See above |
| `emblem` | Without a logo: `"letters"`, or the nickname of a team that comes with the game, to use its emblem |
| `slogans` | Two short texts for the signs around the court |
| `arena` | `name`, `shape`, `roof`, `scoreboard`, and the colors `seats` and `light` |
| `court` | `wood`, `pattern`, and the colors `paint` and `apron` |
| `uniform` | `cut`, `font`, and `home`, `away` and `alternate`, each with the colors `shirt`, `panels`, `trim`, `lettering` and `outline` |
| `coach` | `name`, `style`, `look` |
| `players` | 8 to 15, the five starters first. Extra players become free agents, and a short list is filled up. Without it, the team keeps the players it has |
| `waived` | Players the team has let go but still pays, such as `[{ "name": "Ode Farrow", "salaries": [9000000, 9000000, 4500000] }]`, with one salary for each season from the one the league begins in, up to 10. It counts on the payroll when a league begins. Without it, a team that gets new `players` owes nobody |

Words to choose from:

- **Arena shape**: `two`, `club`, `low`, `steep`
- **Roof**: `truss`, `timber`, `sails`, `fins`, `dome`, `grid`, `glass`, `halo`, `night`
- **Scoreboard**: `cube`, `drum`, `wide`, `ring`
- **Wood**: `maple`, `honey`, `pale`, `ash`, `walnut`
- **Floor pattern**: `plain`, `swell`, `rays`, `gusts`, `reeds`, `orbit`, `plates`, `thicket`, `routes`, `feathers`, `petals`, `sparks`, `shells`, `phases`, `wheels`, `palms`, `peaks`, `plaid`, `crystals`, `strata`, `pines`, `herd`, `grain`, `ripples`, `circuits`, `hammer`, `stingers`, `diamonds`, `dunes`, `compass`, `depths`
- **Uniform cut**: `panel`, `yoke`, `sash`, `fade`, `comet`, `chest`, `hoops`, `airmail`, `pin`, `split`, `flame`, `side`, `plaid`, `shard`, `bolt`, `diamond`
- **Font**: `Anton`, `Rye`, `Russo One`, `Righteous`, `Black Ops One`, `Graduate`, `Alfa Slab One`, `Bungee`
- **Coaching style**: `Run and gun`, `Pace and space`, `Grind it out`, `Full-court pressure`, `Motion offense`, `Inside out`, `Crash the glass`, `Attack the rim`, `Lockdown defense`, `Balanced`

## A player

| Field | What it is |
|---|---|
| `first` and `last`, or `name` | Names are cut after 20 letters each |
| `number` | 0 to 99. If two teammates have the same one, the later one gets the next free number |
| `position` | `PG`, `SG`, `SF`, `PF`, `C`, the full name, or a loose one like `G` or `F-C`, which his height decides |
| `height` | Inches, `6'7"`, `6-7` or `201 cm` |
| `weight` | Pounds, or `100 kg` |
| `build` | `Slight`, `Lean`, `Athletic`, `Strong`, `Stocky`, `Heavy`. Without it, the weight decides |
| `age`, `potential` | Used when a league begins. Age is 19 to 42 |
| `experience` | How many seasons he has played before this one. Used when a league begins, and it sets the least and the most he may earn |
| `contract` | See below. Used when a league begins |
| `shoots` | `"left"` or `"right"` |
| `style` | How he plays. Each position has its own styles, as in the player editor |
| `overall` | 30 to 99. Ratings that aren't given are moved up or down until his overall is right |
| `ratings` | `threePoint`, `midRange`, `finishing`, `dunking`, `freeThrows`, `ballHandling`, `basketballIQ`, `defense`, `blocking`, `rebounding`, `jumping`, `speed`, `endurance`: 25 to 99 each |
| `tendencies` | `threes`, `drives`, `postUps`, `stepBacks`: what he likes to do when the computer plays him, from 0 to 100. 50 is usual. Those that aren't given follow from his ratings and his name |
| `dunks` | Older files only. If `ratings.dunking` is missing, `false` gives 25 and `true` uses jumping and finishing. |
| `look` | See below |
| `body`, `shot` | Fine details of his build and shooting form. Export a player to see them |

`contract` has `salaries`, one for each season he has left, starting with the one the league begins in. They are in dollars, and a number under 1000 is in millions. A contract can have up to 6 seasons:

```json
"contract": { "salaries": [21500000, 23200000, 24900000], "option": "player" }
```

`option` is `"player"` or `"team"` if one of them can end it early. It covers the last season, or more of them with `optionYears`. `"rookie": true` is for a first-round pick's first contract, of up to 4 seasons, which decides whether his club can match other offers when it ends. Players without a contract here get one from the league, and free agents don't need one. The league's salary cap is $165 million in the first season.

`look` has `skin` (`"light"`, `"tan"`, `"brown"` or `"dark"`), `hair` (`{ "cut": "fade", "color": "#1f1916" }`, or `null` for none), `tattoos` (`"none"`, `"few"`, `"sleeve"` for one full arm or `"both"` for two; without it his name decides), `headband` (a color), `arms` and `legs` (left and right: `"sleeve"`, `"wristband"`, `"elbow pad"`; `"knee sleeve"`, `"calf sleeve"`, `"tights"`), and `shoes` (three colors). Cuts are `crop`, `fade`, `twist`, `top`, `fro`, `braids` and `swept`. `face` picks one of the game's faces; export a player to see the name of his.

The game makes up the look of a player from his name, so he looks the same every time you import him.

Contracts aren't in the file. League mode draws those up when a league begins.
