/* TATOOA artwork: realistic body areas and tattoo sketches, all drawn with Canvas (no image files).
   Exposes window.TatooaArt = { BODIES, SKETCHES, drawBody(g, kind, toneHex), renderSketch(def, style, size, ink) }.
   Everything here is original vector art written for this prototype; no third-party images are used. */
(() => {
  'use strict';
  const W = 800, H = 1000;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rgbOf = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  // Skin colour at brightness f. Shadows (f<1) get a little more red, like light scattering under real skin.
  function skin(c, f, a = 1) {
    const k = f < 1 ? Math.pow(f, 1.18) : 1, hi = f > 1 ? f : 1;
    const r = clamp(c[0] * (f < 1 ? Math.pow(f, .92) : hi), 0, 255), g = clamp(c[1] * k * (f > 1 ? hi : 1), 0, 255), b = clamp(c[2] * k * (f > 1 ? hi * .98 : 1), 0, 255);
    return `rgba(${r | 0},${g | 0},${b | 0},${a})`;
  }

  /* ---------- shared skin texture (pores, mottling), drawn once ---------- */
  let grain = null;
  function grainCanvas() {
    if (grain) return grain;
    grain = mk(W, H); const g = grain.getContext('2d'), r = rng(11);
    for (let i = 0; i < 70; i++) { // broad mottling
      const x = r() * W, y = r() * H, rad = 60 + r() * 160, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const warm = r() < .5; gr.addColorStop(0, warm ? 'rgba(190,90,70,.05)' : 'rgba(255,230,200,.045)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 16000; i++) { // pores
      const d = r() < .55; g.fillStyle = d ? 'rgba(60,30,20,.06)' : 'rgba(255,240,225,.05)';
      const s = r() < .15 ? 3 : 1.6; g.fillRect(r() * W, r() * H, s, s);
    }
    return grain;
  }

  /* ---------- tubes: limbs and torso drawn as shaded cylinders ---------- */
  // pts = [[y, centreX, halfWidth], ...] smoothed with Catmull-Rom
  function profile(pts) {
    return y => {
      let i = 0; while (i < pts.length - 2 && y > pts[i + 1][0]) i++;
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const t = clamp((y - p1[0]) / ((p2[0] - p1[0]) || 1), 0, 1), t2 = t * t, t3 = t2 * t;
      const cr = k => .5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      return { cx: cr(1), hw: Math.max(2, cr(2)) };
    };
  }
  function tubePath(f, y0, y1) {
    const p = new Path2D(), L = [], R = [];
    for (let y = y0; y <= y1; y += 4) { const s = f(y); L.push([s.cx - s.hw, y]); R.push([s.cx + s.hw, y]); }
    p.moveTo(L[0][0], L[0][1]); L.forEach(q => p.lineTo(q[0], q[1])); R.reverse().forEach(q => p.lineTo(q[0], q[1])); p.closePath(); return p;
  }
  // blobs: soft elliptical highlights/shadows. t: 'hi' | 'sh' | 'red'
  function blobs(g, list) {
    for (const b of list) {
      g.save(); g.translate(b.x, b.y); g.rotate((b.rot || 0) * Math.PI / 180); g.scale(1, b.ry / b.rx);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, b.rx);
      const col = b.t === 'hi' ? '255,236,222' : b.t === 'red' ? '170,60,50' : '58,22,14';
      gr.addColorStop(0, `rgba(${col},${b.a})`); gr.addColorStop(.55, `rgba(${col},${b.a * .45})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, b.rx, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
  // soft lines: creases, tendons, veins
  function lines(g, list) {
    for (const l of list) {
      g.save(); g.filter = `blur(${l.blur ?? 2.2}px)`; g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = l.c || 'rgba(58,22,14,.3)'; g.lineWidth = l.w || 6; g.beginPath();
      l.pts.forEach((q, i) => i === 0 ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1])); g.stroke(); g.restore();
    }
  }
  let gf = 1; // limb thickness factor (women: a little slimmer limbs)
  function drawTube(g, tone, pts, extras = {}) {
    pts = pts.map(p => [p[0], p[1], p[2] * gf]);
    const f = profile(pts), y0 = pts[0][0], y1 = pts[pts.length - 1][0], path = tubePath(f, y0, y1);
    g.save(); g.clip(path);
    for (let y = y0; y < y1; y += 2) { // one gradient per row follows the real contour
      const s = f(y), x0 = s.cx - s.hw, x1 = s.cx + s.hw, gr = g.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, skin(tone, .46)); gr.addColorStop(.07, skin(tone, .66)); gr.addColorStop(.2, skin(tone, .92));
      gr.addColorStop(.36, skin(tone, 1.08)); gr.addColorStop(.52, skin(tone, 1.02)); gr.addColorStop(.74, skin(tone, .84));
      gr.addColorStop(.92, skin(tone, .58)); gr.addColorStop(1, skin(tone, .4));
      g.fillStyle = gr; g.fillRect(x0 - 1, y, x1 - x0 + 2, 2.4);
    }
    if (extras.blobs) blobs(g, extras.blobs);
    if (extras.lines) lines(g, extras.lines);
    g.restore(); return path;
  }
  // inner shadow for free-form shapes (hand, shoulder, neck, torso edges)
  function innerShadow(g, path, blur = 34, a = .55) {
    g.save(); g.clip(path); g.filter = `blur(${blur}px)`; g.strokeStyle = `rgba(40,14,8,${a})`; g.lineWidth = blur * 2.2; g.stroke(path); g.restore();
  }
  function finish(g, path) { // pores and mottling, only on the skin
    g.save(); if (path) g.clip(path); g.drawImage(grainCanvas(), 0, 0); g.restore();
  }

  /* ---------- body definitions ---------- */
  const veinC = 'rgba(70,96,116,.22)';
  const BODIES = {
    forearm: { label: 'אמה', placement: 'forearm', x0: 230, x1: 570, spot: [.5, .45, .38], draw(g, t) {
      const p = drawTube(g, t, [[-30, 400, 150], [120, 398, 168], [300, 392, 172], [520, 388, 148], [760, 392, 116], [900, 398, 102], [1030, 402, 98]], {
        blobs: [{ x: 350, y: 300, rx: 70, ry: 190, a: .2, t: 'hi' }, { x: 470, y: 330, rx: 60, ry: 170, a: .22, t: 'sh' }, { x: 380, y: 880, rx: 40, ry: 80, a: .12, t: 'hi' }, { x: 430, y: 40, rx: 120, ry: 70, a: .2, t: 'red' }],
        lines: [{ pts: [[440, 120], [452, 330], [462, 520], [452, 760], [446, 900]], w: 9, c: veinC, blur: 3.5 }, { pts: [[372, 600], [378, 760], [384, 940]], w: 5, c: 'rgba(58,22,14,.14)' }, { pts: [[420, 820], [424, 960]], w: 4, c: 'rgba(58,22,14,.12)' }] });
      finish(g, p); } },
    upperarm: { label: 'זרוע', placement: 'upperarm', x0: 220, x1: 580, spot: [.5, .42, .4], draw(g, t) {
      const p = drawTube(g, t, [[-30, 400, 150], [180, 398, 170], [420, 392, 186], [660, 396, 160], [880, 400, 140], [1030, 402, 138]], {
        blobs: [{ x: 345, y: 400, rx: 80, ry: 200, a: .22, t: 'hi' }, { x: 470, y: 520, rx: 70, ry: 190, a: .2, t: 'sh' }, { x: 400, y: 930, rx: 130, ry: 50, a: .3, t: 'sh' }],
        lines: [{ pts: [[270, 905], [400, 935], [535, 905]], w: 8, c: 'rgba(58,22,14,.35)', blur: 3 }, { pts: [[440, 160], [452, 420], [446, 660]], w: 8, c: veinC, blur: 3.5 }, { pts: [[395, 250], [402, 520]], w: 5, c: 'rgba(58,22,14,.13)' }] });
      finish(g, p); } },
    calf: { label: 'שוק', placement: 'calf', x0: 190, x1: 600, spot: [.5, .42, .4], draw(g, t) {
      const p = drawTube(g, t, [[-30, 396, 138], [100, 392, 152], [340, 390, 206], [620, 398, 152], [860, 404, 108], [1030, 404, 98]], {
        blobs: [{ x: 345, y: 310, rx: 62, ry: 160, a: .24, t: 'hi' }, { x: 450, y: 340, rx: 48, ry: 140, a: .16, t: 'hi' }, { x: 396, y: 360, rx: 14, ry: 140, a: .3, t: 'sh' }, { x: 410, y: 40, rx: 150, ry: 60, a: .22, t: 'sh' }],
        lines: [{ pts: [[300, 20], [400, 44], [500, 20]], w: 8, c: 'rgba(58,22,14,.28)', blur: 3 }, { pts: [[400, 640], [404, 820], [406, 980]], w: 10, c: 'rgba(58,22,14,.18)', blur: 3.5 }, { pts: [[455, 150], [480, 340], [466, 560]], w: 8, c: veinC, blur: 3.5 }] });
      finish(g, p); } },
    thigh: { label: 'ירך', placement: 'thigh', x0: 120, x1: 680, spot: [.5, .45, .42], draw(g, t) {
      const p = drawTube(g, t, [[-30, 400, 262], [300, 398, 288], [700, 402, 262], [1030, 400, 236]], {
        blobs: [{ x: 300, y: 380, rx: 110, ry: 270, a: .18, t: 'hi' }, { x: 470, y: 560, rx: 80, ry: 220, a: .1, t: 'hi' }, { x: 560, y: 420, rx: 110, ry: 280, a: .2, t: 'sh' }, { x: 400, y: 985, rx: 90, ry: 56, a: .16, t: 'hi' }, { x: 400, y: 1015, rx: 140, ry: 40, a: .3, t: 'sh' }],
        lines: [{ pts: [[490, 80], [500, 400], [490, 760]], w: 8, c: veinC, blur: 4 }, { pts: [[330, 930], [400, 950], [470, 930]], w: 6, c: 'rgba(58,22,14,.2)' }] });
      finish(g, p); } },
    ankle: { label: 'קרסול', placement: 'ankle', x0: 190, x1: 610, spot: [.5, .5, .3], draw(g, t) {
      const p = drawTube(g, t, [[-30, 400, 128], [260, 398, 108], [520, 394, 96], [640, 392, 112], [800, 380, 178], [1030, 372, 236]], {
        blobs: [{ x: 322, y: 620, rx: 38, ry: 46, a: .26, t: 'hi' }, { x: 322, y: 690, rx: 44, ry: 26, a: .26, t: 'sh' }, { x: 470, y: 600, rx: 34, ry: 40, a: .18, t: 'hi' }, { x: 380, y: 940, rx: 120, ry: 90, a: .12, t: 'hi' }],
        lines: [{ pts: [[470, 80], [478, 330], [468, 520]], w: 7, c: veinC, blur: 3 }, { pts: [[360, 760], [372, 900], [380, 1000]], w: 6, c: 'rgba(58,22,14,.16)' }, { pts: [[420, 780], [430, 900], [436, 1000]], w: 6, c: 'rgba(58,22,14,.14)' }, { pts: [[395, 90], [396, 400]], w: 8, c: 'rgba(58,22,14,.12)' }] });
      finish(g, p); } },
    neck: { label: 'צוואר', placement: 'neck', x0: 230, x1: 620, spot: [.5, .38, .26], draw(g, t) {
      const p = drawTube(g, t, [[-30, 392, 118], [220, 394, 122], [520, 400, 134], [700, 404, 170], [860, 402, 270], [1030, 400, 392]], {
        blobs: [{ x: 410, y: 10, rx: 190, ry: 110, a: .46, t: 'sh' }, { x: 346, y: 330, rx: 40, ry: 150, a: .2, t: 'hi', rot: -18 }, { x: 440, y: 380, rx: 36, ry: 130, a: .22, t: 'sh', rot: -18 }, { x: 560, y: 960, rx: 160, ry: 130, a: .2, t: 'hi' }, { x: 240, y: 990, rx: 130, ry: 100, a: .25, t: 'sh' }],
        lines: [{ pts: [[316, 80], [352, 300], [402, 560]], w: 12, c: 'rgba(58,22,14,.22)', blur: 5 }, { pts: [[470, 140], [488, 360], [470, 600]], w: 7, c: veinC, blur: 3.5 }] });
      finish(g, p); } },
    chest: { label: 'חזה', placement: 'chest', x0: 60, x1: 740, spot: [.5, .5, .42], draw(g, t) {
      const p = drawTube(g, t, [[-30, 400, 350], [300, 400, 356], [700, 400, 352], [1030, 400, 340]], {
        blobs: [{ x: 250, y: 620, rx: 190, ry: 130, a: .2, t: 'hi' }, { x: 550, y: 640, rx: 190, ry: 130, a: .1, t: 'hi' }, { x: 250, y: 790, rx: 220, ry: 90, a: .3, t: 'sh' }, { x: 550, y: 800, rx: 220, ry: 90, a: .32, t: 'sh' }, { x: 400, y: 60, rx: 260, ry: 70, a: .18, t: 'sh' }, { x: 400, y: 460, rx: 22, ry: 200, a: .2, t: 'sh' }],
        lines: [{ pts: [[120, 190], [260, 150], [380, 168]], w: 10, c: 'rgba(58,22,14,.26)', blur: 3.5 }, { pts: [[680, 190], [540, 150], [420, 168]], w: 10, c: 'rgba(58,22,14,.26)', blur: 3.5 }, { pts: [[120, 170], [260, 128], [380, 146]], w: 8, c: 'rgba(255,236,222,.2)', blur: 3.5 }, { pts: [[680, 170], [540, 128], [420, 146]], w: 8, c: 'rgba(255,236,222,.16)', blur: 3.5 }] });
      finish(g, p); } },
    back: { label: 'גב', placement: 'back', x0: 60, x1: 740, spot: [.5, .5, .45], draw(g, t) {
      const p = drawTube(g, t, [[-30, 400, 350], [320, 400, 360], [700, 400, 336], [1030, 400, 312]], {
        blobs: [{ x: 250, y: 360, rx: 130, ry: 150, a: .2, t: 'hi', rot: -12 }, { x: 550, y: 360, rx: 130, ry: 150, a: .14, t: 'hi', rot: 12 }, { x: 250, y: 560, rx: 120, ry: 60, a: .18, t: 'sh' }, { x: 550, y: 560, rx: 120, ry: 60, a: .2, t: 'sh' }, { x: 400, y: 20, rx: 160, ry: 100, a: .2, t: 'sh' }, { x: 400, y: 640, rx: 30, ry: 400, a: .26, t: 'sh' }],
        lines: [{ pts: [[400, 20], [402, 340], [400, 700], [398, 1000]], w: 10, c: 'rgba(58,22,14,.3)', blur: 4 }, { pts: [[180, 230], [230, 380], [330, 470]], w: 8, c: 'rgba(58,22,14,.2)' }, { pts: [[620, 230], [570, 380], [470, 470]], w: 8, c: 'rgba(58,22,14,.2)' }] });
      finish(g, p); } },
    ribs: { label: 'צלעות', placement: 'ribs', x0: 150, x1: 650, spot: [.5, .45, .4], draw(g, t) {
      const bands = []; for (let i = 0; i < 7; i++) bands.push({ x: 380, y: 130 + i * 118, rx: 220, ry: 20, a: .13, t: 'sh', rot: -8 });
      const bandsHi = []; for (let i = 0; i < 7; i++) bandsHi.push({ x: 330, y: 80 + i * 118, rx: 200, ry: 16, a: .12, t: 'hi', rot: -8 });
      const p = drawTube(g, t, [[-30, 400, 230], [200, 404, 258], [480, 410, 266], [760, 396, 226], [1030, 388, 206]], {
        blobs: [...bands, ...bandsHi, { x: 560, y: 520, rx: 70, ry: 360, a: .26, t: 'sh' }, { x: 300, y: 300, rx: 70, ry: 200, a: .15, t: 'hi' }, { x: 400, y: 30, rx: 220, ry: 90, a: .22, t: 'sh' }],
        lines: [{ pts: [[300, 40], [330, 360], [340, 740], [330, 1000]], w: 8, c: 'rgba(58,22,14,.14)' }] });
      finish(g, p); } },
    shoulder: { label: 'כתף', placement: 'shoulder', x0: 90, x1: 710, spot: [.58, .38, .36], draw(g, t) {
      // back view: neck on the upper left, shoulder cap, arm hanging on the right
      const body = new Path2D('M140 -20 C 190 90, 300 150, 420 160 C 520 110, 640 120, 690 230 C 735 350, 726 640, 700 1030 L 100 1030 C 70 760, 76 400, 100 190 C 110 110, 122 40, 140 -20 Z');
      g.save(); g.clip(body); g.fillStyle = skin(t, .98); g.fillRect(0, 0, W, H);
      const lg = g.createLinearGradient(80, 0, 730, 0);
      lg.addColorStop(0, skin(t, .62)); lg.addColorStop(.3, skin(t, 1.0)); lg.addColorStop(.62, skin(t, 1.06)); lg.addColorStop(.86, skin(t, .82)); lg.addColorStop(1, skin(t, .5));
      g.fillStyle = lg; g.fillRect(0, 0, W, H);
      blobs(g, [{ x: 520, y: 290, rx: 150, ry: 170, a: .28, t: 'hi' }, { x: 640, y: 330, rx: 90, ry: 150, a: .22, t: 'sh' }, { x: 300, y: 130, rx: 200, ry: 80, a: .2, t: 'hi', rot: 14 }, { x: 560, y: 740, rx: 130, ry: 240, a: .16, t: 'hi' }, { x: 690, y: 760, rx: 60, ry: 270, a: .3, t: 'sh' }, { x: 220, y: 560, rx: 140, ry: 280, a: .22, t: 'sh' }, { x: 160, y: 40, rx: 100, ry: 80, a: .3, t: 'sh' }]);
      g.restore();
      g.save(); g.clip(body);
      // deltoid / triceps groove and trapezius line, drawn after the shading
      const L = [{ pts: [[470, 360], [500, 480], [530, 640], [540, 800]], w: 11, c: 'rgba(58,22,14,.3)', blur: 5 }, { pts: [[300, 150], [380, 190], [470, 190], [560, 160]], w: 9, c: 'rgba(58,22,14,.18)', blur: 4 }, { pts: [[160, 260], [190, 420], [210, 560]], w: 9, c: 'rgba(58,22,14,.18)', blur: 4 }];
      for (const l of L) { g.save(); g.filter = `blur(${l.blur}px)`; g.strokeStyle = l.c; g.lineWidth = l.w; g.lineCap = 'round'; g.beginPath(); l.pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); g.restore(); }
      g.restore();
      innerShadow(g, body, 30, .5); finish(g, body); } },
    hand: { label: 'יד', placement: 'hand', x0: 200, x1: 600, spot: [.5, .42, .3], draw(g, t) { drawHand(g, t); } }
  };

  /* ---------- the hand: forearm, back of hand, four fingers and a thumb ---------- */
  function drawHand(g, t) {
    // 1. silhouette parts, painted into a mask layer so the shading stays inside
    const palm = new Path2D('M300 -30 C 296 150, 290 280, 258 372 C 236 440, 232 500, 248 560 L 570 566 C 584 500, 566 430, 538 370 C 508 290, 504 150, 500 -30 Z');
    const fingers = [ // x, top y, tip y, width, tilt (deg)
      { x: 280, y: 540, e: 860, w: 62, tilt: 5 }, { x: 354, y: 548, e: 930, w: 66, tilt: 1.5 }, { x: 430, y: 552, e: 922, w: 64, tilt: -1.5 }, { x: 506, y: 548, e: 836, w: 58, tilt: -6 }];
    const thumb = { x: 540, y: 410, e: 700, w: 74, tilt: -36 };
    const mask = mk(W, H), m = mask.getContext('2d');
    m.fillStyle = '#000'; m.fill(palm);
    const cap = (f) => { m.save(); m.translate(f.x, f.y); m.rotate(f.tilt * Math.PI / 180); m.beginPath(); const L = f.e - f.y; m.roundRect(-f.w / 2, 0, f.w, L, f.w / 2); m.fill(); m.restore(); };
    fingers.forEach(cap); cap(thumb);
    g.save(); g.drawImage(mask, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    // 2. base tone with side shading across the whole hand
    const base = g.createLinearGradient(220, 0, 620, 0);
    base.addColorStop(0, skin(t, .66)); base.addColorStop(.25, skin(t, 1.0)); base.addColorStop(.45, skin(t, 1.08)); base.addColorStop(.8, skin(t, .9)); base.addColorStop(1, skin(t, .62));
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    // 3. each finger is a small cylinder
    const finger = (f, nail) => {
      g.save(); g.translate(f.x, f.y); g.rotate(f.tilt * Math.PI / 180); const L = f.e - f.y;
      const gr = g.createLinearGradient(-f.w / 2, 0, f.w / 2, 0);
      gr.addColorStop(0, skin(t, .55)); gr.addColorStop(.22, skin(t, .98)); gr.addColorStop(.42, skin(t, 1.12)); gr.addColorStop(.75, skin(t, .88)); gr.addColorStop(1, skin(t, .52));
      g.fillStyle = gr; g.beginPath(); g.roundRect(-f.w / 2, 0, f.w, L, f.w / 2); g.fill();
      // knuckle creases
      g.lineCap = 'round'; g.filter = 'blur(1.6px)'; g.strokeStyle = 'rgba(58,22,14,.32)'; g.lineWidth = 4;
      for (const k of [.30, .56]) { g.beginPath(); g.moveTo(-f.w * .34, L * k); g.quadraticCurveTo(0, L * k + 7, f.w * .34, L * k); g.stroke(); }
      g.filter = 'none';
      // nail
      g.fillStyle = skin(t, 1.12, .55); g.beginPath(); g.roundRect(-f.w * .34, L - f.w * 1.05, f.w * .68, f.w * .82, [f.w * .3, f.w * .3, f.w * .22, f.w * .22]); g.fill();
      g.strokeStyle = 'rgba(58,22,14,.25)'; g.lineWidth = 2; g.stroke();
      g.restore();
    };
    fingers.forEach(f => finger(f)); finger(thumb);
    // 4. volume on the back of the hand: knuckles, tendons, veins
    blobs(g, [{ x: 350, y: 300, rx: 80, ry: 200, a: .16, t: 'hi' }, { x: 520, y: 300, rx: 60, ry: 220, a: .22, t: 'sh' }, { x: 310, y: 20, rx: 120, ry: 40, a: .25, t: 'sh' },
      { x: 288, y: 545, rx: 36, ry: 26, a: .24, t: 'hi' }, { x: 360, y: 552, rx: 38, ry: 28, a: .26, t: 'hi' }, { x: 436, y: 556, rx: 38, ry: 28, a: .26, t: 'hi' }, { x: 508, y: 550, rx: 34, ry: 26, a: .22, t: 'hi' },
      { x: 400, y: 430, rx: 170, ry: 90, a: .1, t: 'hi' }, { x: 400, y: 330, rx: 28, ry: 30, a: .12, t: 'hi' }]);
    lines(g, [{ pts: [[300, 540], [320, 400], [336, 250]], w: 9, c: 'rgba(58,22,14,.15)', blur: 4 }, { pts: [[366, 548], [376, 420], [384, 260]], w: 10, c: 'rgba(58,22,14,.16)', blur: 4 },
      { pts: [[438, 552], [436, 420], [430, 260]], w: 10, c: 'rgba(58,22,14,.16)', blur: 4 }, { pts: [[500, 546], [488, 420], [474, 260]], w: 9, c: 'rgba(58,22,14,.14)', blur: 4 },
      { pts: [[330, 480], [350, 380], [372, 240], [402, 90]], w: 7, c: veinC, blur: 3.5 }, { pts: [[470, 500], [460, 380], [470, 210], [450, 60]], w: 6, c: veinC, blur: 3.5 }]);
    g.drawImage(grainCanvas(), 0, 0);
    g.restore();
    // soft dark edge so the hand reads as round
    g.save(); g.globalCompositeOperation = 'source-atop'; g.filter = 'blur(10px)'; g.strokeStyle = 'rgba(40,14,8,.4)'; g.lineWidth = 22; g.stroke(palm); g.restore();
  }

  /* ---------- a body area onto a transparent layer, then onto a dark studio background ---------- */
  function drawBody(g, kind, toneHex, gender) {
    const def = BODIES[kind], t = rgbOf(toneHex);
    gf = gender === 'woman' && ['forearm', 'upperarm', 'calf', 'thigh', 'ankle', 'neck'].includes(kind) ? .86 : 1;
    const layer = mk(W, H), lg = layer.getContext('2d');
    def.draw(lg, t);
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3a3431'); bg.addColorStop(1, '#1d1a18');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 46; g.shadowOffsetY = 6; g.drawImage(layer, 0, 0); g.restore();
    g.drawImage(layer, 0, 0);
  }

  /* ---------- sketches (200x200 box). Part keys: d, w (line), fill/color/shade (fills), hatch, mirror, tf=[x,y,rot,scale], repeat+cx+cy, text ---------- */
  const circ = (cx, cy, r) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;
  const bez = (p, t) => { const u = 1 - t; return [u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0], u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1]]; };
  const tang = (p, t) => { const a = bez(p, Math.max(0, t - .01)), b = bez(p, Math.min(1, t + .01)); return Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; };
  const H1 = { a: 55, gap: 3.4, w: .6 }, H2 = { a: -40, gap: 3, w: .6 };
  const SK = [];
  SK.push({ id: 'rose', name: 'ורד', parts: [
    { d: 'M64 82 C48 52 76 28 100 36 C84 46 76 62 78 84 Z', w: 2, color: '#c8404f', shade: .16, mirror: true },
    { d: 'M84 58 C82 40 118 40 116 58 C115 72 106 82 100 84 C94 82 85 72 84 58 Z', w: 2, color: '#d9566a', shade: .1 },
    { d: 'M94 56 C102 50 110 56 106 64 C102 70 94 66 96 60', w: 1.5 }, { d: 'M90 68 C96 78 108 78 112 66', w: 1.5 },
    { d: 'M56 84 C52 112 74 134 100 134 C82 122 74 104 76 88 Z', w: 2, color: '#b9333f', hatch: H1, mirror: true },
    { d: 'M76 104 C86 122 114 122 124 104 C112 112 88 112 76 104 Z', w: 2, color: '#a22c38', shade: .34 },
    { d: 'M70 90 C74 108 86 120 100 124', w: 1.3, mirror: true },
    { d: 'M100 134 C98 150 104 170 100 196', w: 2.6 },
    { d: 'M101 160 C124 140 148 144 158 130 C154 154 128 170 101 164 Z', w: 2, color: '#5f9e6e', hatch: H2 }, { d: 'M103 160 C124 152 142 144 154 134', w: 1.1 },
    { d: 'M99 178 C84 162 66 164 56 152 C58 172 78 186 99 182 Z', w: 2, color: '#5f9e6e', hatch: H2 }, { d: 'M97 177 C82 168 68 162 60 154', w: 1.1 },
    { d: 'M100 150 L94 146 L100 143', w: 1.3 }] });
  SK.push({ id: 'butterfly', name: 'פרפר', parts: [
    { d: 'M100 94 C112 52 150 24 178 34 C192 52 184 82 160 98 C138 108 114 104 100 98 Z', w: 2, color: '#e08a3c', shade: .12, mirror: true },
    { d: 'M102 106 C128 108 158 122 156 150 C152 176 118 172 104 134 Z', w: 2, color: '#d9663c', shade: .16, mirror: true },
    { d: circ(150, 60, 9), w: 1.5, color: '#2b5d8a', shade: .5, mirror: true }, { d: circ(140, 84, 5), w: 1.4, fill: true, mirror: true }, { d: circ(132, 140, 6), w: 1.4, fill: true, mirror: true },
    { d: 'M100 96 C130 80 156 56 174 40 M102 100 C132 96 160 80 182 70', w: 1.1, mirror: true },
    { d: 'M100 66 C95 84 95 150 100 178 C105 150 105 84 100 66 Z', w: 1.8, fill: true }, { d: circ(100, 62, 5), w: 1.6, fill: true },
    { d: 'M98 58 C92 44 84 38 76 36', w: 1.4, mirror: true }] });
  SK.push({ id: 'lotus', name: 'לוטוס', parts: [
    { d: 'M100 38 C124 70 124 110 100 142 C76 110 76 70 100 38 Z', w: 2, color: '#e58aa6', shade: .08 },
    { d: 'M98 142 C130 132 160 102 168 62 C140 70 114 96 98 142 Z', w: 2, color: '#d9738f', hatch: H1, mirror: true },
    { d: 'M98 144 C136 152 170 138 190 108 C156 110 124 122 98 144 Z', w: 2, color: '#c9607e', hatch: H2, mirror: true },
    { d: 'M100 50 C104 80 104 110 100 134', w: 1.1 },
    { d: 'M24 160 C60 150 140 150 176 160 M40 172 C70 164 130 164 160 172 M62 184 C84 178 116 178 138 184', w: 1.6 }] });
  const branchP = [[34, 192], [60, 150], [96, 110], [168, 34]], branch = [{ d: 'M34 192 C60 150 96 110 168 34', w: 2.2 }];
  for (let i = 0; i < 9; i++) { const t = .14 + i * .095, [x, y] = bez(branchP, t), a = tang(branchP, t), s = .9 + (1 - Math.abs(.5 - t)) * .35;
    branch.push({ d: 'M0 0 C8 -7 22 -7 32 0 C22 7 8 7 0 0 Z M2 0 L30 0', w: 1.5, color: '#6b8f4e', shade: .1, tf: [x, y, a - 42, s] });
    branch.push({ d: 'M0 0 C8 -7 22 -7 32 0 C22 7 8 7 0 0 Z M2 0 L30 0', w: 1.5, color: '#6b8f4e', shade: .1, tf: [x, y, a + 42, s * .9] }); }
  branch.push({ d: circ(70, 120, 6) + circ(86, 100, 5.5), w: 1.5, fill: true });
  SK.push({ id: 'branch', name: 'ענף', parts: branch });
  SK.push({ id: 'compass', name: 'מצפן', parts: [
    { d: circ(100, 104, 84), w: 2.4 }, { d: circ(100, 104, 77), w: 1 }, { d: 'M100 21 L100 29', w: 1.3, repeat: 36, cx: 100, cy: 104 },
    { d: 'M100 32 L110 94 L170 104 L110 114 L100 176 L90 114 L30 104 L90 94 Z', w: 2, color: '#8c7a5a', shade: .06 },
    { d: 'M100 32 L110 94 L100 104 Z M170 104 L110 114 L100 104 Z M100 176 L90 114 L100 104 Z M30 104 L90 94 L100 104 Z', w: 0, fill: true, color: '#3a3a3a' },
    { d: 'M0 -54 L9 -9 L54 0 L9 9 L0 54 L-9 9 L-54 0 L-9 -9 Z', w: 1.6, color: '#bba97f', tf: [100, 104, 45, 1] },
    { d: circ(100, 104, 11), w: 1.8, fill: true, fillOverride: '#fff' }, { d: circ(100, 104, 4), w: 0, fill: true },
    { text: 'N', x: 100, y: 15, size: 15, weight: 700, color: '#222' }] });
  SK.push({ id: 'dagger', name: 'פגיון', parts: [
    { d: 'M100 14 L115 118 L100 126 L85 118 Z', w: 2, color: '#9aa3ab', shade: .06 }, { d: 'M100 14 L115 118 L100 126 Z', w: 0, shade: .3, hatch: { a: 70, gap: 2.8, w: .6 } }, { d: 'M100 20 L100 120', w: 1.1 },
    { d: 'M56 128 C76 116 124 116 144 128 C134 140 66 140 56 128 Z', w: 2, color: '#b08a3c', shade: .22 },
    { d: 'M93 140 L107 140 L105 176 L95 176 Z', w: 2, color: '#6e3b2a', shade: .3 }, { d: 'M94 148 L106 152 M94 157 L106 161 M94 166 L106 170', w: 1.2 },
    { d: circ(100, 184, 8), w: 2, color: '#b08a3c', shade: .3 },
    { d: 'M34 56 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3 l9 -3 Z', w: 1.2, fill: true, mirror: true }, { d: 'M46 130 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 Z', w: 1, fill: true, mirror: true }] });
  SK.push({ id: 'cat', name: 'חתול', parts: [
    { d: 'M72 54 L70 28 L88 40 C96 38 104 38 112 40 L130 28 L128 54 C138 68 128 88 110 92 C98 96 86 96 74 90 C58 82 60 64 72 54 Z', w: 2.2, color: '#9a9a9a', shade: .1 },
    { d: 'M84 64 C88 60 94 60 96 64 C92 68 88 68 84 64 Z', w: 1, fill: true, mirror: true }, { d: 'M97 74 L103 74 L100 78 Z', w: 1, fill: true },
    { d: 'M100 78 L100 82 M100 82 C96 86 92 85 90 83', w: 1.2, mirror: true }, { d: 'M86 79 L62 74 M86 82 L60 83 M86 85 L64 92', w: .9, mirror: true },
    { d: 'M76 94 C50 122 50 168 84 178 L118 178 C148 172 150 124 126 94 Z', w: 2.2, color: '#9a9a9a', shade: .14, hatch: { a: 60, gap: 4.2, w: .6 } },
    { d: 'M92 178 L92 150 M108 178 L108 150', w: 1.6 }, { d: 'M64 126 L80 130 M60 144 L78 146 M64 160 L82 160', w: 1.2 },
    { d: 'M122 174 C168 178 184 140 162 118 C155 111 146 117 150 125', w: 2.2 }] });
  const lashes = []; for (let i = 0; i < 11; i++) { const t = (i + 1) / 12, x = 24 + t * 152, y = 100 - Math.sin(t * Math.PI) * 44 + 4, a = -90 + (t - .5) * 90; lashes.push({ d: 'M0 0 C-2 -8 2 -14 0 -18', w: 1.5, tf: [x, y, a + 90, 1] }); }
  SK.push({ id: 'eye', name: 'עין', parts: [
    { d: 'M18 102 C50 62 150 62 182 102 C150 140 50 140 18 102 Z', w: 2.2 },
    { d: circ(100, 102, 31), w: 2, color: '#4a7aa0', shade: .25 }, { d: 'M100 74 L100 82', w: .8, repeat: 40, cx: 100, cy: 102 },
    { d: circ(100, 102, 31), w: 0, shade: .4, hatch: { a: 20, gap: 3, w: .6 } }, { d: circ(100, 102, 12), w: 0, fill: true },
    { d: circ(88, 90, 5), w: 0, fill: true, fillOverride: '#fff' },
    { d: 'M26 98 C54 54 146 54 174 98', w: 1.6 }, { d: 'M40 124 C70 144 130 144 160 124', w: 1 }, ...lashes] });
  const pines = []; [[30, 172, 1], [48, 174, .8], [150, 172, 1.1], [168, 174, .85]].forEach(([x, y, s]) => pines.push({ d: 'M0 -26 L-9 -10 L9 -10 Z M0 -16 L-12 4 L12 4 Z M0 4 L0 12', w: 1.4, color: '#3f5e45', shade: .2, tf: [x, y, 0, s] }));
  SK.push({ id: 'mountains', name: 'הרים', parts: [
    { d: 'M10 152 L62 68 L84 100 L106 60 L190 152 Z', w: 2, color: '#7e8794', shade: .08 }, { d: 'M62 68 L84 100 L74 152 L10 152 Z', w: 0, shade: .2, hatch: { a: 60, gap: 3.2, w: .6 } },
    { d: 'M106 60 L150 152 L190 152 Z', w: 0, shade: .22, hatch: { a: -60, gap: 3, w: .6 } }, { d: 'M62 68 L52 86 L62 82 L70 92 L84 100 M106 60 L96 80 L106 76 L114 86', w: 1.5 },
    { d: 'M10 170 L52 122 L80 152 L114 110 L190 170', w: 2 }, { d: 'M10 178 L190 178', w: 1.6 },
    { d: circ(152, 40, 13), w: 1.8, color: '#e9b44c' }, { d: 'M152 16 L152 22', w: 1.4, repeat: 12, cx: 152, cy: 40 },
    { d: 'M92 36 C96 30 102 30 106 36 C110 30 116 30 120 36', w: 1.4 }, ...pines] });
  const fe = [[70, 192], [84, 142], [116, 80], [152, 24]], feather = [{ d: 'M70 192 C84 142 116 80 152 24', w: 2 }];
  for (let i = 0; i < 24; i++) { const t = .1 + i * .037, [x, y] = bez(fe, t), a = tang(fe, t), len = 8 + Math.sin(t * Math.PI) * 24;
    feather.push({ d: `M0 0 C${len * .4} -3 ${len * .8} -9 ${len} -18`, w: .9, tf: [x, y, a - 8, 1] }); feather.push({ d: `M0 0 C${len * .4} 3 ${len * .8} 9 ${len} 18`, w: .9, tf: [x, y, a + 8, 1] }); }
  feather.push({ d: 'M20 60 C26 50 34 50 40 60 C46 50 54 50 60 60', w: 1.6 }, { d: 'M34 36 C38 30 44 30 48 36 C52 30 58 30 62 36', w: 1.4 }, { d: 'M150 150 C154 144 160 144 164 150 C168 144 174 144 178 150', w: 1.4 });
  SK.push({ id: 'feather', name: 'נוצה', parts: feather });
  SK.push({ id: 'anchor', name: 'עוגן', parts: [
    { d: circ(100, 26, 11), w: 2.6 }, { d: 'M70 54 L130 54', w: 3.4 }, { d: 'M100 38 L100 162', w: 3.8 },
    { d: 'M38 118 C44 162 80 180 100 180 C120 180 156 162 162 118', w: 3.6 }, { d: 'M38 118 L26 134 M38 118 L54 128', w: 3 }, { d: 'M162 118 L174 134 M162 118 L146 128', w: 3 },
    { d: 'M100 66 C82 74 82 90 100 96 C118 102 118 118 100 126', w: 2 }] });

  function drawPart(g, p, style, wMul, ink) {
    const shaded = style === 'realism' || style === 'blackwork' || style === 'color';
    if (p.text) { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `${style === 'blackwork' ? 700 : p.weight} ${p.size}px Heebo, Arial, sans-serif`; g.fillStyle = style === 'color' ? p.color : ink; g.fillText(p.text, p.x, p.y); return; }
    const path = new Path2D(p.d);
    let fill = null;
    if (p.fillOverride) fill = p.fillOverride; else if (style === 'color' && p.color) fill = p.color;
    else if (p.fill || (style === 'blackwork' && p.color)) fill = ink; else if (style === 'realism' && p.color) fill = 'rgba(20,20,20,.38)';
    if (fill) { g.fillStyle = fill; g.fill(path); }
    if (shaded && p.shade && style !== 'color') { g.fillStyle = `rgba(20,20,20,${p.shade * (style === 'blackwork' ? 1.6 : 1.2)})`; g.fill(path); }
    if (shaded && p.hatch) { g.save(); g.clip(path); g.strokeStyle = ink; g.lineWidth = p.hatch.w * (style === 'blackwork' ? 1.5 : 1); g.globalAlpha = style === 'color' ? .5 : .85; g.beginPath(); const a = p.hatch.a * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a);
      for (let o = -300; o < 300; o += p.hatch.gap) { const cx = 100 - dy * o, cy = 100 + dx * o; g.moveTo(cx - dx * 300, cy - dy * 300); g.lineTo(cx + dx * 300, cy + dy * 300); } g.stroke(); g.restore(); }
    if (p.w) { g.strokeStyle = ink; g.lineWidth = p.w * wMul; g.stroke(path); }
  }
  const WIDTH_BY_STYLE = { fineline: 0.7, minimal: 0.9, blackwork: 1.7, realism: 1.1, color: 1 };
  function renderSketch(def, style, size = 600, ink = '#141414') {
    if (def.plate) return renderPlate(def, style, size);
    const c = mk(size, size), g = c.getContext('2d'), k = size / 200; g.scale(k, k); g.lineCap = 'round'; g.lineJoin = 'round';
    const wMul = WIDTH_BY_STYLE[style] || 1;
    for (const p of def.parts) {
      const reps = p.repeat || 1;
      for (let i = 0; i < reps; i++) for (const flip of p.mirror ? [false, true] : [false]) {
        g.save();
        if (flip) { g.translate(200, 0); g.scale(-1, 1); }
        if (p.tf) { g.translate(p.tf[0], p.tf[1]); g.rotate(p.tf[2] * Math.PI / 180); g.scale(p.tf[3], p.tf[3]); }
        if (p.repeat) { g.translate(p.cx, p.cy); g.rotate(i * 2 * Math.PI / reps); g.translate(-p.cx, -p.cy); }
        drawPart(g, p, style, wMul, ink); g.restore();
      }
    }
    return c;
  }


  /* ---------- fine-line sketches in the spirit of the group's Pinterest board (original drawings) ---------- */
  const irisBloom = [
    { d: 'M100 72 C84 60 80 38 92 24 C98 34 100 44 100 54 C100 44 102 34 108 24 C120 38 116 60 100 72 Z', w: 1.2, color: '#6a5a9a', shade: .06 },
    { d: 'M100 72 C78 74 62 82 58 98 C74 96 90 90 100 72 Z', w: 1.2, color: '#7a6aaa', hatch: { a: 30, gap: 3.4, w: .5 }, mirror: true },
    { d: 'M100 60 C99 66 99 70 100 74', w: 1, } ];
  const bloom2 = irisBloom.map(p => Object.assign({}, p, { tf: [-4.4, 85.2, -14, .72] }));
  SK.unshift({ id: 'iris', name: 'איריס', parts: [
    { d: 'M100 194 C98 150 108 112 100 74', w: 1.5 }, { d: 'M96 194 C84 160 82 126 88 104 C94 130 98 160 100 190', w: 1.1 },
    { d: 'M104 194 C118 168 126 140 122 116 C114 140 106 166 102 190', w: 1.1 }, { d: 'M99 150 C92 140 86 128 80 118', w: 1.2 },
    ...irisBloom, ...bloom2 ] });
  SK.unshift({ id: 'koi', name: 'דגי קוי', parts: [
    { d: 'M72 70 C98 52 130 68 128 98 C126 122 104 130 90 118 C102 112 108 100 100 90 C92 80 78 82 72 70 Z', w: 1.3, repeat: 2, cx: 100, cy: 100, shade: .1 },
    { d: 'M72 70 C58 58 50 62 42 50 C56 48 54 36 64 28 C62 44 70 52 76 64', w: 1.2, repeat: 2, cx: 100, cy: 100 },
    { d: 'M118 80 C126 74 134 76 138 70 C136 80 130 88 124 90', w: 1.1, repeat: 2, cx: 100, cy: 100 },
    { d: circ(112, 80, 2.2), w: 0, fill: true, repeat: 2, cx: 100, cy: 100 },
    { d: 'M92 118 C84 130 90 140 84 148', w: 1.1, repeat: 2, cx: 100, cy: 100 } ] });
  const spiral = []; for (let i = 0; i < 46; i++) { const ang = i * .5, r = 4 + i * 1.5; spiral.push({ d: circ(100 + Math.cos(ang) * r, 100 + Math.sin(ang) * r, i < 6 ? 1.1 : 1.5), w: 0, fill: true }); }
  SK.unshift({ id: 'spiral', name: 'ספירלת נקודות', parts: spiral });
  SK.unshift({ id: 'calla', name: 'ציפורן-ים', parts: [
    { d: 'M100 194 C96 150 106 106 100 62', w: 1.4 },
    { d: 'M100 66 C70 56 64 24 88 12 C104 6 114 22 108 38 C105 50 100 60 100 66 Z', w: 1.3, color: '#d8d8c8', hatch: { a: 70, gap: 3.6, w: .5 } },
    { d: 'M98 44 C99 36 100 26 101 18', w: 2.4 },
    { d: 'M98 152 C70 142 54 112 64 90 C84 100 96 122 98 152 Z', w: 1.3, color: '#5f8a5a', hatch: { a: -45, gap: 3.2, w: .5 } },
    { d: 'M102 170 C126 162 142 140 136 118 C118 128 106 146 102 170 Z', w: 1.3, color: '#5f8a5a', hatch: { a: 45, gap: 3.2, w: .5 } } ] });

  /* ---------- full figures: woman and man, front and back (drawn from shaded limbs, no photos) ---------- */
  const FIG_H = 1800;
  // Click areas in figure coordinates (800 x 1800), each a 4:5 window that is zoomed into when picked.
  const AREAS = {
    neck: { label: 'צוואר', r: [280, 135, 240, 300] }, shoulder: { label: 'כתף', r: [75, 192, 300, 375] },
    chest: { label: 'חזה', r: [240, 280, 320, 400] }, ribs: { label: 'צלעות', r: [140, 457, 260, 325] },
    upperarm: { label: 'זרוע', r: [78, 362, 240, 300] }, forearm: { label: 'אמה', r: [31, 668, 220, 275] },
    hand: { label: 'יד', r: [0, 906, 200, 250] }, thigh: { label: 'ירך', r: [170, 812, 300, 375] },
    calf: { label: 'שוק', r: [220, 1302, 220, 275] }, ankle: { label: 'קרסול', r: [245, 1537, 180, 225] },
    back: { label: 'גב', r: [210, 282, 380, 475] }
  };
  function areasFor(view) { return Object.keys(AREAS).filter(k => view === 'back' ? ['neck', 'shoulder', 'back', 'upperarm', 'forearm', 'hand', 'thigh', 'calf', 'ankle'].includes(k) : k !== 'back'); }
  function hitArea(view, fx, fy) { // fx, fy in figure coordinates; smallest window wins
    let best = null, bestA = 1e9;
    for (const k of areasFor(view)) { const [x, y, w, h] = AREAS[k].r; if (fx >= x && fx <= x + w && fy >= y && fy <= y + h && w * h < bestA) { best = k; bestA = w * h; } }
    return best;
  }
  function limbCanvas(t, pts, w, h, cxMid, extra) { // a vertical shaded limb on its own canvas, to be rotated into place
    const c = mk(w, h), g = c.getContext('2d'); drawTube(g, t, pts, extra || {}); return c;
  }
  const figCache = new Map();
  function drawFigureLayer(gender, view, toneHex) {
    const key = gender + '|' + view + '|' + toneHex; if (figCache.has(key)) return figCache.get(key);
    const c = figureLayer(gender, view, toneHex); figCache.set(key, c); return c;
  }
  function figureLayer(gender, view, toneHex) {
    // Stylised game-avatar look: smooth skin, a friendly face, sporty modest clothes (tank top and shorts) and sneakers.
    const t = rgbOf(toneHex), woman = gender === 'woman', back = view === 'back';
    const c = mk(800, FIG_H), g = c.getContext('2d');
    const kw = woman ? .86 : 1.12;
    const tank = woman ? [47, 150, 160] : [24, 92, 206], shortsC = woman ? [52, 60, 98] : [128, 168, 214];
    const hairC = woman ? [92, 56, 36] : [44, 33, 26];
    const legX = woman ? 84 : 78;
    // --- long hair behind the shoulders (woman)
    if (woman) {
      const hg = g.createLinearGradient(300, 80, 500, 520); hg.addColorStop(0, skin(hairC, 1.15)); hg.addColorStop(1, skin(hairC, .6));
      g.fillStyle = hg; g.beginPath(); g.moveTo(322, 110); g.bezierCurveTo(262, 240, 276, 420, 318, 520); g.quadraticCurveTo(400, 548, 482, 520); g.bezierCurveTo(524, 420, 538, 240, 478, 110); g.closePath(); g.fill();
    }
    // --- legs
    for (const s of [-1, 1]) {
      const leg = limbCanvas(t, [[0, 120, 108 * kw + 8], [200, 118, 100 * kw + 6], [430, 112, 62 * kw + 4], [620, 114, 70 * kw], [850, 112, 36 * kw]], 240, 900, 0, {
        blobs: [{ x: 90, y: 200, rx: 50, ry: 160, a: .16, t: 'hi' }, { x: 160, y: 300, rx: 40, ry: 150, a: .16, t: 'sh' }, { x: 110, y: 430, rx: 40, ry: 40, a: .12, t: 'hi' }, { x: 100, y: 620, rx: 30, ry: 100, a: .14, t: 'hi' }] });
      g.save(); g.translate(400 + s * legX - 120, 800); g.drawImage(leg, 0, 0); g.restore();
      // sneaker
      const fx = 400 + s * (woman ? 80 : 74) + s * 6;
      const sg = g.createLinearGradient(fx - 50, 1680, fx + 50, 1780); sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#c9ccd4');
      g.fillStyle = sg; g.beginPath(); g.ellipse(fx, 1722, 46, 64, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2e3140'; g.beginPath(); g.ellipse(fx, 1768, 48, 18, 0, 0, Math.PI); g.fill();
      g.strokeStyle = 'rgba(40,44,60,.35)'; g.lineWidth = 3; g.beginPath(); g.ellipse(fx, 1722, 46, 64, 0, 0, Math.PI * 2); g.stroke();
    }
    // --- pelvis, torso, shoulder caps
    const pel = g.createRadialGradient(400, 840, 10, 400, 850, 170); pel.addColorStop(0, skin(t, 1.04)); pel.addColorStop(.8, skin(t, .9)); pel.addColorStop(1, skin(t, .55));
    g.fillStyle = pel; g.beginPath(); g.ellipse(400, 850, woman ? 160 : 148, 100, 0, 0, Math.PI * 2); g.fill();
    const torsoPts = woman ? [[0, 200, 150], [100, 200, 142], [240, 200, 118], [330, 200, 98], [440, 200, 140], [560, 200, 156]]
      : [[0, 200, 192], [100, 200, 188], [240, 200, 170], [330, 200, 154], [440, 200, 158], [560, 200, 158]];
    const torso = limbCanvas(t, torsoPts, 400, 580, 0, { blobs: [{ x: 200, y: 20, rx: 120, ry: 40, a: .25, t: 'sh' }, { x: 130, y: 200, rx: 40, ry: 200, a: .12, t: 'hi' }] });
    g.drawImage(torso, 200, 320);
    const torsoF = profile(torsoPts.map(p => [p[0] + 320, p[1] + 200, p[2]]));      // absolute y, centre 400
    for (const s of [-1, 1]) {
      const sx = 400 + s * (woman ? 150 : 192), sg2 = g.createRadialGradient(sx - s * 14, 352, 6, sx, 366, 70);
      sg2.addColorStop(0, skin(t, 1.08)); sg2.addColorStop(.7, skin(t, .92)); sg2.addColorStop(1, skin(t, .6));
      g.fillStyle = sg2; g.beginPath(); g.ellipse(sx, 368, 66, 58, 0, 0, Math.PI * 2); g.fill();
    }
    // --- arms: shaded tubes with a small hand at the end
    for (const s of [-1, 1]) {
      const arm = limbCanvas(t, [[0, 80, 72 * kw + 6], [90, 80, 66 * kw + 4], [330, 80, 50 * kw + 2], [470, 80, 54 * kw], [640, 80, 34 * kw + 2], [790, 80, 30 * kw + 2]], 160, 800, 0, {
        blobs: [{ x: 56, y: 130, rx: 30, ry: 110, a: .2, t: 'hi' }, { x: 108, y: 160, rx: 26, ry: 100, a: .18, t: 'sh' }, { x: 60, y: 460, rx: 22, ry: 90, a: .12, t: 'hi' }] });
      g.save(); g.translate(400 + s * (woman ? 156 : 196), 350); g.rotate(-s * 11 * Math.PI / 180); g.drawImage(arm, -80, -10);
      if (!woman) { const sl = g.createLinearGradient(-86, 0, 86, 0); sl.addColorStop(0, skin(tank, .62)); sl.addColorStop(.4, skin(tank, 1.1)); sl.addColorStop(1, skin(tank, .6)); g.fillStyle = sl; g.beginPath(); g.roundRect(-86, -34, 172, 200, [34, 34, 12, 12]); g.fill(); g.strokeStyle = 'rgba(20,30,50,.35)'; g.lineWidth = 3; g.stroke(); }
      g.translate(0, -10); // hand: palm, four fingers drawn as one soft shape, and a thumb
      const hg = g.createLinearGradient(-30, 0, 30, 0); hg.addColorStop(0, skin(t, .7)); hg.addColorStop(.4, skin(t, 1.08)); hg.addColorStop(1, skin(t, .72));
      g.fillStyle = hg; g.beginPath(); g.ellipse(0, 800, 32, 56, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(-s * 28, 776, 12, 32, -s * .4, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(70,30,20,.28)'; g.lineWidth = 2; g.beginPath(); for (const fx of [-10, 0, 10]) { g.moveTo(fx, 826); g.lineTo(fx, 852); } g.stroke();
      g.restore();
    }
    // --- neck
    const neck = limbCanvas(t, [[0, 60, 44 * (woman ? .9 : 1.3)], [110, 60, 48 * (woman ? .9 : 1.3)]], 120, 130, 0, { blobs: [{ x: 60, y: 6, rx: 70, ry: 30, a: .4, t: 'sh' }] });
    g.drawImage(neck, 340, 236);
    // --- tank top (woman) or crew-neck T-shirt with sleeves (man)
    const hwTop = woman ? 148 : 196, hem = woman ? 700 : 772, fab = (f, al) => skin(tank, f, al);
    const tg = g.createLinearGradient(230, 0, 570, 0); tg.addColorStop(0, fab(.7)); tg.addColorStop(.35, fab(1.1)); tg.addColorStop(.7, fab(.95)); tg.addColorStop(1, fab(.6));
    g.fillStyle = tg; g.beginPath();
    if (woman) {
      g.moveTo(400 - hwTop + 22, 336); g.lineTo(400 - hwTop + 70, 336);
      g.quadraticCurveTo(400 - (back ? 40 : 60), back ? 400 : 430, 400, back ? 408 : 452);
      g.quadraticCurveTo(400 + (back ? 40 : 60), back ? 400 : 430, 400 + hwTop - 70, 336); g.lineTo(400 + hwTop - 22, 336);
      for (let y = 340; y <= hem; y += 10) { const s = torsoF(y); g.lineTo(400 + s.hw + 3, y); }
      g.quadraticCurveTo(400, hem + 16, 400 - torsoF(hem).hw - 3, hem);
      for (let y = hem; y >= 340; y -= 10) { const s = torsoF(y); g.lineTo(400 - s.hw - 3, y); }
    } else {
      g.moveTo(400 - hwTop, 344); g.quadraticCurveTo(400 - 70, 326, 400 - 40, 338); g.quadraticCurveTo(400, back ? 354 : 384, 400 + 40, 338); g.quadraticCurveTo(400 + 70, 326, 400 + hwTop, 344);
      for (let y = 348; y <= hem; y += 10) { const s = torsoF(y); g.lineTo(400 + s.hw + 4, y); }
      g.quadraticCurveTo(400, hem + 14, 400 - torsoF(hem).hw - 4, hem);
      for (let y = hem; y >= 348; y -= 10) { const s = torsoF(y); g.lineTo(400 - s.hw - 4, y); }
    }
    g.closePath(); g.fill();
    g.save(); g.clip(); blobs(g, [{ x: 330, y: 520, rx: 40, ry: 120, a: .18, t: 'hi' }, { x: 470, y: 560, rx: 50, ry: 110, a: .18, t: 'sh' }, { x: 400, y: hem - 10, rx: 160, ry: 24, a: .22, t: 'sh' }]); g.restore();
    g.strokeStyle = 'rgba(20,40,55,.32)'; g.lineWidth = 3; g.stroke();
    // --- shorts
    const sg3 = g.createRadialGradient(400, 820, 20, 400, 850, 190); sg3.addColorStop(0, skin(shortsC, 1.12)); sg3.addColorStop(1, skin(shortsC, .62));
    g.fillStyle = sg3; g.beginPath(); g.ellipse(400, 826, woman ? 164 : 154, 70, 0, 0, Math.PI * 2); g.fill();
    for (const s of [-1, 1]) {
      const len = woman ? 240 : 840, cl = limbCanvas(shortsC, woman ? [[0, 120, 108 * kw + 18], [len * .5, 118, 104 * kw + 14], [len, 116, 98 * kw + 12]] : [[0, 120, 108 * kw + 16], [200, 118, 100 * kw + 14], [430, 112, 62 * kw + 12], [620, 114, 70 * kw + 10], [840, 112, 44 * kw + 10]], 240, len, 0, {
        blobs: [{ x: 90, y: len * .45, rx: 36, ry: len * .5, a: .18, t: 'hi' }, { x: 120, y: len - 6, rx: 110, ry: 14, a: .3, t: 'sh' }] });
      g.drawImage(cl, 400 + s * legX - 120, 800);
    }
    g.strokeStyle = 'rgba(20,24,40,.5)'; g.lineWidth = 5; g.beginPath(); g.ellipse(400, 786, woman ? 150 : 140, 24, 0, 0, Math.PI); g.stroke();
    // --- head, face, hair
    const rx = woman ? 70 : 76, ry = 94;
    const hd = g.createRadialGradient(378, 128, 10, 400, 150, 110); hd.addColorStop(0, skin(t, 1.12)); hd.addColorStop(.7, skin(t, .98)); hd.addColorStop(1, skin(t, .66));
    g.fillStyle = hd; g.beginPath();
    if (woman) g.ellipse(400, 150, rx, ry, 0, 0, Math.PI * 2);
    else { g.moveTo(400 - rx, 140); g.bezierCurveTo(400 - rx, 40, 400 + rx, 40, 400 + rx, 140); g.lineTo(400 + rx - 4, 196); g.quadraticCurveTo(400 + rx - 12, 244, 430, 248); g.lineTo(370, 248); g.quadraticCurveTo(400 - rx + 12, 244, 400 - rx + 4, 196); g.closePath(); }
    g.fill();
    if (!woman && !back) { const st = g.createRadialGradient(400, 214, 6, 400, 214, 66); st.addColorStop(0, 'rgba(46,32,26,.32)'); st.addColorStop(1, 'rgba(46,32,26,0)'); g.fillStyle = st; g.beginPath(); g.ellipse(400, 214, 62, 44, 0, 0, Math.PI * 2); g.fill(); }
    for (const s of [-1, 1]) { g.fillStyle = skin(t, .9); g.beginPath(); g.ellipse(400 + s * (rx - 2), 156, 11, 20, 0, 0, Math.PI * 2); g.fill(); }
    const hairG = g.createLinearGradient(330, 50, 470, 200); hairG.addColorStop(0, skin(hairC, 1.25)); hairG.addColorStop(1, skin(hairC, .7));
    g.fillStyle = hairG;
    if (back) {
      g.beginPath(); g.ellipse(400, 142, rx + 3, ry + 2, 0, 0, Math.PI * 2); g.fill();
      if (woman) { g.beginPath(); g.moveTo(326, 150); g.bezierCurveTo(300, 300, 316, 430, 350, 500); g.quadraticCurveTo(400, 530, 450, 500); g.bezierCurveTo(484, 430, 500, 300, 474, 150); g.closePath(); g.fill(); }
      g.strokeStyle = 'rgba(30,18,12,.25)'; g.lineWidth = 3; g.beginPath(); g.moveTo(400, 60); g.quadraticCurveTo(404, 150, 398, 230); g.stroke();
    } else {
      g.beginPath(); g.moveTo(400 - rx - 8, 190); g.bezierCurveTo(400 - rx - 22, 14, 400 + rx + 22, 14, 400 + rx + 8, 190);
      if (woman) { g.bezierCurveTo(400 + rx - 4, 150, 400 + 30, 100, 400 - 24, 104); g.bezierCurveTo(400 - 52, 112, 400 - rx + 4, 150, 400 - rx - 8, 190); }
      else { g.bezierCurveTo(400 + rx + 2, 118, 400 + 40, 100, 400, 106); g.bezierCurveTo(400 - 40, 100, 400 - rx - 2, 118, 400 - rx - 8, 190); }
      g.closePath(); g.fill();
      if (!woman) { g.fillStyle = skin(hairC, .8); for (const s of [-1, 1]) g.fillRect(400 + s * (rx - 8) - 6, 150, 12, 46); }
      // eyes
      for (const s of [-1, 1]) {
        const ex = 400 + s * 28, ey = 152;
        g.fillStyle = '#fbfbfb'; g.beginPath(); g.ellipse(ex, ey, 15, 8, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = woman ? '#3c6d8a' : '#5a3d28'; g.beginPath(); g.arc(ex, ey, 7, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#14100e'; g.beginPath(); g.arc(ex, ey, 3.4, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(ex - 2.5, ey - 2.5, 1.8, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(40,24,16,.7)'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(ex, ey, 15, 8, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
        g.strokeStyle = skin(hairC, .9); g.lineWidth = woman ? 4 : 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(ex - 14, ey - 16 + (s > 0 ? 0 : 0)); g.quadraticCurveTo(ex, ey - 24, ex + 15, ey - 14); g.stroke();
      }
      g.strokeStyle = 'rgba(120,60,44,.4)'; g.lineWidth = 3; g.beginPath(); g.moveTo(400, 162); g.quadraticCurveTo(394, 186, 404, 190); g.stroke();
      g.strokeStyle = woman ? 'rgba(190,70,80,.95)' : 'rgba(150,70,66,.9)'; g.lineWidth = woman ? 5 : 4; g.beginPath(); g.moveTo(380, 210); g.quadraticCurveTo(400, 224, 420, 210); g.stroke();
      if (woman) for (const s of [-1, 1]) { const bl = g.createRadialGradient(400 + s * 42, 190, 2, 400 + s * 42, 190, 20); bl.addColorStop(0, 'rgba(220,100,100,.28)'); bl.addColorStop(1, 'rgba(220,100,100,0)'); g.fillStyle = bl; g.fillRect(400 + s * 42 - 22, 168, 44, 44); }
    }
    return c;
  }

  /* ---------- the man's front view is a real photo supplied and approved by the group (see CREDITS.md) ---------- */
  // crop = [x, y, w, h] in photo pixels; areas = click windows in photo pixels (4:5); skin = a patch of bare forearm to sample
  const MAN = { src: 'assets/body/man-model.webp', crop: [234, 15, 179, 380],
    areas: { neck: [311, 60, 48, 60], shoulder: [259, 68, 64, 80], chest: [302, 85, 80, 100], ribs: [347, 130, 56, 70], upperarm: [276, 112, 40, 52],
      forearm: [238, 104, 48, 62], hand: [226, 86, 34, 36], thigh: [295, 200, 80, 100], calf: [288, 280, 64, 80], ankle: [294, 322, 48, 60] },
    skin: [266, 132, 8, 8] };
  let manImg = null, manTone;
  function manPhoto() {
    if (!manImg) { manImg = new Image(); manImg.onload = () => { manImg.ok = true; manTone = undefined; readyFns.forEach(f => f()); }; manImg.src = MAN.src; }
    return manImg.ok ? manImg : null;
  }
  function photoMode(gender, view) { return gender === 'man' && view === 'front' && !!manPhoto(); }
  function photoMap() { const s = H / MAN.crop[3]; return { s, ox: (W - MAN.crop[2] * s) / 2 }; }
  function manSkin() { // average colour of a bare-skin patch of the model, so zoomed skin matches him
    const img = manPhoto(); if (!img) return null; if (manTone) return manTone;
    const [x, y, w, h] = MAN.skin, c = mk(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, x, y, w, h, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data; let r = 0, gr = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gr += d[i + 1]; b += d[i + 2]; n++; }
    const hex = v => ('0' + Math.round(v / n).toString(16)).slice(-2); manTone = '#' + hex(r) + hex(gr) + hex(b); return manTone;
  }
  function hitAreaAt(gender, view, x, y) { // x, y in stage coordinates (800 x 1000)
    if (photoMode(gender, view)) {
      const { s, ox } = photoMap(), px = (x - ox) / s + MAN.crop[0], py = y / s + MAN.crop[1];
      let best = null, bestA = 1e9; for (const [k, [ax, ay, aw, ah]] of Object.entries(MAN.areas)) if (px >= ax && px <= ax + aw && py >= ay && py <= ay + ah && aw * ah < bestA) { best = k; bestA = aw * ah; }
      return best;
    }
    const sc = H / FIG_H, ox = (W - 800 * sc) / 2; return hitArea(view, (x - ox) / sc, y / sc);
  }
  function drawPhotoFigure(g, hover) {
    const img = manPhoto(), { s, ox } = photoMap(), [cx, cy, cw, ch] = MAN.crop;
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3a3431'); bg.addColorStop(1, '#1d1a18'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(img, cx, cy, cw, ch, ox, 0, cw * s, H); g.restore();
    g.font = '700 26px Heebo, Arial, sans-serif'; g.textAlign = 'center'; g.direction = 'rtl'; g.lineWidth = 3;
    for (const [k, [ax, ay, aw, ah]] of Object.entries(MAN.areas)) {
      const x = ox + (ax - cx) * s, y = (ay - cy) * s, w = aw * s, h = ah * s, on = k === hover;
      g.fillStyle = on ? 'rgba(155,28,36,.30)' : 'rgba(255,255,255,.0)'; g.strokeStyle = on ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.28)';
      g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill(); g.stroke();
      if (on) { g.fillStyle = 'rgba(20,18,16,.82)'; g.fillRect(x + w / 2 - 62, y + h / 2 - 22, 124, 40); g.fillStyle = '#fff'; g.fillText(AREAS[k].label, x + w / 2, y + h / 2 + 8); }
    }
  }
  function man(g) { return g === 'man'; }
  function drawFigure(g, gender, view, toneHex, hover) {
    if (photoMode(gender, view)) { drawPhotoFigure(g, hover); return {}; }
    const layer = drawFigureLayer(gender, view, toneHex), sc = H / FIG_H, ox = (W - 800 * sc) / 2;
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3a3431'); bg.addColorStop(1, '#1d1a18'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.save(); g.translate(ox, 0); g.scale(sc, sc);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; g.drawImage(layer, 0, 0); g.shadowColor = 'transparent'; g.drawImage(layer, 0, 0);
    // clickable windows, drawn lightly so people can see what they can pick
    g.font = '700 34px Heebo, Arial, sans-serif'; g.textAlign = 'center'; g.direction = 'rtl'; g.lineWidth = 3;
    for (const k of areasFor(view)) {
      const [x, y, w, h] = AREAS[k].r, on = k === hover;
      g.fillStyle = on ? 'rgba(155,28,36,.28)' : 'rgba(255,255,255,.015)'; g.strokeStyle = on ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.16)';
      g.beginPath(); g.roundRect(x, y, w, h, 18); g.fill(); g.stroke();
      if (on) { g.fillStyle = 'rgba(20,18,16,.8)'; g.fillRect(x + w / 2 - 80, y + h / 2 - 28, 160, 52); g.fillStyle = '#fff'; g.fillText(AREAS[k].label, x + w / 2, y + h / 2 + 10); }
    }
    g.restore();
    return { sc, ox };
  }

  /* ---------- realistic sketches from public-domain botanical and insect plates (see CREDITS.md) ---------- */
  // crop = [x0, y0, x1, y1] as fractions of the scanned plate. The paper is removed so only the ink stays.
  const PLATES = [
    { id: 'plate-iris', name: 'איריס', src: 'assets/art/iris-redoute.jpg', crop: [.406, .07, .885, .86] },
    { id: 'plate-rose', name: 'ורד', src: 'assets/art/rose-redoute.jpg', crop: [.104, .0616, .9167, .885] },
    { id: 'plate-lily', name: 'שושן', src: 'assets/art/lily-redoute.jpg', crop: [.229, .143, .771, .401] },
    { id: 'plate-moth', name: 'עש', src: 'assets/art/moth-merian.jpg', crop: [.4896, .58, .854, .771] },
    { id: 'plate-iris-bloom', name: 'פריחת איריס', src: 'assets/art/iris-redoute.jpg', crop: [.5, .07, .8125, .30] },
    { id: 'plate-rosebud', name: 'ניצני ורד', src: 'assets/art/rose-redoute.jpg', crop: [.26, .092, .52, .323] },
    { id: 'plate-rose-leaves', name: 'ענף ורד', src: 'assets/art/rose-redoute.jpg', crop: [.3125, .416, .79, .893] },
    { id: 'plate-lily-bloom', name: 'פרח שושן', src: 'assets/art/lily-redoute.jpg', crop: [.42, .24, .62, .38] },
    { id: 'plate-moth-big', name: 'עש גדול', src: 'assets/art/moth-merian.jpg', crop: [.104, .14, .589, .364] },
    { id: 'plate-flowers', name: 'פרחים טרופיים', src: 'assets/art/moth-merian.jpg', crop: [.146, .367, .458, .576] },
    { id: 'plate-jelly-yellow', name: 'מדוזה', src: 'assets/art/jellyfish-haeckel.jpg', crop: [.5625, .434, 1.0, .87] },
    { id: 'plate-jelly-blue', name: 'מדוזה כחולה', src: 'assets/art/jellyfish-haeckel.jpg', crop: [0, 0, .417, .405] },
    { id: 'plate-jelly-disk', name: 'מדוזה מלמטה', src: 'assets/art/jellyfish-haeckel.jpg', crop: [.266, .604, .607, .926] },
    { id: 'plate-bat-wings', name: 'עטלף כנפיים פרושות', src: 'assets/art/bats-haeckel.jpg', crop: [.01, .15, .99, .335] },
    { id: 'plate-bat-ears', name: 'עטלף אוזניים גדולות', src: 'assets/art/bats-haeckel.jpg', crop: [.02, .028, .48, .187] }
  ];
  PLATES.slice().reverse().forEach(p => SK.unshift({ id: p.id, name: p.name, plate: p }));
  const plateImgs = new Map(), readyFns = [];
  function plateImage(src) {
    let e = plateImgs.get(src);
    if (!e) { e = { img: new Image(), ok: false }; e.img.onload = () => { e.ok = true; readyFns.forEach(f => f()); }; e.img.onerror = () => { e.failed = true; }; e.img.src = src; plateImgs.set(src, e); }
    return e.ok ? e.img : null;
  }
  const smooth = t => t * t * (3 - 2 * t);
  function renderPlate(def, style, size) {
    const img = plateImage(def.plate.src);
    if (!img) return mk(size, size);                         // blank until the scan has loaded; app.js redraws on ready
    const [fx0, fy0, fx1, fy1] = def.plate.crop, sx = fx0 * img.width, sy = fy0 * img.height, sw = (fx1 - fx0) * img.width, sh = (fy1 - fy0) * img.height;
    const k = size / Math.max(sw, sh), w = Math.max(2, Math.round(sw * k)), h = Math.max(2, Math.round(sh * k));
    const c = mk(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    const im = g.getImageData(0, 0, w, h), d = im.data, n = w * h;
    const samples = []; for (let i = 0; i < n; i += Math.max(1, (n / 3000) | 0)) samples.push(.299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2]);
    samples.sort((a, b) => a - b); const paper = Math.max(120, samples[Math.floor(samples.length * .9)]);   // the colour of the page
    const lo = style === 'fineline' || style === 'minimal' ? .17 : .08;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, r = d[i], gr = d[i + 1], b = d[i + 2];
      const lum = .299 * r + .587 * gr + .114 * b, mn = Math.min(r, gr, b);
      const dark = 1 - (.45 * lum + .55 * mn) / paper;                 // 0 on blank paper, 1 for solid ink
      let a = Math.min(1, Math.max(0, (dark - lo) / .6)); a = Math.pow(a, .85);
      if (style === 'blackwork') a = Math.min(1, Math.max(0, (a - .15) * 2.4));
      else if (style === 'minimal') a = a > .38 ? 1 : 0;
      else if (style === 'fineline') a *= .85;
      const e = Math.min(x, w - 1 - x, y, h - 1 - y) / (Math.min(w, h) * .09);   // soft edge so the crop never shows a hard line
      a *= smooth(Math.min(1, e));
      if (style === 'color') { d[i] = Math.max(0, r * .85); d[i + 1] = Math.max(0, gr * .85); d[i + 2] = Math.max(0, b * .85); }
      else { d[i] = 22; d[i + 1] = 24; d[i + 2] = 32; }
      d[i + 3] = Math.round(a * 255);
    }
    g.putImageData(im, 0, 0); return c;
  }

  window.TatooaArt = { BODIES, SKETCHES: SK, drawBody, renderSketch, drawFigure, hitArea, AREAS, areasFor, onReady: fn => readyFns.push(fn), hitAreaAt, manSkin, photoMode, W, H };
})();
