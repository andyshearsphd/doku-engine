// Put the color of the strip behind the phone's clock into a game's index.html. iPhones read that color once, while the page
// opens, so it has to be right before anything else loads: a tiny script at the top of the page looks up whether the player
// saved light or dark. The colors, the starting mode and the save's name come from config.js. Run by tools/stamp.sh.
// Usage: node tools/bar.js path/to/game-repo
const fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2] || path.join(__dirname, '..')), file = path.join(dir, 'index.html');
const Engine = require(path.join(__dirname, '../engine/engine.js')), C = require('../tests/puzzle-list.js').loadConfig(dir);
const T = C.theme || {}, D = T.dark, first = (t) => (t.gradient && t.gradient.length ? t.gradient[0] : t.background);
const light = first(T), dark = D ? first(Object.assign({}, T, D)) : light, key = 'cat-puzzle-' + Engine.hashString(C.seed + '|' + C.title).toString(36);
if (![light, dark].every((c) => /^#[0-9a-f]{3,8}$/i.test(c))) { console.error('the first theme colors must look like #aabbcc'); process.exit(1); }
const line = `<script data-bar>(function(){var m="${D && T.mode === 'dark' ? 'dark' : 'light'}",d=document;try{m=JSON.parse(localStorage.getItem("${key}")).mode||m}catch(e){}var c=m==="dark"?"${dark}":"${light}",t=d.createElement("meta");t.name="theme-color";t.content=c;d.head.appendChild(t);d.documentElement.style.setProperty("--bar",c)})()</script>`;
let s = fs.readFileSync(file, 'utf8');
const spot = /<meta name="theme-color"[^>]*>|<script data-bar>.*?<\/script>/;
if (!spot.test(s)) { console.error('no theme-color line in ' + file); process.exit(1); }
s = s.replace(spot, () => line).replace(/<body style="background:[^"]*">/, '<body>');
fs.writeFileSync(file, s);
