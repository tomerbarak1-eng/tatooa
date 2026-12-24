/* TATOOA artwork: real body photos and real historical artworks (no drawn figures), plus a set of small geometric symbols drawn in code (MINI).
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
    ['thigh', 'woman', 'thigh', 'legs', [370, 250, 500], [.56, .5, .24]], ['calf', 'woman', 'calf', 'feet', [382, 0, 656], [.43, .52, .26]],
    ['ankle', 'woman', 'ankle', 'legs', [230, 1000, 560], [.43, .45, .16]]
  ].forEach(([key, g, area, file, box, spot]) => add(key, g, area, { src: 'assets/photos/' + file + '.jpg', box, spot }));

  // Library shots: "photo area x y h" = a window of height h centred on the skin point (x, y), all as fractions of the photo.
  const SHOTS = {
    man: `B79 forearm .65 .47 .17|B1 chest .52 .36 .24|B1 ribs .44 .42 .22|B1 forearm .645 .455 .2|B1 upperarm .635 .375 .2|B1 ankle .45 .82 .2|B2 chest .45 .45 .34|B3 back .49 .42 .24
      |B5 back .5 .55 .55|B5 shoulder .7 .38 .35|B6 back .5 .75 .5|B6 neck .5 .66 .35|B6 shoulder .68 .75 .45
      |B9 back .53 .65 .6|B10 back .55 .65 .6|B11 chest .48 .42 .42|B11 ribs .45 .68 .35|B11 shoulder .78 .33 .32|B12 chest .5 .65 .9|B12 neck .5 .19 .5|B12 shoulder .82 .45 .75
      |B13 chest .5 .55 .32|B13 ribs .48 .7 .26|B14 chest .5 .5 .28|B14 upperarm .345 .55 .26|B14 forearm .345 .77 .22|B14 ribs .46 .65 .26|B15 shoulder .5 .6 .38
      |B18 hand .52 .57 .4|B19 hand .52 .43 .55|B19 wrist .25 .8 .4|B20 hand .46 .42 .45|B21 forearm .36 .8 .3|B21 hand .52 .49 .5|B21 wrist .42 .63 .35|B22 hand .55 .5 .9
      |B25 calf .47 .42 .3|B26 calf .45 .66 .25|B26 ankle .45 .78 .2|B29 thigh .435 .68 .3|B29 calf .55 .62 .6|B30 calf .55 .45 .7
      |B34 ankle .55 .6 .35`,
    woman: `B78 forearm .59 .49 .17|B78 thigh .34 .66 .17|B78 calf .34 .75 .17|B78 ankle .68 .78 .14|B35 ribs .44 .6 .24|B37 ribs .5 .62 .2|B37 upperarm .28 .35 .24|B38 chest .48 .41 .24|B38 ribs .47 .58 .2|B38 upperarm .29 .48 .24|B40 thigh .47 .605 .22|B40 calf .56 .745 .2
      |B41 calf .42 .82 .24|B41 thigh .42 .7 .22|B46 back .5 .68 .4|B46 shoulder .68 .62 .3|B46 neck .5 .45 .28
      |B47 back .5 .7 .55|B48 back .42 .5 .45|B48 ribs .32 .57 .28|B49 back .55 .68 .34|B50 back .42 .6 .36|B51 back .43 .58 .3|B52 back .45 .57 .32
      |B53 back .48 .78 .4|B53 neck .5 .6 .28|B53 shoulder .25 .72 .3|B54 back .48 .72 .5|B54 neck .47 .45 .4|B55 shoulder .3 .42 .34|B55 back .36 .58 .4|B56 shoulder .32 .65 .34|B56 upperarm .25 .78 .28
      |B57 shoulder .3 .65 .7|B57 chest .55 .65 .6|B58 neck .55 .65 .35|B59 neck .45 .38 .3|B59 chest .45 .62 .4|B60 chest .52 .62 .36|B60 neck .45 .4 .26|B61 chest .52 .58 .4|B61 neck .55 .3 .35
      |B63 upperarm .78 .3 .3|B65 hand .5 .52 .5|B65 wrist .42 .82 .35|B66 wrist .55 .78 .6|B66 hand .5 .38 .7|B67 hand .47 .5 .36|B67 forearm .8 .66 .3
      |B68 forearm .82 .38 .7|B68 hand .45 .48 .7|B69 calf .55 .6 .3|B69 ankle .62 .33 .28|B71 calf .5 .62 .7|B71 thigh .2 .65 .7|B73 thigh .36 .62 .28|B74 thigh .38 .48 .26
      |B75 thigh .38 .48 .26|B75 calf .4 .7 .24|B77 thigh .48 .36 .26`
  };
  for (const [g, list] of Object.entries(SHOTS)) for (const item of list.split('|')) {
    const [photo, area, x, y, h] = item.trim().split(/\s+/);
    add(photo + '-' + area, g, area, { src: 'assets/lib/body/' + photo + '.jpg', at: [+x, +y, +h] });
  }
  // Openings of the modest drape (see holeOf) that are moved off the default, as [cx, cy, width, height] in the window: they keep the
  // opening above the nipples and the bra, and away from swimwear and underwear lines. The tattoo starts at the centre of its opening.
  const HOLES = {
    'B1-chest': [.5, .42, .44, .25], 'B1-ribs': [.64, .46, .32, .24], 'B2-chest': [.5, .455, .38, .21], 'B13-chest': [.5, .38, .44, .28], 'B14-chest': [.45, .36, .5, .26],
    'B37-ribs': [.55, .42, .42, .3], 'B38-chest': [.5, .33, .42, .26], 'B59-chest': [.5, .42, .46, .3], 'B54-back': [.5, .38, .46, .28], 'B53-back': [.48, .45, .54, .4]
  };
  for (const [k, hole] of Object.entries(HOLES)) if (BODIES[k]) BODIES[k].hole = hole;
  const shotsFor = (g, area) => Object.keys(BODIES).filter(k => BODIES[k].g === g && BODIES[k].area === area);
  const boxOf = (def, img) => def.box ? [def.box[0], def.box[1], def.box[2], def.box[2] * H / W] : windowAt(img, ...def.at);
  function spotOf(key) { // where the tattoo starts inside the window, and how wide
    const def = BODIES[key];
    if (def.spot) return def.spot;
    const img = loadImage(def.src), scale = AREAS[def.area].scale;
    if (def.hole) return [def.hole[0], def.hole[1], scale];
    if (!img) return [.5, .5, scale];
    const [x, y, w, h] = windowAt(img, ...def.at);
    return [clamp((def.at[0] * img.width - x) / w, .05, .95), clamp((def.at[1] * img.height - y) / h, .05, .95), scale];
  }
  /* ---------- modest drape ----------
     Every built-in close-up is covered with dark cloth, except an opening around the tattoo spot, the way an artist drapes a client.
     The rest of the body is never shown. holeOf() gives the opening as [cx, cy, width, height], all fractions of the window.
     A shot can set its own `hole` in BODIES when the default opening would show too much or too little. */
  const LIMBS = new Set(['forearm', 'wrist', 'hand', 'calf', 'ankle', 'upperarm', 'neck']);
  function holeOf(key) {
    const def = BODIES[key];
    if (def.hole) return def.hole;
    const [sx, sy, sc] = spotOf(key), hw = clamp(sc * 1.9, .5, .66);
    return [sx, sy, hw, hw * .8 * (LIMBS.has(def.area) ? 1.25 : 1.1)];
  }
  function holePath(key, w = W, h = H) { // the opening as a shape on a w x h canvas (the tattoo is clipped to it, like ink under cloth)
    const [cx, cy, hw, hh] = holeOf(key), pw = hw * w, ph = hh * h, p = new Path2D();
    p.roundRect((cx - hw / 2) * w, (cy - hh / 2) * h, pw, ph, Math.min(pw, ph) * .32);
    return p;
  }
  let weave = null;
  function weaveTile() { // a tiny fabric texture: fine grain (lines would alias when the picture is shown small)
    if (weave) return weave;
    const t = mk(48, 48), x = t.getContext('2d'), im = x.createImageData(48, 48);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() < .5 ? 0 : 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 6 + Math.random() * 16; }
    x.putImageData(im, 0, 0);
    return (weave = t);
  }
  const drapeCache = new Map();
  function drapeLayer(key, w, h) { // the cloth with its opening, drawn once per shot and size
    const ck = key + '|' + w + 'x' + h;
    if (drapeCache.has(ck)) return drapeCache.get(ck);
    let seed = 7; for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const s = w / 800, [cx, cy, hw, hh] = holeOf(key), pw = hw * w, ph = hh * h, hole = holePath(key, w, h);
    const cloth = mk(w, h), c = cloth.getContext('2d');
    c.fillStyle = '#2b2a2f'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { // broad soft folds
      const a = rnd() * Math.PI, nx = Math.cos(a), ny = Math.sin(a), mx = rnd() * w, my = rnd() * h, len = (80 + rnd() * 220) * s * 2.2;
      const gr = c.createLinearGradient(mx - nx * len / 2, my - ny * len / 2, mx + nx * len / 2, my + ny * len / 2), light = i % 2 === 0;
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, light ? 'rgba(255,255,255,.075)' : 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    }
    c.save(); c.shadowOffsetX = -5000;                    // wrinkles that pull toward the opening; only their blurred shadows land on the cloth
    c.shadowBlur = 16 * s;
    for (let i = 0; i < 12; i++) {
      const a = (i + rnd() * .8) / 12 * Math.PI * 2, ex = Math.cos(a), ey = Math.sin(a), r0 = .52 + rnd() * .2, len = (.07 + rnd() * .2) * Math.min(w, h);
      const x0 = cx * w + ex * pw * r0, y0 = cy * h + ey * ph * r0, bend = (rnd() - .5) * 60 * s;
      c.shadowColor = i % 2 ? 'rgba(255,255,255,.11)' : 'rgba(0,0,0,.4)'; c.strokeStyle = '#000'; c.lineWidth = (8 + rnd() * 14) * s; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x0 + 5000, y0); c.quadraticCurveTo(x0 + ex * len * .5 + ey * bend + 5000, y0 + ey * len * .5 - ex * bend, x0 + ex * len + 5000, y0 + ey * len); c.stroke();
    }
    c.restore();
    const pat = c.createPattern(weaveTile(), 'repeat');
    try { pat.setTransform(new DOMMatrix().scale(Math.max(.5, s))); } catch (e) { /* older browsers: the texture just stays at its own size */ }
    c.fillStyle = pat; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fill(hole);   // the opening
    c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1.6 * s; c.stroke(hole);   // the hem
    const L = mk(w, h), g = L.getContext('2d');
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 30 * s; g.shadowOffsetY = 7 * s;   // the cloth shades the skin next to it
    g.drawImage(cloth, 0, 0);
    if (drapeCache.size > 14) drapeCache.delete(drapeCache.keys().next().value);
    drapeCache.set(ck, L);
    return L;
  }
  // drape = false only for the home page picture, a plain forearm that shows nothing else of the body.
  function drawBody(g, key, w = W, h = H, drape = true) {
    const def = BODIES[key], img = loadImage(def.src);
    g.fillStyle = '#e9e5df'; g.fillRect(0, 0, w, h);
    if (img) { const [sx, sy, sw, sh] = boxOf(def, img); g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h); if (drape) g.drawImage(drapeLayer(key, w, h), 0, 0); }
  }

  /* ---------- whole-body map: click an area to zoom in ---------- */
  const lib = n => 'assets/lib/body/' + n + '.jpg';
  const MAPS = {
    man: {
      // Everyday clothes (B79), so the first screen is not revealing; the close-ups behind the spots still show bare skin only.
      front: { src: lib('B79'), at: [.5, .52, .72], spots: { neck: [.53, .275], shoulder: [.63, .315], chest: [.53, .37], ribs: [.46, .455], upperarm: [.655, .43], forearm: [.655, .5], wrist: [.4, .51], hand: [.43, .57], thigh: [.6, .655], calf: [.46, .72], ankle: [.63, .765] } },
      // B80 is clothed too and cut off at the thigh, so this view has no calf or ankle spot; the back close-ups still show bare skin only.
      back: { src: lib('B80'), at: [.5, .52, .78], spots: { neck: [.49, .278], shoulder: [.37, .33], back: [.5, .43], upperarm: [.3, .47], forearm: [.692, .489], hand: [.628, .52], thigh: [.44, .8] } }
    },
    woman: {
      front: { src: lib('B78'), at: [.5, .52, .833], spots: { neck: [.49, .25], shoulder: [.61, .285], chest: [.53, .34], ribs: [.44, .46], upperarm: [.62, .42], forearm: [.33, .37], wrist: [.335, .27], hand: [.545, .585], thigh: [.34, .64], calf: [.35, .745], ankle: [.68, .79] } },
      back: { src: lib('B44'), at: [.5, .5, 1], spots: { neck: [.5, .23], shoulder: [.35, .3], back: [.5, .37], upperarm: [.26, .37], forearm: [.28, .45], hand: [.38, .49], thigh: [.43, .76], calf: [.43, .875] } }
    }
  };
  function mapPoints(gender, view) { // hotspot positions in stage pixels, once the photo is loaded
    const m = MAPS[gender][view], img = loadImage(m.src);
    if (!img) return null;
    const box = windowAt(img, ...m.at), [sx, sy, sw, sh] = box;
    return { img, box, points: Object.entries(m.spots).map(([area, [x, y]]) => ({ area, x: (x * img.width - sx) / sw * W, y: (y * img.height - sy) / sh * H })) };
  }
  function drawMap(g, gender, view, hover, labels = true) {
    g.fillStyle = '#e9e5df'; g.fillRect(0, 0, W, H);
    const m = mapPoints(gender, view);
    if (!m) return;
    g.drawImage(m.img, ...m.box, 0, 0, W, H);
    if (!labels) return;
    g.save(); g.font = '600 24px Heebo, Arial, sans-serif'; g.direction = 'rtl'; g.textBaseline = 'middle'; g.textAlign = 'center';
    for (const p of m.points) {
      const on = p.area === hover, text = AREAS[p.area].label, tw = g.measureText(text).width + 26, left = p.x < W * .49 || p.area === 'neck';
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
  const mapAreas = (gender, view) => Object.keys(MAPS[gender][view].spots);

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
    wave: 'sea', 'wave-lines': 'sea', swallow: 'birds', 'swallow-low': 'birds', crane: 'birds', pheasant: 'birds', skull: 'symbols', wing: 'symbols' };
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
  const COLORFUL = new Set(['plate-lily-bloom', 'plate-jelly-yellow', 'plate-lily', 'T95', 'plate-iris-bloom', 'T24', 'T93', 'plate-wave', 'T40', 'plate-flowers', 'T29', 'plate-iris',
    'T49', 'T55', 'T44', 'plate-jelly-disk', 'T51', 'T6', 'T90', 'T50', 'T20', 'plate-jelly-blue', 'T33', 'T94', 'T19', 'plate-rosebud', 'plate-moth-big', 'T82', 'T87', 'T91',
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

  /* ---------- small symbols: hearts, arrows, lines, stars and other emoji-like marks ----------
     Plain geometric shapes drawn here on a 100 x 100 box (no source image, so nothing to credit).
     A part is [path, mode, colour?, options?]. Modes: f = solid shape (outline only in fine styles), s = line, d = small solid dot,
     k = fill that only shows in the colour style, x = line cut out of the solid shape (an outline in fine styles).
     Options: m = also draw the mirror image, n and a = n copies turned by a degrees around the centre, w = line width factor. */
  const f2 = v => +v.toFixed(1);
  const ring = (cx, cy, r) => `M${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}Z`;
  const starPath = (n, R, r) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = (-90 + i * 180 / n) * Math.PI / 180, q = i % 2 ? r : R; d += (i ? 'L' : 'M') + f2(50 + q * Math.cos(a)) + ' ' + f2(50 + q * Math.sin(a)); } return d + 'Z'; };
  const sparkle = (cx, cy, r) => `M${cx} ${cy - r}Q${f2(cx + r * .1)} ${f2(cy - r * .1)} ${cx + r} ${cy}Q${f2(cx + r * .1)} ${f2(cy + r * .1)} ${cx} ${cy + r}Q${f2(cx - r * .1)} ${f2(cy + r * .1)} ${cx - r} ${cy}Q${f2(cx - r * .1)} ${f2(cy - r * .1)} ${cx} ${cy - r}Z`;
  const pill = (x0, y, x1, h) => `M${x0 + h / 2} ${y}H${x1 - h / 2}A${h / 2} ${h / 2} 0 0 1 ${x1 - h / 2} ${y + h}H${x0 + h / 2}A${h / 2} ${h / 2} 0 0 1 ${x0 + h / 2} ${y}Z`;
  const HEART = 'M50 90C22 70 7 52 7 32C7 17 18 8 31 8C40 8 47 13 50 21C53 13 60 8 69 8C82 8 93 17 93 32C93 52 78 70 50 90Z';
  const SQUARE = 'M20 8H80A12 12 0 0 1 92 20V80A12 12 0 0 1 80 92H20A12 12 0 0 1 8 80V20A12 12 0 0 1 20 8Z';
  const MINI = [
    ['heart', 'לב', '#d7263d', [[HEART, 'f']]],
    ['heart-broken', 'לב שבור', '#d7263d', [[HEART, 'f'], ['M50 21L40 36L60 52L44 70L50 90', 'x', null, { w: 1.7 }]]],
    ['star', 'כוכב', '#ffb703', [[starPath(5, 47, 20), 'f']]],
    ['star-six', 'כוכב שישה קודקודים', '#4361ee', [[starPath(6, 47, 27), 'f']]],
    ['sparkle', 'ניצוץ', '#7b2cbf', [[sparkle(50, 50, 46), 'f']]],
    ['sparkles', 'ניצוצות', '#f72585', [[sparkle(40, 58, 34), 'f'], [sparkle(78, 22, 17), 'f'], [sparkle(80, 78, 12), 'f']]],
    ['arrow-fat', 'חץ עבה', '#1d3557', [['M6 38H58V16L95 50L58 84V62H6Z', 'f']]],
    ['arrow-thin', 'חץ דק', '#1d3557', [['M8 50H90', 's'], ['M64 24L92 50L64 76', 's']]],
    ['arrow-curve', 'חץ מעוקל', '#1d3557', [['M14 80C14 42 38 24 80 28', 's'], ['M60 8L82 28L64 48', 's']]],
    ['arrow-both', 'חץ דו־כיווני', '#1d3557', [['M12 50H88', 's'], ['M30 30L9 50L30 70', 's'], ['M70 30L91 50L70 70', 's']]],
    ['arrow-diagonal', 'חץ אלכסוני', '#1d3557', [['M16 84L82 18', 's'], ['M42 16H84V58', 's']]],
    ['line', 'פס', '#e63946', [[pill(6, 40, 94, 20), 'f']]],
    ['lines-two', 'שני פסים', '#e63946', [[pill(6, 24, 94, 18), 'f'], [pill(6, 58, 94, 18), 'f']]],
    ['lines-three', 'שלושה פסים', '#e63946', [[pill(10, 14, 90, 14), 'f'], [pill(10, 43, 90, 14), 'f'], [pill(10, 72, 90, 14), 'f']]],
    ['dashes', 'קו מקווקו', '#e63946', [[pill(3, 43, 31, 14), 'f'], [pill(36, 43, 64, 14), 'f'], [pill(69, 43, 97, 14), 'f']]],
    ['wave', 'גל', '#0077b6', [['M5 52Q19 22 33 52T61 52T89 52', 's', null, { w: 1.4 }]]],
    ['zigzag', 'זיגזג', '#f77f00', [['M6 62L24 36L42 62L60 36L78 62L94 36', 's', null, { w: 1.4 }]]],
    ['plus', 'פלוס', '#d7263d', [['M38 8H62V38H92V62H62V92H38V62H8V38H38Z', 'f']]],
    ['cross-x', 'איקס', '#d7263d', [['M20 20L80 80', 's', null, { w: 1.7 }], ['M80 20L20 80', 's', null, { w: 1.7 }]]],
    ['check', 'וי', '#2a9d8f', [['M14 54L38 78L88 24', 's', null, { w: 1.8 }]]],
    ['lightning', 'ברק', '#ffb703', [['M62 4L18 56H44L36 96L82 40H55Z', 'f']]],
    ['moon', 'ירח', '#7b2cbf', [['M64 6A46 46 0 1 0 94 68A36 36 0 1 1 64 6Z', 'f']]],
    ['sun', 'שמש', '#f77f00', [[ring(50, 50, 19), 'f'], ['M50 10V22', 's', null, { n: 12, a: 30 }]]],
    ['cloud', 'ענן', '#48cae4', [['M28 78C10 78 6 56 24 52C22 32 44 24 56 38C64 24 86 30 84 50C100 50 100 78 82 78Z', 'f']]],
    ['drop', 'טיפה', '#0096c7', [['M50 6C50 6 18 46 18 64C18 82 32 94 50 94C68 94 82 82 82 64C82 46 50 6 50 6Z', 'f']]],
    ['flame', 'להבה', '#e63946', [['M50 4C54 28 82 40 82 64C82 84 68 96 50 96C32 96 18 84 18 64C18 50 28 42 34 30C36 40 42 44 46 42C50 34 46 16 50 4Z', 'f']]],
    ['leaf', 'עלה', '#2d6a4f', [['M12 88C12 44 40 14 90 10C88 62 60 88 12 88Z', 'f'], ['M16 84L58 42', 'x']]],
    ['crown', 'כתר', '#ffb703', [['M10 82L8 30L32 52L50 14L68 52L92 30L90 82Z', 'f'], ['M12 68H88', 'x']]],
    ['gem', 'יהלום', '#00b4d8', [['M26 18H74L96 42L50 92L4 42Z', 'f'], ['M4 42H96', 'x'], ['M36 42L50 18L64 42L50 92Z', 'x']]],
    ['spade', 'ספייד', '#2b2d42', [['M50 6C50 6 8 40 8 62C8 78 22 84 34 78C40 76 44 72 46 68C46 80 42 88 34 94H66C58 88 54 80 54 68C56 72 60 76 66 78C78 84 92 78 92 62C92 40 50 6 50 6Z', 'f']]],
    ['eye', 'עין', '#3a0ca3', [['M4 50Q50 6 96 50Q50 94 4 50Z', 's'], [ring(50, 50, 15), 's'], [ring(50, 50, 6), 'd']]],
    ['smiley', 'סמיילי', '#ffd60a', [[ring(50, 50, 42), 'k'], [ring(50, 50, 42), 's'], [ring(36, 40, 5), 'd', '#1b1a22'], [ring(64, 40, 5), 'd', '#1b1a22'], ['M28 60Q50 84 72 60', 's', '#1b1a22']]],
    ['infinity', 'אינסוף', '#7209b7', [['M50 50C62 30 90 30 90 50C90 70 62 70 50 50C38 30 10 30 10 50C10 70 38 70 50 50Z', 's', null, { w: 1.3 }]]],
    ['circle', 'עיגול', '#e63946', [[ring(50, 50, 38), 's', null, { w: 1.4 }]]],
    ['dot', 'נקודה', '#e63946', [[ring(50, 50, 18), 'd']]],
    ['dots-three', 'שלוש נקודות', '#e63946', [[ring(18, 50, 11), 'd'], [ring(50, 50, 11), 'd'], [ring(82, 50, 11), 'd']]],
    ['triangle', 'משולש', '#e76f51', [['M50 10L92 86H8Z', 's', null, { w: 1.3 }]]],
    ['rhombus', 'מעוין', '#06d6a0', [['M50 6L92 50L50 94L8 50Z', 'f']]],
    ['paw', 'כפה', '#8d5524', [[ring(20, 46, 10), 'f'], [ring(38, 26, 10), 'f'], [ring(62, 26, 10), 'f'], [ring(80, 46, 10), 'f'], ['M50 48C36 48 24 62 24 74C24 86 36 88 50 82C64 88 76 86 76 74C76 62 64 48 50 48Z', 'f']]],
    ['butterfly', 'פרפר', '#f72585', [['M48 46C40 14 8 6 8 32C8 50 30 58 48 50Z', 'f', null, { m: 1 }], ['M48 54C30 58 16 70 22 84C30 96 46 78 48 56Z', 'f', null, { m: 1 }], ['M50 28C53 28 55 36 55 50C55 64 52 82 50 84C48 82 45 64 45 50C45 36 47 28 50 28Z', 'f', '#2b2d42'], ['M48 32C44 22 40 16 36 12', 's', '#2b2d42', { m: 1, w: .7 }]]],
    ['anchor', 'עוגן', '#1d3557', [[ring(50, 18, 9), 's'], ['M50 27V90', 's'], ['M32 42H68', 's'], ['M12 62C14 82 32 90 50 90C68 90 86 82 88 62', 's'], ['M6 68L12 60L20 68', 's', null, { w: .8 }], ['M94 68L88 60L80 68', 's', null, { w: .8 }]]],
    ['note', 'תו מוזיקלי', '#3a0ca3', [['M26 78A15 11 -20 1 0 58 70A15 11 -20 1 0 26 78Z', 'f'], ['M58 70V12L86 26V40L64 30', 's', null, { w: 1.2 }]]],
    ['flower', 'פרח', '#f72585', [['M50 46C40 34 40 14 50 6C60 14 60 34 50 46Z', 'f', null, { n: 6, a: 60 }], [ring(50, 50, 11), 'f', '#ffb703']]],
    ['snowflake', 'פתית שלג', '#48cae4', [['M50 8V92', 's', null, { n: 3, a: 60 }], ['M50 22L40 12M50 22L60 12M50 36L42 28M50 36L58 28', 's', null, { n: 6, a: 60, w: .8 }]]],
    ['dice', 'קובייה', '#e63946', [[SQUARE, 'k'], [SQUARE, 's'], [ring(30, 30, 6), 'd'], [ring(70, 30, 6), 'd'], [ring(50, 50, 6), 'd'], [ring(30, 70, 6), 'd'], [ring(70, 70, 6), 'd']]]
  ];
  const INK = '#16181f', OUTLINE = '#1b1a22';
  function renderMini(def, style, size) {
    const c = mk(size, size), g = c.getContext('2d'), fine = style === 'fineline' || style === 'minimal', col = style === 'color';
    const lw = style === 'fineline' ? 2.2 : style === 'minimal' ? 3.4 : style === 'blackwork' ? 7 : 5;
    g.scale(size / 100, size / 100); g.lineJoin = 'round'; g.lineCap = 'round';
    const run = (fn, o) => { for (let j = 0; j < (o.n || 1); j++) for (const mir of o.m ? [0, 1] : [0]) {
      g.save(); if (mir) { g.translate(100, 0); g.scale(-1, 1); } g.translate(50, 50); g.rotate(j * (o.a || 0) * Math.PI / 180); g.translate(-50, -50); fn(); g.restore(); } };
    for (const [d, mode, c2, o = {}] of def.mini.parts) {
      const p = new Path2D(d), w = lw * (o.w || 1), tint = c2 || def.mini.color;
      if (mode === 'k') { if (col) run(() => { g.fillStyle = tint; g.fill(p); }, o); continue; }
      if (mode === 'x') {                                                  // a line through the solid shape: an outline in the fine styles
        if (fine) run(() => { g.strokeStyle = INK; g.lineWidth = w * .7; g.stroke(p); }, o);
        else run(() => { g.globalCompositeOperation = 'destination-out'; g.lineWidth = w * .8; g.stroke(p); }, o);
        continue;
      }
      if (mode === 'd') run(() => { g.fillStyle = col ? (c2 || OUTLINE) : INK; g.fill(p); if (fine) { g.strokeStyle = g.fillStyle; g.lineWidth = lw * .6; g.stroke(p); } }, o);
      else if (mode === 's') run(() => {
        if (col) { g.strokeStyle = OUTLINE; g.lineWidth = w + 3.6; g.stroke(p); }
        g.strokeStyle = col ? tint : INK; g.lineWidth = w; g.stroke(p);
      }, o);
      else run(() => {                                                    // f
        if (!fine) { g.fillStyle = col ? tint : INK; g.fill(p, 'evenodd'); }
        g.strokeStyle = col ? OUTLINE : INK; g.lineWidth = col ? 3.6 : lw; g.stroke(p);
      }, o);
    }
    return c;
  }
  SKETCHES.push(...MINI.map(([id, name, color, parts]) => ({ id: 'mini-' + id, name, cat: 'mini', mini: { color, parts } })));

  window.TatooaArt = {
    BODIES, AREAS, SKETCHES, CATEGORIES, inCategory, W, H, drawBody, spotOf, holeOf, holePath, shotsFor, drawMap, hitMap, mapAreas,
    renderSketch: (def, style, size = 600) => def.mini ? renderMini(def, style, size) : renderPlate(def, style, size),
    isReady: key => !!loadImage(BODIES[key].src), sketchReady: def => !def.plate || !!loadImage(def.plate.src),
    onReady: fn => readyFns.push(fn)
  };
})();
