/* TATOOA accessibility toolbar.
   A floating button opens a panel of display adjustments (text size, contrast, grayscale, link highlight,
   readable font, line spacing, stop animations) and a link to the accessibility statement (הצהרת נגישות).
   Choices are stored in localStorage (try/catch: it can be blocked) and applied as classes on <html>.
   Note: the toolbar supplements an accessible site, it does not replace it. The site itself must still follow
   Israeli Standard 5568 / WCAG (see the statement in index.html). */
(() => {
  'use strict';

  const KEY = 'tatooa.a11y.v1';
  const SIZES = [100, 115, 130, 150];           // html font-size, in percent
  const TOGGLES = [
    { id: 'contrast', cls: 'a11y-contrast', label: 'ניגודיות גבוהה' },
    { id: 'invert',   cls: 'a11y-invert',   label: 'היפוך צבעים (מצב כהה)' },
    { id: 'gray',     cls: 'a11y-gray',     label: 'גווני אפור' },
    { id: 'links',    cls: 'a11y-links',    label: 'הדגשת קישורים' },
    { id: 'font',     cls: 'a11y-font',     label: 'גופן קריא' },
    { id: 'spacing',  cls: 'a11y-spacing',  label: 'ריווח שורות ואותיות' },
    { id: 'still',    cls: 'a11y-still',    label: 'עצירת אנימציות' }
  ];

  const html = document.documentElement;
  let state = { size: 0 };
  TOGGLES.forEach(t => { state[t.id] = false; });
  try { const raw = localStorage.getItem(KEY); if (raw) state = Object.assign(state, JSON.parse(raw)); } catch (e) { /* blocked: keep defaults */ }
  if (!(state.size >= 0 && state.size < SIZES.length)) state.size = 0;

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

  function apply() {
    html.style.fontSize = SIZES[state.size] === 100 ? '' : SIZES[state.size] + '%';
    TOGGLES.forEach(t => html.classList.toggle(t.cls, !!state[t.id]));
  }
  apply();

  // ---- UI ----
  const root = el('div', 'a11y');
  const btn = el('button', 'a11y-btn');
  btn.type = 'button';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'a11yPanel');
  btn.setAttribute('aria-label', 'תפריט נגישות');
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">' +
    '<circle cx="12" cy="4.2" r="2.2" fill="currentColor"/>' +
    '<path d="M4 8.5h16M12 8.5v5.5m0 0-3.5 6.5M12 14l3.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  const panel = el('div', 'a11y-panel');
  panel.id = 'a11yPanel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'כלי נגישות');
  panel.hidden = true;

  const title = el('h2', 'a11y-title', 'כלי נגישות');
  title.tabIndex = -1;
  panel.appendChild(title);

  // Text size row
  const sizeRow = el('div', 'a11y-size');
  const sizeLabel = el('span', 'a11y-size-label', 'גודל טקסט');
  const minus = el('button', 'a11y-opt a11y-step', 'א−');
  const plus = el('button', 'a11y-opt a11y-step', 'א+');
  const sizeVal = el('output', 'a11y-size-val');
  minus.type = plus.type = 'button';
  minus.setAttribute('aria-label', 'הקטנת טקסט');
  plus.setAttribute('aria-label', 'הגדלת טקסט');
  sizeVal.setAttribute('aria-live', 'polite');
  sizeRow.append(sizeLabel, minus, sizeVal, plus);
  panel.appendChild(sizeRow);

  // Toggles
  const list = el('div', 'a11y-list');
  const toggleBtns = {};
  TOGGLES.forEach(t => {
    const b = el('button', 'a11y-opt', t.label);
    b.type = 'button';
    b.addEventListener('click', () => { state[t.id] = !state[t.id]; sync(); });
    toggleBtns[t.id] = b;
    list.appendChild(b);
  });
  panel.appendChild(list);

  const reset = el('button', 'a11y-opt a11y-reset', 'איפוס הגדרות');
  reset.type = 'button';
  const stmt = el('button', 'a11y-link', 'הצהרת נגישות');
  stmt.type = 'button';
  const close = el('button', 'a11y-close', 'סגירה');
  close.type = 'button';
  panel.append(reset, stmt, close);

  root.append(btn, panel);
  document.body.appendChild(root);

  function sync() {
    sizeVal.textContent = SIZES[state.size] + '%';
    minus.disabled = state.size === 0;
    plus.disabled = state.size === SIZES.length - 1;
    TOGGLES.forEach(t => toggleBtns[t.id].setAttribute('aria-pressed', state[t.id] ? 'true' : 'false'));
    apply(); save();
  }
  minus.addEventListener('click', () => { if (state.size > 0) { state.size--; sync(); } });
  plus.addEventListener('click', () => { if (state.size < SIZES.length - 1) { state.size++; sync(); } });
  reset.addEventListener('click', () => {
    state = { size: 0 };
    TOGGLES.forEach(t => { state[t.id] = false; });
    sync();
  });
  sync();

  function open() {
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    title.focus();
  }
  function shut(returnFocus) {
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    if (returnFocus) btn.focus();
  }
  btn.addEventListener('click', () => (panel.hidden ? open() : shut(true)));
  close.addEventListener('click', () => shut(true));
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { e.stopPropagation(); shut(true); } });
  document.addEventListener('click', e => { if (!panel.hidden && !root.contains(e.target)) shut(false); });

  // ---- Accessibility statement dialog (markup lives in index.html) ----
  const dlg = document.getElementById('a11yStatement');
  function openStatement(from) {
    if (!dlg) return;
    shut(false);
    dlg.returnTarget = from || btn;
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    dlg.querySelector('h2')?.focus();
  }
  stmt.addEventListener('click', () => openStatement(btn));
  document.querySelectorAll('[data-a11y-statement]').forEach(a =>
    a.addEventListener('click', e => { e.preventDefault(); openStatement(a); }));
  if (dlg) {
    dlg.querySelector('[data-a11y-close]')?.addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => { (dlg.returnTarget || btn).focus?.(); });
  }
})();
