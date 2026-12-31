# doku-engine

A reusable engine for "one critter per row, column and colored region" logic puzzles, in the style of Meowdoku, LinkedIn Queens and Star Battle. No two critters may touch, not even diagonally. Every puzzle has exactly one answer and can be solved with logic.

It is plain HTML, CSS and JavaScript with no build step, made for phones (portrait, saved to the iPhone Home Screen) and hosted on GitHub Pages.

**Current version: see `VERSION`** (`CHANGELOG.md` lists every release). The first game built on it is [Ruedoku](https://github.com/andyshearsphd/Ruedoku).

Working on the engine itself? Read `CLAUDE.md` and `ARCHITECTURE.md` first. They hold the code map, the saved data format and the change rules.

## The idea

The engine is a template. A game is the engine plus three things you fill in:

| File | What it holds |
| --- | --- |
| `config.js` | Name, words, colors, critters and their voices, host lines, cameos, milestone screens, levels |
| `critters.js` | One drawing function per critter (or use photos instead) |
| `assets/` | Home Screen icon, photos, sounds, link preview image |

Everything else lives in `engine/` and is the same in every game.

## Start a new game

```sh
git clone https://github.com/andyshearsphd/doku-engine
sh doku-engine/tools/new-game.sh ../my-new-game
```

That copies a pinned copy of the engine plus the template files into `my-new-game`. Open its `index.html` in a browser to play. Then:

1. Edit `config.js`: title, subtitle, seed, critters, host lines, colors, words.
2. Edit `critters.js`: replace the placeholder drawings.
3. Replace `assets/icon.png` (180x180) and update the title and link preview tags in `index.html`.
4. Push the folder to its own GitHub repo and turn on GitHub Pages.

The repo root is itself a working demo game, so you can also just open `index.html` here.

## What you can change per game

- **Words:** every host line, guest line, level and daily message, win and lose titles, milestone screens, About page, button words and the how to play text.
- **Critters:** names, drawings or photos, sound voices (pitch, length, loudness, swoop).
- **Colors:** the region palette, title letter colors, background gradient, ink and accent colors, font.
- **Name:** title, subtitle, saved progress name (`seed` plus `title`).
- **Optional features, all driven by config:**
  - `casting` with `cats[].tier`: a fresh mix of critters per puzzle, by how much you like them (`ultra` ones only turn up on some of the big boards)
  - `tier: "album"` on a critter: only on the album page. `visit` adds a switch in Settings that lets them turn up now and then, and `visit.full` a third choice for the game's own files to act on
  - `minis`: the game's own mini games, in turn every N levels. Give some of them the same `from` to put them on a second cycle that starts on that level. Put them in `minis.js` (`MINIS[id](el, kit, done)`) and load it in `index.html` before the engine
  - `places`: puzzles rotate through places, each with its own critters and background scenes. One with `levels` only turns up on those, and `rareEvery` thins out its rare ones, and `wild` keeps one spot on every board for anyone of a `group`
  - `cats[].lines`: board critters speak when placed; `winLines` for their win screen; `gag`: a wrong guess interloper
  - `cameos`: a chance after a round that another critter takes the speech bubble
  - `rare`: a very rare critter that shows up on the board, with a reaction from the host
  - `finale` and `milestones`: a celebration screen every N levels, with bigger ones for bigger counts
  - `about`: an About page with a photo and paragraphs
  - `host.duo`: two hosts who answer each other; guest `weight`; `critterOrder: "shuffle"`; voice `style` (bark, squawk, chirp, squeak); `showVersion` (version stamp on the home screen); `theme.dark` and `theme.mode` (dark mode with a switch in Settings); `theme.bubbleOpacity` (see-through speech bubble during a puzzle); `casting.everyoneSpeaks` and a cast entry's `talkArt` (hosts answer when placed, every guest gets a turn, and a quiet one gets the win screen); `lines.found` (reactions that name the critter just found)
  - `CRITTERS.scenes`: each is called with `dark` (true in dark mode), so a place can be drawn by day and by night
  - `sceneLabels`: faint words over a background; `turn`: the picture and words on the screen that covers a phone held sideways
  - `notes`, `streak`, `parade`, `takeover`, `rescue`, `parties`, `album`, `chase`, a milestone's `show` and `host.poke`: special events and presents, described next to their defaults in `engine/doku.js`

Leave any of them empty or off and they do nothing. `config.js` in this repo documents every option with comments.

## Rules the engine plays by

- Levels: 12 written by default (4x4 up to 10x10), then endless generated levels. Write your own with `levels` in `config.js`.
- Daily puzzle, hints, lives, combo scoring, auto marks, colorblind patterns, undo, saved progress on the phone.
- Puzzles come from `seed`. Changing the seed or the title gives different puzzles and a fresh save, so never change them after a game is in someone's hands.

## Versions

The current version is in `VERSION`, and `CHANGELOG.md` lists what changed in each release. There are no git tags; a release is a commit named `X.Y.Z: short summary`, the same way Kombat-engine does it.

Each game keeps its **own pinned copy** of `engine/`, and `engine/VERSION` inside it says which release it came from. The page also exposes it as `data-engine` on the `<html>` element. A game only changes engine version when you decide to.

Version numbers: patch (1.2.0 to 1.2.1) for a fix, minor (1.2.0 to 1.3.0) for something new, major (2.0.0) if games must change their `config.js` or `critters.js`.

Update a game to the current engine on purpose:

```sh
sh tools/sync.sh ../my-game
```

That copies `engine/` in, writes the version, and updates the `?v=` cache stamps in the game's `index.html`. Then test the game, bump its `build` in `config.js`, run `sh tools/stamp.sh ../my-game`, and push. Installed copies notice the new build and reload themselves.

Cut a new engine release: change `engine/` and test it in one game, bump `VERSION` and `engine/version.js` together, add a `CHANGELOG.md` entry, update the table below, then commit as `X.Y.Z: summary` and push.

## Games on this engine

The table shows the engine version each game actually has in its `engine/VERSION`. Change a row only when that game is synced and pushed.

| Game | Repo | Engine version |
| --- | --- | --- |
| Ruedoku | [andyshearsphd/Ruedoku](https://github.com/andyshearsphd/Ruedoku) | 1.38.1 |
| Boobadoku | [andyshearsphd/Boobadoku](https://github.com/andyshearsphd/Boobadoku) | 1.38.1 |

## Layout

```
index.html        template page (meta tags, loads the files below)
config.js         template settings
critters.js       template critter drawings
assets/           placeholder icon
engine/
  engine.js       puzzle generator and solver
  doku.js         the game
  doku.css        the styles
  shell.js        the page markup
  version.js      the engine version stamp (matches VERSION)
ARCHITECTURE.md   code map, config keys, saved data, change rules
CLAUDE.md         read-first notes for working on the engine
CHANGELOG.md      release notes
ROADMAP.md        longer term upgrade ideas, not started
VERSION           the current engine version
tools/            new-game.sh, sync.sh, stamp.sh, bar.js (the color behind the phone's clock), check-game.js (finds typos in a game's files)
tests/run.js      the test command: plays a game and says pass or fail
tests/puzzles.lock.json  fingerprints of the shipped games' puzzles
tests/make-lock.js, puzzle-list.js  make and read that lock
tests/screens.js  screenshots, and comparing two sets of them
tests/wrap.js     orphan check for speech text
```

## Testing

```sh
node tests/run.js ../my-game
```

That plays the game in a phone sized Chrome and prints PASS or FAIL for each check: puzzles, taps, swipes, stars, saving, popups, self update and more. It ends with an error code if anything fails. Leave out the folder to test the demo game here, or add `--only save` to run the checks with "save" in their name. It needs [Playwright](https://playwright.dev) and Chrome (set `CHROME` if it is not at `/usr/bin/google-chrome`).

The first check compares the shipped games' puzzles with `tests/puzzles.lock.json`. If it fails, players' levels have changed: fix the engine, not the lock. To add a new game to the lock: `node tests/make-lock.js ../Ruedoku ../Boobadoku ../NewGame`.

To see whether a change altered how a game looks, take pictures before and after and compare them:

```sh
node tests/screens.js ../my-game out/old      # before the change
node tests/screens.js ../my-game out/new      # after
node tests/screens.js --compare out/old out/new
```

To look for typos only, without a browser: `node tools/check-game.js ../my-game`. It catches things the engine would hide, such as a wrong drawing name (which just shows a plain face). `tools/sync.sh` runs it every time.

`tests/wrap.js` counts awkward line breaks in the speech text. Sound cannot be tested this way; listen on a phone.

## Test hashes

Open a page with `#name` on the end to force a rare event once per page load: a cameo's `hash`, the rare critter's `hash`, a finale or milestone `hash` to preview that screen, or the `hash` of a note, the streak, the parade, a mini game or the takeover. `#sounddebug` shows an on-screen audio readout (Sound setting, audio state, session, sounds played, last error).
