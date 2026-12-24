/* TATOOA age gate: a pop-up that asks "are you 18 or older?" every time the page is opened or reloaded.
   - Nothing is stored: the answer lives only until the page is reloaded or closed. Moving between screens (#/studio ...) does not ask again.
   - "under 18" blocks the whole site until the page is reloaded.
   It is a self-declaration, not a verification. Loaded from <head> so the page never flashes before the gate. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('age-need'); // CSS hides the page until init() has built the gate

  function init() {
    var gate = document.getElementById('ageGate');
    if (!gate) { root.classList.remove('age-need'); return; }
    var ask = gate.querySelector('[data-age="ask"]'), blocked = gate.querySelector('[data-age="blocked"]');
    var behind = Array.prototype.filter.call(document.body.children, function (n) {
      return n !== gate && n.tagName !== 'SCRIPT' && !n.classList.contains('a11y'); // the accessibility toolbar stays usable
    });
    function lock(on) { behind.forEach(function (n) { if (on) n.setAttribute('inert', ''); else n.removeAttribute('inert'); }); }

    function showAsk() {
      ask.hidden = false; blocked.hidden = true; gate.hidden = false;
      root.classList.add('age-ask'); lock(true);
      document.getElementById('ageYes').focus();
    }
    function showBlocked() {
      ask.hidden = true; blocked.hidden = false; gate.hidden = false;
      root.classList.remove('age-ask'); root.classList.add('age-minor'); lock(true);
      document.getElementById('ageBlockedTitle').focus();
    }
    function enter() {
      root.classList.remove('age-need', 'age-ask', 'age-minor');
      lock(false); gate.hidden = true;
      var main = document.getElementById('main'); if (main) main.focus({ preventScroll: true });
    }

    document.getElementById('ageYes').addEventListener('click', enter);
    document.getElementById('ageNo').addEventListener('click', showBlocked);
    showAsk();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
