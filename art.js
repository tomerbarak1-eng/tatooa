/* TATOOA artwork: real body photos and real historical artworks (no drawn figures, no drawn sketches).
   Sources and licences are listed in CREDITS.md and on the #/credits screen.
   Exposes window.TatooaArt = { BODIES, SKETCHES, drawBody(g, kind, w, h), renderSketch(def, style, size), onReady(fn) }. */
(() => {
  'use strict';
  const W = 800, H = 1000;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  const imgs = new Map(), readyFns = [];
  function loadImage(src) { // returns the image once loaded, otherwise null; listeners are told when it arrives
    let e = imgs.get(src);
    if (!e) { e = { img: new Image(), ok: false }; e.img.onload = () => { e.ok = true; readyFns.forEach(f => f()); }; e.img.src = src; imgs.set(src, e); }
    return e.ok ? e.img : null;
  }

  /* ---------- body areas: a 4:5 window into a real photo ---------- */
  // cm = roughly how many centimetres the window is wide (for the size and price estimate);
  // box = [x, y, width] in photo pixels (height = width * 1.25); spot = default tattoo [x, y, scale] inside the window.
  const P = 'assets/photos/';
  const BODIES = {
    forearm:  { label: 'אמה',        placement: 'forearm',  src: P + 'forearm-elbow.jpg', box: [0, 0, 900],      cm: 18, spot: [.5, .42, .28] },
    upperarm: { label: 'זרוע',       placement: 'upperarm', src: P + 'upperarm.jpg',      box: [0, 600, 960],    cm: 30, spot: [.52, .63, .26] },
    shoulder: { label: 'כתף',        placement: 'shoulder', src: P + 'back-man.jpg',      box: [560, 460, 560],  cm: 26, spot: [.55, .45, .36] },
    back:     { label: 'גב (גבר)',   placement: 'back',     src: P + 'back-man.jpg',      box: [150, 420, 900],  cm: 45, spot: [.5, .3, .42] },
    backW:    { label: 'גב (אישה)',  placement: 'back',     src: P + 'back-woman.jpg',    box: [200, 450, 800],  cm: 40, spot: [.5, .37, .4] },
    ribs:     { label: 'צלעות',      placement: 'ribs',     src: P + 'back-woman.jpg',    box: [290, 700, 480],  cm: 24, spot: [.36, .42, .32] },
    chest:    { label: 'חזה',        placement: 'chest',    src: P + 'chest.jpg',         box: [330, 440, 800],  cm: 32, spot: [.52, .71, .28] },
    neck:     { label: 'צוואר',      placement: 'neck',     src: P + 'neck.jpg',          box: [0, 250, 1000],   cm: 22, spot: [.4, .47, .22] },
    wrist:    { label: 'שורש כף היד', placement: 'wrist',    src: P + 'hand.jpg',          box: [150, 675, 900],  cm: 14, spot: [.39, .66, .26] },
    hand:     { label: 'גב כף היד',  placement: 'hand',     src: P + 'forearm-watch.jpg', box: [450, 0, 640],    cm: 18, spot: [.43, .53, .22] },
    thigh:    { label: 'ירך',        placement: 'thigh',    src: P + 'legs.jpg',          box: [370, 250, 500],  cm: 22, spot: [.56, .5, .24] },
    calf:     { label: 'שוק',        placement: 'calf',     src: P + 'feet.jpg',          box: [382, 0, 656],    cm: 16, spot: [.43, .52, .26] },
    ankle:    { label: 'קרסול',      placement: 'ankle',    src: P + 'legs.jpg',          box: [230, 1000, 560], cm: 16, spot: [.43, .45, .16] }
  };
  function drawBody(g, kind, w = W, h = H) {
    const def = BODIES[kind], img = loadImage(def.src);
    g.fillStyle = '#1d1a18'; g.fillRect(0, 0, w, h);
    if (img) g.drawImage(img, def.box[0], def.box[1], def.box[2], def.box[2] * H / W, 0, 0, w, h);
  }

  /* ---------- sketches: public-domain and CC0 artworks (see CREDITS.md) ---------- */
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
  const SKETCHES = PLATES.map(p => ({ id: p.id, name: p.name, plate: p }));
  const smooth = t => t * t * (3 - 2 * t);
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
      if (def.plate.blank && def.plate.blank.some(([x0, y0, x1, y1]) => x >= x0 * w && x <= x1 * w && y >= y0 * h && y <= y1 * h)) a = 0;   // writing printed on the sheet
      if (style === 'color') { d[i] = Math.max(0, r * .85); d[i + 1] = Math.max(0, gr * .85); d[i + 2] = Math.max(0, b * .85); }
      else { d[i] = 22; d[i + 1] = 24; d[i + 2] = 32; }
      d[i + 3] = Math.round(a * 255);
    }
    g.putImageData(im, 0, 0); return c;
  }

  Object.values(BODIES).forEach(b => loadImage(b.src));

  window.TatooaArt = { BODIES, SKETCHES, drawBody, renderSketch: (def, style, size = 600) => renderPlate(def, style, size), onReady: fn => readyFns.push(fn), W, H };
})();
