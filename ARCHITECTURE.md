# doku-engine architecture

A code map so a change can be made without reading every file. Section names below match the `/* ===== ... ===== */` comments in `engine/doku.js`. Line numbers are left out on purpose because they drift; search for the function name.

## Load order (each game's `index.html`)

1. `config.js` sets `window.CONFIG` (the game's settings, merged over `DEFAULTS` in `doku.js`)
2. `critters.js` sets `window.CRITTERS` (`art`: id to drawing function, `background`: list of ids)
3. `engine/version.js` sets `window.DOKU_ENGINE_VERSION` (same number as `VERSION`)
4. `engine/engine.js` sets `window.Engine` (pure puzzle logic, no DOM, also works in Node)
5. `engine/shell.js` inserts the page markup into `<body>` (all screens and overlays)
6. `engine/doku.js` runs the game inside one IIFE. Nothing in it is reachable from outside except the globals `Engine`, `CONFIG`, `CRITTERS`.

Every engine file in `index.html` carries `?v=<engine version>` to bust caches; `tools/sync.sh` rewrites the stamps.

## engine/engine.js (puzzle logic)

Exports: `hashString(s)`, `rng(seed)`, `generate(n, opts)`, `solveCount`, `logicSolve`, `blockedBy`.

- `generate(n, {seed, allowDiag, starter, maxTier})` returns a puzzle `{n, reg, sol, starter, sizes, ...}`. `reg[r][c]` is the region index of a cell. `sol[r]` is the column of the critter in row `r`. `starter` is always computed as `{r, c}` (a cell in the smallest region); the game only gives it free when the level has `starter: true`. `maxTier` 1 to 4 is how hard the logic may be (see CUSTOMIZE notes in the games).
- Same seed gives the same puzzle on every device. Every puzzle is verified to have exactly one solution and to be solvable by the logic tiers.
- The solution searches use bit masks and try columns left to right. That order decides which puzzle a seed gives, so never change it (`tests/run.js` checks it).
- Cell index everywhere in the UI is `row * n + col`.

## engine/doku.js (the game), in file order

| Section | What lives there |
| --- | --- |
| settings with built in defaults | `DEFAULT_LEVELS`, `DEFAULTS` (the full list of config keys with defaults), `merge()` (objects merge, arrays replace), `C` (merged config), `SKEY`, `art()`, `emph()`, `eggRoll()` (cameos) |
| small helpers | `$`, `esc`, `dateKey`, `dayNumber`, `candy(i)`, then the theme and background floater setup |
| saved progress | `S` (saved state), `cleanSave()` repairs odd pieces, `persist()` saves (inside `asOne(f)` everything is written once, after `f`; clears old puzzles if storage is full, else `toast()`), `backup()` writes the second copy |
| critter pictures | `svgCat(color)` plain fallback face, `catHtml(cat)`, `RARE`/`OLLIE` (the rare critter), `catForRegion(g)` |
| sound | WebAudio synth: `audioSessionType` (iPhone audio session: "playback" while Sound is on so the ringer switch does not mute it, "ambient" when off), `actx`, `blip`, `bell`, `coin`, `buzz`, `VOICES`, `meow(who, sad)`, `sfx` (tap, mark, ding, hint, undo, bad, win, lose, cat) |
| the host | `speak(kind)` picks who talks (host or a guest) and a line, `say()` (in game bubble), `heroSay()` (home screen), `avatarMix()`, `polaroid()` |
| puzzle cache | `getPuzzle(key, size, opts)` builds the seed signature and keeps puzzles in memory only. `levelCfg(i)` merges a level over the endless fallback |
| screens | `show(id)`, `openOv/closeOv`, `renderHome`, `renderLevels`, `levelTotal`, `unlocked`, timer helpers |
| game state | `startLevel`, `startDaily`, `newGame` (creates `G`), `saveCur`, `buildBoard`, `paintCell`, effects (`fxBurst`, `sweepFx`, `comboPop`, `cannons`), `recomputeAuto`, `undo`, `onCell`, `setState`, `tryCat`, `useHint`, `checkWin` |
| win and lose | `win()` builds the popup, `bindWin`, `lose()`, `confetti()` |
| finale | `finaleDef(n)` picks the milestone, `openFinale(n)` |
| help and settings | `openHelp`, `renderSettings` |
| wiring | button handlers, swipe to mark, test hash handling at the very end |

## Config keys (all read in `doku.js`, defaults in `DEFAULTS`)

`title, subtitle, seed, build, theme{background, ink, accent, accent2, card, gradient, candy, palette, font, fontFile, icon, mode, dark{any theme key, floaters}}, icons{life, hint, undo, mark, confetti, floaters}, cats[{name, art, color, image, sound, line, tier, places, lines, winLines}], casting{enabled, mix{size:[fave,good,rare]}, placeChance, winChance}, places[{id, name, scenes}], gag{enabled, name, art, places, chance, lines}, photoShape, host{enabled, name, art, images, photoChance, hostChance, lines{moment: []}, guests[{name, art, images, lines, weight}], duo{enabled, partner, chance, gap}}, critterOrder, showVersion, audio{voices{lowername: {f,d,g,bend,style}}, sadVoices[]}, cameos[{name, art, image, chance, hash, line}], rare{enabled, name, art, color, image, chance, hash, line, winLines[], loseLines[]}, rules{allowDiagonalTouch, lives, hints, autoMarks, unlockAll, doubleTapMs}, about{photo, caption, paragraphs[]}, text{...button words, winTitles, howTo, noTouch, tipDouble, combo[]}, levels[{size, starter, maxTier, title, message, image}], daily{enabled, size, messages[]}, finale{every, hash, buttonLabel, title, sub, quote (string or list, one picked at random), more, playOn, art, name}, fetch{every, hash, art, asker, name, title, ask, button, goal, gift, note, prize, done, later, lines{start,throw,fetch,back,done,short}}, milestones[{every, offset, hash, art, name, + any finale field}]`

Host moments: welcome, start, daily, back, place, found (names the critter with `{name}`), mark, wrong, hint, undo, idle, win, lose. A line list named like `winReply` is used by the answering speaker of a duo host (`banterReply`, `sayFrom`). Guests are picked by `pickGuest` (optional `weight`). With `critterOrder: 'shuffle'`, `critterDeal` sets `G.crit`, the per puzzle order that `catForRegion` uses. Voices with a `style` other than meow go through `voiceStyled`.

## Behavior worth knowing

- **Smart wrap:** `glueLine()` joins words of 1 to 2 letters (except a lone capital letter other than A and I, like the X mark) to the next word with non breaking spaces and joins the last two words. `swrap(s, f)` builds the HTML: a text with several sentences becomes `<span class="sn">` inline blocks (CSS `.sn`) so lines break between sentences. All player facing text goes through `swrap()` (bubbles, messages, milestone, About, Help). `text.smartWrap: false` turns it off. Exposed as `window.DokuText` for tests. Do not name a function `sw`: the swipe code declares `var sw`.

- **Cell states** in `G.cells`: 0 empty, 1 player X, 2 critter, 3 auto mark, 4 known wrong (red X, costs a life).
- **Controls:** one scheme for every game. A second tap on the same square within `rules.doubleTapGuardMs` (default 100) is ignored as a bounce. A single tap puts an X on the square at once. A second tap within `rules.doubleTapMs` (default 450) on a square just marked swaps the X for a critter try (the double tap). Tapping an older X removes it at once, and a second tap within the window brings it back and makes the critter try (so a double tap on any square is a guess). `G.pendingTap` remembers the last mark `{i, t, marked, prev}`. Tapping a placed critter does nothing. Swipe only marks and erases X's. Undo can remove critters. There is no controls setting (old saved `controls` values are ignored).
- **Combos:** `G.credit` stops combo farming (each cell scores once).
- **Levels:** written levels first, then endless generated ones (`size` alternates 9 and 10, `maxTier` 4). The Levels screen grows with progress (`levelTotal`). Level `i` unlocks when `S.done[i-1]` exists, unless `rules.unlockAll`.
- **Puzzle seed signature:** `[seed, 'L'+idx, size, starter?1:0, maxTier, allowDiag?1:0, 'v1']` for levels, `'D'+date` for the daily. Changing any of these changes puzzles.
- **Rare critter:** `G.ollie` is -1 (none), -2 (pending) or a region index. It is assigned only when at least 2 and fewer than n critters are on the board, so it is never the first or last found. (The field name `ollie` is kept for save compatibility.)
- **Cameos:** `eggRoll()` is called after a round in `win()` and `lose()`; the chances add up in list order.
- **Special events** (own section in `doku.js`): `maybeNote()` runs when the home screen shows and opens the first `notes` entry that `noteDue()` allows; it is stored in `S.seen` when its button is tapped. `S.hot` counts rounds in a row with three stars for `openParade()`. After a win, `celebrate(all, next)` shows what is due one at a time (parade, chase, rescue, streak) and then runs `next`. `partyFor()` turns a level into a party level (size, place and cast). `previewing` is true for a level opened with a hash, and then nothing is saved. `planTakeover()` rolls once per round. `poke()` counts quick taps on the home face.
- **Region colors:** `regionColors()` gives each region a palette number so that touching regions differ as much as possible (`colorGaps()` measures every pair in both palettes, also as seen with color blindness). Only the look: nothing about it is saved.
- **Show:** `openFinale()` runs a milestone's `show` first: `openShow()` chains `openRoast()`, `openNote()` (with `photo`, as a letter) and `openCredits()`, then the milestone screen. The roast and credits share `#ovParade` with the parades. `seenShow()` finds one that can be replayed from the album page.
- **Album:** `meet(c)` counts a find in `S.met` (from `tryCat`, `starterSay` and a caught chase). `renderAlbum()` fills `#album`; `openSnap()` reuses the note popup. When the last one is found `S.albumDue` is set and `albumEnd()` runs `openGrand()` (the parade: `grandPlan()` gives each cued critter the slot that passes the middle on its line) and then the note with the gift.
- **Sideways:** `sideways` is a media query (landscape, coarse pointer, at most 500 px tall). `paintTurn()` fills `#turn` and stops the clock.
- **Win screen order:** rare critter seen on the board, then with `everyoneSpeaks` `silentWin()`, otherwise cameo or `castWin()`, then the hosts. `G.owed` holds who has not spoken, by drawing id.
- **Resting:** `rest()` runs after `REST_MS` (20 seconds) without a touch. It listens for `animationiteration` and pauses each endless animation at the end of its loop; `wake()` (any touch, or coming back to the app) starts them again. New endless animations need no extra code. Behind an open popup they are paused by one rule in `doku.css` (`.overlay.active`), so add new ones to that rule.
- **Audio:** `unlockAudio()` works inside each touch until a touch finds the context running (`audioReady`), then does nothing. `sleepAudio()` suspends it when the app goes to the background.
- **Milestones:** after beating level `n-1` where `finaleDef(n)` is set, the win button opens the milestone screen. Biggest matching `every` wins. The button on the Levels screen opens the latest milestone reached but not yet opened (`S.opened`), and Play on from there goes to `firstOpen()`. A milestone with `art` shows that critter (with a name tag) even if the host is off.
- **Test hashes:** `FORCE` reads `location.hash` once. It forces a cameo, the rare critter, or opens a milestone screen (the `hash` values from config). `#sounddebug` shows an audio readout (not an event).
- **Build stamps:** `<html data-build>` is the game's `config.build`, `<html data-engine>` is the engine version.

- **Places, casting and critter lines** (its own section in `doku.js`): `placeFor(kind, id)` picks the place, `castDeal(kind, id, n)` deals the cast with a seeded shuffle and a per place offset so everyone rotates in, `nextLine()` counts in `S.said` so lines do not repeat early, `paintScene()` draws `CRITTERS.scenes` into `#scene` and `fitScene()` sizes it to end above the board. `#game.scened` shrinks the host so the landmarks show.

## Saved data (localStorage)

- Key `SKEY = 'cat-puzzle-' + hashString(seed + '|' + title).toString(36)`. The prefix is fixed on purpose so existing saves keep working. Never change `seed` or `title` of a shipped game.
- Value `S`: `{done: {idx: {t, stars}}, daily: {date: {t, stars}}, pile, sound, auto, patterns, mode, said, seen, hot, rescues, met, albumDue, opened, cur, curDay}`. `mode` is `light` or `dark` once the player has used the Dark mode switch, otherwise missing (then `theme.mode` decides). `cur` is the level in progress and `curDay` the daily in progress, each `{pz, kind, idx|date, cells, lives, hints, hintsUsed, mistakes, elapsed, credit, ollie}`. Up to 1.13.2 `cur` held either one; `cleanSave()` moves an old daily over. Use `setSlot(kind, value)` to write them.
- `SKEY + '-bak'` is a second copy, written when the game opens and after every round. It is used when the main save is missing or damaged. `SKEY + '-bad'` holds a damaged save that was set aside.
- `pz` is the id of the puzzle the board belongs to (`puzId`). `fits()` drops a board that does not match.
- Versions before 1.13.2 also stored puzzles under `SKEY + '-p-' + hash`. They are deleted when the game opens.

## CSS and markup

- Screens are `<section class="screen">`: `#home #levels #game #about #finale`. Overlays are `.overlay`: `#ovWin #ovLose #ovHelp #ovSettings #loading`. All in `engine/shell.js`.
- Class names `rue-anim`, `r-head`, `r-eye`, `r-pupil`, `r-earL`, `r-star`, `.nm.rue` are historic names from Ruedoku. They apply to any host and any critter drawing. Do not rename them without a coordinated change in every game's `critters.js`.
- Colors come from CSS variables set at runtime from `theme` (`--bg --ink --accent --accent2 --card --font`). Region colors come from `theme.palette`. `applyTheme(dark)` can run again at any time: it points `C.theme` at the light theme or at light merged with `theme.dark`, sets the `dark` class on `<html>` and redraws the background. Dark styling is the `html.dark` block in `doku.css`. Critter art keeps its own fixed colors.
- Board scales to the screen; layouts are tuned for portrait phones (verified at 402x874, 393x852, 375x667).

## Rules for changing the engine

1. Engine code never contains game specific names, text or art. If a game needs different content (words, art, sounds, colors), add a config option. A change to how the game plays (controls, rules, timing, scoring) is NOT an option: it changes for every game, and every game is synced to it. Add a gameplay option only if Andy asks for one.
2. A change that could alter an existing game's look or puzzles must be proved harmless: `tests/run.js` must pass and `tests/screens.js --compare` should show only the differences you meant (see README, Testing).
3. Release: bump `VERSION` and `engine/version.js`, update `CHANGELOG.md` and the README games table, commit as `X.Y.Z: summary`, push `main`. No tags. Games update only when asked, with `tools/sync.sh`.
