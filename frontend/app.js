/* TATOOA prototype – client flow (studio → price → artists → request) and artist inbox.
   All data here (artists, pricing table) is DEMO data. No backend: leads live in localStorage. */
'use strict';
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const round50 = n => Math.round(n / 50) * 50;
  const depositOf = q => Math.round(q * PRICING.deposit); // PRICING is defined below; only called after init
  const fmt = n => '₪' + Math.round(n).toLocaleString('he-IL');
  const cm = n => (Math.round(n * 2) / 2).toLocaleString('he-IL');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = s => window.TatooaI18n ? TatooaI18n.t(s) : s; // for text that is not on the page itself (canvas, confirm, share): see i18n.js
  const W = 800, H = 1000; // stage canvas size (4:5)

  /* ================= DATA (demo placeholders) ================= */
  const STYLES = { fineline: 'קווים עדינים', minimal: 'מינימליזם', blackwork: 'בלאקוורק', realism: 'ריאליזם', color: 'צבעוני' };
  const PLACEMENTS = {
    forearm: { label: 'אמה', cm: 14 }, upperarm: { label: 'זרוע / כתף', cm: 22 }, calf: { label: 'שוק', cm: 18 },
    wrist: { label: 'שורש כף היד', cm: 8 }, shoulder: { label: 'כתף', cm: 20 }, thigh: { label: 'ירך', cm: 26 }, hand: { label: 'גב כף היד', cm: 10 }, ankle: { label: 'קרסול', cm: 9 }, back: { label: 'גב', cm: 40 }, chest: { label: 'חזה', cm: 30 },
    ribs: { label: 'צלעות', cm: 28 }, neck: { label: 'צוואר', cm: 12 }
  };
  const BODIES = TatooaArt.BODIES; // label, placement and default tattoo spot per body area
  // Pricing table – PLACEHOLDER until the ~50-artist market survey exists.
  const PRICING = {
    base: 250, minimum: 350, coverage: 0.6, spread: [0.85, 1.25],
    perCm2: { fineline: 7, minimal: 6, blackwork: 10, realism: 20, color: 14 },
    placement: { forearm: 1, upperarm: 1, calf: 1, wrist: 1.1, shoulder: 1.05, thigh: 1.0, hand: 1.25, ankle: 1.15, back: 0.95, chest: 1.15, ribs: 1.3, neck: 1.35 },
    complexity: { 1: 0.85, 2: 1, 3: 1.35 },
    color: 1.25, coverUp: 1.3, deposit: 0.15
  };
  // Demo artists – made-up.
  const ARTISTS = [
    { id: 'a1', name: 'נועה ל.', studio: 'סטודיו קו דק', city: 'תל אביב', styles: ['fineline', 'minimal'], rating: 4.9, reviews: 128, factor: 1.1, min: 400, portfolio: [['B19-wrist', 'fine-rose-stem'], ['forearm', 'fine-lavender'], ['ankle', 'fine-swallow']] },
    { id: 'a2', name: 'עידו ב.', studio: 'Black Ink', city: 'רמת גן', styles: ['blackwork', 'minimal'], rating: 4.7, reviews: 86, factor: 1.0, min: 500, coverUp: true, portfolio: [['B6-shoulder', 'fine-wave-circle'], ['forearm', 'fine-dagger'], ['B5-back', 'fine-wings']] },
    { id: 'a3', name: 'מאיה ש.', studio: 'Realism Lab', city: 'חיפה', styles: ['realism', 'blackwork'], rating: 4.8, reviews: 64, factor: 1.25, min: 900, coverUp: true, portfolio: [['B15-shoulder', 'fine-skull-flowers'], ['B5-back', 'fine-wolf'], ['B12-chest', 'fine-moth-moon']] },
    { id: 'a4', name: 'אורי כ.', studio: 'Color Room', city: 'באר שבע', styles: ['color', 'fineline'], rating: 4.6, reviews: 41, factor: 0.9, min: 350, portfolio: [['forearm', 'fine-phoenix'], ['B46-back', 'fine-jellyfish'], ['calf', 'fine-koi']] },
    { id: 'a5', name: 'דנה ר.', studio: 'Geometry Studio', city: 'ירושלים', styles: ['minimal', 'fineline', 'blackwork'], rating: 4.8, reviews: 97, factor: 0.95, min: 400, portfolio: [['B59-neck', 'fine-origami-crane'], ['forearm', 'fine-mandala-lace'], ['B55-shoulder', 'fine-mandala-star']] },
    { id: 'a6', name: 'תמר ג.', studio: 'סטודיו גבעול', city: 'הרצליה', styles: ['fineline'], rating: 4.9, reviews: 73, factor: 1.05, min: 400, portfolio: [['forearm', 'fine-poppy'], ['ankle', 'fine-olive'], ['B55-shoulder', 'fine-bouquet']] },
    { id: 'a7', name: 'יואב מ.', studio: 'Small Marks', city: 'נתניה', styles: ['minimal'], rating: 4.7, reviews: 112, factor: 0.85, min: 300, portfolio: [['B19-wrist', 'mini-moon'], ['ankle', 'mini-wave'], ['B59-neck', 'mini-star']] },
    { id: 'a8', name: 'ליאור א.', studio: 'Dark Wings', city: 'אשדוד', styles: ['blackwork'], rating: 4.6, reviews: 52, factor: 1.0, min: 500, portfolio: [['forearm', 'fine-snake'], ['B6-shoulder', 'fine-skull'], ['B5-back', 'fine-bat']] },
    { id: 'a9', name: 'רוני ד.', studio: 'Feather Realism', city: 'חולון', styles: ['realism'], rating: 4.8, reviews: 58, factor: 1.2, min: 850, portfolio: [['B15-shoulder', 'fine-hummingbird'], ['forearm', 'fine-owl'], ['B12-chest', 'fine-peacock-feather']] },
    { id: 'a10', name: 'שירה פ.', studio: 'Deep Color', city: 'אילת', styles: ['color'], rating: 4.7, reviews: 39, factor: 1.1, min: 600, portfolio: [['forearm', 'fine-octopus'], ['calf', 'fine-seahorse'], ['B46-back', 'fine-monarch']] }
  ];
  const SKETCHES = TatooaArt.SKETCHES;

  /* ================= STATE ================= */
  const S = {
    bodySrc: 'builtin', bodyKind: 'forearm', coverUp: false, userBody: null,
    gender: null, view: 'front', mode: 'map', area: null, hover: null, category: 'plants', // mode 'map' = whole body, 'close' = one area
    sketchId: 'fine-rose-stem', userSketch: null, style: 'realism',
    x: 0.5, y: 0.42, scale: 0.28, rot: 0, flip: false, opacity: 0.92,   // flip: the sketch is mirrored
    placement: 'forearm', areaCm: 18, years: 0,   // years: fading preview (0 = today, 1, 5 or 10)
    price: null,           // price form values, filled on entering #/price
    estimate: null, artistId: null, quote: null, lastLeadId: null,
    extras: []   // more tattoos on the same picture; the one being edited is in the fields above
  };

  let pendingCover = false; // the user ticked "cover-up" and we are waiting for the upload

  /* ================= HELPERS ================= */
  function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  let toastTimer;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200); }
  function loadImageFile(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => { const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = fr.result; };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }
  function downscale(img, max) {
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = mkCanvas(Math.round(img.width * s), Math.round(img.height * s));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  /* ================= LEAD STORAGE ================= */
  const Account = window.TatooaAccount;
  const Store = {
    key: 'tatooa.leads.v1', mem: null,
    db: [], // leads loaded from Neon; kept in memory only, never in localStorage
    remote() { return Account.state.server; },
    async load() {
      this.db = [];
      if (this.remote() && Account.state.user && Account.state.database) this.db = (await Account.call('api/leads')).leads;
    },
    all() {
      if (this.remote()) return this.db;
      try { const raw = localStorage.getItem(this.key); if (raw) this.mem = JSON.parse(raw); } catch (e) { /* blocked: keep memory copy */ }
      if (!Array.isArray(this.mem)) this.mem = [];
      return this.mem;
    },
    save() { try { localStorage.setItem(this.key, JSON.stringify(this.mem)); return true; } catch (e) { return false; } },
    // With a server the lead must reach the database: a failure throws and nothing is pretended.
    async add(lead) {
      if (!this.remote()) { this.all().unshift(lead); return this.save(); }
      const r = await Account.call('api/leads', 'POST', lead);
      this.db.unshift(r.lead); return true;
    },
    get(id) { return this.all().find(l => l.id === id); },
    update(id, patch) {
      const l = this.get(id); if (!l) return l;
      Object.assign(l, patch);
      if (!this.remote()) this.save();
      else Account.call('api/leads/' + id, 'PATCH', patch).catch(async e => { toast('לא נשמר במסד: ' + e.message); await this.load().catch(() => { }); renderInbox(); });
      return l;
    },
    clear() { this.mem = []; try { localStorage.removeItem(this.key); } catch (e) { } }
  };

  /* ================= DRAWING ================= */
  const bodyCache = new Map();
  function builtinBody(key) {
    if (bodyCache.has(key)) return bodyCache.get(key);
    const c = mkCanvas(W, H); TatooaArt.drawBody(c.getContext('2d'), key);
    if (TatooaArt.isReady(key)) bodyCache.set(key, c);
    return c;
  }

  const sketchCache = new Map();
  function renderSketch(def, style, size = 600) {
    const key = def.id + '|' + style + '|' + size;
    if (sketchCache.has(key)) return sketchCache.get(key);
    const c = TatooaArt.renderSketch(def, style, size);
    sketchCache.set(key, c);
    return c;
  }
  function currentSketch() {
    if (S.sketchId === 'user' && S.userSketch) return S.userSketch;
    return renderSketch(SKETCHES.find(s => s.id === S.sketchId) || SKETCHES[0], S.style);
  }
  function sketchOf(L) {
    if (L.sketchId === 'user' && L.userSketch) return L.userSketch;
    return renderSketch(SKETCHES.find(s => s.id === L.sketchId) || SKETCHES[0], L.style);
  }

  /* ---------- more than one tattoo ---------- */
  const LAYER_FIELDS = ['sketchId', 'userSketch', 'style', 'x', 'y', 'scale', 'rot', 'flip', 'opacity'], EXTRAS_MAX = 3;
  const activeLayer = () => Object.fromEntries(LAYER_FIELDS.map(k => [k, S[k]]));
  function useLayer(L) { for (const k of LAYER_FIELDS) S[k] = L[k]; flipBtn.setAttribute('aria-checked', String(S.flip)); }
  function hits(L, p) {   // is the canvas point inside this tattoo's (rotated) box
    const sk = sketchOf(L), sw = L.scale * W, sh = sw * sk.height / sk.width, a = -L.rot * Math.PI / 180;
    const dx = p.x - L.x * W, dy = p.y - L.y * H;
    return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= sw / 2 + 6 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= sh / 2 + 6;
  }
  function selectAt(p) {   // pressing another tattoo makes it the one being edited
    if (hits(activeLayer(), p)) return;
    for (let i = S.extras.length - 1; i >= 0; i--) if (hits(S.extras[i], p)) {
      const L = S.extras[i]; S.extras[i] = activeLayer(); useLayer(L); renderStudioControls(); draw(); return;
    }
  }
  function addTattoo() {
    if (onMap()) return;
    if (S.extras.length >= EXTRAS_MAX) { toast(`אפשר לשים עד ${EXTRAS_MAX + 1} קעקועים בתמונה אחת.`); return; }
    S.extras.push(activeLayer());
    S.x = clamp(S.x > .5 ? S.x - .22 : S.x + .22, .1, .9); S.y = clamp(S.y + .1, .1, .9);
    renderStudioControls(); draw(); toast('נוסף קעקוע. בחרו לו סקיצה וגררו אותו למקום.');
  }
  function removeTattoo() {
    if (!S.extras.length) return;
    useLayer(S.extras.pop()); renderStudioControls(); draw();
  }
  function currentBody() {
    if (S.bodySrc === 'upload' && S.userBody) return S.userBody;
    return builtinBody(S.bodyKind);
  }
  function drawCover(g, img, w, h) {
    const s = Math.max(w / img.width, h / img.height);
    const dw = img.width * s, dh = img.height * s;
    g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }
  function drawWatermark(g, w, h) {
    g.save();
    g.globalAlpha = .13; g.fillStyle = '#fff'; g.font = `800 ${w * .06}px Heebo, Arial, sans-serif`; g.textAlign = 'center';
    g.translate(w / 2, h / 2); g.rotate(-Math.PI / 6);
    for (let yy = -h; yy <= h; yy += w * .22) for (let xx = -w; xx <= w; xx += w * .5) g.fillText('TATOOA', xx + (yy / 3 % (w * .25)), yy);
    g.restore();
    g.save();
    const pad = w * .025, bh = w * .055;
    g.fillStyle = 'rgba(20,18,16,.72)'; g.fillRect(pad, h - pad - bh, w * .5, bh);
    g.fillStyle = '#fff'; g.font = `500 ${bh * .48}px Heebo, Arial, sans-serif`; g.direction = document.documentElement.dir || 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(say('TATOOA · הדמיה להשראה בלבד'), pad + w * .25, h - pad - bh / 2);
    g.restore();
  }
  // One small label in the corner, for the comparison window, the quote request and the artist inbox, where the full watermark hides the tattoo.
  function drawSmallMark(g, w, h) {
    g.save();
    const pad = w * .022, bh = w * .06, text = say('TATOOA · הדמיה להשראה בלבד');
    g.font = `500 ${bh * .58}px Heebo, Arial, sans-serif`; g.direction = document.documentElement.dir || 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const bw = g.measureText(text).width + bh;
    g.fillStyle = 'rgba(20,18,16,.55)'; g.fillRect(pad, h - pad - bh, bw, bh);
    g.fillStyle = '#fff'; g.fillText(text, pad + bw / 2, h - pad - bh / 2);
    g.restore();
  }
  /* ================= FADING PREVIEW ================= */
  // Illustration only, not a medical or scientific model: with the years the ink gets paler, the lines soften
  // and spread a little, and black drifts towards blue-green. No ctx.filter (Safari ignores it on canvas) and
  // no pixel reads: the softness comes from drawing the sketch small and scaling it back up.
  const FADING = {
    0: { label: 'היום', ink: 1, soft: 1, tint: 0 },
    1: { label: 'בעוד שנה', ink: .88, soft: .8, tint: .12 },
    5: { label: 'בעוד 5 שנים', ink: .79, soft: .66, tint: .19 },
    10: { label: 'בעוד 10 שנים', ink: .7, soft: .55, tint: .26 }
  };
  function agedSketch(sk, width, f) {
    const height = width * sk.height / sk.width;
    const small = mkCanvas(Math.max(1, Math.round(width * f.soft)), Math.max(1, Math.round(height * f.soft)));
    const s = small.getContext('2d');
    s.imageSmoothingQuality = 'high';
    s.drawImage(sk, 0, 0, small.width, small.height);
    s.globalCompositeOperation = 'source-atop';      // tint the ink only, not the transparent background
    s.globalAlpha = f.tint; s.fillStyle = '#4f6f78'; s.fillRect(0, 0, small.width, small.height);
    return small;
  }

  // bare: draw only the skin, with no tattoo. Used for the "before" half of the before/after slider.
  function drawInk(g, w, h, st, sk, years) {
    const sw = st.scale * w, shh = sw * sk.height / sk.width;
    const f = FADING[years] || FADING[0];
    const ink = years ? agedSketch(sk, sw, f) : sk;
    g.save();
    g.translate(st.x * w, st.y * h); g.rotate(st.rot * Math.PI / 180);
    if (st.flip) g.scale(-1, 1);
    g.globalAlpha = st.opacity * .94 * f.ink; g.globalCompositeOperation = 'multiply';
    g.filter = 'blur(.55px)';               // ink bleeds a little into skin
    g.drawImage(ink, -sw / 2, -shh / 2, sw, shh);
    g.filter = 'none'; g.globalAlpha = .28 * f.ink; g.globalCompositeOperation = 'soft-light';
    g.drawImage(ink, -sw / 2, -shh / 2, sw, shh);   // second pass keeps the ink dark and slightly faded, like healed ink
    g.restore();
  }
  function compose(g, w, h, { watermark = true, outline = false, state = S, body = null, sketch = null, bare = false, years = 0 } = {}) {
    const st = state;
    g.save();
    g.clearRect(0, 0, w, h); g.fillStyle = '#1d1a18'; g.fillRect(0, 0, w, h);
    drawCover(g, body || currentBody(), w, h);
    if (!bare) {
      const sk = sketch || currentSketch();
      const sw = st.scale * w, shh = sw * sk.height / sk.width;
      if (st === S && !sketch) for (const L of S.extras) drawInk(g, w, h, L, sketchOf(L), years);
      drawInk(g, w, h, st, sk, years);
      if (outline) {
        g.save(); g.translate(st.x * w, st.y * h); g.rotate(st.rot * Math.PI / 180);
        g.lineWidth = 2; g.strokeStyle = 'rgba(20,18,16,.45)';
        g.strokeRect(-sw / 2 - 6, -shh / 2 - 6, sw + 12, shh + 12);
        g.setLineDash([10, 8]); g.strokeStyle = 'rgba(255,255,255,.8)';
        g.strokeRect(-sw / 2 - 6, -shh / 2 - 6, sw + 12, shh + 12); g.restore();
      }
    }
    if (watermark === 'small') drawSmallMark(g, w, h); else if (watermark) drawWatermark(g, w, h);
    g.restore();
  }
  function snapshot(w, h, type = 'image/jpeg', q = .82, watermark = true) {
    const c = mkCanvas(w, h); compose(c.getContext('2d'), w, h, { watermark }); return c.toDataURL(type, q);
  }
  function stencilDataURL() {
    const sk = currentSketch(); const s = Math.min(1, 500 / Math.max(sk.width, sk.height));
    const c = mkCanvas(Math.round(sk.width * s), Math.round(sk.height * s)); const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    if (S.flip) { g.translate(c.width, 0); g.scale(-1, 1); }   // the stencil must match the approved simulation
    g.drawImage(sk, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }
  function sizeCm() {
    const sk = currentSketch();
    const w = S.scale * S.areaCm;
    return { w, h: w * sk.height / sk.width };
  }

  /* ================= BEFORE / AFTER SLIDER ================= */
  // A box with a drag handle: bare skin ("before") on the right, the tattoo ("after") on the left.
  // Mouse, touch and pen drag it; the hidden range input gives keyboard and screen-reader users the same control.
  function initCompare(box) {
    const range = $('.ba-range', box);
    let dragging = false;
    const set = v => {
      v = clamp(Math.round(v), 0, 100);
      box.style.setProperty('--pos', v); range.value = v;
      range.setAttribute('aria-valuetext', `הקעקוע מוצג ב־${v}% מהתמונה`);
    };
    const at = e => { const r = box.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
    box.addEventListener('pointerdown', e => { if (e.button) return; dragging = true; box.setPointerCapture(e.pointerId); set(at(e)); });
    box.addEventListener('pointermove', e => { if (dragging) set(at(e)); });
    const stop = () => { dragging = false; };
    box.addEventListener('pointerup', stop); box.addEventListener('pointercancel', stop);
    range.addEventListener('input', () => set(+range.value));
    set(50);
    return set;
  }
  const motionOK = () => !matchMedia('(prefers-reduced-motion:reduce)').matches && !document.documentElement.classList.contains('a11y-nomotion');
  const heroSet = initCompare($('#heroBA'));
  // The hero rests at 70, so the whole tattoo shows with a strip of bare skin beside it.
  heroSet(motionOK() ? 6 : 70);        // starts on bare skin; heroSweep() slides the tattoo into view the first time the home screen opens
  let swept = false;
  function heroSweep() {
    if (swept) return; swept = true;
    if (!motionOK()) { heroSet(70); return; }   // a11y.js may switch animations off after this file ran
    const box = $('#heroBA'); let stop = false, t0 = 0;
    const halt = () => { stop = true; };
    box.addEventListener('pointerdown', halt, { once: true });
    $('.ba-range', box).addEventListener('keydown', halt, { once: true });
    const step = t => {
      if (stop) return;
      t0 = t0 || t; const k = Math.min(1, (t - t0) / 1600);
      heroSet(6 + 64 * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ================= STUDIO ================= */
  const stage = $('#stage'), sg = stage.getContext('2d');
  const flipBtn = $('#flipBtn');
  let raf = 0;
  const onMap = () => S.bodySrc === 'builtin' && S.mode === 'map';
  function draw() {
    $('#addTattooBtn').hidden = onMap(); $('#removeTattooBtn').hidden = onMap() || !S.extras.length;
    if (!onMap()) scheduleSave();   // every change to a close-up simulation is remembered (see RESUME)
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (onMap()) { TatooaArt.drawMap(sg, S.gender || 'woman', S.view, S.hover); $('#sizeReadout').textContent = ''; }
      else { compose(sg, W, H, { outline: true, watermark: false, years: S.years }); updateReadout(); }
    });
  }
  function updateReadout() {
    const { w, h } = sizeCm();
    $('#sizeReadout').textContent = `גודל משוער: ${cm(w)} × ${cm(h)} ס״מ · ${PLACEMENTS[S.placement].label}`;
  }
  function chip(label, pressed, attrs = '') { return `<button type="button" class="chip" aria-pressed="${pressed}" ${attrs}>${esc(label)}</button>`; }

  function renderStudioControls() {
    const gender = S.gender || 'woman', choosing = !S.gender && S.bodySrc === 'builtin';
    $('#genderStart').hidden = !choosing; $('.studio').hidden = choosing;
    if (choosing) for (const g of ['man', 'woman']) TatooaArt.drawMap($('#start-' + g).getContext('2d'), g, 'front', null, false);
    $('#genderChips').innerHTML = chip('אישה', gender === 'woman', 'data-gender="woman"') + chip('גבר', gender === 'man', 'data-gender="man"');
    $('#viewChips').innerHTML = chip('מלפנים', S.view === 'front', 'data-view="front"') + chip('מאחור', S.view === 'back', 'data-view="back"');
    $('#viewChips').hidden = !onMap();
    const areas = onMap() ? TatooaArt.mapAreas(gender, S.view) : Object.keys(TatooaArt.AREAS).filter(a => TatooaArt.shotsFor(gender, a).length);
    $('#areaChips').innerHTML = areas.map(a => chip(TatooaArt.AREAS[a].label, !onMap() && S.bodySrc === 'builtin' && S.area === a, `data-area="${a}"`)).join('');
    renderShotGrid();
    $('#backToMap').hidden = onMap();
    flipBtn.setAttribute('aria-checked', String(S.flip));
    $('#saveSimBtn').hidden = onMap();
    renderFading();
    $('.stage-hint').textContent = onMap() ? 'לחצו על אזור בגוף כדי להתקרב אליו'
      : 'גררו להזזה · צביטה בשתי אצבעות לגודל וסיבוב';
    stage.style.cursor = onMap() ? 'default' : 'grab';
    $('#coverUp').checked = S.coverUp;
    $('#coverHint').hidden = false;
    $('#coverHint').textContent = S.coverUp
      ? 'טיפ: עיצוב חדש צריך להיות כהה וגדול יותר מהקעקוע הישן. אם הישן עדיין בולט מבעד לעיצוב, נסו בלאקוורק או הגדלה.'
      : 'כיסוי קעקוע דורש תמונה של הקעקוע הקיים. סימון האפשרות יפתח בחירת קובץ.';
    $('#styleChips').innerHTML = Object.entries(STYLES).map(([k, v]) => chip(v, S.style === k, `data-style="${k}"`)).join('');
    renderSketchGrid();
    syncSliders();
  }
  function renderFading() {
    $('#fadeCalc').hidden = onMap();
    $('#yearChips').innerHTML = Object.keys(FADING).map(y => chip(FADING[y].label, S.years === +y, `data-years="${y}"`)).join('');
    $('#fadeNote').textContent = S.years
      ? `כך הדיו עשוי להיראות ${FADING[S.years].label}. המחשה בלבד: בפועל זה תלוי בעור, בשמש, במיקום ובטיפול.`
      : 'בחרו כמה שנים קדימה כדי לראות איך הדיו עשוי לדהות.';
  }
  function thumbButton(cls, pressed, label, data, canvas) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; Object.assign(b.dataset, data);
    b.setAttribute('aria-pressed', pressed); b.setAttribute('aria-label', label); b.title = label;
    b.appendChild(canvas); return b;
  }
  function renderShotGrid() {
    const grid = $('#bodyChips'); grid.innerHTML = '';
    const items = [];
    if (!onMap() && S.area) TatooaArt.shotsFor(S.gender || 'woman', S.area).forEach((k, i) => items.push({ k, label: BODIES[k].label + ' ' + (i + 1), on: S.bodySrc === 'builtin' && S.bodyKind === k, src: builtinBody(k) }));
    if (S.userBody) items.push({ k: 'upload', label: 'התמונה שלי', on: S.bodySrc === 'upload', src: S.userBody });
    for (const it of items) {
      const t = mkCanvas(120, 150); drawCover(t.getContext('2d'), it.src, 120, 150);
      grid.appendChild(thumbButton('area-btn', it.on, it.label, { body: it.k }, t));
    }
    $('#shotLabel').hidden = !items.length;
  }
  function renderSketchGrid() {
    $('#categoryChips').innerHTML = Object.entries(TatooaArt.CATEGORIES).map(([k, v]) => chip(v, S.category === k, `data-category="${k}"`)).join('');
    const grid = $('#sketchGrid'), scrolled = grid.dataset.category === S.category ? grid.scrollTop : 0; grid.innerHTML = ''; grid.dataset.category = S.category;
    const items = SKETCHES.filter(s => TatooaArt.inCategory(s, S.category)).map(s => ({ id: s.id, name: s.name, cv: renderSketch(s, S.style, 240) }));
    if (S.userSketch) items.push({ id: 'user', name: 'הסקיצה שלי', cv: S.userSketch });
    for (const it of items) {
      const t = mkCanvas(120, 120), tg = t.getContext('2d');
      const s = Math.min(120 / it.cv.width, 120 / it.cv.height);
      tg.drawImage(it.cv, (120 - it.cv.width * s) / 2, (120 - it.cv.height * s) / 2, it.cv.width * s, it.cv.height * s);
      grid.appendChild(thumbButton('sketch-btn', S.sketchId === it.id, it.name, { sketch: it.id }, t));
    }
    grid.scrollTop = scrolled;
  }
  function syncSliders() {
    $('#scale').value = Math.round(S.scale * 100); $('#scaleOut').textContent = Math.round(S.scale * 100) + '%';
    $('#rot').value = Math.round(S.rot); $('#rotOut').textContent = Math.round(S.rot) + '°';
    $('#opacity').value = Math.round(S.opacity * 100); $('#opOut').textContent = Math.round(S.opacity * 100) + '%';
    $('#placement').value = S.placement; $('#areaCm').value = S.areaCm;
  }
  function setPlacement(p, setArea = true) { S.placement = p; if (setArea) S.areaCm = PLACEMENTS[p].cm; }

  function initCredits() {
    const item = (label, page, source) => {
      const li = document.createElement('li'), bdi = document.createElement('bdi'), link = document.createElement('a');
      bdi.textContent = label; link.href = page; link.rel = 'noopener'; link.textContent = source;
      li.append(bdi, ', ', link); return li;
    };
    $('#photoCredits').append(...(window.TatooaPhotos || []).map(([, who, page]) => item(who, page, page.includes('pexels.com') ? 'Pexels' : 'Unsplash')));
    // the count in the heading follows the list, so it cannot go stale when a photo is removed
    $('#photoCredits').parentElement.querySelector('summary').textContent = 'עוד ' + (window.TatooaPhotos || []).length + ' תמונות גוף';
  }
  function initStudio() {
    initCredits();
    $('#placement').innerHTML = Object.entries(PLACEMENTS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
    $('#bodyChips').addEventListener('click', e => {
      const b = e.target.closest('[data-body]'); if (!b) return;
      if (b.dataset.body === 'upload') { if (S.bodySrc !== 'upload') S.extras = []; S.bodySrc = 'upload'; S.mode = 'close'; renderStudioControls(); draw(); }
      else openShot(b.dataset.body);
    });
    $('#genderStart').addEventListener('click', e => {
      const b = e.target.closest('[data-gender]');
      if (b) chooseGender(b.dataset.gender); else if (e.target.closest('[data-upload]')) $('#bodyFile').click();
    });
    $('#genderChips').addEventListener('click', e => { const b = e.target.closest('[data-gender]'); if (b) chooseGender(b.dataset.gender); });
    $('#viewChips').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (!b) return; S.view = b.dataset.view; renderStudioControls(); draw(); });
    $('#areaChips').addEventListener('click', e => { const b = e.target.closest('[data-area]'); if (b) openArea(b.dataset.area); });
    $('#backToMap').addEventListener('click', showMap);
    flipBtn.addEventListener('click', () => { S.flip = !S.flip; flipBtn.setAttribute('aria-checked', String(S.flip)); draw(); });
    $('#categoryChips').addEventListener('click', e => { const b = e.target.closest('[data-category]'); if (!b) return; S.category = b.dataset.category; renderSketchGrid(); });
    $('#styleChips').addEventListener('click', e => { const b = e.target.closest('[data-style]'); if (!b) return; S.style = b.dataset.style; renderStudioControls(); draw(); });
    $('#surpriseBtn').addEventListener('click', () => {
      const others = SKETCHES.filter(s => s.id !== S.sketchId), pick = others[Math.floor(Math.random() * others.length)];
      S.sketchId = pick.id; S.category = pick.cat; renderStudioControls(); draw();
      const grid = $('#sketchGrid'), on = grid.querySelector('[aria-pressed="true"]');   // bring the chosen design into view
      if (on) grid.scrollTop += on.getBoundingClientRect().top - grid.getBoundingClientRect().top;
      toast('בחרנו לכם: ' + pick.name);
    });
    $('#sketchGrid').addEventListener('click', e => { const b = e.target.closest('[data-sketch]'); if (!b) return; S.sketchId = b.dataset.sketch; renderStudioControls(); draw(); });
    $('#coverUp').addEventListener('change', e => {
      // A cover-up only means something on the real photo of the old tattoo, so ask for the upload first.
      if (e.target.checked && !S.userBody) {
        e.target.checked = false; pendingCover = true;
        toast('כדי לבדוק כיסוי, העלו קודם תמונה של הקעקוע הקיים.'); $('#bodyFile').click(); return;
      }
      S.coverUp = e.target.checked; renderStudioControls(); draw();
    });
    $('#yearChips').addEventListener('click', e => {
      const b = e.target.closest('[data-years]'); if (!b) return;
      S.years = +b.dataset.years; renderFading(); draw();
      $(`#yearChips [data-years="${S.years}"]`).focus();   // the chips were re-rendered; keep keyboard focus
    });
    $('#placement').addEventListener('change', e => { setPlacement(e.target.value); syncSliders(); draw(); });
    $('#areaCm').addEventListener('input', e => { const v = parseFloat(e.target.value); if (v > 0) { S.areaCm = clamp(v, 2, 120); draw(); } });
    $('#scale').addEventListener('input', e => { S.scale = e.target.value / 100; syncSliders(); draw(); });
    $('#rot').addEventListener('input', e => { S.rot = +e.target.value; syncSliders(); draw(); });
    $('#opacity').addEventListener('input', e => { S.opacity = e.target.value / 100; syncSliders(); draw(); });
    $('#resetPos').addEventListener('click', () => { placeAt(S.bodyKind); Object.assign(S, { rot: 0, flip: false, opacity: .92 }); flipBtn.setAttribute('aria-checked', 'false'); syncSliders(); draw(); });

    $('#bodyFile').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        S.userBody = downscale(await loadImageFile(f), 1600); S.extras = []; S.bodySrc = 'upload'; S.mode = 'close';
        if (pendingCover) { S.coverUp = true; pendingCover = false; }
        renderStudioControls(); draw(); toast(S.coverUp ? 'התמונה נטענה. הניחו סקיצה כהה וגדולה מהקעקוע הישן.' : 'התמונה נטענה. עכשיו מקמו את הסקיצה.');
      }
      catch (err) { toast('לא הצלחנו לקרוא את התמונה. נסו קובץ JPG או PNG.'); }
      e.target.value = '';
    });
    $('#sketchFile').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try { S.userSketch = removeWhite(downscale(await loadImageFile(f), 800)); S.sketchId = 'user'; renderStudioControls(); draw(); toast('הסקיצה נטענה והרקע הלבן הוסר.'); }
      catch (err) { toast('לא הצלחנו לקרוא את הסקיצה. נסו קובץ JPG או PNG.'); }
      e.target.value = '';
    });
    $('#shareBtn').addEventListener('click', share);
    $('#addTattooBtn').addEventListener('click', addTattoo);
    $('#removeTattooBtn').addEventListener('click', removeTattoo);
    initGestures();
  }
  function removeWhite(c) {
    const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const l = (d[i] + d[i + 1] + d[i + 2]) / 3;
      if (l > 235) d[i + 3] = 0; else if (l > 170) d[i + 3] = d[i + 3] * (235 - l) / 65;
    }
    g.putImageData(im, 0, 0); return c;
  }

  function openShot(key) { // one photo of one area, with the tattoo at its suggested spot
    const def = BODIES[key];
    if (key !== S.bodyKind) S.extras = [];   // positions belong to one picture
    S.bodySrc = 'builtin'; S.mode = 'close'; S.area = def.area; S.bodyKind = key; S.coverUp = false; S.hover = null; S.spotFor = TatooaArt.isReady(key) ? null : key;
    setPlacement(def.placement, false); S.areaCm = def.cm; placeAt(key);
    renderStudioControls(); draw();
  }
  function placeAt(key) { // suggested spot; a tall design starts smaller so it stays inside the picture
    const [x, y, scale] = TatooaArt.spotOf(key), sk = currentSketch();
    Object.assign(S, { x, y, scale: Math.min(scale, .56 * sk.width / sk.height) });
  }
  function openArea(area) { const shots = TatooaArt.shotsFor(S.gender || 'woman', area); if (!S.gender) S.gender = 'woman'; if (shots.length) openShot(shots[0]); }
  function showMap() { S.bodySrc = 'builtin'; S.mode = 'map'; S.coverUp = false; S.hover = null; renderStudioControls(); draw(); }
  function chooseGender(g) {
    const keep = S.gender && !onMap() && S.bodySrc === 'builtin' ? S.area : null; // switching while zoomed in keeps the area
    S.gender = g; S.view = 'front';
    if (keep && TatooaArt.shotsFor(g, keep).length) { openArea(keep); return; }
    const k = TatooaArt.shotsFor(g, 'forearm')[0]; // the default shot until an area is picked
    S.bodyKind = k; S.area = 'forearm'; setPlacement('forearm', false); S.areaCm = BODIES[k].cm; S.spotFor = TatooaArt.isReady(k) ? null : k; placeAt(k);
    showMap();
  }
  function initGestures() {
    const ptrs = new Map(); let gs = null;
    const pt = e => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
    const start = () => {
      const v = [...ptrs.values()];
      if (v.length === 1) gs = { p0: v[0], x0: S.x, y0: S.y };
      else if (v.length >= 2) gs = { d0: Math.hypot(v[1].x - v[0].x, v[1].y - v[0].y) || 1, a0: Math.atan2(v[1].y - v[0].y, v[1].x - v[0].x), s0: S.scale, r0: S.rot };
      else gs = null;
    };
    const areaAt = e => { const p = pt(e); return TatooaArt.hitMap(S.gender || 'woman', S.view, p.x, p.y); };
    stage.addEventListener('pointermove', e => { if (!onMap()) return; const k = areaAt(e); if (k !== S.hover) { S.hover = k; stage.style.cursor = k ? 'pointer' : 'default'; draw(); } });
    stage.addEventListener('pointerdown', e => {
      if (onMap()) { const k = areaAt(e); if (k) openArea(k); e.preventDefault(); return; }
      if (!ptrs.size) selectAt(pt(e));
      stage.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, pt(e)); start(); e.preventDefault();
    });
    stage.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId) || !gs) return;
      ptrs.set(e.pointerId, pt(e));
      const v = [...ptrs.values()];
      if (v.length === 1 && gs.p0) {
        S.x = clamp(gs.x0 + (v[0].x - gs.p0.x) / W, 0, 1); S.y = clamp(gs.y0 + (v[0].y - gs.p0.y) / H, 0, 1);
      } else if (v.length >= 2 && gs.d0) {
        const d = Math.hypot(v[1].x - v[0].x, v[1].y - v[0].y), a = Math.atan2(v[1].y - v[0].y, v[1].x - v[0].x);
        S.scale = clamp(gs.s0 * d / gs.d0, .08, .9);
        S.rot = ((gs.r0 + (a - gs.a0) * 180 / Math.PI + 540) % 360) - 180;
      }
      syncSliders(); draw();
    });
    const end = e => { ptrs.delete(e.pointerId); start(); };
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
    stage.addEventListener('wheel', e => { e.preventDefault(); S.scale = clamp(S.scale * (e.deltaY < 0 ? 1.05 : .95), .08, .9); syncSliders(); draw(); }, { passive: false });
    stage.addEventListener('keydown', e => {
      const step = e.shiftKey ? .05 : .01; let used = true;
      switch (e.key) {
        case 'ArrowLeft': S.x = clamp(S.x - step, 0, 1); break;
        case 'ArrowRight': S.x = clamp(S.x + step, 0, 1); break;
        case 'ArrowUp': S.y = clamp(S.y - step, 0, 1); break;
        case 'ArrowDown': S.y = clamp(S.y + step, 0, 1); break;
        case '+': case '=': S.scale = clamp(S.scale + .02, .08, .9); break;
        case '-': S.scale = clamp(S.scale - .02, .08, .9); break;
        case '[': S.rot = Math.max(-180, S.rot - 5); break;
        case ']': S.rot = Math.min(180, S.rot + 5); break;
        default: used = false;
      }
      if (used) { e.preventDefault(); syncSliders(); draw(); }
    });
  }

  function share() { const c = mkCanvas(W, H); compose(c.getContext('2d'), W, H); shareCanvas(c); }
  function shareCanvas(c) {
    c.toBlob(async blob => {
      if (!blob) return;
      const file = new File([blob], 'tatooa-preview.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'TATOOA', text: say('מה דעתכם על הקעקוע הזה?') }); } catch (e) { /* cancelled */ }
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'tatooa-preview.png';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        toast('התמונה נשמרה. אפשר לשתף אותה בוואטסאפ או בסטורי.');
      }
    }, 'image/png');
  }

  /* ================= PRICE ================= */
  function estimate(p) {
    const area = Math.max(4, p.w * p.h);
    const mult = PRICING.placement[p.placement] * PRICING.complexity[p.complexity]
      * (p.color === 'color' ? PRICING.color : 1) * (p.coverUp ? PRICING.coverUp : 1);
    const per = PRICING.perCm2[p.style];
    const mid = Math.max(PRICING.minimum, (PRICING.base + area * per * PRICING.coverage) * mult);
    return { area, mult, per, mid: round50(mid), low: round50(Math.max(PRICING.minimum, mid * PRICING.spread[0])), high: round50(mid * PRICING.spread[1]) };
  }
  function enterPrice() {
    const { w, h } = sizeCm();
    S.price = {
      w: Math.round(w * 2) / 2, h: Math.round(h * 2) / 2, placement: S.placement, style: S.style,
      color: S.style === 'color' ? 'color' : (S.price?.color === 'color' && S.style !== 'color' ? 'bw' : (S.price?.color || 'bw')),
      complexity: S.price?.complexity || 2, coverUp: S.coverUp, budget: S.price?.budget || ''
    };
    $('#pW').value = S.price.w; $('#pH').value = S.price.h;
    $('#pPlacement').value = S.price.placement; $('#pStyle').value = S.price.style; $('#pColor').value = S.price.color;
    $$('input[name=pCx]').forEach(r => r.checked = +r.value === S.price.complexity);
    $('#pCover').checked = S.price.coverUp; $('#pBudget').value = S.price.budget;
    renderPrice();
  }
  function readPrice() {
    S.price = {
      w: clamp(parseFloat($('#pW').value) || 1, .5, 120), h: clamp(parseFloat($('#pH').value) || 1, .5, 120),
      placement: $('#pPlacement').value, style: $('#pStyle').value, color: $('#pColor').value,
      complexity: +($('input[name=pCx]:checked')?.value || 2), coverUp: $('#pCover').checked,
      budget: $('#pBudget').value === '' ? '' : Math.max(0, parseFloat($('#pBudget').value) || 0)
    };
  }
  // Draws the estimated range on a bar, with a pin for the user's budget (green: inside, amber: a bit low, red: far below).
  // Purely visual: the numbers and the budget message next to it say the same thing in words.
  function renderPriceBar(p, e) {
    const budget = p.budget === '' ? 0 : p.budget;
    const max = Math.min(Math.max(e.high * 1.25, budget * 1.12), e.high * 2.2);
    const at = v => clamp(v / max * 100, 0, 100);
    const bar = $('#priceBar');
    bar.style.setProperty('--lo', at(e.low).toFixed(1)); bar.style.setProperty('--hi', at(e.high).toFixed(1));
    bar.style.setProperty('--mid', at(e.mid).toFixed(1));
    $('#pbLow').textContent = fmt(e.low); $('#pbHigh').textContent = fmt(e.high);
    const pin = $('#pbPin'), label = $('#pbPinLabel');
    pin.hidden = label.hidden = !budget;
    if (!budget) return;
    const state = budget >= e.low ? 'ok' : budget < e.low * .6 ? 'bad' : 'low';
    bar.style.setProperty('--bd', at(budget).toFixed(1)); bar.dataset.state = state;
    label.textContent = `התקציב שלכם · ${fmt(budget)}`;
  }
  function renderPrice() {
    const p = S.price, e = estimate(p); S.estimate = e;
    $('#priceRange').textContent = `${fmt(e.low)} – ${fmt(e.high)}`;
    renderPriceBar(p, e);
    const rows = [
      ['גודל', `${cm(p.w)} × ${cm(p.h)} ס״מ (≈ ${Math.round(e.area)} סמ״ר)`],
      ['סגנון', `${STYLES[p.style]} · ${fmt(e.per)} לסמ״ר מכוסה`],
      ['אזור בגוף', `${PLACEMENTS[p.placement].label} · ×${PRICING.placement[p.placement]}`],
      ['מורכבות', `×${PRICING.complexity[p.complexity]}`]
    ];
    if (p.color === 'color') rows.push(['צבע', `×${PRICING.color}`]);
    if (p.coverUp) rows.push(['Cover-Up', `×${PRICING.coverUp}`]);
    $('#priceBreakdown').innerHTML = rows.map(([a, b]) => `<li><span>${a}</span><b>${esc(b)}</b></li>`).join('');
    const al = $('#budgetAlert');
    if (p.budget === '' || p.budget === 0) { al.hidden = true; return; }
    al.hidden = false;
    if (p.budget >= e.low) {
      al.className = 'alert ok';
      al.textContent = p.budget >= e.high ? 'התקציב שלכם מכסה את כל הטווח.' : 'התקציב שלכם בתוך הטווח המקובל.';
    } else {
      al.className = 'alert warn';
      const k = e.mult * PRICING.spread[0];
      const maxArea = (p.budget / k - PRICING.base) / (e.per * PRICING.coverage);
      const ratio = p.w / p.h;
      let tip = 'כדאי לשקול סגנון מינימליסטי או לפנות לאמן/ית לייעוץ.';
      if (maxArea >= 6) {
        const nw = Math.sqrt(maxArea * ratio), nh = nw / ratio;
        tip = `בתקציב הזה אפשר בערך ${cm(nw)} × ${cm(nh)} ס״מ באותו סגנון.`;
      }
      const severe = p.budget < e.low * .6;
      al.innerHTML = `<b>${severe ? 'התקציב לא ריאלי לעבודה הזו.' : 'התקציב נמוך מהטווח המקובל.'}</b> ${esc(tip)}`;
    }
  }
  function initPrice() {
    $('#pPlacement').innerHTML = Object.entries(PLACEMENTS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
    $('#pStyle').innerHTML = Object.entries(STYLES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    $('#priceForm').addEventListener('input', () => { readPrice(); renderPrice(); });
    $('#priceForm').addEventListener('change', () => { readPrice(); renderPrice(); });
  }

  /* ================= ARTISTS ================= */
  function quoteFor(a) { return Math.max(a.min, round50(S.estimate.mid * a.factor)); }
  function portfolioCanvas([area, sketchId], style) {
    const c = mkCanvas(240, 300), [x, y, scale] = TatooaArt.spotOf(area);
    const sketch = renderSketch(SKETCHES.find(s => s.id === sketchId), style, 600);
    compose(c.getContext('2d'), 240, 300, { watermark: false, body: builtinBody(area), sketch, state: { x, y, scale: scale * 1.2, rot: 0, opacity: .95 } });
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'הדמיה לדוגמה: ' + BODIES[area].label);
    return c;
  }
  function rankedArtists() {
    const p = S.price;
    return ARTISTS.map(a => {
      const q = quoteFor(a), styleMatch = a.styles.includes(p.style);
      const fits = p.budget ? q <= p.budget : null;
      const score = (styleMatch ? 3 : 0) + (fits === true ? 2 : fits === null ? 1 : 0) + (p.coverUp && a.coverUp ? 2 : 0) + a.rating;
      return { a, q, styleMatch, fits, score };
    }).sort((x, y) => y.score - x.score);
  }
  let showAllArtists = false;   // the screen opens on the best 5 (PRD 5.2: 3-5); the rest are one press away
  function enterArtists() {
    if (!S.price) enterPrice();
    const p = S.price, ranked = rankedArtists(), list = showAllArtists ? ranked : ranked.slice(0, 5);
    $('#allArtistsBtn').hidden = list.length === ranked.length;
    $('#artistsIntro').textContent = `${STYLES[p.style]} · ${PLACEMENTS[p.placement].label} · ${cm(p.w)}×${cm(p.h)} ס״מ` + (p.budget ? ` · תקציב עד ${fmt(p.budget)}` : '') + '. ממוינים לפי התאמה.';
    const wrap = $('#artistList'); wrap.innerHTML = '';
    list.forEach((r, i) => {
      const { a } = r;
      const el = document.createElement('article'); el.className = 'card artist';
      const tags = a.styles.map(s => `<span class="tag ${s === p.style ? 'match' : ''}">${STYLES[s]}</span>`).join('')
        + (a.coverUp ? '<span class="tag">מתמחה ב־Cover-Up</span>' : '');
      const fitTag = r.fits === true ? '<span class="tag good">בתקציב</span>' : r.fits === false ? '<span class="tag bad">מעל התקציב</span>' : '';
      el.innerHTML = `
        ${i < 3 ? `<span class="rank">התאמה #${i + 1}</span>` : ''}
        <div class="artist-top"><div class="avatar" aria-hidden="true">${esc(a.name[0])}</div>
          <div><h2>${esc(a.name)} · ${esc(a.studio)}</h2><p class="meta">${esc(a.city)} · ★ ${a.rating} (${a.reviews} ביקורות)</p></div></div>
        <div class="tags">${tags}</div>
        <div class="portfolio" role="group" aria-label="תיק עבודות לדוגמה"></div>
        <p class="fine">הדמיות לדוגמה, לא צילומי עבודות.</p>
        <div class="quote"><span>הצעה משוערת ${fitTag}</span><b>${fmt(r.q)}</b></div>
        <button type="button" class="btn primary" data-pick="${a.id}">שליחת בקשה להצעת מחיר</button>`;
      const pf = el.querySelector('.portfolio');
      a.portfolio.forEach(item => pf.appendChild(portfolioCanvas(item, a.styles[0])));
      wrap.appendChild(el);
    });
  }
  function initArtists() {
    $('#allArtistsBtn').addEventListener('click', () => {
      showAllArtists = true; enterArtists();
      $('#artistList').children[5].querySelector('[data-pick]').focus({ preventScroll: true });   // the button is gone; go on from the first new card
    });
    $('#artistList').addEventListener('click', e => {
      const b = e.target.closest('[data-pick]'); if (!b) return;
      S.artistId = b.dataset.pick; location.hash = '#/request';
    });
  }

  /* ================= CALENDAR (real dates, demo availability) ================= */
  // One picker for the client's request and the artist's counter offer. The chosen slot is stored as plain text in the
  // existing fields (client.dates / counter.date), so nothing changes in the saved lead or in the database.
  const CAL = { slots: ['10:00', '13:00', '16:00'], months: 3 };
  const dayStart = (d, add = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + add);
  const slotText = (d, time) => `${d.toLocaleDateString('he-IL', { weekday: 'long' })}, ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}, ${time}`;
  const leadSlot = l => (l.counter && l.counter.date) || l.client.dates;
  // Taken for real: another request for this artist that was approved or booked in the same slot.
  const slotHeld = (artistId, text, exceptId) => !!text && Store.all().some(l => l.id !== exceptId && l.artistId === artistId && (l.status === 'approved' || l.status === 'booked') && leadSlot(l) === text);
  // Made-up workload, always the same for the same artist and date (there is no real studio calendar behind it).
  function demoBusy(artistId, d, time) {
    const roll = key => { let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ (h >>> 13)) >>> 0) % 100; };
    const key = `${artistId}|${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    return roll(key) < 30 || roll(key + '|' + time) < 35;
  }
  function daySlots(artistId, d, exceptId) { // [] = closed
    if (d.getDay() === 6) return [];
    return (d.getDay() === 5 ? CAL.slots.slice(0, 1) : CAL.slots).map(time => {
      const text = slotText(d, time);
      return { time, text, free: !demoBusy(artistId, d, time) && !slotHeld(artistId, text, exceptId) };
    });
  }
  function mountCalendar(host, input, artistId, exceptId) {
    const first = dayStart(new Date(), 1); // from tomorrow
    let shift = 0, day = null;
    input.value = '';
    const monthAt = n => new Date(first.getFullYear(), first.getMonth() + n, 1);
    function render(focus) {
      const m = monthAt(shift), days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
      let cells = '<td></td>'.repeat(m.getDay()), rows = '';
      for (let n = 1; n <= days; n++) {
        const d = new Date(m.getFullYear(), m.getMonth(), n), past = d < first, slots = past ? [] : daySlots(artistId, d, exceptId);
        const free = slots.filter(s => s.free).length, on = day && +day === +d;
        const state = past ? 'past' : !slots.length ? 'closed' : free ? 'free' : 'full';
        const say = { past: 'עבר', closed: 'סגור', full: 'מלא', free: free === 1 ? 'שעה פנויה אחת' : free + ' שעות פנויות' }[state];
        cells += `<td><button type="button" class="cal-day ${state}" data-day="${n}" aria-label="${d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })}, ${say}" aria-pressed="${!!on}" ${free ? '' : 'disabled'}>${n}</button></td>`;
        if (d.getDay() === 6 || n === days) { rows += `<tr>${cells}</tr>`; cells = ''; }
      }
      host.innerHTML = `
        <div class="cal-head">
          <button type="button" class="cal-nav" data-move="-1" aria-label="החודש הקודם" ${shift ? '' : 'disabled'}>‹</button>
          <b aria-live="polite">${m.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' })}</b>
          <button type="button" class="cal-nav" data-move="1" aria-label="החודש הבא" ${shift < CAL.months - 1 ? '' : 'disabled'}>›</button>
        </div>
        <table class="cal-grid"><thead><tr>${['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'].map((w, i) => `<th scope="col" abbr="${w}">${'אבגדהוש'[i]}׳</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
        <p class="cal-key"><span class="free">פנוי</span><span class="full">מלא</span></p>
        ${day ? `<div class="chips cal-slots" role="group" aria-label="שעות ביום שנבחר">${daySlots(artistId, day, exceptId).map(s =>
          `<button type="button" class="chip" data-slot="${esc(s.text)}" aria-pressed="${input.value === s.text}" ${s.free ? '' : 'disabled'}>${s.time}${s.free ? '' : ' · מלא'}</button>`).join('')}</div>` : ''}
        <p class="cal-picked" role="status">${input.value ? 'נבחר: <b>' + esc(input.value) + '</b>' : day ? 'בחרו שעה.' : 'בחרו יום פנוי.'}</p>`;
      if (focus) (host.querySelector(focus + ':not([disabled])') || host.querySelector('.cal-nav:not([disabled])'))?.focus();
    }
    host.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.move) { shift += +b.dataset.move; render(`[data-move="${b.dataset.move}"]`); }
      else if (b.dataset.day) { const m = monthAt(shift); day = new Date(m.getFullYear(), m.getMonth(), +b.dataset.day); input.value = ''; render(`[data-day="${b.dataset.day}"]`); }
      else if (b.dataset.slot) { const again = input.value === b.dataset.slot; input.value = again ? '' : b.dataset.slot; render(`[data-slot="${b.dataset.slot}"]`); }
    };
    render();
  }

  /* ================= ADD TO CALENDAR ================= */
  // An .ics file that Google, Apple and Outlook calendars all open. The title says the slot is not confirmed until
  // the lead is booked, and the reminder fires a day before. Times are local ("floating"), like the slot itself.
  const slotDate = text => {
    const m = /(\d{1,2})\.(\d{1,2})\.(\d{4}), (\d{1,2}):(\d{2})/.exec(text || '');
    return m ? new Date(+m[3], m[2] - 1, +m[1], +m[4], +m[5]) : null;
  };
  const icsTime = d => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`; };
  const icsText = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
  // The format limits a line to 75 bytes (a Hebrew letter is 2); a longer one continues after a space.
  function icsFold(line) {
    const bytes = new TextEncoder(); let out = '', used = 0;
    for (const ch of line) {
      const n = bytes.encode(ch).length;
      if (used + n > 75) { out += '\r\n '; used = 1; }
      out += ch; used += n;
    }
    return out;
  }
  // side: 'client' (the request-sent screen) or 'artist' (the inbox). The artist's event is named after the client
  // and lists the job; the phone number stays out, because calendars sync to other services.
  function calendarFile(l, a, side) {
    const start = slotDate(leadSlot(l)); if (!start) return null;
    const booked = l.status === 'booked';
    const forArtist = side === 'artist', d = l.details;
    const title = `TATOOA: ${say(booked ? 'תור לקעקוע' : 'מועד מבוקש לקעקוע (טרם אושר)')} · ${forArtist ? l.client.name : a.name}`;
    const about = !forArtist
      ? say(booked ? 'התור נקבע (בהדגמה). לקראת התור קראו את הוראות הטיפול באתר.' : 'התור עוד לא נקבע. הוא ייקבע אחרי אישור האמן/ית ותשלום המקדמה.')
      : [say(booked ? 'המקדמה נסלקה (בהדגמה) והתור נקבע.' : 'התור עוד לא נקבע: ממתין לאישור ולמקדמה.'),
        `${say(STYLES[d.style])} · ${say(PLACEMENTS[d.placement].label)} · ${cm(d.w)}×${cm(d.h)} ${say('ס״מ')}`,
        `${say('מחיר')}: ${fmt(l.counter ? l.counter.price : l.quote)}`].join('\n');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TATOOA//prototype//HE', 'BEGIN:VEVENT',
      `UID:${l.id}-${forArtist ? 'artist' : 'client'}@tatooa`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
      `DTSTART:${icsTime(start)}`,
      `DTEND:${icsTime(new Date(+start + 2 * 3600e3))}`,   // two hours is a placeholder, the artist sets the real length
      `STATUS:${booked ? 'CONFIRMED' : 'TENTATIVE'}`,
      `SUMMARY:${icsText(title)}`,
      `LOCATION:${icsText(a.studio + ', ' + a.city)}`,
      `DESCRIPTION:${icsText(about)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P1D', `DESCRIPTION:${icsText(title)}`, 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].map(icsFold).join('\r\n') + '\r\n';
  }
  function downloadCalendar(id, side) {
    const l = Store.get(id); if (!l) return;
    const ics = calendarFile(l, ARTISTS.find(x => x.id === l.artistId), side); if (!ics) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })); link.download = 'tatooa-appointment.ics';
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    toast('קובץ היומן ירד. פתחו אותו כדי להוסיף את המועד ליומן.');
  }

  /* ================= REQUEST ================= */
  let simPreview = '';
  function enterRequest() {
    const a = ARTISTS.find(x => x.id === S.artistId);
    S.quote = quoteFor(a);
    const p = S.price, dep = depositOf(S.quote);
    simPreview = snapshot(480, 600, 'image/jpeg', .82, 'small');
    $('#requestSummary').innerHTML = `
      <img src="${simPreview}" alt="ההדמיה שתישלח לאמן/ית">
      <dl>
        <dt>אמן/ית</dt><dd>${esc(a.name)} · ${esc(a.studio)}, ${esc(a.city)}</dd>
        <dt>סגנון</dt><dd>${STYLES[p.style]}${p.coverUp ? ' · Cover-Up' : ''}</dd>
        <dt>מיקום</dt><dd>${PLACEMENTS[p.placement].label}</dd>
        <dt>גודל</dt><dd>${cm(p.w)} × ${cm(p.h)} ס״מ</dd>
        <dt>הערכה</dt><dd>${fmt(S.estimate.low)} – ${fmt(S.estimate.high)}</dd>
        <dt>תקציב</dt><dd>${p.budget ? fmt(p.budget) : 'לא צוין'}</dd>
      </dl>`;
    $('#depositBox').innerHTML = `
      <b>הצעה משוערת: ${fmt(S.quote)}</b>
      <div class="split" aria-hidden="true"><i></i><i></i></div>
      <div class="legend"><span>מקדמה 15% בעת קביעת התור: <b>${fmt(dep)}</b></span><span>יתרה 85% בסטודיו: <b>${fmt(S.quote - dep)}</b></span></div>
      <p class="fine" style="margin:8px 0 0">כולל <b>ביטוח קעקוע</b>: תיקון בחינם כשהתור נקבע דרך TATOOA.</p>`;
    $('#requestError').hidden = true;
    mountCalendar($('#rCal'), $('#rDates'), a.id);
  }
  function initRequest() {
    $('#addToCalendar').addEventListener('click', () => downloadCalendar(S.lastLeadId, 'client'));
    $('#requestForm').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, err = $('#requestError');
      const bad = [...f.querySelectorAll('input[required]')].find(i => !i.checkValidity());
      if (bad) {
        const msg = bad.type === 'checkbox' ? 'יש לאשר את שתי ההצהרות כדי לשלוח.' : bad.id === 'rPhone' ? 'מספר הטלפון לא נראה תקין.' : 'יש למלא שם וטלפון.';
        err.textContent = msg; err.hidden = false; bad.focus(); return;
      }
      err.hidden = true;
      if (Store.remote() && !Account.state.user) {
        err.innerHTML = 'כדי לשלוח בקשה צריך <a href="#/account">להתחבר או להירשם</a>. הפרטים שמילאתם יישמרו כאן.'; err.hidden = false; return;
      }
      const p = S.price, a = ARTISTS.find(x => x.id === S.artistId);
      if (slotHeld(a.id, $('#rDates').value)) { mountCalendar($('#rCal'), $('#rDates'), a.id); err.textContent = 'המועד נתפס בינתיים. בחרו מועד אחר.'; err.hidden = false; return; }
      const lead = {
        id: 'L' + Date.now().toString(36), createdAt: new Date().toISOString(), artistId: a.id, status: 'new',
        client: { name: $('#rName').value.trim(), phone: $('#rPhone').value.trim(), city: $('#rCity').value.trim(), dates: $('#rDates').value.trim(), notes: $('#rNotes').value.trim() },
        details: { ...p }, estimate: { low: S.estimate.low, high: S.estimate.high, mid: S.estimate.mid }, quote: S.quote,
        sim: simPreview, stencil: stencilDataURL(), healthSent: false, aftercareSent: false
      };
      const button = f.querySelector('button[type=submit]');
      let saved;
      button.disabled = true;
      try { saved = await Store.add(lead); }
      catch (x) { err.textContent = 'הבקשה לא נשלחה: ' + x.message; err.hidden = false; return; }
      finally { button.disabled = false; }
      S.lastLeadId = lead.id;
      if (!saved) toast('הדפדפן חוסם שמירה מקומית: הפנייה תישמר רק עד רענון הדף.');
      f.reset();
      location.hash = '#/done';
    });
  }
  // One-page summary for print / "save as PDF". It follows the lead's status, so it never claims an appointment that was not booked.
  function orderSheet(l, a) {
    const d = l.details, c = l.client, booked = l.status === 'booked';
    const price = l.counter ? l.counter.price : l.quote, dep = depositOf(price);
    const row = (k, v) => v ? `<dt>${k}</dt><dd>${v}</dd>` : '';
    const note = booked ? 'המקדמה נסלקה (בהדגמה) והתור נקבע.'
      : l.status === 'declined' ? 'האמן/ית דחה/תה את הבקשה.'
      : 'התור עוד לא נקבע. הוא ייקבע אחרי אישור האמן/ית ותשלום המקדמה.';
    return `
      <header class="os-head"><b class="os-brand" lang="en">TATOOA</b>
        <div><h2>סיכום הזמנה</h2><p>מספר בקשה: <bdi>${esc(l.id)}</bdi> · נשלחה ב־${new Date(l.createdAt).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}</p></div></header>
      <div class="os-body">
        <figure><img src="${esc(l.sim)}" alt="הדמיית הקעקוע על הגוף"><figcaption>ההדמיה להשראה בלבד.</figcaption></figure>
        <div>
          <section><h3>פרטי התור</h3><dl>
            ${row('סטטוס', l.status === 'new' ? 'ממתין לאישור האמן/ית' : STATUS[l.status])}
            ${row('אמן/ית', esc(a.name))}
            ${row('סטודיו', `${esc(a.studio)}, ${esc(a.city)}`)}
            ${row('מועד שהציע/ה האמן/ית', esc(l.counter && l.counter.date))}
            ${row('מועדים מועדפים', esc(c.dates) || 'לא צוינו')}</dl>
            <p class="os-note">${note}</p></section>
          <section><h3>הקעקוע</h3><dl>
            ${row('סגנון', STYLES[d.style] + (d.color === 'color' && d.style !== 'color' ? ' · צבעוני' : '') + (d.coverUp ? ' · Cover-Up' : ''))}
            ${row('מיקום', PLACEMENTS[d.placement].label)}
            ${row('גודל', `${cm(d.w)} × ${cm(d.h)} ס״מ`)}</dl></section>
          <section><h3>פרטי הלקוח/ה</h3><dl>
            ${row('שם', c.name ? `<span translate="no">${esc(c.name)}</span>` : '')}
            ${row('טלפון', `<bdi dir="ltr">${esc(c.phone)}</bdi>`)}
            ${row('עיר', esc(c.city))}
            ${row('הערות', c.notes ? `<span translate="no">${esc(c.notes)}</span>` : '')}</dl></section>
        </div>
      </div>
      <section class="os-cost"><h3>עלויות</h3><dl>
        ${row('טווח ההערכה', `${fmt(l.estimate.low)} – ${fmt(l.estimate.high)}`)}
        ${row('תקציב', d.budget ? fmt(d.budget) : 'לא צוין')}
        ${row(`מקדמה 15%${booked ? ' (נסלקה בהדגמה)' : ', בעת קביעת התור'}`, fmt(dep))}
        ${row('יתרה 85%, בסטודיו', fmt(price - dep))}
        <dt class="os-total">${l.counter ? 'מחיר שהציע/ה האמן/ית' : 'הצעה משוערת'}</dt><dd class="os-total">${fmt(price)}</dd></dl>
        <p class="os-note">המקדמה היא חלק מהמחיר ולא תוספת.</p></section>
      <footer class="os-foot">אב־טיפוס להדגמה אקדמית: האמנים, המחירים והתשלומים בדויים. המסמך אינו קבלה או חשבונית, ואינו מחליף ייעוץ רפואי.</footer>`;
  }
  function initPrintOrder() {
    $('#printOrder').addEventListener('click', async () => {
      try { await $('#orderSheet img').decode(); } catch (e) { /* print without the picture rather than not at all */ }
      window.print();
    });
    // The browser suggests the page title as the PDF file name.
    let title = null;
    window.addEventListener('beforeprint', () => {
      if (currentScreen !== 'done' || title !== null) return;
      title = document.title; document.title = say('TATOOA-סיכום-הזמנה-' + S.lastLeadId);
    });
    window.addEventListener('afterprint', () => { if (title !== null) { document.title = title; title = null; } });
  }
  function enterDone() {
    const l = Store.get(S.lastLeadId); if (!l) { location.hash = '#/home'; return false; }
    const a = ARTISTS.find(x => x.id === l.artistId);
    $('#doneSummary').innerHTML = `<p>הבקשה נשלחה אל <b>${esc(a.name)}</b> (${esc(a.studio)}). בדרך כלל עונים תוך 24 שעות.</p>
      <p class="fine">${Store.remote() ? 'הבקשה נשמרה במסד הנתונים (Neon) ✓' : 'מצב הדגמה: הבקשה נשמרה רק בדפדפן הזה.'}</p>
      <p class="fine">אם התור יאושר תתבקשו לשלם מקדמה של 15% (${fmt(depositOf(l.quote))}). לפני ההגעה יישלח אליכם טופס הצהרת בריאות.</p>`;
    $('#orderSheet').innerHTML = orderSheet(l, a);
    $('#addToCalendar').hidden = l.status === 'declined' || !slotDate(leadSlot(l));
    return true;
  }

  /* ================= ARTIST INBOX ================= */
  const STATUS = { new: 'חדש', countered: 'הצעה נגדית', approved: 'ממתין למקדמה', booked: 'תור נקבע', declined: 'נדחה' };
  let counterOpen = null;
  function enterArtist() {
    if (Store.remote()) Store.load().then(renderInbox).catch(e => toast(e.message));
    const sel = $('#artistSelect');
    if (!sel.options.length) {
      sel.innerHTML = '<option value="all">כל האמנים (תצוגת הדגמה)</option>' + ARTISTS.map(a => `<option value="${a.id}">${esc(a.name)} · ${esc(a.studio)}</option>`).join('');
    }
    const last = Store.get(S.lastLeadId);
    if (last && sel.dataset.auto !== S.lastLeadId) { sel.value = last.artistId; sel.dataset.auto = S.lastLeadId; }
    renderInbox();
  }
  function renderInbox() {
    const who = $('#artistSelect').value || 'all';
    const leads = Store.all().filter(l => who === 'all' || l.artistId === who);
    const count = s => leads.filter(l => l.status === s).length;
    $('#inboxStats').innerHTML = `<span class="stat"><b>${count('new')}</b>חדשות</span><span class="stat"><b>${count('approved') + count('countered')}</b>ממתינות</span><span class="stat"><b>${count('booked')}</b>תורים</span>`;
    const signedOut = Store.remote() && !Account.state.user;
    $('#leadLogin').hidden = !signedOut;
    $('#clearDemo').hidden = Store.remote();
    $('#leadEmpty').hidden = signedOut || leads.length > 0;
    $('#leadList').innerHTML = leads.map(leadCard).join('');
    const open = counterOpen && leads.find(l => l.id === counterOpen);
    if (open && $('#cCal-' + open.id)) mountCalendar($('#cCal-' + open.id), $('#cDate-' + open.id), open.artistId, open.id);
    renderSampleLead(signedOut || leads.length === 0);
  }
  // A made-up request shown while the inbox is locked or empty, so an artist (or a visitor) can see what a lead looks like.
  // It is never saved and its buttons are switched off.
  let sampleLead = null;
  function getSampleLead() {
    if (sampleLead) return sampleLead;
    const d = { w: 6, h: 15, placement: 'forearm', style: 'realism', color: 'bw', complexity: 2, coverUp: false, budget: 1500 };
    const e = estimate(d), a = ARTISTS[2];
    const c = mkCanvas(400, 500);
    compose(c.getContext('2d'), 400, 500, {
      watermark: 'small', body: builtinBody('forearm'), sketch: renderSketch(SKETCHES.find(s => s.id === 'fine-rose'), 'color', 600),
      state: { x: .5, y: .4, scale: .34, rot: -4, opacity: .95 }
    });
    const lead = {
      id: 'sample', artistId: a.id, status: 'new', createdAt: Date.now(), details: d, estimate: e, quote: Math.max(a.min, round50(e.mid * a.factor)),
      client: { name: 'לקוח/ה לדוגמה', phone: '050-0000000', city: '', dates: '', notes: 'כאן יופיעו ההערות שהלקוח/ה כתב/ה בבקשה.' },
      sim: c.toDataURL('image/jpeg', .82), stencil: ''
    };
    if (TatooaArt.isReady('forearm')) sampleLead = lead;   // do not keep a frame drawn before the photo arrived
    return lead;
  }
  function renderSampleLead(show) {
    $('#leadSample').hidden = !show;
    if (!show) return;
    const host = $('#leadSampleCard');
    host.innerHTML = leadCard(getSampleLead());
    host.querySelectorAll('button').forEach(b => { b.disabled = true; });
  }
  function leadCard(l) {
    const a = ARTISTS.find(x => x.id === l.artistId), d = l.details, dep = depositOf(l.quote);
    const price = l.counter ? l.counter.price : l.quote;
    const budgetLine = d.budget
      ? `${fmt(d.budget)} ${d.budget >= l.estimate.low ? '<span class="tag good">מתאים להערכה</span>' : '<span class="tag bad">מתחת להערכה</span>'}`
      : 'לא צוין';
    const date = new Date(l.createdAt).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });
    let actions = '';
    if (l.status === 'new') {
      actions = counterOpen === l.id ? `
        <div class="counter">
          <label class="field"><span>מחיר מוצע (₪)</span><input type="number" min="0" step="50" id="cPrice-${l.id}" value="${l.quote}"></label>
          <fieldset class="field"><legend>מועד מוצע</legend>${l.client.dates ? `<p class="fine">הלקוח/ה ביקש/ה: ${esc(l.client.dates)}</p>` : ''}<input type="hidden" id="cDate-${l.id}"><div class="cal" id="cCal-${l.id}"></div></fieldset>
          <button type="button" class="btn dark small" data-act="sendCounter" data-id="${l.id}">שליחת ההצעה</button>
          <button type="button" class="btn text" data-act="cancelCounter" data-id="${l.id}">ביטול</button>
        </div>` : `
        <button type="button" class="btn primary small" data-act="approve" data-id="${l.id}">אישור ב־${fmt(l.quote)}</button>
        <button type="button" class="btn ghost small" data-act="counter" data-id="${l.id}">הצעת מחיר/מועד אחר</button>
        <button type="button" class="btn text" data-act="decline" data-id="${l.id}">דחייה</button>`;
    } else if (l.status === 'countered') {
      actions = `<p class="fine">נשלחה הצעה: ${fmt(l.counter.price)}${l.counter.date ? ', ' + esc(l.counter.date) : ''}. ממתין ללקוח/ה.</p>
        <button type="button" class="btn dark small" data-act="clientAccepts" data-id="${l.id}">סימולציה: הלקוח/ה אישר/ה</button>`;
    } else if (l.status === 'approved') {
      actions = `<p class="fine">ממתין למקדמה של ${fmt(depositOf(price))} מהלקוח/ה.</p>
        <button type="button" class="btn dark small" data-act="pay" data-id="${l.id}">סימולציה: המקדמה נסלקה</button>`;
    } else if (l.status === 'booked') {
      const pdep = depositOf(price);
      actions = `<p class="fine">מקדמה ${fmt(pdep)} נסלקה · יתרה לגבייה בסטודיו: <b>${fmt(price - pdep)}</b></p>
        <button type="button" class="btn ghost small" data-act="health" data-id="${l.id}" ${l.healthSent ? 'disabled' : ''}>${l.healthSent ? 'הצהרת בריאות נשלחה ✓' : 'שליחת הצהרת בריאות'}</button>
        <button type="button" class="btn ghost small" data-act="aftercare" data-id="${l.id}" ${l.aftercareSent ? 'disabled' : ''}>${l.aftercareSent ? 'הוראות טיפול נשלחו ✓' : 'שליחת הוראות טיפול (Aftercare)'}</button>`;
    } else {
      actions = '<p class="fine">הפנייה נדחתה.</p>';
    }
    if (l.status !== 'declined' && slotDate(leadSlot(l))) actions += `
        <button type="button" class="btn ghost small" data-act="calendar" data-id="${l.id}">הוספה ליומן</button>`;
    const stencil = l.status === 'booked'
      ? `<div class="stencil"><img src="${l.stencil}" alt="סטנסיל נקי של הסקיצה"><a class="btn dark small" href="${l.stencil}" download="tatooa-stencil-${l.id}.png">הורדת סטנסיל נקי</a></div>`
      : `<div class="stencil locked"><b>הסטנסיל נעול</b><br>הסקיצה הנקייה, ללא סימן מים, נפתחת אחרי סליקת המקדמה.</div>`;
    return `<article class="card lead">
      <div class="sim"><img src="${l.sim}" alt="הדמיית הלקוח/ה עם סימן מים"></div>
      <div>
        <h2><bdi translate="no">${esc(l.client.name)}</bdi> <span class="status ${l.status}">${STATUS[l.status]}</span></h2>
        <p class="fine">${date}${$('#artistSelect').value === 'all' ? ' · אל ' + esc(a.name) : ''}</p>
        <dl>
          <dt>סגנון</dt><dd>${STYLES[d.style]}${d.color === 'color' ? ' · צבעוני' : ''}${d.coverUp ? ' · <b>Cover-Up</b>' : ''}</dd>
          <dt>מיקום</dt><dd>${PLACEMENTS[d.placement].label}</dd>
          <dt>גודל</dt><dd>${cm(d.w)} × ${cm(d.h)} ס״מ</dd>
          <dt>הערכה</dt><dd>${fmt(l.estimate.low)} – ${fmt(l.estimate.high)}</dd>
          <dt>תקציב</dt><dd>${budgetLine}</dd>
          <dt>טלפון</dt><dd dir="ltr" style="text-align:end">${esc(l.client.phone)}</dd>
          ${l.client.city ? `<dt>עיר</dt><dd>${esc(l.client.city)}</dd>` : ''}
          ${l.client.dates ? `<dt>מועדים</dt><dd>${esc(l.client.dates)}</dd>` : ''}
        </dl>
        ${l.client.notes ? `<p class="notes" translate="no">${esc(l.client.notes)}</p>` : ''}
      </div>
      <div class="lead-actions">${actions}${stencil}</div>
    </article>`;
  }
  function initArtist() {
    $('#artistSelect').addEventListener('change', renderInbox);
    $('#leadList').addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const id = b.dataset.id;
      if (b.dataset.act === 'calendar') { downloadCalendar(id, 'artist'); return; }
      const target = Store.get(id);
      if ((b.dataset.act === 'approve' || b.dataset.act === 'clientAccepts') && slotHeld(target.artistId, leadSlot(target), id)) {
        if (target.status !== 'new') Store.update(id, { status: 'new' });
        counterOpen = id;
        toast('המועד הזה כבר תפוס בפנייה אחרת. צריך לבחור מועד אחר.'); renderInbox(); return;
      }
      switch (b.dataset.act) {
        case 'approve': Store.update(id, { status: 'approved' }); toast('אושר. הלקוח/ה יתבקש/תתבקש לשלם מקדמה.'); break;
        case 'counter': counterOpen = id; break;
        case 'cancelCounter': counterOpen = null; break;
        case 'sendCounter': {
          const price = Math.max(0, parseFloat($(`#cPrice-${id}`).value) || 0);
          Store.update(id, { status: 'countered', counter: { price, date: $(`#cDate-${id}`).value.trim() } });
          counterOpen = null; toast('ההצעה נשלחה ללקוח/ה.'); break;
        }
        case 'clientAccepts': Store.update(id, { status: 'approved' }); break;
        case 'decline': Store.update(id, { status: 'declined' }); break;
        case 'pay': Store.update(id, { status: 'booked' }); toast('המקדמה נסלקה. הסטנסיל הנקי נפתח.'); break;
        case 'health': Store.update(id, { healthSent: true }); toast('טופס הצהרת בריאות נשלח ללקוח/ה.'); break;
        case 'aftercare': Store.update(id, { aftercareSent: true }); toast('הוראות הטיפול נשלחו.'); break;
      }
      renderInbox();
    });
    $('#clearDemo').addEventListener('click', () => {
      if (!confirm(say('למחוק את כל פניות ההדגמה מהדפדפן הזה?'))) return;
      Store.clear(); S.lastLeadId = null; renderInbox(); toast('נתוני ההדגמה נמחקו.');
    });
    window.addEventListener('storage', e => { if (e.key === Store.key && currentScreen === 'artist') renderInbox(); });
  }

  /* ================= SOUND ================= */
  // Store-entry style "achievement" chime, synthesized with Web Audio (no audio file, no licensing).
  // Plays when the client finishes the simulation (clicks "להערכת מחיר"). Mute choice is remembered.
  const Sound = (() => {
    const KEY = 'tatooa.muted.v1';
    let ctx = null, muted = false;
    try { muted = localStorage.getItem(KEY) === '1'; } catch (e) { }
    const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function bell(ac, freq, t, dur, gain) {
      // a bell = a few sine partials with a fast attack and an exponential decay
      [[1, 1], [2.01, .35], [3.99, .12]].forEach(([mult, amp]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = freq * mult;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(gain * amp, t + .012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(ac.destination);
        o.start(t); o.stop(t + dur + .05);
      });
    }
    function chime() {
      if (muted || reduceMotion()) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = ctx || new AC();
        if (ctx.state === 'suspended') ctx.resume();
        const t = ctx.currentTime + .02;
        // ding-dong-DING: E5, G5, then a bright C6 that rings longer
        bell(ctx, 659.25, t, .45, .22);
        bell(ctx, 783.99, t + .14, .45, .22);
        bell(ctx, 1046.5, t + .30, 1.1, .26);
      } catch (e) { }
    }
    function setMuted(m) {
      muted = m;
      try { localStorage.setItem(KEY, m ? '1' : '0'); } catch (e) { }
    }
    return { chime, setMuted, get muted() { return muted; } };
  })();
  function initSound() {
    const btn = $('#muteBtn');
    const paint = () => {
      btn.setAttribute('aria-pressed', String(Sound.muted));
      btn.textContent = Sound.muted ? '🔇' : '🔔';
      // A fixed name plus aria-pressed (pressed = muted); a name that also flips would be announced twice over.
      btn.title = 'השתקת צלילים';
      btn.setAttribute('aria-label', 'השתקת צלילים');
    };
    btn.addEventListener('click', () => { Sound.setMuted(!Sound.muted); paint(); if (!Sound.muted) Sound.chime(); });
    paint();
    // The click is a user gesture, so the browser allows audio to start.
    $('[data-screen="studio"] .actions a[href="#/price"]').addEventListener('click', Sound.chime);
  }

  /* ================= SAVED SIMULATIONS ================= */
  // "Save for comparison" keeps a small picture of the current simulation; the dialog shows two of them side by side.
  // Simulations on an uploaded body photo stay in memory only (body images are sensitive data).
  const SIMS_KEY = 'tatooa.savedSims.v1', SIMS_MAX = 8;
  let sims = [], picked = [];   // picked: ids of the (up to two) simulations on show

  function readSims() {
    try {
      const list = JSON.parse(localStorage.getItem(SIMS_KEY));
      return Array.isArray(list) ? list.filter(s => s && s.id && String(s.img).startsWith('data:image/jpeg')) : [];
    } catch (e) { return []; }
  }
  function storeSims() {   // false: storage is blocked or full, so the list lives only until the page closes
    try { localStorage.setItem(SIMS_KEY, JSON.stringify(sims.filter(s => !s.upload))); return true; }
    catch (e) { return false; }
  }
  function labelGalleryBtn() { $('#galleryBtn').textContent = 'השוואת קעקועים' + (sims.length ? ` (${sims.length})` : ''); }
  function saveSim() {
    if (onMap()) return;
    const img = snapshot(400, 500, 'image/jpeg', .82, 'small');
    if (sims.some(s => s.img === img)) { toast('ההדמיה הזו כבר שמורה.'); return; }
    if (sims.length >= SIMS_MAX) { toast(`אפשר לשמור עד ${SIMS_MAX} הדמיות. מחקו אחת בחלון ההשוואה.`); return; }
    const sketch = SKETCHES.find(s => s.id === S.sketchId), size = sizeCm();
    sims.push({
      id: Date.now().toString(36) + sims.length, img, upload: S.bodySrc === 'upload',
      name: (S.sketchId === 'user' ? 'סקיצה שהעליתם' : sketch.name) + (S.extras.length ? ` +${S.extras.length}` : ''),
      info: `${PLACEMENTS[S.placement].label} · ${cm(size.w)} × ${cm(size.h)} ס״מ`
    });
    const stored = storeSims(); labelGalleryBtn();
    toast(sims.length < 2 ? 'נשמר. שמרו עוד הדמיה אחת כדי להשוות.' : stored ? 'נשמר להשוואה.' : 'נשמר, אבל רק עד סגירת הדף.');
  }
  function renderSims() {
    picked = picked.filter(id => sims.some(s => s.id === id));
    for (const s of [...sims].reverse()) if (picked.length < 2 && !picked.includes(s.id)) picked.push(s.id);
    $('#simHint').textContent = sims.length > 1 ? 'לחצו על הדמיה ברשימה כדי להציג אותה. מוצגות שתיים בכל פעם.'
      : 'שמרו לפחות שתי הדמיות בעזרת "שמירה" כדי להשוות ביניהן.';
    $('#simPair').innerHTML = picked.map(id => sims.find(s => s.id === id)).map(s => `
      <figure><img src="${esc(s.img)}" alt="הדמיה: ${esc(s.name)}, ${esc(s.info)}">
        <figcaption><b>${esc(s.name)}</b><span>${esc(s.info)}</span></figcaption></figure>`).join('');
    $('#simList').innerHTML = sims.map(s => `
      <li><button type="button" class="sim-thumb" data-pick="${esc(s.id)}" aria-pressed="${picked.includes(s.id)}"><img src="${esc(s.img)}" alt="${esc(s.name)}, ${esc(s.info)}"></button>
        <button type="button" class="btn text danger" data-del="${esc(s.id)}" aria-label="מחיקת ${esc(s.name)}">מחיקה</button></li>`).join('');
  }
  function initSims() {
    const dialog = $('#simDialog');
    sims = readSims(); labelGalleryBtn();
    $('#saveSimBtn').addEventListener('click', saveSim);
    $('#galleryBtn').addEventListener('click', () => { picked = []; renderSims(); dialog.showModal(); });
    $('#simClose').addEventListener('click', () => dialog.close());
    window.addEventListener('hashchange', () => dialog.close());
    $('#simList').addEventListener('click', e => {
      const pick = e.target.closest('[data-pick]'), del = e.target.closest('[data-del]');
      if (pick) {
        const id = pick.dataset.pick;
        if (picked.includes(id)) return;
        picked = [...picked, id].slice(-2);   // the one shown longest makes room
        renderSims(); $(`#simList [data-pick="${id}"]`).focus();
      } else if (del) {
        sims = sims.filter(s => s.id !== del.dataset.del); storeSims(); labelGalleryBtn(); renderSims();
        $('#simClose').focus();
      }
    });
  }

  /* ================= RESUME ================= */
  // The last simulation is kept in this browser only, so the home screen can offer to continue it.
  // A body photo the user uploaded is NOT saved (body images are sensitive data): only the design and its
  // placement are, and the user is asked to upload the photo again.
  const LAST_KEY = 'tatooa.lastSim.v1';
  const SAVED_FIELDS = ['gender', 'view', 'bodySrc', 'bodyKind', 'area', 'category', 'sketchId', 'style', 'x', 'y', 'scale', 'rot', 'flip', 'opacity', 'placement', 'areaCm', 'coverUp'];
  const sketchURLs = new WeakMap();   // encoding an uploaded sketch is slow, so do it once per upload
  let saveTimer = 0;
  function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveLast, 400); }
  function saveLast() {
    clearTimeout(saveTimer); saveTimer = 0;
    if (onMap()) return;
    const data = Object.fromEntries(SAVED_FIELDS.map(k => [k, S[k]]));
    if (S.sketchId === 'user' && S.userSketch) {
      if (!sketchURLs.has(S.userSketch)) sketchURLs.set(S.userSketch, S.userSketch.toDataURL('image/png'));
      data.userSketch = sketchURLs.get(S.userSketch);
    }
    data.extras = S.extras.map(L => Object.assign({}, L, { userSketch: L.sketchId === 'user' && L.userSketch ? L.userSketch.toDataURL('image/png') : null }));
    try { localStorage.setItem(LAST_KEY, JSON.stringify(data)); $('#resumeBtn').hidden = false; }
    catch (e) { /* storage blocked or full: run without saving */ }
  }
  function readLast() {   // null if nothing was saved, or if it no longer matches the site (a removed photo or design)
    try {
      const d = JSON.parse(localStorage.getItem(LAST_KEY));
      const ok = d && BODIES[d.bodyKind] && STYLES[d.style] && PLACEMENTS[d.placement]
        && (d.sketchId === 'user' ? String(d.userSketch).startsWith('data:image/png') : SKETCHES.some(s => s.id === d.sketchId))
        && ['x', 'y', 'scale', 'rot', 'opacity', 'areaCm'].every(k => Number.isFinite(d[k]));
      return ok ? d : null;
    } catch (e) { return null; }
  }
  async function resumeLast() {
    const d = readLast();
    if (!d) { $('#resumeBtn').hidden = true; toast('לא נמצאה הדמיה שמורה.'); return; }
    if (d.sketchId === 'user') {
      try {
        const img = new Image(); img.src = d.userSketch; await img.decode();
        S.userSketch = downscale(img, 800);
      } catch (e) { toast('לא הצלחנו לטעון את ההדמיה השמורה.'); return; }
    }
    const extras = [];
    for (const L of Array.isArray(d.extras) ? d.extras.slice(0, EXTRAS_MAX) : []) {
      if (!STYLES[L.style] || !['x', 'y', 'scale', 'rot', 'opacity'].every(k => Number.isFinite(L[k]))) continue;
      if (L.sketchId !== 'user') { if (SKETCHES.some(s => s.id === L.sketchId)) extras.push(L); continue; }
      try { const img = new Image(); img.src = L.userSketch; await img.decode(); extras.push(Object.assign({}, L, { userSketch: downscale(img, 800) })); }
      catch (e) { /* that one sketch is lost, keep the rest */ }
    }
    S.extras = extras;
    const needsPhoto = d.bodySrc === 'upload' && !S.userBody;
    for (const k of SAVED_FIELDS) S[k] = d[k];
    S.flip = !!S.flip;   // simulations saved before mirroring existed have no value
    if (!TatooaArt.CATEGORIES[S.category]) S.category = (SKETCHES.find(s => s.id === S.sketchId) || SKETCHES[0]).cat;   // saved in a category that was removed
    if (needsPhoto) { S.bodySrc = 'builtin'; pendingCover = !!d.coverUp; S.coverUp = false; }
    else if (d.bodySrc !== 'upload') S.coverUp = false;
    Object.assign(S, { mode: 'close', hover: null, spotFor: null });
    location.hash = '#/studio';
    renderStudioControls(); draw();
    if (needsPhoto) toast('העיצוב נשמר. כדי להמשיך על התמונה שלכם, העלו אותה שוב.');
  }
  function initResume() {
    $('#resumeBtn').hidden = !readLast();
    $('#resumeBtn').addEventListener('click', resumeLast);
    window.addEventListener('pagehide', () => { if (saveTimer) saveLast(); });   // don't lose a change made just before leaving
  }

  /* ================= LIVE CAMERA (livecam.js) ================= */
  function initLive() {
    TatooaLive.init({
      sketch: currentSketch, area: () => S.area, flip: () => S.flip, opacity: () => S.opacity, mark: drawSmallMark, share: shareCanvas,
      name: () => S.sketchId === 'user' ? 'הסקיצה שלי' : SKETCHES.find(s => s.id === S.sketchId).name,
      step(by) {   // the next or previous design of the category that is open in the studio
        const list = SKETCHES.filter(s => TatooaArt.inCategory(s, S.category));
        const at = list.findIndex(s => s.id === S.sketchId);
        S.sketchId = list[at < 0 ? 0 : (at + by + list.length) % list.length].id;
        renderStudioControls(); draw();
      },
      toStudio(p) {   // the captured picture becomes the visitor's own body photo, with the design in the same place
        S.userBody = p.body; S.bodySrc = 'upload'; S.mode = 'close'; S.coverUp = false; S.spotFor = null; if (!S.gender) S.gender = 'woman';
        S.placement = p.placement; S.areaCm = clamp(Math.round(p.areaCm), 4, 80);
        Object.assign(S, { x: p.x, y: p.y, scale: clamp(p.scale, .08, .9), rot: Math.round(((p.rot + 540) % 360) - 180) });
        renderStudioControls(); draw(); toast('התמונה בסטודיו. אפשר לדייק ולהמשיך להערכת מחיר.');
        stage.focus({ preventScroll: true }); stage.scrollIntoView({ block: 'center' });
      }
    });
  }

  /* ================= ROUTER ================= */
  const FLOW = ['studio', 'price', 'artists', 'request'];
  const BASE_TITLE = document.title;
  let currentScreen = null;
  function route() {
    let name = (location.hash.match(/^#\/(\w+)/) || [])[1] || 'home';
    if (!$(`[data-screen="${name}"]`)) name = 'home';
    if (name === 'request' && !S.artistId) { location.replace('#/artists'); return; }
    if ((name === 'artists' || name === 'request') && !S.price) enterPrice();
    if (name === 'price') enterPrice();
    if (name === 'artists') { showAllArtists = false; enterArtists(); }
    if (name === 'request') enterRequest();
    if (name === 'done' && !enterDone()) return;
    if (name === 'artist') enterArtist();
    if (name === 'studio') draw();
    if (name === 'home') heroSweep();
    if (name === 'account') Account.checkDatabase();

    $$('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
    $$('[data-nav]').forEach(a => {
      const on = a.dataset.nav === name || (a.dataset.nav === 'studio' && (name === 'price' || name === 'request'));
      a.classList.toggle('active', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    });
    const idx = FLOW.indexOf(name);
    $('#stepper').hidden = idx < 0;
    $$('#stepper li').forEach((li, i) => { li.classList.toggle('current', i === idx); li.classList.toggle('done', idx > -1 && i < idx); });
    if (currentScreen !== null) { window.scrollTo(0, 0); $(`[data-screen="${name}"] h1`)?.focus({ preventScroll: true }); }
    setTitle(name);
    currentScreen = name;
  }
  // Each screen gets its own page title (WCAG 2.4.2), since this is a single page.
  function setTitle(name) {
    const heading = $(`[data-screen="${name}"] h1`);
    document.title = name === 'home' || !heading ? say(BASE_TITLE) : say(heading.textContent.trim()) + ' – TATOOA';
  }
  document.addEventListener('tatooa:lang', () => { setTitle(currentScreen || 'home'); draw(); });

  /* ================= INIT ================= */
  // The home picture shows a botanical rose (Shiri's choice). It is a ready-made picture with a clear background, not one of the studio's sketches.
  const heroRose = new Image(); heroRose.onload = () => drawHero(); heroRose.src = 'assets/photos/hero-rose.webp';
  function drawHero() {
    if (!heroRose.complete || !heroRose.naturalWidth) return;   // drawn when it arrives
    const c = $('#heroCanvas'), sk = heroRose;
    const state = { x: .5, y: .4, scale: .34, rot: -4, opacity: .95 };
    compose(c.getContext('2d'), W, H, { watermark: false, body: builtinBody('forearm'), sketch: sk, state });
    compose($('#heroBefore').getContext('2d'), W, H, { watermark: false, body: builtinBody('forearm'), bare: true });
  }
  // Photos load after the page; redraw everything that shows them, once per burst of arrivals.
  let artTimer = 0;
  TatooaArt.onReady(() => {
    clearTimeout(artTimer);
    artTimer = setTimeout(() => {
      if (S.spotFor && TatooaArt.isReady(S.spotFor)) { placeAt(S.spotFor); S.spotFor = null; syncSliders(); }
      renderStudioControls(); drawHero(); draw(); TatooaLive.refresh();
      if (currentScreen === 'artists') enterArtists();
      if (currentScreen === 'artist') renderInbox();
    }, 60);
  });
  initSound();
  initStudio(); initPrice(); initArtists(); initRequest(); initPrintOrder(); initArtist();
  initResume();
  initSims();
  initLive();
  renderStudioControls();
  drawHero();
  window.addEventListener('hashchange', route);
  // Wait for the server's answer before the first screen, so the inbox never flashes browser-only data.
  Account.onChange(() => { Store.load().catch(() => { }).then(() => { if (currentScreen === 'artist') renderInbox(); }); });
  Account.ready.then(() => Store.load().catch(() => { })).then(route);
  // Re-render canvases once Heebo is loaded (used by the script sketch and the watermark).
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('300 64px Heebo'), document.fonts.load('800 40px Heebo'), document.fonts.load('500 20px Heebo')])
      .then(() => { sketchCache.clear(); renderSketchGrid(); drawHero(); draw(); }).catch(() => { });
  }
})();
