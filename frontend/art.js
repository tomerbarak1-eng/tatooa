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
    man: `B79 forearm .65 .47 .17|B1 upperarm .635 .375 .2|B1 ankle .45 .82 .2|B3 back .49 .42 .24
      |B5 back .5 .55 .55|B5 shoulder .7 .38 .35|B6 back .5 .75 .5|B6 neck .5 .66 .35|B6 shoulder .68 .75 .45
      |B11 shoulder .78 .33 .32|B12 chest .5 .65 .9|B12 neck .5 .19 .5|B12 shoulder .82 .45 .75
      |B14 forearm .345 .77 .22|B15 shoulder .5 .6 .38
      |B18 hand .52 .57 .4|B19 hand .52 .43 .55|B19 wrist .25 .8 .4|B20 hand .46 .42 .45|B21 forearm .36 .8 .3|B21 hand .52 .49 .5|B21 wrist .42 .63 .35|B22 hand .55 .5 .9
      |B25 calf .47 .42 .3|B26 calf .45 .66 .25|B26 ankle .45 .78 .2|B29 thigh .435 .68 .3|B29 calf .55 .62 .6|B30 calf .55 .45 .7
      |B34 ankle .55 .6 .35`,
    woman: `B81 forearm .588 .505 .12|B81 thigh .41 .64 .15|B81 calf .395 .75 .17|B81 ankle .615 .80 .12|B37 upperarm .28 .35 .24|B38 upperarm .29 .48 .24|B40 calf .56 .745 .2
      |B41 calf .42 .82 .24|B41 thigh .42 .7 .22|B46 back .5 .68 .4|B46 shoulder .68 .62 .3|B46 neck .5 .45 .28
      |B49 back .55 .68 .34
      |B53 back .48 .78 .4|B53 shoulder .25 .72 .3|B54 neck .47 .45 .4|B55 shoulder .3 .42 .34|B55 back .36 .58 .4
      |B57 shoulder .3 .65 .7|B57 chest .55 .65 .6|B58 neck .55 .65 .35|B59 neck .45 .38 .3|B59 chest .45 .62 .4|B60 chest .52 .62 .36|B60 neck .45 .4 .26|B61 chest .52 .58 .4
      |B63 upperarm .78 .3 .3|B65 hand .5 .52 .5|B65 wrist .42 .82 .35|B66 wrist .55 .78 .6|B66 hand .5 .38 .7|B67 hand .47 .5 .36|B67 forearm .8 .66 .3
      |B68 forearm .82 .38 .7|B68 hand .45 .48 .7|B69 calf .55 .6 .3|B69 ankle .62 .33 .28|B71 calf .5 .62 .7|B71 thigh .2 .65 .7|B73 thigh .36 .62 .28|B74 thigh .38 .48 .26
      |B75 thigh .38 .48 .26|B75 calf .4 .7 .24|B77 thigh .48 .36 .26`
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

  /* ---------- sketches: public-domain and CC0 artworks (see CREDITS.md) ---------- */
  const CATEGORIES = { colorful: 'צבעוניים', mini: 'סמלים קטנים', plants: 'צומח', animals: 'חיות', birds: 'ציפורים', sea: 'ים', insects: 'חרקים', figures: 'דמויות', tools: 'כלים', sky: 'שמיים ונוף', symbols: 'סמלים' };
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
    { id: 'plate-bat-ears', name: 'עטלף אוזניים גדולות', src: 'assets/art/bats-haeckel.jpg', crop: [.02, .028, .48, .187] },
    // paper = how much darker than the page a pixel must be to count as ink (tinted Japanese papers need more)
    { id: 'plate-wave', name: 'הגל הגדול', src: 'assets/art/wave-met.jpg', crop: [.09, .08, .6, .76], paper: .26 },
    { id: 'plate-wave-lines', name: 'גל בקווים', src: 'assets/art/wave-lines-met.jpg', crop: [.06, .22, .96, .93], paper: .09 },
    { id: 'plate-swallow', name: 'סנונית', src: 'assets/art/swallows-met.jpg', crop: [.19, .132, .92, .335], paper: .13, blank: [[.38, 0, 1, .27], [0, .28, .14, 1], [.84, 0, 1, .36]] },
    { id: 'plate-swallow-low', name: 'סנונית בתעופה', src: 'assets/art/swallows-met.jpg', crop: [.05, .375, .73, .625], paper: .13, blank: [[0, 0, .2, .42], [.58, .7, 1, 1]] },
    { id: 'plate-crane', name: 'עגור', src: 'assets/art/crane-met.jpg', crop: [.04, .07, .84, .62], paper: .24 },
    { id: 'plate-skull', name: 'גולגולת', src: 'assets/art/skull-durer-met.jpg', crop: [.33, .65, .63, .875] },
    { id: 'plate-wing', name: 'כנף', src: 'assets/art/skull-durer-met.jpg', crop: [.52, .045, .9, .47] },
    { id: 'plate-pheasant', name: 'פסיון ונחש', src: 'assets/art/pheasant-snake-met.jpg', crop: [.17, .12, .64, .92], paper: .26 }
  ];
  const PLATE_CATEGORY = { moth: 'insects', 'moth-big': 'insects', 'jelly-yellow': 'sea', 'jelly-blue': 'sea', 'jelly-disk': 'sea', 'bat-wings': 'animals', 'bat-ears': 'animals',
    wave: 'sea', 'wave-lines': 'sea', swallow: 'birds', 'swallow-low': 'birds', crane: 'birds', pheasant: 'birds', skull: 'figures', wing: 'birds' };
  // Per-design adjustments for the library: crop (fractions), paper (ink threshold), oval (soft oval edge for full scenes).
  const TUNE = {};
  for (const n of [6, 7, 20, 45, 63, 74, 75, 82, 86, 87, 88, 89, 90, 91]) TUNE['T' + n] = { oval: true };
  for (const n of [34, 35, 36]) TUNE['T' + n] = { crop: [.17, .17, .83, .83] };
  const SKETCHES = PLATES.map(p => ({ id: p.id, name: p.name, cat: PLATE_CATEGORY[p.id.slice(6)] || 'plants', plate: p }))
    .concat((window.TatooaLibrary || []).map(([n, cat, title, who]) => ({ id: n, name: title + ' · ' + who, cat,
      plate: Object.assign({ src: 'assets/lib/art/' + n + '.jpg', crop: [.04, .04, .96, .96] }, TUNE[n]) })));
  const smooth = t => t * t * (3 - 2 * t);
  // Colour style: sat = saturation boost, deepen = tone curve (above 1 = richer darks), gain = overall brightness,
  // ramp / pow = how quickly pale colour becomes opaque (a smaller ramp and pow = more opaque).
  const COLOR_INK = { sat: 1.85, deepen: 1.2, gain: .92, ramp: .4, pow: .7 };
  // The most colourful designs (measured on the page-corrected scans, about 36 of 123), shown together as the "colourful" category.
  const COLORFUL = new Set(['plate-lily-bloom', 'plate-jelly-yellow', 'plate-lily', 'plate-iris-bloom', 'T24', 'plate-wave', 'T40', 'plate-flowers', 'T29', 'plate-iris',
    'T49', 'T55', 'T44', 'plate-jelly-disk', 'T51', 'T6', 'T90', 'T50', 'T20', 'plate-jelly-blue', 'T33', 'T19', 'plate-rosebud', 'plate-moth-big', 'T82', 'T87', 'T91',
    'plate-moth', 'T86', 'T43', 'T39', 'T62', 'T74']);
  const inCategory = (def, cat) => cat === 'colorful' ? COLORFUL.has(def.id) : def.cat === cat;
  function renderPlate(def, style, size) {
    const img = loadImage(def.plate.src);
    if (!img) return mk(size, size);                         // blank until the scan has loaded; app.js redraws on ready
    const [fx0, fy0, fx1, fy1] = def.plate.crop, sx = fx0 * img.width, sy = fy0 * img.height, sw = (fx1 - fx0) * img.width, sh = (fy1 - fy0) * img.height;
    const k = size / Math.max(sw, sh), w = Math.max(2, Math.round(sw * k)), h = Math.max(2, Math.round(sh * k));
    const c = mk(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    const im = g.getImageData(0, 0, w, h), d = im.data, n = w * h;
    const samples = []; for (let i = 0; i < n; i += Math.max(1, (n / 3000) | 0)) samples.push(.299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2]);
    samples.sort((a, b) => a - b); const paper = Math.max(120, samples[Math.floor(samples.length * .9)]);   // the colour of the page
    const lo = (def.plate.paper || .08) + (style === 'fineline' || style === 'minimal' ? .09 : 0);
    const col = style === 'color';
    // Colour style: judge every pixel against the colour of the page (its cream or grey tint), so pale pinks, yellows and
    // blues count as ink and do not all fade to sepia; then push the saturation and deepen the tone so the colours hold up on skin.
    let pr = 255, pg = 255, pb = 255;
    if (col) {
      let sr = 0, sg = 0, sb = 0, cnt = 0;
      for (let i = 0; i < n; i += Math.max(1, (n / 4000) | 0)) { const l = .299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2]; if (l >= paper * .97) { sr += d[i * 4]; sg += d[i * 4 + 1]; sb += d[i * 4 + 2]; cnt++; } }
      if (cnt) { pr = Math.max(60, sr / cnt); pg = Math.max(60, sg / cnt); pb = Math.max(60, sb / cnt); }
    }
    const C = COLOR_INK;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, r = d[i], gr = d[i + 1], b = d[i + 2];
      let nr = 1, ng = 1, nb = 1, dark;
      if (col) {
        nr = Math.min(1, r / pr); ng = Math.min(1, gr / pg); nb = Math.min(1, b / pb);
        dark = 1 - (.45 * (.299 * nr + .587 * ng + .114 * nb) + .55 * Math.min(nr, ng, nb));
      } else {
        const lum = .299 * r + .587 * gr + .114 * b, mn = Math.min(r, gr, b);
        dark = 1 - (.45 * lum + .55 * mn) / paper;                       // 0 on blank paper, 1 for solid ink
      }
      let a = Math.min(1, Math.max(0, (dark - lo) / (col ? C.ramp : .6))); a = Math.pow(a, col ? C.pow : .85);
      if (style === 'blackwork') a = Math.min(1, Math.max(0, (a - .15) * 2.4));
      else if (style === 'minimal') a = a > .38 ? 1 : 0;
      else if (style === 'fineline') a *= .85;
      const e = def.plate.oval ? (1 - Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2))) / .28
        : Math.min(x, w - 1 - x, y, h - 1 - y) / (Math.min(w, h) * .09);   // soft edge so the crop never shows a hard line
      a *= smooth(clamp(e, 0, 1));
      if (def.plate.blank && def.plate.blank.some(([x0, y0, x1, y1]) => x >= x0 * w && x <= x1 * w && y >= y0 * h && y <= y1 * h)) a = 0;   // writing printed on the sheet
      if (col) {
        const L = .299 * nr + .587 * ng + .114 * nb, k = C.sat;
        const f = v => Math.round(255 * C.gain * Math.pow(Math.min(1, Math.max(0, L + (v - L) * k)), C.deepen));
        d[i] = f(nr); d[i + 1] = f(ng); d[i + 2] = f(nb);
      } else { d[i] = 22; d[i + 1] = 24; d[i + 2] = 32; }
      d[i + 3] = Math.round(a * 255);
    }
    g.putImageData(im, 0, 0); return c;
  }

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
        else if (style === 'blackwork' && o.b) { g.fillStyle = INK; g.fill(p); }
        else if (style === 'realism' && o.h) shade(p);
      }
      if (mode === 's' && o.cut && style === 'blackwork') { g.globalCompositeOperation = 'destination-out'; g.lineWidth = Math.max(1, 1.1 * k); g.stroke(p); g.globalCompositeOperation = 'source-over'; continue; }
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
  for (const [cat, prefix, list] of [['mini', 'mini-', MINI], ['symbols', 'fine-', MANDALAS], ['plants', 'fine-', FINE_PLANTS], ['sky', 'fine-', FINE_SKY]])
    lines.push(...list.map(([id, name, parts]) => ({ id: prefix + id, name, cat, line: parts, thin: cat === 'mini' ? 1 : .72 })));
  SKETCHES.unshift(...lines);   // the line designs open every category they are in

  window.TatooaArt = {
    BODIES, AREAS, SKETCHES, CATEGORIES, inCategory, W, H, drawBody, spotOf, shotsFor, drawMap, hitMap, mapAreas,
    renderSketch: (def, style, size = 600) => def.line ? renderLine(def, style, size) : renderPlate(def, style, size),
    isReady: key => !!loadImage(BODIES[key].src), sketchReady: def => !def.plate || !!loadImage(def.plate.src),
    onReady: fn => readyFns.push(fn)
  };
})();
