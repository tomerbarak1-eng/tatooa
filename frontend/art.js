/* TATOOA artwork: real body photos and real historical artworks (no drawn figures), plus line designs drawn in code (small symbols, mandalas, fine plants and sky).
   Sources and licences are listed in CREDITS.md and on the #/credits screen.
   Exposes window.TatooaArt: body shots (BODIES), the whole-body map (drawMap/hitMap), sketches and their categories. */
(() => {
  'use strict';
  const W = 800, H = 1000;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const imgs = new Map(), readyFns = [];
  function loadImage(src) { // returns the image once loaded, otherwise null; listeners are told when it arrives
    let e = imgs.get(src);
    if (!e) { e = { img: new Image(), ok: false }; e.img.onload = () => { e.ok = true; readyFns.forEach(f => f()); }; e.img.src = src; imgs.set(src, e); }
    return e.ok ? e.img : null;
  }
  // A 4:5 window of height h (fraction of the photo) centred on the point [px, py], kept inside the photo.
  function windowAt(img, px, py, h) {
    let hh = h * img.height, ww = hh * W / H;
    if (ww > img.width) { ww = img.width; hh = ww * H / W; }
    if (hh > img.height) { hh = img.height; ww = hh * W / H; }
    return [clamp(px * img.width - ww / 2, 0, img.width - ww), clamp(py * img.height - hh / 2, 0, img.height - hh), ww, hh];
  }

  /* ---------- body areas ---------- */
  // cm = roughly how many centimetres a close-up window is wide (size and price estimate); scale = starting tattoo width.
  const AREAS = {
    neck: { label: 'צוואר', cm: 22, scale: .24 }, shoulder: { label: 'כתף', cm: 28, scale: .34 }, chest: { label: 'חזה', cm: 34, scale: .3 },
    ribs: { label: 'צלעות', cm: 28, scale: .28 }, back: { label: 'גב', cm: 44, scale: .42 }, upperarm: { label: 'זרוע', cm: 28, scale: .26 },
    forearm: { label: 'אמה', cm: 20, scale: .24 }, wrist: { label: 'שורש כף היד', cm: 14, scale: .24 }, hand: { label: 'גב כף היד', cm: 18, scale: .2 },
    thigh: { label: 'ירך', cm: 26, scale: .24 }, calf: { label: 'שוק', cm: 20, scale: .22 }, ankle: { label: 'קרסול', cm: 16, scale: .18 }
  };
  const BODIES = {};
  function add(key, g, area, more) { BODIES[key] = Object.assign({ g, area, placement: area === 'backW' ? 'back' : area, label: AREAS[area].label, cm: AREAS[area].cm }, more); }

  // Hand-framed shots: [key, gender, area, file, box = [x, y, width] in pixels, spot = [x, y, scale] in the window]
  [['forearm', 'woman', 'forearm', 'forearm-elbow', [0, 0, 900], [.5, .42, .28]], ['forearm-upper', 'woman', 'upperarm', 'forearm-elbow', [480, 480, 720], [.55, .7, .26]],
    ['calf', 'woman', 'calf', 'feet', [382, 0, 656], [.43, .52, .26]],
    ['ankle', 'woman', 'ankle', 'legs', [230, 1000, 560], [.43, .45, .16]]
  ].forEach(([key, g, area, file, box, spot]) => add(key, g, area, { src: 'assets/photos/' + file + '.jpg', box, spot }));

  // Library shots: "photo area x y h" = a window of height h centred on the skin point (x, y), all as fractions of the photo.
  const SHOTS = {
    man: `B90 back .52 .45 .75|B93 thigh .5 .31 .5|B79 forearm .65 .47 .17|B1 upperarm .635 .375 .2|B95 upperarm .4 .45 .5|B96 upperarm .72 .43 .42|B1 ankle .45 .82 .2|B3 back .49 .42 .24
      |B5 back .5 .55 .55|B5 shoulder .7 .38 .35|B6 back .5 .75 .5|B6 neck .5 .66 .35|B6 shoulder .68 .75 .45
      |B11 shoulder .78 .33 .32|B12 chest .5 .65 .9|B97 chest .54 .74 .31|B12 neck .5 .19 .5|B12 shoulder .82 .45 .75
      |B14 forearm .345 .77 .22|B15 shoulder .5 .6 .38
      |B98 forearm .4 .55 .48|B19 hand .52 .43 .55|B19 wrist .25 .8 .4|B21 hand .52 .49 .5|B21 wrist .42 .63 .35|B22 hand .55 .5 .9
      |B25 calf .47 .42 .3|B26 calf .45 .66 .25|B26 ankle .45 .78 .2|B29 thigh .435 .68 .3|B94 thigh .67 .58 .6|B29 calf .55 .62 .6|B30 calf .55 .45 .7
      |B34 ankle .55 .6 .35`,
    woman: `B84 back .5 .5 .6|B91 thigh .66 .42 .7|B81 forearm .588 .505 .12|B81 thigh .41 .64 .15|B81 calf .395 .75 .17|B89 ankle .42 .5 .7|B37 upperarm .28 .35 .24|B85 upperarm .66 .6 .75|B40 calf .56 .745 .2
      |B41 calf .42 .82 .24|B41 thigh .42 .7 .22|B46 back .5 .68 .4|B46 shoulder .68 .62 .3|B46 neck .5 .45 .28
      |B49 back .55 .68 .34
      |B53 back .48 .78 .4|B53 shoulder .25 .72 .3|B54 neck .47 .45 .4|B55 shoulder .3 .42 .34|B99 back .5 .54 .5
      |B57 chest .3 .65 .7|B57 shoulder .55 .65 .6|B58 neck .55 .65 .35|B59 neck .45 .38 .3|B59 chest .45 .62 .4|B60 chest .52 .62 .36|B60 neck .45 .4 .26|B83 chest .77 .6 .62
      |B63 upperarm .78 .3 .3|B86 hand .49 .545 .5|B65 wrist .42 .82 .35|B66 wrist .55 .78 .6|B87 hand .77 .6 .6|B67 forearm .8 .66 .3
      |B68 forearm .82 .38 .7|B88 hand .22 .535 .5|B69 calf .55 .6 .3|B69 ankle .62 .33 .28|B71 calf .5 .62 .7|B71 thigh .2 .65 .7|B73 thigh .36 .62 .28|B74 thigh .38 .48 .26
      |B75 thigh .38 .48 .26|B75 calf .4 .7 .24|B92 thigh .31 .42 .3`
  };
  for (const [g, list] of Object.entries(SHOTS)) for (const item of list.split('|')) {
    const [photo, area, x, y, h] = item.trim().split(/\s+/);
    add(photo + '-' + area, g, area, { src: 'assets/lib/body/' + photo + '.jpg', at: [+x, +y, +h] });
  }
  const shotsFor = (g, area) => Object.keys(BODIES).filter(k => BODIES[k].g === g && BODIES[k].area === area);
  const boxOf = (def, img) => def.box ? [def.box[0], def.box[1], def.box[2], def.box[2] * H / W] : windowAt(img, ...def.at);
  function spotOf(key) { // where the tattoo starts inside the window, and how wide
    const def = BODIES[key];
    if (def.spot) return def.spot;
    const img = loadImage(def.src), scale = AREAS[def.area].scale;
    if (!img) return [.5, .5, scale];
    const [x, y, w, h] = windowAt(img, ...def.at);
    return [clamp((def.at[0] * img.width - x) / w, .05, .95), clamp((def.at[1] * img.height - y) / h, .05, .95), scale];
  }
  function drawBody(g, key, w = W, h = H) {
    const def = BODIES[key], img = loadImage(def.src);
    g.fillStyle = '#e9e5df'; g.fillRect(0, 0, w, h);
    if (img) { const [sx, sy, sw, sh] = boxOf(def, img); g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h); }
  }

  /* ---------- whole-body map: click an area to zoom in ---------- */
  const lib = n => 'assets/lib/body/' + n + '.jpg';
  // Both front windows start at the nose line and are centred on the body, so the man and the woman match and no eyes show.
  const MAPS = {
    man: {
      // Everyday clothes (B79), so the first screen is not revealing; the close-ups behind the spots still show bare skin only.
      front: { src: lib('B79'), at: [.535, .5605, .669], spots: { neck: [.53, .275], shoulder: [.63, .315], chest: [.53, .37], ribs: [.46, .455], upperarm: [.655, .43], forearm: [.655, .5], wrist: [.42, .518], hand: [.43, .57], thigh: [.6, .655], calf: [.46, .72], ankle: [.63, .765] } },
      // B80 is clothed too and cut off at the thigh, so this view has no calf or ankle spot; the back close-ups still show bare skin only.
      back: { src: lib('B80'), at: [.5, .52, .78], spots: { neck: [.49, .278], shoulder: [.37, .33], back: [.5, .43], upperarm: [.3, .47], forearm: [.692, .489], hand: [.628, .52], thigh: [.44, .8] } }
    },
    woman: {
      // B82 stands in a cap, tank top and shorts; the close-ups behind the spots come from other library photos.
      front: { src: lib('B82'), at: [.512, .5565, .865], spots: { neck: [.5, .18], shoulder: [.589, .23], chest: [.476, .246], ribs: [.418, .33], upperarm: [.626, .292], forearm: [.623, .347], wrist: [.358, .443], hand: [.359, .5], thigh: [.435, .648], calf: [.531, .719], ankle: [.486, .833] } },
      back: { src: lib('B44'), at: [.5, .5, 1], spots: { neck: [.5, .23], shoulder: [.35, .3], back: [.5, .37], upperarm: [.26, .37], forearm: [.28, .45], hand: [.38, .49], thigh: [.43, .76], calf: [.43, .875] } }
    }
  };
  function mapPoints(gender, view) { // hotspot positions in stage pixels, once the photo is loaded
    const m = MAPS[gender][view], img = loadImage(m.src);
    if (!img) return null;
    const box = windowAt(img, ...m.at), [sx, sy, sw, sh] = box;
    // only areas that still have a photo to open (a removed photo can leave an area empty)
    return { img, box, points: Object.entries(m.spots).filter(([area]) => shotsFor(gender, area).length).map(([area, [x, y]]) => ({ area, x: (x * img.width - sx) / sw * W, y: (y * img.height - sy) / sh * H })) };
  }
  function drawMap(g, gender, view, hover, labels = true) {
    g.fillStyle = '#e9e5df'; g.fillRect(0, 0, W, H);
    const m = mapPoints(gender, view);
    if (!m) return;
    g.drawImage(m.img, ...m.box, 0, 0, W, H);
    if (!labels) return;
    g.save(); g.font = '600 24px Heebo, Arial, sans-serif'; g.direction = document.documentElement.dir || 'rtl'; g.textBaseline = 'middle'; g.textAlign = 'center';
    for (const p of m.points) {
      const on = p.area === hover, text = window.TatooaI18n ? TatooaI18n.t(AREAS[p.area].label) : AREAS[p.area].label, tw = g.measureText(text).width + 26, left = p.x < W * .49 || p.area === 'neck';
      const bx = clamp(left ? p.x - 90 - tw : p.x + 90, 8, W - tw - 8);
      g.strokeStyle = on ? '#9b1c24' : 'rgba(29,26,24,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(left ? bx + tw : bx, p.y); g.stroke();
      g.fillStyle = on ? '#9b1c24' : '#fff'; g.strokeStyle = '#9b1c24'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, on ? 14 : 10, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = on ? '#9b1c24' : 'rgba(29,26,24,.82)'; g.beginPath(); g.roundRect(bx, p.y - 19, tw, 38, 19); g.fill();
      g.fillStyle = '#fff'; g.fillText(text, bx + tw / 2, p.y + 1);
    }
    g.restore();
  }
  function hitMap(gender, view, x, y) {
    const m = mapPoints(gender, view);
    if (!m) return null;
    let best = null, bestD = 60;
    for (const p of m.points) {
      let d = Math.hypot(x - p.x, y - p.y);
      const left = p.x < W * .49 || p.area === 'neck';
      if (Math.abs(y - p.y) < 20 && (left ? x < p.x - 80 && x > p.x - 260 : x > p.x + 80 && x < p.x + 260)) d = 0;   // the label itself
      if (d < bestD) { bestD = d; best = p.area; }
    }
    return best;
  }
  const mapAreas = (gender, view) => Object.keys(MAPS[gender][view].spots).filter(area => shotsFor(gender, area).length);

  /* ---------- sketches: line designs drawn in code (the lists are below) ---------- */
  const CATEGORIES = { mini: 'סמלים קטנים', plants: 'צומח', animals: 'חיות', birds: 'ציפורים', sea: 'ים', insects: 'חרקים', figures: 'דמויות', tools: 'כלים', sky: 'שמיים ונוף', symbols: 'סמלים' };
  const SKETCHES = [];   // filled at the end of the file from the design lists
  const inCategory = (def, cat) => def.cat === cat;

  /* ---------- line designs: small symbols, mandalas, fine plants and sky ----------
     Drawn here in code on a 100 x 100 box (no source image, so nothing to credit): thin, crisp lines with sharp corners.
     A design is a list of parts [path, mode, options]. Modes: s = line, d = solid dot,
     f = closed shape that hides whatever was drawn before it, so layers read cleanly (draw from the outside in).
     Options: c = tint in the colour style, b = solid black in blackwork, h = dot shading in realism, w = line width factor,
     n and a = n copies turned by a degrees around the centre, r = first angle, m = also the mirror image, t = matrix from at(). */
  const f2 = v => +v.toFixed(2);
  const rad = a => a * Math.PI / 180;
  const pol = (r, a, cx = 50, cy = 50) => [f2(cx + r * Math.sin(rad(a))), f2(cy - r * Math.cos(rad(a)))];   // a = 0 points up
  const ring = (cx, cy, r) => `M${f2(cx + r)} ${f2(cy)}A${r} ${r} 0 1 0 ${f2(cx - r)} ${f2(cy)}A${r} ${r} 0 1 0 ${f2(cx + r)} ${f2(cy)}Z`;
  const star = (n, R, r, a0 = 0) => { let d = ''; for (let i = 0; i < n * 2; i++) d += (i ? 'L' : 'M') + pol(i % 2 ? r : R, a0 + i * 180 / n).join(' '); return d + 'Z'; };
  const chord = (n, k, r, a0 = 0) => { let d = ''; for (let i = 0; i < n; i++) d += 'M' + pol(r, a0 + i * 360 / n).join(' ') + 'L' + pol(r, a0 + (i + k) * 360 / n).join(' '); return d; };   // straight threads between points of a circle
  const petal = (r0, r1, w, tip = .3) => { const b = 50 - r0, t = 50 - r1, h = r1 - r0; return `M50 ${f2(b)}C${f2(50 - w * 1.5)} ${f2(b - h * .28)} ${f2(50 - w * tip)} ${f2(t + h * .3)} 50 ${f2(t)}C${f2(50 + w * tip)} ${f2(t + h * .3)} ${f2(50 + w * 1.5)} ${f2(b - h * .28)} 50 ${f2(b)}Z`; };
  const kite = (r0, r1, w, at = .35) => `M50 ${f2(50 - r0)}L${f2(50 - w)} ${f2(50 - r0 - (r1 - r0) * at)}L50 ${f2(50 - r1)}L${f2(50 + w)} ${f2(50 - r0 - (r1 - r0) * at)}Z`;
  const arch = (n, r, up) => { const [x1, y1] = pol(r, -180 / n), [x2, y2] = pol(r, 180 / n); return `M${x1} ${y1}Q${f2(x1 + (50 - x1) * .25)} ${f2(50 - r - up * .75)} 50 ${f2(50 - r - up)}Q${f2(x2 + (50 - x2) * .25)} ${f2(50 - r - up * .75)} ${x2} ${y2}`; };
  const ray = (r0, r1) => `M50 ${f2(50 - r0)}V${f2(50 - r1)}`;
  const leaf = (x, y, a, len, w) => { const [tx, ty] = pol(len, a, x, y), p = (k, s) => { const [mx, my] = pol(len * k, a, x, y), [ox, oy] = pol(w * s, a + 90, 0, 0); return f2(mx + ox) + ' ' + f2(my + oy); };
    return `M${f2(x)} ${f2(y)}C${p(.25, 1)} ${p(.65, .9)} ${tx} ${ty}C${p(.65, -.9)} ${p(.25, -1)} ${f2(x)} ${f2(y)}Z`; };
  const vein = (x, y, a, len) => `M${f2(x)} ${f2(y)}L${pol(len, a, x, y).join(' ')}`;
  const sparkle = (cx, cy, r, q = .07, sx = 1) => { const p = (x, y) => f2(cx + x * r * sx) + ' ' + f2(cy + y * r); return `M${p(0, -1)}Q${p(q, -q)} ${p(1, 0)}Q${p(q, q)} ${p(0, 1)}Q${p(-q, q)} ${p(-1, 0)}Q${p(-q, -q)} ${p(0, -1)}Z`; };
  const bez = (p, t) => { const u = 1 - t, q = i => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i], d = i => 3 * u * u * (p[1][i] - p[0][i]) + 6 * u * t * (p[2][i] - p[1][i]) + 3 * t * t * (p[3][i] - p[2][i]); return [q(0), q(1), Math.atan2(d(0), -d(1)) * 180 / Math.PI]; };
  const curve = p => `M${p[0].join(' ')}C${p[1].join(' ')} ${p[2].join(' ')} ${p[3].join(' ')}`;
  // at(parts, x, y, size, turn, squash): the same drawing, smaller or turned, centred on x, y
  const at = (parts, x, y, s = 1, turn = 0, sy = 1) => parts.map(([d, m, o = {}]) => [d, m, { ...o, t: [...(o.t || []), [x, y, s, turn, sy]] }]);
  // a stem with pairs of leaves that get smaller towards the tip
  function sprig(p, n, len, w, { from = .2, open = 52, tip = true, alt = false, c = '#5b7f5a', v = true, b = 1 } = {}) {
    const out = [[curve(p), 's', { w: .9 }]];
    for (let i = 0; i < n; i++) {
      const t = from + (1 - from) * i / n, [x, y, a] = bez(p, t), k = 1 - .5 * t;
      for (const s of alt ? [i % 2 ? 1 : -1] : [-1, 1]) {
        out.push([leaf(x, y, a + s * open, len * k, w * k), 'f', { c, b, h: 1 }]);
        if (v) out.push([vein(x, y, a + s * open, len * k * .7), 's', { w: .55 }]);
      }
    }
    if (tip) { const [x, y, a] = bez(p, 1); out.push([leaf(x, y, a, len * .55, w * .5), 'f', { c, b, h: 1 }]); }
    return out;
  }
  const dots = (n, r, s, o = {}) => [ring(50, 50 - r, s), 'd', { n, a: 360 / n, ...o }];
  const around = (n, d, m, o = {}) => [d, m, { n, a: 360 / n, ...o }];

  const RED = '#c8324a', ROSE = '#e58aa0', GOLD = '#d9a036', BLUE = '#4d7ea8', SKY = '#9cc3dc', PLUM = '#7a5aa6', LILAC = '#b9a2d8', GREEN = '#5b7f5a', TEAL = '#3f8f8b';
  const HEART = 'M50 86C24 66 12 50 12 34C12 21 21 13 31 13C40 13 47 19 50 28C53 19 60 13 69 13C79 13 88 21 88 34C88 50 76 66 50 86Z';
  const CRESCENT = 'M62 8A43 43 0 1 0 62 92A50 50 0 0 1 62 8Z';
  const LOTUS = [
    ['M50 72C34 74 14 66 4 46C20 44 38 54 50 72Z', 'f', { m: 1, c: ROSE, h: 1 }], ['M50 72C32 66 18 48 18 28C34 34 48 52 50 72Z', 'f', { m: 1, c: ROSE, b: 1, h: 1 }],
    ['M50 72C38 58 34 38 50 14C66 38 62 58 50 72Z', 'f', { c: '#f0b3c1', h: 1 }], ['M50 72C45 58 45 44 50 32C55 44 55 58 50 72Z', 's', { w: .6 }]];
  const DAISY = [around(14, petal(9, 44, 5.2, .9), 'f', { c: '#fbf3e4', h: 1 }), around(14, ray(14, 30), 's', { w: .5 }), [ring(50, 50, 10), 'f', { c: GOLD, b: 1, h: 1 }], dots(8, 6, .9), dots(1, 0, 1)];

  const MINI = [
    ['heart', 'לב', [[HEART, 'f', { c: RED, b: 1, h: 1 }]]],
    ['heart-line', 'לב בקו אחד', [['M4 70C22 74 40 64 50 50C62 34 72 18 60 14C52 12 49 22 50 28C49 20 42 12 34 18C24 26 40 48 52 60C64 72 82 74 96 66', 's']]],
    ['heart-broken', 'לב שבור', [[HEART, 'f', { c: RED, b: 1, h: 1 }], ['M50 28L43 39L56 49L45 60L53 70L50 86', 's', { w: .9, cut: 1 }]]],
    ['hearts-two', 'שני לבבות', [...at([[HEART, 'f', { c: ROSE, h: 1 }]], 64, 40, .62, 14), ...at([[HEART, 'f', { c: RED, b: 1, h: 1 }]], 36, 60, .62, -14)]],
    ['heartbeat', 'דופק', [['M2 54H26L32 44L38 54H44L50 20L58 82L64 54H70', 's'], ...at([[HEART, 'f', { c: RED, b: 1 }]], 84, 54, .28)]],
    ['star', 'כוכב', [[star(5, 46, 18), 'f', { c: GOLD, b: 1, h: 1 }]]],
    ['star-north', 'כוכב הצפון', [around(4, ray(6, 26), 's', { r: 45, w: .7 }), [sparkle(50, 50, 48, .06, .62), 'f', { c: GOLD, b: 1 }], ['M50 2V98M20 50H80', 's', { w: .5 }]]],
    ['sparkle', 'ניצוץ', [[sparkle(50, 50, 46), 'f', { c: GOLD, b: 1 }]]],
    ['sparkles', 'ניצוצות', [[sparkle(40, 56, 34), 'f', { c: GOLD, b: 1 }], [sparkle(78, 24, 16), 'f', { c: GOLD, b: 1 }], [sparkle(80, 76, 9), 'f', { c: GOLD, b: 1 }], [ring(62, 14, 1.2), 'd'], [ring(92, 48, 1.2), 'd']]],
    ['constellation', 'קבוצת כוכבים', [['M10 72L30 50L48 58L66 34L90 22M66 34L78 62', 's', { w: .6 }], ...[[10, 72, 5], [30, 50, 7], [48, 58, 4], [66, 34, 8], [90, 22, 6], [78, 62, 5]].map(([x, y, r]) => [sparkle(x, y, r, .12), 'f', { c: GOLD, b: 1 }])]],
    ['moon', 'ירח', [...at([[CRESCENT, 'f', { c: LILAC, b: 1, h: 1 }]], 56, 50, 1, -24)]],
    ['moon-star', 'ירח וכוכב', [...at([[CRESCENT, 'f', { c: LILAC, b: 1, h: 1 }]], 48, 50, .92, -20), [sparkle(66, 44, 15, .07, .7), 'f', { c: GOLD, b: 1 }], [ring(82, 24, 1.2), 'd'], [ring(84, 62, 1), 'd']]],
    ['sun', 'שמש', [around(16, kite(24, 46, 2.2, .2), 'f', { c: GOLD, b: 1 }), around(16, ray(24, 34), 's', { r: 11.25, w: .6 }), [ring(50, 50, 20), 'f', { c: '#f0c56b', h: 1 }], [ring(50, 50, 15), 's', { w: .5 }]]],
    ['planet', 'כוכב לכת', [[ring(50, 50, 24), 'f', { c: LILAC, h: 1 }], ['M27 42Q50 50 73 41M28 60Q50 68 71 60', 's', { w: .5 }], ['M29 62C10 74 2 82 6 86C12 92 44 76 66 58C88 40 98 22 94 16C91 12 80 17 70 25', 's'], [sparkle(20, 24, 7, .1), 'f', { c: GOLD, b: 1 }], [ring(84, 74, 1.2), 'd']]],
    ['cloud', 'ענן', [['M24 74C8 74 6 54 22 52C20 34 42 28 50 42C58 28 80 34 78 50C94 50 94 74 78 74Z', 'f', { c: SKY, h: 1 }], ['M40 56C40 48 50 44 57 50', 's', { w: .6 }]]],
    ['drop', 'טיפה', [['M50 6C46 24 24 46 24 66C24 82 36 93 50 93C64 93 76 82 76 66C76 46 54 24 50 6Z', 'f', { c: SKY, b: 1, h: 1 }], ['M34 66C34 76 40 83 48 84', 's', { w: .6, cut: 1 }]]],
    ['wave', 'גל', [['M4 74C26 74 30 30 58 30C76 30 84 46 76 56C70 64 58 60 60 51', 's'], ['M20 74C38 74 40 44 58 41C68 40 73 48 69 53M36 74C48 74 48 58 55 55', 's', { w: .6 }], ['M4 74H96M20 82H84M36 89H70', 's', { w: .7 }]]],
    ['mountain', 'הרים', [['M4 80L34 30L48 52L62 20L96 80Z', 'f', { c: SKY, h: 1 }], ['M27 42L33 48L37 43L42 47M53 38L59 45L65 38L72 44', 's', { w: .6 }], ['M4 86H96', 's', { w: .6 }]]],
    ['flame', 'להבה', [['M52 4C56 28 80 42 80 66C80 84 66 95 50 95C34 95 20 84 20 66C20 52 30 44 34 32C38 40 42 43 46 42C52 32 48 18 52 4Z', 'f', { c: '#e0663c', b: 1, h: 1 }], ['M50 88C40 88 35 80 37 71C39 63 47 60 49 50C56 58 64 66 63 76C62 84 57 88 50 88Z', 'f', { c: GOLD }]]],
    ['leaf', 'עלה', [[leaf(50, 88, 0, 80, 26), 'f', { c: GREEN, b: 1, h: 1 }], ['M50 96V20M50 74L36 60M50 74L64 60M50 58L37 45M50 58L63 45M50 42L41 32M50 42L59 32', 's', { w: .6, cut: 1 }]]],
    ['sprig', 'ענף קטן', sprig([[36, 96], [42, 70], [44, 40], [60, 10]], 6, 22, 5)],
    ['flower', 'פרח', DAISY],
    ['tulip', 'צבעוני', [['M50 46V96', 's'], [leaf(50, 92, -26, 40, 7), 'f', { c: GREEN, b: 1, h: 1 }], [leaf(50, 88, 24, 32, 6), 'f', { c: GREEN, b: 1, h: 1 }], ['M34 10C28 26 30 46 50 48C70 46 72 26 66 10L57 20L50 6L43 20Z', 'f', { c: ROSE, h: 1 }], ['M43 20C40 32 44 42 50 48C56 42 60 32 57 20', 's', { w: .6 }]]],
    ['lotus', 'לוטוס', at(LOTUS, 50, 58, 1)],
    ['butterfly', 'פרפר', [['M49 46C44 22 22 8 6 12C6 34 22 52 49 52Z', 'f', { m: 1, c: BLUE, b: 1, h: 1 }], ['M49 52C32 52 18 62 22 80C34 88 48 72 49 56Z', 'f', { m: 1, c: SKY, h: 1 }], ['M48 48C40 34 28 22 14 18M48 50C36 44 24 36 14 32M48 56C40 62 34 68 30 76', 's', { m: 1, w: .5, cut: 1 }], ['M50 34C52 40 52 66 50 78C48 66 48 40 50 34Z', 'd'], ['M49.5 36C47 26 43 20 37 17', 's', { m: 1, w: .6 }]]],
    ['bee', 'דבורה', [['M47 42C36 20 14 18 10 28C8 40 28 48 47 46Z', 'f', { m: 1, c: SKY, h: 1 }], ['M46 41C34 30 24 26 16 28', 's', { m: 1, w: .5 }], ['M50 36C60 40 62 62 50 84C38 62 40 40 50 36Z', 'f', { c: GOLD }], ['M42.4 48Q50 52 57.6 48M41.8 56Q50 60 58.2 56M43 64Q50 68 57 64M45.6 72Q50 75 54.4 72', 's', { w: 2 }], [ring(50, 31, 5), 'd'], ['M48 27C46 21 43 18 39 17', 's', { m: 1, w: .6 }]]],
    ['birds', 'ציפורים', [['M8 46C18 34 28 36 34 46C40 34 52 32 62 40C50 40 42 44 34 54C28 46 18 44 8 46Z', 'd'], ['M54 22C60 15 66 16 70 22C74 15 81 14 87 19C80 19 75 21 70 27C66 22 60 21 54 22Z', 'd'], ['M62 70C67 64 72 65 75 70C78 64 84 63 89 67C83 67 79 69 75 74C72 70 67 69 62 70Z', 'd']]],
    ['feather', 'נוצה', [['M22 92C26 60 38 28 76 6C80 38 62 66 30 80Z', 'f', { c: TEAL, b: 1, h: 1 }], ['M18 98C30 66 48 38 76 6', 's', { cut: 1 }], ['M33 70L31 56M40 58L39 42M48 47L50 30M57 35L62 18M33 70L47 69M40 58L58 56M48 47L68 42M57 35L75 27', 's', { w: .5, cut: 1 }]]],
    ['paw', 'כפה', [[ring(19, 46, 8), 'f', { c: '#b98a62', b: 1, h: 1 }], [ring(38, 25, 9), 'f', { c: '#b98a62', b: 1, h: 1 }], [ring(62, 25, 9), 'f', { c: '#b98a62', b: 1, h: 1 }], [ring(81, 46, 8), 'f', { c: '#b98a62', b: 1, h: 1 }], ['M50 46C36 46 24 62 24 74C24 86 38 86 50 80C62 86 76 86 76 74C76 62 64 46 50 46Z', 'f', { c: '#b98a62', b: 1, h: 1 }]]],
    ['crown', 'כתר', [['M12 78L6 32L30 54L50 18L70 54L94 32L88 78Z', 'f', { c: GOLD, h: 1 }], ['M12 78H88V86H12Z', 'f', { c: GOLD, b: 1 }], [ring(6, 28, 3), 'f', { c: RED, b: 1 }], [ring(50, 13, 3.4), 'f', { c: RED, b: 1 }], [ring(94, 28, 3), 'f', { c: RED, b: 1 }]]],
    ['gem', 'יהלום', [['M26 18H74L96 42L50 92L4 42Z', 'f', { c: SKY, h: 1 }], ['M4 42H96M26 18L34 42L50 18L66 42L74 18M34 42L50 92L66 42', 's', { w: .7 }]]],
    ['key', 'מפתח', [['M50 40V94M50 92H63V86H50M50 80H59V74H50', 's'], ['M50 42C34 34 26 24 32 14C38 6 47 10 50 18C53 10 62 6 68 14C74 24 66 34 50 42Z', 'f', { c: GOLD, b: 1, h: 1 }], ['M46 47H54M46 51H54', 's', { w: .7 }]]],
    ['eye', 'עין', [around(9, ray(34, 42), 's', { r: -56, a: 14, w: .6 }), ['M4 54Q50 14 96 54Q50 90 4 54Z', 'f', { c: '#f4f1ea' }], [ring(50, 53, 17), 'f', { c: BLUE, h: 1 }], [ring(50, 53, 7), 'd'], [sparkle(56, 46, 4, .2), 'f', { c: '#ffffff' }]]],
    ['arrow', 'חץ', [['M12 88L84 16', 's'], ['M92 8L70 18L82 30Z', 'f', { c: PLUM, b: 1 }], ['M12 88L6 76L20 62L24 76ZM12 88L24 94L38 80L24 76Z', 'f', { c: PLUM, h: 1 }], ['M24 76L12 88', 's']]],
    ['arrows-crossed', 'חצים מוצלבים', [['M16 84L80 20M84 84L20 20', 's'], ['M88 12L68 20L80 32Z', 'f', { b: 1, c: RED, m: 1 }], ['M12 88L10 76L24 66L25 75L34 76L24 90Z', 'f', { m: 1, c: ROSE, h: 1 }]]],
    ['compass', 'מצפן', [[ring(50, 50, 44), 's'], [ring(50, 50, 40), 's', { w: .5 }], around(24, ray(40, 44), 's', { w: .5 }), around(4, kite(6, 30, 4, .2), 'f', { r: 45, c: SKY }), around(4, kite(0, 38, 6, .2), 'f', { c: BLUE, b: 1, h: 1 }), [ring(50, 50, 2.4), 'd']]],
    ['anchor', 'עוגן', [[ring(50, 14, 7), 's'], ['M50 21V92M34 32H66', 's'], ['M10 58C14 80 32 91 50 93C68 91 86 80 90 58C80 74 66 82 50 83C34 82 20 74 10 58Z', 'f', { c: BLUE, b: 1, h: 1 }], ['M10 58L4 70M10 58L20 66', 's', { m: 1, w: .8 }]]],
    ['plane', 'מטוס נייר', [['M94 10L6 44L38 56Z', 'f', { c: '#f4f1ea' }], ['M94 10L38 56L50 86Z', 'f', { c: SKY, b: 1, h: 1 }], ['M38 56L36 82L46 72', 's', { w: .8 }], ['M28 74C20 84 12 84 6 92', 's', { w: .6 }]]],
    ['infinity', 'אינסוף', [['M50 50C62 28 94 28 94 50C94 72 62 72 50 50C38 28 6 28 6 50C6 72 38 72 50 50Z', 's']]],
    ['infinity-heart', 'אינסוף ולב', [['M50 54C62 32 94 32 94 54C94 74 64 74 50 54C36 34 6 34 6 54C6 72 32 74 46 58', 's'], ...at([[HEART, 'f', { c: RED, b: 1 }]], 50, 26, .24)]],
    ['note', 'תו מוזיקלי', [['M34 78V18L78 10V68', 's'], ['M34 26L78 18', 's', { w: 1.6 }], ['M34 78C34 86 14 90 14 81C14 74 30 70 34 78ZM78 68C78 76 58 80 58 71C58 64 74 60 78 68Z', 'd']]],
    ['lightning', 'ברק', [['M60 4L22 54H46L38 96L78 40H54Z', 'f', { c: GOLD, b: 1, h: 1 }]]],
    ['snowflake', 'פתית שלג', [around(6, ray(0, 46), 's'), around(6, 'M50 16L42 8M50 16L58 8M50 26L39 16M50 26L61 16M50 36L43 30M50 36L57 30', 's', { w: .7 }), [star(6, 8, 4), 'f', { c: SKY, b: 1 }]]],
    ['triangles', 'משולשים', [['M36 16L68 76H4Z', 'f', { c: LILAC, h: 1 }], ['M64 16L96 76H32Z', 's'], ['M50 44L67 76H33Z', 's', { w: .6 }], [ring(50, 88, 1.4), 'd'], [ring(50, 8, 1.4), 'd']]],
    ['semicolon', 'נקודה־פסיק', [...at([[HEART, 'f', { c: RED, b: 1 }]], 50, 28, .3), ['M56 60C62 72 56 86 42 92C50 84 50 78 46 72C40 64 52 52 56 60Z', 'd']]],
    ['cherries', 'דובדבנים', [['M30 62C34 40 48 22 70 10C68 32 70 46 72 58', 's'], [leaf(70, 10, -70, 34, 8), 'f', { c: GREEN, b: 1, h: 1 }], [ring(28, 76, 15), 'f', { c: RED, b: 1, h: 1 }], [ring(73, 73, 15), 'f', { c: RED, b: 1, h: 1 }], ['M20 72C21 68 24 66 27 66M65 69C66 65 69 63 72 63', 's', { w: .6, cut: 1 }]]]
  ];

  const MANDALAS = [
    ['mandala-lotus', 'מנדלת לוטוס', [dots(24, 47.5, .7), around(12, petal(22, 45, 7, .5), 'f', { r: 15, c: LILAC, h: 1 }), around(12, petal(18, 41, 6.4, .5), 'f', { c: PLUM, b: 1, h: 1 }), around(12, petal(20, 33, 2.4, .5), 's', { w: .55, cut: 1 }), [ring(50, 50, 21), 'f', { c: '#f4edf9' }], [ring(50, 50, 19), 's', { w: .5 }], around(12, petal(7, 18, 3, .5), 'f', { c: LILAC, h: 1 }), [ring(50, 50, 7), 'f', { c: GOLD }], around(8, petal(1, 6, 1.6), 's', { w: .5 }), dots(1, 0, .9)]],
    ['mandala-star', 'מנדלת כוכב', [around(16, ray(40, 47), 's', { w: .6 }), dots(16, 48, .7, { r: 11.25 }), around(8, kite(20, 46, 6.5, .42), 'f', { r: 22.5, c: SKY, h: 1 }), around(8, kite(14, 40, 7, .4), 'f', { c: BLUE, b: 1, h: 1 }), around(8, ray(20, 40), 's', { w: .5, cut: 1 }), [ring(50, 50, 19), 'f', { c: '#eef5fa' }], [chord(16, 5, 19), 's', { w: .5 }], [ring(50, 50, 7.4), 'f', { c: GOLD, b: 1 }], [star(8, 6, 2.6), 'f', { c: '#fff' }]]],
    ['mandala-lace', 'מנדלת תחרה', [around(20, arch(20, 41, 6), 's'), dots(20, 43.4, .7), [ring(50, 50, 41), 'f', { c: '#fbeef1' }], [ring(50, 50, 39.6), 's', { w: .5 }], around(20, petal(28, 39, 2.8, .4), 'f', { c: ROSE, b: 1, h: 1 }), [ring(50, 50, 28), 'f', { c: '#fff7f3' }], [chord(20, 7, 28), 's', { w: .45 }], [ring(50, 50, 13), 'f', { c: ROSE }], around(10, petal(3, 12, 2.6, .5), 'f', { c: '#fff7f3', h: 1 }), [ring(50, 50, 3), 'f', { c: RED, b: 1 }]]],
    ['mandala-sun', 'מנדלת שמש', [around(24, ray(33, 47), 's', { r: 7.5, w: .55 }), around(12, kite(28, 48, 3.2, .3), 'f', { c: GOLD, b: 1, h: 1 }), around(12, kite(28, 41, 2.4, .3), 'f', { r: 15, c: '#f0c56b' }), [ring(50, 50, 29), 'f', { c: '#fdf3dc' }], [ring(50, 50, 27.4), 's', { w: .5 }], around(12, petal(14, 27, 4.4, .4), 'f', { c: '#f0c56b', h: 1 }), [ring(50, 50, 14), 'f', { c: '#fdf3dc' }], [star(12, 12.6, 6.4), 'f', { c: GOLD, b: 1 }], [ring(50, 50, 4), 'f', { c: '#fdf3dc' }], dots(1, 0, 1)]],
    ['mandala-thread', 'מנדלת חוטים', [[ring(50, 50, 46), 's', { w: .7 }], [chord(24, 9, 46), 's', { w: .4 }], [chord(24, 7, 46, 7.5), 's', { w: .4 }], dots(24, 46, .8), [ring(50, 50, 17), 'f', { c: '#e9f3f2' }], around(12, kite(5, 16, 2.4, .5), 'f', { c: TEAL, b: 1, h: 1 }), [ring(50, 50, 5), 'f', { c: GOLD }], [star(6, 4, 1.8), 's', { w: .5 }]]],
    ['mandala-frost', 'מנדלת קרח', [around(8, ray(8, 48), 's'), around(8, 'M50 10L45 4M50 10L55 4M50 17L42 9M50 17L58 9M50 24L43 17M50 24L57 17', 's', { w: .6 }), around(8, kite(16, 38, 4, .5), 'f', { r: 22.5, c: SKY, h: 1 }), dots(8, 41, .9, { r: 22.5 }), [star(8, 22, 13), 'f', { c: '#eef5fa' }], [star(8, 16, 9, 22.5), 's', { w: .6 }], [star(8, 9, 4), 'f', { c: BLUE, b: 1 }]]],
    ['mandala-half', 'חצי מנדלה', at([[ring(50, 50, .1), 's', { w: .1 }], [petal(26, 48, 7, .5), 'f', { n: 8, a: 22.5, r: -78.75, c: LILAC, h: 1 }], [petal(20, 42, 6.4, .5), 'f', { n: 7, a: 22.5, r: -67.5, c: PLUM, b: 1, h: 1 }], [ray(26, 38), 's', { n: 7, a: 22.5, r: -67.5, w: .5, cut: 1 }], ['M26 50A24 24 0 0 1 74 50Z', 'f', { c: '#f4edf9' }], ['M28.5 50A21.5 21.5 0 0 1 71.5 50', 's', { w: .5 }], [petal(9, 21, 3.6, .5), 'f', { n: 7, a: 22.5, r: -67.5, c: LILAC, h: 1 }], ['M41 50A9 9 0 0 1 59 50Z', 'f', { c: GOLD, b: 1 }], ['M2 50H98', 's', { w: .8 }], [ring(50, 54.5, .9), 'd'], ['M50 58L47 63L50 72L53 63Z', 'f', { c: PLUM, b: 1 }], ['M34 50V58M66 50V58M18 50V54M82 50V54', 's', { w: .5 }], [ring(34, 60, 1), 'd', { m: 1 }], [ring(18, 56, .8), 'd', { m: 1 }]], 50, 62, 1)],
    ['mandala-moon', 'מנדלת ירח', [...at([[CRESCENT, 'f', { c: LILAC, h: 1 }]], 50, 44, .86, -90), ['M50 82.9V80', 's', { w: .1 }], ...at([around(12, petal(8, 40, 7, .5), 'f', { c: '#f4edf9', h: 1 }), around(12, petal(8, 26, 3.4, .5), 'f', { c: PLUM, b: 1 }), [ring(50, 50, 10), 'f', { c: GOLD }], dots(6, 6, 1)], 50, 32, .5), ['M50 80V88M36 77V83M64 77V83', 's', { w: .5 }], ['M50 88L47.6 92L50 99L52.4 92Z', 'f', { c: PLUM, b: 1 }], [ring(36, 85, 1.1), 'd', { m: 1 }]]],
    ['mandala-pendant', 'מנדלת תליון', [['M50 2V12', 's', { w: .5 }], [ring(50, 3, 1.2), 'd'], ['M50 12L44 20L50 30L56 20Z', 'f', { c: TEAL, b: 1 }], ...at([around(16, petal(20, 46, 5.6, .5), 'f', { c: TEAL, h: 1 }), [ring(50, 50, 22), 'f', { c: '#e9f3f2' }], around(8, petal(5, 21, 5, .5), 'f', { c: '#a9d2cf', b: 1, h: 1 }), [ring(50, 50, 5), 'f', { c: GOLD }]], 50, 48, .5), ['M50 71V78M40 69V74M60 69V74M31 63V66M69 63V66', 's', { w: .5 }], [kite(-28, -48, 2.6, .3), 'f', { c: TEAL, b: 1 }], [ring(40, 76, 1.1), 'd', { m: 1 }], [ring(31, 68, .9), 'd', { m: 1 }]]],
    ['mandala-lotus-line', 'לוטוס ומנדלה', [...at([around(16, kite(28, 47, 2.6, .3), 'f', { c: GOLD, b: 1 }), around(16, ray(30, 40), 's', { r: 11.25, w: .5 }), [ring(50, 50, 30), 'f', { c: '#fdf3dc' }], [ring(50, 50, 28), 's', { w: .5 }]], 50, 40, .8), ...at(LOTUS, 50, 52, .72), ['M50 72V84M44 78L50 84L56 78', 's', { w: .6 }], [ring(50, 88, 1.2), 'd'], [ring(50, 93, .9), 'd'], [ring(50, 97, .6), 'd']]],
    ['unalome', 'אונאלומה', [['M50 94V84C50 76 72 80 72 69C72 58 30 65 30 53C30 42 64 47 64 38C64 32 40 32 40 39.5C40 45 58 45 57 39.5C56 36 46 36.5 47 39.5', 's'], [ring(50, 97, .8), 'd'], ...at(LOTUS, 50, 18, .38), [ring(50, 2, 1.1), 'd']]],
    ['wind-rose', 'שושנת הרוחות', [[ring(50, 50, 34), 's', { w: .7 }], [ring(50, 50, 31.5), 's', { w: .5 }], around(48, ray(31.5, 34), 's', { w: .4 }), around(8, kite(0, 30, 3.4, .22), 'f', { r: 22.5, c: SKY }), around(4, kite(0, 39, 5.4, .2), 'f', { r: 45, c: '#dbe8f1', h: 1 }), around(4, kite(0, 49, 6.6, .2), 'f', { c: BLUE, h: 1 }), around(4, 'M50 50L56.6 40.2L50 1Z', 'f', { b: 1, c: '#2d5475' }), [ring(50, 50, 3), 'f', { c: GOLD }]]],
    ['flower-of-life', 'פרח החיים', [[ring(50, 50, 46), 's'], [ring(50, 50, 44), 's', { w: .5 }], [ring(50, 50, 14.6), 's', { w: .7 }], [ring(50, 35.4, 14.6), 's', { n: 6, a: 60, w: .7 }], [ring(50, 20.8, 14.6), 's', { n: 6, a: 60, w: .7 }], [ring(50, 24.7, 14.6), 's', { n: 6, a: 60, r: 30, w: .7 }]]],
    ['sacred-cube', 'קובייה מקודשת', [[star(6, 47, 40.7), 's', { w: .7 }], [chord(6, 2, 47), 's', { w: .6 }], [chord(6, 3, 47), 's', { w: .5 }], [ring(50, 50, 23.5), 'f', { c: LILAC, h: 1 }], [chord(6, 2, 23.5, 30), 's', { w: .6 }], [chord(6, 1, 23.5, 30), 's', { w: .6 }], [chord(6, 3, 23.5), 's', { w: .4 }], dots(6, 47, 1.6), dots(6, 23.5, 1.2, { r: 30 }), dots(1, 0, 1.6)]],
    ['eye-mandala', 'עין ומנדלה', [around(24, ray(37, 47), 's', { w: .5 }), around(12, kite(33, 48, 2.2, .3), 'f', { r: 7.5, c: GOLD, b: 1 }), [ring(50, 50, 35), 'f', { c: '#eef5fa' }], [ring(50, 50, 33), 's', { w: .5 }], ['M18 50Q50 20 82 50Q50 80 18 50Z', 'f', { c: '#ffffff' }], ['M24 50Q50 27 76 50', 's', { w: .5 }], [ring(50, 50, 12), 'f', { c: BLUE, h: 1 }], around(18, ray(5.5, 11), 's', { w: .4 }), [ring(50, 50, 5), 'd']]],
    ['diamond-ornament', 'עיטור מעוינים', [['M50 2L66 50L50 98L34 50Z', 'f', { c: '#f4edf9' }], ['M50 14L61 50L50 86L39 50Z', 'f', { c: LILAC, h: 1 }], ['M50 28L57 50L50 72L43 50Z', 'f', { c: PLUM, b: 1 }], ['M34 50L22 38L10 50L22 62Z', 'f', { m: 1, c: LILAC, b: 1, h: 1 }], ['M10 50H2M22 38V28M22 62V72', 's', { m: 1, w: .6 }], [ring(22, 25, 1.2), 'd', { m: 1 }], [ring(22, 75, 1.2), 'd', { m: 1 }], [ring(50, 50, 1.6), 'f', { c: '#fff' }]]]
  ];

  const stemOf = (x0, x1, bend, y0 = 98, y1 = 14) => [[x0, y0], [x0 + bend, y0 - (y0 - y1) * .35], [x1 - bend, y1 + (y0 - y1) * .3], [x1, y1]];
  const lavender = (x0, x1, bend, y1) => { const p = stemOf(x0, x1, bend, 98, y1), out = [[curve(p), 's', { w: .8 }]];
    for (let i = 0; i < 9; i++) { const [x, y, a] = bez(p, .52 + i * .055), k = 1 - i * .06; for (const s of [-1, 1]) out.push([leaf(x, y, a + s * 42, 9 * k, 3 * k), 'f', { c: PLUM, b: 1, h: 1 }]); }
    const [x, y, a] = bez(p, 1); out.push([leaf(x, y, a, 7, 2.2), 'f', { c: PLUM, b: 1 }]); return out; };
  const POPPY = [['M50 60C30 66 8 54 10 34C20 22 40 26 50 44C60 26 80 22 90 34C92 54 70 66 50 60Z', 'f', { c: RED, h: 1 }], ['M50 60C34 56 28 34 38 16C46 12 54 12 62 16C72 34 66 56 50 60Z', 'f', { c: '#d95068', b: 1, h: 1 }], ['M50 58C46 46 44 34 46 22M50 58C54 46 56 34 54 22', 's', { w: .5, cut: 1 }]];
  const BLOSSOM = [around(5, 'M50 48C36 42 32 22 42 10L50 15L58 10C68 22 64 42 50 48Z', 'f', { c: '#f4c3cf', h: 1 }), around(5, ray(6, 20), 's', { w: .5 }), around(10, ray(4, 13), 's', { w: .5, r: 18 }), dots(10, 14, 1, { r: 18 }), [ring(50, 50, 3), 'f', { c: GOLD, b: 1 }]];
  const FINE_PLANTS = [
    ['olive', 'ענף זית', [...sprig([[22, 94], [30, 66], [56, 52], [78, 8]], 13, 25, 3.8, { alt: true, open: 40, from: .12 }), ...[[35, 62], [60, 45]].map(([x, y]) => [`M${x} ${y}C${x + 6} ${y + 1} ${x + 7} ${y + 9} ${x + 3} ${y + 12}C${x - 3} ${y + 11} ${x - 4} ${y + 4} ${x} ${y}Z`, 'f', { c: '#6d7d3c', b: 1, h: 1 }])]],
    ['fern', 'שרך', (() => { const p = [[30, 98], [34, 66], [46, 34], [74, 6]], out = [[curve(p), 's', { w: .9 }]]; for (let i = 0; i < 15; i++) { const t = .16 + i * .055, [x, y, a] = bez(p, t), L = 25 * Math.sin(Math.PI * Math.min(1, .28 + t * .72)) + 2; for (const s of [-1, 1]) out.push([leaf(x, y, a + s * 62, L, 2.3), 'f', { c: GREEN, b: 1, h: 1 }]); } return out; })()],
    ['lavender', 'לבנדר', [...lavender(44, 22, -4, 22), ...lavender(56, 80, 4, 26), ...lavender(50, 52, 2, 8), ['M42 80Q50 84 58 80M42 83Q50 87 58 83', 's', { w: .7 }]]],
    ['eucalyptus', 'אקליפטוס', (() => { const p = [[62, 98], [58, 66], [38, 40], [40, 6]], out = [[curve(p), 's', { w: .9 }]]; for (let i = 0; i < 7; i++) { const [x, y, a] = bez(p, .08 + i * .145), r = 8.6 - i * .8; for (const s of [-1, 1]) { const [cx, cy] = pol(r + 1.4, a + s * 66, x, y); out.push([vein(x, y, a + s * 66, 2), 's', { w: .7 }], [ring(cx, cy, f2(r)), 'f', { c: TEAL, b: i % 2, h: 1 }], [vein(...pol(1.6, a + s * 66, x, y), a + s * 66, r * 1.3), 's', { w: .5 }]); } } return out; })()],
    ['poppy', 'פרג', [[curve([[54, 98], [58, 78], [44, 64], [49, 34]]), 's'], [curve([[54, 90], [66, 76], [76, 66], [78, 50]]), 's', { w: .8 }], ['M78 50C72 46 72 36 78 32C84 36 84 46 78 50Z', 'f', { c: GREEN, b: 1, h: 1 }], [leaf(53, 84, -58, 32, 5), 'f', { c: GREEN, b: 1, h: 1 }], ...at(POPPY, 47, 32, .72, -8)]],
    ['daisy', 'חרצית', [[curve([[46, 98], [50, 80], [58, 66], [54, 50]]), 's'], [leaf(49, 84, -50, 28, 5), 'f', { c: GREEN, b: 1, h: 1 }], [leaf(53, 72, 56, 24, 4.4), 'f', { c: GREEN, b: 1, h: 1 }], ...at(DAISY, 52, 32, .7, 8, .86)]],
    ['cherry-branch', 'ענף דובדבן', [['M4 86C28 78 44 66 60 48C70 36 80 24 96 14', 's', { w: 1.3 }], ['M40 70C40 56 34 46 26 38M64 44C76 46 84 52 90 62', 's', { w: .9 }], ...at(BLOSSOM, 28, 32, .42), ...at(BLOSSOM, 58, 50, .5, 20), ...at(BLOSSOM, 88, 66, .32, 40), ...at(BLOSSOM, 80, 24, .36, 10), [leaf(24, 80, 20, 16, 3.4), 'f', { c: GREEN, b: 1 }], [ring(48, 78, 2.6), 'f', { c: ROSE, b: 1 }], ['M50 62L48 75', 's', { w: .6 }]]],
    ['bouquet', 'זר פרחי שדה', [...sprig(stemOf(48, 20, -3, 94, 26), 6, 14, 3, { from: .4, alt: true }), ...sprig(stemOf(52, 84, 3, 94, 30), 6, 14, 3, { from: .4, alt: true, c: TEAL }), ...lavender(50, 66, 2, 12), [curve(stemOf(50, 40, -2, 94, 34)), 's', { w: .8 }], [curve(stemOf(51, 60, 2, 94, 52)), 's', { w: .8 }], ...at(DAISY, 39, 28, .42, 0, .9), ...at(BLOSSOM, 60, 50, .36), ['M42 76Q50 81 58 76M43 80Q50 85 57 80', 's']]]
  ];
  const FINE_SKY = [
    ['moon-phases', 'מופעי הירח', [...at([[CRESCENT, 'f', { c: LILAC, b: 1, h: 1 }]], 11, 50, .2, 180), ...at([['M50 7A43 43 0 0 1 50 93Z', 'f', { c: LILAC, b: 1, h: 1 }], [ring(50, 50, 43), 's']], 29, 50, .22), [ring(50, 50, 14), 'f', { c: LILAC, b: 1, h: 1 }], [ring(50, 50, 16.5), 's', { w: .5 }], ...at([['M50 7A43 43 0 0 0 50 93Z', 'f', { c: LILAC, b: 1, h: 1 }], [ring(50, 50, 43), 's']], 71, 50, .22), ...at([[CRESCENT, 'f', { c: LILAC, b: 1, h: 1 }]], 89, 50, .2), ['M50 28V20M50 72V80', 's', { w: .5 }], [sparkle(50, 14, 5, .1), 'f', { c: GOLD, b: 1 }], [sparkle(50, 86, 5, .1), 'f', { c: GOLD, b: 1 }]]],
    ['sun-moon', 'שמש וירח', [around(20, ray(37, 47), 's', { w: .6 }), around(20, kite(33, 44, 1.6, .2), 'f', { r: 9, c: GOLD, b: 1 }), [ring(50, 50, 33), 'f', { c: '#fdf3dc' }], ...at([[CRESCENT, 'f', { c: LILAC, b: 1, h: 1 }]], 44, 50, .7), [sparkle(64, 42, 8, .08), 'f', { c: GOLD, b: 1 }], [ring(62, 60, 1.1), 'd'], [ring(71, 54, .8), 'd']]],
    ['mountains', 'הרים בעיגול', [[ring(50, 50, 46), 'f', { c: '#eef5fa' }], [ring(68, 28, 8), 'f', { c: GOLD, h: 1 }], ['M8.4 70L34 32L46 50L58 36L91.6 70Z', 'f', { c: SKY, h: 1 }], ['M27 42.5L32 48L36 43L41 47M52 43L57 48L61 42L67 47', 's', { w: .6 }], ['M8.4 70H91.6M15 78H85M25 86H75', 's', { w: .7 }], ['M20 70V60M20 60L16 66M20 60L24 66M28 70V62M28 62L25 67M28 62L31 67M78 70V58M78 58L74 65M78 58L82 65', 's', { w: .7 }], [ring(50, 50, 46), 's']]],
    ['wave-circle', 'גל בעיגול', [[ring(50, 50, 46), 'f', { c: '#eef5fa' }], [ring(66, 30, 9), 'f', { c: '#f0c56b', h: 1 }], ['M5 60C22 60 28 28 50 30C66 32 70 46 62 52C56 56 49 51 53 46C44 48 46 64 62 68C76 71 86 66 94.5 60A46 46 0 0 1 5 60Z', 'f', { c: BLUE, b: 1, h: 1 }], ['M16 66C28 62 32 42 44 38M26 74C36 70 36 56 40 50M40 80C52 82 70 82 84 74M34 86C46 90 58 89 68 85', 's', { w: .6, cut: 1 }], [ring(50, 50, 46), 's']]],
    ['saturn', 'שבתאי', [...[[14, 20, 5], [86, 80, 6], [82, 16, 3.5]].map(([x, y, r]) => [sparkle(x, y, r, .1), 'f', { c: GOLD, b: 1 }]), ...at([['M4 50A46 12 0 0 1 96 50A46 12 0 0 1 4 50Z', 's'], ['M12 50A38 8 0 0 1 88 50A38 8 0 0 1 12 50Z', 's', { w: .6 }], ['M24 51A26 26 0 0 1 76 51Q50 63 24 51Z', 'f', { c: LILAC, h: 1 }], ['M24 53A26 26 0 0 0 76 53L75 57Q50 66 25 57Z', 's', { w: .1 }], ['M25.4 59A26 26 0 0 0 74.6 59Q50 65 25.4 59Z', 'f', { c: PLUM, b: 1, h: 1 }], ['M29 36Q50 43 71 36M26 44Q50 53 74 44', 's', { w: .5 }]], 50, 50, 1, -22)]],
    ['comet', 'כוכב נופל', [['M66 34C46 44 24 62 6 90M70 42C54 52 36 70 24 92M62 28C40 34 18 48 4 68', 's', { w: .7 }], ['M56 42L30 66M60 48L42 68', 's', { w: .5 }], ...at([[star(5, 46, 18), 'f', { c: GOLD, b: 1, h: 1 }]], 74, 26, .46, 18), [ring(20, 40, 1), 'd'], [ring(48, 84, 1.2), 'd'], [sparkle(88, 62, 5, .1), 'f', { c: GOLD, b: 1 }]]]
  ];
  /* Helpers for organic shapes. A string lists points "x y x y ..."; the line runs smoothly through them, and "|" makes a sharp corner.
     P = open line, C = closed shape, S = symmetric closed shape (only its right half, from the top centre to the bottom centre;
     a "|" at the start or the end keeps a corner on the centre line). tube = a band that follows a line, w0 to w1 wide. */
  const pairs = s => { const v = s.trim().split(/\s+/).map(Number), o = []; for (let i = 0; i < v.length; i += 2) o.push([v[i], v[i + 1]]); return o; };
  const smoothTo = (p, loop) => { let d = ''; const n = p.length, q = i => loop ? p[(i + n) % n] : p[clamp(i, 0, n - 1)];
    for (let i = 0; i < (loop ? n : n - 1); i++) { const [a, b, c, e] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
      d += `C${f2(b[0] + (c[0] - a[0]) / 6)} ${f2(b[1] + (c[1] - a[1]) / 6)} ${f2(c[0] - (e[0] - b[0]) / 6)} ${f2(c[1] - (e[1] - b[1]) / 6)} ${c[0]} ${c[1]}`; } return d; };
  const chunks = s => { const out = []; for (const c of s.split('|')) if (c.trim()) out.push(pairs(c)); return out; };
  const join = list => { let d = `M${list[0][0].join(' ')}`, last = null; for (const c of list) { d += smoothTo(last ? [last, ...c] : c); last = c[c.length - 1]; } return d; };
  const P = s => join(chunks(s)), C = s => { const l = chunks(s); return l.length > 1 || s.includes('|') ? join([...l, [l[0][0]]]) + 'Z' : `M${l[0][0].join(' ')}` + smoothTo(l[0], true) + 'Z'; };
  const S = s => { const l = chunks(s), mir = c => c.map(([x, y]) => [100 - x, y]).reverse(), top = !/^\s*\|/.test(s), end = !/\|\s*$/.test(s);
    // every chunk starts where the previous one ended
    const full = l.map((c, i) => i ? [l[i - 1][l[i - 1].length - 1], ...c] : c), back = full.map(mir).reverse(); let seq = [...full, ...back];
    if (end) seq.splice(full.length - 1, 2, [...full[full.length - 1], ...back[0].slice(1)]);
    if (top) { const f = seq.shift(), b = seq.length ? seq.pop() : null; if (!b) return `M${f[0].join(' ')}` + smoothTo(f.slice(0, -1), true) + 'Z'; seq = [[...b, ...f.slice(1)], ...seq]; }
    return `M${seq[0][0].join(' ')}` + seq.map(c => smoothTo(c)).join('') + 'Z'; };
  const track = s => { const p = pairs(s), o = []; for (let i = 0; i < p.length - 1; i++) { const [a, b, c, e] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    const z = [b, [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6], c]; for (let j = 0; j < 10; j++) o.push(bez(z, j / 10)); if (i === p.length - 2) o.push(bez(z, 1)); } return o; };
  const tube = (s, w0, w1, mid) => { const t = track(s), n = t.length - 1, side = k => t.map(([x, y, a], i) => { const u = i / n, w = mid ? (u < .5 ? w0 + (mid - w0) * Math.sin(u * Math.PI) : w1 + (mid - w1) * Math.sin(u * Math.PI)) : w0 + (w1 - w0) * u; return pol(k * w / 2, a + 90, x, y); });
    return 'M' + [...side(1), ...side(-1).reverse()].map(p => p.join(' ')).join('L') + 'Z'; };
  const ribs = (s, w0, w1, n, from = .1, to = .95) => { const t = track(s); let d = ''; for (let i = 0; i < n; i++) { const u = from + (to - from) * i / (n - 1), [x, y, a] = t[Math.round(u * (t.length - 1))], w = (w0 + (w1 - w0) * u) / 2 * .8; d += `M${pol(w, a + 90, x, y).join(' ')}L${pol(w, a - 90, x, y).join(' ')}`; } return d; };
  const fan = (x, y, list, o) => list.map(([a, len, w]) => [leaf(x, y, a, len, w), 'f', o]);
  const wing = (o1, o2) => [   // right wing, spread from the shoulder at 54, 46
    ...[[62, 46, 5], [74, 45, 5], [86, 42, 5], [98, 38, 5], [111, 33, 5], [125, 27, 4.6], [140, 21, 4]].map(([a, l, w]) => [leaf(54, 46, a, l, w), 'f', { ...o1, m: 1 }]).reverse(),
    ...[[60, 30, 4.4], [76, 29, 4.4], [92, 26, 4.2], [108, 22, 4], [126, 17, 3.6]].map(([a, l, w]) => [leaf(54, 46, a, l, w), 'f', { ...o2, m: 1 }]).reverse()];
  const thin = { w: .55 }, FUR = '#d98a4e', GREY = '#a9adb5', SAND = '#e3c08f', CORAL = '#e58d78', IVORY = '#f8f1e4';

  const ANIMALS = [
    ['cat', 'חתול', [[P('70 90 84 92 92 82 86 70 80 62 84 54 90 52'), 's', { w: 1.2 }], [S('50 17 56 17|63 6|67 20 68 30 61 40 70 54 76 72 74 88 64 94 50 94'), 'f', { c: GREY, b: 1, h: 1 }], ['M50 44V60M62 78C58 82 58 90 60 93.6', 's', { w: .5, cut: 1 }]]],
    ['cat-face', 'פני חתול', [[S('50 24 62 23|78 6|84 34 84 54 74 74 50 84'), 'f', { c: GREY, h: 1 }], ['M75 15L78 32L67 25', 's', { m: 1, ...thin }], [leaf(58, 54, 68, 18, 5), 'f', { m: 1, c: GOLD }], ['M67 46.5V54.5', 's', { m: 1, w: 1.6 }], ['M46 63H54L50 68Z', 'd'], ['M50 68V71C48 76 42 76 40 72M50 71C52 76 58 76 60 72', 's', { w: .8 }], ['M66 66L94 62M66 70L92 73M46 24L47 34M54 24L53 34M50 24V37', 's', thin], ['M34 66L6 62M34 70L8 73', 's', thin]]],
    ['fox', 'שועל', [[S('|50 32|64 30|86 6|90 44|76 64|50 96|'), 'f', { c: FUR, b: 0, h: 1 }], ['M64 30L86 6L82 40Z', 'f', { m: 1, c: '#c77238', b: 1, h: 1 }], ['M90 44L66 58L50 90L50 96L76 64Z', 'f', { m: 1, c: IVORY }], ['M50 32L62 52L50 90L38 52Z', 's', thin], ['M64 30L62 52L82 40', 's', { m: 1, ...thin }], ['M60 55L72 49L69 57Z', 'd', { m: 1 }], ['M44 86H56L50 96Z', 'd']]],
    ['wolf', 'זאב', [[S('|50 20|61 24|74 3|82 30|94 56|82 58|86 72|72 74|64 90|50 97|'), 'f', { c: GREY, h: 1 }], ['M61 24L74 3L78 32L68 36Z', 'f', { m: 1, c: '#7f858f', b: 1, h: 1 }], ['M50 20L56 44L50 52L44 44Z', 'f', { c: '#7f858f', b: 1 }], ['M56 44L62 62L58 82M68 36L82 58M62 62L72 74M50 52V78', 's', { m: 1, ...thin }], ['M59 54L73 47L69 56Z', 'd', { m: 1 }], ['M43 78H57L53 87H47Z', 'd'], ['M50 87V92L42 90M50 92L58 90', 's', { w: .8 }]]],
    ['lion', 'אריה', [around(18, petal(24, 48, 5.4, .4), 'f', { r: 10, c: '#b9692f', b: 1, h: 1 }), around(18, petal(20, 40, 5, .4), 'f', { c: FUR, h: 1 }), [ring(30, 32, 7), 'f', { m: 1, c: SAND, h: 1 }], [S('50 25 62 26 71 36 71 50 66 62 60 74 50 79'), 'f', { c: SAND }], ['M44 28L46 48C46 54 44 58 42 60H58C56 58 54 54 54 48L56 28', 's', thin], [leaf(57, 48, 72, 10, 3), 'f', { m: 1, c: GOLD }], [ring(62, 46.6, 1.5), 'd', { m: 1 }], ['M42 60H58L50 67Z', 'd'], ['M50 67V71C47 75 41 74 39 70M50 71C53 75 59 74 61 70', 's', { w: .8 }], [ring(40, 65, .6), 'd', { m: 1 }], [ring(37, 62.5, .6), 'd', { m: 1 }]]],
    ['bear', 'דוב', [[ring(24, 24, 12), 'f', { m: 1, c: '#a9794f', b: 1, h: 1 }], [ring(24, 25, 6), 's', { m: 1, w: .6, cut: 1 }], [S('50 16 68 19 82 34 84 54 74 76 50 86'), 'f', { c: '#a9794f', h: 1 }], [S('50 50 62 52 67 64 62 76 50 80'), 'f', { c: SAND }], [ring(35, 44, 2.6), 'd', { m: 1 }], [S('50 54 57 54 58 58 50 64'), 'd'], ['M50 64V69C47 73 42 72 41 69M50 69C53 73 58 72 59 69', 's', { w: .8 }], ['M44 18L46 30M56 18L54 30M50 17V34', 's', thin]]],
    ['deer', 'אייל', [['M54 42C58 30 74 32 76 6M60 33C58 24 62 18 58 6M71 26C80 26 88 20 90 10M75 17C72 14 70 10 70 6', 's', { m: 1, w: 1.3 }], [leaf(58, 48, 78, 26, 6), 'f', { m: 1, c: '#b98a5e', b: 1, h: 1 }], [S('50 40 58 41 62 50 60 64 56 82 50 88'), 'f', { c: '#c79b6e', h: 1 }], ['M50 42V62M46 42L44 56M54 42L56 56', 's', thin], [leaf(56, 62, 20, 7, 2), 'd', { m: 1 }], [S('50 78 55 78 55 82 50 87'), 'd'], ...at(BLOSSOM, 50, 39, .2), ...at(BLOSSOM, 38, 42, .15), ...at(BLOSSOM, 62, 42, .15)]],
    ['rabbit', 'ארנב', [[C('42 44 34 28 32 8 40 3 47 16 49 42'), 'f', { m: 1, c: IVORY, h: 1 }], [C('43 38 38 24 38 12 42 14 45 24 46 40'), 's', { m: 1, ...thin }], [S('50 38 64 41 74 54 72 72 62 82 50 85'), 'f', { c: IVORY }], [ring(38, 60, 2.6), 'd', { m: 1 }], ['M46 68H54L50 72Z', 'd'], ['M50 72V75C48 78 44 78 43 76M50 75C52 78 56 78 57 76', 's', { w: .8 }], ['M64 70L90 66M64 73L88 77', 's', { m: 1, ...thin }], ...at(BLOSSOM, 38, 43, .24), ...at(BLOSSOM, 62, 43, .24), ...at(BLOSSOM, 50, 39, .28)]],
    ['elephant', 'פיל', [[C('42 30 26 14 8 20 3 42 8 62 22 74 36 62 42 48'), 'f', { m: 1, c: GREY, h: 1 }], [C('38 34 26 22 13 28 10 44 14 58 24 64 34 54'), 's', { m: 1, ...thin }], [S('50 16 62 19 67 32 64 48 58 60 57 78 61 90 56 97|50 93|'), 'f', { c: '#c3c7ce' }], ['M43 62Q50 65 57 62M43 68Q50 71 57 68M43 74Q50 77 57 74M43 80Q50 83 57 80M42 86Q50 89 58 86', 's', thin], ['M58 60C66 66 70 74 78 74C74 80 62 78 57.4 70Z', 'f', { m: 1, c: IVORY }], [leaf(56, 42, 80, 7, 2), 'd', { m: 1 }], ...at(LOTUS, 50, 27, .15)]],
    ['snake', 'נחש ופגיון', (() => { const t = '72 95 62 88 42 84 31 75 40 66 60 62 69 53 60 45 40 42 27 34 21 24', blade = y => [[`M44 ${y - 5}H56V${y + 5}H44Z`, 'f', { c: '#dfe5ea', w: .01 }], [`M44.4 ${y - 5}V${y + 5}M55.6 ${y - 5}V${y + 5}`, 's'], [`M50 ${y - 5}V${y + 5}`, 's', thin]]; return [[S('|50 99|54.6 90|56 26|50 26|'), 'f', { c: '#dfe5ea' }], ['M50 28V94', 's', thin], [S('|50 18|72 16|75 20|72 25|50 25|'), 'f', { c: GOLD, b: 1 }], [S('|50 7|54 7|54 18|50 18|'), 'f', { c: GOLD }], [ring(50, 4.4, 3.8), 'f', { c: RED, b: 1 }], [tube(t, 1.4, 6, 8), 'f', { c: GREEN, h: 1 }], [ribs(t, 3, 7, 40, .08, .95), 's', { w: .45, cut: 1 }], ...blade(85.4), ...blade(43.4), [C('24 26 27 18 22 10 16 9 13 15 17 25'), 'f', { c: GREEN, h: 1 }], [ring(17.6, 15.4, 1), 'd'], [ring(23, 15, 1), 'd'], ['M18 9L15 4L11 3M15 4L16 0', 's', { w: .6 }]]; })()],
    ['bat', 'עטלף', [[S('|50 40|52.5 40|56 28|59 40 60 46|72 28 84 24|98 30|90 42 88 56|80 52 74 62|66 58 60 70|50 82|'), 'f', { c: PLUM, b: 1, h: 1 }], ['M84 24L88 56M84 24L74 62M84 24C74 34 64 44 60 70', 's', { m: 1, w: .55, cut: 1 }], [S('50 42 56 44 57 56 54 68 50 74'), 'f', { c: LILAC, b: 1 }], [ring(47, 49, 1), 'd', { m: 1 }]]]
  ];
  const DART = [[S('50 6 54 10 56 20|74 18 97 40|76 38 60 46|57 60 60 76 68 98|56 84 50 70|'), 'f', { c: BLUE, b: 1, h: 1 }], ['M58 27C70 26 82 30 90 36M58 33C68 32 76 34 82 38M54 62L60 82', 's', { m: 1, w: .5, cut: 1 }], ['M45 18Q50 28 55 18', 's', { w: .6, cut: 1 }]];
  const BIRDS = [
    ['swallow', 'סנונית', at(DART, 50, 50, 1, 38)],
    ['swallows', 'זוג סנוניות', [...at(DART, 32, 64, .62, 52), ...at(DART, 70, 32, .58, -28)]],
    ['owl', 'ינשוף', [['M4 90C28 86 70 92 96 86', 's', { w: 1.4 }], [S('50 20 62 18|74 6|77 24 76 40 80 62 70 82 50 90'), 'f', { c: '#b08a62', h: 1 }], [C('27 44 18 60 24 80 36 86 34 62'), 'f', { m: 1, c: '#8f6c49', b: 1, h: 1 }], [ring(37, 34, 11), 'f', { m: 1, c: IVORY }], around(1, ring(37, 34, 8), 's', { m: 1, w: .5 }), [ring(37, 34, 4.6), 'd', { m: 1 }], ['M46 40L50 36L54 40L50 50Z', 'f', { c: GOLD, b: 1 }], ['M42 56Q46 61 50 56Q54 61 58 56M38 63Q42 68 46 63Q50 68 54 63Q58 68 62 63M40 70Q44 75 48 70Q52 75 56 70Q58 74 61 70M44 77Q50 83 56 77', 's', { w: .6 }], ['M42 88V93M46 89V94M39 87V92', 's', { m: 1 }]]],
    ['origami-crane', 'עגור אוריגמי', [['M50 62L30 14L42 58Z', 'f', { c: '#e9a9b4', h: 1 }], ['M42 58L30 14L62 50Z', 'f', { c: ROSE, b: 1, h: 1 }], ['M34 66L4 34L46 60Z', 'f', { c: IVORY }], ['M4 34L2 46L14 45Z', 'f', { c: ROSE, b: 1 }], ['M66 66L97 28L56 58Z', 'f', { c: IVORY, h: 1 }], ['M34 66L50 52L66 66L50 86Z', 'f', { c: ROSE }], ['M50 52V86M50 52L78 16L66 66Z', 'f', { c: '#e9a9b4', h: 1 }], ['M50 52L78 16', 's']]],
    ['phoenix', 'פניקס', [...[[180, 44, 5], [166, 40, 4.4], [194, 40, 4.4], [153, 34, 4], [207, 34, 4]].map(([a, l, w]) => [leaf(50, 54, a, l, w), 'f', { c: '#e0663c', b: 1, h: 1 }]).reverse(), ...at([...wing({ c: '#e0663c', h: 1 }, { c: GOLD, b: 1, h: 1 })], 50, 46, 1.02), [S('50 24 55 28 54 36 58 46 55 58 50 66'), 'f', { c: GOLD, h: 1 }], ['M54 27L62 31L54.4 34Z', 'f', { c: IVORY }], [ring(51.4, 29.4, 1.1), 'd'], ['M50 24V13M47 25L43 15M53 25L57 15', 's', { w: .7 }], [ring(50, 11, 1.5), 'd'], [ring(42, 13, 1.2), 'd', { m: 1 }], ['M45 46Q50 50 55 46M45 52Q50 56 55 52', 's', thin]]],
    ['peacock-feather', 'נוצת טווס', [[P('46 98 52 78 50 50'), 's'], ...Array.from({ length: 13 }, (_, i) => [P(`${50 - .3 * i} ${60 + i * 2.4} ${64 - i * .4} ${50 + i * 2.6} ${76 - i * 1.4} ${46 + i * 3}`), 's', { m: 1, w: .5 }]), [S('|50 4|62 16 71 32 66 48 50 58'), 'f', { c: GREEN, h: 1 }], [S('|50 14|58 22 63 34 59 45 50 51'), 'f', { c: TEAL, b: 1 }], [S('50 25 57 31 57 41 50 46'), 'f', { c: GOLD }], [S('|50 34|54 30 56 36 50 43'), 'd']]],
    ['flamingo', 'פלמינגו', [['M52 68V96H58M58 70L70 78L58 86', 's'], [tube('50 62 34 58 30 48 40 38 45 26 38 14 27 16', 9, 7), 'f', { c: ROSE, h: 1 }], [C('38 58 48 46 66 46 80 56 92 68|74 70 56 74 42 70'), 'f', { c: ROSE, h: 1 }], [leaf(54, 54, 108, 38, 7), 'f', { c: '#f0b3c1', b: 1, h: 1 }], ['M60 56L82 62M60 59L78 66', 's', { w: .5, cut: 1 }], ['M22 15C17 18 16 24 18 29L14 37C22 36 27 30 28 24Z', 'f', { c: IVORY }], ['M18 29L14 37C20 36 24 32 26 28Z', 'd'], [C('21 17 25 11 32 12 34 18 30 24 24 23'), 'f', { c: ROSE }], [ring(27, 16.6, 1.1), 'd']]],
    ['hummingbird', 'יונק דבש', [...fan(46, 40, [[8, 40, 6], [22, 46, 6], [36, 48, 6], [50, 44, 6]], { c: SKY, h: 1 }), ...fan(62, 66, [[140, 32, 3.6], [152, 34, 3.6], [164, 31, 3.6]], { c: TEAL, b: 1, h: 1 }), [C('24 31 30 24 38 24 46 32 58 46 66 62 66 70 56 66 44 58 34 46 28 38'), 'f', { c: GREEN, h: 1 }], [C('28 37 36 38 42 48 38 51 32 44'), 'f', { c: RED, b: 1 }], [ring(33, 30, 1.6), 'd'], [P('25 31 14 30 2 33'), 's', { w: 1.2 }], [leaf(44, 38, 62, 32, 6), 'f', { c: '#c6dde9', b: 1, h: 1 }]]],
    ['robin', 'ציפור על ענף', [['M2 80C26 74 58 84 98 74M70 79C78 86 86 88 94 88', 's', { w: 1.3 }], [leaf(18, 77, 30, 16, 4), 'f', { c: GREEN, b: 1, h: 1 }], [leaf(88, 88, 120, 12, 3.4), 'f', { c: GREEN, b: 1 }], ['M44 66L42 78M52 67L52 79', 's'], [C('22 32 30 22 42 22 50 32 62 42 74 52|94 64|90 69|70 66 54 69 38 66 27 54 23 42'), 'f', { c: '#a88a6a', h: 1 }], [C('23 38 34 44 42 56 40 66 28 55'), 'f', { c: '#d9743c', b: 0 }], [leaf(44, 38, 118, 38, 9), 'f', { c: '#8f7355', b: 1, h: 1 }], ['M52 45L70 57M50 50L64 58', 's', { w: .5, cut: 1 }], [ring(33, 31, 1.7), 'd'], ['M22.6 31L12 35L23 38Z', 'f', { c: GOLD, b: 1 }]]]
  ];
  const TENT = ['30 56 24 70 34 82 28 96', '39 58 36 74 44 86 40 98', '46 58 48 74 45 86 48 97'];
  const SEA = [
    ['whale-tail', 'זנב לווייתן', [[S('|50 30|58 18 76 10 97 14|90 28 72 36 58 44|56 58 62 78|50 78|'), 'f', { c: BLUE, b: 1, h: 1 }], ['M54 34C66 28 78 20 90 18M50 32V70', 's', { m: 1, w: .5, cut: 1 }], ['M14 78Q22 72 30 78T46 78T62 78T78 78T94 78M4 85Q12 79 20 85T36 85T52 85T68 85T84 85M22 92Q30 86 38 92T54 92T70 92', 's', { w: .8 }], [ring(26, 62, 1.2), 'd'], [ring(76, 58, 1.2), 'd'], [ring(70, 68, .9), 'd']]],
    ['whale', 'לווייתן', [[C('4 54 10 38 30 30 52 34 68 46 82 44|84 34 78 24|90 28 93 36|98 26 100 34|96 46 88 54 74 62 54 72 28 72 10 66'), 'f', { c: BLUE, b: 0, h: 1 }], [P('5 58 22 60 40 62 58 66'), 's', { w: .8 }], ['M12 64L26 71M20 62L36 72M30 62L46 72', 's', thin], [ring(20, 51, 1.6), 'd'], [C('36 62 42 74 52 84|52 70 46 62'), 'f', { c: '#3c678d', b: 1, h: 1 }], [sparkle(50, 46, 5, .12), 'f', { c: GOLD, b: 1 }], [sparkle(64, 54, 3, .12), 'f', { c: GOLD, b: 1 }], ['M28 30C28 22 24 16 18 16M28 30C28 22 33 16 38 18', 's']]],
    ['jellyfish', 'מדוזה', [...TENT.map(t => [P(t), 's', { m: 1, w: .7 }]), [tube('42 52 38 66 46 78 42 92', 7, 1), 'f', { m: 1, c: LILAC, h: 1 }], [S('50 8 68 12 80 28 84 48|76 54 70 48|63 56 57 50|50 57|'), 'f', { c: LILAC, b: 0, h: 1 }], [S('50 16 62 19 70 32 72 42 50 45'), 's', { w: .55 }], ['M50 16V45M42 18C36 28 36 36 37 44M58 18C64 28 64 36 63 44', 's', thin], [ring(14, 24, 1.2), 'd'], [ring(90, 62, 1.4), 'd'], [ring(8, 66, .9), 'd']]],
    ['koi', 'דג קוי', [...at([[C('48 78 38 88 34 99|46 95 50 90|58 97 66 97|62 86 53 78'), 'f', { c: CORAL, h: 1 }], [C('40 34 26 40 18 54|32 52 41 46'), 'f', { m: 1, c: IVORY, h: 1 }], [leaf(43, 62, -140, 15, 4), 'f', { m: 1, c: IVORY }], [S('50 4 59 10 63 26 60 48 54 68 50 82'), 'f', { c: IVORY }], [C('41 16 50 12 60 17 61 26 50 30 40 26'), 'f', { c: '#e0663c', b: 1, h: 1, w: .6 }], [C('42 44 52 42 58 50 55 60 45 58'), 'f', { c: '#e0663c', b: 1, h: 1, w: .6 }], ['M40 34Q43 38 46 34Q50 38 54 34Q57 38 60 34M41 40Q45 44 48 40Q52 44 56 40M45 64Q50 68 55 64M46 70Q50 74 54 70', 's', thin], [ring(43.5, 12, 1.3), 'd', { m: 1 }], ['M46 5C42 2 38 3 36 1', 's', { m: 1, w: .6 }]], 50, 50, 1, 28)]],
    ['turtle', 'צב ים', [[C('68 30 84 20 98 26|92 40 80 48 72 46'), 'f', { m: 1, c: GREEN, h: 1 }], [C('66 74 78 78 84 92|70 92 60 84'), 'f', { m: 1, c: GREEN, h: 1 }], [S('50 4 58 7 59 18 55 26 50 26'), 'f', { c: GREEN, h: 1 }], [ring(45.5, 11, 1.1), 'd', { m: 1 }], [S('50 20 68 26 77 46 70 72 50 90'), 'f', { c: TEAL }], [S('50 25 65 30 72 47 66 69 50 84'), 's', thin], ...[37, 53, 69].map(y => [star(3, 9, 9, 30).replace(/./, 'M') && `M50 ${y - 8}L57 ${y - 4}V${y + 4}L50 ${y + 8}L43 ${y + 4}V${y - 4}Z`, 'f', { c: '#a9d2cf', b: 1, h: 1 }]), ['M57 33L66 31M57 41L72 45M57 49L72 48M57 57L70 60M57 65L67 68M57 73L62 75', 's', { m: 1, ...thin }]]],
    ['octopus', 'תמנון', [...['42 50 28 54 10 50 6 36 14 30 19 37', '42 54 26 66 8 66 4 78 13 84 18 77', '45 56 34 74 22 82 24 94 34 95 34 87', '48 58 46 76 40 86 46 97 54 92'].map(t => [tube(t, 9, 1.4), 'f', { m: 0, c: CORAL, b: 0, h: 1 }]), ...['58 50 72 54 90 50 94 36 86 30 81 37', '58 54 74 66 92 66 96 78 87 84 82 77', '55 56 66 74 78 82 76 94 66 95 66 87'].map(t => [tube(t, 9, 1.4), 'f', { c: CORAL, h: 1 }]), [S('50 4 66 8 74 24 68 40 62 52 50 60'), 'f', { c: CORAL }], [ring(42, 42, 3.4), 'f', { m: 1, c: IVORY }], [ring(42, 42, 1.4), 'd', { m: 1 }], [ring(44, 16, 1.6), 's', { w: .6 }], [ring(55, 22, 2.2), 's', { w: .6 }], [ring(49, 28, 1.2), 's', { w: .6 }]]],
    ['nautilus', 'נאוטילוס', at((() => { const q = a => 2.1 * Math.exp(.0043 * a), c = a => pol(q(a), a, 55, 54), l = []; for (let a = 0; a <= 720; a += 12) l.push(c(a)); const out = [[`M${l.map(p => p.join(' ')).join('L')}`, 's', { w: 1.1 }], [`M${c(720).join(' ')}L${c(360).join(' ')}`, 's']]; for (let a = 372; a < 712; a += 24) { const [x, y] = c(a), [u, v] = c(a - 360), [mx, my] = pol((q(a) + q(a - 360)) / 2, a + 16, 55, 54); out.push([`M${x} ${y}Q${mx} ${my} ${u} ${v}`, 's', { w: .7 }]); } return out; })(), 54, 61, 1.34)],
    ['shell', 'צדף', [[S('|50 90|60 86|90 48 84 26|76 24 74 16|66 18 62 10|55 13 50 7|'), 'f', { c: CORAL, h: 1 }], ['M52 88L84 26M51.4 87L74 16M50.6 87L62 10M50 87V7', 's', { m: 1, w: .7 }], [S('|50 82|60 82|66 92|50 95|'), 'f', { c: SAND, b: 1 }], ['M78 40Q74 34 72 36Q66 28 64 31Q58 25 56 28Q52 24 50 26', 's', { m: 1, ...thin }]]],
    ['starfish', 'כוכב ים', [[C([0, 1, 2, 3, 4].map(i => [[47, 0], [28, 12], [17, 36], [28, 60]].map(([r, a]) => pol(r, a + i * 72).join(' ')).join(' ')).join(' ')), 'f', { c: CORAL, b: 0, h: 1 }], [ring(50, 50, 2), 's', { w: .7 }], ...[7, 14, 21, 28, 35, 41].map((r, i) => dots(5, r, 1.5 - i * .16)), ...[[13, 17], [20, 12], [27, 8.6]].flatMap(([r, a]) => [a, -a].map(b => [ring(...pol(r, b), .75), 'd', { n: 5, a: 72 }]))]],
    ['seahorse', 'סוסון ים', [[C('58 40 70 44 74 54|66 58 58 56'), 'f', { c: GOLD, h: 1 }], ['M60 44L72 51M59 49L70 55', 's', thin], [tube('48 20 60 30 58 46 46 58 44 70 52 80 60 79 61 72 57 70', 10, 1.4, 17), 'f', { c: SAND, h: 1 }], [ribs('48 20 60 30 58 46 46 58 44 70 52 80 60 79 61 72 57 70', 14, 2, 17, .2, .9), 's', { w: .55 }], [C('56 24 52 12 42 9 35 15 34 20 20 22|20 26|35 27 44 31 52 30'), 'f', { c: SAND, h: 1 }], [ring(41, 17.5, 1.7), 'd'], ['M44 9L43 2L48 7L52 1L53 9L60 6L57 14L64 15L58 20', 's', { w: .8 }]]],
    ['sailboat', 'מפרשית', [['M50 6V72', 's', { w: 1.2 }], ['M53 10C66 26 76 44 80 64H53Z', 'f', { c: IVORY, h: 1 }], ['M47 18C40 34 30 50 20 64H47Z', 'f', { c: SKY, b: 1, h: 1 }], ['M53 28L67 30M53 46L76 48', 's', thin], ['M12 70H88C84 80 78 86 70 86H28C20 86 14 80 12 70Z', 'f', { c: '#a9794f', b: 0, h: 1 }], ['M15 76H85', 's', thin], ['M50 6L62 9L50 12Z', 'f', { c: RED, b: 1 }], ['M4 90Q12 84 20 90T36 90T52 90T68 90T84 90T100 90M16 96Q24 90 32 96T48 96T64 96T80 96', 's', { w: .8 }]]]
  ];
  const BODY = [['M49 26C47 16 42 10 34 6', 's', { m: 1, w: .6 }], [S('50 24 53 28 53 40 54 56 50 76'), 'd']];
  const INSECTS = [
    ['monarch', 'פרפר מלכותי', [[C('52 40 62 22 80 10 95 10|95 28 86 44 70 52 53 50'), 'f', { m: 1, c: '#e58a3c', h: 1 }], [C('53 51 68 53 80 62 78 78 66 86 57 74'), 'f', { m: 1, c: GOLD, h: 1 }], ['M54 44C66 34 78 24 88 18M56 47C68 42 80 36 90 30M66 33C70 40 72 46 70 52M78 24C82 32 84 38 84 43M56 56C64 60 72 68 72 80M56 60C60 68 64 76 64 84M72 56C70 60 68 62 67 64', 's', { m: 1, w: .7, cut: 1 }], [ring(91, 15, .9), 'd', { m: 1 }], [ring(92, 21, .9), 'd', { m: 1 }], [ring(75, 74, .9), 'd', { m: 1 }], [ring(71, 80, .8), 'd', { m: 1 }], ...BODY]],
    ['moth-moon', 'עש הירח', [[C('53 38 70 24 96 20|96 34 86 48 72 56 54 54'), 'f', { m: 1, c: '#b9a58d', h: 1 }], [C('54 55 70 57 78 68 70 82 58 78 53 66'), 'f', { m: 1, c: SAND, h: 1 }], ['M58 40C72 34 84 30 95 29M57 45C70 44 82 40 91 38', 's', { m: 1, w: .55, cut: 1 }], [ring(76, 42, 5), 'f', { m: 1, c: PLUM, b: 1 }], [ring(76, 42, 2), 'f', { m: 1, c: GOLD }], [ring(66, 69, 3.4), 'f', { m: 1, c: PLUM, b: 1 }], [S('50 28 56 31 57 44 56 62 50 80'), 'f', { c: IVORY, h: 1 }], ['M44 52H56M44 58H56M45 64H55M46 70H54', 's', thin], ['M48 29C45 20 38 14 32 14M46 24L40 24M43 19L37 20M46.5 22L45 16M42 17L40 12', 's', { m: 1, w: .6 }], ...at([[CRESCENT, 'f', { c: LILAC, b: 1, h: 1 }]], 50, 7, .15, -90)]],
    ['luna-moth', 'עש לונה', [[C('53 34 70 18 94 14|92 28 78 42 55 46'), 'f', { m: 1, c: '#a9cf9f', h: 1 }], [C('55 46 70 46 74 58 66 70 70 84 78 97|64 90 58 74 53 58'), 'f', { m: 1, c: '#c4e0b8', h: 1 }], ['M56 35C70 26 82 20 92 17', 's', { m: 1, w: .6, cut: 1 }], [ring(74, 30, 3.4), 'f', { m: 1, c: GOLD, b: 1 }], [ring(65, 57, 3), 'f', { m: 1, c: GOLD, b: 1 }], [S('50 27 55 30 55 44 53 56 50 62'), 'f', { c: IVORY, h: 1 }], ['M48 28C44 20 38 17 32 18M45 23L40 25M42 20L38 22', 's', { m: 1, w: .6 }]]],
    ['dragonfly', 'שפירית', [[leaf(52, 34, 72, 46, 6), 'f', { m: 1, c: SKY, h: 1 }], [leaf(52, 40, 104, 42, 6.4), 'f', { m: 1, c: '#c6dde9', h: 1 }], ['M54 33.6L92 21M58 34L78 30M60 30L76 26M54 41L90 49.6M60 45L78 49M60 41L80 44', 's', { m: 1, w: .45 }], [S('50 26 56 29 56 42 53 48 50 49'), 'f', { c: TEAL, b: 1, h: 1 }], ...[0, 1, 2, 3, 4, 5].map(i => [C(`${47.4 + i * .2} ${49 + i * 7.6} ${52.6 - i * .2} ${49 + i * 7.6} ${52.8 - i * .2} ${56 + i * 7.6} ${47.2 + i * .2} ${56 + i * 7.6}`), 'f', { c: TEAL, b: i % 2, h: 1 }]), [ring(46, 23, 4), 'f', { m: 1, c: GREEN, b: 1 }], ['M49 19L46 13', 's', { m: 1, w: .6 }]]],
    ['scarab', 'חרפושית', [['M66 42L82 32L84 22M70 60L90 58L96 66M66 76L82 84L82 96', 's', { m: 1, w: 1.2 }], [S('50 34 66 36 74 52 70 76 50 92'), 'f', { c: TEAL, b: 0, h: 1 }], ['M50 40V92', 's'], ['M56 44C62 56 62 72 56 86M64 44C70 56 68 70 62 82', 's', { m: 1, ...thin }], [S('50 24 64 26 70 38 50 42'), 'f', { c: '#2d6a68', b: 1, h: 1 }], [S('|50 14|54 18|60 16|61 26 50 28'), 'f', { c: TEAL, h: 1 }], around(1, ring(50, 6, 5), 'f', { c: GOLD, b: 1 })]],
    ['ladybug', 'פרת משה רבנו', [['M72 38L84 32M76 56L90 56M70 74L82 82', 's', { m: 1, w: 1.1 }], [S('50 26 68 30 78 48 74 72 50 88'), 'f', { c: RED, h: 1 }], [S('50 12 60 15 66 26 60 33 50 34'), 'f', { c: '#2b2d38', b: 1, h: 1 }], ['M50 34V88', 's'], [ring(36, 48, 5), 'd', { m: 1 }], [ring(32, 64, 3.6), 'd', { m: 1 }], [ring(43, 73, 3.8), 'd', { m: 1 }], [ring(43, 40, 0), 'd'], ['M46 13C44 7 40 4 35 4', 's', { m: 1, w: .7 }]]],
    ['honeycomb', 'חלת דבש', [...[[50, 50], [50, 25.8], [71, 37.9], [71, 62.1], [50, 74.2], [29, 62.1], [29, 37.9]].map(([x, y], i) => [`M${[0, 60, 120, 180, 240, 300].map(a => pol(13, a + 30, x, y).join(' ')).join('L')}Z`, 'f', { c: i % 2 ? GOLD : '#f0c56b', b: i === 2 || i === 5, h: i % 2 }]), ['M29 75V86M50 87.4V92', 's', thin], [C('29 84 27 89 29 93 31 89'), 'f', { c: GOLD, b: 1 }], ...at([[C('47 46 24 20 8 30 28 52'), 'f', { m: 1, c: IVORY, h: 1 }], [S('50 32 60 40 62 58 50 84'), 'f', { c: GOLD }], ['M39 50Q50 55 61 50M39 60Q50 65 61 60M43 70Q50 74 57 70', 's', { w: 2.2 }], [ring(50, 30, 8), 'd']], 76, 18, .34, 40)]],
    ['web', 'קורי עכביש', [around(8, ray(0, 46), 's', { w: .6 }), ...[12, 21, 30, 39].map(r => { const [x1, y1] = pol(r, 0), [x2, y2] = pol(r, 45), [qx, qy] = pol(r * .72, 22.5); return around(8, `M${x1} ${y1}Q${qx} ${qy} ${x2} ${y2}`, 's', { w: .7 }); }), ['M50 50V62', 's', thin], ...at([['M44 40L24 26L14 38M43 47L18 44L8 58M43 54L20 62L16 80M45 60L32 76L34 94', 's', { m: 1, w: 1 }], [ring(50, 42, 9), 'd'], [S('50 48 64 54 64 74 50 86'), 'd']], 50, 68, .3)]]
  ];
  const SKULL = [[S('50 6 72 10 86 28 85 46 78 58|72 64 70 74|65 76 63 90 50 93'), 'f', { c: IVORY, h: 1 }], [C('29 40 38 36 44 44 42 54 32 57 25 50'), 'd', { m: 1 }], ['M50 54L45 65L49 65L50 62L51 65L55 65Z', 'd'], ['M35 74H65M35 81H65M41 74V89M47 74V91M53 74V91M59 74V89', 's', { w: .7 }], ['M70 22C74 28 76 34 76 40M30 62C34 66 36 70 36 74M70 62C66 66 64 70 64 74', 's', thin]];
  const FIGURES = [
    ['skull', 'גולגולת', SKULL],
    ['skull-flowers', 'גולגולת ופרחים', [...at(SKULL, 50, 54, .9), [leaf(22, 26, -70, 20, 5), 'f', { c: GREEN, b: 1, h: 1 }], [leaf(78, 26, 70, 20, 5), 'f', { c: GREEN, b: 1, h: 1 }], [leaf(30, 14, -30, 15, 4), 'f', { c: GREEN, b: 1 }], [leaf(70, 14, 30, 15, 4), 'f', { c: GREEN, b: 1 }], ...at(BLOSSOM, 26, 24, .36, 10), ...at(BLOSSOM, 74, 24, .36, -10), ...at(DAISY, 50, 17, .36)]],
    ['lady-flowers', 'אישה ופרחים', [[C('34 34 24 52 26 74 18 92|38 90 42 70'), 'f', { m: 1, c: '#8f6c49', b: 1, h: 1 }], ['M44 74V90C38 94 30 94 24 98M56 74V90C62 94 70 94 76 98', 's'], [S('50 24 64 28 68 44 64 62 56 74 50 78'), 'f', { c: '#f3dcc8' }], ['M35 50Q40 55 46 51M37 53L35 55M40 54L39 57M43 53.4L43 56', 's', { m: 1, w: .8 }], ['M34 44Q40 40 46 43', 's', { m: 1, w: .8 }], ['M51 48L52 60L48 61', 's', { w: .7 }], [C('43 67 48 65.4 50 66.4 52 65.4 57 67 50 71'), 'f', { c: RED, b: 1 }], ...[[26, 36, .3, 0], [74, 36, .3, 20], [36, 25, .36, 12], [64, 25, .36, -12]].flatMap(([x, y, s, r]) => at(BLOSSOM, x, y, s, r)), ...at(DAISY, 50, 18, .36), [leaf(20, 28, -40, 14, 4), 'f', { c: GREEN, b: 1 }], [leaf(80, 28, 40, 14, 4), 'f', { c: GREEN, b: 1 }]]],
    ['sun-face', 'פני שמש', [around(12, kite(28, 49, 4.4, .3), 'f', { c: GOLD, b: 1, h: 1 }), around(12, P('50 22 53 17 48 12 51 6'), 's', { r: 15, w: .8 }), [ring(50, 50, 29), 'f', { c: '#f0c56b' }], [ring(50, 50, 26.6), 's', thin], ['M34 46Q39 41 45 45Q39 50 34 46M33 41Q39 35 46 40', 's', { m: 1, w: .7 }], [ring(39.6, 45.4, 1.7), 'd', { m: 1 }], ['M48 44L46 56Q50 59 54 56', 's', { w: .7 }], [C('42 64 47 62 50 63 53 62 58 64 50 68'), 'f', { c: '#d9743c', b: 1 }], [ring(34, 57, 3), 's', { m: 1, w: .4 }]]],
    ['moon-face', 'פני ירח', [['M66 6C36 2 10 24 10 52C10 78 34 98 64 93C52 88 46 80 45 73L41 70L46 67L43 64C46 63 48 62 47 59L38 54C42 48 45 44 45 38C45 24 54 12 66 6Z', 'f', { c: LILAC, h: 1 }], ['M28 42Q34 48 41 43M30 46L28 49M34 47.6L33 51M27 36Q34 30 42 35', 's', { w: .8 }], ['M36 67Q41 69 45 67', 's', { w: .7 }], [ring(29, 60, 4), 's', { w: .4 }], [sparkle(74, 34, 11, .07, .75), 'f', { c: GOLD, b: 1 }], [sparkle(86, 58, 6, .1), 'f', { c: GOLD, b: 1 }], [sparkle(66, 66, 5, .1), 'f', { c: GOLD, b: 1 }], [ring(82, 18, 1.1), 'd'], [ring(76, 80, 1.1), 'd']]],
    ['wings', 'כנפי מלאך', at([...wing({ c: IVORY, h: 1 }, { c: '#dbe8f1', b: 1, h: 1 })].map(([d, m, o]) => [d, m, { ...o, t: [[50, 50, 1.02, 0, 1.25]] }]), 50, 50)],
    ['mask', 'מסכה', [...[[-62, 34], [-44, 40], [-26, 42], [-8, 40]].map(([a, l]) => [leaf(74, 41, a + 40, l * .84, 4.6), 'f', { c: PLUM, b: 1, h: 1 }]), [S('50 44 62 38 80 38 96 46|92 62 76 74 62 70 50 60'), 'f', { c: LILAC, h: 1 }], [C('60 54 70 47 82 52 76 60 66 61'), 'f', { m: 1, c: '#ffffff', b: 0 }], [C('57 54 69 44 86 51 78 63 65 64'), 's', { m: 1, ...thin }], ['M50 44L54 52L50 60L46 52Z', 'f', { c: GOLD, b: 1 }], [ring(90, 49, 1.2), 'd', { m: 1 }], [ring(62, 43, 1), 'd', { m: 1 }], ['M8 50C2 60 8 72 4 84', 's', { w: .7 }]]],
    ['hamsa', 'חמסה', [[S('50 3 55.6 8 56.4 38|58 15 63 11 68.6 15 70 52|77 48 81 40 85 33 92 33|94 46 88 64 76 80 62 91 50 97'), 'f', { c: '#dbe8f1', h: 1 }], ['M28 62Q50 40 72 62Q50 84 28 62Z', 'f', { c: '#ffffff' }], [ring(50, 62, 9.4), 'f', { c: BLUE, h: 1 }], [ring(50, 62, 4), 'd'], ['M50 12V30M62.6 20V38', 's', { m: 1, ...thin }], ['M50 36L53 41L50 46L47 41Z', 'f', { c: BLUE, b: 1 }], ['M50 80L53 85L50 90L47 85Z', 'f', { c: BLUE, b: 1 }], [ring(38.5, 47, 1), 'd', { m: 1 }], [ring(33, 52, .8), 'd', { m: 1 }], [ring(40, 81, 1), 'd', { m: 1 }], [ring(32, 75, .8), 'd', { m: 1 }]]],
    ['astronaut', 'אסטרונאוט', [[S('50 60 70 62 84 74 90 96|50 96|'), 'f', { c: IVORY, h: 1 }], [ring(50, 36, 31), 'f', { c: IVORY }], [ring(19, 38, 5), 'f', { m: 1, c: GREY, b: 1 }], [S('50 16 68 18 76 34 70 52 50 57'), 'f', { c: '#33415c', b: 0, h: 1 }], ...[[40, 30, 6], [60, 42, 4], [58, 26, 3]].map(([x, y, r]) => [sparkle(x, y, r, .1), 'f', { c: GOLD, b: 1 }]), ...at([[CRESCENT, 'f', { c: GOLD, b: 1 }]], 45, 44, .13, -20), ['M34 78H66V92H34Z', 'f', { c: GREY }], [ring(42, 85, 2.4), 'f', { c: RED, b: 1 }], ['M50 82H61M50 87H58', 's', { w: .8 }], ['M22 66C16 74 14 84 14 96', 's', { m: 1, ...thin }]]]
  ];
  const TOOLS = [
    ['tattoo-machine', 'מכונת קעקוע', [['M20 57C8 60 6 70 12 78C18 86 10 94 4 92', 's', { w: .8 }], ['M22 14H62V20H30V54H78V62H22Z', 'f', { c: GREY, h: 1 }], ...[34, 48].flatMap(x => [[`M${x} 30H${x + 10}V54H${x}Z`, 'f', { c: RED, b: 1 }], [`M${x} 34H${x + 10}M${x} 38H${x + 10}M${x} 42H${x + 10}M${x} 46H${x + 10}M${x} 50H${x + 10}`, 's', { w: .55, cut: 1 }], [`M${x + 3} 27H${x + 7}V30H${x + 3}Z`, 'f', { c: GREY }]]), ['M30 22H76V27H30Z', 'f', { c: GOLD, b: 1 }], ['M50 20V8', 's'], [ring(50, 7, 3.4), 'f', { c: GOLD }], ['M71 27V97', 's', { w: 1.1 }], ['M66 42H76V66H66Z', 'f', { c: '#dfe5ea' }], ['M64 66H78V82L74 90H68L64 82Z', 'f', { c: '#7f858f', b: 1, h: 1 }], ['M64 70H78M64 74H78M64 78H78M64 82H78', 's', { w: .6, cut: 1 }], [ring(26, 58, 1.4), 'd'], [ring(71, 58, 1.4), 'd']]],
    ['dagger', 'פגיון', [[S('|50 98|58 82|59 40|50 40|'), 'f', { c: '#dfe5ea', h: 1 }], ['M50 44V90', 's', thin], [S('50 32 64 34 78 30|80 38 66 41 50 42'), 'f', { c: GOLD, b: 1, h: 1 }], [S('|50 12|55 12|56 32|50 32|'), 'f', { c: PLUM, h: 1 }], ['M45 16L56 20M44.6 21L56 25M44.4 26L56 30', 's', thin], [ring(50, 7, 5), 'f', { c: RED, b: 1 }], ...at(BLOSSOM, 50, 37, .22)]],
    ['scissors', 'מספריים', [['M48 56L62 4L55 60Z', 'f', { c: '#dfe5ea', h: 1 }], ['M52 56L38 4L45 60Z', 'f', { c: '#dfe5ea', h: 1 }], [C('46 58 42 68 30 70 22 80 28 94 40 94 46 82 52 62'), 'f', { c: GOLD, b: 1, h: 1 }], [C('54 58 58 68 70 70 78 80 72 94 60 94 54 82 48 62'), 'f', { c: GOLD, b: 1, h: 1 }], [C('39 74 30 78 29 86 36 90 41 82'), 'f', { m: 1, c: '#ffffff' }], [ring(50, 58, 1.8), 'f', { c: '#ffffff' }]]],
    ['needle', 'מחט וחוט', [['M86 8L20 82L16 88L23 84L90 12C92 8 90 5 86 8Z', 'f', { c: '#dfe5ea', b: 1 }], ['M86 10L80 17', 's', { w: 1, cut: 1 }], ['M84 13C60 2 40 14 44 30C48 44 66 40 62 28C58 18 34 22 26 38C18 54 34 66 46 58C54 52 62 60 58 70C52 84 70 92 88 80', 's', { w: .8 }], ...at([[HEART, 'f', { c: RED, b: 1 }]], 82, 64, .2)]],
    ['hourglass', 'שעון חול', [[S('50 14 70 14|70 26 64 38 53 50|64 62 70 74 70 86|50 86|'), 'f', { c: '#eef5fa' }], [S('|50 50|60 40 64 32 50 34|'), 'f', { c: GOLD, b: 1, h: 1 }], [S('|50 68|58 76 68 84|50 84|'), 'f', { c: GOLD, b: 1, h: 1 }], ['M50 50V68', 's', thin], [S('|50 8|74 8|74 14|50 14|'), 'f', { c: '#a9794f', b: 1, h: 1 }], [S('|50 86|74 86|74 92|50 92|'), 'f', { c: '#a9794f', b: 1, h: 1 }], ['M27 14V86', 's', { m: 1 }]]],
    ['lantern', 'עששית', [[ring(50, 9, 6), 's'], [S('|50 15|58 20|66 30|50 30|'), 'f', { c: GOLD, b: 1, h: 1 }], [S('|50 30|66 30|72 78|50 78|'), 'f', { c: '#fdf3dc' }], ['M39 30L36 78', 's', { m: 1, ...thin }], [S('|50 78|76 78|78 88|50 88|'), 'f', { c: GOLD, b: 1, h: 1 }], ['M50 42C52 50 58 54 58 62C58 68 54 71 50 71C46 71 42 68 42 62C42 54 48 50 50 42Z', 'f', { c: '#e0663c', b: 1, h: 1 }], ['M50 71V78', 's'], ['M80 46L90 42M81 56H92M80 66L90 70', 's', { m: 1, ...thin }]]],
    ['camera', 'מצלמה', [['M8 30H28L34 20H66L72 30H92V80H8Z', 'f', { c: GREY, h: 1 }], ['M8 40H92M8 70H92', 's', thin], [ring(50, 54, 20), 'f', { c: '#7f858f', b: 1 }], [ring(50, 54, 15), 'f', { c: '#dbe8f1' }], [ring(50, 54, 9), 'f', { c: BLUE, b: 1, h: 1 }], [P('42 52 44 47 49 45'), 's', { w: .7 }], ['M14 24H24V30H14Z', 'f', { c: RED, b: 1 }], [ring(82, 35, 2), 'f', { c: GOLD, b: 1 }]]],
    ['key-ornate', 'מפתח עתיק', [['M50 44V96', 's', { w: 2.2 }], ['M50 80H66V94H60V89H56V94H50Z', 'f', { c: GOLD, b: 1, h: 1 }], [ring(50, 18, 11), 'f', { c: GOLD, h: 1 }], [ring(34, 32, 8.4), 'f', { m: 1, c: GOLD, h: 1 }], [ring(50, 18, 6), 'f', { c: '#fff' }], [ring(34, 32, 4), 'f', { m: 1, c: '#fff' }], ['M50 28L56 36L50 46L44 36Z', 'f', { c: RED, b: 1 }], ['M43 48H57V52H43ZM45 56H55V59H45Z', 'f', { c: GOLD, b: 1 }]]],
    ['candle', 'נר', [['M50 6C53 16 60 21 60 30C60 37 55 40 50 40C45 40 40 37 40 30C40 21 47 16 50 6Z', 'f', { c: GOLD, b: 1, h: 1 }], ['M50 22C52 28 54 29 54 33C54 36 52 38 50 38C48 38 46 36 46 33C46 29 48 28 50 22Z', 'f', { c: '#fdf3dc' }], ['M50 38V47', 's'], ['M40 48C44 45 56 45 60 48V80H40Z', 'f', { c: IVORY, h: 1 }], ['M40 50C44 53 42 60 45 60C48 60 46 52 50 52C54 52 53 66 56 66C59 66 57 53 60 50', 's', { w: .7 }], ['M22 80H78C76 88 68 92 50 92C32 92 24 88 22 80Z', 'f', { c: GOLD, b: 1, h: 1 }], [C('78 82 88 80 90 88 80 89'), 's'], ['M66 22L74 18M67 31H76M34 22L26 18M33 31H24', 's', thin]]],
    ['book', 'ספר פתוח', [['M50 82C38 74 20 74 6 78V36C20 32 38 32 50 40C62 32 80 32 94 36V78C80 74 62 74 50 82Z', 'f', { c: IVORY }], ['M50 40V82', 's'], ['M14 46Q28 42 42 48M14 54Q28 50 42 56M14 62Q28 58 42 64', 's', { m: 1, ...thin }], ['M6 82C20 78 38 78 50 86C62 78 80 78 94 82', 's', { w: .8 }], ...at(sprig([[50, 98], [48, 70], [54, 40], [50, 8]], 6, 20, 4.6), 50, 24, .4), [sparkle(28, 20, 5, .1), 'f', { c: GOLD, b: 1 }], [sparkle(72, 16, 6, .1), 'f', { c: GOLD, b: 1 }], [ring(38, 10, 1), 'd'], [ring(64, 28, 1), 'd']]],
    ['teacup', 'ספל תה', [['M76 42C94 38 96 64 70 66', 's', { w: 2 }], ['M16 36H78C78 60 68 78 47 78C26 78 16 60 16 36Z', 'f', { c: '#f0b3c1', h: 1 }], ['M17 42H77.4', 's', thin], ['M6 82H88C80 90 66 91 47 91C28 91 14 90 6 82Z', 'f', { c: ROSE, b: 1, h: 1 }], ['M36 30C32 24 40 20 36 12M47 30C43 22 51 18 47 8M58 30C54 24 62 20 58 12', 's', { w: .7 }], ...at(BLOSSOM, 47, 59, .28)]],
    ['umbrella', 'מטרייה', [['M50 12V84C50 94 64 94 64 84', 's', { w: 1.4 }], [S('50 14 74 20 90 36 95 54|86 48 78 48 73 54|64 48 56 48 50 54|'), 'f', { c: RED, b: 0, h: 1 }], ['M50 14C62 24 70 38 73 54M50 14V54', 's', { m: 1, w: .7 }], ['M50 14V6', 's'], ...[[14, 66], [30, 74], [78, 70], [90, 80], [22, 88], [76, 90]].map(([x, y]) => [`M${x} ${y}C${x - 2} ${y + 4} ${x - 1.6} ${y + 7} ${x} ${y + 7}C${x + 1.6} ${y + 7} ${x + 2} ${y + 4} ${x} ${y}Z`, 'f', { c: SKY, b: 1 }])]]
  ];
  const ROSE_HEAD = [around(5, C('50 46 28 36 26 14 42 5 50 8 58 5 74 14 72 36'), 'f', { c: '#d95068', h: 1 }), around(5, C('50 48 34 40 33 24 44 17 56 17 67 24 66 40'), 'f', { r: 36, c: RED, b: 1, h: 1 }), around(3, C('50 50 38 46 36 34 46 27 58 29 64 38 60 48'), 'f', { c: '#d95068', h: 1 }), [ring(50, 50, 11), 'f', { c: RED, b: 0, h: 1 }], [P('42 54 46 60 56 59 60 50 55 42 46 43 44 50 48 55 54 52 53 47 49 48'), 's', { w: .8 }]];
  const MORE_PLANTS = [
    ['rose', 'ורד', ROSE_HEAD],
    ['rose-stem', 'ורד על גבעול', [[P('50 40 54 60 48 78 52 99'), 's', { w: 1.2 }], ...[[51, 60, 62, 26, 7], [49.5, 74, -60, 28, 7.4], [49, 84, 58, 22, 6]].flatMap(([x, y, a, l, w]) => [[leaf(x, y, a, l, w), 'f', { c: GREEN, b: 1, h: 1 }], [vein(x, y, a, l * .85), 's', { w: .5, cut: 1 }]]), ['M53 54L57 52M49 70L45 68M50 90L54 88', 's', { w: .8 }], ...at(ROSE_HEAD, 50, 26, .52)]],
    ['sunflower', 'חמנייה', [around(16, petal(16, 47, 5.4, .5), 'f', { r: 11.25, c: '#e8b23f', h: 1 }), around(16, petal(16, 43, 5, .5), 'f', { c: GOLD, h: 1 }), around(16, ray(22, 34), 's', { w: .45 }), [ring(50, 50, 19), 'f', { c: '#7a5535', b: 0 }], ...Array.from({ length: 90 }, (_, i) => [ring(...pol(1.86 * Math.sqrt(i), i * 137.508), f2(.45 + i * .004)), 'd'])]],
    ['monstera', 'עלה מונסטרה', [['M50 60V98', 's', { w: 1.2 }], [S('|50 14|60 6 76 10|66 24|84 20 92 32|70 38|92 42 92 56|70 52|86 64 80 76|64 64|68 80 60 84|50 70|'), 'f', { c: GREEN, b: 1, h: 1 }], ['M50 14V72M50 30L66 18M50 42L78 29M50 54L80 48M50 64L72 68', 's', { m: 1, w: .55, cut: 1 }]]],
    ['cactus', 'קקטוס', [[C('42 42 28 42 23 38 23 28 18 23 13 28 13 40 20 51 42 51'), 'f', { c: GREEN, h: 1 }], [C('58 50 72 50 78 46 78 38 83 33 88 38 88 50 80 59 58 59'), 'f', { c: GREEN, h: 1 }], [S('50 8 62 12 65 26 64 72|50 72|'), 'f', { c: '#6f9a6b', b: 0, h: 1 }], ['M44 14V70M50 9V72M56 14V70', 's', { w: .5 }], [S('|50 72|76 72|70 96|50 96|'), 'f', { c: '#c77238', b: 1, h: 1 }], ['M25 78H75', 's', { w: .7, cut: 1 }], ...at(BLOSSOM, 50, 8, .2), ...at(BLOSSOM, 83, 32, .14)]],
    ['mushrooms', 'פטריות', [[C('44 46 46 66 42 88|60 88|56 66 58 46'), 'f', { c: IVORY, h: 1 }], [C('16 48 22 26 50 10 78 26 84 48|50 53'), 'f', { c: RED, b: 1, h: 1 }], ...[[36, 34, 4], [54, 24, 5], [68, 38, 3.6], [50, 42, 2.8], [28, 43, 2.2]].map(([x, y, r]) => [ring(x, y, r), 'f', { c: '#fff' }]), ['M24 50Q50 58 76 50', 's', thin], [C('76 70 77 80 75 88|85 88|83 80 84 70'), 'f', { c: IVORY }], [C('66 71 70 60 80 55 90 60 94 71|80 74'), 'f', { c: RED, b: 1, h: 1 }], ['M10 88H96M20 88L17 78M24 88L25 76M28 88L32 80M66 88L64 80', 's', { w: .8 }]]],
    ['wheat', 'שיבולים', [[-14, 0], [0, -6], [14, 0]].flatMap(([d, top]) => { const p = [[50 + d * .1, 98], [50 + d * .3, 70], [50 + d, 50], [50 + d * 2, 12 + top]], o = [[curve(p), 's', { w: .8 }]]; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const [x, y, a] = bez(p, .5 + i * .085); o.push([leaf(x, y, a + s * 26, 11, 3), 'f', { c: GOLD, b: 1, h: 1 }], [vein(...pol(11, a + s * 26, x, y), a + s * 12, 7), 's', { w: .4 }]); } const [x, y, a] = bez(p, 1); o.push([leaf(x, y, a, 10, 2.6), 'f', { c: GOLD, b: 1 }]); return o; })],
    ['dandelion', 'סביון', [[P('46 99 50 76 46 54 44 40'), 's'], ...at([around(26, ray(5, 34), 's', { w: .4 }), around(26, 'M50 16L46 11M50 16L54 11M50 16V9', 's', { w: .5 }), around(16, ray(5, 24), 's', { w: .4, r: 7 }), around(16, 'M50 26L47 22M50 26L53 22M50 26V20', 's', { w: .5, r: 7 }), [ring(50, 50, 5), 'd']], 42, 34, .78), ...[[78, 26, 40], [88, 44, 60], [76, 54, 50], [92, 14, 30]].map(([x, y, a]) => at([['M50 70V50M50 50L40 38M50 50L60 38M50 50V34M50 50L45 35M50 50L55 35', 's', { w: .6 }], [ring(50, 72, 3), 'd']], x, y, .3, a)).flat()]],
    ['pine', 'עץ אורן', [['M47 82H53V97H47Z', 'f', { c: '#a9794f', b: 1 }], [S('|50 50|64 62|60 63|80 84|50 84|'), 'f', { c: GREEN, b: 1, h: 1 }], [S('|50 28|62 42|58 43|74 64|50 64|'), 'f', { c: GREEN, h: 1 }], [S('|50 4|64 30|60 29|68 44|50 44|'), 'f', { c: GREEN, b: 1, h: 1 }], ['M28 97H72', 's', { w: .8 }]]],
    ['wreath', 'זר עלים', [[ring(50, 50, 36), 's', { w: .7 }], ...Array.from({ length: 22 }, (_, i) => { const a = i * 360 / 22, [x, y] = pol(36, a); return [[leaf(x, y, a + 62, 14, 3), 'f', { c: GREEN, b: 1, h: 1 }], [leaf(x, y, a + 118, 13, 3), 'f', { c: TEAL, h: 1 }]]; }).flat(), ...at(BLOSSOM, 50, 86, .3), ...at(BLOSSOM, 36, 83, .22), ...at(BLOSSOM, 64, 83, .22)]],
    ['lily-valley', 'שושנת העמקים', [[C('30 98 14 70 18 40 34 14|44 44 42 74'), 'f', { c: GREEN, b: 1, h: 1 }], ['M31 94C28 70 28 44 33 22M36 90C36 70 36 54 35 40', 's', { w: .5, cut: 1 }], [P('36 98 46 66 58 34 78 22'), 's'], ...[[49, 58, 0], [55, 44, 4], [63, 32, 2], [72, 25, 0], [80, 21.6, -4]].flatMap(([x, y, d], i) => { const s = .26 - i * .025; return [[`M${x} ${y}Q${x + 6} ${y - 2} ${x + 8} ${y + 7}`, 's', { w: .6 }], ...at([[S('50 14 70 20 76 50 84 72|68 68 60 80|50 70|'), 'f', { c: IVORY, h: 1 }]], x + 8, y + 16 - i, s + .04)]; })]],
    ['tulips', 'צבעונים', [...[[50, 50, 28, 0, .44], [47, 28, 36, -12, .38], [53, 72, 36, 12, .38]].flatMap(([x0, x1, y, r, s]) => [[curve([[x0, 98], [x0, 78], [x1, 66], [x1, y]]), 's'], ...at([[C('28 20 24 50 34 72 50 76 66 72 76 50 72 20|60 36|50 12|40 36'), 'f', { c: ROSE, h: 1 }], [C('50 76 38 62 38 40|50 12|62 40 62 62'), 'f', { c: RED, b: 1, h: 1 }]], x1, y - 4, s, r)]), [leaf(47, 96, -30, 42, 7), 'f', { c: GREEN, b: 1, h: 1 }], [leaf(53, 96, 30, 42, 7), 'f', { c: GREEN, b: 1, h: 1 }]]]
  ];
  const MORE_SKY = [
    ['eclipse', 'ליקוי חמה', [around(36, ray(31, 44), 's', { w: .5 }), around(12, kite(29, 49, 1.8, .2), 'f', { c: GOLD, b: 1 }), [ring(50, 50, 28), 'f', { c: GOLD, h: 1 }], [ring(54, 47, 22), 'f', { c: '#33415c', b: 1, h: 1 }], [ring(50, 50, 30), 's', { w: .4 }]]],
    ['sunrise', 'זריחה בים', [['M50 10V24M28 16L35 28M72 16L65 28M12 32L24 40M88 32L76 40', 's'], ['M39 11L43 25M61 11L57 25M19 23L29 33M81 23L71 33', 's', thin], ['M22 60A28 28 0 0 1 78 60Z', 'f', { c: GOLD, b: 1, h: 1 }], ['M4 60H96', 's'], ['M10 68Q18 63 26 68T42 68T58 68T74 68T90 68M20 76Q28 71 36 76T52 76T68 76T84 76M32 84Q40 79 48 84T64 84M42 91H58', 's', { w: .7 }]]],
    ['balloon', 'כדור פורח', [[S('50 4 72 10 82 32 74 52 58 70|50 70|'), 'f', { c: CORAL, h: 1 }], [S('50 4 60 14 65 34 60 54 54 70|50 70|'), 'f', { c: IVORY }], [S('50 4 54 16 56 36 54 54 51.6 70|50 70|'), 'f', { c: RED, b: 1, h: 1 }], ['M43 70L45 82M57 70L55 82', 's', { w: .6 }], ['M42 82H58L56 94H44Z', 'f', { c: '#a9794f', b: 1, h: 1 }], ...at([['M24 74C8 74 6 54 22 52C20 34 42 28 50 42C58 28 80 34 78 50C94 50 94 74 78 74Z', 'f', { c: SKY }]], 16, 72, .26), ...at([['M24 74C8 74 6 54 22 52C20 34 42 28 50 42C58 28 80 34 78 50C94 50 94 74 78 74Z', 'f', { c: SKY }]], 86, 58, .22), [ring(12, 30, 1), 'd'], [ring(90, 22, 1), 'd']]],
    ['night-window', 'חלון ללילה', [['M18 96V46C18 22 32 6 50 6C68 6 82 22 82 46V96Z', 'f', { c: '#33415c', b: 0 }], ['M23 91V46C23 26 35 11 50 11C65 11 77 26 77 46V91Z', 'f', { c: '#dbe3f1' }], ...at([[CRESCENT, 'f', { c: GOLD, b: 1, h: 1 }]], 47, 34, .26, -20), [sparkle(60, 30, 5, .1), 'f', { c: GOLD, b: 1 }], [sparkle(36, 52, 3.4, .1), 'f', { c: GOLD, b: 1 }], [ring(64, 46, .9), 'd'], [ring(56, 20, .8), 'd'], ['M23 78L38 58L48 70L60 54L77 78V91H23Z', 'f', { c: PLUM, b: 1, h: 1 }], ['M12 96H88', 's', { w: 1.4 }]]]
  ];
  /* ---------- bolder designs ----------
     Heavier flash-style motifs, mixed in among the fine ones of every category (see the end of the file).
     Their lines are thicker, and k = solid black in every style but colour; a line with cut is carved out of that black. */
  const K = (c, more) => ({ k: 1, c, ...more });
  const STEEL = '#8d949e', BONE = '#f3ead6', BLOOD = '#9b1c24', RUST = '#a8552e', DARK = '#3a3f4a', WOOD = '#8a5f3c';
  const BLADE = (y0, y1, w) => [[`M50 ${y0}L${50 + w} ${y0 + w * 1.7}V${y1}H${50 - w}V${y0 + w * 1.7}Z`, 'f', { c: '#dfe5ea' }], [`M50 ${y0}V${y1}L${50 - w} ${y1}V${y0 + w * 1.7}Z`, 'f', K(STEEL)]];
  const SWORD = [...BLADE(2, 70, 6), ['M26 68L34 70H66L74 68L72 77L66 76H34L28 77Z', 'f', K(GOLD)], ['M45 76H55V90H45Z', 'f', { c: WOOD }], ['M45 79L55 83M45 84L55 88', 's', { w: .8 }], [ring(50, 94, 4.6), 'f', K(GOLD)]];
  const AXE = [['M46.5 10H53.5L52.5 96H47.5Z', 'f', { c: WOOD }], ['M48 62L52 66M48 70L52 74M48 78L52 82M48 86L52 90', 's', { w: .8 }], [C('47 18|36 16 22 6|16 20 16 34 22 48|36 40 47 38|'), 'f', K(STEEL)], ['M21 13C25 24 25 32 21 41', 's', { cut: 1 }], ['M53 20L70 25L53 34Z', 'f', K(STEEL)], ['M45 16H55V40H45Z', 'f', { c: DARK }]];
  const HORN = (d) => [d, 'f', { m: 1, ...K(BONE) }];
  const BONE_BAR = [[tube('14 14 86 86', 7, 7), 'f', { c: BONE }], ...[[11, 17], [17, 11], [83, 89], [89, 83]].map(([x, y]) => [ring(x, y, 5.4), 'f', { c: BONE }]), [tube('15 15 85 85', 6, 6), 'f', { c: BONE, w: .01 }]];

  const BOLD = {
    mini: [
      ['barbed-wire', 'תיל דוקרני', [['M2 46C14 40 22 56 34 50C46 44 54 60 66 52C78 44 88 56 98 50M2 54C14 60 22 44 34 50C46 56 54 40 66 48C78 56 88 44 98 50', 's', { w: 1.3 }], ...[18, 50, 82].flatMap(x => [[`M${x - 9} 34L${x - 2} 46L${x - 5} 49ZM${x + 9} 66L${x + 2} 54L${x + 5} 51ZM${x + 9} 34L${x + 5} 49L${x + 2} 46ZM${x - 9} 66L${x - 5} 51L${x - 2} 54Z`, 'f', K(STEEL)], [ring(x, 50, 4), 'f', K(DARK)]])]],
      ['axe', 'גרזן', at(AXE, 50, 50, 1, 20)],
      ['sword', 'חרב', at(SWORD, 50, 50, 1, 0)],
      ['shield', 'מגן', [[S('|50 4|72 12 90 10|90 44 78 74 50 96|'), 'f', { c: STEEL }], [S('|50 13|70 19 82 18|82 44 72 68 50 85|'), 'f', { c: '#dfe5ea' }], ['M50 13V85C36 76 24 60 20 44V18L30 19Z', 'f', K(BLOOD)], [star(4, 20, 6), 'f', K(GOLD)], [ring(50, 50, 4), 'f', { c: BONE }], ...[[17, 15], [50, 8.6], [83, 15], [16, 46], [84, 46], [50, 91]].map(([x, y]) => [ring(x, y, 1.3), 'd'])]],
      ['spade', 'אס עלה', [[S('|50 4|60 22 90 38 92 58 82 72 66 72 55 64|58 82 68 94|50 94|'), 'f', K(DARK)], [S('|50 24|58 36 74 46 74 58 66 63 55 55 50 50|'), 'f', { c: BONE }], [star(4, 8, 2.6), 'f', K(BLOOD)]]],
      ['dice', 'קוביות', [...at([['M22 22H78V78H22Z', 'f', { c: BONE }], ...[[36, 36], [50, 50], [64, 64]].map(([x, y]) => [ring(x, y, 5.6), 'd'])], 34, 38, .86, -16), ...at([['M22 22H78V78H22Z', 'f', K(BLOOD)], ...[[36, 36], [64, 36], [36, 64], [64, 64], [50, 50]].map(([x, y]) => [ring(x, y, 5.6), 'f', { c: BONE }])], 66, 64, .86, 14)]],
      ['horseshoe', 'פרסה', [['M22 94C2 66 4 8 50 8C96 8 98 66 78 94L62 88C76 66 80 26 50 26C20 26 24 66 38 88Z', 'f', K(STEEL)], ...[[17, 70], [13, 48], [22, 27], [50, 17], [78, 27], [87, 48], [83, 70]].map(([x, y]) => [ring(x, y, 2.6), 'f', { c: BONE }])]]
    ],
    symbols: [
      ['tribal-sun', 'שמש שבטית', [around(8, 'M44 30C42 18 48 8 62 2C55 10 56 16 61 22C66 16 74 15 80 20C70 20 62 25 58 33Z', 'f', K(DARK)), [ring(50, 50, 21), 'f', K(DARK)], [ring(50, 50, 15), 'f', { c: GOLD }], [star(8, 13, 5), 'f', K(RUST)], [ring(50, 50, 3), 'f', { c: BONE }]]],
      ['tribal-blades', 'להבי שבט', [['M50 2C56 20 54 30 50 38C46 30 44 20 50 2ZM50 98C44 80 46 70 50 62C54 70 56 80 50 98Z', 'f', K(DARK)], ['M47 50C38 30 24 26 6 30C22 34 26 40 28 46C20 44 12 46 2 56C18 52 26 56 30 62C24 66 20 72 20 82C28 68 40 66 47 58Z', 'f', { m: 1, ...K(DARK) }], ['M50 36L58 50L50 64L42 50Z', 'f', K(BLOOD)]]],
      ['rune-compass', 'מצפן ויקינגים', [[ring(50, 50, 47), 's', { w: 1.4 }], [ring(50, 50, 41), 's', { w: .6 }], around(8, ray(8, 38), 's', { w: 1.5 }), around(4, 'M43 20H57M45 26H55M42 14L50 20L58 14M50 12V4', 's'), around(4, 'M44 14V22H56V14M46 27H54', 's', { r: 45 }), [ring(50, 50, 9), 'f', K(DARK)], [ring(50, 50, 4), 'f', { c: BONE }]]],
      ['ouroboros', 'אורובורוס', [[tube('58 13 76 19 87 36 87 60 74 79 52 88 30 81 15 64 12 42 22 23 40 13', 12, 3), 'f', K('#2f5d46')], [ribs('58 13 76 19 87 36 87 60 74 79 52 88 30 81 15 64 12 42 22 23 40 13', 11, 3, 38, .04, .86), 's', { w: .5, cut: 1 }], [C('62 9 52 5 40 8 34 13 40 14 36 19 46 20 56 22 63 18'), 'f', K('#2f5d46')], [ring(51, 11, 1.8), 'f', { c: GOLD }], [star(8, 20, 9), 'f', K(DARK)], [ring(50, 50, 4), 'f', { c: BONE }]]]
    ],
    plants: [
      ['dead-tree', 'עץ יבש', [[tube('50 94 48 72 52 56 48 40', 17, 7), 'f', K(DARK)], ...['49 60 34 48 22 46 14 32', '51 52 66 42 72 28 88 22', '48 42 42 28 30 20 28 8', '49 42 56 28 54 14 62 4', '24 46 12 48 4 42', '70 32 84 38 94 36', '33 22 20 18', '54 18 68 12', '50 90 34 94 18 96', '50 90 66 94 84 95'].map(t => [tube(t, 4.6, .5), 'f', K(DARK)]), ['M47 88C48 76 46 66 50 56', 's', { w: .6, cut: 1 }]]],
      ['thorns', 'ענף קוצים', [...[['10 94 30 74 34 52 56 40 70 20 90 6', 6, 1.4], ['4 70 24 66 44 74 64 66 78 70 96 60', 4, 1]].flatMap(([t, a, b]) => { const tr = track(t); return [[tube(t, a, b), 'f', K(DARK)], ...[4, 11, 18, 25, 32, 39, 46].filter(i => i < tr.length).map((i, j) => { const [x, y, d] = tr[i], side = j % 2 ? 1 : -1, [tx, ty] = pol(12, d + side * 74, x, y), [ax, ay] = pol(3.4, d, x, y), [bx, by] = pol(-3.4, d, x, y); return [`M${ax} ${ay}L${tx} ${ty}L${bx} ${by}Z`, 'f', K(DARK)]; })]; }), [ring(70, 44, 3.6), 'f', K(BLOOD)], [ring(20, 46, 2.6), 'f', K(BLOOD)]]],
      ['oak', 'אלון עתיק', [[C('50 4 64 8 72 4 80 16 94 20 90 32 98 44 86 50 88 60 72 60 62 66 50 60 38 66 28 60 12 60 14 50 2 44 10 32 6 20 20 16 28 4 36 8'), 'f', { c: GREEN }], ['M22 30Q28 20 38 24Q40 14 52 18Q62 12 68 24Q80 22 80 34M16 46Q24 38 32 44Q36 34 46 38M58 38Q68 32 72 44Q82 40 88 44', 's', { w: .7 }], [C('42 52 46 68 44 82 32 92 18 96|40 92 46 96 50 90 54 96 60 92 82 96|68 92 56 82 54 68 58 52|52 58 50 46 48 58'), 'f', K(WOOD)], ['M48 64C50 72 46 80 48 88M53 60V76', 's', { w: .6, cut: 1 }]]],
      ['rose-wire', 'ורד ותיל', [...[-1, 1].map(s => [leaf(50 + s * 22, 60, s * 112, 28, 10), 'f', K(GREEN)]), ...at(ROSE_HEAD, 50, 46, .74), ['M2 74C20 66 30 88 50 80C70 72 80 92 98 80M2 82C20 92 30 68 50 76C70 84 80 66 98 72', 's', { w: 1.2 }], ...[16, 50, 84].flatMap((x, i) => { const y = [79, 78, 77][i]; return [[`M${x - 8} ${y - 12}L${x} ${y - 2}L${x - 4} ${y + 1}ZM${x + 8} ${y + 12}L${x} ${y + 2}L${x + 4} ${y - 1}ZM${x + 8} ${y - 12}L${x + 4} ${y + 1}L${x} ${y - 2}ZM${x - 8} ${y + 12}L${x - 4} ${y - 1}L${x} ${y + 2}Z`, 'f', K(STEEL)], [ring(x, y, 3.4), 'f', K(DARK)]]; })]]
    ],
    animals: [
      ['bull', 'ראש שור', [HORN('M64 36C82 36 90 24 86 4C100 20 100 44 68 50Z'), [leaf(68, 50, 104, 24, 7), 'f', { m: 1, ...K(WOOD) }], [S('|50 28|66 30 74 44 68 58 62 68 66 82 60 94 50 96|'), 'f', K(DARK)], [S('|50 72|60 74 63 85 58 91 50 92|'), 'f', { c: '#c9a58a' }], ['M56 82C60 80 62 84 58 87Z', 'd', { m: 1 }], ['M56 48L70 42L66 52Z', 'f', { m: 1, c: BONE }], [ring(64, 47.6, 1.8), 'd', { m: 1 }], ['M50 32V68M56 36L58 42M60 60L56 72', 's', { m: 1, w: .7, cut: 1 }], ['M43 91C40 101 60 101 57 91', 's', { w: 1.5 }]]],
      ['ram', 'ראש איל', [[tube('60 30 76 14 92 24 96 46 86 64 70 62 68 48 80 44', 18, 3), 'f', { m: 1, ...K(BONE) }], [ribs('60 30 76 14 92 24 96 46 86 64 70 62 68 48 80 44', 18, 5, 17, .06, .82), 's', { m: 1, w: .6, cut: 1 }], [S('|50 22|62 26 68 40 62 58 60 76 56 90 50 92|'), 'f', K(DARK)], ['M55 46L66 42L62 51Z', 'f', { m: 1, c: GOLD }], [ring(60.6, 46.6, 1.5), 'd', { m: 1 }], ['M50 28V66M56 32L58 40M55 56L54 70', 's', { m: 1, w: .7, cut: 1 }], ['M53 80L58 76L56 84Z', 'f', { m: 1, c: BONE }], ['M50 82V90M44 90Q50 86 56 90', 's', { cut: 1 }]]],
      ['howl', 'זאב מיילל', [[ring(50, 46, 42), 'f', { c: '#d8dbe0' }], [ring(26, 22, 5), 's', { w: .6 }], [ring(18, 40, 3), 's', { w: .6 }], [C('18 92 26 74|14 72 30 62|22 56 36 50 38 40|18 30|42 28 50 22 58 14 66 2|74 6 72 12|60 28|80 16|82 22 70 34 64 44 68 58|80 64 70 66|84 78 72 78|82 92'), 'f', K(DARK)], [C('40 36 47 31 52 34 46 36'), 'f', { c: GOLD }], ['M36 58C46 60 52 68 54 80M30 76C38 76 44 82 46 90M60 46C58 56 60 66 66 74M62 9L70 9', 's', { w: .7, cut: 1 }], ['M4 92H96', 's', { w: 1.4 }]]],
      ['cobra', 'קוברה', [[tube('50 60 52 76 70 82 74 90 58 95 38 93 24 86 30 78 42 80', 12, 3), 'f', K(DARK)], [S('|50 10|62 14 80 24 82 42 70 58 58 66 50 68|'), 'f', K(DARK)], [S('|50 24|58 28 60 46 56 66 50 68|'), 'f', { c: SAND }], ['M43 36H57M42 44H58M43 52H57M44 60H56', 's', { w: .8 }], ['M66 30C74 34 74 44 66 52M72 26L68 28', 's', { m: 1, cut: 1 }], [S('|50 2|59 5 61 14 55 22 50 24|'), 'f', K(DARK)], ['M52 11L59 9L56 14Z', 'f', { m: 1, c: GOLD }], ['M47 20L48 27L50 21L52 27L53 20', 's', { w: .8 }], ['M50 25V31L47 35M50 31L53 35', 's', { w: .7 }]]],
      ['tiger', 'טיגריס', [[C('58 28 70 8 84 14 84 36'), 'f', { m: 1, ...K(RUST) }], [C('66 24 72 16 78 20 77 30'), 'f', { m: 1, c: BONE }], [S('|50 16|66 18 80 30 84 46|94 56|82 60|86 72|72 72|66 86 50 92|'), 'f', { c: '#e58a3c' }], [S('|50 56|62 60 70 72 64 82 50 88|'), 'f', { c: BONE }], ['M47 18H53L51 34L50 38L49 34ZM55 22L64 22L55 30ZM70 28L60 36L74 34ZM84 46L68 50L80 52ZM82 60L68 62L78 68ZM72 72L64 70L68 80Z', 'f', { m: 1, ...K(DARK) }], ['M54 46L70 38L66 50L58 51Z', 'f', { m: 1, c: GOLD }], ['M52 44L72 35', 's', { m: 1, w: 1.8 }], [ring(62, 46, 2.2), 'd', { m: 1 }], [S('|50 60|58 61 56 66 50 70|'), 'f', K(DARK)], [C('37 74 50 70 63 74 58 86 50 88 42 86'), 'f', K(BLOOD)], ['M40 74L43 82L45 73ZM60 74L57 82L55 73Z', 'f', { c: BONE }], ['M63 66L90 66M64 70L88 76', 's', { m: 1, w: .6 }]]]
    ],
    birds: [
      ['eagle', 'נשר', [...[[18, 60, 30], [30, 70, 40], [42, 72, 50]].map(([y, x, b]) => [C(`54 44 ${x} ${y} 98 ${y - 12}|90 ${y}|96 ${y + 2}|86 ${y + 12}|90 ${y + 16}|76 ${b + 6} 56 60`), 'f', { m: 1, ...K(y === 30 ? WOOD : DARK) }]).reverse(), ['M58 46C68 36 80 28 92 22M60 54C70 48 80 44 88 40', 's', { m: 1, cut: 1 }], [C('40 66 36 88 44 82 50 94 56 82 64 88 60 66'), 'f', K(DARK)], [S('|50 36|60 42 62 56 56 70 50 74|'), 'f', K(DARK)], ['M56 68L62 78L58 78M62 78L66 76', 's', { m: 1, w: 1.4 }], [C('43 40 42 28 48 22 57 24 62 30|66 38|58 33 55 35 57 42 50 46'), 'f', { c: BONE }], ['M57 26C63 27 67 31 66 38L60 32Z', 'f', K(GOLD)], [ring(53, 29, 1.6), 'd'], ['M48 26L58 27', 's', { w: 1.4 }]]],
      ['raven', 'עורב', [['M4 84C30 78 66 88 96 80M72 83L86 94', 's', { w: 2 }], ['M50 72L48 84M60 70L62 84', 's', { w: 1.4 }], [C('10 30|24 22 34 12 48 14 56 24 60 36 76 48 86 62 97 82|84 76|88 88|70 72 56 72 42 66 34 52 32 36 24 32'), 'f', K('#262b38')], [C('46 38 64 46 76 62 86 78|68 68 54 60'), 'f', { c: DARK }], ['M46 38C62 46 74 58 84 76M52 52C60 58 68 64 76 70M40 46C44 56 50 62 58 66', 's', { w: .7, cut: 1 }], [ring(39, 24, 3), 'f', { c: GOLD }], [ring(39, 24, 1.2), 'd'], ['M12 30L30 27', 's', { cut: 1 }]]],
      ['eagle-head', 'ראש נשר', [[C('34 18 54 8 70 16 78 30 88 50 98 70|82 66|86 82|70 74|68 94|54 78|44 92|40 74 44 56'), 'f', K(WOOD)], [C('22 40 24 22 38 12 56 10 70 18 74 34 80 50|68 48|70 62|58 56|56 70|46 58 42 46'), 'f', { c: BONE }], ['M58 22C64 30 66 38 72 44M52 40C56 48 62 50 66 58M48 48L52 60', 's', { w: .7 }], [C('32 30 18 28 6 40 4 56 12 66|14 54 22 48 32 50 42 46'), 'f', K(GOLD)], ['M10 44C18 38 28 40 40 38', 's', { cut: 1 }], [ring(40, 28, 4), 'f', { c: GOLD }], [ring(40, 28, 1.8), 'd'], ['M28 20L50 25', 's', { w: 2.4 }]]],
      ['bird-skull', 'גולגולת עורב', [...fan(68, 46, [[42, 32, 6], [74, 36, 6], [106, 36, 6], [138, 32, 6]], K(DARK)), [C('46 30 60 22 76 28 82 44 76 60 60 66 50 58 30 68 16 82 4 94|10 76 24 58 40 46'), 'f', { c: BONE }], [ring(62, 40, 9), 'd'], [ring(59, 37, 2), 'f', { c: BONE }], ['M8 90C24 70 38 60 52 52M38 50L48 46M70 58L68 50L76 46M74 28L70 34L76 38', 's', { w: .8 }]]]
    ],
    sea: [
      ['shark', 'כריש', [[C('44 42 56 14 62 38'), 'f', K(DARK)], [C('2 58 14 46 34 38 58 36 76 44 88 40 98 24|94 48|98 68|86 56 74 56 58 66 38 70 20 68 8 66'), 'f', K('#4c6478')], [C('4 60 22 60 44 58 70 52|58 62 40 68 22 66'), 'f', { c: BONE }], [C('40 64 44 86|56 66'), 'f', K(DARK)], ['M8 63L12 59L16 65L20 60L24 66L28 61L32 66', 's', { w: .8 }], [ring(18, 52, 2.2), 'f', { c: BONE }], [ring(18, 52, 1), 'd'], ['M34 47Q30 53 34 58M39 46Q35 52 39 58M44 45Q40 51 44 57', 's', { w: .8, cut: 1 }], ['M6 82Q14 76 22 82T38 82T54 82T70 82T86 82T98 82M18 91Q26 85 34 91T50 91T66 91T82 91', 's']]],
      ['heavy-anchor', 'עוגן וחבל', [[ring(50, 11, 8), 's', { w: 2 }], ['M45 18H55L54 82H46Z', 'f', K(STEEL)], ['M26 26H74V34H26Z', 'f', K(WOOD)], [ring(25, 30, 5), 'f', K(DARK)], [ring(75, 30, 5), 'f', K(DARK)], [C('50 97 28 90 14 76 10 62|2 66|8 44|26 56|18 60 24 72 36 80 50 84 64 80 76 72 82 60|74 56|92 44|98 66|90 62 86 76 72 90'), 'f', K(DARK)], [tube('56 12 70 20 62 34 40 42 34 54 50 62 66 68 60 78 44 74', 4.4, 4.4), 'f', { c: SAND }], [ribs('56 12 70 20 62 34 40 42 34 54 50 62 66 68 60 78 44 74', 5, 5, 30), 's', { w: .45 }]]],
      ['ship-wheel', 'הגה ספינה', [around(8, 'M47 14H53L54 8C56 2 44 2 46 8Z', 'f', K(WOOD)), [ring(50, 50, 37), 'f', K(WOOD)], [ring(50, 50, 27), 'f', { c: BONE }], around(8, 'M47 24H53L52 42H48Z', 'f', K(WOOD)), around(8, ring(50, 18, 1.4), 'f', { c: GOLD }), [ring(50, 50, 12), 'f', K(DARK)], [star(8, 8, 3.4), 'f', { c: GOLD }]]],
      ['kraken', 'קראקן', [...['40 54 24 62 10 56 6 40 14 32 20 40', '44 60 32 76 16 82 6 74 10 66 18 70', '48 62 46 78 34 92 22 92 20 84 28 82'].flatMap(t => [[tube(t, 11, 1.4), 'f', { m: 1, ...K('#6b2f45') }], [ribs(t, 5, 2, 9, .1, .7), 's', { m: 1, w: .5, cut: 1 }]]), [S('|50 4|64 10 74 26 72 40 62 52 60 62 50 66|'), 'f', K('#6b2f45')], ['M54 42L68 36L65 47L57 49Z', 'f', { m: 1, c: GOLD }], [ring(61, 43.6, 1.8), 'd', { m: 1 }], ['M52 37L72 30', 's', { m: 1, w: 2 }], ['M50 14V30M58 18C62 22 64 26 65 30', 's', { m: 1, w: .7, cut: 1 }]]]
    ],
    insects: [
      ['scorpion', 'עקרב', [...[['44 50 30 44 18 50', 3.4], ['44 56 28 56 18 68', 3.4], ['45 62 32 68 26 82', 3.4]].map(([t, w]) => [tube(t, w, 1), 'f', { m: 1, ...K(DARK) }]), [tube('44 44 30 32 30 20', 5, 7), 'f', { m: 1, ...K(DARK) }], [C('30 24 20 18 20 6 30 2|27 10 32 16|36 6|42 12 38 22'), 'f', { m: 1, ...K(RUST) }], [S('|50 36|58 40 60 52 56 66 50 70|'), 'f', K(DARK)], ['M43 50H57M43 56H57M45 62H55', 's', { w: .7, cut: 1 }], [ring(47, 41, 1.6), 'f', { m: 1, c: GOLD }], ...[[50, 72, 6], [52, 81, 5.6], [58, 88, 5.2], [67, 90, 4.8], [75, 85, 4.4], [78, 76, 4]].map(([x, y, r]) => [ring(x, y, r), 'f', K(DARK)]), ['M74 74C72 66 78 60 88 60C82 64 84 70 82 76Z', 'f', K(BLOOD)]]],
      ['tarantula', 'טרנטולה', [...['46 40 34 24 24 20 14 6', '45 46 28 38 14 38 4 28', '45 52 28 56 14 68 6 82', '46 56 34 70 30 86 20 96'].map(t => [tube(t, 6.4, 1.2), 'f', { m: 1, ...K(DARK) }]), [S('|50 52|64 56 70 70 62 86 50 90|'), 'f', K(DARK)], [S('|50 30|60 34 62 46 56 55 50 56|'), 'f', K(DARK)], ['M50 60L58 66L53 72L58 80L50 76Z', 'f', { m: 1, ...K(BLOOD) }], ['M46 30L45 20L49 26M54 30L55 20L51 26', 's', { w: 1.3 }], [ring(47, 38, 1.5), 'f', { m: 1, c: GOLD }]]],
      ['stag-beetle', 'חיפושית קרנות', [['M66 46L82 38L86 24M70 62L90 62L96 74M64 76L80 86L80 98', 's', { m: 1, w: 2 }], [tube('57 25 70 18 72 8 62 2', 8, 1), 'f', { m: 1, ...K(RUST) }], ['M68 16L60 14L66 9Z', 'f', { m: 1, ...K(RUST) }], [S('|50 44|66 46 74 58 70 80 58 94 50 96|'), 'f', K(DARK)], ['M50 48V96M58 52C66 62 66 76 58 88', 's', { m: 1, w: .8, cut: 1 }], [S('|50 30|66 32 70 42 50 46|'), 'f', K(DARK)], [S('|50 18|60 20 64 30 50 32|'), 'f', K(DARK)], [ring(60, 24, 2), 'f', { m: 1, c: GOLD }]]],
      ['death-moth', 'עש הגולגולת', [[C('52 34 72 16 98 12|94 30|98 34|86 46|88 52|54 52'), 'f', { m: 1, ...K(DARK) }], [C('54 54 74 56 84 70 76 74|78 82|66 78|64 86|53 68'), 'f', { m: 1, ...K(RUST) }], ['M58 40C70 30 82 22 92 18M60 46C72 42 82 40 90 36M58 60C66 64 72 68 76 72', 's', { m: 1, w: .7, cut: 1 }], [ring(74, 34, 5), 'f', { m: 1, c: BONE }], [ring(74, 34, 2), 'd', { m: 1 }], [S('|50 22|57 28 57 60 54 78 50 92|'), 'f', K(DARK)], [S('|50 34|60 36 62 46 56 50 55 56 50 57|'), 'f', { c: BONE }], [ring(45.6, 44, 3), 'd', { m: 1 }], ['M50 48L48 52H52Z', 'd'], ['M46 53V57M50 54V58M54 53V57M44 66H56M44 72H56M46 78H54', 's', { w: .7, cut: 1 }], ['M47 23C44 12 36 8 30 10', 's', { m: 1, w: 1.2 }]]]
    ],
    figures: [
      ['spartan', 'קסדה ספרטנית', [[C('30 38 22 20 36 6 56 2 78 8 92 26 96 52|86 44|88 60|78 46 70 30 54 22 40 26'), 'f', K(BLOOD)], ['M36 14L42 24M50 8L52 22M64 10L62 23M76 16L70 28M86 28L76 36M91 40L80 46', 's', { w: .8, cut: 1 }], [C('22 46 30 30 48 22 66 28 76 44 76 66 80 86|62 92 56 72|52 58 46 62 48 92|38 96 26 80 22 64'), 'f', K(STEEL)], [C('24 48|44 50|52 46|60 52|48 58|42 72|40 88|34 74|36 58|24 56'), 'f', { c: '#1d1f26', k: 1 }], ['M30 50L40 52L34 56Z', 'f', { c: BONE }], ['M28 44C40 34 58 34 70 44M64 58C68 66 68 76 70 84', 's', { cut: 1 }], [ring(68, 46, 1.6), 'f', { c: GOLD }]]],
      ['viking', 'לוחם ויקינג', [[C('26 52 22 70 30 86 40 84 42 96 50 90 58 96 60 84 70 86 78 70 74 52'), 'f', K(RUST)], ['M34 66C36 76 40 80 44 86M66 66C64 76 60 80 56 86M50 72V86', 's', { w: .7, cut: 1 }], HORN('M72 32C86 32 92 22 90 6C102 18 102 40 74 44Z'), [S('|50 34|68 36 70 56 60 66 50 68|'), 'f', { c: '#f3dcc8' }], ['M54 47L66 45L62 51Z', 'd', { m: 1 }], ['M52 43L70 40', 's', { m: 1, w: 2.4 }], [S('|50 58|60 60 74 70 62 68 56 72 50 66|'), 'f', K(RUST)], [S('|50 6|66 10 76 24 76 42 50 40|'), 'f', K(STEEL)], ['M46 36H54L52 56H48Z', 'f', K(STEEL)], ['M26 34H74', 's', { w: 1.4, cut: 1 }], ['M50 8V34M38 14C34 20 32 28 32 34M62 14C66 20 68 28 68 34', 's', { w: .8, cut: 1 }]]],
      ['oni', 'מסכת אוני', [HORN('M60 26C62 14 68 6 80 2C76 12 76 22 74 30Z'), [C('78 44 94 34 90 54 80 60'), 'f', { m: 1, ...K(BLOOD) }], [S('|50 20|64 18 80 28 84 48 76 66 72 82 60 94 50 96|'), 'f', K(BLOOD)], ['M52 40C58 30 70 28 80 34C70 34 66 38 62 44L52 46Z', 'f', { m: 1, ...K(DARK) }], ['M55 48L71 40C72 50 64 54 57 53Z', 'f', { m: 1, c: GOLD }], [ring(63, 48, 2.2), 'd', { m: 1 }], [S('|50 48|56 56 60 62 54 65 50 63|'), 'f', { c: '#d9743c' }], [S('|50 70|64 68 74 66 66 82 58 86 50 87|'), 'f', { c: '#1d1f26', k: 1 }], ['M64 71L62 86L57 72ZM54 72L52 77L50 72Z', 'f', { m: 1, c: BONE }], ['M56 86L59 79L62 84Z', 'f', { m: 1, c: BONE }], ['M50 24V38M44 26L47 34M56 26L53 34', 's', { cut: 1 }]]],
      ['skull-bones', 'גולגולת ועצמות', [...BONE_BAR, ...at(BONE_BAR, 50, 50, 1, 90), ...at([[S('|50 6|72 10 86 28 85 46 78 58 72 64 70 78 64 80 63 90 50 92|'), 'f', { c: BONE }], [C('26 40 42 42 45 52 36 60 26 54'), 'f', { m: 1, c: '#1d1f26', k: 1 }], ['M50 56L44 68L50 66L56 68Z', 'd'], ['M36 76H64M42 72V88M50 72V90M58 72V88', 's'], ['M58 8L54 18L62 24L58 32', 's', { w: .8 }]], 50, 46, .68)]]
    ],
    tools: [
      ['battle-axe', 'גרזן קרב', at(AXE, 50, 52, .96, -36).map(([d, m, o]) => [d, m, { ...o, m: 1 }])],
      ['crossed-swords', 'חרבות מוצלבות', [...at(SWORD, 50, 50, 1.04, -40), ...at(SWORD, 50, 50, 1.04, 40), [ring(50, 52, 8), 'f', K(BLOOD)], [star(4, 6, 2), 'f', { c: GOLD }]]],
      ['piston', 'בוכנות מוצלבות', (() => { const one = [['M44 34H56L55 78H45Z', 'f', { c: STEEL }], [ring(50, 84, 10), 'f', { c: STEEL }], [ring(50, 84, 4), 'f', { c: BONE }], ['M32 6H68V36H60C58 28 42 28 40 36H32Z', 'f', K(DARK)], ['M32 13H68M32 19H68M32 25H68', 's', { cut: 1 }], ['M50 42V72', 's', { w: .8 }]]; return [...at(one, 50, 50, .98, -38), ...at(one, 50, 50, .98, 38), [star(12, 16, 12), 'f', K(DARK)], [ring(50, 50, 6), 'f', { c: BONE }]]; })()],
      ['razor', 'תער', [['M46 60L86 84C94 90 88 100 80 96L40 72C34 66 40 56 46 60Z', 'f', K(WOOD)], ['M8 16L22 6L58 60L50 70L40 66C24 50 12 34 8 16Z', 'f', { c: '#dfe5ea' }], ['M8 16L22 6L58 60L54 64Z', 'f', K(STEEL)], ['M15 24C24 40 34 54 46 64', 's', { w: .7 }], ['M52 64L62 78', 's', { w: 2.4 }], [ring(49, 66, 3), 'f', { c: GOLD }], [ring(82, 90, 2), 'f', { c: GOLD }]]]
    ],
    sky: [
      ['storm', 'סערה וברק', [['M46 48L28 74H42L34 98L66 62H50L62 48Z', 'f', K(GOLD)], [C('20 52|6 48 4 34 16 28 16 16 30 10 40 16 48 4 64 6 70 18 84 14 94 26 90 36 98 44 90 54 74 52 66 58 54 50 42 58 32 50'), 'f', K(DARK)], ['M18 40C18 30 28 28 34 32M42 26C46 16 62 16 66 28M72 38C78 30 88 34 86 42', 's', { cut: 1 }], ['M16 62L8 78M26 62L20 74M76 62L68 78M88 62L80 80M70 84L66 92', 's', { w: 1.3 }]]],
      ['volcano', 'הר געש', [[C('34 38 18 30 24 18 36 18 38 6 54 8 62 2 74 10 72 20 86 24 80 36 64 38'), 'f', { c: GREY }], ['M30 28Q34 22 42 26M46 14Q54 10 58 18M66 26Q74 24 76 30', 's', { w: .7 }], ['M4 94L36 44L44 48L50 42L58 48L64 44L96 94Z', 'f', K(DARK)], [C('38 45 44 58 40 70 46 76 50 60 56 84 60 66 66 70 62 44 50 40'), 'f', { c: '#e0663c' }], ['M30 30L20 12M68 30L84 8M50 34V18', 's', { w: 1.2 }], ['M16 90L34 62M84 90L70 68M30 90L38 76', 's', { w: .8, cut: 1 }], ['M2 94H98', 's', { w: 1.4 }]]],
      ['peaks', 'פסגות ואורנים', [[ring(50, 44, 42), 'f', { c: '#dbe8f1' }], [ring(72, 24, 8), 'f', K(RUST)], ['M9 66L36 20L48 40L62 26L91 66Z', 'f', K(DARK)], ['M36 20L27 35L33 33L36 39L40 31L45 35ZM62 26L55 35L61 34L64 39L68 34Z', 'f', { c: BONE }], ...[[12, .8], [24, 1.1], [37, .9], [50, 1.25], [64, .95], [77, 1.15], [89, .8]].map(([x, k]) => [`M${x} ${f2(88 - 34 * k)}L${x + 7 * k} ${f2(88 - 18 * k)}H${x + 3 * k}L${x + 9 * k} 88H${x - 9 * k}L${x - 3 * k} ${f2(88 - 18 * k)}H${x - 7 * k}Z`, 'f', K('#2f4a3a')]), ['M4 90H96', 's', { w: 1.6 }]]],
      ['meteor', 'מטאור', [...[['66 36 44 50 22 74 4 96', 22], ['60 26 38 34 20 48 4 66', 10], ['78 48 66 66 52 78 36 94', 10]].map(([t, w]) => [tube(t, w, .5), 'f', K(RUST)]), ['M58 46C42 58 28 70 14 86', 's', { cut: 1 }], [C('58 20 72 10 88 14 96 28 90 42 76 50 62 44 56 32'), 'f', K(DARK)], [ring(72, 24, 5), 's', { cut: 1 }], [ring(84, 34, 3), 's', { w: .8, cut: 1 }], [ring(68, 38, 2.4), 's', { w: .8, cut: 1 }], ...[[24, 18, 7], [90, 70, 6], [76, 88, 4]].map(([x, y, r]) => [sparkle(x, y, r, .1), 'f', K(GOLD)])]]
    ]
  };

  const INK = '#16181f', LINE_WIDTH = { fineline: .85, minimal: 1.35, realism: .95, color: 1, blackwork: 1.7 };
  function renderLine(def, style, size) {
    const c = mk(size, size), g = c.getContext('2d', { willReadFrequently: style === 'realism' }), lw = (LINE_WIDTH[style] || 1) * def.thin, k = size / 100;
    // Matrices are applied to the paths and not to the canvas, so lines keep the same thickness in small copies.
    const place = (d, o, turn, mirror) => {
      let m = new DOMMatrix().scaleSelf(k * .94).translateSelf(3.2, 3.2);
      for (const [x, y, s, r, sy] of [...(o.t || [])].reverse()) m = m.translate(x, y).rotate(r).scale(s, s * sy).translate(-50, -50);
      if (turn) m = m.translate(50, 50).rotate(turn).translate(-50, -50);
      if (mirror) m = m.translate(100, 0).scale(-1, 1);
      const p = new Path2D(); p.addPath(new Path2D(d), m); return p;
    };
    g.lineJoin = 'miter'; g.miterLimit = 5; g.lineCap = 'butt';
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const clear = p => { g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(p); g.globalCompositeOperation = 'source-over'; };
    for (const [d, mode, o = {}] of def.line) for (let j = 0; j < (o.n || 1); j++) for (const mirror of o.m ? [0, 1] : [0]) {
      const p = place(d, o, (o.r || 0) + j * (o.a || 0), mirror);
      g.strokeStyle = g.fillStyle = INK; g.lineWidth = Math.max(.5, lw * (o.w || 1) * k);
      if (mode === 'd') { g.fill(p); continue; }
      if (mode === 'f') {
        clear(p);
        if (style === 'color') { g.fillStyle = o.c || '#fff'; g.globalAlpha = .9; g.fill(p); g.globalAlpha = 1; }
        else if (o.k || (style === 'blackwork' && o.b)) { g.fillStyle = INK; g.fill(p); }
        else if (style === 'realism' && o.h) shade(p);
      }
      if (mode === 's' && o.cut && (style === 'blackwork' || (def.bold && style !== 'color'))) { g.globalCompositeOperation = 'destination-out'; g.lineWidth = Math.max(1, 1.1 * k); g.stroke(p); g.globalCompositeOperation = 'source-over'; continue; }
      g.strokeStyle = INK; g.stroke(p);
    }
    function shade(p) {   // dotwork: fine dots, denser towards the lower side of the shape
      let x0 = size, y0 = size, x1 = 0, y1 = 0; const step = size / 60;
      for (let y = 0; y < size; y += step) for (let x = 0; x < size; x += step) if (g.isPointInPath(p, x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 <= x0 && y1 <= y0) return;
      const w = x1 - x0 + step, h = y1 - y0 + step, n = Math.min(2600, w * h / (k * k) * 2.6), s = Math.max(.7, .32 * k);
      g.save(); g.clip(p); g.fillStyle = INK;
      for (let i = 0; i < n; i++) { const v = Math.pow(rnd(), .5); g.globalAlpha = .8; g.fillRect(x0 + rnd() * w, y0 - step / 2 + v * h, s, s); }
      g.restore();
    }
    return c;
  }
  const lines = [];
  // the bold designs are spread evenly through the category, starting second, so the grid is mixed all the way down
  function mixed(fine, bold) {
    const out = [...fine], step = (fine.length + bold.length) / bold.length;
    bold.forEach((d, i) => out.splice(Math.min(out.length, Math.round(1 + i * step)), 0, d));
    return out;
  }
  for (const [cat, prefix, list] of [['mini', 'mini-', MINI], ['symbols', 'fine-', MANDALAS], ['plants', 'fine-', [...MORE_PLANTS, ...FINE_PLANTS]], ['animals', 'fine-', ANIMALS], ['birds', 'fine-', BIRDS], ['sea', 'fine-', SEA],
    ['insects', 'fine-', INSECTS], ['figures', 'fine-', FIGURES], ['tools', 'fine-', TOOLS], ['sky', 'fine-', [...FINE_SKY, ...MORE_SKY]]])
    lines.push(...mixed(list.map(([id, name, parts]) => ({ id: prefix + id, name, cat, line: parts, thin: cat === 'mini' ? 1 : .72 })),
      BOLD[cat].map(([id, name, parts]) => ({ id: 'bold-' + id, name, cat, line: parts, thin: 1.25, bold: true }))));
  SKETCHES.push(...lines);

  window.TatooaArt = {
    BODIES, AREAS, SKETCHES, CATEGORIES, inCategory, W, H, drawBody, spotOf, shotsFor, drawMap, hitMap, mapAreas,
    renderSketch: (def, style, size = 600) => renderLine(def, style, size),
    isReady: key => !!loadImage(BODIES[key].src),
    onReady: fn => readyFns.push(fn)
  };
})();
