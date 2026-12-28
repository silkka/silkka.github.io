// Draws the state from game.js and animates between states.
{
  const G = self.Game, A = self.Art, { Fx, Sound } = self;
  const $ = id => document.getElementById(id);
  const SAVE = 'dungeon-card-run-3';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const board = $('board'), layer = $('layer'), fxl = $('fxl'), screen = $('screen');
  const slots = $('room').children;
  // The room has a place per card: four, or more after a cold snap.
  function setPlaces(n) {
    while (slots.length < n) $('room').insertAdjacentHTML('beforeend', '<div class="slot"></div>');
    while (slots.length > n) $('room').lastElementChild.remove();
    $('room').style.setProperty('--n', n);
    $('room').style.setProperty('--half', Math.ceil(n / 2));
  }
  const cardWidth = () => $('ruler').offsetWidth; // a card at scale 1
  const pool = new Map(); // card id -> element on the table
  const born = new Map(); // card id -> box, for cards that appear in the room instead of coming off the pile
  let s, busy = false, resized = false;
  let queue = [], open = false; // cards tapped while another one is played, and whether more can join them
  let undo = []; // earlier states during one shop visit
  let log = []; // the events of every move in this run

  // ---------- small helpers ----------
  const wait = ms => new Promise(r => setTimeout(r, calm.matches ? Math.min(ms, 60) : ms));
  // Resolves on a timer too, so a hidden tab can never leave the game stuck.
  const anim = (el, frames, duration, more = {}) => {
    const ms = calm.matches ? 1 : duration;
    const a = el.animate(frames, { easing: 'cubic-bezier(.2,.8,.25,1)', ...more, duration: ms, delay: calm.matches ? 0 : more.delay || 0 });
    return Promise.race([a.finished.catch(() => {}), wait(ms + (more.delay || 0) + 80)]);
  };
  const box = el => {
    const b = board.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height, cx: r.left - b.left + r.width / 2, cy: r.top - b.top + r.height / 2 };
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const find = (events, type) => events.find(e => e.type === type);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const carrots = n => plural(n, 'carrot');
  const backArt = '';

  // ---------- cards ----------
  function cardEl(card, { up = false, live = false, tag = '', label = '' } = {}) {
    const el = document.createElement('div');
    el.className = 'card' + (up ? ' up' : '') + (live ? ' live' : '');
    el.dataset.suit = card.suit;
    if (card.spell) el.dataset.spell = card.spell;
    if (card.power) el.dataset.power = card.power;
    if (card.trait) el.dataset.trait = card.trait;
    if (card.boss) el.dataset.boss = '';
    el.style.setProperty('--delay', `-${(card.id * 0.73) % 4}s`);
    el.innerHTML = `<div class="tilt"><div class="flip"><div class="back">${backArt}</div><div class="front">
      <div class="window"></div>${A.picture(card)}
      <div class="top">${'MT'.includes(card.suit) ? `<b class="word">${A.name(card)}</b>` : `<b>${A.rank(card.v)}</b>`}${A.pip(card.suit)}</div>
      <div class="over"><i class="chop">Also hit</i>${card.power || card.trait || card.guest ? `<b class="ribbon">${card.guest ? 'Only here' : A.name(card)}</b>` : ''}</div><div class="tag">${tag}</div><div class="foil"></div><div class="shine"></div></div></div></div><button class="hit"></button>`;
    el.querySelector('.hit').setAttribute('aria-label', label || title(card));
    el.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--ry', `${(x - 0.5) * 22}deg`);
      el.style.setProperty('--rx', `${(0.5 - y) * 18}deg`);
      el.style.setProperty('--tx', (x - 0.5).toFixed(3));
      el.style.setProperty('--ty', (y - 0.5).toFixed(3));
      el.style.setProperty('--mx', `${x * 100}%`);
      el.style.setProperty('--my', `${y * 100}%`);
    });
    el.addEventListener('pointerleave', () => { for (const k of ['--rx', '--ry']) el.style.setProperty(k, '0deg'); for (const k of ['--tx', '--ty']) el.style.setProperty(k, 0); });
    el.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch' && el.classList.contains('live')) Sound.play('hover'); });
    return el;
  }
  const title = card => ('MT'.includes(card.suit) ? A.name(card) : `${A.name(card)}, ${A.rank(card.v)} of ${A.suit(card.suit)}${card.guest ? ', only in this stage' : ''}`);

  // What a card does beyond its suit, or ''.
  const about = card => (G.SPELLS[card.spell] || G.POWERS[card.power] || G.TRAITS[card.trait] || { text: '' }).text;

  function put(el, x, y, scale, z) {
    el.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    el.style.zIndex = z;
  }

  // What facing this card would do, shown at the bottom of the card.
  function outcome(card, { state, events }) {
    const lost = find(events, 'hurt')?.amount || 0, overdose = !!find(events, 'overdosed'), coins = find(events, 'coins');
    if (card.suit === 'D') return ['Equip', ''];
    if (card.suit === 'T') return ['Open', 'good'];
    if (card.spell === 'whet') return [state.weapon ? `Weapon to ${A.rank(G.power(state.weapon))}` : 'No weapon', state.weapon ? 'good' : ''];
    if (card.spell === 'freeze') { const { card: x } = find(events, 'chilled'); return [x ? `Freeze the ${A.rank(x.v)}` : 'No enemy', x ? 'good' : '']; }
    if (card.spell === 'fort') return [`Block ${state.fort}`, 'good'];
    if (card.suit === 'M') return [{ fireball: 'Clear the day', nova: `Deal ${Math.min(s.draw.length, G.CONFIG.novaCards)} more`, teleport: `Skip ${Math.min(s.draw.length, G.CONFIG.teleportCards)} cards` }[card.spell], ''];
    if (state.hp <= 0) return ['Meltdown', 'dead'];
    if (overdose) return [lost ? `Brain freeze −${lost}` : 'Fort takes it', lost ? 'bad' : 'good'];
    if (card.suit === 'H') {
      const healed = find(events, 'healed');
      return healed ? [`Refreeze ${healed.amount}`, 'good'] : find(events, 'wasted').why === 'second' ? ['No effect', 'bad'] : ['Fully frozen', ''];
    }
    const fort = find(events, 'sheltered');
    const hurt = lost ? `Melt ${lost}` : fort ? `Fort takes ${fort.amount}` : 'No damage';
    if (coins) return [`${hurt}, find ${coins.range.join(' to ')} carrots`, 'bad', `${hurt} <span>${A.carrot}${coins.range.join('–')}</span>`];
    return [hurt, lost ? 'bad' : 'good'];
  }

  // Moves every card to where the state says it is. New cards come off the draw pile: returns how many.
  function sync(jump) {
    const want = new Map();
    setPlaces(s.room.length);
    hud(); // first, because its words and the season can move the places on the table
    s.room.forEach((card, i) => { if (card) { const b = box(slots[i]); want.set(card.id, { card, x: b.x, y: b.y, w: b.w, z: 5, live: true }); } });
    if (s.weapon) {
      const b = box($('weapon')), arms = box($('weapon').parentElement), kills = s.weapon.slain;
      want.set(s.weapon.card.id, { card: s.weapon.card, x: b.x, y: b.y, w: b.w, z: 5 });
      const start = b.w * 0.5, step = Math.min(b.w * 0.3, (arms.w - b.w - start) / Math.max(1, kills.length - 1));
      kills.forEach((card, i) => want.set(card.id, { card, x: b.x + start + step * i, y: b.y + 6, w: b.w, z: 6 + i, kill: true }));
    }
    const p = box($('pile')), size = cardWidth();
    // The weathervane turns the top of the deck face up.
    const top = s.draw[s.draw.length - 1];
    if (top && s.weapon && s.weapon.card.power === 'scry') want.set(top.id, { card: top, x: p.x + 6, y: p.y - 6, w: p.w, z: 2, peek: true });
    for (const [id, el] of pool) if (!want.has(id)) {
      pool.delete(id);
      if (el.classList.contains('peek')) { el.classList.remove('up'); setTimeout(() => el.remove(), 400); } else drop(el);
    }
    // Without a mouse there is nothing to point with, so the snow plough's usual second target stays marked.
    const monsters = s.room.filter(c => c && c.suit === 'S').sort((a, b) => a.v - b.v);
    const weakest = s.weapon && s.weapon.card.power === 'cleaver' && monsters.length > 1 ? monsters[0] : null;
    let n = 0;
    for (const [id, t] of want) {
      let el = pool.get(id), delay = 0;
      if (!el) {
        el = cardEl(t.card);
        el.querySelector('.hit').onclick = () => pick(id);
        // Pointing at a monster marks the one a snow plough would hit with the same push.
        const mark = on => { layer.querySelectorAll('.target').forEach(x => x.classList.remove('target')); if (on && !busy) pool.get(el.cleaves)?.classList.add('target'); };
        el.addEventListener('pointerenter', () => mark(true));
        el.addEventListener('pointerleave', () => mark(false));
        el.addEventListener('focusin', () => mark(true));
        el.addEventListener('focusout', () => mark(false));
        pool.set(id, el);
        layer.append(el);
        el.style.transition = 'none';
        const from = born.get(id) || p;
        put(el, from.x, from.y, from.w / size, 10);
        el.offsetWidth; // start from there
        delay = jump || born.delete(id) ? 0 : n++ * 90;
      }
      el.style.transition = jump ? 'none' : '';
      el.classList.toggle('live', !!t.live);
      el.classList.toggle('kills', !!t.kill);
      el.classList.toggle('peek', !!t.peek);
      const armed = !!s.weapon && id === s.weapon.card.id;
      el.classList.toggle('armed', armed);
      el.classList.toggle('charged', armed && G.canSacrifice(s));
      // The number on the held weapon is its power now, so it drops as the weapon wears down.
      const now = armed ? G.power(s.weapon) : t.card.v, worn = armed && now < t.card.v, rank = el.querySelector('.top b');
      el.classList.toggle('worn', worn);
      // Cards that you leave behind can grow.
      if (!'MT'.includes(t.card.suit) && rank.textContent !== A.rank(now)) {
        rank.textContent = A.rank(now);
        if (!jump) anim(rank, [{ transform: 'none' }, { transform: 'scale(1.7) rotate(-10deg)', offset: 0.3 }, { transform: 'none' }], 500);
      }
      if (armed) el.style.setProperty('--heat', Math.min(s.weapon.slain.length, G.CONFIG.sacrificeKills));
      const fresh = !el.classList.contains('up') && !jump;
      const go = () => { if (pool.get(id) !== el) return; if (fresh) { Sound.play('deal'); if (t.card.boss) Sound.play('sun'); } put(el, t.x, t.y, t.w / size, t.z); el.classList.add('up'); };
      delay ? setTimeout(go, calm.matches ? 0 : delay) : go();
      const seen = t.live ? G.foresee(s, t.card) : null;
      const cleaved = seen && seen.events.find(e => e.cleaved);
      el.cleaves = cleaved ? cleaved.card.id : null;
      el.classList.remove('target');
      el.classList.toggle('weakest', !!t.live && t.card === weakest);
      const [text, kind, html] = seen ? outcome(t.card, seen) : ['', ''];
      const tag = el.querySelector('.tag');
      if (html) tag.innerHTML = html; else tag.textContent = text;
      tag.className = 'tag ' + kind;
      tag.hidden = !t.live;
      const snaps = !!seen && !!find(seen.events, 'broke');
      el.querySelector('.crack')?.remove();
      if (snaps) el.querySelector('.over').insertAdjacentHTML('beforeend', A.crack);
      el.querySelector('.hit').setAttribute('aria-label', `${title(t.card)}. ${text}${snaps ? ', breaks your weapon' : ''}${cleaved ? `, also hits ${title(cleaved.card)}` : ''}${about(t.card) ? `. ${about(t.card)}` : ''}`);
      el.querySelector('.hit').title = about(t.card);
    }
    holds();
    return n;
  }
  // Waits until that many new cards have landed. Before that, a tap could hit one on its way to another place.
  // It looks at the cards and not only the clock, as a slow phone draws them late, but it never waits for long.
  async function landing(n) {
    await wait(Math.max(120, n * 90));
    // After a resize they are on their way to the old places, and `free` puts them right.
    for (const from = performance.now(); performance.now() - from < (resized ? 300 : 3000) && s.room.some(flying);) await wait(30);
  }
  const flying = (card, i) => {
    const el = card && pool.get(card.id);
    if (!el) return false;
    const a = box(el), b = box(slots[i]);
    return Math.hypot(a.x - b.x, a.y - b.y) > b.w * 0.1;
  };

  // How a used card goes: hot things burn up, treats melt, spells go up in sparks and the rest falls.
  function drop(el) {
    el.classList.remove('live');
    el.style.zIndex = 30;
    const T = el.style.transform, turn = rnd(-40, 40), { suit } = el.dataset, b = box(el);
    const gone = p => p.then(() => el.remove());
    if (calm.matches || el.classList.contains('kills') || suit === 'D') return gone(anim(el, [{ transform: T, opacity: 1 }, { transform: `${T} translate(${turn}px, 60%) rotate(${turn / 2}deg)`, opacity: 0 }], 420, { easing: 'ease-in', fill: 'forwards' }));
    if ('SC'.includes(suit)) {
      el.classList.add('burning');
      el.insertAdjacentHTML('beforeend', '<i class="singe"></i>');
      Sound.play('burn');
      for (let i = 0; i < 6; i++) setTimeout(() => bits(b.cx + rnd(-b.w, b.w) * 0.4, b.cy + rnd(-b.h, b.h) * 0.4, COLOURS.S, 5, 60), i * 90);
      return gone(anim(el, [{ '--burn': 0, opacity: 1 }, { '--burn': 0.92, opacity: 1, offset: 0.92 }, { '--burn': 1, opacity: 0 }], 680, { easing: 'cubic-bezier(.4,0,.8,.7)', fill: 'forwards' }));
    }
    if (suit === 'H') {
      for (let i = 0; i < 4; i++) setTimeout(() => bits(b.cx + rnd(-b.w, b.w) * 0.35, b.y + b.h * 0.95, COLOURS.H, 4, 50), i * 80);
      return gone(anim(el, [{ transform: T, opacity: 1, filter: 'none' }, { transform: `${T} translateY(38%) scale(1.06, .62)`, opacity: 0.9, filter: 'blur(1px)', offset: 0.6 }, { transform: `${T} translate(-6%, 92%) scale(1.18, .08)`, opacity: 0, filter: 'blur(5px)' }], 560, { easing: 'ease-in', fill: 'forwards' }));
    }
    bits(b.cx, b.cy, COLOURS.star, 18, 130);
    return gone(anim(el, [{ transform: T, opacity: 1, filter: 'brightness(1)' }, { transform: `${T} translateY(-8%) scale(1.08)`, opacity: 0, filter: 'brightness(3)' }], 380, { fill: 'forwards' }));
  }

  // ---------- the snowman ----------
  const hero = q => $('hero').querySelector(q);
  // Puts the weapon you hold in his hand.
  function holds() {
    const card = s.weapon && s.weapon.card, key = card ? String(card.id) : '';
    if (hero('.h-held').dataset.id === key) return;
    hero('.h-held').dataset.id = key;
    hero('.h-held').innerHTML = card ? A.picture(card) : '';
    if (card) anim(hero('.h-held'), [{ transform: 'scale(.2) rotate(-90deg)' }, { transform: 'scale(1.15) rotate(8deg)', offset: 0.6 }, { transform: 'none' }], 420);
  }
  // Short moves, on top of the breathing in the style sheet.
  const ACT = {
    swing: () => { anim(hero('.h-arm'), [{ transform: 'none' }, { transform: 'rotate(-62deg)', offset: 0.3 }, { transform: 'rotate(52deg) translateX(6%)', offset: 0.55 }, { transform: 'none' }], 480); anim(hero('.h-sway'), [{ transform: 'none' }, { transform: 'translateX(-4%) rotate(-7deg)', offset: 0.3 }, { transform: 'translate(9%, -3%) rotate(9deg)', offset: 0.55 }, { transform: 'none' }], 480); },
    ouch: k => { anim(hero('.h-sway'), [{ transform: 'none', filter: 'none' }, { transform: `translateX(-${6 + k}%) rotate(-${6 + k}deg) scale(1.08, .9)`, filter: 'sepia(1) saturate(5) hue-rotate(-30deg)', offset: 0.25 }, { transform: 'translateX(4%) rotate(4deg)', filter: 'none', offset: 0.6 }, { transform: 'none' }], 520); anim(hero('.h-eye'), [{ transform: 'scaleY(.15)' }, { transform: 'scaleY(.15)', offset: 0.7 }, { transform: 'none' }], 520); },
    grow: () => anim(hero('.h-sway'), [{ transform: 'none' }, { transform: 'scale(1.1, .88)', offset: 0.25 }, { transform: 'scale(.93, 1.14) translateY(-2%)', offset: 0.55 }, { transform: 'none' }], 620),
    chill: () => { anim(hero('.h-head'), [0, -7, 7, -8, 8, -5, 5, 0].map(a => ({ transform: `rotate(${a}deg)` })), 620, { easing: 'linear' }); anim(hero('.h-sway'), [{ filter: 'none' }, { filter: 'hue-rotate(-20deg) saturate(3) brightness(.85)', offset: 0.3 }, { filter: 'none' }], 1100); },
    cheer: () => anim(hero('.h-sway'), [[0, 1], [-14, 1.05], [0, 0.93], [-9, 1.03], [0, 1]].map(([y, k]) => ({ transform: `translateY(${y}%) scaleY(${k})` })), 760, { easing: 'ease-in-out' }),
    duck: () => anim(hero('.h-sway'), [{ transform: 'none' }, { transform: 'translateY(6%) scale(1.12, .6)', offset: 0.3 }, { transform: 'translateY(6%) scale(1.12, .6)', offset: 0.7 }, { transform: 'none' }], 800),
  };
  const act = (name, x) => { ACT[name](x); };
  const body = () => { const b = box($('hero')); return { ...b, cy: b.y + b.h * 0.45 }; }; // where things fly to and from

  // ---------- numbers and hints ----------
  const RUN_WHY = {
    locked: 'You have already hidden twice in this stage.', twice: 'You hid yesterday, so you must face today.',
    entered: '', last: '',
  };
  // The dungeon on show: after a win, the one you just cleared.
  const stage = () => (s.phase === 'loot' ? s.dungeon - 1 : s.dungeon);
  // Dresses the page for the season, and announces a new one. The colours are in the style sheet.
  function dress() {
    const { id, name } = G.seasonAt(stage()), old = document.body.dataset.season;
    document.body.dataset.stage = stage();
    document.body.dataset.phase = s.phase;
    const boss = s.phase === 'room' && s.room.some(c => c && c.boss), dusk = s.phase === 'won';
    document.body.dataset.boss = boss ? 'here' : stage() === G.SEASONS.length * 2 && !dusk ? 'near' : '';
    self.Scene.show(dusk ? 'dusk' : id, dusk ? 'won' : stage());
    Fx.season(id, boss);
    Sound.place(boss ? 'boss' : id);
    if (old === id) return;
    document.body.dataset.season = id;
    if (!old || s.phase === 'intro') return;
    Sound.play('turn');
    const sign = document.createElement('div');
    sign.className = 'turned';
    sign.textContent = `${name} is here`;
    document.body.append(sign);
    anim(sign, [{ transform: 'translateY(30px) scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1, offset: 0.75 }, { transform: 'translateY(-30px)', opacity: 0 }], 2000).then(() => sign.remove());
  }
  function hud() {
    dress();
    $('where').innerHTML = `${G.timeAt(stage())} <i>${stage()}/${s.map.length}</i>`;
    $('fx').textContent = s.where && ['room', 'lost', 'over'].includes(s.phase) ? `${G.nameAt(s.where, s.dungeon)}: ${G.DUNGEONS[s.where].text}` : '';
    if (s.phase === 'room' && s.pulls.length) $('fx').insertAdjacentHTML('beforeend', ` <b class="claim">${A.pip('M')} Win to ${s.pulls.length === 1 ? 'dig up a special weapon' : `choose 1 of ${s.pulls.length} special weapons`}</b>`);
    const left = G.CONFIG.lossesPerRun - s.losses;
    $('losses').innerHTML = Array.from({ length: G.CONFIG.lossesPerRun }, (_, i) => A.snowball(i < left)).join('');
    $('losses').title = `${plural(left, 'snowball')} left. Each loss melts one.`;
    $('losses').setAttribute('role', 'img');
    $('losses').setAttribute('aria-label', $('losses').title);
    $('deckN').textContent = s.deck.length;
    $('gold').innerHTML = `${A.carrot}<b>${s.gold}</b>`;
    $('gold').setAttribute('aria-label', carrots(s.gold));
    hudHealth();
    hudFort();
    const pile = $('pile'), n = Math.min(4, Math.ceil(s.draw.length / 12));
    pile.classList.toggle('has', n > 0);
    pile.querySelectorAll('.back').forEach(b => b.remove());
    pile.insertAdjacentHTML('afterbegin', Array.from({ length: n }, (_, i) => `<div class="back" style="--i:${i}">${backArt}</div>`).join(''));
    $('left').textContent = s.draw.length || 'Empty';
    const why = G.runBlocked(s), todo = s.need - s.faced;
    $('run').disabled = !!why;
    const runs = G.runsLeft(s);
    $('run').textContent = runs < Infinity && s.phase === 'room' ? `Hide (${runs} left)` : 'Hide';
    const ready = G.canSacrifice(s), kills = s.weapon ? s.weapon.slain.length : 0;
    $('sacrifice').disabled = !ready;
    $('sacrifice').textContent = ready ? 'Bury weapon' : `Bury ${kills}/${G.CONFIG.sacrificeKills}`;
    $('sacrifice').title = `Bury a weapon with ${G.CONFIG.sacrificeKills} kills in the snow. Win the stage to dig up a special one.`;
    $('hint').textContent = (why && RUN_WHY[why] && !s.faced ? RUN_WHY[why] : `Face ${todo} more ${todo === 1 ? 'card' : 'cards'}.`) + note(ready);
    $('logBtn').textContent = lastMove();
    $('logBtn').setAttribute('aria-label', `Open the log. ${lastMove()}`);
  }
  // The latest move in this dungeon, in words.
  function lastMove() {
    const lines = self.Log.tell(log).pop()?.lines || [];
    return lines[lines.length - 1] || 'Your moves show up here.';
  }
  // The one thing most worth knowing right now, after how many cards are left to face.
  function note(ready) {
    const { suit, n } = s.streak, w = s.weapon;
    if (suit === 'H' && n >= G.CONFIG.overdose - 1) return ' Another treat now is a brain freeze.';
    if (s.room.some(c => c && c.boss)) return ' The sun cannot be left behind.';
    if (!s.draw.length && s.room.filter(Boolean).length - (s.need - s.faced) === 1) return ' This is the last day, so one card is left behind.';
    if (ready) return ' Bury your weapon, then win to dig up a special one.';
    if (suit === 'C') return ' Another hazard now also turns up carrots.';
    const odd = s.room.find(c => c && c.trait);
    if (odd) return ` ${A.name(odd)}: ${about(odd)}`;
    if (w && w.card.power === 'blood' && w.used) return ` Everfrost now breaks on enemies above ${A.rank(G.power(w))}.`;
    if (w && w.card.power && !w.slain.length) return ` ${A.name(w.card)}: ${G.POWERS[w.card.power].text}`;
    return w && G.power(w) < 14 ? ` Your weapon breaks on enemies above ${A.rank(G.power(w))}.` : '';
  }

  // ---------- effects ----------
  // Loose matter. Every set in COLOURS says what it is made of; a plain list of colours is embers.
  function bits(x, y, matter, count, spread = 90) {
    const b = board.getBoundingClientRect(), parts = matter.of || [['ember', matter, 1]];
    for (const [kind, colours, share] of parts) Fx.burst(kind, x + b.left, y + b.top, colours, Math.ceil(count * share), spread);
  }
  function float(x, y, text, colour, k = 1) {
    const f = document.createElement('div');
    f.className = 'float';
    f.textContent = text;
    f.style.cssText = `left:${x}px;top:${y}px;color:${colour}`;
    fxl.append(f);
    anim(f, [{ transform: 'translate(-50%,-20%) scale(.4)', opacity: 0 }, { transform: `translate(-50%,-60%) scale(${1.25 * k})`, opacity: 1, offset: 0.25 }, { transform: `translate(-50%,-80%) scale(${k})`, opacity: 1, offset: 0.7 }, { transform: `translate(-50%,-150%) scale(${k})`, opacity: 0 }], 950).then(() => f.remove());
  }
  function shake(d, hurt = true) {
    const k = Math.min(12, 2 + d);
    anim(board, [0, -k, k, -k * 0.6, k * 0.4, 0].map(x => ({ transform: `translate(${x}px, ${Math.abs(x) / 3}px)` })), 320, { easing: 'linear' });
    if (hurt) anim($('hurt'), [{ opacity: Math.min(0.9, 0.25 + d / 16) }, { opacity: 0 }], 500);
  }
  const COLOURS = {
    S: { of: [['ember', ['#ff8a2a', '#ffc531', '#ff5a26'], 1.6], ['spark', ['#ffe9b0', '#ffb04a'], 1.2], ['steam', ['#6a5a78'], 0.3]] },
    C: { of: [['steam', ['#e8fff4', '#cfe8de'], 0.9], ['ember', ['#ffc531', '#ff8a2a'], 0.8]] },
    D: { of: [['spark', ['#ffffff', '#bfe9ff'], 1.4], ['shard', ['#dfeaf3', '#9fb6ca', '#c6d6e3'], 0.9]] },
    H: { of: [['drip', ['#ff8fa8', '#ffd0c0', '#fff4e4'], 1.4]] },
    snow: { of: [['powder', ['#ffffff', '#dff0ff'], 1.8], ['shard', ['#ffffff', '#cfe4f6'], 0.4]] },
    ice: { of: [['shard', ['#dff6ff', '#8fd8f8', '#b9ecff'], 1.2], ['powder', ['#ffffff'], 0.8]] },
    gold: { of: [['star', ['#ffd35c', '#ffb02e', '#fff0b0'], 1.4]] },
    star: { of: [['star', ['#8ff0ff', '#c9b0ff', '#ffffff'], 1.2]] },
    warp: { of: [['powder', ['#ffffff'], 1.5], ['star', ['#ffd96b', '#ffffff'], 0.8]] },
    frost: { of: [['shard', ['#c8f8ff', '#5cc8f0'], 1], ['star', ['#8ff0ff', '#ffffff'], 0.8]] },
  };

  const add = (cls, css, html = '') => {
    const e = document.createElement('i');
    e.className = cls;
    e.style.cssText = css;
    e.innerHTML = html;
    fxl.append(e);
    return e;
  };
  function ring(x, y, colour, size, ms = 600) {
    const e = add('ring', `left:${x}px;top:${y}px;border-color:${colour}`);
    anim(e, [{ transform: 'translate(-50%,-50%) scale(0)', opacity: 1 }, { transform: `translate(-50%,-50%) scale(${size / 100})`, opacity: 0 }], ms).then(() => e.remove());
  }

  // The last card of the dungeon turns its back as you walk out.
  async function leave(el) {
    if (!el) return;
    const b = box(el);
    el.classList.remove('live', 'up');
    float(b.cx, b.cy, 'Left behind', '#c9f0ff');
    ring(b.cx, b.cy, '#c9f0ff', b.w * 1.8);
    await wait(650);
  }

  // Two halves of the weapon fly apart, and its kills fall with it.
  function shatter(id) {
    const el = pool.get(id), b = box(el);
    pool.delete(id);
    const T = el.style.transform;
    for (const [clip, dx, rot] of [['polygon(0 0, 62% 0, 38% 45%, 60% 60%, 34% 100%, 0 100%)', -46, -24], ['polygon(62% 0, 100% 0, 100% 100%, 34% 100%, 60% 60%, 38% 45%)', 46, 22]]) {
      const half = el.cloneNode(true);
      half.style.zIndex = 35;
      layer.append(half);
      half.style.transition = 'none';
      anim(half, [{ clipPath: clip, transform: T, opacity: 1 }, { clipPath: clip, transform: `${T} translate(${dx * 0.5}px, -26px) rotate(${rot / 3}deg)`, opacity: 1, offset: 0.35 }, { clipPath: clip, transform: `${T} translate(${dx}px, 90px) rotate(${rot}deg)`, opacity: 0 }], 700, { easing: 'ease-in', fill: 'forwards' }).then(() => half.remove());
    }
    el.remove();
    bits(b.cx, b.cy, COLOURS.D, 18, 120);
  }

  // A card goes under the snow from the bottom up.
  async function bury(el, colours = COLOURS.snow) {
    const b = box(el);
    Sound.play('crunch');
    el.classList.remove('live');
    for (let i = 0; i < 3; i++) setTimeout(() => bits(b.cx + rnd(-b.w, b.w) / 4, b.y + b.h * (0.85 - i * 0.3), colours, 7, 80), i * 110);
    await anim(el, [{ clipPath: 'inset(-10% -10% 0 -10%)' }, { clipPath: 'inset(-10% -10% 100% -10%)' }], 420, { easing: 'ease-in', fill: 'forwards' });
    el.remove();
  }

  // Every kill on the same weapon hits harder than the last.
  const COMBO = { 2: 'Double kill', 3: 'Triple kill', 4: 'Quad kill' };
  function combo(n) {
    const el = s.weapon && pool.get(s.weapon.card.id);
    if (!el) return;
    const b = box(el), full = n >= G.CONFIG.sacrificeKills;
    Sound.play(full ? 'charge' : 'combo', n);
    act('cheer');
    float(b.cx + b.w * 0.35, b.y + b.h * 0.2, COMBO[n] || `Rampage ×${n}`, full ? '#8ff0ff' : '#fff', Math.min(1.5, 0.75 + n * 0.12));
    bits(b.cx, b.cy, full ? COLOURS.frost : COLOURS.D, 6 + n * 6, 60 + n * 25);
    ring(b.cx, b.cy, full ? '#8ff0ff' : '#fff', b.w * (1.2 + n * 0.35));
    if (full) setTimeout(() => ring(b.cx, b.cy, '#3aa9de', b.w * (1.6 + n * 0.35), 750), 120);
    shake(n, false);
    anim(el.querySelector('.tilt'), [{ transform: 'none' }, { transform: `scale(${1 + n * 0.05}) rotate(-${3 + n}deg)`, offset: 0.3 }, { transform: 'none' }], 420);
  }

  // Carrots hop from a place on the table up to the purse.
  async function coins(b, n) {
    const to = box($('gold')), old = s.gold - n;
    float(b.cx, b.cy, `+${carrots(n)}`, '#ffb35c');
    if (!calm.matches) await Promise.all(Array.from({ length: n }, async (_, i) => {
      const e = add('loose', `left:${b.cx - 13}px;top:${b.cy - 13}px`, A.carrot), x = rnd(-60, 60);
      await anim(e, [{ transform: 'scale(.3)' }, { transform: `translate(${x}px, ${rnd(-90, -50)}px) scale(1.2)`, offset: 0.35, easing: 'ease-in' }, { transform: `translate(${to.cx - b.cx}px, ${to.cy - b.cy}px) scale(.7)` }], 640, { delay: i * 80, fill: 'backwards' });
      e.remove();
      Sound.play('coin');
      $('gold').lastChild.textContent = old + i + 1;
      anim($('gold'), [{ transform: 'scale(1.25)' }, { transform: 'none' }], 200);
    }));
    $('gold').lastChild.textContent = s.gold;
  }

  const hearts = n => { const me = body(); shake(n); act('ouch', Math.min(n, 12)); float(me.cx, me.y + me.h * 0.1, `−${n}`, '#ff8a7a', 1 + Math.min(n, 14) / 22); bits(me.cx, me.cy, COLOURS.snow, 6 + n * 2, 70 + n * 7); bits(me.cx, me.cy, { of: [['drip', ['#9fdcf7', '#dff5ff'], 1]] }, 4 + n, 80); };

  const slash = b => {
    const cut = add('slash', `left:${b.cx - b.w * 0.75}px;top:${b.cy - 4}px;width:${b.w * 1.5}px`);
    anim(cut, [{ transform: 'rotate(-48deg) scaleX(0)' }, { transform: 'rotate(-48deg) scaleX(1)', offset: 0.4 }, { transform: 'rotate(-48deg) scale(1.1, 0)' }], 280).then(() => cut.remove());
  };
  const recoil = tilt => anim(tilt, [{ transform: 'none' }, { transform: 'translate(8px,-6px) rotate(6deg) scale(.95)' }, { transform: 'translate(-4px,3px) rotate(-3deg)' }, { transform: 'none' }], 300);

  const swig = tilt => anim(tilt, [{ transform: 'none' }, { transform: 'translateY(-18px) rotate(-14deg)' }, { transform: 'translateY(-18px) rotate(12deg)' }, { transform: 'translateY(-14px) rotate(0)' }], 300);

  // The last blow of the run: everything stops, goes white, and the light goes out of the sky.
  async function sunset({ b, tilt }) {
    Sound.play('shatter');
    Sound.play('sun');
    anim($('flash'), [{ opacity: 0 }, { opacity: 1, offset: 0.06 }, { opacity: 0.85, offset: 0.3 }, { opacity: 0 }], 1500, { easing: 'linear' });
    await Fx.stop(320);
    for (let i = 0; i < 5; i++) { bits(b.cx, b.cy, COLOURS.S, 26, 260); ring(b.cx, b.cy, i % 2 ? '#ffd35c' : '#fff', b.w * (3 + i), 900); shake(10, false); await wait(130); }
    anim(tilt, [{ transform: 'none' }, { transform: 'scale(1.3) rotate(8deg)', filter: 'brightness(4)' }], 400, { fill: 'forwards' });
    document.body.dataset.boss = 'down';
    await wait(500);
  }
  // What each event sounds like, when its animation does not say so itself.
  const NOISE = { broke: 'shatter', blocked: 'crack', sprung: 'sizzle', overdosed: 'freeze', wasted: 'gulp', healed: 'gulp', equipped: 'slash', burned: 'avalanche', froze: 'freeze', whetted: 'crack', chilled: 'freeze', built: 'build', sheltered: 'punch', hopped: 'hop', skipped: 'whoosh', found: 'gold' };

  // One animation per event from the rules, played in order. Events with none here (dealt, lost and
  // so on) show when the table or the next screen is drawn. `at` is the card you faced: its element,
  // its box, the part that tilts, and `pause`, how long to wait once everything has played.
  const SHOW = {
    async killed(e, at) {
      if (e.cleaved) {
        await wait(150);
        const el = pool.get(e.card.id), b = box(el);
        el.classList.remove('live');
        slash(b);
        Sound.play('hit', 3);
        recoil(el.querySelector('.tilt'));
        bits(b.cx, b.cy, COLOURS.S, 14);
        float(b.cx, b.cy, 'Ploughed', '#ffd9a8');
        return;
      }
      const { b, tilt } = at, colours = e.loose ? COLOURS.frost : COLOURS[e.card.suit];
      at.pause = e.weapon ? 240 : 120;
      if (e.weapon) {
        anim(pool.get(e.weapon.id).querySelector('.tilt'), [{ transform: 'none' }, { transform: 'translateY(-24px) rotate(-16deg)', offset: 0.35 }, { transform: 'none' }], 380);
        act('swing');
        await wait(150);
        slash(b);
        Sound.play('slash');
        await wait(60);
        Sound.play('hit', e.card.v / 3);
        recoil(tilt);
        bits(b.cx, b.cy, COLOURS.D, 8, 130);
        if (e.card.boss) return sunset(at);
        await Fx.stop(40 + e.card.v * 7);
      } else {
        await anim(tilt, [{ transform: 'none' }, { transform: 'translateY(-20px) scale(1.08)', offset: 0.4 }, { transform: 'translateY(34px) scale(1.2)' }], 260, { easing: 'ease-in' });
        Sound.play('punch');
        await Fx.stop(50);
      }
      bits(b.cx, b.cy, colours, e.loose ? 26 : 14);
      at.frozen = e.loose;
    },
    broke(e, at) {
      at.pause = 420;
      shatter(e.card.id);
      hero('.h-held').innerHTML = hero('.h-held').dataset.id = '';
      act('ouch', 2);
      const w = box($('weapon'));
      float(w.cx, w.cy, 'Broken', '#fff');
    },
    blocked(e, { b, frozen }) {
      float(b.cx, b.cy, frozen ? 'Frozen solid' : 'Blocked', frozen ? '#8ff0ff' : '#fff');
    },
    async hurt(e) {
      Sound.play('hurt', e.amount);
      hearts(e.amount);
      hudHealth();
      if (e.amount > 4) await Fx.stop(30 + e.amount * 7);
    },
    async sprung(e, at) {
      at.pause = 140;
      await anim(at.tilt, [{ transform: 'none' }, { transform: 'scale(.9)', offset: 0.55 }, { transform: 'scale(1.22)' }], 280, { easing: 'ease-in' });
      bits(at.b.cx, at.b.cy, COLOURS.C, 14);
    },
    async coins(e, at) {
      at.pause = 0;
      await coins(at.b, e.amount);
    },
    async overdosed(e, at) {
      const { b, tilt } = at;
      at.pause = 300;
      await anim(tilt, [0, -10, 10, -14, 14, 0].map(a => ({ transform: `translateY(-14px) rotate(${a}deg) scale(${1 + Math.abs(a) / 80})` })), 420, { easing: 'linear' });
      bits(b.cx, b.cy, COLOURS.frost, 26, 130);
      ring(b.cx, b.cy, '#8ff0ff', b.w * 2);
      act('chill');
      float(b.cx, b.cy, 'Brain freeze', '#8ff0ff');
      // The whole room swims for a moment.
      anim($('room'), [0, 2, -2, 1, 0].map(a => ({ transform: `rotate(${a}deg)`, filter: `hue-rotate(${a * 25}deg)` })), 600, { easing: 'ease-in-out' });
    },
    async wasted(e, { b, tilt }) {
      await swig(tilt);
      float(b.cx, b.cy, e.why === 'second' ? 'No effect' : 'Fully frozen', '#fff');
    },
    async healed(e, { b, tilt }) {
      const hp = body();
      await swig(tilt);
      for (let i = 0; i < (calm.matches ? 0 : 9); i++) {
        const d = add('bit', `border-radius:50%;background:${i % 2 ? '#ffb3c4' : '#fff4e4'};left:${b.cx - 5}px;top:${b.cy - 5}px`);
        const x = hp.cx - b.cx, y = hp.cy - b.cy;
        anim(d, [{ transform: 'scale(1.4)' }, { transform: `translate(${x * 0.3 + rnd(-60, 60)}px, ${y * 0.3 + rnd(-60, 20)}px) scale(1.7)`, offset: 0.45 }, { transform: `translate(${x}px, ${y}px) scale(.5)` }], 520, { delay: i * 25, fill: 'backwards', easing: 'ease-in-out' }).then(() => d.remove());
      }
      await wait(480);
      float(hp.cx, hp.y, `+${e.amount}`, '#c9f0ff');
      act('grow');
      Sound.play('heal');
      bits(hp.cx, hp.cy, COLOURS.snow, 16, 90);
      hudHealth();
    },
    async equipped(e, { b, tilt }) {
      bits(b.cx, b.cy, COLOURS.D, 10, 70);
      await anim(tilt, [{ transform: 'none' }, { transform: 'translateY(-16px) rotate(-8deg) scale(1.1)' }, { transform: 'none' }], 240);
    },
    async burned(e, { card, b, tilt }) {
      await anim(tilt, [{ transform: 'none' }, { transform: 'scale(.9) rotate(-5deg)' }, { transform: 'scale(1.25) rotate(5deg)' }], 340);
      const room = box($('room'));
      ring(room.cx, room.cy, '#fff', room.w * 1.3);
      ring(room.cx, room.cy, '#a9d8f2', room.w, 750);
      shake(8, false);
      bits(b.cx, b.cy, COLOURS.snow, 24, 170);
      const all = [card, ...e.cards].map(c => { const el = pool.get(c.id); pool.delete(c.id); return el; });
      await Promise.all(all.map(async (el, i) => { await wait(i * 90); await bury(el); }));
    },
    async froze(e, { b, tilt }) {
      await anim(tilt, [{ transform: 'none' }, { transform: 'scale(1.15) rotate(8deg)' }], 260);
      ring(b.cx, b.cy, '#bfe9ff', b.w * 7, 800);
      ring(b.cx, b.cy, '#fff', b.w * 5, 650);
      bits(b.cx, b.cy, COLOURS.ice, 22, 170);
      layer.querySelectorAll('.card.live').forEach(c => {
        c.classList.add('frozen');
        setTimeout(() => c.classList.remove('frozen'), calm.matches ? 300 : 1300);
      });
      await wait(480);
    },
    async whetted(e, { b, tilt }) {
      await anim(tilt, [0, -12, 12, -12, 12, 0].map(x => ({ transform: `translateX(${x}px) rotate(${x / 3}deg)` })), 420, { easing: 'linear' });
      const el = e.card && pool.get(e.card.id);
      if (!el) return float(b.cx, b.cy, 'No weapon', '#fff');
      const w = box(el);
      ring(w.cx, w.cy, '#fff', w.w * 2.4);
      bits(w.cx, w.cy, COLOURS.ice, 22, 130);
      float(w.cx, w.cy, 'Like new', '#8ff0ff');
    },
    async chilled(e, { b, tilt }) {
      await anim(tilt, [{ transform: 'none' }, { transform: 'scale(1.15) rotate(-8deg)' }], 260);
      const el = e.card && pool.get(e.card.id);
      if (!el) return float(b.cx, b.cy, 'No enemy', '#fff');
      const t = box(el);
      el.classList.remove('live');
      el.classList.add('frozen');
      ring(t.cx, t.cy, '#bfe9ff', t.w * 2.4, 700);
      bits(t.cx, t.cy, COLOURS.ice, 18, 120);
      await wait(450);
      await anim(el.querySelector('.tilt'), [{ transform: 'none' }, { transform: 'rotateY(90deg)' }], 220, { easing: 'ease-in', fill: 'forwards' });
      pool.delete(e.card.id);
      el.remove();
      born.set(e.into.id, t); // the icicle takes its place when the table is drawn
    },
    async built(e, { b, tilt }) {
      await anim(tilt, [{ transform: 'none' }, { transform: 'translateY(-14px) scale(1.12)', offset: 0.6 }, { transform: 'none' }], 320);
      bits(b.cx, b.cy, COLOURS.snow, 24, 140);
      const hp = body();
      bits(hp.cx, hp.y + hp.h * 0.8, COLOURS.snow, 26, 110);
      ring(hp.cx, hp.cy, '#fff', 200);
      act('cheer');
      hudFort();
    },
    sheltered(e) {
      const hp = body();
      bits(hp.cx, hp.cy, COLOURS.snow, 22, 110);
      float(hp.cx, hp.y, `Fort took ${e.amount}`, '#fff');
      hudFort();
    },
    async grew(e) {
      const el = pool.get(e.card.id);
      if (!el) return;
      const b = box(el);
      bits(b.cx, b.cy, e.card.suit === 'H' ? COLOURS.ice : COLOURS.S, 14, 90);
      float(b.cx, b.cy, `+${e.to - e.card.v}`, e.card.suit === 'H' ? '#c9f0ff' : '#ffb35c');
      await anim(el.querySelector('.tilt'), [{ transform: 'none' }, { transform: 'scale(1.14)', offset: 0.4 }, { transform: 'none' }], 380);
    },
    async hopped(e) {
      const el = pool.get(e.card.id), b = box(el), T = el.style.transform;
      pool.delete(e.card.id);
      el.classList.remove('live');
      $('gold').lastChild.textContent = s.gold;
      float(b.cx, b.cy, `−${carrots(e.amount)}`, '#ffb35c');
      await anim(el, [[0, 0], [30, -60], [60, 0], [100, -60], [140, 0]].map(([x, y], i) => ({ transform: `${T} translate(${x}%, ${y}px)`, opacity: i === 4 ? 0 : 1 })), 620, { easing: 'ease-in-out', fill: 'forwards' });
      el.remove();
    },
    async skipped(e, { b, tilt }) {
      const p = box($('pile'));
      anim(tilt, [{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'scale(1.12)' }], 760);
      ring(b.cx, b.cy, '#ffd96b', b.w * 2.4, 800);
      e.cards.forEach((_, i) => {
        const back = add('back flying', `left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px;--w:${p.w}px`, backArt);
        anim(back, [{ transform: 'none', opacity: 1 }, { transform: `translate(${b.cx - p.cx}px, ${b.cy - p.cy}px) rotate(${rnd(200, 420)}deg) scale(0)`, opacity: 1 }], 480, { delay: i * 75, easing: 'ease-in', fill: 'backwards' }).then(() => back.remove());
      });
      $('left').textContent = s.draw.length || 'Empty';
      await wait(420 + e.cards.length * 75);
      bits(b.cx, b.cy, COLOURS.warp, 16);
    },
    async found(e, { b, tilt }) {
      await anim(tilt, [0, -7, 7, -9, 9, 0].map(a => ({ transform: `rotate(${a}deg) scale(${1 + Math.abs(a) / 90})` })), 480, { easing: 'linear' });
      bits(b.cx, b.cy, COLOURS.gold, 28, 190);
      // The found card grows out of the cool box, waits, then flies to the deck button.
      const card = cardEl(e.card, { up: true }), size = cardWidth(), to = box($('deckBtn')), mid = box(board);
      const k = Math.min(1.5, (mid.h * 0.6) / (size * 1.4)), x = mid.w / 2 - (size * k) / 2, y = mid.h * 0.42 - size * 0.7 * k;
      card.style.zIndex = 45;
      fxl.append(card);
      const pose = (px, py, sc) => ({ transform: `translate(${px}px, ${py}px) scale(${sc})` });
      float(mid.w / 2, y - 8, 'Added to your deck', '#ffe08a');
      if (calm.matches) await new Promise(ok => setTimeout(ok, 900));
      await anim(card, [pose(b.cx, b.cy, 0), { ...pose(x, y, k), offset: 0.3 }, { ...pose(x, y, k), offset: 0.75, easing: 'ease-in' }, pose(to.cx, to.cy, 0)], 1700, { easing: 'ease-out' });
      card.remove();
      $('deckN').textContent = s.deck.length;
      anim($('deckBtn'), [{ transform: 'scale(1.2)' }, { transform: 'none' }], 300);
    },
  };

  async function show(events, card, el) {
    el.classList.remove('live');
    el.style.zIndex = 30;
    const at = { card, el, b: box(el), tilt: el.querySelector('.tilt'), pause: 0 };
    for (const e of events) if (SHOW[e.type]) { if (NOISE[e.type]) Sound.play(NOISE[e.type]); await SHOW[e.type](e, at); }
    if (at.pause) await wait(at.pause);
  }
  function hudFort() {
    $('fort').hidden = !s.fort;
    $('fort').textContent = s.fort ? `Fort ${s.fort}` : '';
    $('hero').classList.toggle('walled', !!s.fort);
  }
  function hudHealth() {
    const full = G.CONFIG.health;
    $('hpN').textContent = s.hp;
    [...$('bar').children].forEach((block, i) => block.classList.toggle('on', i < s.hp));
    $('hp').dataset.level = s.hp > full * 0.6 ? 'high' : s.hp > full * 0.3 ? 'mid' : 'low';
    $('hero').dataset.level = $('hp').dataset.level;
    $('hero').style.setProperty('--melt', 1 - s.hp / full); // how far the snowman has melted
  }

  // ---------- turns ----------
  // Moves the game on a step and saves it. Returns what happened, or null if the rules did not allow it.
  function advance({ state, events }) {
    if (!events.length) return null;
    s = state;
    log.push(events);
    save();
    return events;
  }
  function startOver() {
    s = G.newRun();
    log = [];
    save();
    render();
  }
  // Ends an animation. A resize during it left cards in the old places, so line them up again.
  function free() {
    busy = open = false;
    if (resized && s.phase === 'room') sync(true);
    resized = false;
  }
  const inPlay = () => !busy && s.phase === 'room' && !document.querySelector('dialog[open]');

  // Cards are played one at a time. A card tapped during another one's turn waits in line, so quick taps
  // all count, in the order they were made. The line never goes past the end of the day.
  function lineUp(id) {
    if (!open || queue.includes(id) || queue.length >= s.need - s.faced || !s.room.some(c => c && c.id === id)) return;
    queue.push(id);
    Sound.play('tap');
    showLine();
  }
  function showLine() {
    for (const [id, el] of pool) {
      const i = queue.indexOf(id);
      if (i < 0) delete el.dataset.turn; else el.dataset.turn = i ? 'Then' : 'Next';
    }
  }
  function playNext() {
    // An earlier card can take a waiting one off the table.
    const id = inPlay() ? queue.find(q => s.room.some(c => c && c.id === q)) : undefined;
    queue = id === undefined ? [] : queue.slice(queue.indexOf(id) + 1);
    showLine();
    if (id !== undefined) pick(id);
  }

  async function pick(id) {
    if (busy) return lineUp(id);
    if (!inPlay()) return;
    const el = pool.get(id), had = s.weapon ? s.weapon.slain.length : 0;
    const events = advance(G.face(s, id));
    if (!events) return;
    busy = true;
    open = s.phase === 'room' && !find(events, 'dealt');
    if (!open) { queue = []; showLine(); }
    try {
      await show(events, events[0].card, el);
      if (s.phase === 'room') {
        const dealt = sync();
        const kills = s.weapon ? s.weapon.slain.length : 0;
        if (kills > Math.max(had, 1)) setTimeout(combo, 260, kills);
        await landing(dealt);
      } else {
        // The dungeon is over: clear the table, then show what happens next.
        hudHealth();
        const left = find(events, 'left');
        if (left && s.phase === 'loot') await leave(pool.get(left.card.id));
        for (const [k, c] of pool) { pool.delete(k); drop(c); }
        await wait(650);
        render();
      }
    } finally { free(); playNext(); }
  }

  // The kills spiral into the weapon, which goes under the snow.
  async function sacrifice() {
    const events = inPlay() && advance(G.sacrifice(s));
    if (!events) return;
    busy = true;
    try {
      const { card, cards: slain } = find(events, 'sacrificed'), el = pool.get(card.id), b = box(el);
      Sound.play('charge');
      hero('.h-held').innerHTML = hero('.h-held').dataset.id = '';
      pool.delete(card.id);
      el.classList.remove('charged');
      el.style.zIndex = 40;
      const T = el.style.transform;
      anim(el, [{ transform: T }, { transform: `${T} translateY(-14%)` }], 500, { fill: 'forwards' });
      await Promise.all(slain.map(async (c, i) => {
        const k = pool.get(c.id), t = k.style.transform;
        pool.delete(c.id);
        await wait(i * 90);
        await anim(k, [{ transform: t, opacity: 1 }, { transform: `${t} translate(${rnd(-30, 30)}px, -50%) rotate(${rnd(-25, 25)}deg) scale(.8)`, opacity: 1, offset: 0.45 }, { transform: `translate(${b.cx}px, ${b.cy - b.h * 0.14}px) scale(0) rotate(200deg)`, opacity: 1 }], 480, { easing: 'ease-in', fill: 'forwards' });
        k.remove();
        bits(b.cx, b.cy, COLOURS.snow, 6, 70 + i * 12);
      }));
      ring(b.cx, b.cy, '#fff', b.w * 4, 800);
      ring(b.cx, b.cy, '#8ff0ff', b.w * 3, 650);
      shake(6, false);
      float(b.cx, b.y, 'Buried', '#c9f0ff', 1.2);
      await bury(el);
      // What is left is a star that goes up to wait for the win.
      const star = add('star', `left:${b.cx - 20}px;top:${b.cy - 20}px`, A.pip('M')), to = box($('fx'));
      hud();
      await anim(star, [{ transform: 'scale(0)' }, { transform: 'scale(1.6) rotate(140deg)', offset: 0.4 }, { transform: `translate(${to.x + 20 - b.cx}px, ${to.cy - b.cy}px) scale(.4) rotate(500deg)` }], 850, { easing: 'ease-in-out' });
      star.remove();
      sync();
    } finally { free(); }
  }

  async function runAway() {
    const events = inPlay() && advance(G.run(s));
    if (!events) return;
    busy = true;
    try {
      const p = box($('pile')), size = cardWidth();
      Sound.play('whoosh');
      act('duck');
      find(events, 'ran').cards.forEach((card, i) => {
        const el = pool.get(card.id);
        pool.delete(card.id);
        el.classList.remove('live', 'up');
        setTimeout(() => put(el, p.x, p.y, p.w / size, 1), calm.matches ? 0 : i * 60);
        setTimeout(() => el.remove(), calm.matches ? 0 : 620 + i * 60);
      });
      await wait(560);
      await landing(sync());
    } finally { free(); }
  }

  // ---------- between dungeons ----------
  const fan = '<div class="fan" data-fan></div>';
  const price = n => `${A.carrot}${n}`;
  const small = card => `<b>${'MT'.includes(card.suit) ? A.name(card) : A.rank(card.v) + (card.power || card.trait ? ` ${A.name(card)}` : '')}</b>`;
  const trimButton = c => {
    const cost = G.trimPrice(c), sell = cost < 0;
    return `<button class="mini${sell ? ' sell' : ''}" data-trim="${c.id}" ${cost > s.gold || !G.trimsLeft(s) ? 'disabled' : ''} aria-label="${sell ? 'Sell' : 'Remove'} ${title(c)} for ${carrots(Math.abs(cost))}">${small(c)}<span>${sell ? '+' : ''}${price(Math.abs(cost))}</span></button>`;
  };
  // The deck as small cards, one row per suit. In the shop each one is a button with a price.
  const deckRows = priced => [...'SCDHM'].map(suit => {
    const cards = s.deck.filter(c => c.suit === suit).sort((a, b) => a.v - b.v || a.id - b.id);
    if (!cards.length) return '';
    return `<div class="suit" data-suit="${suit}">${A.pip(suit)}<div>${cards.map(c => (priced
      ? trimButton(c)
      : `<span class="mini">${small(c)}</span>`)).join('')}</div></div>`;
  }).join('');
  // The snowman's arm: what you own, and the next tier for sale.
  const swordShelf = () => {
    const next = G.nextSword(s), own = G.CONFIG.swords[s.sword - 1];
    const tiers = G.CONFIG.swords.map((w, i) => `<span class="mini${i < s.sword ? '' : ' none'}" data-suit="D"><b>${w.v}</b></span>`).join('');
    return `<div><h3>Your arm</h3><p>${own ? `You start every stage with your ${own.name.toLowerCase()}, worth ${own.v}. It grows back if it broke.` : 'Start every stage with an arm to fight with, even if the last one broke.'}</p></div>
      <div class="tiers" aria-label="Tier ${s.sword} of ${G.CONFIG.swords.length}">${tiers}</div>
      ${next ? `<button class="main" data-sword ${next.price > s.gold ? 'disabled' : ''}>${own ? 'Upgrade to' : 'Buy'} ${next.name.toLowerCase()} ${price(next.price)}</button>` : '<b>Best arm owned</b>'}`;
  };
  const RISK = { 1: 'Low risk', 2: 'Medium risk', 3: 'High risk' };

  // The weapons to choose from, or else everything a win put in your deck.
  const prizes = () => [...(s.loot.pulls || []), ...(s.loot.card && !s.loot.choose ? [s.loot.card] : [])];
  const SCREENS = {
    intro: () => `<div class="title"><div class="hero">${A.hero}</div><div><h1 lang="fi"><span>Kesän</span> <span>kestävä</span> <span>lumiukko</span></h1><p>One snowman against everything hot. Leave the yard in autumn, and outlast the summer.</p></div></div>${fan}<button class="main" data-go>Set out</button>`,
    loot: () => `<div><h2>${G.timeAt(stage())} is behind you</h2><p>${s.loot.choose ? 'The snow gives back what you buried. Choose one weapon for your deck.' : (s.loot.pulls || []).length ? s.loot.card ? 'You dug up a special weapon, and also found a card.' : 'You dug up a special weapon, and found carrots too.' : s.loot.card ? 'You found carrots, and a card for your deck.' : 'You found carrots.'}</p></div>${s.loot.place ? arrival() : GOLD()}${prizes().length ? fan : ''}${s.loot.choose ? '' : '<button class="main" data-shop>To the shop</button>'}`,
    lost: () => `<div><h2>You melted</h2><p>The night freezes you back together. No loot, and ${s.added.length === 1 ? 'an enemy joins' : 'enemies join'} your deck.${G.CONFIG.lossesPerRun - s.losses === 1 ? ' One more loss ends the run.' : ''}</p></div>${fan}<div class="row"><button data-log>What happened</button><button class="main" data-shop>To the shop</button></div>`,
    shop: () => `<div class="wide stall"><h2>${s.perk === 'market' ? 'Market' : 'Shop'}</h2><p>New cards join your deck.</p>${fan}</div>
      <div class="wide sword">${swordShelf()}</div>
      <div class="wide"><h3>Remove or sell cards</h3><p>Pay to remove enemies and hazards, or sell other cards for half their value. <b class="left">${G.trimsLeft(s) ? `${plural(G.trimsLeft(s), 'card')} left this visit.` : 'No more this visit.'}</b></p><div class="deck" data-deck>${deckRows(true)}</div></div>
      <div class="bar-end"><button data-undo ${undo.length ? '' : 'disabled'}>Undo</button><button class="main" data-leave>To the map</button></div>`,
    path: () => `${mapView({ gate: 'The road to midsummer', boss: 'The sun waits' }[s.paths[0].key] || 'Choose your road')}<div class="paths">${s.paths.map(roadCard).join('')}</div>`,
    won: () => `<div class="title"><div class="hero">${A.hero}</div><div><h2>You outlasted the summer</h2><p>The sun is down, and ${G.CONFIG.lossesPerRun - s.losses} of your ${G.CONFIG.lossesPerRun} snowballs never melted.</p></div></div>${mapView()}<div class="row"><button data-log>What happened</button><button class="main" data-new>Start a new run</button></div>`,
    over: () => `<div><h2>Only a puddle is left</h2><p>You made it to ${G.timeAt(s.dungeon).toLowerCase()}, and cleared ${plural(s.cleared, 'stage')}.</p></div>${mapView()}<div class="row"><button data-log>What happened</button><button class="main" data-new>Start a new run</button></div>`,
  };
  // ---------- the map ----------
  const LANES = 5;
  // Places stand a little off the grid, always in the same way, so the map looks walked and not drawn with a ruler.
  const stray = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) - 0.5; };
  const spot = (col, lane) => ({ x: ((col + 0.5) / s.map.length) * 100 + stray(col, lane) * 3.4, y: 4 + ((LANES - lane - 0.5) / LANES) * 88 + stray(lane + 9, col) * 6 });
  const placeText = kind => `<b>${G.PLACES[kind].name}.</b> ${G.PLACES[kind].text}`;
  const CAPTION = 'Riskier roads climb to better places. Every step makes all three roads worse.';
  function mapView(heading) {
    const at = s.trail[s.trail.length - 1], key = (c, l) => `${c}.${l}`, choosing = s.phase === 'path';
    const next = new Map((choosing ? s.paths : []).map((p, i) => [key(p.col, p.lane), i]));
    const walked = new Set(s.trail.map(p => key(p.col, p.lane)));
    // Everything you can still get to from here.
    const open = new Set(at ? [key(at.col, at.lane)] : [key(0, 2)]);
    s.map.forEach((column, col) => column.forEach((kind, lane) => { if (kind && open.has(key(col, lane))) for (const l of G.reach(s.map, col, lane)) open.add(key(col + 1, l)); }));
    let lines = '', nodes = '';
    s.map.forEach((column, col) => column.forEach((kind, lane) => {
      if (!kind) return;
      const a = spot(col, lane), k = key(col, lane), i = next.get(k);
      for (const l of G.reach(s.map, col, lane)) {
        const b = spot(col + 1, l), to = key(col + 1, l), step = s.trail.findIndex(p => key(p.col, p.lane) === k);
        const done = step >= 0 && s.trail[step + 1] && key(s.trail[step + 1].col, s.trail[step + 1].lane) === to;
        const road = at && k === key(at.col, at.lane) && next.has(to);
        // A road bends on its way. The ones that only come later stay faint until you point at what leads to them.
        const bend = stray(col * 7 + lane, l) * 9, m = (a.x + b.x) / 2, d = `M${a.x} ${a.y}C${m} ${a.y + bend} ${m} ${b.y - bend} ${b.x} ${b.y}`;
        if (done) lines += `<path d="${d}" class="done"/>`;
        else if (road) lines += `<path d="${d}" class="bed"/><path d="${d}" class="road" data-risk="${G.DUNGEONS[s.paths[next.get(to)].key].risk}" data-i="${next.get(to)}"/>`;
        else if (open.has(k) && !walked.has(k)) lines += `<path d="${d}" class="later" ${i !== undefined ? `data-after="${i}"` : ''}/>`;
      }
      const state = walked.has(k) ? 'done' : i !== undefined ? 'next' : open.has(k) ? '' : 'shut';
      nodes += `<button class="node ${state} ${kind}" style="left:${a.x}%;top:${a.y}%;z-index:${10 - lane}" data-place="${kind}" ${i !== undefined ? `data-i="${i}" data-risk="${G.DUNGEONS[s.paths[i].key].risk}"` : ''} aria-label="${G.PLACES[kind].name}. ${G.PLACES[kind].text}">${A.place(kind)}</button>`;
    }));
    const me = at ? spot(at.col, at.lane) : { x: 1.2, y: 50 };
    // One band per season behind the roads.
    const bands = G.SEASONS.map(x => `<span class="${x.id}">${x.name}</span>`).join('');
    return `<div class="map">${heading ? `<div class="legend"><h2>${heading}</h2><p class="caption">${CAPTION}</p></div>` : ''}<div class="chart"><div class="bands" aria-hidden="true">${bands}</div><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${nodes}<i class="pawn hero" style="left:${me.x}%;top:${me.y}%">${A.hero}</i></div></div>`;
  }
  const pays = p => {
    if (p.place === 'boss') return '<p>Win here and you win the run.</p>';
    const l = G.CONFIG.loot[p.place === 'gate' ? 0 : p.lane];
    return `<p class="pay">${A.carrot}<b>${l.gold.join(' to ')}</b>, ${p.place === 'vault' ? 'and a card' : `${Math.round(l.card * 100)}% chance of a card`}</p>`;
  };
  const monsters = list => list.map(v => (G.TRAITS[v]
    ? `<span class="mini" title="${G.TRAITS[v].text}"><b>${A.rank(G.TRAITS[v].v)} ${G.TRAITS[v].name}</b></span>`
    : `<span class="mini"><b>${A.rank(v)}</b>${A.pip('S')}</span>`)).join('');
  // What the unusual ones among them do.
  const warnings = list => list.filter(v => G.TRAITS[v]).map(v => `<p>${G.TRAITS[v].name}: ${G.TRAITS[v].text}</p>`).join('');
  const roadCard = (p, i) => {
    const d = G.DUNGEONS[p.key], one = s.paths.length === 1;
    return `<article data-risk="${d.risk}" data-i="${i}">${A.door(p.key)}<div><h3>${G.nameAt(p.key, s.dungeon)}</h3>${one ? '' : `<p class="risk">${RISK[d.risk]}</p>`}<p>${d.text}</p></div>
      <div class="cost">${p.adds.length ? `<p class="adds" data-suit="S">Adds ${monsters(p.adds)}</p>${warnings(p.adds)}` : ''}<p class="adds" data-suit="S">If you lose ${monsters(G.lossCards(d.risk))}</p></div>
      <div class="goal">${A.place(p.place)}<div><p>${placeText(p.place)}</p>${pays(p)}</div></div>
      <button class="main" data-path="${i}" aria-label="Enter ${G.nameAt(p.key, s.dungeon)}, the road to the ${G.PLACES[p.place].name}">Enter</button></article>`;
  };
  // Lights up a road on the map together with its card.
  function light(i) {
    screen.querySelectorAll('.lit').forEach(x => x.classList.remove('lit'));
    if (i !== undefined) screen.querySelectorAll(`[data-i="${i}"], [data-after="${i}"]`).forEach(x => x.classList.add('lit'));
  }
  for (const type of ['pointerover', 'focusin']) screen.addEventListener(type, e => {
    if (s.phase !== 'path' || busy) return;
    const node = e.target.closest('.node'), on = e.target.closest('[data-i]');
    light(on ? on.dataset.i : undefined);
    const caption = screen.querySelector('.caption');
    if (caption) caption.innerHTML = node ? placeText(node.dataset.place) : CAPTION;
  });
  // The snowman walks the chosen road, then the dungeon starts.
  async function travel(i) {
    const p = s.paths[i], pawn = screen.querySelector('.pawn'), to = spot(p.col, p.lane);
    busy = true;
    try {
      light(i);
      Sound.play('hop');
      screen.querySelector('.map').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
      const from = { left: pawn.style.left, top: pawn.style.top };
      await anim(pawn, [from, { left: `${to.x}%`, top: `${to.y}%` }], 850, { easing: 'ease-in-out', fill: 'forwards' });
      const node = screen.querySelector(`.node[data-i="${i}"]`), b = box(node);
      ring(b.cx, b.cy, '#fff', b.w * 4);
      Sound.play('crunch');
      bits(b.cx, b.cy, COLOURS.snow, 24, 110);
      await anim(node, [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], 260);
    } finally { busy = false; }
    begin(G.choose(s, i));
  }
  // Where the win took you, shown with the loot.
  const arrival = () => {
    const k = s.loot.place, own = G.CONFIG.swords[s.sword - 1];
    return `<div class="goal haul">${A.place(k)}<div><h3>You reach the ${G.PLACES[k].name.toLowerCase()}</h3><p>${k === 'forge' ? (s.loot.forged ? `Your arm is now a ${own.name.toLowerCase()}, worth ${own.v}.` : `Your arm is already the best, so the toolshed pays ${G.CONFIG.forgeGold} carrots.`) : G.PLACES[k].text}</p></div>${GOLD()}</div>`;
  };
  const GOLD = () => `<div class="gold">${A.carrot}<b data-count>+${s.loot.gold}</b></div>`;

  const TEACH = [
    [{ id: 1, suit: 'S', v: 7 }, 'Enemies melt you by their value.'],
    [{ id: 2, suit: 'D', v: 9 }, 'Weapons block, but wear down with each kill.'],
    [{ id: 3, suit: 'C', v: 6 }, 'Hazards melt half, and weapons do not help.'],
    [{ id: 4, suit: 'H', v: 7 }, 'Treats freeze you again. One works per day.'],
  ];

  // The booster pack stands last on the shop's shelf.
  const packCell = () => {
    const { size, better, price: cost } = G.CONFIG.pack;
    if (!s.pack) return '<div><div class="slot"><span>Opened</span></div></div>';
    return `<div><button class="pack" data-pack ${cost > s.gold ? 'disabled' : ''} aria-label="Open a booster pack for ${carrots(cost)}">${A.pack}<span>${price(cost)}</span></button>
      <p>${size} random weapons and treats. Each has a ${better * 100}% chance to be something better. No undo.</p></div>`;
  };

  // `still` redraws without the entrance, for changes within the shop.
  function render(still) {
    const playing = s.phase === 'room';
    if (s.phase !== 'shop') undo = [];
    board.classList.toggle('off', !playing);
    screen.hidden = playing;
    if (playing) { screen.innerHTML = ''; return sync(false); }
    for (const [k, el] of pool) { pool.delete(k); el.remove(); }
    hud();
    screen.className = `screen ${s.phase}${still ? ' still' : ''}`;
    screen.innerHTML = SCREENS[s.phase]();
    if (!still) screen.scrollTop = 0;
    if (!still) Sound.play({ loot: 'win', won: 'win', lost: 'lose', over: 'lose' }[s.phase] || 'paper');
    const row = screen.querySelector('[data-fan]');
    const list = { intro: TEACH, loot: s.loot ? prizes().map(c => [c, '']) : [], lost: s.added.map(c => [c, '']), shop: s.shop.map(c => [c, '']) }[s.phase];
    if (row) list.forEach(([card, text], i) => {
      const cell = document.createElement('div');
      row.append(cell);
      if (!card) { cell.innerHTML = '<div class="slot"><span>Sold</span></div>'; return; }
      const shop = s.phase === 'shop', cost = shop && G.buyPrice(card);
      const el = cardEl(card, { live: true, up: still, label: shop ? `Buy ${title(card)} for ${carrots(cost)}` : '' });
      cell.append(el);
      const words = text || about(card);
      if (words) cell.insertAdjacentHTML('beforeend', `<p>${words}</p>`);
      // A weapon dug out of the snow trembles before it turns over.
      const slow = card.power && s.phase === 'loot' && !calm.matches;
      if (slow) setTimeout(async () => {
        await anim(el.querySelector('.tilt'), Array.from({ length: 13 }, (_, k) => ({ transform: `rotate(${k === 12 ? 0 : (k % 2 ? 1 : -1) * k * 0.7}deg) scale(${1 + k * 0.012})` })), 900, { easing: 'linear' });
        if (!el.isConnected) return;
        el.classList.add('up');
        Sound.play('charge');
        const b = box(el);
        ring(b.cx, b.cy, '#ffd35c', b.w * 3, 800);
        bits(b.cx, b.cy, COLOURS.gold, 30, 200);
        shake(4, false);
      }, 900 + i * 700);
      else if (!still) setTimeout(() => el.classList.add('up'), calm.matches ? 0 : 280 + i * 130);
      if (shop) {
        const can = cost <= s.gold, tag = el.querySelector('.tag');
        tag.innerHTML = price(cost);
        el.classList.toggle('poor', !can);
        el.querySelector('.hit').disabled = !can;
        el.querySelector('.hit').onclick = () => buy(card, el);
      } else if (s.phase === 'loot' && s.loot.choose) {
        el.querySelector('.tag').textContent = 'Take this one';
        el.querySelector('.hit').setAttribute('aria-label', `Take ${title(card)}. ${G.POWERS[card.power].text}`);
        el.querySelector('.hit').onclick = () => take(card, el);
      } else el.querySelector('.hit').remove();
    });
    if (row && s.phase === 'shop') row.insertAdjacentHTML('beforeend', packCell());
    if (s.phase === 'loot' && !still) countGold();
    if (s.phase === 'won') for (let i = 0; i < 6; i++) setTimeout(() => { const b = box(board); if (s.phase === 'won') bits(b.w * rnd(0.15, 0.85), b.h * rnd(0.15, 0.5), COLOURS.gold, 26, 220); }, 200 + i * 260);
  }

  async function countGold() {
    const to = s.loot.gold, el = screen.querySelector('[data-count]'), old = s.gold - to;
    const put = n => { el.textContent = `+${n}`; $('gold').lastChild.textContent = old + n; };
    put(0);
    await wait(350);
    const b = box(el.parentElement);
    bits(b.cx, b.cy, COLOURS.gold, 22, 170);
    Sound.play('gold');
    for (let i = 1; i <= to && el.isConnected; i++) { put(i); await wait(38); }
    if (el.isConnected) anim(el.parentElement, [{ transform: 'scale(1.2)' }, { transform: 'none' }], 300);
  }

  const spark = (el, colours, n, spread) => { const b = box(el); bits(b.cx, b.cy, colours, n, spread); };

  // Takes one special weapon; the others crumble.
  async function take(card, el) {
    if (busy || !el.classList.contains('up') || !advance(G.takeWeapon(s, card.id))) return;
    busy = true;
    try {
      const others = [...screen.querySelectorAll('.fan .card')].filter(x => x !== el);
      el.classList.remove('live');
      const b = box(el);
      ring(b.cx, b.cy, '#ffd35c', b.w * 2.6, 700);
      bits(b.cx, b.cy, COLOURS.gold, 22, 160);
      anim(el.querySelector('.tilt'), [{ transform: 'none' }, { transform: 'scale(1.12)', offset: 0.4 }, { transform: 'none' }], 600);
      await Promise.all([...others.map(x => bury(x)), wait(600)]);
      $('deckN').textContent = s.deck.length;
      anim($('deckBtn'), [{ transform: 'scale(1.2)' }, { transform: 'none' }], 300);
    } finally { busy = false; render(true); }
  }

  async function buy(card, el) {
    if (busy) return;
    const before = s;
    if (!advance(G.buy(s, card.id))) return;
    undo.push(before);
    busy = true;
    try {
      const from = el.getBoundingClientRect(), to = $('deckBtn').getBoundingClientRect();
      el.classList.remove('live');
      el.style.zIndex = 30;
      spark(el, COLOURS.gold, 16, 120);
      Sound.play('coin');
      await anim(el, [{ transform: 'none' }, { transform: 'translateY(-16px) scale(1.06)', offset: 0.35 }, { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(.12)` }], 560, { easing: 'ease-in', fill: 'forwards' });
      anim($('deckBtn'), [{ transform: 'scale(1.2)' }, { transform: 'none' }], 300);
    } finally { busy = false; render(true); }
  }

  // Tears the pack open and turns its cards over one by one. They are in your deck already.
  async function openPack(el) {
    const events = !busy && advance(G.openPack(s));
    if (!events) return;
    undo = []; // or you could look inside and take it back
    busy = true;
    try {
      const view = $('packView'), row = $('packCards'), b = box(el);
      Sound.play('paper');
      await anim(el, [0, -4, 4, -7, 7, -9, 9, 0].map(a => ({ transform: `rotate(${a}deg) scale(${1 + Math.abs(a) / 70})` })), 520, { easing: 'linear' });
      ring(b.cx, b.cy, '#ffd35c', b.w * 3, 700);
      bits(b.cx, b.cy, COLOURS.gold, 26, 180);
      await anim(el, [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.35)', opacity: 0 }], 220, { easing: 'ease-in', fill: 'forwards' });
      row.replaceChildren(...find(events, 'unpacked').cards.map(card => {
        const cell = document.createElement('div'), c = cardEl(card);
        c.querySelector('.hit').remove();
        c.classList.toggle('better', !!about(card) || card.v > G.CONFIG.startBest);
        cell.append(c);
        cell.insertAdjacentHTML('beforeend', `<p>${about(card) || title(card)}</p>`);
        return cell;
      }));
      const closed = new Promise(ok => view.addEventListener('close', ok, { once: true }));
      view.showModal();
      for (const cell of row.children) { await wait(320); cell.firstChild.classList.add('up'); cell.classList.add('seen'); Sound.play(cell.firstChild.classList.contains('better') ? 'gold' : 'deal'); }
      await closed;
      anim($('deckBtn'), [{ transform: 'scale(1.2)' }, { transform: 'none' }], 300);
    } finally { busy = false; render(true); }
  }

  async function trim(id, el) {
    if (busy) return;
    const before = s, events = advance(G.trim(s, id));
    if (!events) return;
    const sold = find(events, 'sold');
    undo.push(before);
    busy = true;
    try {
      spark(el, sold ? COLOURS.gold : COLOURS.snow, 14, 90);
      Sound.play(sold ? 'gold' : 'crunch');
      if (sold) coins(box(el), sold.amount);
      await anim(el, [{ transform: 'scale(1)', clipPath: 'inset(-20% -20% 0 -20%)' }, { transform: 'scale(1.25)', clipPath: 'inset(-20% -20% 0 -20%)', offset: 0.3 }, { transform: 'scale(1.25)', clipPath: 'inset(-20% -20% 110% -20%)' }], 340, { easing: 'ease-in', fill: 'forwards' });
    } finally { busy = false; render(true); }
  }

  async function forge() {
    if (busy) return;
    const before = s;
    if (!advance(G.buySword(s))) return;
    undo.push(before);
    busy = true;
    try {
      const mark = screen.querySelectorAll('.tiers .mini')[s.sword - 1];
      mark.classList.remove('none');
      spark(mark, COLOURS.gold, 18, 110);
      Sound.play('charge');
      await anim(mark, [{ transform: 'scale(1)' }, { transform: 'scale(1.6) rotate(-10deg)', offset: 0.4 }, { transform: 'none' }], 450);
    } finally { busy = false; render(true); }
  }

  screen.addEventListener('click', e => {
    if (busy) return;
    const on = q => e.target.closest(`[data-${q}]`);
    if (on('new')) startOver();
    else if (on('log')) openLog();
    else if (on('go')) { advance(G.begin(s)); render(); }
    else if (on('path')) travel(Number(on('path').dataset.path));
    else if (on('shop')) { advance(G.openShop(s)); render(); }
    else if (on('leave')) { advance(G.leaveShop(s)); render(); }
    else if (on('undo') && undo.length) { s = undo.pop(); log.pop(); save(); render(true); }
    else if (on('sword')) forge();
    else if (on('pack')) openPack(on('pack'));
    else if (on('trim')) trim(Number(on('trim').dataset.trim), on('trim'));
  });
  async function begin(step) {
    busy = true;
    try { advance(step); await landing(render()); } finally { free(); }
  }

  // ---------- dialogs, keys, saving ----------
  $('hero').innerHTML = A.hero;
  $('bar').innerHTML = '<i></i>'.repeat(G.CONFIG.health); // one block per point
  self.Scene.start($('scene'));
  Fx.start($('weather'), $('loose'));
  const sounds = () => { $('soundBtn').setAttribute('aria-pressed', Sound.on); $('soundBtn').title = `Sound is ${Sound.on ? 'on' : 'off'}`; };
  $('soundBtn').onclick = () => { Sound.toggle(); sounds(); };
  sounds();
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.matches('.hit, #soundBtn')) Sound.play('tap'); });
  // The sun keeps an eye on the pointer.
  addEventListener('pointermove', e => { if (document.body.dataset.boss) { const st = document.body.style; st.setProperty('--lookx', (e.clientX / innerWidth - 0.5).toFixed(3)); st.setProperty('--looky', (e.clientY / innerHeight - 0.2).toFixed(3)); } }, { passive: true });
  $('run').onclick = runAway;
  $('sacrifice').onclick = sacrifice;
  $('rulesBtn').onclick = () => { $('rules').showModal(); $('rules').scrollTop = 0; }; // it would open at its first button, at the end
  $('deckBtn').onclick = () => {
    $('deckGrid').innerHTML = deckRows(false);
    $('deckNote').textContent = `${plural(s.deck.length, 'card')} that you keep between stages.`;
    $('deckView').showModal();
  };
  function openLog() {
    const parts = self.Log.tell(log);
    $('logList').innerHTML = parts.map(p => `<h3>${p.title}</h3><ol>${p.lines.map(x => `<li>${x}</li>`).join('')}</ol>`).join('') || '<p>Nothing yet. Your moves show up here.</p>';
    $('logView').showModal();
    $('logList').scrollTop = $('logList').scrollHeight; // the latest is at the end
  }
  $('logBtn').onclick = openLog;
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));
  $('restart').onclick = () => { if (busy) return; $('rules').close(); startOver(); };
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey) return $('soundBtn').click();
    if (e.ctrlKey || e.metaKey || e.altKey || !(open || inPlay()) || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '8') { const c = s.room[k - 1]; if (c) pick(c.id); }
    else if (k === 'h') runAway();
    else if (k === 'b') sacrifice();
    else if (k === 'l') openLog();
  });

  const hot = self.claude?.hot;
  function save() { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch {} }
  function load() { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } }
  // The log is not saved: playing the run again tells the same story. Runs that cannot be replayed start with an empty one.
  function recall() {
    if (s.seed === null) return [];
    try {
      const steps = G.replay(s.seed, s.moves);
      return steps[steps.length - 1].state.luck === s.luck ? steps.slice(1).map(x => x.events) : [];
    } catch { return []; }
  }
  hot?.snapshot?.(() => ({ s }));

  async function boot(data) {
    await self.Materials.ready; // or the first cards would turn over without a face
    const old = data?.s || load();
    // Runs saved before a new field existed still load, but a run from before the map starts over.
    s = old?.map && (SCREENS[old.phase] || old.phase === 'room') ? { ...G.newRun(), seed: null, ...old } : G.newRun(); // no seed: a run from before seeds cannot be replayed
    log = recall();
    render();
    const ro = new ResizeObserver(() => { if (busy) resized = true; else if (s.phase === 'room') sync(true); });
    ro.observe(board);
    ro.observe($('room')); // moves when a font arrives late
  }
  hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
