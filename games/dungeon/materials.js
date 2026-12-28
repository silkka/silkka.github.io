// What things are made of: card frames, card backs, the little scene in each card's window, wood and the map.
// Painted once when the page opens and handed to the style sheet as --m-... variables.
(function (root) {
  const { canvas, dice, mix, fade, grain, down, LOOK } = root.Scene;
  const W = 340, H = 476, R = 31; // a card face, at twice the usual size
  // As short links to blobs: the style sheet reads these for every card, so they must not be long.
  const set = (name, c) => new Promise(ok => c.toBlob(b => { document.documentElement.style.setProperty(`--m-${name}`, `url(${URL.createObjectURL(b)})`); ok(); }, 'image/jpeg', 0.88));
  const face = draw => { const c = canvas(W, H), x = c.getContext('2d'); draw(x, dice(9)); x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.28; x.fillStyle = x.createPattern(grain(), 'repeat'); x.fillRect(0, 0, W, H); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; bevel(x); return c; };
  // Light on the top left edge and shade on the bottom right one, so a card has some thickness.
  function bevel(x) {
    const p = new Path2D(); p.roundRect(3, 3, W - 6, H - 6, R - 3);
    x.save(); x.lineWidth = 6; x.filter = 'blur(1px)';
    const g = x.createLinearGradient(0, 0, W * 0.7, H); g.addColorStop(0, '#ffffffb0'); g.addColorStop(0.35, '#ffffff20'); g.addColorStop(0.7, '#00000020'); g.addColorStop(1, '#00000090');
    x.strokeStyle = g; x.stroke(p); x.restore();
  }
  const edge = r => { const t = r() * 4, k = t % 1; return t < 1 ? [k * W, 0, 0, 1] : t < 2 ? [W, k * H, -1, 0] : t < 3 ? [k * W, H, 0, -1] : [0, k * H, 1, 0]; };
  // A crooked line, for cracks and frost.
  function crooked(x, r, a, b, dir, length, wide, wobble = 0.9, split = 0.25) {
    x.lineWidth = wide; x.beginPath(); x.moveTo(a, b);
    for (let l = 0; l < length;) { const s = 5 + r() * 9; dir += (r() - 0.5) * wobble; a += Math.cos(dir) * s; b += Math.sin(dir) * s; l += s; x.lineTo(a, b); if (r() < split && length > 24) { x.stroke(); crooked(x, r, a, b, dir + (r() < 0.5 ? 0.8 : -0.8), length * 0.4, wide * 0.7, wobble, split * 0.5); x.lineWidth = wide; x.beginPath(); x.moveTo(a, b); } }
    x.stroke();
  }
  const planks = (x, r, w, h, n, base, dark, light) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * w, pw = w / n, tone = r();
      x.fillStyle = mix(base, tone < 0.5 ? dark : light, Math.abs(tone - 0.5) * 0.5); x.fillRect(a, 0, pw + 1, h);
      for (let k = 0; k < 26; k++) { const q = a + r() * pw; x.strokeStyle = fade(r() < 0.6 ? dark : light, 0.1 + r() * 0.35); x.lineWidth = 0.5 + r() * 1.6; x.beginPath(); x.moveTo(q, -5); for (let y = 0; y < h + 40; y += 40) x.lineTo(q + Math.sin(y / 70 + i * 2 + k * 0.1) * 4 * (0.4 + tone), y); x.stroke(); }
      if (r() < 0.6) { const kx = a + pw * (0.3 + r() * 0.4), ky = r() * h; for (let q = 5; q > 0; q--) { x.strokeStyle = fade(dark, 0.55); x.lineWidth = 1.4; x.beginPath(); x.ellipse(kx, ky, q * 1.6, q * 3, 0, 0, 7); x.stroke(); } }
      x.fillStyle = fade('#000000', 0.5); x.fillRect(a, 0, 1.6, h); x.fillStyle = fade('#ffffff', 0.12); x.fillRect(a + 1.6, 0, 1.2, h);
    }
  };

  const FRAMES = {
    // Enemies: charred wood, still glowing in the cracks
    S(x, r) {
      planks(x, r, W, H, 5, '#33242f', '#120b14', '#5a4250');
      for (let i = 0; i < 26; i++) { const [a, b, dx, dy] = edge(r), dir = Math.atan2(dy, dx), l = 14 + r() * 40, seed = Math.floor(r() * 1e6); x.lineCap = 'round'; x.shadowColor = '#ff5a1a'; x.shadowBlur = 14; x.strokeStyle = '#ff6a22'; crooked(x, dice(seed), a, b, dir, l, 3.4, 1.2); x.shadowBlur = 0; x.strokeStyle = '#ffd98a'; crooked(x, dice(seed), a, b, dir, l, 1.2, 1.2); }
      const g = x.createLinearGradient(0, H * 0.7, 0, H); g.addColorStop(0, '#ff5a1a00'); g.addColorStop(1, '#ff5a1a59'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    },
    // Weapons: brushed steel with frost in the corners
    D(x, r) {
      const g = x.createLinearGradient(0, 0, W, H); [['0', '#dfeaf3'], ['.3', '#a9bfd2'], ['.48', '#eef5fa'], ['.62', '#9fb6ca'], ['1', '#c6d6e3']].forEach(([a, c]) => g.addColorStop(+a, c)); x.fillStyle = g; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? '#ffffff26' : '#3a566e1f'; x.fillRect(r() * W - 60, r() * H, 40 + r() * 190, 1); }
      x.lineCap = 'round'; for (const [a, b, d] of [[0, 0, 0.8], [W, 0, 2.35], [0, H, -0.8], [W, H, -2.35]]) for (let i = 0; i < 9; i++) { x.strokeStyle = '#ffffffd0'; crooked(x, r, a, b, d + (r() - 0.5) * 1.6, 30 + r() * 52, 1.8, 0.4, 0.6); }
      for (const [a, b] of [[17, H - 17], [W - 17, H - 17]]) rivet(x, a, b, '#8ba3b8');
    },
    // Hazards: an enamel sign that has seen some road salt
    C(x, r) {
      const g = x.createLinearGradient(0, 0, W * 0.6, H); g.addColorStop(0, '#2b7f6d'); g.addColorStop(0.5, '#175a4e'); g.addColorStop(1, '#0d4038'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = '#ffffff1c'; x.beginPath(); x.moveTo(0, 0); x.lineTo(W * 0.62, 0); x.lineTo(0, H * 0.55); x.fill();
      x.strokeStyle = '#f4ead0c0'; x.lineWidth = 3; x.beginPath(); x.roundRect(11, 11, W - 22, H - 22, 20); x.stroke();
      for (let i = 0; i < 34; i++) { const [a, b] = edge(r), k = 4 + r() ** 2 * 20; for (const [c, q] of [['#4a1f12', 1.25], ['#9c4a1e', 1], ['#c9702c', 0.55]]) { x.fillStyle = c; x.beginPath(); for (let t = 0; t < 9; t++) x.lineTo(a + Math.cos(t * 0.7) * k * q * (0.6 + r() * 0.6), b + Math.sin(t * 0.7) * k * q * (0.6 + r() * 0.6)); x.fill(); } if (r() < 0.4) { const s = down(x, b, b + 60, '#9c4a1e90', '#9c4a1e00'); x.fillStyle = s; x.fillRect(a - 2, b, 4, 60); } }
      for (const [a, b] of [[18, H - 18], [W - 18, H - 18]]) rivet(x, a, b, '#b58a5a');
    },
    // Treats: a waffle, with a sheet of wax paper on it
    H(x, r) {
      x.fillStyle = down(x, 0, H, '#f3bd6e', '#d98f3f'); x.fillRect(0, 0, W, H);
      const s = 34; for (let a = -H; a < W + H; a += s) for (const d of [1, -1]) { for (const [c, o, w] of [['#8f5019a0', 2.5, 7], ['#ffe2a8c0', -2, 3], ['#c57a30', 0, 5]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(a + o, d > 0 ? 0 : H); x.lineTo(a + H + o, d > 0 ? H : 0); x.stroke(); } }
      x.save(); x.shadowColor = '#6b350c90'; x.shadowBlur = 12; x.shadowOffsetY = 3; x.fillStyle = '#fff6e6'; x.beginPath(); const m = 15, n = 17; x.moveTo(m, m); for (let i = 0; i <= n; i++) x.lineTo(m + (i / n) * (W - m * 2), m + (i % 2) * 5); for (let i = 0; i <= 24; i++) x.lineTo(W - m - (i % 2) * 5, m + (i / 24) * (H - m * 2)); for (let i = n; i >= 0; i--) x.lineTo(m + (i / n) * (W - m * 2), H - m - (i % 2) * 5); for (let i = 24; i >= 0; i--) x.lineTo(m + (i % 2) * 5, m + (i / 24) * (H - m * 2)); x.fill(); x.restore();
    },
    // Spells: clear ice
    M(x, r) {
      const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#e2f8ff'); g.addColorStop(0.45, '#8fd0f0'); g.addColorStop(1, '#5a86d8'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 26; i++) { const [a, b] = edge(r); x.fillStyle = r() < 0.6 ? '#ffffff38' : '#3a4fb02e'; x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 2; k++) x.lineTo(a + (r() - 0.5) * 170, b + (r() - 0.5) * 170); x.fill(); }
      x.strokeStyle = '#ffffffb0'; for (let i = 0; i < 12; i++) { const [a, b, dx, dy] = edge(r); crooked(x, r, a, b, Math.atan2(dy, dx) + r() - 0.5, 30 + r() * 60, 1.4, 0.7, 0.3); }
      for (let i = 0; i < 40; i++) { x.strokeStyle = '#ffffff90'; x.lineWidth = 1; x.beginPath(); x.arc(r() * W, r() * H, 1 + r() * 4, 0, 7); x.stroke(); }
    },
    // The cool box: painted planks
    T(x, r) { planks(x, r, W, H, 5, '#c98a3e', '#7a4a1c', '#f0c078'); for (const [a, b] of [[18, H - 18], [W - 18, H - 18], [18, 18], [W - 18, 18]]) rivet(x, a, b, '#ffe0a0'); },
    // Special weapons: gold leaf, with stars pressed into it
    gold(x, r) {
      const g = x.createLinearGradient(0, 0, W, H); [['0', '#fff1b8'], ['.25', '#e0a63a'], ['.45', '#ffeaa0'], ['.7', '#c58222'], ['1', '#ffd978']].forEach(([a, c]) => g.addColorStop(+a, c)); x.fillStyle = g; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) { const a = r() * W, b = r() * H, k = 6 + r() * 26; x.fillStyle = r() < 0.5 ? '#ffffff20' : '#8a4e0c1c'; x.beginPath(); for (let t = 0; t < 6; t++) x.lineTo(a + Math.cos(t) * k * (0.5 + r()), b + Math.sin(t) * k * (0.5 + r())); x.fill(); }
      for (const [o, c] of [[1.5, '#fff6d0'], [0, '#8f5710']]) { x.strokeStyle = c; x.lineWidth = 2; x.beginPath(); x.roundRect(12 + o, 12 + o, W - 24, H - 24, 21); x.stroke(); for (const [a, b] of [[W - 32, H - 32], [32, H - 32]]) for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(a + o, b + o); x.lineTo(a + o + Math.cos(k * 1.047) * 15, b + o + Math.sin(k * 1.047) * 15); x.stroke(); } }
    },
    // The sun: a crust over something much hotter
    boss(x, r) {
      const g = x.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, H * 0.65); g.addColorStop(0, '#fff2a0'); g.addColorStop(0.5, '#ff9a22'); g.addColorStop(1, '#e8380c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const step = 46; for (let j = -1; j < H / step + 1; j++) for (let i = -1; i < W / step + 1; i++) { const a = (i + 0.5 + (r() - 0.5) * 0.6) * step, b = (j + 0.5 + (r() - 0.5) * 0.6) * step; x.fillStyle = mix('#2a0c10', '#5c1a10', r()); x.shadowColor = '#ffcf4a'; x.shadowBlur = 5; x.beginPath(); for (let t = 0; t < 8; t++) { const q = step * (0.44 + r() * 0.13); x.lineTo(a + Math.cos(t * 0.785) * q, b + Math.sin(t * 0.785) * q); } x.fill(); } x.shadowBlur = 0;
    },
  };
  function rivet(x, a, b, c) { x.save(); x.shadowColor = '#000a'; x.shadowBlur = 5; x.shadowOffsetY = 2; const g = x.createRadialGradient(a - 2, b - 3, 1, a, b, 8); g.addColorStop(0, '#fff'); g.addColorStop(0.35, c); g.addColorStop(1, mix(c, '#000000', 0.55)); x.fillStyle = g; x.beginPath(); x.arc(a, b, 7, 0, 7); x.fill(); x.restore(); }

  // The back: a piece of the snowman's favourite jumper.
  const STAR = ['.....#.....', '.#...#...#.', '..#..#..#..', '...#.#.#...', '....###....', '###########', '....###....', '...#.#.#...', '..#..#..#..', '.#...#...#.', '.....#.....'];
  function knit(x, r) {
    const n = 21, s = W / n, rows = Math.ceil(H / (s * 0.82)) + 1, m = Math.floor(rows / 2);
    x.fillStyle = '#173a5e'; x.fillRect(0, 0, W, H);
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const sj = j - (m - 5), si = i - 5, d = Math.abs(j - m);
      const on = (sj >= 0 && sj < 11 && si >= 0 && si < 11 && STAR[sj][si] === '#') || d === 8 || (d === 10 && i % 2) || (d === 12 && i % 4 < 2) || (d > 13 && (i + d * 2) % 4 === 0), red = d === 9 || d === 11;
      const c = on ? '#f6f2e8' : red ? '#c23b30' : '#2d6da3', a = (i + 0.5) * s, b = j * s * 0.82;
      for (const side of [-1, 1]) { x.save(); x.translate(a + side * s * 0.23, b + s * 0.35); x.rotate(side * -0.5); const g = x.createLinearGradient(-s * 0.25, 0, s * 0.25, 0); g.addColorStop(0, mix(c, '#ffffff', 0.22)); g.addColorStop(1, mix(c, '#0a1430', 0.32)); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, s * 0.245, s * 0.56, 0, 0, 7); x.fill(); x.restore(); }
    }
    for (let i = 0; i < 260; i++) { x.strokeStyle = '#ffffff24'; x.lineWidth = 0.8; const a = r() * W, b = r() * H; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + r() * 10 - 5, b - 6, a + r() * 16 - 8, b - 10); x.stroke(); }
    const g = x.createRadialGradient(W / 2, H * 0.4, 60, W / 2, H / 2, H * 0.62); g.addColorStop(0, '#0000'); g.addColorStop(1, '#060a2099'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }

  // The scene in a window: a lit wall, a floor and something in the air.
  const w = 300, h = 300;
  const ROOMS = {
    S: ['#1b1036', '#5a2a5e', '#ff8a3c', '#24122f', 'ember'], C: ['#0c2f33', '#2f7a68', '#d8e88a', '#123a36', 'mist'], D: ['#2a6ea8', '#9fd2ee', '#ffffff', '#dcecf7', 'snow'],
    H: ['#ff9f9a', '#ffd9c0', '#fff6d8', '#f0a58c', 'stripe'], M: ['#101a54', '#3f6fc0', '#8ff5e0', '#bcd6f2', 'star'], T: ['#4a2050', '#b0608a', '#ffe08a', '#6a3560', 'star'],
    gold: ['#3a1238', '#8f3a5c', '#ffd35c', '#4a1a40', 'ray'], boss: ['#3a0508', '#b8260c', '#ffd04a', '#5a0c08', 'ray'],
  };
  function room([top, low, light, floor, air], r) {
    const c = canvas(w, h), x = c.getContext('2d'), y = h * 0.7;
    x.fillStyle = down(x, 0, y, top, low); x.fillRect(0, 0, w, h);
    if (air === 'stripe') { x.fillStyle = '#ffffff40'; for (let i = 0; i < 9; i++) x.fillRect(i * 36, 0, 18, y); }
    if (air === 'ray') { x.save(); x.translate(w / 2, h * 0.46); for (let i = 0; i < 14; i++) { x.rotate(0.449); x.fillStyle = fade(light, 0.16); x.beginPath(); x.moveTo(0, 0); x.lineTo(300, -36); x.lineTo(300, 36); x.fill(); } x.restore(); }
    const g = x.createRadialGradient(w / 2, h * 0.5, 6, w / 2, h * 0.5, h * 0.58); g.addColorStop(0, fade(light, 0.62)); g.addColorStop(1, fade(light, 0)); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.save(); x.shadowColor = '#0006'; x.shadowBlur = 16; x.shadowOffsetY = -3; x.fillStyle = down(x, y, h, mix(floor, light, 0.22), mix(floor, '#000000', 0.25)); x.beginPath(); x.moveTo(0, h); x.lineTo(0, y + 8); x.quadraticCurveTo(w * 0.3, y - 12, w * 0.6, y + 2); x.quadraticCurveTo(w * 0.85, y + 12, w, y - 2); x.lineTo(w, h); x.fill(); x.restore();
    const n = { ember: 34, snow: 60, star: 46, mist: 9, ray: 26, stripe: 0 }[air];
    for (let i = 0; i < n; i++) {
      const a = r() * w, b = r() * (air === 'star' ? y * 0.8 : h), k = r();
      if (air === 'mist') { x.fillStyle = '#d8ffe80f'; x.beginPath(); x.ellipse(a, y - r() * 50, 60 + k * 70, 12 + k * 10, 0, 0, 7); x.fill(); continue; }
      x.fillStyle = { ember: '#ffb04a', snow: '#ffffff', star: '#ffffff', ray: '#fff2b0' }[air]; x.shadowColor = x.fillStyle; x.shadowBlur = 8; x.globalAlpha = 0.25 + k * 0.6; x.beginPath(); x.arc(a, b, 0.8 + k * k * 3, 0, 7); x.fill();
    }
    x.shadowBlur = 0; x.globalAlpha = 0.2; x.globalCompositeOperation = 'overlay'; x.fillStyle = x.createPattern(grain(), 'repeat'); x.fillRect(0, 0, w, h);
    return c;
  }

  // Wood in grey, to be coloured by the style sheet, and the grain on its own.
  function wood() { const c = canvas(520, 260), x = c.getContext('2d'); x.save(); x.translate(0, 260); x.rotate(-Math.PI / 2); planks(x, dice(3), 260, 520, 4, '#808080', '#303030', '#c8c8c8'); x.restore(); return c; }

  // The year from above: four strips of land that run into each other, with hills, trees and water.
  function chart() {
    const cw = 1500, ch = 620, c = canvas(cw, ch), x = c.getContext('2d'), r = dice(21), ids = ['autumn', 'winter', 'spring', 'summer'];
    const g = x.createLinearGradient(0, 0, cw, 0); const land = { autumn: '#d58a4c', winter: '#e4eef8', spring: '#a9cf7c', summer: '#f3d083' };
    ids.forEach((id, i) => { g.addColorStop((i + 0.22) / 4, land[id]); g.addColorStop((i + 0.78) / 4, land[id]); }); x.fillStyle = g; x.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 130; i++) { const a = r() * cw, b = r() * ch, id = ids[Math.min(3, Math.floor((a / cw) * 4))]; x.fillStyle = fade(r() < 0.5 ? '#ffffff' : LOOK[id].ground[2], 0.09); x.beginPath(); x.ellipse(a, b, 40 + r() * 110, 14 + r() * 34, 0, 0, 7); x.fill(); }
    // A river along the bottom that freezes, thaws and becomes the sea
    const river = new Path2D(); river.moveTo(-20, ch * 0.93); river.bezierCurveTo(cw * 0.2, ch * 0.8, cw * 0.32, ch * 1.02, cw * 0.55, ch * 0.92); river.bezierCurveTo(cw * 0.72, ch * 0.84, cw * 0.85, ch * 0.9, cw + 20, ch * 0.8); river.lineTo(cw + 20, ch + 20); river.lineTo(-20, ch + 20); river.closePath();
    const q = x.createLinearGradient(0, 0, cw, 0); q.addColorStop(0.1, '#7a6ba0'); q.addColorStop(0.32, '#c2dff0'); q.addColorStop(0.6, '#6ab4d4'); q.addColorStop(1, '#2c9cc0'); root.Scene.paper(x, river, q, { shadow: 0.3, blur: 12, rim: 0.8 });
    const spots = Array.from({ length: 150 }, () => [r() * cw, 20 + r() ** 0.8 * ch * 0.84]).sort((a, b) => a[1] - b[1]);
    for (const [a, b] of spots) {
      const id = ids[Math.min(3, Math.floor((a / cw) * 4))], look = LOOK[id], k = 0.75 + (b / ch) * 0.5, p = new Path2D(), kind = r();
      if (kind < 0.16) { const s = 38 * k; p.moveTo(a - s * 1.5, b); p.quadraticCurveTo(a - s * 0.5, b - s * 1.4, a, b - s * 1.15); p.quadraticCurveTo(a + s * 0.6, b - s * 0.9, a + s * 1.5, b); p.closePath(); root.Scene.paper(x, p, down(x, b - s * 1.2, b, look.hills[0], land[id]), { blur: 8, drop: 3, shadow: 0.25 }); }
      else if (kind < 0.62 && id !== 'summer') { const s = 27 * k; p.moveTo(a, b - s * 1.9); p.lineTo(a + s * 0.62, b); p.lineTo(a - s * 0.62, b); p.closePath(); root.Scene.paper(x, p, down(x, b - s * 1.9, b, look.snow ? '#ffffff' : look.needles[0], look.needles[1]), { blur: 6, drop: 3, shadow: 0.35 }); }
      else if (look.crown) { const s = 14 * k; x.strokeStyle = '#efe7da'; x.lineWidth = 3 * k; x.beginPath(); x.moveTo(a, b); x.lineTo(a, b - s); x.stroke(); p.arc(a, b - s * 1.7, s, 0, 7); root.Scene.paper(x, p, look.crown[1], { blur: 6, drop: 3, shadow: 0.3, light: look.crown[0], rim: 0.9 }); }
    }
    x.globalAlpha = 0.35; x.globalCompositeOperation = 'overlay'; x.fillStyle = x.createPattern(grain(), 'repeat'); x.fillRect(0, 0, cw, ch);
    return c;
  }

  // A piece at a time, what you see first first, so the page never stands still.
  const jobs = [['wood', wood], ['knit', () => face(knit)], ...Object.entries(FRAMES).map(([k, draw]) => [`frame-${k}`, () => face(draw)]), ...Object.entries(ROOMS).map(([k, look]) => [`room-${k}`, () => room(look, dice(31))]), ['grain', grain], ['chart', chart]];
  // `ready` is when cards can be shown: everything but the grain and the map. A slow machine does not wait forever.
  const made = [];
  let done;
  root.Materials = { ready: Promise.race([new Promise(ok => { done = ok; }), new Promise(ok => setTimeout(ok, 2500))]) };
  (function next() { const job = jobs.shift(); if (!job) return; if (job[0] === 'grain') Promise.all(made).then(done); made.push(set(job[0], job[1]())); setTimeout(next); })();
})(self);
