/* TATOOA skin tracker: follows one patch of skin in the camera picture, for the live camera (livecam.js).
   Legs and forearm: the visitor aims a frame on the screen at the leg and locks it; from then on each picture is lined up with the locked one.
   Hand, until it is attached: the hand tracker says where the patch is, and following the skin itself keeps the design from trembling.
   There is no body or face detection and no skin-colour test, so it works the same on every skin tone and needs no download.
   How: about 80 small patches around the frame are compared, from coarse to fine, and one common move, turn and scale is solved
   for all of them together (Gauss-Newton). Patches that disagree (background, a passing hand) get little weight. Lining up
   with the locked picture, not with the previous one, keeps the design from drifting. */
'use strict';
window.TatooaSkin = (() => {
  const LONG = 360, LEVELS = 4, HALF = 3, S = 50;   // working size, pyramid levels, patch half-size, scale of the turn/size unknowns
  const small = document.createElement('canvas');

  function pyramid(source, W, H) {
    const k = LONG / Math.max(W, H), w = Math.round(W * k), h = Math.round(H * k);
    if (small.width !== w || small.height !== h) { small.width = w; small.height = h; }
    const g = small.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(source, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, a = new Float32Array(w * h);
    for (let i = 0, j = 0; i < a.length; i++, j += 4) a[i] = .299 * d[j] + .587 * d[j + 1] + .114 * d[j + 2];
    const levels = [grad({ w, h, v: soften(a, w, h) })];
    for (let l = 1; l < LEVELS; l++) levels.push(grad(halve(levels[l - 1])));
    return { k, levels };
  }
  function soften(a, w, h) {   // light blur, so sensor noise doesn't count as detail
    const t = new Float32Array(a.length), o = new Float32Array(a.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; t[i] = (a[x ? i - 1 : i] + 2 * a[i] + a[x < w - 1 ? i + 1 : i]) / 4; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; o[i] = (t[y ? i - w : i] + 2 * t[i] + t[y < h - 1 ? i + w : i]) / 4; }
    return o;
  }
  function halve(p) {
    const w = p.w >> 1, h = p.h >> 1, v = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = 2 * y * p.w + 2 * x; v[y * w + x] = (p.v[i] + p.v[i + 1] + p.v[i + p.w] + p.v[i + p.w + 1]) / 4; }
    return { w, h, v: soften(v, w, h) };
  }
  function grad(p) {
    const { w, h, v } = p; p.gx = new Float32Array(w * h); p.gy = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; p.gx[i] = (v[i + 1] - v[i - 1]) / 2; p.gy[i] = (v[i + w] - v[i - w]) / 2; }
    return p;
  }
  const at = (a, w, x, y) => { const X = x | 0, Y = y | 0, fx = x - X, fy = y - Y, i = Y * w + X; return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + w] * (1 - fx) + a[i + w + 1] * fx) * fy; };

  // The best-textured point of each cell around the frame (inside it only, so the background behind the leg isn't followed).
  function pick(p, box) {
    const { w, h, gx, gy } = p, cell = 11, out = [];
    const c = Math.cos(box.a || 0), s = Math.sin(box.a || 0), hw = box.w * .44, hh = box.h * .5;   // half sizes; a = the frame's angle
    const rx = Math.abs(c) * hw + Math.abs(s) * hh, ry = Math.abs(s) * hw + Math.abs(c) * hh;
    const x0 = Math.max(8, box.x - rx), x1 = Math.min(w - 9, box.x + rx), y0 = Math.max(8, box.y - ry), y1 = Math.min(h - 9, box.y + ry);
    for (let cy = y0; cy < y1; cy += cell) for (let cx = x0; cx < x1; cx += cell) {
      const ux = cx + cell / 2 - box.x, uy = cy + cell / 2 - box.y;
      if (Math.abs(ux * c + uy * s) > hw || Math.abs(uy * c - ux * s) > hh) continue;
      let best = 0, bx = 0, by = 0;
      for (let y = cy | 0; y < Math.min(cy + cell, y1); y += 2) for (let x = cx | 0; x < Math.min(cx + cell, x1); x += 2) {
        let a = 0, b = 0, c = 0;
        for (let v = -2; v <= 2; v += 2) for (let u = -2; u <= 2; u += 2) { const i = (y + v) * w + x + u; a += gx[i] * gx[i]; b += gx[i] * gy[i]; c += gy[i] * gy[i]; }
        const e = a + c + .8 * ((a + c) - Math.hypot(a - c, 2 * b));   // corners first, plain edges after
        if (e > best) { best = e; bx = x; by = y; }
      }
      if (best > 2) out.push({ x: bx, y: by, e: best, trust: 1 });
    }
    return out.sort((a, b) => b.e - a.e).slice(0, box.max || 80);
  }
  function solve4(A, b) {
    for (let i = 0; i < 4; i++) {
      let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
      if (Math.abs(A[i][i]) < 1e-9) return null;
      for (let r = i + 1; r < 4; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < 4; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
    }
    for (let i = 3; i >= 0; i--) { for (let c = i + 1; c < 4; c++) b[i] -= A[i][c] * b[c]; b[i] /= A[i][i]; }
    return b;
  }

  // T maps the locked picture to the current one: x' = m·dx − n·dy + cx + tx,  y' = n·dx + m·dy + cy + ty  (dx, dy from the frame's centre).
  function align(key, cur, start) {
    let T = { ...start }, good = 0;
    const N = (2 * HALF + 1) ** 2, I = new Float32Array(N), K = new Float32Array(N), GX = new Float32Array(N), GY = new Float32Array(N), DX = new Float32Array(N), DY = new Float32Array(N);
    for (let l = LEVELS - 1; l >= 0; l--) {
      const a = key.levels[l], b = cur.levels[l], s = 1 / (1 << l);
      for (let it = 0; it < (l ? 7 : 5); it++) {
        const A = [0, 1, 2, 3].map(() => [0, 0, 0, 0]), r = [0, 0, 0, 0]; let used = 0, fine = 0, total = 0;
        for (const p of key.points) {
          total++;
          let n = 0, mi = 0, mk = 0, out = false;
          for (let v = -HALF; v <= HALF && !out; v++) for (let u = -HALF; u <= HALF; u++) {
            const kx = p.x * s + u, ky = p.y * s + v, dx = kx - key.cx * s, dy = ky - key.cy * s;
            const x = T.m * dx - T.n * dy + (key.cx + T.tx) * s, y = T.n * dx + T.m * dy + (key.cy + T.ty) * s;
            if (kx < 1 || ky < 1 || kx > a.w - 3 || ky > a.h - 3 || x < 1 || y < 1 || x > b.w - 3 || y > b.h - 3) { out = true; break; }
            K[n] = at(a.v, a.w, kx, ky); I[n] = at(b.v, b.w, x, y); GX[n] = at(b.gx, b.w, x, y); GY[n] = at(b.gy, b.w, x, y); DX[n] = dx; DY[n] = dy;
            mi += I[n]; mk += K[n]; n++;
          }
          if (out) continue;
          mi /= n; mk /= n;
          let ii = 0, kk = 0, ik = 0; for (let i = 0; i < n; i++) { const x = I[i] - mi, y = K[i] - mk; ii += x * x; kk += y * y; ik += x * y; }
          const like = ik / (Math.sqrt(ii * kk) + 1e-6), gain = Math.min(1.6, Math.max(.6, Math.sqrt(ii / (kk + 1e-6))));
          used++; if (like > .7) fine++;
          if (!l) p.like = like;
          const w = (like > .2 ? like * like : .02) * p.trust * p.trust / (1 + ii / n * .02);   // agreeing patches lead; very strong edges don't drown the skin
          for (let i = 0; i < n; i++) {
            const e = gain * (K[i] - mk) - (I[i] - mi), J = [(GX[i] * DX[i] + GY[i] * DY[i]) / (S * s), (GY[i] * DX[i] - GX[i] * DY[i]) / (S * s), GX[i], GY[i]];
            for (let c = 0; c < 4; c++) { r[c] += w * J[c] * e; for (let d = c; d < 4; d++) A[c][d] += w * J[c] * J[d]; }
          }
        }
        if (used < 8) return null;
        for (let c = 0; c < 4; c++) { for (let d = 0; d < c; d++) A[c][d] = A[d][c]; }
        const damp = (A[0][0] + A[1][1] + A[2][2] + A[3][3]) * .0015 + 1e-3; for (let c = 0; c < 4; c++) A[c][c] += damp;   // smooth skin: stay rather than guess
        const q = solve4(A, r); if (!q) return null;
        T.m += q[0] / (S * s); T.n += q[1] / (S * s); T.tx += q[2] / s; T.ty += q[3] / s; good = fine / total;
        if (Math.hypot(q[2], q[3]) < .01 && Math.hypot(q[0], q[1]) < .01) break;
      }
    }
    return { T, good };
  }

  /* lock() starts following the frame { x, y, w, h, a: angle, max: patches } (picture pixels). update() returns { x, y, m, n, good }: where the frame's
     centre is now and the turn and size since the lock, or null while it can't be found. */
  function lock(source, W, H, box) {
    let key, base = { x: box.x, y: box.y, m: 1, n: 0 }, T, misses = 0, view;
    const setKey = (pyr, x, y, m, n) => {
      const k = pyr.k, z = Math.hypot(m, n);
      key = { levels: pyr.levels, cx: x * k, cy: y * k };
      key.points = pick(pyr.levels[0], { x: x * k, y: y * k, w: box.w * k * z, h: box.h * k * z, a: (box.a || 0) + Math.atan2(n, m), max: box.max });
      base = { x, y, m, n }; T = { m: 1, n: 0, tx: 0, ty: 0 };
    };
    view = pyramid(source, W, H); setKey(view, box.x, box.y, 1, 0);
    return {
      detail: key.points.length,
      get lost() { return misses > 24; },
      update(src) {
        const cur = pyramid(src, W, H), res = align(key, cur, T);
        const z = res && Math.hypot(res.T.m, res.T.n);
        if (!res || res.good < .3 || z < .4 || z > 2.5) { misses++; return null; }
        misses = 0; T = res.T;
        for (const p of key.points) if (p.like !== undefined) p.trust += (Math.min(1, Math.max(.05, p.like * 1.4 - .3)) - p.trust) * .2;   // a patch that keeps disagreeing isn't skin of this leg
        const p = { x: base.x + T.tx / cur.k, y: base.y + T.ty / cur.k, m: base.m * T.m - base.n * T.n, n: base.m * T.n + base.n * T.m, good: res.good };
        // the view changed a lot (nearer, turned, other light): go on from a fresh picture
        if (res.good > .42 && (z < .8 || z > 1.25 || Math.abs(Math.atan2(T.n, T.m)) > .35 || res.good < .55)) setKey(cur, p.x, p.y, p.m, p.n);
        return p;
      }
    };
  }
  return { lock };
})();
