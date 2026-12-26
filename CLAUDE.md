# Working on doku-engine (read this first)

Read `ARCHITECTURE.md` for the code map, `README.md` for usage, `ROADMAP.md` for upgrade ideas Andy wants kept for later. You should not need to scan the code base.

## Standing rules from the owner (Andy)

- Wait for his explicit "go" before writing or changing code. Propose a plan, then wait.
- After coding, push to GitHub without asking, then tell him the version number.
- Never use em dashes or en dashes in any written material or file (check: `grep -c -P "\x{2014}|\x{2013}"` must print 0).
- Never guess. If something cannot be confirmed (sounds cannot be heard here, the live site may not be reachable), say so plainly.
- Keep both READMEs current: this repo's, and the game repo's you touched.
- Gameplay changes (controls, rules, timing, scoring) apply to every game, with no option and no default that preserves the old behavior, unless Andy says otherwise. Content changes (text, art, sounds, colors) can be config options. After a gameplay change, all games are kept up to date: sync them all and push them, and tell Andy each version.

## Repos

- `andyshearsphd/doku-engine`: this repo. Versioned by the `VERSION` file, `CHANGELOG.md` and commit messages (no git tags), like Kombat-engine.
- `andyshearsphd/Ruedoku`: game 1, a cat puzzle gift for his partner. Live at https://andyshearsphd.github.io/Ruedoku/. Built on engine 1.32.1 (see its `engine/VERSION`), its own version in `config.js` `build` (v80 at last update). Starts in light mode. Never change its `seed` ("ruedoku-2026") or `title` ("Ruedoku").
- `andyshearsphd/Boobadoku`: game 2, a puzzle game for Andy's other partner. Built on engine 1.34.0 (v59). Starts in dark mode. 65 critters, duo hosts Cunty and Tiddies, Gene as a frequent guest. Personal text stays in that repo, never here. Its `seed` ("boobadoku-2026") and `title` ("Boobadoku") must never change once it is gifted.

## Workflow

1. New game: `sh tools/new-game.sh ../NewGame`, then edit its `config.js` and `critters.js`.
2. Engine change: edit `engine/`, test it in every game with `node tests/run.js ../Game` (all checks must pass) and compare screenshots (README, Testing). When you fix a bug, add a check for it. Then bump `VERSION` and `engine/version.js` together (patch for a fix, minor for something new, major if games must change their content files), add a `CHANGELOG.md` entry, update the "Games on this engine" table in the README, commit as `X.Y.Z: summary` and push `main`. No tags.
3. Game update to a new engine (do it for every game after a gameplay change): `sh tools/sync.sh ../Game` (it also looks for typos), test, bump the game's `build`, update the README table, push the game.
4. After any push, tell Andy the version number (the game's own and the engine's).

## Environment notes

- The session proxy refuses git tag pushes (403), which is why versions are not tags. Do not try to work around proxy refusals.
- Tests use Playwright with `/usr/bin/google-chrome --no-sandbox`. If `require('playwright')` fails, set `NODE_PATH=$(npm root -g)`. Taps need `{force: true}` because elements animate.
- Never run `tests/make-lock.js` to make a failing puzzle check pass: a failure means players' levels changed. Run it only to add a new game.
- Andy often has several chats open. Fetch all three repos before starting and again right before pushing.
- Games reload themselves when `build` changes on the server. Never tell anyone to delete and re-add the Home Screen shortcut: it can erase their progress.
- After changing a game's `build`, run `sh tools/stamp.sh ../Game`. It also writes the color of the strip behind the phone's clock into `index.html`, so run it after changing theme colors too.
- Every push to a game needs a new `build`, even for art or words only: phones look at that number to know there is something new. If another chat already used the number, take the next one.
