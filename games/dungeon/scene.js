// The landscape behind the table: paper cut-outs in layers, painted once per season on canvases that
// the style sheet then moves. Nothing here is redrawn while you play, except when the season or the size changes.
(function (root) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // Every painter gets the same dice each time, so a resize does not move the trees.
  const dice = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const mix = (a, b, t) => { const p = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const fade = (hex, a) => hex + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');

  // Paper fibres and grain, laid over everything.
  let grainTile;
  function grain() {
    if (grainTile) return grainTile;
    const c = canvas(256, 256), x = c.getContext('2d'), r = dice(5), px = x.createImageData(256, 256);
    for (let i = 0; i < px.data.length; i += 4) { const v = 128 + (r() - 0.5) * 95; px.data[i] = px.data[i + 1] = px.data[i + 2] = v; px.data[i + 3] = 255; }
    x.putImageData(px, 0, 0);
    for (let i = 0; i < 420; i++) {
      x.strokeStyle = r() < 0.5 ? '#ffffff30' : '#00000028'; x.lineWidth = r() * 1.2 + 0.3;
      const a = r() * 256, b = r() * 256, t = r() * 6.3, l = r() * 16 + 4;
      x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(t) * l, b + Math.sin(t) * l, a + Math.cos(t + 0.6) * l * 1.6, b + Math.sin(t + 0.6) * l * 1.6); x.stroke();
    }
    return (grainTile = c);
  }

  const LOOK = {
    autumn: { sky: ['#33264f', '#8d4c74', '#f0905e', '#ffd08a'], sun: '#ffe2b0', glow: '#ffb15e', hills: ['#a0628a', '#7c466c', '#583352'], haze: '#ffb27a', needles: ['#2c4a49', '#1f3639'], water: ['#e79a74', '#6c4a74'], ground: ['#a8623a', '#7a4128', '#4b2620'], crown: ['#f7b23e', '#ee7f2b', '#c94a24', '#8f2f22'], cloud: '#ffc2a0' },
    winter: { sky: ['#060f2a', '#16305f', '#4a6da8', '#e9b7a4'], sun: '#fff0d8', glow: '#ffc9a0', hills: ['#6f8dbd', '#48689c', '#2d4a78'], haze: '#a9c2e6', needles: ['#1f4356', '#14303f'], water: ['#b9d6ea', '#7ba6c9'], ground: ['#f1f7fd', '#cfe0f0', '#9dbad8'], crown: null, cloud: '#7f97c4', snow: true, stars: true },
    spring: { sky: ['#3f92cf', '#86c5e6', '#d8efe9', '#fff4d2'], sun: '#fffbe0', glow: '#fff0b0', hills: ['#a5c9c6', '#86b39c', '#5f9574'], haze: '#eaf6ec', needles: ['#2f7558', '#205643'], water: ['#a8dcea', '#3f93bd'], ground: ['#a3cf6c', '#76ac50', '#477a3c'], crown: ['#dcf09a', '#b4dc72', '#86bd55', '#5c9545'], cloud: '#ffffff', patches: true, flowers: ['#ffffff', '#ffd84f', '#f7a8c8', '#a78be0'] },
    summer: { sky: ['#f0672c', '#ff9d3f', '#ffcf6b', '#fff2bd'], sun: '#fffde8', glow: '#fff0a0', hills: ['#eba868', '#b8925a', '#6f8f56'], haze: '#ffe6a0', needles: ['#2f6d48', '#1f5038'], water: ['#ffe29a', '#1f8fb5'], ground: ['#f6da98', '#e2b765', '#b07c3c'], crown: ['#a5d160', '#6fb14c', '#478b40', '#2c6535'], cloud: '#fff0c8' },
    dusk: { sky: ['#1d1a4a', '#5b3c86', '#e0708a', '#ffb98a'], sun: '#ffd0a0', glow: '#ff8a6a', hills: ['#8a5a92', '#5c4478', '#3a3560'], haze: '#ff9f8c', needles: ['#24405a', '#172c42'], water: ['#ff9f86', '#3f4a86'], ground: ['#5f7a5c', '#40593f', '#26382f'], crown: ['#8fae5c', '#62874c', '#44683f', '#2b4732'], cloud: '#ff9c9a', stars: true },
  };

  // One piece of paper: its shadow on what is behind, its colour, its fibres, and light on the edge that faces the sun.
  function paper(x, path, fill, { shadow = 0.35, blur = 16, rim = 0.5, side = 1, light = '#ffffff', texture = 0.3, drop = 5 } = {}) {
    x.save(); x.shadowColor = `rgba(10,8,30,${shadow})`; x.shadowBlur = blur; x.shadowOffsetX = -side * drop; x.shadowOffsetY = drop * 0.7; x.fillStyle = fill; x.fill(path); x.restore();
    x.save(); x.clip(path); x.fillStyle = fill; x.fill(path);
    if (texture) { x.globalCompositeOperation = 'overlay'; x.globalAlpha = texture; x.fillStyle = x.createPattern(grain(), 'repeat'); x.fill(path); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    if (rim) { x.translate(-side * 1.5, 1.5); x.strokeStyle = fade(light, rim); x.lineWidth = 3; x.stroke(path); }
    x.restore();
  }
  const down = (x, y0, y1, ...colours) => { const g = x.createLinearGradient(0, y0, 0, y1); colours.forEach((c, i) => g.addColorStop(i / (colours.length - 1), c)); return g; };

  // A ridge from left to right with soft bumps, closed at the bottom.
  function ridge(W, H, y, high, bumps, r) {
    const p = new Path2D(), n = bumps * 2, pts = Array.from({ length: n + 1 }, (_, i) => [(i / n) * W, y - (i % 2 ? 1 : 0.15) * high * (0.45 + r() * 0.55)]);
    p.moveTo(-20, H + 20); p.lineTo(-20, pts[0][1]);
    for (let i = 0; i < n; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], m = (ax + bx) / 2; p.bezierCurveTo(m, ay, m, by, bx, by); }
    p.lineTo(W + 20, pts[n][1]); p.lineTo(W + 20, H + 20); p.closePath();
    return p;
  }

  function spruce(x, cx, base, h, look, r, side) {
    const tiers = 6, w = h * 0.3;
    x.fillStyle = '#3a271f'; x.fillRect(cx - h * 0.025, base - h * 0.1, h * 0.05, h * 0.12);
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1), top = base - h * (0.08 + t * 0.62) - h * 0.3 * (1 - t * 0.25), bottom = base - h * (0.08 + t * 0.72), half = w * (1 - t * 0.78), p = new Path2D(), teeth = 7;
      p.moveTo(cx, top);
      p.quadraticCurveTo(cx + half * 0.35, (top + bottom) / 2, cx + half, bottom);
      for (let k = teeth; k >= 0; k--) { const a = cx - half + (k / teeth) * half * 2; if (k < teeth) p.lineTo(a + half / teeth, bottom - h * 0.028 - r() * h * 0.012); p.lineTo(a, bottom + Math.sin((k / teeth) * 3.14) * h * 0.03); }
      p.quadraticCurveTo(cx - half * 0.35, (top + bottom) / 2, cx, top); p.closePath();
      paper(x, p, mix(look.needles[1], look.needles[0], 0.3 + t * 0.7), { shadow: 0.4, blur: h * 0.035, drop: h * 0.012, rim: 0.35, side, light: look.glow });
      if (look.snow) {
        const q = new Path2D(); q.moveTo(cx, top - h * 0.01); q.quadraticCurveTo(cx + half * 0.32, (top + bottom) / 2 - h * 0.02, cx + half * 0.93, bottom - h * 0.02);
        for (let k = 5; k >= 0; k--) { const a = cx - half * 0.93 + (k / 6) * half * 1.86; q.quadraticCurveTo(a + half * 0.22, bottom - h * (0.02 + r() * 0.03), a, bottom - h * (0.055 + 0.03 * r())); }
        q.quadraticCurveTo(cx - half * 0.32, (top + bottom) / 2 - h * 0.02, cx, top - h * 0.01); q.closePath();
        paper(x, q, down(x, top, bottom, '#ffffff', '#c4d8ee'), { shadow: 0.25, blur: 5, drop: 2, rim: 0.6, side, light: '#fff6e8' });
      }
    }
  }

  function birch(x, cx, base, h, look, r, side) {
    const w = h * 0.052, lean = side * h * 0.02;
    const limb = (x0, y0, x1, y1, wide) => { x.save(); x.lineCap = 'round'; x.shadowColor = '#0a081e66'; x.shadowBlur = 8; x.shadowOffsetX = -side * 4; x.strokeStyle = '#cfc6ba'; x.lineWidth = wide; x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo((x0 + x1) / 2, y0 + (y1 - y0) * 0.35, x1, y1); x.stroke(); x.shadowColor = 'transparent'; x.strokeStyle = '#fbf7ef'; x.lineWidth = wide * 0.5; x.stroke(); x.restore(); };
    const top = base - h;
    limb(cx, base - h * 0.52, cx - h * 0.2, base - h * 0.82, w * 0.42); limb(cx, base - h * 0.6, cx + h * 0.2, base - h * 0.9, w * 0.42); limb(cx, base - h * 0.42, cx + h * 0.22, base - h * 0.62, w * 0.34); limb(cx, base - h * 0.72, cx - h * 0.1, base - h * 1.02, w * 0.3);
    if (!look.crown) for (let i = 0; i < 26; i++) { const a = r() * 6.3, q = h * (0.1 + r() * 0.24); limb(cx + Math.cos(a) * q * 0.6, base - h * 0.82 + Math.sin(a) * q * 0.5, cx + Math.cos(a) * q * 1.1, base - h * 0.86 + Math.sin(a) * q * 0.9 - h * 0.05, 1.6); }
    const trunk = new Path2D(); trunk.moveTo(cx - w * 0.75, base + 6); trunk.quadraticCurveTo(cx - w * 0.4, base - h * 0.4, cx - w * 0.16 + lean, top + h * 0.1); trunk.lineTo(cx + w * 0.16 + lean, top + h * 0.1); trunk.quadraticCurveTo(cx + w * 0.4, base - h * 0.4, cx + w * 0.75, base + 6); trunk.closePath();
    const g = x.createLinearGradient(cx - w * 0.6, 0, cx + w * 0.6, 0), lit = ['#fffdf6', '#ece5d9', '#a69db0']; (side > 0 ? lit.slice().reverse() : lit).forEach((c, i) => g.addColorStop(i / 2, c));
    paper(x, trunk, g, { side, rim: 0.4, texture: 0.4, light: look.glow, blur: 14 });
    x.save(); x.clip(trunk); x.lineCap = 'round';
    for (let i = 0; i < 30; i++) { const y = base - r() * h * 0.9, s = r() < 0.5 ? -1 : 1, l = w * (0.2 + r() * 0.55); x.strokeStyle = fade('#2a2430', 0.55 + r() * 0.45); x.lineWidth = 1.5 + r() * h * 0.007; x.beginPath(); x.moveTo(cx + s * w * 0.7, y); x.quadraticCurveTo(cx + s * w * 0.3, y + 3, cx + s * (w * 0.7 - l), y + r() * 5); x.stroke(); }
    x.restore();
    if (!look.crown) return;
    // The crown: many small leaves, darker inside and lit from the sun's side.
    const blobs = [[-0.2, 0.84, 0.19], [0.18, 0.92, 0.2], [0, 1.05, 0.21], [0.22, 0.68, 0.14], [-0.1, 0.98, 0.18], [0.02, 0.82, 0.16]];
    x.save();
    blobs.forEach(([bx, by, br]) => {
      const X = cx + bx * h, Y = base - by * h, R = br * h, n = Math.round(150 + R * 1.6);
      for (let i = 0; i < n; i++) {
        const k = i / n, a = r() * 6.3, d = Math.sqrt(r()) * R * (1.08 - k * 0.12), px = X + Math.cos(a) * d, py = Y + Math.sin(a) * d * 0.88;
        const lit = 0.5 + 0.32 * ((px - X) / R) * side - 0.42 * ((py - Y) / R) + (r() - 0.5) * 0.35, tone = Math.max(0, Math.min(3, Math.round((1 - lit * (0.45 + k * 0.7)) * 3)));
        // The leaf and, just under it, its shade. Cheaper by far than a blurred shadow per leaf.
        const a1 = h * (0.012 + r() * 0.012), a2 = h * (0.007 + r() * 0.006), turn = r() * 6.3;
        x.fillStyle = '#1a0a1e38'; x.beginPath(); x.ellipse(px - side * 2, py + 3, a1 * 1.08, a2 * 1.15, turn, 0, 6.3); x.fill();
        x.fillStyle = look.crown[tone]; x.beginPath(); x.ellipse(px, py, a1, a2, turn, 0, 6.3); x.fill();
      }
    });
    x.restore();
  }

  function cottage(x, cx, base, u, look, side) {
    const p = d => { const q = new Path2D(); q.addPath(new Path2D(d), new DOMMatrix([u, 0, 0, u, cx, base])); return q; }, o = { side, light: look.glow };
    paper(x, p('M-50 0V-52H52V0z'), down(x, base - 52 * u, base, '#c43c2c', '#8f2419'), o);
    x.strokeStyle = '#5d150e66'; x.lineWidth = u; for (let i = 1; i < 7; i++) { x.beginPath(); x.moveTo(cx - 50 * u, base - i * 7.6 * u); x.lineTo(cx + 52 * u, base - i * 7.6 * u); x.stroke(); }
    paper(x, p('M18 -92h13v26H18z'), '#6b4a44', o);
    paper(x, p('M-64 -46L1 -96L66 -46L58 -40L1 -82L-56 -40z'), look.snow ? '#f4f9ff' : '#3b2b33', o);
    paper(x, p('M-54 -46L1 -87L56 -46z'), look.snow ? '#e3edf8' : '#4d3a42', { ...o, rim: 0.2 });
    x.save(); x.shadowColor = '#ffcf5a'; x.shadowBlur = 26 * u; x.fillStyle = '#ffe08a'; x.fillRect(cx - 34 * u, base - 36 * u, 26 * u, 20 * u); x.restore();
    x.strokeStyle = '#fff8ea'; x.lineWidth = 3 * u; x.strokeRect(cx - 34 * u, base - 36 * u, 26 * u, 20 * u); x.lineWidth = 2 * u; x.beginPath(); x.moveTo(cx - 21 * u, base - 36 * u); x.lineTo(cx - 21 * u, base - 16 * u); x.moveTo(cx - 34 * u, base - 26 * u); x.lineTo(cx - 8 * u, base - 26 * u); x.stroke();
    paper(x, p('M14 0v-38h22V0z'), '#fff4e2', { ...o, blur: 6 }); x.fillStyle = '#c43c2c'; x.beginPath(); x.arc(cx + 31 * u, base - 18 * u, 2 * u, 0, 7); x.fill();
  }

  function clouds(x, W, H, look, r, n) {
    for (let i = 0; i < n; i++) {
      const cx = r() * W, cy = H * (0.05 + r() * 0.26), s = H * (0.05 + r() * 0.07), p = new Path2D();
      p.moveTo(cx - s * 2.2, cy); for (const [a, b, q] of [[-1.5, -0.35, 0.6], [-0.6, -0.8, 0.85], [0.5, -0.7, 0.8], [1.5, -0.25, 0.55]]) p.arc(cx + a * s, cy + b * s * 0.7, q * s, 3.14, 0); p.lineTo(cx + s * 2.2, cy); p.quadraticCurveTo(cx, cy + s * 0.25, cx - s * 2.2, cy); p.closePath();
      x.globalAlpha = look.stars ? 0.28 : 0.75;
      // The lit edge is a brighter copy that peeks out from behind.
      paper(x, p, mix(look.cloud, look.sun, 0.8), { shadow: 0.16, blur: 20, rim: 0 });
      x.save(); x.translate(-2.5, 3.5); paper(x, p, down(x, cy - s, cy + s * 0.2, look.cloud, mix(look.cloud, look.sky[2], 0.55)), { shadow: 0, rim: 0 }); x.restore();
      x.globalAlpha = 1;
    }
  }

  // What lies on the ground, small and many.
  function scatter(x, W, y0, y1, look, id, r, n) {
    for (let i = 0; i < n; i++) {
      const t = r(), px = r() * W, py = y0 + t * (y1 - y0), k = 0.5 + t;
      if (look.snow) { x.fillStyle = r() < 0.7 ? '#ffffff' : '#8fb4dc'; x.globalAlpha = 0.35 + r() * 0.6; x.beginPath(); x.arc(px, py, k * (0.6 + r() * 1.4), 0, 7); x.fill(); }
      else if (id === 'summer') { x.fillStyle = r() < 0.5 ? '#fff2c8' : '#a8763a'; x.globalAlpha = 0.5; x.beginPath(); x.ellipse(px, py, k * (1 + r() * 2), k * 1, 0, 0, 7); x.fill(); }
      else {
        x.globalAlpha = 0.9; x.strokeStyle = mix(look.ground[1], r() < 0.5 ? look.ground[0] : look.ground[2], 0.6); x.lineWidth = k * 1.6; x.lineCap = 'round';
        x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + (r() - 0.5) * 4, py - 6 * k, px + (r() - 0.5) * 11, py - (7 + r() * 9) * k); x.stroke();
        if (id === 'autumn' && r() < 0.45) { x.fillStyle = look.crown[Math.floor(r() * 4)]; x.beginPath(); x.ellipse(px, py, 5.5 * k, 3 * k, r() * 6, 0, 7); x.fill(); }
        if (look.flowers && r() < 0.13) { x.fillStyle = look.flowers[Math.floor(r() * 4)]; for (let q = 0; q < 5; q++) { x.beginPath(); x.arc(px + Math.cos(q * 1.257) * 3 * k, py - 11 * k + Math.sin(q * 1.257) * 3 * k, 2.2 * k, 0, 7); x.fill(); } x.fillStyle = '#ffb52e'; x.beginPath(); x.arc(px, py - 11 * k, 1.7 * k, 0, 7); x.fill(); }
      }
      x.globalAlpha = 1;
    }
  }

  // The painters, from the back to the front. Each one fills its own canvas of W by H.
  const LAYERS = {
    sky(x, W, H, look, id, r) {
      x.fillStyle = down(x, 0, H * 0.72, ...look.sky); x.fillRect(0, 0, W, H);
      if (look.stars) for (let i = 0; i < 190; i++) { const y = r() ** 1.5 * H * 0.45, q = r(); x.globalAlpha = (1 - y / (H * 0.5)) * (0.35 + q * 0.65); x.fillStyle = q > 0.8 ? '#ffe9c8' : '#ffffff'; x.beginPath(); x.arc(r() * W, y, 0.6 + q ** 4 * 2.2, 0, 7); x.fill(); }
      x.globalAlpha = 0.22; x.globalCompositeOperation = 'overlay'; x.fillStyle = x.createPattern(grain(), 'repeat'); x.fillRect(0, 0, W, H); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    },
    clouds(x, W, H, look, id, r) { clouds(x, W, H, look, r, W > H ? 6 : 4); },
    far(x, W, H, look, id, r, side) {
      const o = { light: look.glow, side, blur: 30, shadow: 0.2 };
      paper(x, ridge(W, H, H * 0.57, H * 0.15, 3, r), down(x, H * 0.42, H * 0.6, look.hills[0], mix(look.hills[0], look.haze, 0.6)), o);
      paper(x, ridge(W, H, H * 0.6, H * 0.09, 4, r), down(x, H * 0.5, H * 0.63, look.hills[1], mix(look.hills[1], look.haze, 0.45)), o);
      x.fillStyle = down(x, H * 0.5, H * 0.64, fade(look.haze, 0), fade(look.haze, 0.55)); x.fillRect(0, H * 0.5, W, H * 0.14);
    },
    near(x, W, H, look, id, r, side) {
      paper(x, ridge(W, H, H * 0.645, H * 0.045, 4, r), down(x, H * 0.59, H * 0.66, look.snow ? '#dbe8f6' : look.hills[2], look.snow ? '#a9c3e0' : mix(look.hills[2], look.needles[1], 0.5)), { light: look.glow, side });
      const n = Math.round(W / (H * 0.055));
      for (let i = 0; i < n; i++) { const t = (i + r() * 0.8) / n, edge = Math.abs(t - 0.5) * 2; if (r() > 0.25 + edge * 0.9) continue; spruce(x, t * W, H * (0.632 + r() * 0.014), H * (0.08 + edge * 0.09 + r() * 0.06), look, r, side); }
      const wide = W > H * 0.9;
      cottage(x, W * (wide ? 0.27 : 0.2), H * 0.645, H * 0.00105, look, side);
      for (const [px, k] of wide ? [[0.035, 0.32], [0.115, 0.25], [0.18, 0.2], [0.8, 0.2], [0.87, 0.27], [0.95, 0.34]] : [[0.01, 0.26], [0.86, 0.2], [0.98, 0.29]]) spruce(x, px * W, H * 0.655, H * k, look, r, side);
    },
    lake(x, W, H, look, id, r, side, sunX) {
      const y = H * 0.645, p = new Path2D(); p.rect(-10, y, W + 20, H - y); x.fillStyle = down(x, y, H * 0.86, ...look.water); x.fill(p);
      x.fillStyle = down(x, y, y + H * 0.03, '#00001440', '#00001400'); x.fillRect(0, y, W, H * 0.03);
      if (look.snow) { for (let i = 0; i < 9; i++) { x.strokeStyle = '#ffffff55'; x.lineWidth = 1 + r(); x.beginPath(); let a = r() * W, b = y + r() * H * 0.13; x.moveTo(a, b); for (let k = 0; k < 5; k++) x.lineTo((a += (r() - 0.3) * W * 0.07), (b += (r() - 0.45) * H * 0.018)); x.stroke(); } }
      // The sun on the water
      for (let i = 0; i < 150; i++) { const t = r(), l = (12 + r() * 46) * (0.5 + t), spread = W * (0.03 + t * 0.1); x.globalAlpha = (look.snow ? 0.25 : 0.55) * (1 - t * 0.6); x.fillStyle = look.sun; x.beginPath(); x.ellipse(sunX + (r() + r() - 1) * spread, y + 4 + t * H * 0.15, l, 1 + t * 1.6, 0, 0, 7); x.fill(); }
      for (let i = 0; i < 60; i++) { x.globalAlpha = 0.16; x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(r() * W, y + r() * H * 0.16, 10 + r() * 46, 1.2, 0, 0, 7); x.fill(); }
      x.globalAlpha = 1;
    },
    shore(x, W, H, look, id, r, side) {
      const o = { light: look.sun, side, blur: 24, shadow: 0.3, rim: 0.6 };
      paper(x, ridge(W, H, H * 0.8, H * 0.03, 2, r), down(x, H * 0.77, H * 0.95, look.ground[0], look.ground[1]), o);
      scatter(x, W, H * 0.795, H * 0.9, look, id, r, Math.round(W * 0.35));
      if (look.patches) for (const [a, b, k] of [[0.14, 0.86, 0.13], [0.84, 0.85, 0.15], [0.46, 0.88, 0.1]]) { const p = new Path2D(); p.ellipse(a * W, b * H, k * W, H * 0.014, 0.02, 0, 7); paper(x, p, '#f7fbff', { side, blur: 6, light: '#ffffff', texture: 0.15 }); }
    },
    front(x, W, H, look, id, r, side) {
      const wide = W > H * 0.9, o = { light: look.sun, side: 1, blur: 34, shadow: 0.42, rim: 0.4 };
      birch(x, W * (wide ? 0.045 : -0.01), H * 0.95, H * 0.62, look, r, 1); birch(x, W * (wide ? 0.955 : 1.0), H * 0.94, H * (wide ? 0.66 : 0.6), look, r, wide ? -1 : 1);
      paper(x, ridge(W, H, H * 0.93, H * 0.025, 2, r), down(x, H * 0.89, H, look.ground[1], look.ground[2]), o);
      scatter(x, W, H * 0.925, H * 1.01, look, id, r, Math.round(W * 0.35));
      const g = x.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.75); g.addColorStop(0, '#0a081e00'); g.addColorStop(1, '#0a081e80');
      x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
    },
  };
  // How far each layer moves with the pointer, in pixels.
  const DEPTH = { sky: 0, clouds: 5, far: 7, near: 13, lake: 13, shore: 20, front: 34 };
  const BLEED = 36; // extra paper outside the window, so a moved layer never shows its edge

  let place, shown = '';
  // Where the sun stands on each stage, as a share of the window, and its size.
  const SUN = { 1: [0.72, 0.36, 0.8], 2: [0.72, 0.47, 0.72], 3: [0.72, 0.56, 0.58], 4: [0.72, 0.5, 0.62], 5: [0.72, 0.33, 0.78], 6: [0.74, 0.26, 0.95], 7: [0.74, 0.22, 1.3], 8: [0.5, 0.2, 2.1], won: [0.72, 0.66, 1.2] };

  function paint(id, stage) {
    const W = innerWidth + BLEED * 2, H = innerHeight + BLEED * 2, key = `${id} ${stage} ${W}x${H}`;
    const [sx, sy, size] = SUN[stage] || SUN[1];
    document.documentElement.style.setProperty('--sun-x', `${sx * 100}vw`); document.documentElement.style.setProperty('--sun-y', `${sy * 100}vh`); document.documentElement.style.setProperty('--sun-k', size);
    if (key === shown) return;
    const first = !shown; shown = key;
    const look = LOOK[id], dpr = Math.min(devicePixelRatio || 1, 1.5), old = [...place.querySelectorAll('.lay')];
    Object.entries(LAYERS).forEach(([name, draw], i) => {
      const c = canvas(W * dpr, H * dpr), x = c.getContext('2d');
      c.className = `lay ${name}`; c.dataset.depth = DEPTH[name];
      c.style.cssText = `width:${W}px;height:${H}px;--d:${DEPTH[name]}`;
      x.scale(dpr, dpr);
      draw(x, W, H, look, id, dice(40 + i * 7), sx > 0.5 ? 1 : sx < 0.5 ? -1 : 1, sx * innerWidth + BLEED);
      place.querySelector(`[data-at=${name === 'sky' ? 'back' : name === 'clouds' ? 'clouds' : 'front'}]`).append(c);
      if (!first && !calm.matches) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1500, easing: 'ease-in-out' });
    });
    setTimeout(() => old.forEach(c => c.remove()), first || calm.matches ? 0 : 1500);
  }

  let now = ['autumn', 1], later;
  // The sun's beams, small, and stretched by the style sheet.
  function beams(c) {
    c.width = c.height = 512; const x = c.getContext('2d'), r = dice(8);
    x.translate(256, 256);
    for (let i = 0; i < 26; i++) { const a = (i + r() * 0.7) * 0.2417, w = 0.02 + r() * 0.06, g = x.createRadialGradient(0, 0, 8, 0, 0, 256); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); x.globalAlpha = 0.4 + r() * 0.6; x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a - w) * 256, Math.sin(a - w) * 256); x.lineTo(Math.cos(a + w) * 256, Math.sin(a + w) * 256); x.fill(); }
  }
  function start(el) {
    place = el;
    if (el.querySelector('.beams')) beams(el.querySelector('.beams'));
    addEventListener('resize', () => { clearTimeout(later); later = setTimeout(() => paint(...now), 180); });
    // The layers lean away from the pointer, eased by the style sheet.
    addEventListener('pointermove', e => {
      if (e.pointerType === 'touch' || calm.matches) return;
      el.style.setProperty('--px', (0.5 - e.clientX / innerWidth).toFixed(3)); el.style.setProperty('--py', (0.5 - e.clientY / innerHeight).toFixed(3));
    }, { passive: true });
  }
  const show = (id, stage) => { now = [id, stage]; paint(id, stage); };

  root.Scene = { start, show, dice, canvas, mix, fade, grain, paper, down, LOOK };
})(self);
