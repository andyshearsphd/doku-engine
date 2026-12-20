# doku-engine

A reusable engine for "one critter per row, column and colored region" logic puzzles, in the style of Meowdoku, LinkedIn Queens and Star Battle. No two critters may touch, not even diagonally. Every puzzle has exactly one answer and can be solved with logic.

It is plain HTML, CSS and JavaScript with no build step, made for phones (portrait, saved to the iPhone Home Screen) and hosted on GitHub Pages.

**Current version: v1.2.0** (see `CHANGELOG.md` and the git tags). The first game built on it is [Ruedoku](https://github.com/andyshearsphd/Ruedoku).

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
  - `cameos`: a chance after a round that another critter takes the speech bubble
  - `rare`: a very rare critter that shows up on the board, with a reaction from the host
  - `finale` and `milestones`: a celebration screen every N levels, with bigger ones for bigger counts
  - `about`: an About page with a photo and paragraphs

Leave any of them empty or off and they do nothing. `config.js` in this repo documents every option with comments.

## Rules the engine plays by

- Levels: 12 written by default (4x4 up to 10x10), then endless generated levels. Write your own with `levels` in `config.js`.
- Daily puzzle, hints, lives, combo scoring, auto marks, colorblind patterns, undo, saved progress on the phone.
- Puzzles come from `seed`. Changing the seed or the title gives different puzzles and a fresh save, so never change them after a game is in someone's hands.

## Versions

The engine is versioned with git tags (`v1.0.0`, `v1.1.0`, and so on). Each game keeps its **own pinned copy** of `engine/`, and `engine/version.js` inside it says which tag it came from. The page also exposes it as `data-engine` on the `<html>` element. A game only changes engine version when you decide to.

Update a game to a newer engine on purpose:

```sh
cd doku-engine && git pull && git checkout v1.1.0
sh tools/update-engine.sh ../my-game
```

Then check the game, bump its `build` in `config.js`, and push.

Cut a new engine release (maintainers):

```sh
sh tools/release.sh 1.1.0     # stamps engine/version.js, commits, tags v1.1.0
git push origin main --tags
```

Update `CHANGELOG.md` first.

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
  version.js      the engine version stamp
ARCHITECTURE.md   code map, config keys, saved data, change rules
CLAUDE.md         read-first notes for working on the engine
CHANGELOG.md      release notes
tools/            new-game.sh, update-engine.sh, release.sh
tests/screens.js  screenshot run for regression checks
tests/taps.js     double tap timing checks
tests/wrap.js     orphan check for speech text
```

## Testing

`tests/screens.js` walks a game through home, About, Help, Settings, Levels, a played level, win, lose, cameos, the rare critter and the milestone screens, and saves a screenshot of each. Run it against two builds and compare the images to prove a change did not alter how a game looks.

```sh
node tests/screens.js http://localhost:8000 out/new
```

## Test hashes

Open a page with `#name` on the end to force a rare event once per page load: a cameo's `hash`, the rare critter's `hash`, or a finale or milestone `hash` to preview that screen.
