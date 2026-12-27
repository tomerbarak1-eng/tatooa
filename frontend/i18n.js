/* TATOOA language switch (Hebrew <-> English).
   The site is written in Hebrew. This file swaps the text on the page for the English lines in i18n-en.js and turns the
   layout left-to-right. It works on the page itself (text, labels and everything app.js adds later), so the other files
   keep writing Hebrew. Text without an English line stays in Hebrew.
   - Any element with [data-lang-toggle] is a switch. The choice is remembered in this browser (tatooa.lang.v1).
   - Switching doesn't reload the page, so the simulation and the age answer are kept.
   - What people type (names, notes) sits in a [translate="no"] element and is left alone.
   - Text drawn on a canvas, confirm() and the like must ask for it: TatooaI18n.t('...'). Canvas code redraws on "tatooa:lang".
   Loaded from <head>, before the page is parsed, so an English visitor never sees Hebrew first. */
(function () {
  'use strict';
  var KEY = 'tatooa.lang.v1', HEB = /[\u0590-\u05FF]/, root = document.documentElement;
  var ATTRS = ['aria-label', 'title', 'alt', 'placeholder', 'aria-valuetext', 'abbr'];
  var MONTHS = 'ינואר|פברואר|מרץ|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר';
  var exact = new Map(), patterns = [];
  var lang = 'he';
  try { if (localStorage.getItem(KEY) === 'en') lang = 'en'; } catch (e) { /* storage blocked: Hebrew */ }

  /* ---------- dictionary ---------- */
  var tidy = function (s) { return s.replace(/\s+/g, ' ').trim(); };
  (window.TATOOA_EN || '').split('\n').forEach(function (line) {
    var at = line.indexOf(' => ');
    if (at < 1 || line[0] === '#') return;
    var he = tidy(line.slice(0, at)), en = line.slice(at + 4).replace(/\r$/, '');
    if (he.indexOf('{0}') < 0) { exact.set(he, en); return; }
    var order = [];
    var re = he.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\d)\}/g, function (_, n) { order.push(n); return '(.+?)'; });
    patterns.push({ re: new RegExp('^' + re + '$'), en: en, order: order, weight: he.replace(/\{\d\}/g, '').length });
  });
  patterns.sort(function (a, b) { return b.weight - a.weight; }); // the most specific sentence wins
  var MONTH = new RegExp('^(?:(\\d+) ב)?(' + MONTHS + ')(?: (\\d{4}))?$'); // "27 בדצמבר", "דצמבר 2026"

  function lookup(s) { // English for one phrase, or null
    if (!HEB.test(s)) return s;
    if (exact.has(s)) return exact.get(s);
    var m = MONTH.exec(s);
    if (m) return [m[1], exact.get(m[2]), m[3]].filter(Boolean).join(' ');
    m = /^(.+) (\d+)$/.exec(s); // numbered photos: "צוואר 2"
    if (m && exact.has(m[1])) return exact.get(m[1]) + ' ' + m[2];
    for (var i = 0; i < patterns.length; i++) {
      var p = patterns[i], hit = p.re.exec(s);
      if (!hit) continue;
      return p.en.replace(/\{(\d)\}/g, function (_, n) { return phrase(hit[p.order.indexOf(n) + 1]); });
    }
    // lists that the app joins: "אמה · 3 × 8 ס״מ", "יום ראשון, 3.1.2027, 10:00"
    var seps = [' · ', ', '];
    for (var k = 0; k < seps.length; k++) {
      if (s.indexOf(seps[k]) < 0) continue;
      var parts = s.split(seps[k]).map(lookup);
      if (parts.every(function (x) { return x !== null; })) return parts.join(seps[k]);
      if (k === 0 && parts.some(function (x, j) { return x !== null && HEB.test(s.split(seps[0])[j]); }))
        return s.split(seps[0]).map(phrase).join(seps[0]);
    }
    return null;
  }
  function phrase(s) { var r = lookup(tidy(s)); return r === null ? s : r; }
  function english(s) { // keeps the spaces around the text
    if (!HEB.test(s)) return s;
    var r = lookup(tidy(s));
    return r === null ? s : /^\s*/.exec(s)[0] + r + /\s*$/.exec(s)[0];
  }

  /* ---------- page ---------- */
  var texts = new WeakMap(), attrs = new WeakMap(); // what we replaced: { he, en }
  function swap(now, old) { // -> [text to show, record to keep]
    if (old && now === old.en) return lang === 'en' ? null : [old.he, old];
    if (lang !== 'en' || !HEB.test(now)) return null;
    var en = english(now);
    return en === now ? null : [en, { he: now, en: en }];
  }
  function doText(n) {
    var p = n.parentNode;
    if (p && (/^(SCRIPT|STYLE|TITLE|TEXTAREA)$/.test(p.nodeName) || p.closest && p.closest('[translate="no"]'))) return;
    var r = swap(n.data, texts.get(n));
    if (r) { texts.set(n, r[1]); n.data = r[0]; }
  }
  function doAttrs(el) {
    if (el.hasAttribute('data-lang-toggle')) return;
    ATTRS.forEach(function (a) {
      var v = el.getAttribute(a); if (v === null) return;
      var rec = attrs.get(el) || {}, r = swap(v, rec[a]);
      if (r) { rec[a] = r[1]; attrs.set(el, rec); el.setAttribute(a, r[0]); }
    });
  }
  function walk(node) {
    if (node.nodeType === 3) return doText(node);
    if (node.nodeType !== 1) return;
    doAttrs(node);
    var w = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) n.nodeType === 3 ? doText(n) : doAttrs(n);
  }
  function handle(records) {
    records.forEach(function (r) {
      if (r.type === 'childList') r.addedNodes.forEach(walk);
      else if (r.type === 'characterData') doText(r.target);
      else doAttrs(r.target);
    });
  }
  var watcher = new MutationObserver(handle);
  watcher.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });

  function dress() { // direction, language and the switches themselves
    root.lang = lang; root.dir = lang === 'en' ? 'ltr' : 'rtl';
    document.querySelectorAll('[data-lang-toggle]').forEach(function (b) {
      b.textContent = lang === 'en' ? 'עב' : 'EN';
      b.lang = lang === 'en' ? 'he' : 'en';
      b.setAttribute('aria-label', lang === 'en' ? 'עב – מעבר לעברית' : 'EN – Switch to English');
      b.title = lang === 'en' ? 'עברית' : 'English';
    });
  }
  function set(next) {
    if (next === lang) return;
    lang = next;
    try { localStorage.setItem(KEY, lang); } catch (e) { /* works until the page is closed */ }
    dress(); walk(document.body);
    document.dispatchEvent(new CustomEvent('tatooa:lang', { detail: lang }));
  }

  dress();
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-lang-toggle]');
    if (b) set(lang === 'en' ? 'he' : 'en');
  });
  document.addEventListener('DOMContentLoaded', function () { dress(); walk(document.body); });

  window.TatooaI18n = {
    t: function (s) { return lang === 'en' ? english(s) : s; },
    get lang() { return lang; },
    get dir() { return root.dir; },
    set: set
  };
})();
