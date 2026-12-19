/*
 * CRITTER ART
 * ------------------------------------------------------------
 * One drawing function per critter. Each takes anim (true = animated) and returns an SVG string
 * with a 100 x 100 viewBox. config.js refers to them by id, for example art: "blob".
 *
 * Optional class names the engine animates when anim is true:
 *   r-head (head tilt), r-eye (blink), r-pupil (eye drift), r-earL (ear twitch), r-star (pulse)
 *
 * Replace these placeholder blobs with your own critters. Ask for a drawing per critter, or use
 * photos instead (image: "assets/name.jpg" in config.js).
 */
(function () {
  var ink = '#3b2f4a';
  function blob(body, belly, spots) {
    return function (anim) {
      var st = 'stroke="' + ink + '" stroke-width="3.2" stroke-linejoin="round"';
      return '<svg' + (anim ? ' class="rue-anim"' : '') + ' viewBox="0 0 100 100" aria-hidden="true"><g class="r-head">' +
        '<g class="r-earL"><circle cx="24" cy="26" r="12" fill="' + body + '" ' + st + '/></g>' +
        '<circle cx="76" cy="26" r="12" fill="' + body + '" ' + st + '/>' +
        '<ellipse cx="50" cy="58" rx="40" ry="34" fill="' + body + '" ' + st + '/>' +
        (spots ? '<circle cx="30" cy="40" r="6" fill="' + spots + '" opacity=".6"/><circle cx="70" cy="42" r="5" fill="' + spots + '" opacity=".6"/>' : '') +
        '<ellipse cx="50" cy="72" rx="18" ry="12" fill="' + belly + '"/>' +
        '<g class="r-eye"><ellipse cx="35" cy="54" rx="7" ry="8.5" fill="#fff" stroke="' + ink + '" stroke-width="1.8"/><g class="r-pupil"><circle cx="36" cy="55" r="4" fill="' + ink + '"/></g></g>' +
        '<g class="r-eye"><ellipse cx="65" cy="54" rx="7" ry="8.5" fill="#fff" stroke="' + ink + '" stroke-width="1.8"/><g class="r-pupil"><circle cx="64" cy="55" r="4" fill="' + ink + '"/></g></g>' +
        '<ellipse cx="50" cy="66" rx="4" ry="3" fill="' + ink + '"/>' +
        '<path d="M50 69 Q46 75 41 72 M50 69 Q54 75 59 72" fill="none" stroke="' + ink + '" stroke-width="2.4" stroke-linecap="round"/>' +
        '</g></svg>';
    };
  }
  window.CRITTERS = {
    art: {
      blob: blob('#ffb36b', '#ffe3b3', '#ff8f3f'),
      mint: blob('#8ee4a4', '#d9f7e0', ''),
      sky: blob('#8fc4ff', '#dcecff', '#5aa0ff'),
      plum: blob('#c9a6f2', '#eadcfb', '')
    },
    /* the faces that drift around in the background, in order */
    background: ['blob', 'mint', 'sky', 'plum']
  };
})();
