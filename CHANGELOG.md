# Changelog

## v1.0.0

First release. Extracted from Ruedoku v40.

- Puzzle generator and solver, game screens, sounds, combos, hints, daily puzzle, saved progress
- Critter art moved out of the engine into a per game `critters.js`
- Cameos, rare board critter, milestone screens, About page and sound voices are all config options
- Words that used to be fixed (combo words, tip text, the no touch rule) are config options
- `data-engine` attribute on the page reports the engine version
- Title screen keeps spaces in multi word titles
- Starter template with placeholder critters, `new-game.sh`, `update-engine.sh`, `release.sh`
