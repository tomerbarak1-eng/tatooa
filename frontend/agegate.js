/* TATOOA age gate: a pop-up that asks "are you 18 or older?" on every new visit.
   - "18+" is remembered only in sessionStorage, so a new tab or a new visit asks again (a reload in the same tab does not).
   - "under 18" blocks the whole site for the rest of that session.
   It is a self-declaration, not a verification. Loaded from <head> so the page never flashes before the gate. */
(function () {
  'use strict';
  var KEY = 'tatooa.age.v1', root = document.documentElement, memory = null;
  function read() { try { return sessionStorage.getItem(KEY); } catch (e) { return memory; } }
  function write(v) { memory = v; try { sessionStorage.setItem(KEY, v); } catch (e) { /* storage blocked: the answer lives until the page closes */ } }

  if (read() === 'adult') return;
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
      write('adult');
      root.classList.remove('age-need', 'age-ask', 'age-minor');
      lock(false); gate.hidden = true;
      var main = document.getElementById('main'); if (main) main.focus({ preventScroll: true });
    }

    document.getElementById('ageYes').addEventListener('click', enter);
    document.getElementById('ageNo').addEventListener('click', function () { write('minor'); showBlocked(); });
    if (read() === 'minor') showBlocked(); else showAsk();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
