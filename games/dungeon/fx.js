// Everything loose: the weather behind and in front of the table, and what flies when something is hit.
// Two canvases, one loop. Places are in window pixels.
(function (root) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const rnd = (a, b) => a + Math.random() * (b - a), pick = list => list[Math.floor(Math.random() * list.length)];
  let back, front, bx, fx, W = 0, H = 0, dpr = 1, last = 0, hold = 0, season = 'autumn', heat = false;
  const live = [], sky = [];

  // Soft dots are stamped from one picture per colour, which is much cheaper than blurring each.
  const dots = new Map();
  function dot(colour) {
    if (colour.length === 4) colour = '#' + [...colour.slice(1)].map(c => c + c).join('');
    if (!dots.has(colour)) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, colour); g.addColorStop(0.35, colour); g.addColorStop(1, colour.slice(0, 7) + '00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); dots.set(colour, c); }
    return dots.get(colour);
  }
  const blob = (x, p, r, colour = p.c) => x.drawImage(dot(colour), p.x - r, p.y - r, r * 2, r * 2);

  // How each kind starts, moves and looks. k goes from 0 to 1 over its life.
  const KINDS = {
    ember: { life: [0.7, 1.7], speed: [40, 260], up: 90, size: [2, 6], g: -150, drag: 1.9, glow: true, draw(x, p, k) { p.vx += rnd(-14, 14); x.globalAlpha = (1 - k) * rnd(0.65, 1); blob(x, p, p.s * (2.6 - k * 1.6)); x.fillStyle = '#fff3c0'; x.globalAlpha *= 0.9; x.beginPath(); x.arc(p.x, p.y, p.s * 0.38 * (1 - k), 0, 7); x.fill(); } },
    spark: { life: [0.18, 0.5], speed: [260, 820], size: [1.2, 2.8], g: 700, drag: 1.5, glow: true, draw(x, p, k) { x.globalAlpha = 1 - k; x.strokeStyle = p.c; x.lineWidth = p.s; x.lineCap = 'round'; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); x.stroke(); } },
    shard: { life: [0.6, 1.1], speed: [120, 480], up: 120, size: [4, 13], g: 1100, drag: 0.7, draw(x, p, k) { x.globalAlpha = Math.min(1, (1 - k) * 2.4); x.translate(p.x, p.y); x.rotate(p.a); x.scale(1, Math.abs(Math.cos(p.a * 1.7)) * 0.8 + 0.2); x.fillStyle = p.c; x.beginPath(); for (const [a, b] of p.shape) x.lineTo(a * p.s, b * p.s); x.fill(); x.fillStyle = '#ffffff90'; x.beginPath(); x.moveTo(p.shape[0][0] * p.s, p.shape[0][1] * p.s); x.lineTo(p.shape[1][0] * p.s, p.shape[1][1] * p.s); x.lineTo(0, 0); x.fill(); } },
    powder: { life: [0.7, 1.6], speed: [20, 230], up: 50, size: [3, 13], g: 150, drag: 2.4, draw(x, p, k) { x.globalAlpha = (1 - k) * 0.85; blob(x, p, p.s * (0.9 + k * 1.1)); } },
    steam: { life: [0.9, 2], speed: [8, 70], up: 70, size: [12, 30], g: -70, drag: 1.2, draw(x, p, k) { x.globalAlpha = Math.sin(k * 3.14) * 0.3; blob(x, p, p.s * (1 + k * 2)); } },
    drip: { life: [0.5, 1.1], speed: [40, 260], up: 90, size: [3, 8], g: 1000, drag: 0.6, draw(x, p, k) { x.globalAlpha = Math.min(1, (1 - k) * 2.5); x.translate(p.x, p.y); x.rotate(Math.atan2(p.vy, p.vx)); x.fillStyle = p.c; x.beginPath(); x.ellipse(0, 0, p.s * 1.25, p.s * 0.8, 0, 0, 7); x.fill(); x.fillStyle = '#ffffffa0'; x.beginPath(); x.arc(-p.s * 0.2, -p.s * 0.25, p.s * 0.22, 0, 7); x.fill(); } },
    star: { life: [0.6, 1.5], speed: [40, 330], up: 80, size: [4, 11], g: 170, drag: 2, glow: true, draw(x, p, k) { const s = p.s * (1 - k) * (0.6 + 0.4 * Math.sin(p.a * 5)); x.globalAlpha = 1 - k; blob(x, p, s * 1.6); x.fillStyle = '#fffbe6'; x.translate(p.x, p.y); x.rotate(p.a * 0.3); x.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? s * 0.22 : s * 1.25; x.lineTo(Math.cos(i * 0.785) * q, Math.sin(i * 0.785) * q); } x.fill(); } },
  };
  function burst(kind, x, y, colours, n, spread = 90) {
    if (calm.matches || !front) return;
    const K = KINDS[kind], far = spread / 90;
    for (let i = 0; i < n && live.length < 700; i++) {
      const a = rnd(0, 6.283), v = rnd(...K.speed) * Math.sqrt(far);
      live.push({ K, x: x + rnd(-10, 10) * far, y: y + rnd(-10, 10) * far, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (K.up || 0), s: rnd(...K.size), c: pick(colours), a: rnd(0, 6.3), va: rnd(-9, 9), t: 0, life: rnd(...K.life), shape: kind === 'shard' ? Array.from({ length: 3 + Math.floor(rnd(0, 2)) }, (_, q, m = 3.6) => [Math.cos((q / m) * 6.28) * rnd(0.5, 1), Math.sin((q / m) * 6.28) * rnd(0.5, 1)]) : null });
    }
  }

  // ---------- weather ----------
  const FALL = {
    autumn: { n: 26, c: ['#f08a2c', '#d8472b', '#f7bd45', '#b8402a'], leaf: true, vy: [38, 80], s: [6, 12] },
    winter: { n: 120, c: ['#ffffff'], vy: [30, 95], s: [1.2, 4.2] },
    spring: { n: 26, c: ['#ffd0e0', '#ffffff', '#ffb9d2'], leaf: true, vy: [24, 52], s: [4, 7] },
    summer: { n: 38, c: ['#fff3a8', '#ffe27a'], vy: [-34, -10], s: [1.4, 3.4], glow: true },
  };
  const flake = (F, any) => { const z = Math.random() ** 1.5; return { z, x: rnd(-40, W + 40), y: any ? rnd(-20, H) : F.vy[0] < 0 ? H + 20 : -20, vy: rnd(...F.vy) * (0.5 + z), s: rnd(...F.s) * (0.6 + z * 0.8), c: pick(F.c), a: rnd(0, 6.3), va: rnd(-1.6, 1.6), p: rnd(0, 6.3) }; };
  function fill() { sky.length = 0; const F = FALL[season], n = Math.round(F.n * Math.min(1, W / 900 + 0.25)); for (let i = 0; i < n; i++) sky.push(flake(F, true)); }
  function weather(dt, now) {
    const F = FALL[season], gust = Math.sin(now / 2600) * 18 + Math.sin(now / 900) * 6;
    for (let i = 0; i < sky.length; i++) {
      const p = sky[i], x = p.z > 0.9 ? fx : bx;
      p.y += p.vy * dt; p.a += p.va * dt; p.x += (gust * (0.4 + p.z) + Math.sin(now / 700 + p.p) * 16) * dt;
      if (p.y > H + 30 || p.y < -40 || p.x < -60 || p.x > W + 60) { sky[i] = flake(F, false); continue; }
      x.save(); x.globalAlpha = p.z > 0.9 ? 0.65 : 0.4 + p.z * 0.55;
      if (F.leaf) { const s = p.s * (p.z > 0.9 ? 1.5 : 1); x.translate(p.x, p.y); x.rotate(p.a); x.scale(1, Math.cos(now / 520 + p.p) * 0.75 + 0.2); x.fillStyle = p.c; x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(0, -s * 0.95, s, 0); x.quadraticCurveTo(0, s * 0.95, -s, 0); x.fill(); x.strokeStyle = '#00000030'; x.lineWidth = 1; x.beginPath(); x.moveTo(-s, 0); x.lineTo(s * 0.8, 0); x.stroke(); }
      else { if (F.glow) { x.globalCompositeOperation = 'lighter'; x.globalAlpha *= 0.55 + 0.45 * Math.sin(now / 460 + p.p); } blob(x, p, p.s * (p.z > 0.9 ? 3.4 : 1.9)); }
      x.restore();
    }
    if (heat && Math.random() < dt * 26) burst('ember', rnd(0, W), H + 10, ['#ff8a2a', '#ffc531', '#ff5a26'], 1, 160);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (now < hold) dt = 0;
    for (const x of [bx, fx]) { x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); }
    if (calm.matches) return;
    weather(dt, now);
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i], { K } = p;
      p.t += dt; const k = p.t / p.life;
      if (k >= 1) { live[i] = live[live.length - 1]; live.pop(); continue; }
      const d = Math.exp(-K.drag * dt); p.vx *= d; p.vy = p.vy * d + K.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      fx.save(); if (K.glow) fx.globalCompositeOperation = 'lighter'; K.draw(fx, p, k); fx.restore();
    }
  }
  function size() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.5);
    for (const c of [back, front]) { c.width = W * dpr; c.height = H * dpr; }
    fill();
  }
  function start(behind, before) {
    [back, front] = [behind, before]; bx = back.getContext('2d'); fx = front.getContext('2d');
    size(); addEventListener('resize', size); requestAnimationFrame(frame);
  }

  // Holds the whole table still for a blink when something lands hard.
  function stop(ms) {
    if (calm.matches) return Promise.resolve();
    hold = performance.now() + ms;
    const held = document.getAnimations().filter(a => a.playState === 'running' && a.effect?.target?.closest?.('.board'));
    held.forEach(a => a.pause());
    return new Promise(ok => setTimeout(() => { held.forEach(a => { if (a.playState === 'paused') a.play(); }); ok(); }, ms));
  }

  root.Fx = { start, burst, stop, season(id, hot) { heat = !!hot; if (id !== season) { season = id; if (back) fill(); } } };
})(self);
