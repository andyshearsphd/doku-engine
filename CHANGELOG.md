# Changelog

## 1.38.2 (2027-01-01)

- Quick taps no longer zoom the page: double tap zoom is off everywhere, and mini games take no browser gestures.
- One new check in `tests/run.js` (78 in all).

## 1.38.1 (2026-12-31)

- A second tap on the same square within 100 ms (`rules.doubleTapGuardMs`) is ignored, so a finger bounce no longer guesses.

## 1.38.0 (2026-12-29)

- `from` on a mini game: puts it on a cycle of its own that starts on that level and repeats every `minis.every` levels. Games with the same `from` take turns with each other.
- The replay buttons on the album page wrap onto more lines when a game has many.
- `tools/stamp.sh` also stamps extra mini game files named `minis-something.js`.
- Two new checks in `tests/run.js` (77 in all).

## 1.37.0 (2026-12-27)

- `visit.full` (and `visit.some`, the name of the middle choice): three choices in Settings instead of on and off. The third one opens the page again, so a game's own file can change `CONFIG` before the engine reads it.
- One new check in `tests/run.js` (75 in all).

## 1.36.0 (2026-12-27)

- `visit: { label, size, chance }` on a critter with tier `album`: a switch in Settings, off at first. When on, they turn up now and then on boards of their own places, in the spot of a good one, and count as a regular critter in the album and in parades.

## 1.35.0 (2026-12-27)

- `tier: "album"`: a critter who is only on the album page. Never on a board or in a parade, always counted as found, and no sound when the picture is opened.
- One new check in `tests/run.js` (74 in all).

## 1.34.0 (2026-12-25)

New, off unless a game turns it on.

- `minis`: a game can bring mini games of its own in a `minis.js` file. The engine offers them in turn every N levels, gives them faces, voices and sounds, shows the score screen, gives each one's prize once, and puts a button on the album page to play them again. If the game is closed before the offer, it comes after the next win.
- One new check in `tests/run.js` (73 in all).

## 1.33.2 (2026-12-25)

- Fetch: a thrown toy flies over the dog, then draws under it once it lands.

## 1.33.1 (2026-12-25)

- Fetch: a thrown toy draws under the dog until it is picked up.

## 1.33.0 (2026-12-25)

New, off unless a game turns it on.

- `fetch`: a throwing minigame offered after one won level in every N levels, with its own prize. The game draws the hall, the toy and the mouth in `critters.js` (`CRITTERS.fetch`). Test hash `#fetch` looks at it and gives nothing.

## 1.32.1 (2026-12-24)

- The strip behind the phone's clock matches the mode the player picked. iPhones read its color once, while the page opens, and it was always the game's starting color. A small script at the top of `index.html` (written by the new `tools/bar.js`, which `tools/stamp.sh` runs) now sets it first. From the Home Screen, the game opens itself again after a switch of mode, because the strip does not follow otherwise.
- One new check in `tests/run.js` (71 in all).

## 1.32.0 (2026-12-24)

- `wild` on a place: one spot on every board is kept for a critter of that `group` who lives there, whatever its tier (extra rare ones too). They take turns in a new order each time around. The spot comes from the favorites.
- One new check in `tests/run.js` (70 in all).
- The check for the extra rare ones looks at 40 levels. With 16 it could miss them, depending on the game's puzzles.

## 1.31.1 (2026-12-24)

- The buttons on the home screen no longer move with the length of the quote: the bubble always has the height of the longest one. On a small screen the face makes room. One new check in `tests/run.js` (69 in all).

## 1.31.0 (2026-12-24)

- `rareEvery` on a place: its rare slot is only filled on every Nth board, and a good one steps in on the others. For a place with few rare critters.
- One new check in `tests/run.js` (68 in all).

## 1.30.0 (2026-12-23)

- A new tier, `ultra`, for critters who should hardly ever turn up. They have no slot of their own: they join the rare ones on every Nth big board of each place (`casting.ultra`: `size`, `every`, and `places` for a place with its own size).
- One new check in `tests/run.js` (67 in all).

## 1.29.0 (2026-12-23)

- Regions that touch get colors that are easy to tell apart, in every game. The board picks from the palette so that look-alikes are kept away from each other, also for people who mix up red and green or blue and purple. A board always gets the same colors, in light and in dark mode. The puzzles do not change.
- One new check in `tests/run.js` (66 in all).

## 1.28.0 (2026-12-23)

- A place can have `levels: [123, 234]`: it is only seen on those levels and stays out of the rotation. `crew: 'found'` puts anyone already in the album on its boards, wherever they are from, and the crew is kept with the round. `hash` opens it for a look.
- Party critters only count as a party for the lives on a party level.
- One new check in `tests/run.js` (65 in all).

## 1.27.1 (2026-12-23)

- The ten in a row parade no longer gives anyone away: in a game with an album, only critters already found march. One new check (64 in all).

## 1.27.0 (2026-12-23)

- Hints are one pile with no limit, in every game. A round started with none gets one, a win with three stars adds one, presents go on the pile, and unused hints are kept. `rules.hintCap` is gone. Saved as `S.pile`; what an older save had (its bank, its gifts and the round's free hint) goes on the pile.
- `icons.lives`: the icon for the lives follows who has the most critters on the board (`kind` on a critter, `party` for a party level). `icons.livesWeight` lets a kind that is rare in the cast count for more. A tie mixes them. `text.loseTitles` can say what ran out.
- One new check in `tests/run.js` and the hint check rewritten (63 in all).

## 1.26.0 (2026-12-23)

- `then` on a note: another note follows it, such as a letter with a photo.
- `streak`: `name` and `art` can be lists, taken in turn with `text`.
- `parade.extra` (guests who are not on the board) and `parade.last` (who comes at the very end). A small crowd walks in one row.
- `takeover.who`: more than one critter can barge in.
- Two new checks in `tests/run.js` (62 in all).

## 1.25.0 (2026-12-23)

- `album.foot` (empty by default): a line under the last picture in the album. Covered by the album sections check.

## 1.24.0 (2026-12-23)

- `pieces` on a note: what falls while it is open, such as snow.
- `text.noTouchAt`: where the point about critters touching goes on the How to play page (after three points, as before, unless a game sets it).
- The rescue test hash only shows the popup. It no longer hands over a rescue.
- One new check in `tests/run.js` (60 in all).

## 1.23.0 (2026-12-23)

- `show` on a milestone (none by default): a roast called by two hosts with guests at the microphone, then a letter with a photo, then a credit roll of everyone, all before the milestone's own screen. Any part can be left out. It counts as seen only at the end, and the album page can replay it. A tap moves the roast along.
- `tools/check-game.js` checks the show, and says if anyone is missing from the credits or listed twice. One new check in `tests/run.js` (59 in all).

## 1.22.0 (2026-12-23)

- `album.groups` (off unless a game sets it): the album page in titled sections, alphabetical inside each one. A critter joins a section with `group`.
- The speaker's name tag during a puzzle is a little smaller.
- `tools/check-game.js` knows about sections. One new check in `tests/run.js` (58 in all).

## 1.21.2 (2026-12-22)

- The milestone button on the Levels screen shows only while there is a celebration that has not been opened, and beating that level again offers the next level instead. Saved as `S.opened`. One new check (57 in all).

## 1.21.1 (2026-12-22)

- `chase` is harder: the runner is smaller, quicker, runs while showing, and sometimes sits still to bait a tap before bolting. New settings `up`, `fake` and `size`; 6 catches in 11 by default.

## 1.21.0 (2026-12-22)

- `album.parade` (off unless a game sets it): when everyone has been found, everybody in the game marches past while two hosts call it from a desk. Lines can be tied to a critter or a party group, and are said as they go by. The last one stops in the middle for the closing lines. It comes right after the win, before the album's gift, and can be replayed from the album page.
- The album's finishing note now comes right after the win, not on the next visit to the front screen.
- One new check in `tests/run.js` (56 in all).

## 1.20.0 (2026-12-22)

- Scenes are drawn with one argument, `dark`: a game can show a sunny day in light mode and night in dark mode. They repaint when the mode is switched and now fill in at full strength. Scenes that ignore the argument still work.
- The speaker's name tag during a puzzle is bigger, with a white outline.
- Fix: a longer line from the host could move the board and leave a bare strip under the scene.
- `album` (off by default): a page of everyone in the game, filled in as they are found, with a note and a gift for finding them all. Saved as `S.met`.
- `chase` (off by default): now and then, after a win, someone gets loose and has to be tapped before they are gone.
- `wide: true` on a milestone gives its picture more room.
- `tools/check-game.js` draws every scene both ways and checks that its pictures exist.
- Three new checks in `tests/run.js` (55 in all).

## 1.19.1 (2026-12-22)

- `#rescue` gives a real rescue when its button is tapped, so the Rescue button can be tried without beating 50 levels. One new check (52 in all).

## 1.19.0 (2026-12-22)

All optional, off unless a game sets them (Andy asked for options here, and for Ruedoku to stay as it is for now).

- `rescue`: a present after every N levels, handed over after the milestone screen. When the lives run out, a Rescue button beside Try again gives one life back and the round goes on. Slips still count against the stars.
- Gifts: a note can carry `gift: { hints, rescues }`, and `streak.gifts` is a list taken in turn, one per N days. Gift hints are kept until used, outside `hintCap`, and are spent after the round's own hints. Saved as `S.gift` and `S.rescues`; Reset progress clears both.
- `parade` is now a full screen of its own after the win popup, with a leader, two rows of critters and a button.
- `parties`: every N levels, a level of a set size and place with its own cast (critters with tier `party`) and nobody else.
- `linesKey` on a critter: several critters share one list of lines without repeats.
- `#hash` previews for the parade, the rescue and a party. Looking at a party level saves nothing.
- Three new checks in `tests/run.js` (51 in all).

## 1.18.0 (2026-12-22)

For every game:

- A phone held sideways shows a "Turn me back!" screen over the game, and the clock waits. Tablets and computers are left alone. `turn` sets its drawing and words.
- The win screen has one speaker and one line. The second message from 1.16 is gone.

Optional, all off unless a game sets them:

- With `casting.everyoneSpeaks`, the win screen goes to a rare critter who never spoke that round, else a good one who never spoke, else the hosts. `winChance` and `cameos` no longer decide it in those games (cameos still visit the lose screen).
- `host.lines.found` and guest `lines.found`: reactions to finding a critter, with `{name}` for who it was, mixed in with `place`.
- `sceneLabels`: a few faint words over a background.
- `notes`: a popup on the front screen, once ever or once a year on a day. `streak`: a popup after every N dailies in a row. `parade`: critters march past after every N rounds in a row with three stars. `takeover`: someone barges across the screen mid round. `host.poke`: the host loses patience when poked.
- `{n}` in a milestone quote is the level count.
- Reset progress also clears seen notes and the three star count.
- Eight new checks in `tests/run.js` (48 in all).

## 1.17.0 (2026-12-22)

Battery, sound and upkeep, for every game with no options. Nothing about the puzzles, rules or saves changes.

- The game rests: after 20 seconds without a touch, the endless animations (host face, background, title, sparkles) each finish the loop they are in and stop. Any touch starts them again. The host still talks now and then. What is behind an open popup holds still too.
- Milestone confetti is a full burst for 8 seconds, then a light drift of under 40 pieces, and stops when the game rests. It used to keep about 240 falling for as long as the screen was open.
- Sound is set up only until it is running, instead of on every tap, and sleeps while the app is in the background. The next touch starts it again. Not heard on a real iPhone: use `#sounddebug` if anything is silent.
- Placing a critter measures the page 4 times instead of about 10, and a move is saved once instead of up to three times.
- New `tools/check-game.js` finds typos in a game's files: drawings, colors, places, tiers, pictures, voices, levels, setting names, stamps and long dashes. `tools/sync.sh` runs it, and now also keeps the template's stamps and `engine/version.js` current.
- Fix: a solid speech bubble no longer has a line across its tail (new in 1.15.0). See-through bubbles are unchanged.
- Removed: a timer that did nothing, unused functions (`nl`, `fmt`, `tick`, `updateHintct`) and unused styles (`.nope`, `.spark`, `.quote`, `.ver`, `.fpic`).
- Eight new checks in `tests/run.js` (40 in all).

## 1.16.1 (2026-12-22)

- With `casting.everyoneSpeaks`, the win screen shows only one guest still waiting (one of the rarest tier), so it does not need scrolling.

## 1.16.0 (2026-12-22)

- New `casting.everyoneSpeaks` (off unless a game sets it): critters in the "always" tier with lines always say one when placed. A guest kept quiet by `casting.placeChance` leaves the hosts to speak, then takes a later miss or mark, or the win screen. A cast entry can also set `talkArt`, a second drawing used while it talks.

## 1.15.0 (2026-12-22)

- New `theme.bubbleOpacity` (default 1, so nothing changes unless a game sets it): the host's speech bubble during a puzzle can be see-through. Only the background fades, not the words.

## 1.14.0 (2026-12-22)

For every game, no options. No puzzle changes, and saved games carry over.

- The daily puzzle and a level are now saved separately, so opening a level no longer erases a daily in progress, or the other way around. The Daily button picks the daily back up instead of starting it over. Continue opens the level in progress, or today's daily if there is none.
- Saved up hints are shared by both rounds and can only be spent once.
- The Levels screen opens at the current level. After leaving a level it stays at that one.
- Four new checks in `tests/run.js` (31 in all).

## 1.13.2 (2026-12-22)

Fixes for every game, on top of 1.13.1. No puzzle changes.

- 10x10 puzzles are made about 12 times faster, so winning no longer freezes the celebration (slowest seen: about 0.1 seconds, was about 1 to 2). Every puzzle checked is identical to before.
- When the phone's storage is full, old stored puzzles are cleared and the save is tried again. If it still fails, a message says so (`text.saveFail`). Puzzles are no longer stored on the phone at all.
- The backup save is now also made after every round, and odd or missing pieces of a save are repaired.
- Tap, undo, tap is a mark again, not a guess that costs a life.
- A swipe whose end the phone never reports no longer blocks later swipes (new in 1.13.1).
- The home screen shows the right day when the app comes back or stays open past midnight.
- Play on, from the milestone button on the Levels screen, goes to the first level not beaten yet and keeps its board.
- The milestone button shows the last milestone reached and follows `finale.every` and `milestones` (0 and none hide it).
- Reset progress also clears banked hints and the backup.
- `rules.autoMarks` now sets where Auto mark starts for a new player, and `rules.hints: 0` gives no free hint.
- A drawing with an error in it shows the plain face instead of stopping the game.
- Tests: `node tests/run.js ../Game` plays the game and says pass or fail (27 checks), including a lock on 1,530 puzzles of the shipped games. `tests/screens.js` is repaired and can compare two runs. `taps.js` and `stars.js` are now part of `run.js`.

## 1.13.1 (2026-12-22)

Fixes for every game.

- With Reduce Motion on, the board no longer disappears. Falling confetti is off too.
- A win or lose popup no longer lands on another level after you leave.
- A puzzle that fails to open is rebuilt once, and the loading screen never sticks.
- A second finger no longer drags X's across the board.
- A saved board that does not match its puzzle starts fresh.
- A damaged save is set aside and the last good copy is used.

## 1.13.0 (2026-12-22)

Keeping saved progress safe. Every game.

- Fix: opening the game and leaving without tapping Continue no longer erases the saved game.
- The game checks its own build number when opened or brought back, and reloads from the home screen if a newer one is out. No need to delete and re-add the Home Screen shortcut.
- Settings, Move progress: copy a save code, or paste one to restore.
- The game asks the phone to keep its storage.
- New `tools/stamp.sh` puts the build number on the game's own files. `sync.sh` runs it; run it after changing `build`.

## 1.12.0 (2026-12-22)

Changes for every game. Critters without `lines` behave as before.

- A critter with `lines` now says one every time it is placed, including by a hint (`casting.placeChance` defaults to 1). One that starts on the board says hi a moment after the host.
- New `cats[].winLines`: heard only on the win screen. `casting.winChance` defaults to 0.15, so the hosts take most wins.
- Small talk about marks, undo and waiting holds for 4 seconds after a critter line.

## 1.11.1 (2026-12-22)

Fix: an About page with no photo no longer shows an empty picture frame.

## 1.11.0 (2026-12-22)

New options for casting, places and critter lines. A game without them plays as before.

- `casting`: each puzzle gets its own cast. `cats[].tier` is `always`, `fave`, `good` or `rare`, and `casting.mix` says how many of the last three each board size gets. Everyone takes a turn, and replaying a puzzle shows the same cast.
- `places`: levels take places in turn (the daily puzzle too). `cats[].places` and `cameos[].places` limit who appears where. A place can name `scenes`, drawn behind the host from `CRITTERS.scenes` (id to SVG, viewBox 400x350).
- `cats[].lines`: board critters talk. `casting.placeChance` is how often a placed critter comments, `casting.winChance` how often one takes the win screen. All of a critter's lines are heard before any repeats.
- `gag`: a character who can take over after a wrong guess, then bolts. Its id works as a test hash.
- A cameo with no `line` uses the lines of the matching critter.

## 1.10.0 (2026-12-21)

New option: dark mode. A game without `theme.dark` looks and works exactly as before.

- `theme.dark`: the colors that differ in dark mode (any `theme` key, such as background, ink, accent, card, gradient, candy, palette), plus `floaters` for the background emoji. When it is set, Settings gets a "Dark mode" switch.
- `theme.mode`: `"light"` (default) or `"dark"`, the look a new player starts with. The player's own choice is saved in `S.mode` and wins from then on. It survives Reset progress.
- The dark look: soft text, darker popups and bubbles, cream X marks, a warm glow behind the big critter faces (they have dark outlines), and gentler flashes when a level is won.

## 1.9.0 (2026-12-20)

New option for the milestone and finale screens. Existing games look the same.

- A finale or milestone `quote` can now be a list. Each time the screen opens, one item is picked at random. A plain string still works as before.

## 1.8.2 (2026-12-20)

Timing change for every game, no option.

- The end of round screen now opens 2.2 seconds after the last cat lands (was 0.95 seconds), so the host's reaction to the last square can be read. The cannons, flash and win sound still fire at once; the star dings and the winner's voice follow the screen.

## 1.8.1 (2026-12-20)

Sound fix for every game, no options.

- Audio now restarts from any state except "running" (iOS also uses "interrupted", for example after switching apps), and a silent buffer is played inside every touch to unlock audio on iPhone. Before, the context only resumed from "suspended".
- Test hash `#sounddebug`: shows a small readout at the bottom of the screen (Sound setting, audio state and time, session type, contexts made, resumes, sounds played, last error).
- Could not be heard or tested on a real iPhone here; the cause of the reported silence was not confirmed.

## 1.8.0 (2026-12-20)

Two new options. Both default to doing nothing, so existing games look and play as before.

- `rare.winLines` and `rare.loseLines`: on a level where the rare critter showed up on the board, it speaks on the win screen or the lose screen, picking one of these lines at random. It takes the place of the usual speaker.
- Milestone `offset`: a milestone matches a level count where `count % every === offset` (default 0). `{ every: 500, offset: 250 }` is levels 250, 750, 1250 and so on. The biggest matching `every` still wins, and a milestone's test hash opens the first matching level.

## 1.7.1 (2026-12-20)

- Board lines softened: inside a region the line is a little darker than in 1.7.0 (28 percent), and between regions it is thinner and lighter (about 1.5 px, 58 percent). Halfway between the old uniform lines and 1.7.0.

## 1.7.0 (2026-12-20)

- Board lines: the line between two squares of the same region is now fainter, and the line between squares of different regions is darker, so the colored regions read as clear shapes. The board's outer border is unchanged. Lines use the theme `ink` color. This applies to every game, with no option.

## 1.6.4 (2026-12-20)

- Fix: smart wrap no longer glues a lone capital letter (other than "A" and "I"), such as the "X" in "put an X where", to the word after it. That glue is what made the Help line break after "Tap a square to put". The Help list is back to the 1.6.1 behavior otherwise (balanced sentence blocks), which undoes the 1.6.3 change that could leave "can't go." alone on a line.

## 1.6.3 (2026-12-20)

- Fix: the 1.6.2 Help change split "Double tap" across two lines. The Help list is back to one block per sentence, and those blocks now fill each line before wrapping instead of balancing their lines, so "Tap a square to put an X where" fills the first line. Everything else keeps balanced wrapping.

## 1.6.2 (2026-12-20)

- Fix: on the milestone screens (every 100 levels, and bigger ones), the paper confetti burst now flies behind the quote, the words and the buttons, like the falling confetti already did. It used to cover the quote for its first two seconds.
- Fix: on iPhone (iOS 17 and later) the sounds now play with the ringer switched off. The page asks for the "playback" audio session while Sound is on; that also pauses other playback, such as music, while the game makes sounds. With Sound off in Settings the page uses "ambient" and leaves other audio alone. Could not be heard or tested on a real iPhone here.
- Fix: in the Help list, an item with two sentences now flows as one balanced paragraph instead of breaking each sentence on its own, so the last line no longer breaks oddly after a few words.

## 1.6.1 (2026-12-19)

- The How to play text and the tip under the board are reworded to sound natural ("Every row gets exactly one critter. Every column gets one too. So does every colored region."). Wording only, in the engine defaults and the template `config.js`.
- Fix: in the Help list, a bullet whose first sentence wrapped to two lines put the bullet next to the second line. Sentence blocks now align to the top.

## 1.6.0 (2026-12-19)

- Gameplay: a double tap on an X (or an auto mark) now makes a critter try, like a double tap on an empty square. The first tap still acts at once (the X comes off), and a second tap within `rules.doubleTapMs` puts it back and makes the guess. This applies to every game, with no option.

## 1.5.2 (2026-12-19)

- The double tap window is now 450 ms (was 350 ms), a little more room for a relaxed double tap. Games can still set `rules.doubleTapMs`.

## 1.5.1 (2026-12-19)

- Fix: the double tap window is now 350 ms (was 220 ms). On a real phone a normal double tap is slower than 220 ms, so the second tap counted as "remove the X" and no critter was ever placed. Games can still set `rules.doubleTapMs`.

## 1.5.0 (2026-12-19)

- New option `text.winTitles`: a list of three win titles, used for 1, 2 and 3 stars, so a game can save its best word for a flawless win. Empty (the default) keeps using `winTitle` for every win, so no game changes.

## 1.4.0 (2026-12-19)

- Double tap is now the only way to play, in every game. A single tap marks an X, tapping an X (even long after) removes it and never makes a guess, and a fast second tap within `rules.doubleTapMs` (220 ms) places a critter.
- Removed the "tap cycle" mode, the Controls row in Settings, `rules.controls` and `text.tipCycle`. Saved `controls` values and old config keys are ignored, so no game has to change.
- How to play now says "Double tap to place one."

## 1.3.0 (2026-12-19)

Four new options. Every default does nothing, so existing games look and play exactly as before (Ruedoku was compared screen by screen on 1.2.1 and 1.3.0 and all 13 screens are identical).

- `host.duo` (duo host): after one speaker talks, the `partner` (a guest by name) or the host may answer a moment later in the same bubble, like two hecklers. Settings: `enabled`, `partner`, `chance` (default 0.6), `gap` in ms (default 2600). A reply uses lines named like `winReply` if they exist, otherwise the normal lines for that moment.
- Guest `weight` (default 1): a guest with a bigger weight speaks more often. With no weights set the picks are unchanged.
- `critterOrder: "shuffle"`: each level and each daily puzzle deals its critters from the whole `cats` list (the same deal every time for the same puzzle), so a game can have many more critters than the biggest board. The default `"fixed"` keeps one critter per region number.
- `showVersion: true` puts a small stamp (game name, its `build`, engine version) under the subtitle on the home screen, so you can tell at a glance whether a phone has the newest copy. Default false.
- Long titles now shrink to fit: a title of more than 7 letters (spaces not counted) is scaled down in proportion, so "Boobadoku" fits a phone screen. Titles of 7 letters or fewer are unchanged.
- Voice styles: a voice in `audio.voices` may set `style` to `"bark"`, `"squawk"`, `"chirp"` or `"squeak"` (default `"meow"`). `f`, `d` and `g` work as before; `bend` is used only by the meow. Sounds are synthesized and could not be heard when this was built, so each game must tune them by ear.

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
