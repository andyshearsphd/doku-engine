/* doku-engine: the page markup. Loaded before doku.js. Part of the engine, do not edit per game. */
(function () {
  var host = document.body;
  host.insertAdjacentHTML('afterbegin', `
<div id="app">
  <div id="bg"></div>

  <section id="home" class="screen">
    <h1 class="logo" id="homeTitle"></h1>
    <div class="sub" id="homeSub"></div>
    <div class="vertag" id="verTag"></div>
    <div class="hero" id="hero">
      <div class="herostage">
        <div class="heroav" id="heroAv"></div>
        <i class="sp s1">✨</i><i class="sp s2">⭐</i><i class="sp s3">✨</i><i class="sp s4">💖</i><i class="sp s5">✨</i>
      </div>
      <div class="bubble" id="heroSay"></div>
    </div>
    <div class="catrow hidden" id="homeCats"></div>
    <button class="btn yellow hidden" id="btnContinue"></button>
    <div class="mainbtns" id="mainBtns">
      <button class="btn" id="btnPlay"></button>
      <button class="btn teal" id="btnDaily"></button>
    </div>
    <div class="streak" id="streak"></div>
    <div class="homelinks">
      <button class="btn alt small" id="btnHelpHome"></button>
      <button class="btn alt small" id="btnSettingsHome"></button>
      <button class="btn alt small hidden" id="btnAlbumHome"></button>
      <button class="btn alt small" id="btnAboutHome">About</button>
    </div>
  </section>

  <section id="levels" class="screen">
    <div class="topbar">
      <button class="iconbtn" id="levelsBack">‹</button>
      <div class="title" id="levelsTitle"></div>
      <div style="width:44px"></div>
    </div>
    <div class="grid" id="levelGrid"></div>
    <button class="btn purple hidden" id="btnFinale" style="margin-top:18px"></button>
  </section>

  <section id="game" class="screen">
    <div id="scene" aria-hidden="true"></div>
    <div class="topbar">
      <button class="iconbtn" id="gameBack">‹</button>
      <div class="title" id="gameTitle"></div>
      <button class="iconbtn" id="btnHelpGame">?</button>
    </div>
    <div class="boardwrap"><div class="hostbar" id="hostbar"><div class="hostav" id="hostAv"></div><div class="hostright"><div class="lives" id="lives"></div><div class="bubble" id="hostSay"></div></div></div><div class="frame"><div class="board" id="board"></div></div></div>
    <div class="tiptext" id="tip"></div>
    <div class="controls">
      <button class="btn sky" id="btnUndo"></button>
      <button class="btn yellow" id="btnHint"></button>
      <button class="btn orange" id="btnRestart">↻</button>
    </div>
  </section>

  <section id="about" class="screen">
    <div class="aboutwrap">
      <div class="polaroid"><img id="aboutPic" alt="Rue"><div class="cap" id="aboutCap"></div><i class="sp s1">✨</i><i class="sp s2">⭐</i></div>
      <div class="abouttext" id="aboutText"></div>
      <button class="btn" id="aboutBack">Back</button>
    </div>
  </section>
  <section id="album" class="screen">
    <div class="topbar">
      <button class="iconbtn" id="albumBack">‹</button>
      <div class="title" id="albumTitle"></div>
      <div style="width:44px"></div>
    </div>
    <div class="sub" id="albumSub"></div>
    <div class="replays"><button class="btn small hidden" id="btnGrand"></button><button class="btn small hidden" id="btnShow"></button></div>
    <div id="albumGrid"></div>
  </section>
  <section id="finale" class="screen">
    <h1 class="logo" id="finaleTitle"></h1>
    <div id="finaleSub"></div>
    <div class="heroav" id="finaleHost"></div>
    <div id="finaleWho"></div>
    <div class="bubble up" id="finaleSay"></div>
    <p id="finaleMore"></p>
    <button class="btn" id="finaleBack"></button>
    <button class="btn alt" id="finaleLevels"></button>
  </section>

  <div class="overlay" id="ovWin"><div class="sheet" id="winSheet"></div></div>
  <div class="overlay" id="ovLose"><div class="sheet" id="loseSheet"></div></div>
  <div class="overlay" id="ovHelp"><div class="sheet" id="helpSheet"></div></div>
  <div class="overlay" id="ovSettings"><div class="sheet" id="settingsSheet"></div></div>
  <div class="overlay" id="ovNote"><div class="sheet" id="noteSheet"></div></div>
  <div class="overlay" id="ovParade"></div>
  <div class="overlay" id="ovChase"></div>
  <div class="overlay" id="ovFetch"></div>
  <div class="overlay" id="ovMini"></div>
  <div class="overlay" id="loading"><div id="loadingText"></div></div>
  <div id="takeover" aria-hidden="true"></div>
  <div id="toast" role="status"></div>
  <div id="turn"></div>
</div>
`);
})();
