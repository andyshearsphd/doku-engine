/*
 * GAME SETTINGS (template)
 * ------------------------------------------------------------
 * This is the file you edit to make a new game. Everything is optional: delete any line and the
 * engine uses a built in default. Words, critters, colors and the name all live here.
 * The drawings live in critters.js. Photos and sounds go in the assets folder.
 *
 * After editing, save and refresh the page.
 */
window.CONFIG = {

  /* Your game's own version. Bump it each time you push. */
  build: "v1",

  /* ---------- Name ---------- */
  title: "My Doku",
  subtitle: "Hosted by Blob",
  /*
   * The seed decides every puzzle, and together with the title it names the saved progress on the phone.
   * Once a game is in someone's hands, never change the seed or the title.
   */
  seed: "my-doku-2026",

  /* ---------- Colors ---------- */
  theme: {
    background: "#fff1f8",
    ink: "#3b2f4a",        // text, outlines and thick region borders
    accent: "#ff5fa2",     // headings
    accent2: "#ffd84d",    // stars and highlights
    card: "#ffffff",       // popup background
    gradient: ["#fff1f8", "#f1ecff", "#e3f8ff"],   // the soft background
    candy: ["#ff7eb6", "#ffa94d", "#ffc61a", "#3ddbc0", "#58c9ff", "#a07bff"],   // title letters and level buttons
    /* One color per board region. Needs at least 10 colors (the biggest board). */
    palette: ["#ff9ab5", "#ffc27a", "#ffe66d", "#8ee4a4", "#6ee7f0", "#5aa0ff", "#a672ee", "#ff9de6", "#f2b88a", "#7edcc1"],
    font: 'ui-rounded, "SF Pro Rounded", -apple-system, system-ui, "Helvetica Neue", sans-serif',
    fontFile: "",
    icon: "assets/icon.png",  // home screen icon, 180x180
    mode: "light",            // the look a new player starts with: "light" or "dark"
    /* Dark mode: only what differs from the colors above. Delete this block for no dark mode (and no switch in Settings). */
    dark: {
      background: "#21162e", ink: "#130b1c", accent: "#ff86b3", accent2: "#e8b94a", card: "#352546",
      gradient: ["#21162e", "#2b1b3b", "#182636"],
      candy: ["#f0629a", "#f28a55", "#f2bd4e", "#3fc0a6", "#6f8df2", "#ab7cec"],
      palette: ["#d4607c", "#d98645", "#dcbc55", "#4c9a68", "#46b3b3", "#4a74c4", "#8259c2", "#c26bb8", "#94654e", "#a3bd62"]
    }
  },

  icons: {
    life: "🐟", hint: "💡", undo: "↩", mark: "×",
    confetti: ["🐾", "💖", "✨", "🐟", "⭐"],
    floaters: ["🐾", "✨", "💖", "⭐"]
  },

  /* ---------- The critters ---------- */
  /*
   * One critter per board region, going around the list in order.
   *   name:  shown in the win popup
   *   art:   a drawing id from critters.js (or leave out and use image or color)
   *   image: a photo for this critter instead of a drawing
   *   color: used only by the plain fallback drawing
   *   line:  optional extra sentence in the win popup (used when the host is off)
   */
  cats: [
    { name: "Blob", art: "blob", color: "#ffb36b", image: "", line: "" },
    { name: "Mint", art: "mint", color: "#8ee4a4", image: "", line: "" },
    { name: "Sky",  art: "sky",  color: "#8fc4ff", image: "", line: "" },
    { name: "Plum", art: "plum", color: "#c9a6f2", image: "", line: "" }
  ],
  photoShape: "rounded",

  /* ---------- The host ---------- */
  /*
   * The host is the big animated critter on the home screen and the face next to the board.
   * Moments: welcome, start, daily, back, place, mark, wrong, hint, undo, idle, win, lose.
   * Each moment takes a list of lines, picked at random. A moment with no lines is skipped.
   * Guests are other critters that sometimes speak instead of the host.
   */
  host: {
    enabled: true,
    name: "Blob",
    art: "blob",
    images: [],
    photoChance: 0.3,
    hostChance: 0.45,
    lines: {
      welcome: ["Hi! Ready to play?", "Welcome back!"],
      start: ["Here we go.", "Let's do this."],
      daily: ["Today's puzzle!", "A fresh one for today."],
      back: ["Where were we?", "Back at it."],
      place: ["Nice one.", "That fits."],
      mark: ["Good thinking.", "Rule it out."],
      wrong: ["Oops.", "Not there."],
      hint: ["Here's a nudge.", "Look closely."],
      undo: ["No problem.", "Take it back."],
      idle: ["Still thinking?", "Take your time."],
      win: ["You did it!", "Perfect."],
      lose: ["Next time!", "So close."]
    },
    guests: [
      {
        name: "Mint", art: "mint",
        lines: {
          welcome: ["Hey there."], start: ["Good luck."], win: ["Nicely done."], lose: ["Try again."], wrong: ["Hmm, no."]
        }
      }
    ]
  },

  /* ---------- Sounds ---------- */
  /*
   * Each critter's voice is synthesized from these numbers. Keys are lowercase names.
   *   f: pitch in Hz   d: length in seconds   g: loudness   bend: how far the pitch swoops
   * sadVoices: who sometimes cries out when you place a wrong critter.
   */
  audio: {
    voices: {
      "default": { f: 600, d: 0.35, g: 1, bend: 1.25 },
      blob: { f: 600, d: 0.35, g: 1, bend: 1.25 },
      mint: { f: 480, d: 0.3, g: 1.2, bend: 1.2 }
    },
    sadVoices: ["blob", "mint"]
  },

  /* ---------- Cameos (optional) ---------- */
  /*
   * After a round, each cameo has this chance (0.01 = 1 percent) to take over the speech bubble.
   * Test one by opening the page with #hash on the end, for example index.html#sky
   */
  // Optional. A fresh cast per puzzle. Give each critter a tier ("always", "fave",
  // "good", "rare"); mix says how many fave, good and rare each board size gets.
  // cats[].lines makes a placed critter talk (placeChance, 1 = every time). winChance is how
  // often one takes the win screen, using cats[].winLines (only ever heard there) if it has any.
  casting: { enabled: false, mix: {}, placeChance: 1, winChance: 0.15 },

  // Optional. Puzzles take places in turn. cats[].places and cameos[].places list the ids.
  // scenes are ids in CRITTERS.scenes (SVG strings, viewBox 400x350).
  places: [],   // [{ id: "home", name: "Home", scenes: ["porch"] }]

  // Optional. Someone who can take over after a wrong guess, then bolts.
  gag: { enabled: false, name: "", art: "", places: [], chance: 0.35, lines: [] },

  cameos: [
    // { name: "Sky", art: "sky", chance: 0.01, hash: "sky", line: "I was not supposed to be here." }
  ],

  /* ---------- Rare critter on the board (optional) ---------- */
  /*
   * Very rarely a region shows this critter instead of a normal one. It is never the first or last
   * one found, and the host reacts with "line". Words between stars come out bold.
   */
  rare: {
    enabled: false,
    name: "Plum",
    art: "plum",
    chance: 0.001,
    hash: "rare",
    line: "Wait, *you* are on the board?!",
    winLines: [],    // optional: on a level where this critter showed up, it speaks on the win screen (one picked at random)
    loseLines: []    // same for the lose screen
  },

  /* ---------- About page (optional) ---------- */
  about: {
    photo: "",
    caption: "",
    paragraphs: ["This game was made with doku-engine.", "Edit this text in config.js."]
  },

  rules: {
    allowDiagonalTouch: false,
    lives: 3, hints: 1,   // hints: what a round started with no hints gets (0 for none). Unused ones are kept, and a 3 star win adds one
    autoMarks: false,      // the starting choice for Auto mark. The player's own choice in Settings wins from then on
    unlockAll: false,      // true opens every level, handy while testing
    doubleTapMs: 450       // how fast (in ms) the second tap must come to place a critter. Raise it if double taps are missed
  },

  /* ---------- Words ---------- */
  text: {
    play: "Play", continueGame: "Continue", daily: "Daily puzzle", levels: "Levels",
    settings: "Settings", help: "How to play",
    winTitle: "You did it!",
    winTitles: [],         // optional: three titles for 1, 2 and 3 stars, for example ["You made it!", "You did it!", "Perfect!"]. Empty uses winTitle for all
    loseTitle: "Out of lives!", loseText: "",
    next: "Next level", retry: "Try again", backToLevels: "Levels",
    loading: "Setting up the board...",
    celebrate: "{name} approves.",
    howTo: [
      "Every row gets exactly one critter.",
      "Every column gets one too.",
      "So does every colored region.",
      "Tap a square to put an X where a critter can't go. Double tap to place one there."
    ],
    noTouch: "No two critters can sit next to each other, not even diagonally.",
    tipDouble: "Tap to mark {mark}, double tap for a critter",
    saveFail: "Your progress is not being saved. This phone may be out of storage.",   // shown at the top if saving stops working
    smartWrap: true,   // keeps short words with the next word and breaks between sentences. false turns it off
    combo: ["", "", "Nice!", "Great!", "Awesome!", "Wonderful!", "Amazing!", "UNREAL!"]
  },

  /* ---------- Levels ---------- */
  /*
   * Leave "levels" out to get the built in climb (12 levels, 4x4 up to 10x10), and after the last
   * written level the engine keeps generating new ones forever.
   * To write your own, each level looks like:
   *   { size: 6, starter: false, maxTier: 3, title: "Level 5", message: "Shown when cleared", image: "" }
   * size 4 to 10, starter gives one free critter, maxTier 1 (easiest) to 4 (hardest).
   */

  daily: { enabled: true, size: 7, messages: [] },

  /* ---------- Milestone screens ---------- */
  finale: {
    every: 100,                         // a screen after every 100 levels cleared. 0 turns it off
    hash: "finale",                     // open index.html#finale to preview it
    buttonLabel: "A little something",
    title: "You Won!",
    sub: "(or at least you beat {n} levels)",
    quote: "You are a champion.",
    more: "I know you will want to play more.",
    playOn: "Play on"
  },
  /*
   * Bigger milestones override the finale. Each can set art (a critter) and name.
   * "every" with an optional "offset" matches level counts where count % every === offset.
   * { every: 500, offset: 250 } is levels 250, 750, 1250 and so on. The biggest "every" that matches wins.
   */
  milestones: [
    // { every: 1000, hash: "big", art: "plum", name: "Plum", quote: "One thousand levels!" }
  ]
};
