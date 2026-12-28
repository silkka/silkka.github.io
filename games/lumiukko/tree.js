// The screen with the factory (see factory.js) and the skills: a web that can be dragged and zoomed. The skills and their
// rules are in tree/tree.go, and this only shows them and passes on what is picked. What he has learned is kept in the browser.
const Tree = (() => {
  const box = $('tree'), S = 'http://www.w3.org/2000/svg', HALF = 1040, SIZE = { start: 104, small: 50, notable: 82, keystone: 108 }, KIND = { small: 'Skill', notable: 'Big skill', keystone: 'Keystone', start: 'Where it all begins' };
  // What the skills show, by the first part of their id that is found here.
  const PICS = {
    'feet.ring': 'board', 'feet.back.big': 'chili', 'feet.key': 'storm', feet: 'mushroom', 'rope.ring': 'ring', 'rope.outer': 'ring', rope: 'claw', 'time.outer': 'lanternlit', time: 'hourglass',
    'luck.ring': 'lanternlit', 'luck.outer': 'igloo', luck: 'carrot', 'snow.back.big': 'icecream', 'snow.back': 'parasol', 'snow.key': 'icicle', 'snow.outer': 'parcel', snow: 'snowball',
    'help.ring.big': 'parcel', 'help.back.big': 'storm', 'help.back': 'volley', 'help.key': 'volcano', 'help.outer': 'volley', help: 'copter', 'blade.outer': 'icicle', blade: '', 'shots.back.big': 'volley', 'shots.back': 'snowball', 'shots.key': 'icicle', 'shots.outer': 'board', shots: 'pistol',
  };
  const pic = id => { let k = id; while (k && !(k in PICS)) k = k.slice(0, Math.max(0, k.lastIndexOf('.'))); return PICS[k] ? `<img src="sprites/${PICS[k]}.png" alt="">` : '<i class="saber"></i>'; };
  let at = null, nodes = new Map(), lines = [], field, web, about, view = { x: 0, y: 0, k: 0.5 }, picked = '', opener = null, ran = false, showing = 'yard'; // whether the game ran before this opened

  const COLORS = ['white', 'blue', 'red'];
  // Everything he has is kept at once: a flask is either in the study or in a skill.
  function keep() { store.set('factory', snowman.factory('save')); store.set('tree', JSON.stringify(at.state)); }
  const save = r => { if (r?.state) { at = r; keep(); badge(); } return r; };
  // After the game has started: what he had before.
  function load() { const yard = store.get('factory'), kept = store.get('tree'); if (yard) snowman.factory('load', yard); const r = kept ? snowman.tree('load', kept) : null; save(r?.state ? r : snowman.tree()); }
  function badge() { for (const b of document.querySelectorAll('.treeBtn')) b.innerHTML = label(); }
  const enough = cost => cost.every((n, i) => n <= at.stock[i]);
  // A mark when the study has nothing to do, although there are flasks for something.
  const waits = () => at && !at.state.goal && at.state.taken.length < at.most && web_().some(n => !has(n.id) && n.near.some(has) && enough(n.cost));
  const web_ = () => web_.all ||= snowman.tree('web').nodes;
  const label = () => `Factory${waits() ? '<b class="count" aria-label="There are flasks for a skill">!</b>' : ''}`;
  const cost = c => c.map((n, i) => n ? `<span class="cost1">${Works.icon(8 + i)}${n}</span>` : '').join('') || 'nothing';
  // The small ones share their names, so what they do says more.
  const says = n => n.kind === 'small' ? n.text[0] : n.name, named = id => { const n = web_().find(n => n.id === id); return n.kind === 'small' ? `${n.name} (${n.text[0]})` : n.name; };

  function build() {
    const { nodes: all, themes } = snowman.tree('web');
    box.innerHTML = `<div class="stand"><div class="tabs"><button data-tab="yard">Factory</button><button data-tab="web">Skills</button></div><span id="flasks"></span><button id="goal"></button><span class="gap"></span><button id="treeClear">Take all back</button><button id="treeShut" class="main">Done</button></div>
      <div class="yard"></div><div class="field"><div class="web"><svg viewBox="${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}" aria-hidden="true"></svg></div>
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
      s.className = 'theme'; s.textContent = name; s.style.left = `${key.x / d * (d + 88) + HALF}px`; s.style.top = `${key.y / d * (d + 88) + HALF}px`; s.style.translate = `${key.x / d * 50 - 50}% ${key.y / d * 50 - 50}%`; // away from the middle
      web.append(s);
    }
    $('treeShut').onclick = shut;
    $('treeClear').onclick = () => { save(snowman.tree('clear')); picked = ''; tell(null); draw(); snowman.play('puff'); };
    $('goal').onclick = () => { const g = at.state.goal; tab('web'); if (g) { bring(nodes.get(g)); tell(g); } };
    box.querySelector('.tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) tab(b.dataset.tab); };
    hands();
  }

  const has = id => id === 'start' || at.state.taken.includes(id);
  function draw() {
    const mine = new Set(['start', ...at.state.taken]);
    for (const [id, n] of nodes) {
      const near = !mine.has(id) && n.near.some(x => mine.has(x));
      n.b.classList.toggle('taken', mine.has(id)); n.b.classList.toggle('near', near && enough(n.cost)); n.b.classList.toggle('goal', id === at.state.goal);
      n.b.setAttribute('aria-label', `${n.name}. ${n.text.join('. ')}${mine.has(id) ? '. Learned' : ''}`);
    }
    for (const [l, a, b] of lines) l.setAttribute('class', mine.has(a) && mine.has(b) ? 'taken' : '');
    $('treeClear').disabled = !at.state.taken.length; top();
    box.querySelector('.sum').innerHTML = at.sum.length ? `<h3>What it comes to</h3>${at.sum.map(s => `<p>${s}</p>`).join('')}` : '<h3>Nothing learned yet</h3><p>Skills cost flasks from your factory. Pick one, and the study learns it with all on the way as soon as the flasks are there. Skills work on the run through the year, and you can always give them back for all their flasks.</p>';
  }

  // What stands above both screens: the flasks in the study, and how far it is with the goal.
  function top() {
    const g = at.state.goal, n = g && web_().find(n => n.id === snowman.tree('path', g).way[0]), key = JSON.stringify([at.stock, g, n?.id]); if (top.was === key) return; top.was = key;
    $('flasks').innerHTML = at.stock.map((n, i) => `<span title="${COLORS[i]} flasks">${Works.icon(8 + i)}${n}</span>`).join('');
    const all = n ? n.cost.reduce((a, b) => a + b, 0) : 1, have = n ? n.cost.reduce((a, c, i) => a + Math.min(c, at.stock[i]), 0) : 0;
    $('goal').style.setProperty('--done', have / all); $('goal').innerHTML = n ? `<b>${says(n)}</b>${n.id === g ? '' : `<small>on the way to ${says(nodes.get(g))}</small>`}<span>${n.cost.map((c, i) => c ? `${Works.icon(8 + i)}${Math.min(c, at.stock[i])}/${c}` : '').join(' ')}</span>` : '<b>No goal</b><small>Choose a skill to learn</small>';
  }
  // The factory tells what the study has.
  function flasks(stock) { if (stock.every((n, i) => n === at.stock[i])) return; at.stock = stock; top(); }
  function learned(ids) { save(snowman.tree()); draw(); Works.say(`Learned: ${ids.map(named).join(', ')}`, true); }
  function tab(which) {
    showing = which; box.dataset.tab = which; box.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === which)); $('treeClear').hidden = which !== 'web';
    if (which === 'yard') { tell(null); keep(); Works.show(box.querySelector('.yard')); } else { Works.hide(); save(snowman.tree()); draw(); show(); if (Pad.on) nodes.get(at.state.goal || at.state.taken.at(-1) || 'start').b.focus({ preventScroll: true }); }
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
    const { way, cost: sum } = id && !has(id) ? snowman.tree('path', id) : { way: [], cost: [0, 0, 0] }, on = new Set(way);
    for (const [k, n] of nodes) { n.b.classList.toggle('way', on.has(k)); n.b.classList.toggle('picked', k === id); }
    for (const [l, a, b] of lines) l.classList.toggle('way', on.has(a) && (on.has(b) || has(b)) && step(way, a, b) || on.has(b) && has(a) && step(way, b, a));
    about.hidden = !id; if (!id) return;
    const n = nodes.get(id), mine = has(id), goal = id === at.state.goal, full = !mine && at.state.taken.length + way.length > at.most, now_ = enough(sum), touch = flat();
    const text = id === 'start' ? '' : mine ? `${cost(n.cost)} ${touch ? '' : 'Learned. Click to get its flasks back.'}` : `${cost(sum)}${way.length > 1 ? `<span>for ${way.length} skills on the way</span>` : ''}${full ? `<br>He can only remember ${at.most} skills.` : goal ? '<br>The study is working on this.' : touch ? '' : `<br>Click to ${now_ ? 'learn it' : 'make it the goal'}.`}`;
    about.className = `about ${n.kind}`;
    about.innerHTML = `<em>${KIND[n.kind]}</em><h3>${n.name}</h3>${(n.text.length ? n.text : ['He was built here.']).map(t => `<p>${t}</p>`).join('')}<p class="cost ${mine || now_ ? '' : 'dear'}">${text}</p>${touch && id !== 'start' ? `<button class="main" ${full ? 'disabled' : ''}>${mine ? 'Give it back' : goal ? 'Not now' : now_ ? 'Learn it' : 'Make it the goal'}</button>` : ''}`;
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
    const mine = has(id), r = mine ? snowman.tree('back', id) : snowman.tree('aim', id === at.state.goal ? '' : id);
    if (r?.error) {
      nodes.get(id).b.animate([{ rotate: '0deg' }, { rotate: '7deg' }, { rotate: '-7deg' }, { rotate: '0deg' }], 220);
      const c = about.querySelector('.cost'); if (c && mine) { c.textContent = 'Other skills hang on this one.'; c.classList.add('dear'); } return;
    }
    save(r); snowman.play(mine ? 'puff' : r.learned?.length ? 'learn' : 'lock'); draw(); tell(id);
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
    opener = document.activeElement; ran = !now.paused; if (ran) snowman.pause(true); save(snowman.tree()); box.hidden = false; picked = ''; top.was = ''; tell(null); draw();
    view = { x: 0, y: 0, k: Math.max(least(), 0.62) }; show(); tab(showing);
  }
  function shut() {
    Works.hide(); save(snowman.tree()); box.hidden = true; if (ran) snowman.pause(false); Trip.look(); badge(); Net.skills();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }
  document.addEventListener('click', e => { if (e.target.closest('.treeBtn')) open(); });
  // Before the page and the game hear of it.
  addEventListener('keydown', e => {
    if (box.hidden) return;
    const way = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
    if (showing === 'yard' && Works.key(e)) { e.preventDefault(); return e.stopPropagation(); }
    if (Works.picking && (way || e.key === 'Tab')) return way && (Pad.go($('recipes'), way), e.preventDefault()), e.stopPropagation();
    if (e.key === 'Escape') shut(); else if (showing === 'yard') return e.stopPropagation(); else if (way) Pad.go(box, way); else if (e.key === '+') zoom(1.25); else if (e.key === '-') zoom(0.8); else return e.stopPropagation();
    e.preventDefault(); e.stopPropagation();
  }, true);
  // A road has brought something, and the factory went on working in the meantime. Tells which skills that gave.
  function bring_(last) {
    if (!last?.haul || !Object.values(last.haul).some(Boolean)) return [];
    snowman.factory('bring', JSON.stringify(last.haul), last.ticks | 0); const got = snowman.factory('run', 0).learned; save(snowman.tree()); return got.map(named);
  }
  const haul = h => [h.snow, h.carrot, h.wood, h.chili].map((n, i) => n ? `<span class="cost1">${Works.icon(i)}${n}</span>` : '').join('') + (h.bolts ? `<span class="cost1">${Works.BOLT}${h.bolts}</span>` : '');
  addEventListener('pagehide', () => { if (at) keep(); });
  return { load, open, shut, label, save, keep, tab, flasks, learned, haul, bring: bring_, get goal() { return at?.state.goal || ''; }, get yard() { return !box.hidden && showing === 'yard'; } };
})();
