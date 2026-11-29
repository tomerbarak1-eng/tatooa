/* TATOOA accessibility menu. No dependencies, no network.
   Adds a button ("נגישות") that opens a small panel: text size, high contrast, underlined links,
   readable font, stop animations, stronger focus ring. Choices are kept in localStorage.
   It is an extra aid: the pages themselves are written to be accessible without it (see the
   accessibility statement, #/accessibility). */
(() => {
  'use strict';

  const KEY = 'tatooa.a11y.v1';
  const SCALES = [1, 1.15, 1.3, 1.5];
  const OPTS = [
    { id: 'hc', cls: 'a11y-hc', label: 'ניגודיות גבוהה' },
    { id: 'links', cls: 'a11y-links', label: 'הדגשת קישורים' },
    { id: 'font', cls: 'a11y-font', label: 'גופן קריא' },
    { id: 'nomotion', cls: 'a11y-nomotion', label: 'עצירת אנימציות' },
    { id: 'focus', cls: 'a11y-focus', label: 'הדגשת פוקוס' }
  ];

  const root = document.documentElement;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  // ---- state ----
  const state = { scale: 0 };
  OPTS.forEach(o => { state[o.id] = false; });
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* private mode: run without saving */ }
  if (stored) {
    state.scale = Math.min(Math.max(Number(stored.scale) || 0, 0), SCALES.length - 1);
    OPTS.forEach(o => { state[o.id] = !!stored[o.id]; });
  } else if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
    state.nomotion = true;            // respect the operating-system setting by default
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }

  // ---- UI ----
  const wrap = el('div', 'a11y');
  const btn = el('button', 'a11y-btn');
  btn.type = 'button';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'a11yPanel');
  // Round icon-only button, taken from Shiri's design (PR #6). The name comes from aria-label and title.
  btn.setAttribute('aria-label', 'תפריט נגישות');
  btn.title = 'תפריט נגישות';
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false"><circle cx="12" cy="4.2" r="2.2" fill="currentColor"/><path d="M4 8.5h16M12 8.5v5.5m0 0-3.5 6.5M12 14l3.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const panel = el('div', 'a11y-panel');
  panel.id = 'a11yPanel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'a11yTitle');
  const title = el('h2', '', 'תפריט נגישות'); title.id = 'a11yTitle';

  const sizeRow = el('div', 'a11y-row');
  const sizeLbl = el('span', '', 'גודל טקסט: '); sizeLbl.id = 'a11ySizeLbl';
  const sizeOut = el('output', '', '100%'); sizeLbl.append(sizeOut);
  const sizeBox = el('div', 'a11y-size'); sizeBox.setAttribute('role', 'group'); sizeBox.setAttribute('aria-labelledby', 'a11ySizeLbl');
  const smaller = el('button', '', 'א−'); smaller.type = 'button'; smaller.setAttribute('aria-label', 'הקטנת טקסט');
  const bigger = el('button', '', 'א+'); bigger.type = 'button'; bigger.setAttribute('aria-label', 'הגדלת טקסט');
  sizeBox.append(smaller, bigger); sizeRow.append(sizeLbl, sizeBox);

  const optBtns = {};
  const optEls = OPTS.map(o => {
    const b = el('button', 'a11y-opt', o.label); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
    optBtns[o.id] = b; return b;
  });

  const foot = el('div', 'a11y-foot');
  const reset = el('button', 'a11y-reset', 'איפוס הגדרות'); reset.type = 'button';
  const stmt = el('a', '', 'הצהרת נגישות'); stmt.href = '#/accessibility';
  foot.append(reset, stmt);
  const live = el('p', 'sr-only'); live.setAttribute('role', 'status');

  panel.append(title, sizeRow, ...optEls, foot, live);
  wrap.append(btn, panel);              // DOM order = tab order; CSS shows the panel above the button
  document.body.append(wrap);

  // ---- apply ----
  function apply(announce) {
    root.style.setProperty('--a11y-scale', String(SCALES[state.scale]));
    OPTS.forEach(o => {
      root.classList.toggle(o.cls, state[o.id]);
      optBtns[o.id].setAttribute('aria-pressed', String(state[o.id]));
    });
    sizeOut.textContent = Math.round(SCALES[state.scale] * 100) + '%';
    smaller.disabled = state.scale === 0;
    bigger.disabled = state.scale === SCALES.length - 1;
    save();
    if (announce) live.textContent = announce;
  }

  smaller.addEventListener('click', () => { state.scale = Math.max(0, state.scale - 1); apply('גודל הטקסט ' + Math.round(SCALES[state.scale] * 100) + '%'); });
  bigger.addEventListener('click', () => { state.scale = Math.min(SCALES.length - 1, state.scale + 1); apply('גודל הטקסט ' + Math.round(SCALES[state.scale] * 100) + '%'); });
  OPTS.forEach(o => optBtns[o.id].addEventListener('click', () => {
    state[o.id] = !state[o.id];
    apply(o.label + (state[o.id] ? ' פעיל' : ' כבוי'));
  }));
  reset.addEventListener('click', () => {
    state.scale = 0; OPTS.forEach(o => { state[o.id] = false; });
    apply('כל הגדרות הנגישות אופסו');
  });

  // ---- open / close ----
  function setOpen(open, returnFocus) {
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) { (smaller.disabled ? bigger : smaller).focus(); }
    else if (returnFocus) btn.focus();
  }
  btn.addEventListener('click', () => setOpen(panel.hidden, false));
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { e.stopPropagation(); setOpen(false, true); } });
  stmt.addEventListener('click', () => setOpen(false, false));

  apply();
})();
