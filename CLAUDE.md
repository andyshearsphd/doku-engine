# Working on doku-engine (read this first)

Read `ARCHITECTURE.md` for the code map, `README.md` for usage. You should not need to scan the code base.

## Standing rules from the owner (Andy)

- Wait for his explicit "go" before writing or changing code. Propose a plan, then wait.
- After coding, push to GitHub without asking, then tell him the version number.
- Never use em dashes or en dashes in any written material or file (check: `grep -c -P "\x{2014}|\x{2013}"` must print 0).
- Never guess. If something cannot be confirmed (sounds cannot be heard here, the live site may not be reachable), say so plainly.
- Keep both READMEs current: this repo's, and the game repo's you touched.

## Repos

- `andyshearsphd/doku-engine`: this repo. Versioned with git tags (v1.0.0, ...).
- `andyshearsphd/Ruedoku`: game 1, a cat puzzle gift for his partner. Live at https://andyshearsphd.github.io/Ruedoku/. Built on engine v1.0.0, its own version v41. Never change its `seed` ("ruedoku-2026") or `title` ("Ruedoku").
- Game 2: not started. It will be a new repo made with `tools/new-game.sh`.

## Workflow

1. New game: `sh tools/new-game.sh ../NewGame`, then edit its `config.js` and `critters.js`.
2. Engine change: edit `engine/`, run the screenshot test against before and after (README, Testing), update `CHANGELOG.md`, `tools/release.sh X.Y.Z`, push `main --tags`.
3. Game update to a new engine: `tools/update-engine.sh ../Game`, test, bump the game's `build`, push.
4. After any push, tell Andy the version number.

## Environment notes

- Pushing a git tag was refused with a 403 by the session proxy once (code pushes were fine). If a tag push fails, say so and ask Andy; do not work around it through other tools without his approval.
- Tests use Playwright with `/usr/bin/google-chrome --no-sandbox`. Taps need `{force: true}` because elements animate. Seed `Math.random` and use `animations: 'disabled'` for repeatable screenshots (`tests/screens.js` does).
- iPhone Home Screen shortcuts cache old versions: after an update, delete and re-add the shortcut.
