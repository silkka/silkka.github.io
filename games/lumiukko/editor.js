// The level editor. It draws right in the game's own world: the game shows the level at rest, and this
// page puts a grid over it and turns what is drawn into the text the game reads (see sim/level.go).
// A shared level is a link with the whole level in it, so there is no server and nobody has to sign up.
window.Editor = (() => {
  const VIEW = 15, TALLEST = 45, LONGEST = 300, SHORTEST = 24, SEASONS = ['autumn', 'winter', 'spring', 'summer'];
  const img = n => `background-image:url(sprites/${n}.png)`, paint = c => `background:${c}`;
  // letter, name, what its button shows. The letters are the ones in the level files.
  const TOOLS = [
    ['.', 'Erase', 'background:repeating-conic-gradient(#fff5 0 25%,#fff1 0 50%) 0 0/14px 14px'], null,
    ['#', 'Ground', paint('linear-gradient(#e8a04c 24%,#7a4a2c 27%,#4a2a24)')], ['i', 'Ice', paint('linear-gradient(#fff 12%,#dff5ff 14%,#6fb4e0)')], ['w', 'Panel', paint('linear-gradient(#0000 18%,#c98a48 19%,#8f5a2c 82%,#0000 83%)')], ['=', 'Plank', paint('linear-gradient(#0000 34%,#d3964a 35%,#8a5424 66%,#0000 67%)')],
    ['r', 'Rail', paint('linear-gradient(#0000 42%,#f4f8fc 43%,#7d8ca3 58%,#0000 59%)')], ['p', 'Parasol', img('parasol')], ['f', 'Floe', img('floe')], ['b', 'Mushroom', img('mushroom')], ['o', 'Ring', img('ring')], ['~', 'Water', paint('linear-gradient(#bfe9ff 10%,#3f93bd 14%,#1d4a7a)')], null,
    ['@', 'Start', 'background-image:url(data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20viewBox=%270%200%20100%20100%27%3E%3Ccircle%20cx=%2746%27%20cy=%2768%27%20r=%2729%27%20fill=%27%23eef5fc%27/%3E%3Ccircle%20cx=%2746%27%20cy=%2726%27%20r=%2721%27%20fill=%27%23fff%27/%3E%3Cpath%20d=%27M56%2022l36%2010-36%205z%27%20fill=%27%23ff8420%27/%3E%3Cpath%20d=%27M26%2042q20%2012%2040%200v9q-20%2010-40%200z%27%20fill=%27%23e0432f%27/%3E%3Crect%20x=%2749%27%20y=%2712%27%20width=%277%27%20height=%2714%27%20rx=%273.500%27%20fill=%27%2314202e%27/%3E%3C/svg%3E)'], ['G', 'Igloo', img('igloo')], ['K', 'Lantern', img('lanternlit')], ['c', 'Carrot', img('carrot')], ['I', 'Ice cream', img('icecream')], null,
    ['x', 'Chili', img('chili')], ['k', 'Cactus', img('cactus')], ['m', 'Mosquito', img('mosquito')], ['V', 'Volcano', img('volcano')], ['v', 'Icicle', img('icicle')], null,
    ['F', 'Campfire', 'background-image:url(sprites/flame.png),url(sprites/logs.png)'], ['S', 'Stove', img('stove')], ['s', 'Salt', img('salt')],
  ];
  const HINTS = { r: 'The skateboard grinds along it.', p: 'A roof against the sun. You can stand on it.', f: 'Sinks soon after you step on it.', b: 'Throws you seven tiles up.', '#': 'He runs up its sides. Two walls three or four tiles apart make a chimney.', w: 'A wall behind him. He jumps up in front of it and runs along, ten tiles at most.', i: 'Slippery, and nobody runs up a wall of it.', '~': 'Costs three snow. Put it between banks.', v: 'Falls when he walks under it. Hang it from something.', K: 'He comes back here after a meltdown.', V: 'Throws lava. Three snowballs or three cuts put it out.', S: 'Steams now and then. Stand on it in between.', o: 'The hook holds on to it. Eight tiles apart, over a gap, makes a good swing.', k: 'Never jump on it. Cut it, or freeze it first.', m: 'Flies back and forth, two tiles each way.', '@': 'Where he starts. There is only one.', G: 'The way out. There is only one.', x: 'Walks to the edge and back. Jump on it, cut it, or run it over.', '.': 'You can also erase with the right mouse button.' };

  // ---------- a level ----------
  const blank = () => {
    const w = 60, h = 25, low = h - 4, rows = Array.from({ length: h }, (_, y) => (y > low ? '#' : '.').repeat(w));
    const set = (x, y, c) => { rows[y] = rows[y].slice(0, x) + c + rows[y].slice(x + 1); };
    set(3, low, '@'); set(w - 5, low, 'G'); set(10, low - 2, 'c'); set(11, low - 2, 'c'); set(12, low - 2, 'c');
    return { id: crypto.randomUUID?.() || String(Math.random()), name: '', author: store.get('author') || '', season: 'autumn', rows, best: 0, by: '' };
  };
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  const text = l => [`name: ${clean(l.name) || 'Untitled'}`, `season: ${l.season}`, `hint: ${l.author ? `Built by ${clean(l.author)}.` : 'Find the igloo.'}`, l.season === 'summer' ? 'sun: yes' : '', ...l.rows].filter(Boolean).join('\n');

  let all = [], level, tool = '#', cam = 0, top = 0, columns = 26, past = [], coming = [], hover = null, stroke = null, newsTimer, asked = 0;
  try { all = JSON.parse(store.get('levels') || '[]').filter(l => l?.rows?.length >= VIEW && l.rows.length <= 48 && SEASONS.includes(l.season)); } catch {}
  const keep = () => { if (!all.includes(level)) all.unshift(level); store.set('levels', JSON.stringify(all)); };
  const news = (words, ms = 5000) => { clearTimeout(newsTimer); $('news').hidden = !words; $('news').textContent = words; if (words && ms) newsTimer = setTimeout(() => { $('news').hidden = true; }, ms); };

  // ---------- drawing ----------
  const grid = $('grid'), wide = () => level.rows[0].length, tall = () => level.rows.length;
  function show() {
    top = Math.round(Math.max(0, Math.min(top, tall() - VIEW)));
    $('panU').hidden = top <= 0; $('panD').hidden = top >= tall() - VIEW;
    cam = Math.max(-1, Math.min(cam, wide() - columns + 1));
    const r = snowman.edit(text(level), Math.max(0, cam), top);
    if (r?.error) return news(r.error, 0);
    columns = r.columns; cam = Math.max(0, Math.min(cam, Math.max(0, wide() - columns)));
    snowman.edit(text(level), cam, top); draw();
  }
  // The game keeps its shape in a window that is too tall for it, so the grid has to do the same.
  function frame() {
    const w = grid.clientWidth, h = grid.clientHeight, t = Math.min(w / columns, h / VIEW);
    return { w, h, t, x: (w - columns * t) / 2, y: (h - VIEW * t) / 2 };
  }
  function draw() {
    const d = devicePixelRatio || 1, { w, h, t, x: ox, y: oy } = frame(), g = grid.getContext('2d');
    grid.width = w * d; grid.height = h * d; g.scale(d, d); g.translate(ox, oy); g.beginPath(); g.rect(0, 0, columns * t, VIEW * t); g.clip();
    g.strokeStyle = '#ffffff2e'; g.lineWidth = 1; g.beginPath();
    for (let x = Math.ceil(cam); x <= Math.min(cam + columns, wide()); x++) { g.moveTo((x - cam) * t, 0); g.lineTo((x - cam) * t, VIEW * t); }
    for (let y = 0; y <= VIEW; y++) { g.moveTo(0, y * t); g.lineTo(columns * t, y * t); }
    g.stroke();
    const end = (wide() - cam) * t; g.fillStyle = '#0a081eb0'; g.fillRect(end, 0, columns * t, VIEW * t);
    // What the game does not show at rest, or shows as part of something larger.
    if (hover) {
      const n = hover.erase ? 1 : span(tool), c = hover.erase || tool === '.' ? '#ff6a5a' : '#ffffff';
      g.strokeStyle = c; g.lineWidth = 3; g.fillStyle = c + '38'; const x = hover.x - (n >> 1);
      g.fillRect((x - cam) * t, (hover.y - top) * t, n * t, t); g.strokeRect((x - cam) * t, (hover.y - top) * t, n * t, t);
    }
  }
  const span = c => c === 'p' ? 3 : 1;
  function put(x, y, c) {
    if (x < 0 || x >= wide() || y < 0 || y >= tall() || level.rows[y][x] === c) return;
    const old = level.rows[y][x];
    if (old === '@' || old === 'G') return; // these move, they never go away
    if (c === '@' || c === 'G') level.rows = level.rows.map(r => r.replace(c, '.'));
    if (c === 'f') level.rows = level.rows.map(r => r[x] === 'f' ? r.slice(0, x) + '.' + r.slice(x + 1) : r); // floes sink by column
    level.rows[y] = level.rows[y].slice(0, x) + c + level.rows[y].slice(x + 1);
    stroke.changed = true;
  }
  function dab(x, y, c) { const n = span(c); for (let i = 0; i < n; i++) put(x - (n >> 1) + i, y, c); }
  function where(e) { const b = grid.getBoundingClientRect(), f = frame(); return { x: Math.floor((e.clientX - b.left - f.x) / f.t + cam), y: Math.floor((e.clientY - b.top - f.y) / f.t + top) }; }

  const state = () => JSON.stringify([level.rows, level.season]);
  function changed(before) {
    past.push(before); if (past.length > 200) past.shift(); coming = [];
    level.best = 0; level.by = ''; asked++; // an old time says nothing about a new level
    keep(); buttons(); show();
  }
  function step(a, b) { if (!a.length) return; b.push(state()); [level.rows, level.season] = JSON.parse(a.pop()); level.best = 0; level.by = ''; asked++; keep(); fields(); show(); }
  const undo = () => step(past, coming), redo = () => step(coming, past);

  grid.addEventListener('contextmenu', e => e.preventDefault());
  grid.addEventListener('pointerdown', e => {
    e.preventDefault(); grid.focus(); grid.setPointerCapture(e.pointerId);
    const p = where(e);
    if (e.button === 1) { stroke = { pan: e.clientX, up: e.clientY, cam, top }; return; }
    if (stroke) return;
    const c = e.button === 2 ? '.' : tool;
    stroke = { before: state(), c, x: p.x, y: p.y, id: e.pointerId }; hover = { ...p, erase: e.button === 2 };
    dab(p.x, p.y, c); show();
  });
  grid.addEventListener('pointermove', e => {
    if (stroke && 'pan' in stroke) { cam = stroke.cam - (e.clientX - stroke.pan) / frame().t; top = stroke.top - (e.clientY - stroke.up) / frame().t; return show(); }
    const p = where(e);
    if (stroke && stroke.id !== e.pointerId) return;
    hover = { ...p, erase: stroke?.c === '.' };
    if (stroke && (p.x !== stroke.x || p.y !== stroke.y)) {
      // Every tile between the last place and this one, so a quick hand leaves no gaps.
      const n = Math.max(Math.abs(p.x - stroke.x), Math.abs(p.y - stroke.y));
      for (let i = 1; i <= n; i++) dab(Math.round(stroke.x + (p.x - stroke.x) * i / n), Math.round(stroke.y + (p.y - stroke.y) * i / n), stroke.c);
      stroke.x = p.x; stroke.y = p.y; show();
    } else draw();
  });
  const lift = e => { if (!stroke || (stroke.id ?? e.pointerId) !== e.pointerId) return; const s = stroke; stroke = null; if (s.changed) changed(s.before); };
  grid.addEventListener('pointerup', lift); grid.addEventListener('pointercancel', lift);
  grid.addEventListener('pointerleave', () => { if (!stroke) { hover = null; draw(); } });
  // The wheel goes up and down in a tall level, and along the level with Shift, or when there is no up and down.
  let rolled = 0;
  grid.addEventListener('wheel', e => {
    e.preventDefault(); const flat = e.shiftKey || tall() === VIEW;
    cam += (e.deltaX + (flat ? e.deltaY : 0)) / 60; if (!flat) { rolled += e.deltaY / 60; const n = Math.trunc(rolled); rolled -= n; top += n; } show();
  }, { passive: false });
  for (const [id, by] of [['panU', -5], ['panD', 5]]) $(id).onclick = () => { top += by; show(); };
  for (const [id, by] of [['panL', -8], ['panR', 8]]) $(id).onclick = () => { cam += by; show(); };

  // ---------- the bars ----------
  $('tools').innerHTML = TOOLS.map(t => t ? `<button data-tool="${t[0]}" title="${HINTS[t[0]] || ''}"><i style='${t[2]}'></i>${t[1]}</button>` : '<hr>').join('') + '<hr><button id="longer"><i style="background:none;font:700 26px/40px var(--title)">+10</i>Longer</button><button id="shorter"><i style="background:none;font:700 26px/40px var(--title)">−10</i>Shorter</button><button id="taller"><i style="background:none;font:700 26px/40px var(--title)">+5</i>Taller</button><button id="lower"><i style="background:none;font:700 26px/40px var(--title)">−5</i>Lower</button>';
  function choose(c) { tool = c; $('tools').querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === c)); }
  $('tools').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) { choose(b.dataset.tool); news(HINTS[tool] || '', 3500); } });
  $('longer').onclick = () => {
    if (wide() + 10 > LONGEST) return news(`A level can be ${LONGEST} tiles long.`);
    const before = state();
    level.rows = level.rows.map(r => r + ('#i~'.includes(r.at(-1)) ? r.at(-1) : '.').repeat(10)); cam = wide(); changed(before);
  };
  $('shorter').onclick = () => {
    if (wide() - 10 < SHORTEST) return news('It cannot get any shorter.');
    if (level.rows.some(r => /[@G]/.test(r.slice(-10)))) return news('Move the igloo and the start away from the end first.');
    const before = state(); level.rows = level.rows.map(r => r.slice(0, -10)); changed(before);
  };
  $('taller').onclick = () => {
    if (tall() + 5 > TALLEST) return news(`A level can be ${TALLEST} tiles high.`);
    const before = state(); level.rows = [...Array(5).fill('.'.repeat(wide())), ...level.rows]; top = 0; changed(before);
  };
  $('lower').onclick = () => {
    const n = Math.min(5, tall() - VIEW);
    if (!n) return news('It cannot get any lower.');
    if (level.rows.slice(0, n).some(r => /[^.]/.test(r))) return news('There is still something in the five rows at the top. Erase that first.');
    const before = state(); level.rows = level.rows.slice(n); top -= n; changed(before);
  };
  function buttons() {
    $('undo').disabled = !past.length; $('redo').disabled = !coming.length;
    $('shelf').innerHTML = ''; // names come from people, so they go in as text
    const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; $('shelf').append(o); };
    all.forEach((l, i) => add(i, l.name || 'Untitled')); add('new', '＋ New level'); if (all.length > 1) add('drop', '✕ Delete this one');
    $('shelf').value = all.indexOf(level);
  }
  function fields() { $('name').value = level.name; $('author').value = level.author; $('season').value = level.season; buttons(); }
  const start = l => l.rows.findIndex(r => r.includes('@')) - 10; // he stands low on the screen
  function take(l) { level = l; past = []; coming = []; cam = 0; top = start(l); asked++; keep(); fields(); show(); }
  $('shelf').onchange = e => {
    const v = e.target.value;
    if (v === 'new') return take(blank());
    if (v === 'drop') { if (confirm(`Delete “${level.name || 'Untitled'}”? This cannot be undone.`)) { all = all.filter(l => l !== level); return take(all[0]); } return buttons(); }
    take(all[+v]);
  };
  $('name').onchange = e => { level.name = clean(e.target.value); keep(); buttons(); };
  $('author').onchange = e => { level.author = clean(e.target.value); store.set('author', level.author); keep(); };
  $('season').onchange = e => { const before = state(); level.season = e.target.value; changed(before); if (level.season === 'summer') news('In midsummer the sun stares now and then. Leave some roofs to hide under.', 7000); };
  $('undo').onclick = undo; $('redo').onclick = redo;
  $('try').onclick = () => { close(); own = level; from = 'editor'; asBot = false; begin(0); };
  $('leave').onclick = () => { close(); home(); };
  $('share').onclick = () => share(level);
  $('check').onclick = async () => {
    const mine = ++asked; news('The AI is running through your level…', 0); $('check').disabled = true;
    const r = await snowman.check(text(level)); $('check').disabled = false;
    if (!r || mine !== asked) return news('');
    if (r.error) return news(r.error);
    if (r.won) return news(`The AI got home in ${time(r.seconds)}${r.lost ? `, and lost ${r.lost} snow on the way` : ' without losing any snow'}.`, 9000);
    news(`The AI got no further than here. That does not prove it cannot be done, but try it yourself before you share it.`, 12000);
    cam = r.stuck - columns / 2; top = r.row - 9; hover = { x: Math.floor(r.stuck), y: Math.floor(r.row) - 1 }; show();
  };
  addEventListener('keydown', e => {
    if (!editing() || /INPUT|SELECT/.test(document.activeElement?.tagName) || $('link').open) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); }
    else if (k === 'arrowup' || k === 'arrowdown') { top += k === 'arrowup' ? -2 : 2; show(); }
    else if (k === 'arrowleft' || k === 'arrowright') { cam += k === 'arrowleft' ? -2 : 2; show(); }
  });
  addEventListener('resize', () => { if (editing()) setTimeout(show, 60); });

  function open() {
    menu = false; $('title').hidden = $('end').hidden = true; own = null; from = '';
    document.body.classList.add('editing'); $('editor').hidden = false; dispatchEvent(new Event('resize'));
    if (!level) { level = all[0] || blank(); top = start(level); }
    keep(); choose(tool); fields(); show(); onSnowman(now); setTimeout(show, 120);
    if (!store.get('built')) { store.set('built', '1'); news('Pick something below and draw. Right-click erases, and the wheel and the arrow keys move around the level.', 9000); }
  }
  function close() { document.body.classList.remove('editing'); $('editor').hidden = true; news(''); dispatchEvent(new Event('resize')); }

  // ---------- sharing ----------
  const through = async (data, stream, most = Infinity) => {
    const out = [], r = new Blob([data]).stream().pipeThrough(stream).getReader(); let n = 0;
    for (;;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > most) { r.cancel(); throw new Error('too large'); } out.push(value); }
    return new Uint8Array(await new Blob(out).arrayBuffer());
  };
  async function pack(l) {
    const data = await through(JSON.stringify([1, l.name, l.author, SEASONS.indexOf(l.season), l.rows.join('\n'), l.best, l.by]), new CompressionStream('deflate-raw'));
    return btoa(String.fromCharCode(...data)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  // A link can come from anybody: nothing in it is trusted, and the game checks the map once more.
  async function unpack(s) {
    if (s.length > 20000) throw new Error('too large');
    const bytes = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const [v, name, author, season, map, best, by] = JSON.parse(new TextDecoder().decode(await through(bytes, new DecompressionStream('deflate-raw'), 40000)));
    const rows = String(map).split('\n');
    if (v !== 1 || !SEASONS[season] || rows.length < VIEW || rows.length > 48 || rows.some(r => r.length !== rows[0].length || r.length > LONGEST || /[^.#i=pwfb~FSscIKG@xkVmvo]/.test(r))) throw new Error('not a level');
    return { id: '', name: clean(name).slice(0, 40), author: clean(author).slice(0, 24), season: SEASONS[season], rows, best: Math.max(0, Math.min(5999, Math.floor(+best) || 0)), by: clean(by).slice(0, 24) };
  }
  async function share(l) {
    const url = `${location.origin}${location.pathname}#level=${await pack(l)}`;
    $('url').value = url;
    $('linkText').textContent = l.best ? `The level is in the link itself. Whoever opens it gets ${time(l.best)}${l.by ? ` by ${l.by}` : ''} as the time to beat.` : 'The level is in the link itself. Get home once yourself, and the link will also carry your time to beat.';
    // Somebody who came by a link has never been asked for a name.
    $('sign').hidden = !l.best || !!l.by; $('sign').onchange = e => { l.by = clean(e.target.value); if (!l.by) return; store.set('author', l.by); if (l === level) keep(); share(l); };
    $('copy').textContent = 'Copy the link'; if (!$('link').open) $('link').showModal(); $('sign').hidden ? $('url').select() : $('sign').focus();
  }
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('url').value); } catch { $('url').select(); document.execCommand('copy'); } $('copy').textContent = 'Copied!'; };
  $('shut').onclick = () => $('link').close();
  async function receive() {
    const m = location.hash.match(/^#level=([\w-]+)$/);
    if (!m) return;
    try {
      const l = await unpack(m[1]), r = snowman.startLevel(text(l));
      if (r?.error) throw new Error(r.error);
      if (editing()) close();
      own = l; from = 'link'; home(); snowman.pause(false); snowman.drive('bot');
    } catch (e) { console.warn('That link does not hold a level:', e.message); $('pitch').textContent = 'That link does not hold a level that works. Here is the real thing instead.'; }
  }
  addEventListener('hashchange', () => { if (window.snowman) receive(); });

  return { open, share, receive, text, keep, pack, unpack, get level() { return level; } };
})();
