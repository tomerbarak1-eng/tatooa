/* TATOOA live camera: the chosen design sits on the visitor's own hand or forearm and moves with it.
   - Hand tracking is MediaPipe Hand Landmarker 0.10.21, served from assets/vendor/mediapipe and loaded only when the
     camera is started. Don't upgrade to 1.x without checking: 1.5.0 sends usage reports to Google, this version doesn't.
   - Privacy: every frame is handled in the browser. Nothing is recorded, stored or uploaded. A still picture exists only
     after "capture", and leaves the page only if the visitor shares it or takes it to the studio. The background is blurred by default.
   - The tracker finds the hand (21 points), not the arm. The forearm position is worked out from the hand's direction,
     corrected by looking for skin-coloured pixels behind the wrist, so it is less exact than the back of the hand.
   app.js calls TatooaLive.init(host) and owns the design, the sharing and the move to the studio. */
'use strict';
window.TatooaLive = (() => {
  const LIB = 'assets/vendor/mediapipe/';
  const $ = s => document.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y }), len = v => Math.hypot(v.x, v.y);
  const cross = (a, b) => a.x * b.y - a.y * b.x;

  // Sizes in cm, for an average adult hand. The origin is the wrist and y points to the elbow.
  // size: the design's longer side; bend: radius of the skin's curve; reach: how far it can be dragged.
  const SPOTS = {
    hand: { at: { x: .2, y: -4.7 }, size: 6, max: 10, bend: 6.5, reach: 5 },
    forearm: { at: { x: 0, y: 8 }, size: 9, max: 18, bend: 4, reach: 9 }
  };
  const PPC = 36;          // drawing resolution of the prepared ink, pixels per cm
  const HOLD_MS = 300;     // keep the design for a moment when the tracker misses a few frames

  let host, dialog, canvas, g, video;
  let landmarker = null, loading = null, stream = null, raf = 0, run = 0;   // run: grows on every start/stop, so late answers are ignored
  let facing = matchMedia('(pointer:coarse)').matches ? 'environment' : 'user', mirrored = true;
  let mode = 'idle';       // idle | loading | live | still
  let spot = 'hand', size = SPOTS.hand.size, angle = 0, offset = { x: 0, y: 0 }, blur = true;
  let ink = null, track = null, still = null, lastFrame = -1, softness = 0;
  let frame, sharp, tiny, skinCanvas;

  /* ---------- the design, turned and curved around the skin ---------- */
  function prepareInk() {
    if (!host) return;
    const sk = host.sketch(), k = size / Math.max(sk.width, sk.height);
    const w = sk.width * k, h = sk.height * k, d = Math.ceil(Math.hypot(w, h) * PPC);
    const flat = mk(d, d), f = flat.getContext('2d');
    f.translate(d / 2, d / 2); f.rotate(angle * Math.PI / 180); if (host.flip()) f.scale(-1, 1);
    f.imageSmoothingQuality = 'high';
    f.drawImage(sk, -w * PPC / 2, -h * PPC / 2, w * PPC, h * PPC);
    const r = SPOTS[spot].bend * PPC, edge = Math.min(d / 2, r * 1.45);
    const out = mk(d, d), o = out.getContext('2d'), step = 4;
    for (let t = -edge; t < edge; t += step) {      // thin strips get narrower towards the sides of the arm
      const a = r * Math.sin(t / r), b = r * Math.sin(Math.min(t + step, edge) / r);
      o.drawImage(flat, t + d / 2, 0, step, d, a + d / 2, 0, b - a + .6, d);
    }
    ink = { canvas: out, w, h };
  }

  /* ---------- tracking ---------- */
  function readHand(result, W, H, now) {
    const lm = result && result.landmarks && result.landmarks[0];
    if (!lm) { if (track && now - track.seen > HOLD_MS) track = null; return; }
    const at = i => ({ x: (mirrored ? 1 - lm[i].x : lm[i].x) * W, y: lm[i].y * H });
    const raw = { wrist: at(0), index: at(5), middle: at(9), pinky: at(17) };
    const palm = Math.max(len(sub(raw.middle, raw.wrist)), len(sub(raw.index, raw.pinky)));
    if (track && len(sub(raw.wrist, track.p.wrist)) > palm * 1.5) track = null;   // jumped: this is another hand
    if (!track) track = { p: raw, side: 0, other: 0, arm: 0, armLost: 0, armInside: true, cm: 0 };
    else for (const k in raw) {                     // steady when the hand is still, quick when it moves
      const p = track.p[k], move = len(sub(raw[k], p)) / palm, a = clamp(.25 + move * 9, 0, 1);
      track.p[k] = { x: p.x + (raw[k].x - p.x) * a, y: p.y + (raw[k].y - p.y) * a };
    }
    track.seen = now;
    const p = track.p, i = sub(p.index, p.wrist), q = sub(p.pinky, p.wrist);
    const turn = cross(i, q) / (len(i) * len(q) || 1);   // the sign says which side of the hand faces the camera
    track.facing = Math.sign(turn) || 1;
    if (Math.abs(turn) > .15) {
      if (!track.side) track.side = track.facing;   // the first side shown is the tattooed one
      track.other = track.facing === track.side ? 0 : track.other + 1;
    }
    const cm = Math.max(len(sub(p.middle, p.wrist)) / 9, len(sub(p.index, p.pinky)) / 6.2);
    track.cm = track.cm ? track.cm + (cm - track.cm) * .4 : cm;
  }

  // Looks for the arm behind the wrist: which directions hold the same skin colour as the hand itself?
  function findArm(W, H) {
    const p = track.p, k = 160 / W, h = Math.round(H * k);
    if (skinCanvas.width !== 160 || skinCanvas.height !== h) { skinCanvas.width = 160; skinCanvas.height = h; }
    const s = skinCanvas.getContext('2d', { willReadFrequently: true });
    s.drawImage(frame, 0, 0, 160, h);
    const d = s.getImageData(0, 0, 160, h).data;
    const px = (x, y) => {
      x = Math.round(x * k); y = Math.round(y * k);
      if (x < 0 || y < 0 || x >= 160 || y >= h) return null;
      const n = (y * 160 + x) * 4, sum = d[n] + d[n + 1] + d[n + 2] + 1;
      return [d[n] / sum, d[n + 1] / sum, sum];
    };
    const ref = [0, 0, 0]; let n = 0;
    for (const a of [.3, .45, .6, .75]) for (const b of [p.index, p.middle, p.pinky]) {
      const c = px(p.wrist.x + (b.x - p.wrist.x) * a, p.wrist.y + (b.y - p.wrist.y) * a);
      if (c) { ref[0] += c[0]; ref[1] += c[1]; ref[2] += c[2]; n++; }
    }
    if (!n) return;
    ref.forEach((v, i) => { ref[i] = v / n; });
    const back = sub(p.wrist, p.middle), base = Math.atan2(back.y, back.x);
    let sum = 0, weight = 0, inside = 0, best = 0;
    for (let deg = -108; deg <= 108; deg += 6) {
      const a = base + deg * Math.PI / 180; let hit = 0, all = 0;
      for (let r = 4; r <= 11; r++) {
        const c = px(p.wrist.x + Math.cos(a) * r * track.cm, p.wrist.y + Math.sin(a) * r * track.cm);
        if (!c) continue;
        all++;
        if (Math.abs(c[0] - ref[0]) + Math.abs(c[1] - ref[1]) < .04 && c[2] > ref[2] * .4 && c[2] < ref[2] * 1.8) hit++;
      }
      if (all < 4) continue;
      inside++;
      const v = hit / all * (1 - Math.abs(deg) / 400); best = Math.max(best, v);
      if (v > .55) { sum += deg * v * v; weight += v * v; }
    }
    track.armInside = inside > 9;
    track.armLost = best > .6 ? 0 : track.armLost + 1;   // sleeves, or too dark
    track.arm += ((weight ? sum / weight : 0) - track.arm) * .25;
  }

  // Where one cm to the side (ex) and one cm towards the elbow (ey) land on the picture, and the design's centre.
  function pose() {
    const p = track.p; let ex, ey;
    if (spot === 'hand') {   // three points of the hand give the tilt of its surface
      const s = track.facing, ix = -2.8 * s, iy = -8.6, qx = 3.4 * s, qy = -7.6, det = ix * qy - qx * iy;
      const i = sub(p.index, p.wrist), q = sub(p.pinky, p.wrist);
      ex = { x: (i.x * qy - q.x * iy) / det, y: (i.y * qy - q.y * iy) / det };
      ey = { x: (ix * q.x - qx * i.x) / det, y: (ix * q.y - qx * i.y) / det };
    } else {
      const b = sub(p.wrist, p.middle), a = Math.atan2(b.y, b.x) + track.arm * Math.PI / 180;
      ey = { x: Math.cos(a) * track.cm, y: Math.sin(a) * track.cm };
      ex = { x: ey.y, y: -ey.x };
    }
    const at = SPOTS[spot].at, x = at.x + offset.x, y = at.y + offset.y;
    return { ex, ey, x: p.wrist.x + ex.x * x + ey.x * y, y: p.wrist.y + ex.y * x + ey.y * y };
  }

  /* ---------- drawing ---------- */
  function drawScene(W, H) {   // the camera picture, sharp around the hand and blurred elsewhere
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.drawImage(frame, 0, 0);
    softness += ((blur && track ? 1 : 0) - softness) * .15;
    if (softness < .02) return;
    // No ctx.filter here (Safari ignores it on canvas): shrinking and enlarging the picture blurs it.
    const tw = 36, th = Math.max(1, Math.round(36 * H / W));
    if (tiny.width !== tw || tiny.height !== th) { tiny.width = tw; tiny.height = th; }
    const t = tiny.getContext('2d'); t.imageSmoothingQuality = 'high'; t.drawImage(frame, 0, 0, tw, th);
    g.globalAlpha = softness; g.imageSmoothingQuality = 'high'; g.drawImage(tiny, 0, 0, W, H); g.globalAlpha = 1;
    if (!track) return;
    const s = sharp.getContext('2d'), p = track.p, r = track.cm * 13;
    s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, W, H);
    const back = sub(p.wrist, p.middle);
    for (const k of [-.75, .6, 1.7]) {              // three soft circles: fingers, wrist and arm
      const x = p.wrist.x + back.x * k, y = p.wrist.y + back.y * k, c = s.createRadialGradient(x, y, r * .55, x, y, r);
      c.addColorStop(0, '#000'); c.addColorStop(1, 'rgba(0,0,0,0)');
      s.fillStyle = c; s.fillRect(0, 0, W, H);
    }
    s.globalCompositeOperation = 'source-in'; s.drawImage(frame, 0, 0);
    g.drawImage(sharp, 0, 0);
  }
  function drawInk(at) {
    const c = ink.canvas, k = 1 / PPC, draw = (op, alpha) => {
      g.globalCompositeOperation = op; g.globalAlpha = alpha; g.drawImage(c, -c.width / 2, -c.height / 2);
    };
    g.save();
    g.setTransform(at.ex.x * k, at.ex.y * k, at.ey.x * k, at.ey.y * k, at.x, at.y);
    draw('multiply', host.opacity() * .94); draw('soft-light', .28);   // the same two passes as the studio
    g.restore();
  }
  const onArm = () => spot !== 'forearm' || track.armLost < 10;
  const visible = () => track && track.side && track.other < 5 && onArm();

  function tick() {
    if (mode !== 'live') return;
    raf = requestAnimationFrame(tick);
    if (video.readyState < 2 || video.currentTime === lastFrame) return;
    lastFrame = video.currentTime;
    const W = video.videoWidth, H = video.videoHeight, now = performance.now();
    for (const c of [canvas, frame, sharp]) if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const f = frame.getContext('2d');
    f.setTransform(mirrored ? -1 : 1, 0, 0, 1, mirrored ? W : 0, 0); f.drawImage(video, 0, 0, W, H);
    let result = null;
    try { result = landmarker.detectForVideo(video, now); } catch (e) { console.warn('hand tracking skipped a frame', e); }
    readHand(result, W, H, now);
    if (track && spot === 'forearm') findArm(W, H);
    drawScene(W, H);
    if (visible()) drawInk(pose());
    host.mark(g, W, H);
    $('#liveShoot').disabled = !visible();
    hint(!track ? 'הרימו יד מול המצלמה, עם אצבעות פתוחות.'
      : track.other >= 5 ? 'הקעקוע בצד השני. סובבו את היד בחזרה.'
      : spot === 'forearm' && !track.armInside ? 'התרחקו מעט, כדי שגם האמה תיכנס לתמונה.'
      : !onArm() ? 'לא רואים את האמה. הרימו את השרוול או עברו למקום מואר.'
      : 'הזיזו וסובבו את היד. אפשר לגרור את הקעקוע למקום אחר.');
  }

  /* ---------- messages and screen states ---------- */
  let hintText = '', hintWait = 0;
  function hint(s, instant) {   // waits a moment before changing, so the line (and a screen reader) doesn't jump
    if (s === hintText) { hintWait = 0; return; }
    if (!instant && ++hintWait < 12) return;
    hintWait = 0; hintText = s; $('#liveHint').textContent = s;
  }
  function show(next) {
    mode = next;
    dialog.dataset.mode = next;
    $('#liveIntro').hidden = next !== 'idle' && next !== 'loading';
    $('#liveView').hidden = next !== 'live' && next !== 'still';
    $('#liveTools').hidden = next !== 'live';
    $('#liveStillTools').hidden = next !== 'still';
    $('#liveStart').disabled = next === 'loading';
    $('#liveStart').textContent = next === 'loading' ? 'טוענים…' : 'הפעלת המצלמה';
  }
  const ERRORS = {
    NotAllowedError: 'הגישה למצלמה נחסמה. אפשרו אותה בהגדרות האתר בדפדפן ונסו שוב.',
    NotFoundError: 'לא נמצאה מצלמה במכשיר הזה.',
    OverconstrainedError: 'לא נמצאה מצלמה במכשיר הזה.',
    NotReadableError: 'המצלמה תפוסה באפליקציה אחרת. סגרו אותה ונסו שוב.',
    Insecure: 'הדפדפן מאפשר מצלמה רק בכתובת מאובטחת (https).',
    Library: 'זיהוי היד לא נטען. בדקו את החיבור לאינטרנט ונסו שוב.'
  };
  function fail(name) {
    stopCamera(); show('idle');
    $('#liveError').textContent = ERRORS[name] || 'לא הצלחנו להפעיל את המצלמה. נסו שוב.';
    $('#liveStart').focus();
  }

  /* ---------- camera and library ---------- */
  function loadTracker() {
    return loading || (loading = (async () => {
      const { HandLandmarker } = await import(new URL(LIB + 'vision_bundle.mjs', document.baseURI).href);
      const files = { wasmLoaderPath: LIB + 'vision_wasm_internal.js', wasmBinaryPath: LIB + 'vision_wasm_internal.wasm' };
      const make = delegate => HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: LIB + 'hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: 1
      });
      try { landmarker = await make('GPU'); } catch (e) { landmarker = await make('CPU'); }
    })().catch(e => { loading = null; console.warn('hand tracking failed to load', e); throw Object.assign(new Error('library'), { name: 'Library' }); }));
  }
  function stopCamera() {
    run++; cancelAnimationFrame(raf);
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null; track = null; video.srcObject = null; lastFrame = -1;
  }
  async function start() {
    stopCamera();
    const mine = run;
    $('#liveError').textContent = '';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { fail('Insecure'); return; }
    show('loading');
    try {
      const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (mine !== run) { got.getTracks().forEach(t => t.stop()); return; }   // closed while the browser was asking
      stream = got;
      const cam = got.getVideoTracks()[0], real = cam.getSettings().facingMode;
      mirrored = (real || facing) !== 'environment';
      cam.addEventListener('ended', () => { if (mine === run) fail('NotReadableError'); });
      video.srcObject = got;
      await Promise.all([video.play(), loadTracker()]);
      if (mine !== run) return;
      const cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
      if (mine !== run) return;
      $('#liveSwap').hidden = cams.length < 2;
    } catch (e) {
      if (mine === run) fail(e && e.name);
      return;
    }
    const wasIn = $('#liveIntro').contains(document.activeElement) || document.activeElement === document.body || document.activeElement === dialog;
    prepareInk(); softness = 0; hintText = ''; show('live'); hint('הרימו יד מול המצלמה, עם אצבעות פתוחות.', true);
    if (wasIn) canvas.focus({ preventScroll: true });
    tick();
  }

  /* ---------- still picture ---------- */
  function shoot() {
    if (mode !== 'live' || !visible()) return;
    const W = canvas.width, H = canvas.height, at = pose(), cm = Math.sqrt(Math.abs(cross(at.ex, at.ey)));
    // For the studio: the same picture without ink, cut to its 4:5 shape around the design.
    drawScene(W, H);
    const h = Math.min(H, W * 1.25), w = h * .8, x0 = clamp(at.x - w / 2, 0, W - w), y0 = clamp(at.y - h / 2, 0, H - h);
    const body = mk(Math.round(w), Math.round(h)); body.getContext('2d').drawImage(canvas, x0, y0, w, h, 0, 0, body.width, body.height);
    drawInk(at); host.mark(g, W, H);
    still = {
      body, placement: spot, x: (at.x - x0) / w, y: (at.y - y0) / h, scale: ink.w * cm / w, areaCm: w / cm,
      rot: Math.atan2(at.ex.y, at.ex.x) * 180 / Math.PI + angle
    };
    stopCamera(); show('still'); hint('התמונה צולמה, והמצלמה כבויה. התמונה נמצאת רק במכשיר שלכם.', true);
    $('#liveShare').focus();
  }

  /* ---------- controls ---------- */
  function syncTools() {
    document.querySelectorAll('#liveSpots [data-spot]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.spot === spot)));
    const s = $('#liveSize'); s.max = SPOTS[spot].max; s.value = size;
    $('#liveSizeOut').textContent = size + ' ס״מ';
    $('#liveAngle').value = angle; $('#liveAngleOut').textContent = angle + '°';
    $('#liveBlur').setAttribute('aria-checked', String(blur));
    $('#liveName').textContent = host.name();
  }
  function chooseSpot(k) { spot = k; size = SPOTS[k].size; angle = 0; offset = { x: 0, y: 0 }; prepareInk(); syncTools(); }
  function nudge(dx, dy) {   // dx, dy in picture pixels
    if (!visible()) return;
    const { ex, ey } = pose(), det = cross(ex, ey), r = SPOTS[spot].reach;
    if (Math.abs(det) < 1) return;
    offset.x = clamp(offset.x + (dx * ey.y - dy * ey.x) / det, -r / 2, r / 2);
    offset.y = clamp(offset.y + (dy * ex.x - dx * ex.y) / det, -r, r);
  }
  function initTools() {
    $('#liveSpots').addEventListener('click', e => { const b = e.target.closest('[data-spot]'); if (b) chooseSpot(b.dataset.spot); });
    $('#liveSize').addEventListener('input', e => { size = +e.target.value; prepareInk(); syncTools(); });
    $('#liveAngle').addEventListener('input', e => { angle = +e.target.value; prepareInk(); syncTools(); });
    $('#liveBlur').addEventListener('click', () => { blur = !blur; syncTools(); });
    for (const [id, step] of [['#livePrev', -1], ['#liveNext', 1]]) $(id).addEventListener('click', () => { host.step(step); prepareInk(); syncTools(); });
    $('#liveSwap').addEventListener('click', () => { facing = facing === 'user' ? 'environment' : 'user'; start(); });
    $('#liveStart').addEventListener('click', start);
    $('#liveShoot').addEventListener('click', shoot);
    $('#liveAgain').addEventListener('click', start);
    $('#liveShare').addEventListener('click', () => host.share(canvas));
    $('#liveToStudio').addEventListener('click', () => { const s = still; dialog.close(); host.toStudio(s); });
    let drag = null;
    canvas.addEventListener('pointerdown', e => { if (mode === 'live') { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      const k = canvas.width / canvas.getBoundingClientRect().width;
      nudge((e.clientX - drag.x) * k, (e.clientY - drag.y) * k); drag = { x: e.clientX, y: e.clientY };
    });
    for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { drag = null; });
    canvas.addEventListener('keydown', e => {
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!by || mode !== 'live') return;
      e.preventDefault(); const k = canvas.width / 100; nudge(by[0] * k, by[1] * k);
    });
  }

  function open() {
    still = null; $('#liveError').textContent = ''; show('idle'); syncTools(); dialog.showModal(); $('#liveStart').focus();
  }
  function init(h) {
    host = h; dialog = $('#liveDialog'); canvas = $('#liveCanvas'); g = canvas.getContext('2d');
    video = document.createElement('video'); video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '');
    frame = mk(1, 1); sharp = mk(1, 1); tiny = mk(1, 1); skinCanvas = mk(1, 1);
    initTools();
    document.querySelectorAll('[data-live-open]').forEach(b => b.addEventListener('click', open));
    $('#liveClose').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { stopCamera(); still = null; canvas.width = canvas.width; show('idle'); });
    window.addEventListener('hashchange', () => { if (dialog.open) dialog.close(); });
    document.addEventListener('visibilitychange', () => {   // never leave the camera on in a tab nobody sees
      if (document.hidden && mode === 'live') { stopCamera(); show('idle'); $('#liveError').textContent = 'המצלמה כובתה כי עברתם לחלון אחר.'; }
    });
  }
  return { init, refresh: () => { if (mode === 'live') { prepareInk(); syncTools(); } } };
})();
