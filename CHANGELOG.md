# Changelog

## v1.1.0

- Fix: in double tap mode you could not take off an X by tapping it again, because the X waited 300 ms for a possible second tap and a quick second tap counted as a critter guess.
- The X now appears at once. Tapping an older X removes it right away, and a quick second tap after that can never become a critter guess.
- A quick second tap on a square that was just marked still swaps the X for a critter try (the double tap).
- Double tap window is now 220 ms and is set by `rules.doubleTapMs` in `config.js`.
- New `tests/taps.js` checks these tap timings.

## v1.0.0

First release. Extracted from Ruedoku v40.

- Puzzle generator and solver, game screens, sounds, combos, hints, daily puzzle, saved progress
- Critter art moved out of the engine into a per game `critters.js`
- Cameos, rare board critter, milestone screens, About page and sound voices are all config options
- Words that used to be fixed (combo words, tip text, the no touch rule) are config options
- `data-engine` attribute on the page reports the engine version
- Title screen keeps spaces in multi word titles
- Starter template with placeholder critters, `new-game.sh`, `update-engine.sh`, `release.sh`
