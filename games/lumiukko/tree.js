// The skill tree: a web that can be dragged and zoomed. The skills and the rules are in tree/tree.go, and this only
// shows them and passes on what is picked. What he has learned is kept in the browser.
const Tree = (() => {
  const box = $('tree'), S = 'http://www.w3.org/2000/svg', HALF = 1040, SIZE = { start: 104, small: 50, notable: 82, keystone: 108 }, KIND = { small: 'Skill', notable: 'Big skill', keystone: 'Keystone', start: 'Where it all begins' };
  // What the skills show, by the first part of their id that is found here.
  const PICS = {
    'feet.ring': 'board', 'feet.back.big': 'chili', 'feet.key': 'storm', feet: 'mushroom', 'rope.ring': 'ring', 'rope.outer': 'ring', rope: 'claw', 'time.outer': 'lanternlit', time: 'hourglass',
    'luck.ring': 'lanternlit', 'luck.outer': 'igloo', luck: 'carrot', 'snow.back.big': 'icecream', 'snow.back': 'parasol', 'snow.key': 'icicle', 'snow.outer': 'parcel', snow: 'snowball',
    'help.ring.big': 'parcel', 'help.back.big': 'storm', 'help.back': 'volley', 'help.key': 'volcano', 'help.outer': 'volley', help: 'copter', 'blade.outer': 'icicle', blade: '', 'shots.back.big': 'volley', 'shots.back': 'snowball', 'shots.key': 'icicle', 'shots.outer': 'board', shots: 'pistol',
  };
  const pic = id => { let k = id; while (k && !(k in PICS)) k = k.slice(0, Math.max(0, k.lastIndexOf('.'))); return PICS[k] ? `<img src="sprites/${PICS[k]}.png" alt="">` : '<i class="saber"></i>'; };
  let at = null, nodes = new Map(), lines = [], field, web, about, view = { x: 0, y: 0, k: 0.5 }, picked = '', opener = null, ran = false; // whether the game ran before this opened

  const save = r => { if (r?.state) { at = r; store.set('tree', JSON.stringify(r.state)); badge(); } return r; };
  // After the game has started: what he learned before. After a road: what he learned on it.
  function load() { const kept = store.get('tree'); const r = kept ? snowman.tree('load', kept) : null; save(r?.state ? r : snowman.tree()); }
  function badge() { for (const b of document.querySelectorAll('.treeBtn')) b.innerHTML = label(); }
  const label = () => `Skill tree${at?.left ? `<b class="count" aria-label="${at.left} points to spend">${at.left}</b>` : ''}`;
  const points = n => `${n} point${n === 1 ? '' : 's'}`;

  function build() {
    const { nodes: all, themes } = snowman.tree('web');
    box.innerHTML = `<div class="stand"><h2>Skill tree</h2><span id="treeLevel"></span><span class="xp" role="meter" aria-label="Experience" aria-valuemin="0"><i></i><small></small></span><b id="treeLeft"></b><span class="gap"></span><button id="treeClear">Take all back</button><button id="treeShut" class="main">Done</button></div>
      <div class="field"><div class="web"><svg viewBox="${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}" aria-hidden="true"></svg></div>
      <aside class="sum"></aside><div class="zoom"><button data-zoom="1.4" aria-label="Closer">+</button><button data-zoom="0.714" aria-label="Further away">−</button><button data-zoom="0" aria-label="The whole tree">⤢</button></div><div class="about" role="status" hidden></div></div>`;
    field = box.querySelector('.field'); web = box.querySelector('.web'); about = box.querySelector('.about');
    const svg = web.firstChild, byId = new Map(all.map(n => [n.id, n]));
    for (const n of all) {
      for (const to of n.near) if (n.id < to) {
        const b = byId.get(to), l = document.createElementNS(S, 'path'), far = Math.hypot(n.x, n.y), far2 = Math.hypot(b.x, b.y);
        // Those that go round the middle bend with it.
        const round = Math.abs(far - far2) < 170 && Math.hypot(n.x - b.x, n.y - b.y) > 200, m = round ? 2 * 1.06 / 2 : 1;
        l.setAttribute('d', `M${n.x} ${n.y}Q${(n.x + b.x) / 2 * m} ${(n.y + b.y) / 2 * m} ${b.x} ${b.y}`);
        svg.append(l); lines.push([l, n.id, to]);
      }
      const b = document.createElement('button');
      b.className = `skill ${n.kind}`; b.dataset.id = n.id; b.style.cssText = `left:${n.x + HALF}px;top:${n.y + HALF}px;--size:${SIZE[n.kind]}px`;
      b.innerHTML = n.kind === 'start' ? '<i class="him"></i>' : pic(n.id);
      web.append(b); nodes.set(n.id, { ...n, b });
    }
    for (const [id, name] of Object.entries(themes)) {
      const key = byId.get(id + '.key'), d = Math.hypot(key.x, key.y), s = document.createElement('span');
      s.className = 'theme'; s.textContent = name; s.style.left = `${key.x / d * (d + 88) + HALF}px`; s.style.top = `${key.y / d * (d + 88) + HALF}px`; s.style.translate = `${key.x / d * 50 - 50}% ${key.y / d * 50 - 50}%`; // away from the middle web.append(s);
    }
    $('treeShut').onclick = shut;
    $('treeClear').onclick = () => { save(snowman.tree('clear')); picked = ''; tell(null); draw(); snowman.play('puff'); };
    hands();
  }

  const has = id => id === 'start' || at.state.taken.includes(id);
  function draw() {
    const mine = new Set(['start', ...at.state.taken]);
    for (const [id, n] of nodes) {
      const near = !mine.has(id) && n.near.some(x => mine.has(x));
      n.b.classList.toggle('taken', mine.has(id)); n.b.classList.toggle('near', near && at.left > 0);
      n.b.setAttribute('aria-label', `${n.name}. ${n.text.join('. ')}${mine.has(id) ? '. Learned' : ''}`);
    }
    for (const [l, a, b] of lines) l.setAttribute('class', mine.has(a) && mine.has(b) ? 'taken' : '');
    $('treeLevel').textContent = `Level ${at.level}`; const xp = box.querySelector('.xp');
    xp.style.setProperty('--done', at.need ? at.have / at.need : 1); xp.lastChild.textContent = at.need ? `${at.have}/${at.need}` : 'The highest there is'; xp.setAttribute('aria-valuenow', at.have); xp.setAttribute('aria-valuemax', at.need || at.have);
    $('treeLeft').textContent = at.left ? `${points(at.left)} to spend` : 'No points left'; $('treeLeft').classList.toggle('some', at.left > 0);
    $('treeClear').disabled = !at.state.taken.length;
    box.querySelector('.sum').innerHTML = at.sum.length ? `<h3>What it comes to</h3>${at.sum.map(s => `<p>${s}</p>`).join('')}` : '<h3>Nothing learned yet</h3><p>Every road you play yourself gives experience, also a lost one. Skills work on the run through the year, and you can always take the points back.</p>';
  }

  // ---------- moving around ----------
  function show() {
    const w = field.clientWidth, h = field.clientHeight, edge = HALF * view.k, roomX = Math.max(0, edge - w * 0.25), roomY = Math.max(0, edge - h * 0.25);
    view.x = Math.min(roomX, Math.max(-roomX, view.x)); view.y = Math.min(roomY, Math.max(-roomY, view.y));
    web.style.transform = `translate(${w / 2 + view.x}px, ${h / 2 + view.y}px) scale(${view.k}) translate(${-HALF}px, ${-HALF}px)`;
    if (picked) place();
  }
  const least = () => Math.min(field.clientWidth, field.clientHeight) / (HALF * 2);
  // Zooms so that what is at this place of the field stays there.
  function zoom(by, x = field.clientWidth / 2, y = field.clientHeight / 2) {
    const k = Math.min(1.5, Math.max(least(), view.k * by)), cx = x - field.clientWidth / 2, cy = y - field.clientHeight / 2;
    view.x = cx - (cx - view.x) * k / view.k; view.y = cy - (cy - view.y) * k / view.k; view.k = k; show();
  }
  function bring(n) {
    const w = field.clientWidth / 2 - 90, h = field.clientHeight / 2 - 90, x = n.x * view.k + view.x, y = n.y * view.k + view.y;
    view.x += Math.min(0, w - x) + Math.max(0, -w - x); view.y += Math.min(0, h - y) + Math.max(0, -h - y); show();
  }

  // ---------- what one skill does ----------
  const flat = () => matchMedia('(pointer: coarse)').matches && !Pad.on;
  function tell(id) {
    picked = id || '';
    const way = id && !has(id) ? snowman.tree('path', id) : [], on = new Set(way);
    for (const [k, n] of nodes) { n.b.classList.toggle('way', on.has(k)); n.b.classList.toggle('picked', k === id); }
    for (const [l, a, b] of lines) l.classList.toggle('way', on.has(a) && (on.has(b) || has(b)) && step(way, a, b) || on.has(b) && has(a) && step(way, b, a));
    about.hidden = !id; if (!id) return;
    const n = nodes.get(id), enough = way.length <= at.left, mine = has(id);
    const cost = id === 'start' ? '' : mine ? (flat() ? '' : 'Learned. Click to take the point back.') : enough ? `${points(way.length)}${way.length > 1 ? ' with all on the way' : ''}` : `Takes ${points(way.length)}, and you have ${at.left || 'none'}`;
    about.className = `about ${n.kind}`;
    about.innerHTML = `<em>${KIND[n.kind]}</em><h3>${n.name}</h3>${(n.text.length ? n.text : ['He was built here.']).map(t => `<p>${t}</p>`).join('')}<p class="cost ${mine || enough ? '' : 'dear'}">${cost}</p>${flat() && id !== 'start' ? `<button class="main" ${mine || enough ? '' : 'disabled'}>${mine ? 'Take the point back' : 'Learn it'}</button>` : ''}`;
    place();
  }
  // Whether two skills are next to each other on the way there.
  const step = (way, a, b) => { const i = way.indexOf(a), j = way.indexOf(b); return j < 0 ? i === 0 : Math.abs(i - j) === 1; };
  function place() {
    if (flat()) { about.style.left = about.style.top = ''; return; }
    const n = nodes.get(picked), w = field.clientWidth, h = field.clientHeight, x = w / 2 + view.x + n.x * view.k, y = h / 2 + view.y + n.y * view.k, r = SIZE[n.kind] * view.k / 2 + 16, a = about.offsetWidth, b = about.offsetHeight;
    about.style.left = `${x + r + a < w - 8 ? x + r : Math.max(8, x - r - a)}px`; about.style.top = `${Math.min(h - b - 8, Math.max(8, y - b / 2))}px`;
  }
  function pick(id) {
    if (id === 'start') return;
    const mine = has(id), r = snowman.tree(mine ? 'back' : 'take', id);
    if (r?.error) {
      nodes.get(id).b.animate([{ rotate: '0deg' }, { rotate: '7deg' }, { rotate: '-7deg' }, { rotate: '0deg' }], 220);
      const c = about.querySelector('.cost'); if (c && mine) { c.textContent = 'Other skills hang on this one.'; c.classList.add('dear'); } return;
    }
    save(r); snowman.play(mine ? 'puff' : 'learn'); draw(); tell(id);
  }

  function hands() {
    const down = new Map(); let moved = 0, apart = 0;
    const here = e => { const r = field.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    field.addEventListener('pointerdown', e => { if (e.target.closest('.about, .zoom, .sum')) return; if (!down.size) moved = 0; down.set(e.pointerId, here(e)); apart = 0; });
    addEventListener('pointermove', e => {
      const was = down.get(e.pointerId); if (!was) return;
      const p = here(e); down.set(e.pointerId, p); moved += Math.hypot(p[0] - was[0], p[1] - was[1]);
      if (down.size === 1) { if (moved > 6) { field.classList.add('moving'); view.x += p[0] - was[0]; view.y += p[1] - was[1]; show(); } return; }
      const [a, b] = [...down.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      view.x += (p[0] - was[0]) / 2; view.y += (p[1] - was[1]) / 2;
      if (apart) zoom(d / apart, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); apart = d;
    });
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { down.delete(e.pointerId); apart = 0; if (!down.size) field.classList.remove('moving'); });
    field.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.004)), ...here(e)); }, { passive: false });
    field.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || e.buttons) return; const b = e.target.closest('.skill'); if (b) tell(b.dataset.id); else if (!e.target.closest('.about')) tell(null); });
    field.addEventListener('focusin', e => { const b = e.target.closest('.skill'); if (b && b.matches(':focus-visible, .pad *')) { bring(nodes.get(b.dataset.id)); tell(b.dataset.id); } });
    field.addEventListener('click', e => {
      const z = e.target.closest('[data-zoom]'), b = e.target.closest('.skill');
      if (z) { if (+z.dataset.zoom) zoom(+z.dataset.zoom); else whole(); return; }
      if (e.target.closest('.about button')) return pick(picked);
      if (e.detail && moved > 6) return; // that was a drag
      // On a touch screen the first tap only tells what it is.
      if (b) flat() ? tell(b.dataset.id) : (picked !== b.dataset.id && tell(b.dataset.id), pick(b.dataset.id)); else if (!e.target.closest('.sum')) tell(null);
    });
    addEventListener('resize', () => { if (!box.hidden) show(); });
  }
  function whole() { view = { x: 0, y: 0, k: least() }; show(); }

  function open() {
    if (!nodes.size) build();
    opener = document.activeElement; ran = !now.paused; if (ran) snowman.pause(true); save(snowman.tree()); box.hidden = false; picked = ''; tell(null); draw();
    view = { x: 0, y: 0, k: Math.max(least(), 0.62) }; show();
    if (Pad.on) nodes.get(at.state.taken.at(-1) || 'start').b.focus({ preventScroll: true });
  }
  function shut() {
    box.hidden = true; if (ran) snowman.pause(false); Trip.look(); badge();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }
  document.addEventListener('click', e => { if (e.target.closest('.treeBtn')) open(); });
  // Before the page and the game hear of it.
  addEventListener('keydown', e => {
    if (box.hidden) return;
    const way = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
    if (e.key === 'Escape') shut(); else if (way) Pad.go(box, way); else if (e.key === '+') zoom(1.25); else if (e.key === '-') zoom(0.8); else return e.stopPropagation();
    e.preventDefault(); e.stopPropagation();
  }, true);
  return { load, open, shut, label, save, get left() { return at?.left || 0; } };
})();
