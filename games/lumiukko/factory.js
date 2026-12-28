// The factory in the yard: diggers, belts and workshops that make the flasks that skills cost. The rules are in
// works/works.go. This draws the yard, builds what is asked for, and lets time pass while it is on the screen.
const Works = (() => {
  const TOOLS = [['hand', 'Look', 'Drag to look around, click a workshop to tell it what to make'], ['belt', 'Belt', 'Drag to lay belts. Across another belt they make a crossing, and out of one a splitter'], ['digger', 'Digger', 'Digs on a field and puts things down where its arrow points'], ['shop', 'Workshop', 'Takes from belts that lead into it, and gives where its arrow points'], ['split', 'Splitter', 'Shares what comes between the belts around it'], ['cross', 'Crossing', 'Lets two belts cross'], ['remove', 'Remove', 'All bolts come back, and everything that was on it']];
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], PICS = ['snowball', 'carrot', '', 'chili'], RATE = 0.06;
  let yard, cv, c, facts, things = [], busy = [], heaps = [0, 0, 0, 0], bolts = 0, on = false, last = 0, rest = 0, kept = 0, clockwork = 0, land = null, next = '', note = null;
  let tool = 'hand', dir = 0, view = null, cursor = { x: 8, y: 6, shown: false }, stroke = null, picking = null, art = [], hoverTile = null;
  const price = id => facts.sorts.find(s => s.id === id)?.price || 0, size = id => facts.sorts.find(s => s.id === id)?.size || 1, at = (x, y) => things.find(t => x >= t.x && y >= t.y && x < t.x + t.size && y < t.y + t.size);

  // ---------- pictures ----------
  function canvas(w, h, f) { const k = document.createElement('canvas'); k.width = w; k.height = h; f(k.getContext('2d')); return k; }
  function box(x, a, b, w, h, r, fill, line, wide = 0) { x.beginPath(); x.roundRect(a, b, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = wide; x.stroke(); } }
  function flask(x, color) {
    const glass = new Path2D('M38 14V40L17 78Q14 88 25 88H71Q82 88 79 78L58 40V14Z'); x.lineJoin = 'round'; x.fillStyle = color === '#ffffff' ? '#a9bfd8' : '#e9f4ff'; x.fill(glass);
    x.save(); x.clip(glass); x.fillStyle = color; x.fillRect(0, 50, 96, 46); x.fillStyle = '#ffffff70'; x.fillRect(0, 50, 96, 5); x.beginPath(); x.arc(38, 70, 5, 0, 7); x.arc(54, 77, 3.5, 0, 7); x.fill(); x.restore(); x.strokeStyle = '#14202e'; x.lineWidth = 6; x.stroke(glass); box(x, 32, 6, 32, 11, 4, '#c98a4a', '#14202e', 5);
  }
  const DRAWN = {
    2: x => { x.save(); x.translate(48, 48); x.rotate(-0.35); box(x, -40, -19, 80, 38, 17, '#8a5a34', '#14202e', 6); x.lineWidth = 4; x.strokeStyle = '#6b4224'; x.beginPath(); x.moveTo(-6, -8); x.lineTo(18, -8); x.moveTo(-2, 5); x.lineTo(28, 5); x.stroke(); x.fillStyle = '#f0c98c'; x.beginPath(); x.ellipse(-25, 0, 13, 17, 0, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#14202e'; x.stroke(); x.lineWidth = 3; x.strokeStyle = '#b98552'; x.beginPath(); x.ellipse(-25, 0, 5, 8, 0, 0, 7); x.stroke(); x.restore(); },
    4: x => { x.save(); x.translate(48, 48); x.rotate(-0.12); box(x, -33, -33, 66, 66, 12, '#9ad8fb', '#14202e', 6); box(x, -24, -24, 24, 12, 6, '#ffffffc0'); x.restore(); },
    5: x => { x.save(); x.translate(48, 48); x.rotate(-0.5); box(x, -42, -20, 84, 17, 4, '#e6b878', '#14202e', 5); box(x, -38, 3, 84, 17, 4, '#cf9a58', '#14202e', 5); x.restore(); },
    6: x => { box(x, 27, 30, 42, 58, 11, '#ff9a28', '#14202e', 6); box(x, 37, 9, 22, 22, 4, '#e9f4ff', '#14202e', 5); box(x, 27, 50, 42, 20, 0, '#fff4dc'); x.fillStyle = '#ff7a1a'; x.beginPath(); x.arc(48, 60, 6, 0, 7); x.fill(); },
    7: x => { x.beginPath(); x.moveTo(34, 28); x.quadraticCurveTo(2, 84, 30, 88); x.lineTo(66, 88); x.quadraticCurveTo(94, 84, 62, 28); x.closePath(); x.fillStyle = '#b5452f'; x.fill(); x.strokeStyle = '#14202e'; x.lineWidth = 6; x.stroke(); box(x, 30, 20, 36, 11, 5, '#f1cf82', '#14202e', 5); x.fillStyle = '#ffd96b'; for (const [a, b] of [[36, 58], [56, 50], [50, 70], [64, 72]]) { x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill(); } },
    8: x => flask(x, '#ffffff'), 9: x => flask(x, '#3f97f2'), 10: x => flask(x, '#ee3b3b'),
  };
  function paint() {
    for (let k = 0; k < 11; k++) {
      if (DRAWN[k]) { art[k] = canvas(96, 96, DRAWN[k]); art[k].url = art[k].toDataURL(); continue; }
      const i = new Image(), k96 = art[k] = canvas(96, 96, () => {}); k96.url = `sprites/${PICS[k]}.png`; i.onload = () => { const s = Math.min(92 / i.width, 92 / i.height); k96.getContext('2d').drawImage(i, 48 - i.width * s / 2, 48 - i.height * s / 2, i.width * s, i.height * s); land = null; }; i.src = k96.url;
    }
  }
  const home = new Image(); home.src = 'sprites/igloo.png';
  const icon = k => { if (!art.length) paint(); return `<img class="thing" src="${art[k].url}" alt="${['snow', 'carrots', 'wood', 'chilis', 'ice', 'planks', 'juice', 'spice', 'white flasks', 'blue flasks', 'red flasks'][k]}">`; };
  const BOLT = '<svg class="thing" viewBox="0 0 100 100" role="img" aria-label="bolts"><path d="M30 6h40l20 34-20 34H30L10 40z" transform="translate(0 10)" fill="#c3d0dc" stroke="#14202e" stroke-width="7"/><circle cx="50" cy="50" r="15" fill="#14202e"/></svg>';

  // The ground never moves, so it is painted once.
  function ground() {
    const K = 64, some = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    land = canvas(facts.wide * K, facts.high * K, x => {
      x.fillStyle = '#4d6b52'; x.fillRect(0, 0, 9999, 9999);
      for (let i = 0; i < 900; i++) { x.fillStyle = i % 2 ? '#ffffff0a' : '#0000000f'; x.beginPath(); x.ellipse(some(i, 1) * facts.wide * K, some(i, 2) * facts.high * K, 14 + some(i, 3) * 40, 6 + some(i, 4) * 14, some(i, 5) * 3, 0, 7); x.fill(); }
      x.strokeStyle = '#00000016'; x.lineWidth = 2; x.beginPath(); for (let i = 1; i < facts.wide; i++) { x.moveTo(i * K, 0); x.lineTo(i * K, 9999); } for (let i = 1; i < facts.high; i++) { x.moveTo(0, i * K); x.lineTo(9999, i * K); } x.stroke();
      for (const f of facts.fields) {
        box(x, f.x * K + 3, f.y * K + 3, f.w * K - 6, f.h * K - 6, 30, ['#e8f5ff', '#7a4f2d', '#39543c', '#6b3f35'][f.item], '#00000038', 6);
        for (let i = 0; i < f.w * f.h * 2; i++) { const a = (f.x + 0.4 + some(i, f.item + 7) * (f.w - 0.8)) * K, b = (f.y + 0.4 + (i + 0.5) / (f.w * f.h * 2) * (f.h - 0.8)) * K; x.globalAlpha = 0.85; x.drawImage(art[f.item], a - 17, b - 17, 34, 34); } x.globalAlpha = 1;
      }
    });
  }
  // The way over a belt: in from the side that feeds it, and out in front.
  function way(t) {
    const from = d => { const q = at(t.x - DX[d], t.y - DY[d]); return !!q && q !== t && (q.kind === 'belt' || q.size > 1 ? q.dir === d : q.kind === 'cross' || q.kind === 'split' && q.dir !== (d + 2) % 4); };
    if (from(t.dir)) return t.dir; const sides = [(t.dir + 1) % 4, (t.dir + 3) % 4].filter(from); return sides.length === 1 ? sides[0] : t.dir;
  }
  function belt(x, k, X, Y, dir, come, run, faint) {
    const m = [X + 0.5, Y + 0.5], a = [m[0] - DX[come] / 2, m[1] - DY[come] / 2], b = [m[0] + DX[dir] / 2, m[1] + DY[dir] / 2], line = (w, s) => { x.lineWidth = w; x.strokeStyle = s; x.lineJoin = 'round'; x.beginPath(); x.moveTo(...a); x.lineTo(...m); x.lineTo(...b); x.stroke(); };
    line(0.86, '#20242f'); line(0.7, '#565f73'); line(0.6, '#434b5d');
    if (faint) x.globalAlpha *= 0.9;
    x.lineWidth = 0.07; x.strokeStyle = '#8f9bb5'; x.lineJoin = 'miter';
    for (const s of [0, 0.5]) { const p = (run + s) % 1, first = p < 0.5, d = first ? come : dir, o = p - 0.5, u = m[0] + DX[d] * o, v = m[1] + DY[d] * o; x.beginPath(); x.moveTo(u - DX[d] * 0.1 - DY[d] * 0.18, v - DY[d] * 0.1 + DX[d] * 0.18); x.lineTo(u + DX[d] * 0.06, v + DY[d] * 0.06); x.lineTo(u - DX[d] * 0.1 + DY[d] * 0.18, v - DY[d] * 0.1 - DX[d] * 0.18); x.stroke(); }
  }
  function arrow(x, X, Y, d, s, color) { x.save(); x.translate(X, Y); x.rotate(d * Math.PI / 2); x.beginPath(); x.moveTo(s, 0); x.lineTo(-s * 0.7, s * 0.95); x.lineTo(-s * 0.7, -s * 0.95); x.closePath(); x.fillStyle = color; x.fill(); x.lineWidth = s * 0.22; x.strokeStyle = '#14202e'; x.lineJoin = 'round'; x.stroke(); x.restore(); }
  function machine(x, t, state, time) {
    const { x: X, y: Y, dir: d } = t, S = t.size, m = S / 2;
    if (t.kind === 'split') { box(x, X + 0.05, Y + 0.05, 0.9, 0.9, 0.18, '#7c5aa8', '#14202e', 0.07); for (const e of [d, (d + 1) % 4, (d + 3) % 4]) arrow(x, X + 0.5 + DX[e] * 0.29, Y + 0.5 + DY[e] * 0.29, e, 0.12, '#fff'); x.fillStyle = '#fff'; x.beginPath(); x.arc(X + 0.5, Y + 0.5, 0.09, 0, 7); x.fill(); return; }
    if (t.kind === 'cross') { box(x, X + 0.03, Y + 0.03, 0.94, 0.94, 0.12, '#3f7f86', '#14202e', 0.06); x.lineWidth = 0.42; x.strokeStyle = '#434b5d'; x.beginPath(); x.moveTo(X, Y + 0.5); x.lineTo(X + 1, Y + 0.5); x.moveTo(X + 0.5, Y); x.lineTo(X + 0.5, Y + 1); x.stroke(); return; }
    const dig = t.kind === 'digger', idle = state < 0;
    box(x, X + 0.09, Y + 0.16, S - 0.18, S - 0.18, 0.3, '#0006'); box(x, X + 0.07, Y + 0.07, S - 0.14, S - 0.14, 0.3, dig ? '#e2932f' : '#5f78c4', '#14202e', 0.08); box(x, X + 0.2, Y + 0.16, S - 0.4, 0.12, 0.06, '#ffffff60');
    x.fillStyle = dig ? '#3a2a1c' : '#dfe8ff'; x.beginPath(); x.arc(X + m, Y + m, 0.62, 0, 7); x.fill(); x.lineWidth = 0.07; x.strokeStyle = '#14202e'; x.stroke();
    if (dig) { x.save(); x.translate(X + m, Y + m); x.rotate(idle ? 0.4 : time * 5); for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); box(x, 0.08, -0.1, 0.42, 0.2, 0.07, '#d7dfe8', '#14202e', 0.04); } x.restore(); if (state === -2) badge(x, X + m, Y + m, '0', '#8d96a3'); }
    else {
      const r = facts.recipes.find(r => r.id === t.recipe);
      if (r) { x.globalAlpha = idle ? 0.45 : 1; x.drawImage(art[r.makes], X + m - 0.42, Y + m - 0.42, 0.84, 0.84); x.globalAlpha = 1; if (!idle) { x.lineWidth = 0.13; x.strokeStyle = '#ffc531'; x.beginPath(); x.arc(X + m, Y + m, 0.62, -Math.PI / 2, -Math.PI / 2 + state / 50 * Math.PI); x.stroke(); } }
      else badge(x, X + m, Y + m, '?', '#ff8a1f', 1 + 0.12 * Math.sin(time * 6));
    }
    arrow(x, X + m + DX[d] * (m - 0.16), Y + m + DY[d] * (m - 0.16), d, 0.17, '#fff');
  }
  function badge(x, X, Y, s, color, k = 1) { x.fillStyle = color; x.beginPath(); x.arc(X, Y, 0.42 * k, 0, 7); x.fill(); x.lineWidth = 0.06; x.strokeStyle = '#14202e'; x.stroke(); words(x, s, X, Y + 0.02, 0.56 * k, '#fff', 0); }
  function words(x, s, X, Y, big, color, edge = 0.16) { x.save(); x.translate(X, Y); x.scale(big / 40, big / 40); x.font = '900 40px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; if (edge) { x.lineWidth = 11; x.strokeStyle = '#14202e'; x.strokeText(s, 0, 0); } x.fillStyle = color; x.fillText(s, 0, 0); x.restore(); }

  function draw(s, t) {
    const r = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight, time = t / 1000, run = clockwork * 0.03 % 1;
    if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); if (view) hold(); }
    if (!view) whole(); if (!land) ground();
    const k = view.k; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#1d2b24'; c.fillRect(0, 0, cv.width, cv.height); c.setTransform(r * k, 0, 0, r * k, r * view.x, r * view.y);
    c.drawImage(land, 0, 0, facts.wide, facts.high);
    for (const q of things) if (q.kind === 'belt') belt(c, k, q.x, q.y, q.dir, q.come, run); else if (q.size === 1) machine(c, q, 0, time);
    if (s) for (let i = 0, a = s.items; i < a.length; i += 3) c.drawImage(art[a[i]], a[i + 1] / 100 - 0.24, a[i + 2] / 100 - 0.26, 0.48, 0.48);
    things.forEach((q, i) => { if (q.size > 1) machine(c, q, busy[i], time); });
    const f = facts.study; c.save(); c.shadowColor = '#ffc53190'; c.shadowBlur = 18; box(c, f.x + 0.06, f.y + 0.06, f.w - 0.12, f.h - 0.12, 0.4, '#2c3f63', '#14202e', 0.08); c.restore(); if (home.complete && home.width) { const z = Math.min(2.5 / home.width, 2.2 / home.height); c.drawImage(home, f.x + 1.5 - home.width * z / 2, f.y + 1.2 - home.height * z / 2, home.width * z, home.height * z); } words(c, 'Study', f.x + 1.5, f.y + 2.55, 0.5, '#ffe08a');
    for (const f of facts.fields) { const y = f.y < 1 ? f.y + f.h + 0.4 : f.y < 7 ? f.y - 0.45 : f.y + f.h > 13 ? f.y - 0.4 : f.y + f.h + 0.45; words(c, `${heaps[f.item]} ${['snow', 'carrots', 'wood', 'chilis'][f.item]}`, f.x + f.w / 2, y, 0.56, heaps[f.item] ? '#fff' : '#ff9a7a'); }
    point(time);
  }
  // Where the next thing would go.
  function point(time) {
    const p = Pad.on || cursor.shown ? cursor : hoverTile;
    const glow = { snow: facts.fields[0], carrot: facts.fields[1], recipe: things.find(t => t.kind === 'shop') }[next]; // what the first steps are about
    if (glow && (tool === 'hand' || next !== 'recipe')) { const n = 0.08 + 0.05 * Math.sin(time * 5); box(c, glow.x - n, glow.y - n, (glow.w || 2) + 2 * n, (glow.h || 2) + 2 * n, 0.35, '', '#ffc531', 0.12); }
    if (!p || stroke?.pan) return;
    const s = size(tool), [x, y] = corner(p, s);
    if (tool === 'hand' || tool === 'remove') { const q = at(p.x, p.y); if (q && (tool === 'remove' || q.kind === 'shop')) box(c, q.x, q.y, q.size, q.size, 0.25, tool === 'remove' ? '#ff4a4a50' : '', tool === 'remove' ? '#ff6a55' : '#fff', 0.09); else if (cursor.shown || Pad.on) box(c, p.x, p.y, 1, 1, 0.2, '', '#fff', 0.09); return; }
    const old = at(p.x, p.y), cross = tool === 'belt' && old && old.size === 1; if (stroke && tool === 'belt') return;
    const bad = snowman.factory('can', tool, x, y, dir).error; c.globalAlpha = 0.65;
    if (!cross) { if (tool === 'belt') belt(c, 1, x, y, dir, dir, 0, true); else machine(c, { kind: tool, x, y, dir, size: s, recipe: '' }, tool === 'shop' ? -3 : 0, time); } c.globalAlpha = 1;
    box(c, x, y, s, s, 0.25, bad ? '#ff4a4a48' : '#8dffb030', bad ? '#ff6a55' : '#c9ffd9', 0.08);
  }

  // ---------- looking around ----------
  const least = () => Math.min(cv.clientWidth / facts.wide, cv.clientHeight / facts.high);
  function whole() { const k = least(); view = { k, x: (cv.clientWidth - k * facts.wide) / 2, y: (cv.clientHeight - k * facts.high) / 2 }; if (k < 20) { zoom((cv.clientHeight < 300 ? 25 : 34) / k, 0, 0); view.x = 6; view.y = Math.max(6, (cv.clientHeight - view.k * facts.high) / 2); hold(); } }
  function hold() { const w = cv.clientWidth, h = cv.clientHeight, W = view.k * facts.wide, H = view.k * facts.high, fit = (v, room, long) => long <= room ? (room - long) / 2 : Math.min(room * 0.2, Math.max(room * 0.8 - long, v)); view.x = fit(view.x, w, W); view.y = fit(view.y, h, H); }
  function zoom(by, x = cv.clientWidth / 2, y = cv.clientHeight / 2) { const k = Math.min(96, Math.max(least(), view.k * by)); view.x = x - (x - view.x) * k / view.k; view.y = y - (y - view.y) * k / view.k; view.k = k; hold(); }
  function bring(x, y) { const e = view.k * 2.5, X = view.x + (x + 0.5) * view.k, Y = view.y + (y + 0.5) * view.k; if (view.k * facts.wide > cv.clientWidth) view.x += Math.max(0, e - X) + Math.min(0, cv.clientWidth - e - X); if (view.k * facts.high > cv.clientHeight) view.y += Math.max(0, e - Y) + Math.min(0, cv.clientHeight - e - Y); hold(); }
  // A big machine hangs around the pointer, and snaps to a field when it is a digger.
  function corner(p, s) {
    if (s === 1) return [p.x, p.y]; let x = Math.round((p.fx ?? p.x + 0.5) - s / 2), y = Math.round((p.fy ?? p.y + 0.5) - s / 2);
    if (tool === 'digger') for (const f of facts.fields) if (p.x >= f.x && p.y >= f.y && p.x < f.x + f.w && p.y < f.y + f.h) { x = Math.min(f.x + f.w - 2, Math.max(f.x, x)); y = Math.min(f.y + f.h - 2, Math.max(f.y, y)); }
    return [x, y];
  }

  // ---------- building ----------
  function read() { things = snowman.factory('get').things.map(t => ({ ...t, size: size(t.kind) })); for (const t of things) if (t.kind === 'belt') t.come = way(t); }
  function build(kind, x, y, d) { const r = snowman.factory('put', kind, x, y, d); if (r.error) { say(r.error); return false; } read(); return true; }
  function say(text, good) { clearTimeout(say.t); note.textContent = text; note.className = `toast ${good ? 'good' : ''}`; note.hidden = false; say.t = setTimeout(() => { note.hidden = true; }, 2600); }
  function click(p) {
    const q = at(p.x, p.y);
    if (tool === 'remove') { if (snowman.factory('remove', p.x, p.y)) { read(); snowman.play('puff'); } return; }
    if (tool === 'hand') { if (q?.kind === 'shop') pick(q); return; }
    if (tool === 'shop' && q?.kind === 'shop') return pick(q);
    const [x, y] = corner(p, size(tool));
    if (q && q.kind === tool && q.x === x && q.y === y) { q.dir === dir ? turn() : 0; build(tool, x, y, dir); snowman.play('board'); return; }
    if (build(tool, x, y, dir)) { snowman.play('board'); if (tool === 'shop') pick(at(x, y)); }
  }
  // Laying belts: each step decides where the last tile leads.
  function lay(p) {
    const s = stroke; let n = 60;
    while ((s.x !== p.x || s.y !== p.y) && n--) {
      const dx = p.x - s.x, dy = p.y - s.y, d = Math.abs(dx) >= Math.abs(dy) ? dx > 0 ? 0 : 2 : dy > 0 ? 1 : 3, here = at(s.x, s.y);
      if (here?.size > 1) { if (!s.first) return; }
      else if (s.first && here && here.kind === 'belt' && !s.laid) { if (here.dir !== d && (here.dir + 2) % 4 !== d) build('split', s.x, s.y, here.dir); }
      else if (!here || here.kind === 'belt') {
        if (here && !s.laid) { // over somebody else's belt: straight on is a crossing
          if (d === s.dir && here.dir % 2 !== d % 2) { if (!build('cross', s.x, s.y, d)) return; } else if (here.dir !== d && !build('belt', s.x, s.y, d)) return;
        } else if (!build('belt', s.x, s.y, d)) return;
      }
      s.x += DX[d]; s.y += DY[d]; s.dir = dir = d; s.first = false; s.laid = false;
      if (s.x < 0 || s.y < 0 || s.x >= facts.wide || s.y >= facts.high) return;
      if (!at(s.x, s.y)) { if (!build('belt', s.x, s.y, d)) return; s.laid = true; }
    }
  }
  function begin(p) { stroke = { x: p.x, y: p.y, dir, first: true, laid: false, far: false }; if (tool === 'belt' && !at(p.x, p.y)) stroke.laid = build('belt', p.x, p.y, dir); }
  function drag(p) { if (!stroke || p.x === stroke.x && p.y === stroke.y) return; stroke.far = true; if (tool === 'belt') lay(p); else if (tool === 'remove') { click(p); stroke.x = p.x; stroke.y = p.y; } }
  function end(p) { const s = stroke; stroke = null; if (!s || !p) return; if (tool === 'belt') { if (!s.far && !s.laid && at(p.x, p.y)) click(p); else snowman.play('board'); } }
  function turn(by = 1) { dir = (dir + by + 4) % 4; bar(); }
  function choose(t) { tool = t; stroke = null; unpick(); bar(); }

  // What a workshop makes.
  function pick(t) {
    picking = t; const p = $('recipes'); p.hidden = false;
    p.innerHTML = `<h3>What should it make?</h3><div>${facts.recipes.map(r => `<button data-recipe="${r.id}" class="${t.recipe === r.id ? 'main' : ''}"><span>${r.needs.map((n, i) => n ? icon(i).repeat(n) : '').join('')}</span><b>→</b>${icon(r.makes)}<em>${facts.names[r.makes]}</em></button>`).join('')}</div>`;
    (p.querySelector('.main') || p.querySelector('button')).focus({ preventScroll: true });
  }
  function unpick() { picking = null; const p = $('recipes'); if (p) p.hidden = true; }

  // ---------- the frame around it ----------
  const STEPS = {
    snow: ['Your factory makes flasks, and flasks buy skills. First choose the digger and put it on the snow.', 'digger'], carrot: ['Now another digger on the carrots.', 'digger'], shop: ['Put a workshop somewhere between the two.', 'shop'], recipe: ['Click the workshop and let it make white flasks, from snow and carrots.', 'hand'],
    belts: ['Lay belts from both diggers into the workshop, and from the workshop into the study. Drag to lay them. Things go where the arrows point.', 'belt'], study: ['The first flask is ready. Lay a belt from the workshop into the study.', 'belt'],
  };
  function hint() {
    const s = STEPS[next], dry = [0, 1].filter(i => !heaps[i]);
    const text = s ? s[0] : !Tree.goal ? 'Choose a skill as the goal, and the study learns it as soon as it has the flasks.' : dry.length ? `No more ${dry.map(i => ['snow', 'carrots'][i]).join(' and ')}. Every road you play yourself brings more.` : '';
    const key = text + tool + things.length; if (hint.was === key) return; hint.was = key;
    $('yardHint').hidden = !text; $('yardHint').firstChild.textContent = text; $('yardFirst').hidden = !!things.length; $('yardSkills').hidden = !!s || !!Tree.goal;
    yard.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('try', !!s && s[1] === b.dataset.tool && tool !== b.dataset.tool));
  }
  function bar() { yard.querySelectorAll('[data-tool]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.tool === tool); b.classList.toggle('dear', price(b.dataset.tool) > bolts); }); $('yardTurn').style.setProperty('--turn', dir * 90 + 'deg'); cv.style.cursor = tool === 'hand' ? 'grab' : 'crosshair'; }
  function make(into) {
    facts = snowman.factory('get'); if (!art.length) paint(); yard = into;
    yard.innerHTML = `<canvas tabindex="0" aria-label="The yard. Arrow keys move, Enter builds, R turns, Delete removes, and the numbers choose a tool."></canvas><p id="yardHint" role="status"><span></span><button id="yardFirst">Build it for me</button><button id="yardSkills">To the skills</button></p><p class="toast" role="status" hidden></p><div id="recipes" hidden></div>
      <div class="tools"><span class="bolts" title="Bolts">${BOLT}<b id="bolts"></b></span>${TOOLS.map(([id, name, tip], i) => `<button data-tool="${id}" title="${tip} (${i + 1})"><canvas width="88" height="88"></canvas><span>${name}</span>${price(id) ? `<small>${price(id)}</small>` : ''}</button>`).join('')}<button id="yardTurn" title="Turn (R)"><i>➜</i><span>Turn</span></button></div>`;
    cv = yard.querySelector('canvas'); c = cv.getContext('2d'); note = yard.querySelector('.toast');
    for (const b of yard.querySelectorAll('[data-tool]')) {
      const x = b.firstChild.getContext('2d'), id = b.dataset.tool, s = size(id); x.scale(88 / s, 88 / s);
      if (id === 'belt') belt(x, 1, 0, 0, 0, 0, 0.3); else if (price(id)) machine(x, { kind: id, x: 0, y: 0, dir: 0, size: s, recipe: 'white' }, id === 'shop' ? 60 : 0, 0.1); else { x.lineCap = 'round'; x.lineWidth = 0.14; x.strokeStyle = id === 'remove' ? '#ff8a75' : '#fff'; x.beginPath(); if (id === 'remove') { x.moveTo(0.27, 0.27); x.lineTo(0.73, 0.73); x.moveTo(0.73, 0.27); x.lineTo(0.27, 0.73); } else { x.arc(0.44, 0.44, 0.23, 0, 7); x.moveTo(0.62, 0.62); x.lineTo(0.8, 0.8); } x.stroke(); }
      b.onclick = () => { choose(id); if (Pad.on) b.blur(); };
    }
    $('yardTurn').onclick = () => { turn(); };
    $('yardFirst').onclick = () => { const r = snowman.factory('first'); if (r.error) return say(r.error); read(); snowman.play('learn'); };
    $('yardSkills').onclick = () => Tree.tab('web');
    $('recipes').onclick = e => { const b = e.target.closest('[data-recipe]'); if (!b || !picking) return; snowman.factory('set', picking.x, picking.y, b.dataset.recipe); read(); unpick(); snowman.play('board'); cv.focus({ preventScroll: true }); };
    hands();
  }
  function hands() {
    const down = new Map(); let apart = 0, moved = 0, two = false, late = null; // where a finger went down, until it is clear that it is no pinch
    const spot = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, tile = ([x, y]) => { const fx = (x - view.x) / view.k, fy = (y - view.y) / view.k; return { fx, fy, x: Math.floor(fx), y: Math.floor(fy) }; };
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => {
      e.preventDefault(); cv.focus({ preventScroll: true }); if (picking) { unpick(); return; } cursor.shown = false; try { cv.setPointerCapture(e.pointerId); } catch {}
      down.set(e.pointerId, spot(e)); hoverTile = tile(spot(e)); if (down.size === 1) { moved = 0; two = false; } else { two = true; stroke = late = null; apart = 0; return; }
      if (e.button === 1 || tool === 'hand' && e.button === 0) { stroke = { pan: true }; return; }
      if (e.button === 2) { const was = tool; tool = 'remove'; click(hoverTile); tool = was; stroke = { wipe: true }; return; }
      if (tool === 'belt' || tool === 'remove') e.pointerType === 'mouse' ? begin(hoverTile) : late = hoverTile;
    });
    cv.addEventListener('pointermove', e => {
      const p = spot(e), was = down.get(e.pointerId); hoverTile = e.pointerType === 'mouse' || was ? tile(p) : null; if (e.pointerType === 'mouse' && e.movementX | e.movementY) cursor.shown = false; if (!was) return;
      down.set(e.pointerId, p); moved += Math.hypot(p[0] - was[0], p[1] - was[1]);
      if (down.size > 1) { const [a, b] = [...down.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); view.x += (p[0] - was[0]) / 2; view.y += (p[1] - was[1]) / 2; if (apart) zoom(d / apart, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); apart = d; hold(); return; }
      if (late && moved > 8) { begin(late); late = null; }
      if (stroke?.pan) { view.x += p[0] - was[0]; view.y += p[1] - was[1]; hold(); }
      else if (stroke?.wipe) { const old = tool; tool = 'remove'; if (at(hoverTile.x, hoverTile.y)) click(hoverTile); tool = old; }
      else if (stroke) drag(hoverTile);
    });
    const up = e => {
      if (!down.delete(e.pointerId)) return; const p = tile(spot(e)); apart = 0; if (e.pointerType !== 'mouse') hoverTile = null;
      if (two || e.type === 'pointercancel') { if (!down.size) two = false; stroke = late = null; return; }
      if (late) { begin(late); late = null; }
      if (stroke?.pan) { stroke = null; if (moved < 6) click(p); } else if (stroke?.wipe) stroke = null; else if (tool === 'belt') end(p); else if (tool === 'remove') { const far = stroke?.far; stroke = null; if (!far) click(p); } else if (moved < 30) { click(p); }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', e => { if (!down.size) hoverTile = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.004)), ...spot(e)); }, { passive: false });
  }
  // Keys and controllers move a frame over the yard.
  function move(d, held) { cursor.shown = true; cursor.x = Math.min(facts.wide - 1, Math.max(0, cursor.x + DX[d])); cursor.y = Math.min(facts.high - 1, Math.max(0, cursor.y + DY[d])); if (held && (tool === 'belt' || tool === 'remove')) { if (!stroke) begin({ x: cursor.x - DX[d], y: cursor.y - DY[d] }); drag(cursor); } bring(cursor.x, cursor.y); }
  function press() { cursor.shown = true; if (tool === 'belt') begin(cursor); else click(cursor); }
  function let_() { if (stroke && tool === 'belt') end(cursor); stroke = null; }
  function key(e) {
    if (picking) { if (e.key === 'Escape') { unpick(); cv.focus({ preventScroll: true }); return true; } return false; }
    const d = { ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3 }[e.key], onButton = document.activeElement?.matches('button, input');
    if (d !== undefined) move(d, e.shiftKey); else if (e.key >= '1' && e.key <= String(TOOLS.length)) choose(TOOLS[e.key - 1][0]); else if (e.key === 'r' || e.key === 'R') turn(e.shiftKey ? -1 : 1);
    else if ((e.key === 'Enter' || e.key === ' ') && !onButton) { press(); let_(); } else if (e.key === 'Delete' || e.key === 'Backspace' || e.key === 'x') { const was = tool; tool = 'remove'; click(cursor); tool = was; }
    else if (e.key === '+') zoom(1.25); else if (e.key === '-') zoom(0.8); else if (e.key === 'Escape' && tool !== 'hand') choose('hand'); else return false;
    return true;
  }
  const step = by => choose(TOOLS[(TOOLS.findIndex(t => t[0] === tool) + by + TOOLS.length) % TOOLS.length][0]);

  function frame(t) {
    if (on && yard.closest('[hidden]')) { hide(); Tree.keep(); } // a friend has started a road
    if (!on) return; requestAnimationFrame(frame);
    rest += Math.min(500, t - last) * RATE; last = t; const n = Math.floor(rest); rest -= n; clockwork += n;
    const s = snowman.factory('run', n); busy = s.busy; heaps = s.heaps; if (s.bolts !== bolts || !bar.done) { bolts = s.bolts; $('bolts').textContent = bolts; bar.done = true; bar(); } next = s.next;
    Tree.flasks(s.stock); if (s.learned.length) { Tree.learned(s.learned); snowman.play('learn'); }
    hint(); draw(s, t); if (t - kept > 4000) { kept = t; Tree.keep(); }
  }
  function show(into) { if (!yard) make(into); read(); on = true; last = performance.now(); kept = last; hint.was = ''; bar.done = false; stroke = null; cursor.shown = false; requestAnimationFrame(frame); cv.focus({ preventScroll: true }); }
  function hide() { on = false; unpick(); }
  return {
    show, hide, key, icon, BOLT, move, press, let: let_, turn, step, unpick, say: (t, good) => note && on && say(t, good), get on() { return on; }, get picking() { return !!picking; }, get hand() { return tool === 'hand'; }, drop: () => choose('hand'), wipe() { const was = tool; tool = 'remove'; click(cursor); tool = was; },
    // For tests: where a tile is on the screen.
    spot(x, y) { const r = cv.getBoundingClientRect(); return [r.left + view.x + (x + 0.5) * view.k, r.top + view.y + (y + 0.5) * view.k]; },
  };
})();
