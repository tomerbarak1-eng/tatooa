/* TATOOA intro video slot on the home screen (#introVideo).
   The section stays hidden until index.html gives it a video: set data-src on #introVideo to
     - a YouTube or Vimeo link (opens in a privacy-friendly embed), or
     - a direct https link to an .mp4 / .webm file.
   Optional: data-src-en (the same video with English captions burned in; shows an ENG switch),
   data-poster (image link), data-captions and data-captions-en (Hebrew and English
   subtitles, .vtt, only for direct video files: they add a none / Hebrew / English choice), data-title,
   data-ratio (width/height of the video, e.g. "4/5"; a portrait ratio gives a narrow player, default 16/9).
   Nothing is loaded from the video host until the visitor presses play, and nothing autoplays on its own.
   Add ?introvideo to the address to preview the empty frame before the video exists. */
(function () {
  'use strict';
  var box = document.getElementById('introVideo');
  if (!box) return;
  var player = document.getElementById('ivPlayer'), button = document.getElementById('ivPlay');
  var cta = document.getElementById('introVideoCta'), note = document.getElementById('ivNote');
  var title = (box.dataset.title || '').trim() || 'סרטון היכרות עם TATOOA';

  function web(value) { // an http(s) link, or null (an empty value is not a link: it would otherwise resolve to this page)
    value = (value || '').trim(); if (!value) return null;
    var u; try { u = new URL(value, location.href); } catch (e) { return null; }
    return u.protocol === 'https:' || u.protocol === 'http:' ? u : null;
  }
  function parse(value) {
    var u = web(value); if (!u) return null;
    var host = u.hostname.replace(/^(www|m)\./, ''), id = null, m;
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else if ((m = u.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]+)/))) id = m[2];
    }
    if (id && /^[\w-]{6,20}$/.test(id)) return { kind: 'youtube', host: 'YouTube', url: 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&hl=he&cc_load_policy=1&playsinline=1' };
    if ((host === 'vimeo.com' || host === 'player.vimeo.com') && (m = u.pathname.match(/(\d{5,})/))) return { kind: 'vimeo', host: 'Vimeo', url: 'https://player.vimeo.com/video/' + m[1] + '?autoplay=1&dnt=1' };
    return { kind: 'file', host: u.hostname, url: u.href };
  }

  var src = parse(box.dataset.src), preview = /[?&]introvideo(=|&|$)/.test(location.search);
  if (!src && !preview) return; // nothing to show yet: the page stays exactly as it was

  var ratio = /^\s*(\d{1,4})\s*[\/:]\s*(\d{1,4})\s*$/.exec(box.dataset.ratio || ''); // optional, e.g. "4/5" for a portrait video
  if (ratio && +ratio[1] > 0 && +ratio[2] > 0) {
    box.style.setProperty('--iv-ratio', ratio[1] + ' / ' + ratio[2]);
    if (+ratio[2] > +ratio[1]) box.classList.add('iv-portrait');
  }
  var poster = web(box.dataset.poster), isFile = src && src.kind === 'file';
  var captions = isFile ? { he: web(box.dataset.captions), en: web(box.dataset.captionsEn) } : {};
  // A second cut of the video with English captions burned over the Hebrew ones: the English switch swaps files.
  var srcEn = isFile ? web(box.dataset.srcEn) : null;
  if (poster) { var img = document.createElement('img'); img.className = 'iv-poster'; img.alt = ''; img.loading = 'lazy'; img.src = poster.href; button.prepend(img); }
  button.setAttribute('aria-label', src ? 'הפעלת הסרטון: ' + title : 'כאן יופיע הסרטון');
  if (src) {
    if (note) note.textContent = src.kind === 'file' && src.url.indexOf(location.origin + '/') === 0
      ? 'הסרטון נטען רק אחרי הלחיצה על ההפעלה.'
      : 'הסרטון נטען מ־' + src.host + ' רק אחרי הלחיצה על ההפעלה.';
  } else { // preview of the empty frame
    button.disabled = true; box.classList.add('iv-preview');
    var lab = button.querySelector('.iv-label'); if (lab) lab.textContent = 'תצוגה מקדימה: כאן יופיע הסרטון';
  }
  box.hidden = false;
  if (cta && src) {
    cta.hidden = false;
    cta.addEventListener('click', function () {
      var smooth = !matchMedia('(prefers-reduced-motion:reduce)').matches && !document.documentElement.classList.contains('a11y-nomotion');
      box.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
      var target = button.isConnected ? button : player.firstElementChild;
      if (target) target.focus({ preventScroll: true });
    });
  }

  // Subtitles: 'off', 'he' or 'en'. They follow the site's language until the visitor chooses.
  var cc = document.getElementById('ivCc'), tracks = {}, ccNow = 'off', ccChosen = false;
  function swapCut() { // keep the visitor's place, and keep playing if it was playing
    var v = player.querySelector('video'); if (!v) return;
    var url = ccNow === 'en' ? srcEn.href : src.url; if (v.dataset.cut === url) return;
    var at = v.dataset.resume ? +v.dataset.resume : v.currentTime, go = !v.paused || v.autoplay && !v.currentTime;
    v.dataset.cut = url; v.dataset.resume = at; v.autoplay = false; v.src = url;
    v.addEventListener('loadedmetadata', function () {
      if (v.dataset.cut !== url) return;
      v.currentTime = at; delete v.dataset.resume;
      if (go) v.play().catch(function () { });
    }, { once: true });
  }
  function setCc(value) {
    ccNow = captions[value] || value === 'en' && srcEn ? value : 'off';
    if (srcEn) swapCut();
    if (cc) cc.querySelectorAll('[data-cc]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cc === ccNow)); });
    Object.keys(tracks).forEach(function (k) { tracks[k].mode = k === ccNow ? 'showing' : 'disabled'; });
  }
  function followLang() { if (!ccChosen) setCc(document.documentElement.lang === 'en' ? 'en' : 'he'); }
  followLang();
  document.addEventListener('tatooa:lang', followLang);
  if (cc && (captions.he || captions.en || srcEn)) {
    cc.hidden = false;
    cc.querySelectorAll('[data-cc]').forEach(function (b) { b.hidden = b.dataset.cc !== 'off' && !captions[b.dataset.cc] && !(b.dataset.cc === 'en' && srcEn); });
    cc.addEventListener('click', function (e) { var b = e.target.closest('[data-cc]'); if (b) { ccChosen = true; setCc(b.dataset.cc === ccNow ? 'off' : b.dataset.cc); } }); // one switch per language: a second press turns it off
  }

  function failed(el) {
    var p = document.createElement('p'); p.className = 'iv-error'; p.setAttribute('role', 'alert');
    p.textContent = 'לא הצלחנו לטעון את הסרטון. אפשר ';
    var a = document.createElement('a'); a.href = src.url; a.rel = 'noopener'; a.textContent = 'לפתוח אותו בחלון נפרד'; p.append(a, '.');
    el.replaceWith(p);
  }
  function play() {
    if (!src || !button.isConnected) return;
    var el;
    if (src.kind === 'file') {
      el = document.createElement('video');
      el.controls = true; el.autoplay = true; el.playsInline = true; el.preload = 'auto';
      if (poster) el.poster = poster.href;
      el.setAttribute('aria-label', title);
      var s = document.createElement('source'); s.src = srcEn && ccNow === 'en' ? srcEn.href : src.url; el.appendChild(s);
      el.dataset.cut = s.src;
      tracks = {};
      [['he', 'עברית'], ['en', 'English']].forEach(function (l) {
        if (!captions[l[0]]) return;
        var t = document.createElement('track'); t.kind = 'subtitles'; t.srclang = l[0]; t.label = l[1]; t.src = captions[l[0]].href;
        el.appendChild(t); tracks[l[0]] = t.track;
      });
      setCc(ccNow);
      var mine = tracks, settled = false; // browsers may switch a subtitle track on by themselves while the video loads
      el.addEventListener('playing', function () { if (!settled) { setCc(ccNow); setTimeout(function () { settled = true; }, 300); } });
      el.textTracks.addEventListener('change', function () { // the player's own subtitles menu
        if (mine !== tracks) return;
        var on = Object.keys(mine).filter(function (k) { return mine[k].mode === 'showing'; });
        if (!settled || on.length > 1) { if (on.join() !== (ccNow === 'off' ? '' : ccNow)) setCc(ccNow); return; }
        if ((on[0] || 'off') !== ccNow) { ccChosen = true; setCc(on[0] || 'off'); }
      });
      s.addEventListener('error', function () { failed(el); });
    } else {
      el = document.createElement('iframe');
      el.src = src.url; el.title = title; el.loading = 'lazy';
      el.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
      el.allowFullscreen = true; el.referrerPolicy = 'strict-origin-when-cross-origin';
    }
    player.replaceChildren(el);
    el.focus();
  }
  function reset() { // leaving the home screen must not leave a video playing in the background
    if (!button.isConnected && player.firstElementChild) player.replaceChildren(button);
  }
  button.addEventListener('click', play);
  window.addEventListener('hashchange', function () { if (box.offsetParent === null) reset(); });
})();
