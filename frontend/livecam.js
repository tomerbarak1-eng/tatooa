/* TATOOA live camera: the chosen design sits on the visitor's own skin and moves with it. Areas: back of the hand, forearm, calf, thigh.
   No other areas, on purpose (modesty and privacy; Shiri's decision).
   - Hand and forearm: MediaPipe Hand Landmarker 0.10.21, served from assets/vendor/mediapipe and loaded only when it is needed.
     Don't upgrade to 1.x without checking: 1.5.0 sends usage reports to Google, this version doesn't.
     It finds the hand (21 points), not the arm. The forearm position is worked out from the hand's direction, corrected by looking
     for skin-coloured pixels behind the wrist, so it is less exact than the back of the hand.
   - Calf and thigh: the visitor aims a frame at the leg and locks it; skintrack.js follows that patch of skin. Everything outside
     the frame is always blurred there.
   - Privacy: starting the camera needs the consent tick. Every frame is handled in the browser. Nothing is recorded, stored or
     uploaded. A still picture exists only after "capture", and leaves the page only if the visitor shares it, or takes it to the
     studio and sends a quote request. For the arms the background is blurred by default.
   app.js calls TatooaLive.init(host) and owns the design, the sharing and the move to the studio. */
'use strict';
window.TatooaLive = (() => {
  const LIB = 'assets/vendor/mediapipe/';
  const $ = s => document.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y }), len = v => Math.hypot(v.x, v.y);
  const cross = (a, b) => a.x * b.y - a.y * b.x;

  // Sizes in cm, for an average adult. Hand and forearm: the origin is the wrist and y points to the elbow.
  // size: the design's longer side; bend: radius of the skin's curve; reach: how far it can be dragged.
  // Legs: the origin is the middle of the frame; across: the leg's width, which should fill the frame; tall: the frame's height / width.
  const SPOTS = {
    hand: { at: { x: .2, y: -4.7 }, size: 6, max: 10, bend: 6.5, reach: 5 },
    forearm: { at: { x: 0, y: 8 }, size: 9, max: 18, bend: 4, reach: 9 },
    calf: { at: { x: 0, y: 0 }, size: 9, max: 18, bend: 5.5, reach: 9, across: 11, tall: 1.75, aim: 'כוונו את המצלמה לשוק, כך שהיא תמלא את המסגרת לרוחב. אז לחצו "להצמיד כאן".' },
    thigh: { at: { x: 0, y: 0 }, size: 11, max: 20, bend: 8, reach: 9, across: 16, tall: 1.4, aim: 'כוונו את המצלמה לחלק הקדמי של הירך, קרוב לברך, כך שהיא תמלא את המסגרת לרוחב. אז לחצו "להצמיד כאן".' }
  };
  const leg = () => !!SPOTS[spot].across;
  const PPC = 36;          // drawing resolution of the prepared ink, pixels per cm
  const HOLD_MS = 300;     // keep the design for a moment when the tracker misses a few frames

  let host, dialog, canvas, g, video;
  let landmarker = null, loading = null, stream = null, raf = 0, run = 0;   // run: grows on every start/stop, so late answers are ignored
  let facing = matchMedia('(pointer:coarse)').matches ? 'environment' : 'user', mirrored = true;
  let mode = 'idle';       // idle | loading | live | still
  let spot = 'hand', size = SPOTS.hand.size, angle = 0, offset = { x: 0, y: 0 }, blur = true;
  let ink = null, track = null, skin = null, still = null, lastFrame = -1, softness = 0;   // skin: the locked leg patch { patch, box, now }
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

  /* ---------- steadying ----------
     The tracker's points tremble a little even when the hand is still. calm() is a One Euro filter: strong smoothing when the
     point rests, almost none when it moves, so the design neither shakes nor lags. rest() then ignores what is too small to be a
     real movement, so a still hand gives a design that doesn't move at all. */
  function calm(f, x, y, dt, unit) {
    const mix = hz => 1 / (1 + 1 / (2 * Math.PI * hz * dt));
    const vx = (x - f.x) / dt / unit, vy = (y - f.y) / dt / unit, d = mix(1);
    f.vx += (vx - f.vx) * d; f.vy += (vy - f.vy) * d;
    const a = mix(.9 + 9 * Math.hypot(f.vx, f.vy));
    f.x += (x - f.x) * a; f.y += (y - f.y) * a;
  }
  function rest(old, next, slack) {
    const d = sub(next, old), l = len(d);
    return l <= slack ? old : { x: old.x + d.x * (l - slack) / l, y: old.y + d.y * (l - slack) / l };
  }
  function steady(f, next, cm) {   // f keeps the last answer: o = origin, ex / ey = one cm across / along
    if (!f.o) return Object.assign(f, next);
    f.o = rest(f.o, next.o, cm * .05); f.ex = rest(f.ex, next.ex, cm * .012); f.ey = rest(f.ey, next.ey, cm * .012);
    return f;
  }

  /* ---------- tracking ---------- */
  function readHand(result, W, H, now) {
    const lm = result && result.landmarks && result.landmarks[0];
    if (!lm) { if (track && now - track.seen > HOLD_MS) track = null; return; }
    const at = i => ({ x: (mirrored ? 1 - lm[i].x : lm[i].x) * W, y: lm[i].y * H });
    const raw = { wrist: at(0), index: at(5), middle: at(9), ring: at(13), pinky: at(17) };
    const palm = Math.max(len(sub(raw.middle, raw.wrist)), len(sub(raw.index, raw.pinky)));
    if (track && len(sub(raw.wrist, track.p.wrist)) > palm * 1.5) track = null;   // jumped: this is another hand
    if (!track) {
      track = { p: raw, side: 0, other: 0, arm: 0, arms: [], armLost: 0, armInside: true, cm: 0, pose: {}, seen: now };
      for (const k in raw) Object.assign(raw[k], { vx: 0, vy: 0 });
    } else {
      const dt = clamp((now - track.seen) / 1000, .008, .1);
      for (const k in raw) calm(track.p[k], raw[k].x, raw[k].y, dt, palm);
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
    track.cm = track.cm ? track.cm + (cm - track.cm) * clamp(.05 + Math.abs(cm / track.cm - 1) * 2, 0, .5) : cm;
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
      if (x < 1 || y < 1 || x >= 159 || y >= h - 1) return null;
      let R = 0, G = 0, B = 1;   // nine pixels together, against camera noise
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const n = ((y + v) * 160 + x + u) * 4; R += d[n]; G += d[n + 1]; B += d[n + 2]; }
      const sum = R + G + B; return [R / sum, G / sum, sum];
    };
    const ref = [0, 0, 0]; let n = 0;
    for (const a of [.3, .45, .6, .75]) for (const b of [p.index, p.middle, p.pinky]) {
      const c = px(p.wrist.x + (b.x - p.wrist.x) * a, p.wrist.y + (b.y - p.wrist.y) * a);
      if (c) { ref[0] += c[0]; ref[1] += c[1]; ref[2] += c[2]; n++; }
    }
    if (!n) return;
    ref.forEach((v, i) => { ref[i] = v / n; });
    const back = sub(p.wrist, p.middle), base = Math.atan2(back.y, back.x);
    let inside = 0, best = 0; const score = [];
    for (let deg = -124; deg <= 124; deg += 4) {
      const a = base + deg * Math.PI / 180; let hit = 0, all = 0;
      for (let r = 4; r <= 11; r++) {
        const c = px(p.wrist.x + Math.cos(a) * r * track.cm, p.wrist.y + Math.sin(a) * r * track.cm);
        if (!c) continue;
        all++;
        const off = Math.abs(c[0] - ref[0]) + Math.abs(c[1] - ref[1]);   // graded, so a pixel on the edge doesn't flip the answer
        if (c[2] > ref[2] * .4 && c[2] < ref[2] * 1.8) hit += clamp((.055 - off) / .03, 0, 1);
      }
      if (all < 4) continue;
      inside++;
      const v = hit / all * (1 - Math.abs(deg) / 700); score.push([deg, v]);
    }
    // the arm is the widest run of good directions: take the best smoothed one and the balance point around it
    let top = 0; const wide = score.map(([deg]) => score.reduce((a, [e, v]) => a + (Math.abs(e - deg) <= 12 ? v : 0), 0) / 7);
    wide.forEach((v, i) => { best = Math.max(best, score[i][1]); if (v > wide[top]) top = i; });
    let sum = 0, weight = 0;
    if (score.length && wide[top] > .45) for (const [deg, v] of score) if (Math.abs(deg - score[top][0]) <= 28) { sum += deg * v ** 4; weight += v ** 4; }
    track.armInside = inside > 14;
    track.armLost = best > .6 ? 0 : track.armLost + 1;   // sleeves, or too dark
    if (!weight) return;
    track.arms.push(sum / weight); if (track.arms.length > 9) track.arms.shift();
    const mid = [...track.arms].sort((a, b) => a - b)[track.arms.length >> 1], turn = mid - track.arm, slack = 3;
    if (track.arms.length < 5) track.arm = mid;
    else if (Math.abs(turn) > slack) track.arm += (turn - Math.sign(turn) * slack) * clamp(.05 + Math.abs(turn) / 120, 0, .35);
  }

  // Where one cm to the side (ex) and one cm towards the elbow (ey) land on the picture, and the design's centre.
  // The hand's surface: five knuckle and wrist points, laid over their usual places in cm (least squares), give its tilt.
  function handSurface(p, s) {
    const pts = [[0, 0, p.wrist], [-2.8 * s, -8.6, p.index], [-.5 * s, -9, p.middle], [1.6 * s, -8.5, p.ring], [3.4 * s, -7.6, p.pinky]];
    let mx = 0, my = 0, px = 0, py = 0; for (const [x, y, q] of pts) { mx += x / 5; my += y / 5; px += q.x / 5; py += q.y / 5; }
    let xx = 0, xy = 0, yy = 0; const ax = { x: 0, y: 0 }, ay = { x: 0, y: 0 };
    for (const [x, y, q] of pts) { const u = x - mx, v = y - my, a = q.x - px, b = q.y - py; xx += u * u; xy += u * v; yy += v * v; ax.x += u * a; ax.y += u * b; ay.x += v * a; ay.y += v * b; }
    const det = xx * yy - xy * xy, ex = { x: (ax.x * yy - ay.x * xy) / det, y: (ax.y * yy - ay.y * xy) / det }, ey = { x: (ay.x * xx - ax.x * xy) / det, y: (ay.y * xx - ax.y * xy) / det };
    return { ex, ey, o: { x: px - ex.x * mx - ey.x * my, y: py - ex.y * mx - ey.y * my } };
  }
  /* Hand and forearm: the tracked points say where the design belongs (next), but tremble. The skin patch under it (cx, cy, cw, ch
     in cm) says exactly how the skin moved since the last picture. So the design moves with the skin, and is only pulled towards
     the points: hardly at all when they nearly agree, quickly when they don't. */
  function follow(next, cx, cy, cw, ch) {
    const f = track.pose, cm = track.cm, loose = spot === 'hand' ? 1 : 2.2;
    const spotAt = q => ({ x: q.o.x + q.ex.x * cx - q.ey.x * cy, y: q.o.y + q.ex.y * cx - q.ey.y * cy });
    if (!f.o) { Object.assign(f, next); track.patch = null; track.wait = 0; }
    else {
      let q = track.patch && track.patch.update(frame);
      if (track.patch && (!q || q.good < .5 || len(sub(q, spotAt(f))) > cm * 3.5)) { q = track.patch = null; track.wait = 8; }   // not this skin any more
      if (q) {
        const l = track.was, z = l.m * l.m + l.n * l.n, m = (q.m * l.m + q.n * l.n) / z, n = (q.n * l.m - q.m * l.n) / z;
        const turn = v => ({ x: m * v.x - n * v.y, y: n * v.x + m * v.y }), d = turn(sub(f.o, l));
        f.o = { x: q.x + d.x, y: q.y + d.y }; f.ex = turn(f.ex); f.ey = turn(f.ey); track.was = q;
      } else { f.o = { x: f.o.x + next.o.x - track.last.x, y: f.o.y + next.o.y - track.last.y }; }   // the points alone: move along with them
      const off = len(sub(next.o, f.o)) / cm, bent = (len(sub(next.ex, f.ex)) + len(sub(next.ey, f.ey))) / cm;
      const a = clamp(.012 + .22 * Math.max(0, off - .3 * loose), 0, .5), b = clamp((q && spot === 'hand' ? .012 : .05) + .7 * Math.max(0, bent - .1 * loose), 0, .5);
      const mix = (u, v, k) => ({ x: u.x + (v.x - u.x) * k, y: u.y + (v.y - u.y) * k });
      f.o = mix(f.o, next.o, a); f.ex = mix(f.ex, next.ex, b); f.ey = mix(f.ey, next.ey, b);
    }
    track.last = next.o;
    if (track.patch || --track.wait > 0) return;
    const c = spotAt(f);
    track.patch = TatooaSkin.lock(frame, canvas.width, canvas.height, { x: c.x, y: c.y, w: cw * cm, h: ch * cm, a: Math.atan2(f.ey.y, f.ey.x) - Math.PI / 2, max: 48 });
    track.was = { x: c.x, y: c.y, m: 1, n: 0 };
    if (track.patch.detail < 10) { track.patch = null; track.wait = 15; }   // too dark or too smooth
  }
  function settle() {   // once per picture
    if (leg()) {
      const q = skin && skin.now; if (!q) return;
      const cm = skin.box.w / SPOTS[spot].across;
      steady(skin.pose, { o: { x: q.x, y: q.y }, ex: { x: q.m * cm, y: q.n * cm }, ey: { x: -q.n * cm, y: q.m * cm } }, cm * .5);
      return;
    }
    if (!track) return;
    const p = track.p;
    if (spot === 'hand') { follow(handSurface(p, track.facing), 0, 4.6, 6, 7); return; }
    const b = sub(p.wrist, p.middle), a = Math.atan2(b.y, b.x) + track.arm * Math.PI / 180, ey = { x: Math.cos(a) * track.cm, y: Math.sin(a) * track.cm };
    follow({ o: { x: p.wrist.x, y: p.wrist.y }, ey, ex: { x: ey.y, y: -ey.x } }, 0, -8, 5.5, 11);
  }
  function pose() {
    const { o, ex, ey } = leg() ? skin.pose : track.pose, at = SPOTS[spot].at, x = at.x + offset.x, y = at.y + offset.y;
    return { ex, ey, x: o.x + ex.x * x + ey.x * y, y: o.y + ex.y * x + ey.y * y };
  }

  /* ---------- the frame for the legs ---------- */
  function frameBox(W, H) {
    const s = SPOTS[spot], h = Math.min(H * .84, W * .62 * s.tall);
    return { x: W / 2, y: H / 2, w: h / s.tall, h };
  }
  function lockLeg() {
    if (mode !== 'live' || !leg()) return;
    const W = canvas.width, H = canvas.height, box = frameBox(W, H), patch = TatooaSkin.lock(frame, W, H, box);
    if (patch.detail < 14) { skin = null; hint('התמונה חשוכה או מטושטשת מדי. נסו במקום מואר יותר.', true); hold = 90; return; }
    skin = { patch, box, pose: {}, now: { x: box.x, y: box.y, m: 1, n: 0 }, blind: 0 };
    offset = { x: 0, y: 0 }; syncTools();
  }
  function followLeg(W, H) {
    if (!skin) return;
    const q = skin.patch.update(frame);
    if (q) { skin.now = q; skin.blind = 0; } else skin.blind++;
    if (skin.patch.lost) { skin = null; syncTools(); hint('איבדנו את המקום. כוונו שוב את המסגרת ולחצו "להצמיד כאן".', true); hold = 90; }
  }
  function drawFrame(W, H) {   // dashed outline to aim with
    const b = frameBox(W, H), r = b.w * .3;
    g.save(); g.setTransform(1, 0, 0, 1, b.x - b.w / 2, b.y - b.h / 2);
    g.beginPath(); g.moveTo(r, 0); g.lineTo(b.w - r, 0); g.quadraticCurveTo(b.w, 0, b.w, r); g.lineTo(b.w, b.h - r); g.quadraticCurveTo(b.w, b.h, b.w - r, b.h); g.lineTo(r, b.h); g.quadraticCurveTo(0, b.h, 0, b.h - r); g.lineTo(0, r); g.quadraticCurveTo(0, 0, r, 0); g.closePath();
    const u = Math.max(W, H) / 640; g.lineWidth = 5 * u; g.strokeStyle = 'rgba(0,0,0,.45)'; g.stroke();
    g.lineWidth = 2.5 * u; g.setLineDash([12 * u, 8 * u]); g.strokeStyle = '#fff'; g.stroke(); g.restore();
  }

  /* ---------- drawing ---------- */
  // What stays sharp: [x, y, radius] circles over the hand and arm, or over the leg's frame.
  function sharpSpots(W, H) {
    if (leg()) {
      const b = skin ? skin.box : frameBox(W, H), q = skin ? skin.now : { x: b.x, y: b.y, m: 1, n: 0 }, z = Math.hypot(q.m, q.n), d = b.h / 2 - b.w * .42;
      return [-1, -.33, .33, 1].map(k => [q.x - q.n * d * k, q.y + q.m * d * k, b.w * .8 * z]);
    }
    if (!track) return [];
    const p = track.p, back = sub(p.wrist, p.middle);
    return [-.75, .6, 1.7].map(k => [p.wrist.x + back.x * k, p.wrist.y + back.y * k, track.cm * 13]);   // fingers, wrist and arm
  }
  function drawScene(W, H) {   // the camera picture, sharp around the tattooed area and blurred elsewhere
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.drawImage(frame, 0, 0);
    const spots = sharpSpots(W, H);
    softness = leg() ? 1 : softness + ((blur && track ? 1 : 0) - softness) * .15;   // always on for legs
    if (softness < .02) return;
    // No ctx.filter here (Safari ignores it on canvas): shrinking and enlarging the picture blurs it.
    const tw = 36, th = Math.max(1, Math.round(36 * H / W));
    if (tiny.width !== tw || tiny.height !== th) { tiny.width = tw; tiny.height = th; }
    const t = tiny.getContext('2d'); t.imageSmoothingQuality = 'high'; t.drawImage(frame, 0, 0, tw, th);
    g.globalAlpha = softness; g.imageSmoothingQuality = 'high'; g.drawImage(tiny, 0, 0, W, H); g.globalAlpha = 1;
    if (!spots.length) return;
    const s = sharp.getContext('2d');
    s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, W, H);
    for (const [x, y, r] of spots) {
      const c = s.createRadialGradient(x, y, r * (leg() ? .72 : .55), x, y, r);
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
  const visible = () => leg() ? !!(skin && skin.pose.o && skin.blind < 6) : track && track.side && track.other < 5 && onArm();

  function tick() {
    if (mode !== 'live') return;
    raf = requestAnimationFrame(tick);
    if (video.readyState < 2 || video.currentTime === lastFrame) return;
    lastFrame = video.currentTime;
    const W = video.videoWidth, H = video.videoHeight, now = performance.now();
    for (const c of [canvas, frame, sharp]) if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const f = frame.getContext('2d');
    f.setTransform(mirrored ? -1 : 1, 0, 0, 1, mirrored ? W : 0, 0); f.drawImage(video, 0, 0, W, H);
    if (leg()) followLeg(W, H);
    else {
      let result = null;
      try { result = landmarker.detectForVideo(video, now); } catch (e) { console.warn('hand tracking skipped a frame', e); }
      readHand(result, W, H, now);
      if (track && spot === 'forearm') findArm(W, H);
    }
    settle();
    drawScene(W, H);
    if (visible()) drawInk(pose());
    if (leg() && !skin) drawFrame(W, H);
    host.mark(g, W, H);
    $('#liveShoot').disabled = !visible();
    if (hold > 0) { hold--; return; }
    hint(leg() ? (!skin ? SPOTS[spot].aim : visible() ? 'הזיזו לאט. אפשר לגרור את הקעקוע למקום אחר.' : 'לא רואים את המקום. החזירו את הרגל למרכז התמונה.')
      : !track ? 'הרימו יד מול המצלמה, עם אצבעות פתוחות.'
      : track.other >= 5 ? 'הקעקוע בצד השני. סובבו את היד בחזרה.'
      : spot === 'forearm' && !track.armInside ? 'התרחקו מעט, כדי שגם האמה תיכנס לתמונה.'
      : !onArm() ? 'לא רואים את האמה. הרימו את השרוול או עברו למקום מואר.'
      : 'הזיזו וסובבו את היד. אפשר לגרור את הקעקוע למקום אחר.');
  }

  /* ---------- messages and screen states ---------- */
  let hintText = '', hintWait = 0, hold = 0;   // hold: pictures for which a warning stays up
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
    $('#liveTools').hidden = next !== 'live'; $('#liveSpots').hidden = next === 'still';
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
    stream = null; track = null; skin = null; hold = 0; video.srcObject = null; lastFrame = -1;
  }
  async function start() {
    if (!$('#liveConsent').checked) { $('#liveError').textContent = 'כדי להפעיל את המצלמה צריך לאשר את ההצהרה.'; $('#liveConsent').focus(); return; }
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
      await Promise.all([video.play(), leg() ? null : loadTracker()]);
      if (mine !== run) return;
      const cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
      if (mine !== run) return;
      $('#liveSwap').hidden = cams.length < 2;
    } catch (e) {
      if (mine === run) fail(e && e.name);
      return;
    }
    const wasIn = $('#liveIntro').contains(document.activeElement) || document.activeElement === document.body || document.activeElement === dialog;
    prepareInk(); softness = 0; hintText = ''; show('live'); syncTools(); hint(leg() ? SPOTS[spot].aim : 'הרימו יד מול המצלמה, עם אצבעות פתוחות.', true);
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
    $('#liveBlur').setAttribute('aria-checked', String(blur)); $('#liveBlurBox').hidden = leg();   // legs: always blurred around the frame
    $('#liveLock').hidden = !leg(); $('#liveLock').textContent = skin ? 'להצמיד מחדש' : 'להצמיד כאן'; $('#liveLock').classList.toggle('primary', !skin); $('#liveLock').classList.toggle('ghost', !!skin);
    $('#liveName').textContent = host.name();
  }
  function chooseSpot(k) {
    spot = k; size = SPOTS[k].size; angle = 0; offset = { x: 0, y: 0 }; skin = null; hold = 0; if (track) { track.pose = {}; track.patch = null; }
    prepareInk(); syncTools();
    if (mode === 'live') { if (!leg() && !landmarker) start(); else hint(leg() ? SPOTS[k].aim : 'הרימו יד מול המצלמה, עם אצבעות פתוחות.', true); }
  }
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
    $('#liveLock').addEventListener('click', () => { if (skin) { skin = null; syncTools(); } else lockLeg(); });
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
    still = null; $('#liveError').textContent = ''; show('idle');
    const area = host.area(); if (SPOTS[area] && area !== spot) chooseSpot(area); else syncTools();   // start with the area chosen in the studio
    dialog.showModal(); $('#liveStart').focus();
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
