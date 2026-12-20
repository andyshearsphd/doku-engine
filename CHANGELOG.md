# Changelog

## 1.2.1 (2026-12-19)

- Versions now work like Kombat-engine: a root `VERSION` file, `## X.Y.Z (date)` headings here, commits named `X.Y.Z: summary`, and no git tags.
- `tools/sync.sh` replaces `update-engine.sh` and `release.sh`. It copies the engine into a game, writes `engine/VERSION` and `engine/version.js`, and updates the `?v=` cache stamps.
- Every engine file (scripts and styles) now carries a `?v=` cache stamp in `index.html`, so a phone never keeps an old copy of an engine file after an update.
- The engine version is written without a leading v (`1.2.1`).

## 1.2.0 (2026-12-19)

- Smart text wrap. Short words (I, a, to, of, in and other words of one or two letters) stay with the word after them, and a text never ends with one word alone on the last line.
- When a text has several sentences, each sentence is kept whole so lines break between sentences when they can. Example: "Press the pink button. I believe in you. I also believe in snacks." now breaks after "you." instead of stranding the "I".
- Speech bubbles, win and lose bubbles, level messages, the milestone quote and "more" text, About paragraphs and Help rules all use it. Balanced line lengths (`text-wrap: balance`) where the browser supports it.
- New `text.smartWrap` config option (default true). Put `\n` in any text to force a line break by hand.
- New `tests/wrap.js` counts orphan lines in a game's text before and after.

## 1.1.0 (2026-12-19)

- Fix: in double tap mode you could not take off an X by tapping it again, because the X waited 300 ms for a possible second tap and a quick second tap counted as a critter guess.
- The X now appears at once. Tapping an older X removes it right away, and a quick second tap after that can never become a critter guess.
- A quick second tap on a square that was just marked still swaps the X for a critter try (the double tap).
- Double tap window is now 220 ms and is set by `rules.doubleTapMs` in `config.js`.
- New `tests/taps.js` checks these tap timings.

## 1.0.0 (2026-12-19)

First release. Extracted from Ruedoku v40.

- Puzzle generator and solver, game screens, sounds, combos, hints, daily puzzle, saved progress
- Critter art moved out of the engine into a per game `critters.js`
- Cameos, rare board critter, milestone screens, About page and sound voices are all config options
- Words that used to be fixed (combo words, tip text, the no touch rule) are config options
- `data-engine` attribute on the page reports the engine version
- Title screen keeps spaces in multi word titles
- Starter template with placeholder critters, `new-game.sh` and an update script
