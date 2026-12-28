// The run through the year: the map with its roads, and what is waiting where they lead. The rules are in trip/trip.go,
// and this only shows them and passes on what is clicked. The map looks like the one in the card game.
const Trip = (() => {
  const LANES = 5, SEASONS = ['Autumn', 'Winter', 'Spring', 'Summer'], RISK = { 1: 'Low risk', 2: 'Medium risk', 3: 'High risk' }, MEDALS = ['No medal', 'Bronze', 'Silver', 'Gold'];
  const box = $('trip'), calm = matchMedia('(prefers-reduced-motion: reduce)'), wait = ms => new Promise(ok => setTimeout(ok, ms));
  let at = null, demo = false, busy = false, turn = 0, fresh = []; // skills that were learned during the last road
  const icon = place => `<img class="spot" src="places/${place}.png" alt="">`, carrots = n => `<span class="coins">${CARROT}<b>${n}</b></span>`, medal = m => `<i class="medal m${m}" title="${MEDALS[m]}"></i>`;

  // Every step goes through here, so that a run can be picked up again after closing the page.
  function ask(what, value) {
    const was = at?.trip.phase, r = snowman.trip(what, value);
    if (r?.error) return r;
    if (r && what === 'arrive' && !Net.on && was === 'road' && r.trip.phase !== 'road') fresh = Tree.bring(r.trip.last);
    if (r && Net.host) { at = r; if (what) Net.tell(r.trip); return r; }
    if (r) { at = r; if (!demo) ['won', 'over'].includes(r.trip.phase) ? store.set('trip', '') : store.set('trip', JSON.stringify(r.trip)); }
    return r;
  }
  const kept = () => { try { return JSON.parse(store.get('trip') || 'null'); } catch { return null; } };

  function start(watch = false) { demo = watch; ask('new'); open(); }
  // Goes on where he left. In the middle of a road means at the start of it.
  function resume() {
    demo = false;
    if (ask('load', store.get('trip') || '')?.error) return start();
    at.trip.phase === 'road' ? go(at.trip.on) : open();
  }
  function open() {
    menu = false; busy = false; $('title').hidden = $('end').hidden = true; box.hidden = false;
    snowman.pause(true); snowman.calm(true); draw();
  }
  // What the host of a run with friends does. A guest only looks on.
  function follow(trip) {
    const r = snowman.trip('view', JSON.stringify(trip)); if (!r || r.error) return;
    at = r; demo = false; open();
  }
  function shut() { turn++; box.hidden = true; box.innerHTML = ''; }
  function go(i) {
    const r = snowman.trip('go', i, Net.host);
    if (r?.error) return open();
    if (Net.host) { at = r; return Net.out(r.trip); }
    ask();
    shut(); menu = false; byBot = demo; hintFor = ''; $('title').hidden = $('end').hidden = true;
    snowman.calm(false); snowman.drive(demo ? 'bot' : 'human'); focusGame();
  }

  function draw() {
    const t = at.trip, mine = ++turn, guest = Net.guest;
    box.className = `screen ${t.phase}${guest ? ' guest' : ''}`;
    box.innerHTML = `<div class="stand">${lives(t)}${carrots(t.purse)}<span title="Time on the road">${clock(t.ticks / 60)}</span>${gear(t)}<span class="gap"></span>${demo && t.phase !== 'won' ? '<b>The AI is choosing</b>' : ''}${Net.on ? `<span class="mini">${Net.names.join(', ')}</span>` : ''}${guest && t.phase !== 'won' ? `<b>${Net.names[0]} is choosing</b>` : ''}${demo ? '' : `<button class="treeBtn">${Tree.label()}</button>`}<button data-do="home">Menu</button></div>`
      + (t.phase === 'path' ? map(HEAD[t.paths[0].place] || 'Choose your road') + `<div class="paths">${t.paths.map(card).join('')}</div>` : t.phase === 'place' ? visit(t) : t.phase === 'won' ? won(t) : '');
    box.scrollTop = 0;
    if (demo) think(mine); else ((t.phase === 'place' && t.free && box.querySelector('.goods button')) || box.querySelector('.main'))?.focus({ preventScroll: true });
  }
  const HEAD = { gate: 'The road to midsummer', boss: 'The sun waits' };
  const lives = t => `<span class="lives" role="img" aria-label="${t.lives} lives">${'<i></i>'.repeat(t.lives)}</span>`;
  const GEAR = { coat: 'Winter coat', eager: 'Field radio', long: 'Bigger crystal', quick: 'Spring magazine', glass: 'Beach sand' };
  const gear = t => Object.keys(GEAR).filter(k => t.gear[k]).map(k => `<span class="mini">${GEAR[k]}</span>`).join('') + (t.gear.extra ? `<span class="mini">+${t.gear.extra} snow</span>` : '');

  // Places stand a little off the grid, always in the same way, so the map looks walked and not drawn with a ruler.
  const stray = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) - 0.5; };
  const spot = (col, lane) => ({ x: ((col + 0.5) / at.trip.map.length) * 100 + stray(col, lane) * 3.4, y: 4 + ((LANES - lane - 0.5) / LANES) * 88 + stray(lane + 9, col) * 6 });
  function map(heading) {
    const t = at.trip, key = (c, l) => `${c}.${l}`, here = t.trail[t.trail.length - 1], choosing = t.phase === 'path';
    const next = new Map((choosing ? t.paths : []).map((p, i) => [key(p.col, p.lane), i])), walked = new Set(t.trail.map(p => key(p.col, p.lane)));
    const all = f => t.map.forEach((column, col) => column.forEach((kind, lane) => kind && f(kind, col, lane)));
    // Everything he can still get to from here.
    const free = new Set([here ? key(here.col, here.lane) : key(0, 2)]);
    all((_, col, lane) => { if (free.has(key(col, lane))) for (const l of at.reach[col][lane] || []) free.add(key(col + 1, l)); });
    let lines = '', nodes = '';
    all((kind, col, lane) => {
      const a = spot(col, lane), k = key(col, lane), i = next.get(k), step = t.trail.findIndex(p => key(p.col, p.lane) === k);
      for (const l of at.reach[col][lane] || []) {
        const b = spot(col + 1, l), to = key(col + 1, l), then = t.trail[step + 1], done = step >= 0 && then && key(then.col, then.lane) === to, road = here && k === key(here.col, here.lane) && next.has(to);
        // The roads that only come later stay faint until you point at what leads to them.
        const bend = stray(col * 7 + lane, l) * 9, m = (a.x + b.x) / 2, d = `M${a.x} ${a.y}C${m} ${a.y + bend} ${m} ${b.y - bend} ${b.x} ${b.y}`;
        if (done) lines += `<path d="${d}" class="done"/>`;
        else if (road) lines += `<path d="${d}" class="bed"/><path d="${d}" class="road" data-risk="${t.paths[next.get(to)].risk}" data-i="${next.get(to)}"/>`;
        else if (free.has(k) && !walked.has(k)) lines += `<path d="${d}" class="later" ${i !== undefined ? `data-after="${i}"` : ''}/>`;
      }
      const p = at.places[kind], state = walked.has(k) ? 'done' : i !== undefined ? 'next' : free.has(k) ? '' : 'shut';
      nodes += `<button class="node ${state} ${kind}" style="left:${a.x}%;top:${a.y}%;z-index:${10 - lane}" data-place="${kind}" ${i !== undefined ? `data-i="${i}" data-risk="${t.paths[i].risk}"` : 'tabindex="-1"'} aria-label="${p.name}. ${p.text}">${icon(kind)}${step >= 0 && t.medals[step] ? medal(t.medals[step]) : ''}</button>`;
    });
    const me = here ? spot(here.col, here.lane) : { x: 1.2, y: 50 };
    return `<div class="map">${heading ? `<div class="legend"><h2>${heading}</h2><p class="caption">${CAPTION}</p></div>` : ''}<div class="chart"><div class="bands" aria-hidden="true">${SEASONS.map(s => `<span>${s}</span>`).join('')}</div><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${nodes}<i class="pawn" style="left:${me.x}%;top:${me.y}%"></i></div></div>`;
  }
  const CAPTION = 'Riskier roads climb to better places. Point at a place to see what it has.';
  const card = (p, i) => `<article data-risk="${p.risk}" data-i="${i}"><div><h3>${p.name}</h3><p class="risk">${RISK[p.risk]}</p><p>${p.text}</p></div>
    <div class="goal">${icon(p.place)}<div><p><b>${at.places[p.place].name}.</b> ${at.places[p.place].text}</p><p class="pay">${carrots(p.pay)}<span>${medal(3)}under ${clock(p.gold / 60)}</span></p></div></div>
    <button class="main" data-do="go" data-n="${i}">Set out</button></article>`;

  function visit(t) {
    const p = t.trail[t.trail.length - 1], kind = t.map[p.col][p.lane], place = at.places[kind], l = t.last;
    return `<div class="panel arrive"><div class="goal big">${icon(kind)}<div><h2>${place.name}</h2><p>${place.text}</p></div></div>
      <div class="result">${medal(l.medal)}<p><b>${clock(l.ticks / 60)}</b> ${l.medal ? MEDALS[l.medal] + ' medal' : 'Too slow for a medal'}</p><p>${carrots(l.carrots)} found</p><p>${carrots(l.pay)} for the road</p>${l.bonus ? `<p>${carrots(l.bonus)} for the medal</p>` : ''}${l.show ? `<p>${carrots(l.show)} for tricks</p>` : ''}${l.extra ? `<p>${carrots(l.extra)} from skills</p>` : ''}</div>${demo || byBot ? '' : `<div class="result"><p>For your factory</p>${Tree.haul(l.haul)}${fresh.length ? `<p><b>Learned: ${fresh.join(', ')}</b></p>` : ''}</div>`}
      ${t.goods.length ? `<div class="goods">${t.goods.map(g => `<button data-do="take" data-id="${g.id}" ${t.free || g.price <= t.purse ? '' : 'disabled'}><b>${g.name}</b><span>${g.text}</span>${t.free ? '<em>Take it</em>' : carrots(g.price)}</button>`).join('')}</div>` : ''}
      <button class="main" data-do="leave">To the map</button></div>`;
  }
  function won(t) {
    const seconds = t.ticks / 60, best = +store.get('run-best') || 0, mine = t.hand && !demo, better = mine && (!best || seconds < best);
    if (better) store.set('run-best', seconds);
    return `<div class="panel"><h2>${demo ? 'The AI outlasted the summer' : 'You outlasted the summer'}</h2><p>The whole year in <b>${clock(seconds)}</b>, with ${t.kills} foes beaten and ${t.streak} of them in a row.${t.combo ? ` The best combo was worth ${t.combo.toLocaleString('en')} points.` : ''}${demo ? '' : learned(t)}${better ? best ? ` ${clock(best - seconds)} faster than your best!` : ' That is the time to beat.' : best ? ` Your best is ${clock(best)}.` : ''}${Net.on ? ' All of you made it.' : !mine && !demo ? ' The AI helped, so it does not count as a best time.' : ''}</p>
      <div class="row">${t.medals.map(medal).join('')}</div></div>${map('')}<div class="row"><button class="main" data-do="new">Another year</button><button data-do="home">Menu</button></div>`;
  }

  const learned = t => { const h = t.last.haul, all = [[h?.snow, 'snow'], [h?.carrot, 'carrots'], [h?.wood, 'wood'], [h?.chili, 'chilis'], [h?.bolts, 'bolts']].filter(x => x[0]).map(x => x.join(' ')); return byBot || !all.length ? '' : ` It brought your factory ${all.length > 1 ? all.slice(0, -1).join(', ') + ' and ' : ''}${all.at(-1)}.${fresh.length ? ` The study has learned ${fresh.join(', ')}.` : ''}`; };

  function light(i) {
    box.querySelectorAll('.lit').forEach(x => x.classList.remove('lit'));
    if (i !== undefined) box.querySelectorAll(`[data-i="${i}"], [data-after="${i}"]`).forEach(x => x.classList.add('lit'));
  }
  // He walks the road on the map first.
  async function travel(i) {
    if (busy) return;
    busy = true; light(i); snowman.play('jump');
    const p = at.trip.paths[i], pawn = box.querySelector('.pawn'), to = spot(p.col, p.lane);
    if (!calm.matches) await pawn.animate([{ left: pawn.style.left, top: pawn.style.top }, { left: `${to.x}%`, top: `${to.y}%` }], { duration: 750, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => {});
    busy = false;
    if (!box.hidden) go(i);
  }
  // The AI has no taste. It takes any road, and the first thing it can pay for.
  async function think(mine) {
    const t = at.trip; await wait(t.phase === 'won' ? 9000 : 2600);
    if (mine !== turn || !demo || box.hidden) return;
    if (t.phase === 'path') return travel(Math.floor(Math.random() * t.paths.length));
    if (t.phase === 'won') return start(true);
    const g = t.goods.find(g => t.free || g.price <= t.purse);
    if (g) { ask('take', g.id); snowman.play('carrot'); } else ask('leave');
    draw();
  }
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-do]'), node = e.target.closest('.node.next'), what = b?.dataset.do;
    if (Net.guest && what !== 'home') return;
    if (node) return travel(+node.dataset.i);
    if (!what || busy) return;
    if (what === 'home') return home();
    if (what === 'new') return start(demo);
    if (what === 'go') return travel(+b.dataset.n);
    if (what === 'take') { if (!ask('take', b.dataset.id)?.error) snowman.play('carrot'); } else ask('leave');
    draw();
  });
  for (const type of ['pointerover', 'focusin']) box.addEventListener(type, e => {
    if (at?.trip.phase !== 'path' || busy) return;
    const node = e.target.closest('.node'), on = e.target.closest('[data-i]'), caption = box.querySelector('.caption');
    light(on?.dataset.i);
    if (caption) caption.innerHTML = node ? `<b>${at.places[node.dataset.place].name}.</b> ${at.places[node.dataset.place].text}` : CAPTION;
  });

  return {
    start, resume, shut, kept, follow,
    get now() { return at?.trip; },
    learned, got(names) { fresh = names; },
    // After the skill tree, which may have changed his lives.
    look() { if (!box.hidden && !busy) { ask(); draw(); } },
    home() { if (Net.guest) return Net.arrived(); ask('arrive'); snowman.play(fresh.length && !demo ? 'level' : 'medal'); open(); },
    // He melted for the last time. Tells how far he got.
    over() { if (Net.guest) return Net.news?.phase === 'over' ? Net.news : null; ask('arrive'); return at.trip; },
    get demo() { return demo; },
  };
})();
