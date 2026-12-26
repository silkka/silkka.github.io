// Draws the state from game.js and animates between states.
{
  const G = self.Game, A = self.Art;
  const $ = id => document.getElementById(id);
  const SAVE = 'dungeon-card-run-3';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const board = $('board'), layer = $('layer'), fxl = $('fxl'), screen = $('screen');
  const slots = $('room').children;
  // The room has a place per card: four, or more after a Frost nova.
  function setPlaces(n) {
    while (slots.length < n) $('room').insertAdjacentHTML('beforeend', '<div class="slot"></div>');
    while (slots.length > n) $('room').lastElementChild.remove();
    $('room').style.setProperty('--n', n);
    $('room').style.setProperty('--half', Math.ceil(n / 2));
  }
  const cardWidth = () => $('ruler').offsetWidth; // a card at scale 1
  const pool = new Map(); // card id -> element on the table
  let s, busy = false, resized = false;
  let undo = []; // earlier states during one shop visit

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
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const backArt = '<svg viewBox="0 0 100 146" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M50 14 88 73 50 132 12 73z" fill="none" stroke="#a95a68" stroke-width="5"/><path d="M34 104V66c0-22 32-22 32 0v38z" fill="#f8edd8"/><path d="M41 104V68c0-13 18-13 18 0v36z" fill="#4d1f31"/><path d="M0 0h22L0 34zM100 0H78l22 34zM0 146h22L0 112zM100 146H78l22-34z" fill="#a95a68"/></svg>';

  // ---------- cards ----------
  function cardEl(card, { up = false, live = false, tag = '', label = '' } = {}) {
    const el = document.createElement('div');
    el.className = 'card' + (up ? ' up' : '') + (live ? ' live' : '');
    el.dataset.suit = card.suit;
    if (card.spell) el.dataset.spell = card.spell;
    if (card.power) el.dataset.power = card.power;
    if (card.boss) el.dataset.boss = '';
    el.style.setProperty('--delay', `-${(card.id * 0.73) % 4}s`);
    el.innerHTML = `<div class="tilt"><div class="flip"><div class="back">${backArt}</div><div class="front">
      <div class="top">${'MT'.includes(card.suit) ? `<b class="word">${A.name(card)}</b>` : `<b>${A.rank(card.v)}</b>`}${A.pip(card.suit)}</div><div class="window">${A.picture(card)}<i class="chop">Also hit</i>${card.power ? `<b class="ribbon">${A.name(card)}</b>` : ''}</div><div class="tag">${tag}</div><div class="shine"></div></div></div></div><button class="hit"></button>`;
    el.querySelector('.hit').setAttribute('aria-label', label || title(card));
    el.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--ry', `${(x - 0.5) * 22}deg`);
      el.style.setProperty('--rx', `${(0.5 - y) * 18}deg`);
      el.style.setProperty('--mx', `${x * 100}%`);
      el.style.setProperty('--my', `${y * 100}%`);
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    return el;
  }
  const title = card => ('MT'.includes(card.suit) ? A.name(card) : `${A.name(card)}, ${A.rank(card.v)} of ${A.suit(card.suit)}`);

  function put(el, x, y, scale, z) {
    el.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    el.style.zIndex = z;
  }

  // What facing this card would do, shown at the bottom of the card.
  function outcome(card, r) {
    if (card.suit === 'D') return ['Equip', ''];
    if (card.suit === 'T') return ['Open', 'good'];
    if (card.suit === 'M') return [{ fireball: 'Burn the room', nova: `Deal ${Math.min(s.draw.length, G.CONFIG.novaCards)} more`, teleport: `Skip ${Math.min(s.draw.length, G.CONFIG.teleportCards)} cards` }[card.spell], ''];
    if (r.dead) return [r.kind === 'overdose' ? 'Deadly dose' : 'Deadly', 'dead'];
    if (r.kind === 'overdose') return [`Overdose, lose ${r.damage}`, 'bad'];
    if (r.kind === 'potion') return r.wasted ? ['No effect', 'bad'] : r.heal ? [`Heal ${r.heal}`, 'good'] : ['Full health', ''];
    const hurt = r.damage ? `Lose ${r.damage}` : 'No damage';
    if (r.coins) return [`${hurt}, find ${r.coins.join(' to ')} gold`, 'bad', `${hurt} <span>${A.coin}${r.coins.join('–')}</span>`];
    return [hurt, r.damage ? 'bad' : 'good'];
  }

  // Moves every card to where the state says it is. New cards come off the draw pile.
  function sync(jump) {
    const want = new Map();
    setPlaces(s.room.length);
    s.room.forEach((card, i) => { if (card) { const b = box(slots[i]); want.set(card.id, { card, x: b.x, y: b.y, w: b.w, z: 5, live: true }); } });
    if (s.weapon) {
      const b = box($('weapon')), arms = box($('weapon').parentElement), kills = s.weapon.slain;
      want.set(s.weapon.card.id, { card: s.weapon.card, x: b.x, y: b.y, w: b.w, z: 5 });
      const start = b.w * 0.5, step = Math.min(b.w * 0.3, (arms.w - b.w - start) / Math.max(1, kills.length - 1));
      kills.forEach((card, i) => want.set(card.id, { card, x: b.x + start + step * i, y: b.y + 6, w: b.w, z: 6 + i, kill: true }));
    }
    const p = box($('pile')), size = cardWidth();
    // The staff of scrying turns the top of the deck face up.
    const top = s.draw[s.draw.length - 1];
    if (top && s.weapon && s.weapon.card.power === 'scry') want.set(top.id, { card: top, x: p.x + 6, y: p.y - 6, w: p.w, z: 2, peek: true });
    for (const [id, el] of pool) if (!want.has(id)) {
      pool.delete(id);
      if (el.classList.contains('peek')) { el.classList.remove('up'); setTimeout(() => el.remove(), 400); } else drop(el);
    }
    // Without a mouse there is nothing to point with, so the Cleaver's usual second target stays marked.
    const monsters = s.room.filter(c => c && c.suit === 'S').sort((a, b) => a.v - b.v);
    const weakest = s.weapon && s.weapon.card.power === 'cleaver' && monsters.length > 1 ? monsters[0] : null;
    let n = 0;
    for (const [id, t] of want) {
      let el = pool.get(id), delay = 0;
      if (!el) {
        el = cardEl(t.card);
        el.querySelector('.hit').onclick = () => pick(id);
        // Pointing at a monster marks the one a Cleaver would hit with the same swing.
        const mark = on => { layer.querySelectorAll('.target').forEach(x => x.classList.remove('target')); if (on && !busy) pool.get(el.cleaves)?.classList.add('target'); };
        el.addEventListener('pointerenter', () => mark(true));
        el.addEventListener('pointerleave', () => mark(false));
        el.addEventListener('focusin', () => mark(true));
        el.addEventListener('focusout', () => mark(false));
        pool.set(id, el);
        layer.append(el);
        el.style.transition = 'none';
        put(el, p.x, p.y, p.w / size, 10);
        el.offsetWidth; // start from the pile
        delay = jump ? 0 : n++ * 90;
      }
      el.style.transition = jump ? 'none' : '';
      el.classList.toggle('live', !!t.live);
      el.classList.toggle('kills', !!t.kill);
      el.classList.toggle('peek', !!t.peek);
      const armed = !!s.weapon && id === s.weapon.card.id;
      el.classList.toggle('armed', armed);
      el.classList.toggle('charged', armed && G.canSacrifice(s));
      // The number on the held weapon is its power now, so it drops as the weapon wears down.
      const worn = armed && G.power(s.weapon) < t.card.v, rank = el.querySelector('.top b');
      el.classList.toggle('worn', worn);
      if (armed && rank.textContent !== A.rank(G.power(s.weapon))) {
        rank.textContent = A.rank(G.power(s.weapon));
        if (!jump) anim(rank, [{ transform: 'none' }, { transform: 'scale(1.7) rotate(-10deg)', offset: 0.3 }, { transform: 'none' }], 500);
      }
      if (armed) el.style.setProperty('--heat', Math.min(s.weapon.slain.length, G.CONFIG.sacrificeKills));
      const go = () => { if (pool.get(id) !== el) return; put(el, t.x, t.y, t.w / size, t.z); el.classList.add('up'); };
      delay ? setTimeout(go, calm.matches ? 0 : delay) : go();
      const seen = t.live ? G.foresee(s, t.card) : null;
      el.cleaves = seen && seen.cleave ? seen.cleave.card.id : null;
      el.classList.remove('target');
      el.classList.toggle('weakest', !!t.live && t.card === weakest);
      const [text, kind, html] = seen ? outcome(t.card, seen) : ['', ''];
      const tag = el.querySelector('.tag');
      if (html) tag.innerHTML = html; else tag.textContent = text;
      tag.className = 'tag ' + kind;
      tag.hidden = !t.live;
      const snaps = !!seen && !!seen.broke;
      el.querySelector('.crack')?.remove();
      if (snaps) el.querySelector('.window').insertAdjacentHTML('beforeend', A.crack);
      el.querySelector('.hit').setAttribute('aria-label', `${title(t.card)}. ${text}${snaps ? ', breaks your weapon' : ''}${seen && seen.cleave ? `, also hits ${title(seen.cleave.card)}` : ''}${t.card.power ? `. ${G.POWERS[t.card.power].text}` : ''}`);
      el.querySelector('.hit').title = t.card.power ? G.POWERS[t.card.power].text : '';
    }
    hud();
  }

  // A used card falls off the table.
  function drop(el) {
    el.classList.remove('live');
    el.style.zIndex = 30;
    const T = el.style.transform, turn = rnd(-40, 40);
    anim(el, [{ transform: T, opacity: 1 }, { transform: `${T} translate(${turn}px, 60%) rotate(${turn / 2}deg)`, opacity: 0 }], 420, { easing: 'ease-in', fill: 'forwards' }).then(() => el.remove());
  }

  // ---------- numbers and hints ----------
  const heart = on => `<svg viewBox="0 0 100 110" aria-hidden="true"><path d="M50 4c22 22 34 38 34 60a34 34 0 0 1-68 0C16 42 28 26 50 4z" fill="${on ? '#ff7a5c' : '#5e2f53'}"/>${on ? '<path d="M50 50c12 12 16 18 16 28a16 16 0 0 1-32 0c0-10 4-16 16-28z" fill="#ffd59a"/>' : ''}</svg>`;
  const RUN_WHY = {
    locked: 'You have used both runs in this dungeon.', twice: 'You ran from the last room, so you must face this one.',
    entered: '', last: '',
  };
  function hud() {
    $('where').textContent = `Dungeon ${s.dungeon}/${s.map.length}`;
    $('fx').textContent = s.where && ['room', 'lost', 'over'].includes(s.phase) ? `${G.DUNGEONS[s.where].name}: ${G.DUNGEONS[s.where].text}` : '';
    if (s.phase === 'room' && s.pulls.length) $('fx').insertAdjacentHTML('beforeend', ` <b class="claim">${A.pip('M')} Win to ${s.pulls.length === 1 ? 'claim a special weapon' : `choose 1 of ${s.pulls.length} special weapons`}</b>`);
    const left = G.CONFIG.lossesPerRun - s.losses;
    $('losses').innerHTML = Array.from({ length: G.CONFIG.lossesPerRun }, (_, i) => heart(i < left)).join('');
    $('losses').title = `${plural(left, 'torch').replace('torchs', 'torches')} left. Each loss puts one out.`;
    $('losses').setAttribute('role', 'img');
    $('losses').setAttribute('aria-label', $('losses').title);
    $('deckN').textContent = s.deck.length;
    $('gold').innerHTML = `${A.coin}<b>${s.gold}</b>`;
    $('gold').setAttribute('aria-label', `${s.gold} gold`);
    $('hpN').textContent = s.hp;
    $('bar').style.width = `${(s.hp / G.CONFIG.health) * 100}%`;
    $('hp').classList.toggle('low', s.hp <= 6 && s.phase === 'room');
    const pile = $('pile'), n = Math.min(4, Math.ceil(s.draw.length / 12));
    pile.classList.toggle('has', n > 0);
    pile.querySelectorAll('.back').forEach(b => b.remove());
    pile.insertAdjacentHTML('afterbegin', Array.from({ length: n }, (_, i) => `<div class="back" style="--i:${i}">${backArt}</div>`).join(''));
    $('left').textContent = s.draw.length || 'Empty';
    const why = G.runBlocked(s), todo = s.need - s.faced;
    $('run').disabled = !!why;
    const runs = G.runsLeft(s);
    $('run').textContent = runs < Infinity && s.phase === 'room' ? `Run (${runs} left)` : 'Run';
    const ready = G.canSacrifice(s), kills = s.weapon ? s.weapon.slain.length : 0;
    $('sacrifice').disabled = !ready;
    $('sacrifice').textContent = ready ? 'Sacrifice' : `Sacrifice ${kills}/${G.CONFIG.sacrificeKills}`;
    $('sacrifice').title = `Give up a weapon with ${G.CONFIG.sacrificeKills} kills. Win the dungeon to get a special weapon for it.`;
    $('hint').textContent = (why && RUN_WHY[why] && !s.faced ? RUN_WHY[why] : `Face ${todo} more ${todo === 1 ? 'card' : 'cards'}.`) + note(ready);
  }
  // The one thing most worth knowing right now, after how many cards are left to face.
  function note(ready) {
    const { suit, n } = s.streak, w = s.weapon;
    if (suit === 'H' && n >= G.CONFIG.overdose - 1) return ' Another potion now is an overdose.';
    if (s.room.some(c => c && c.boss)) return ' The dragon cannot be left behind.';
    if (!s.draw.length && s.room.filter(Boolean).length - (s.need - s.faced) === 1) return ' This is the last room, so one card is left behind.';
    if (ready) return ' Sacrifice your weapon, then win to get a special one.';
    if (suit === 'C') return ' Another trap now also turns up coins.';
    if (w && w.card.power === 'blood' && w.used) return ` Bloodthirster now breaks on monsters above ${A.rank(G.power(w))}.`;
    if (w && w.card.power && !w.slain.length) return ` ${A.name(w.card)}: ${G.POWERS[w.card.power].text}`;
    return w && G.power(w) < 14 ? ` Your weapon breaks on monsters above ${A.rank(G.power(w))}.` : '';
  }

  // ---------- effects ----------
  function bits(x, y, colours, count, spread = 90) {
    if (calm.matches) return;
    for (let i = 0; i < count; i++) {
      const b = document.createElement('i'), a = rnd(0, 6.28), d = rnd(spread * 0.4, spread), k = rnd(0.6, 1.6);
      b.className = 'bit';
      b.style.cssText = `left:${x - 5}px;top:${y - 5}px;background:${colours[i % colours.length]}`;
      fxl.append(b);
      anim(b, [{ transform: `scale(${k})`, opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 40}px) rotate(${rnd(-300, 300)}deg) scale(0)`, opacity: 1 }], rnd(450, 800)).then(() => b.remove());
    }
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
  const COLOURS = { S: ['#8d6be0', '#cbb7ff', '#6345b5'], C: ['#3fae93', '#a9ecd9', '#26806c'], D: ['#eef3f6', '#ffe08a', '#7fc4f0'], H: ['#ff4d5e', '#ffb3a6', '#fff'], fire: ['#ff5a3c', '#ffc24d', '#fff3c9'], ice: ['#fff', '#bfe9ff', '#6cc3f2'], gold: ['#ffd35c', '#ffe08a', '#fff'], warp: ['#f7b6ff', '#b04fd0', '#fff'], sick: ['#b9e04a', '#6f9e2a', '#e6ff9c'], blood: ['#ff4d5e', '#b3202f', '#ffb3a6'] };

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
    float(b.cx, b.cy, 'Left behind', '#9df0c9');
    ring(b.cx, b.cy, '#9df0c9', b.w * 1.8);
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

  // A card burns away from the bottom up.
  async function burn(el, colours = COLOURS.fire) {
    const b = box(el);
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
    float(b.cx + b.w * 0.35, b.y + b.h * 0.2, COMBO[n] || `Rampage ×${n}`, full ? '#ffd35c' : '#fff', Math.min(1.5, 0.75 + n * 0.12));
    bits(b.cx, b.cy, full ? COLOURS.fire : COLOURS.D, 6 + n * 6, 60 + n * 25);
    ring(b.cx, b.cy, full ? '#ffd35c' : '#fff', b.w * (1.2 + n * 0.35));
    if (full) setTimeout(() => ring(b.cx, b.cy, '#ff5a3c', b.w * (1.6 + n * 0.35), 750), 120);
    shake(n, false);
    anim(el.querySelector('.tilt'), [{ transform: 'none' }, { transform: `scale(${1 + n * 0.05}) rotate(-${3 + n}deg)`, offset: 0.3 }, { transform: 'none' }], 420);
  }

  // Coins hop from a place on the table up to the purse.
  async function coins(b, n) {
    const to = box($('gold')), old = s.gold - n;
    float(b.cx, b.cy, `+${n} gold`, '#ffd35c');
    if (!calm.matches) await Promise.all(Array.from({ length: n }, async (_, i) => {
      const e = add('loose', `left:${b.cx - 13}px;top:${b.cy - 13}px`, A.coin), x = rnd(-60, 60);
      await anim(e, [{ transform: 'scale(.3)' }, { transform: `translate(${x}px, ${rnd(-90, -50)}px) scale(1.2)`, offset: 0.35, easing: 'ease-in' }, { transform: `translate(${to.cx - b.cx}px, ${to.cy - b.cy}px) scale(.7)` }], 640, { delay: i * 80, fill: 'backwards' });
      e.remove();
      $('gold').lastChild.textContent = old + i + 1;
      anim($('gold'), [{ transform: 'scale(1.25)' }, { transform: 'none' }], 200);
    }));
    $('gold').lastChild.textContent = s.gold;
  }

  const hearts = r => { const hp = box($('hp').firstElementChild); shake(r.damage); float(hp.cx + 60, hp.cy, `−${r.damage}`, '#ff8a8a'); };

  const slash = b => {
    const cut = add('slash', `left:${b.cx - b.w * 0.75}px;top:${b.cy - 4}px;width:${b.w * 1.5}px`);
    anim(cut, [{ transform: 'rotate(-48deg) scaleX(0)' }, { transform: 'rotate(-48deg) scaleX(1)', offset: 0.4 }, { transform: 'rotate(-48deg) scale(1.1, 0)' }], 280).then(() => cut.remove());
  };
  const recoil = tilt => anim(tilt, [{ transform: 'none' }, { transform: 'translate(8px,-6px) rotate(6deg) scale(.95)' }, { transform: 'translate(-4px,3px) rotate(-3deg)' }, { transform: 'none' }], 300);

  // One animation per kind of card. `held` is the weapon card you had before.
  const SHOW = {
    async monster(r, el, b, tilt, held) {
      if (r.withWeapon) {
        anim(pool.get(held.id).querySelector('.tilt'), [{ transform: 'none' }, { transform: 'translateY(-24px) rotate(-16deg)', offset: 0.35 }, { transform: 'none' }], 380);
        await wait(110);
        slash(b);
        recoil(tilt);
      } else await anim(tilt, [{ transform: 'none' }, { transform: 'translateY(-20px) scale(1.08)', offset: 0.4 }, { transform: 'translateY(34px) scale(1.2)' }], 260, { easing: 'ease-in' });
      bits(b.cx, b.cy, r.loose ? COLOURS.blood : COLOURS.S, r.loose ? 26 : 14);
      if (r.cleave) {
        await wait(150);
        const el2 = pool.get(r.cleave.card.id), b2 = box(el2);
        el2.classList.remove('live');
        slash(b2);
        recoil(el2.querySelector('.tilt'));
        bits(b2.cx, b2.cy, COLOURS.S, 14);
        float(b2.cx, b2.cy, 'Cleaved', '#ffe08a');
      }
      if (r.broke) { shatter(held.id); const w = box($('weapon')); float(w.cx, w.cy, 'Broken', '#fff'); }
      if (r.damage) hearts(r); else float(b.cx, b.cy, r.loose ? 'Drained' : 'Blocked', r.loose ? '#ff8a8a' : '#fff');
      hudHealth();
      await wait(r.broke ? 420 : r.withWeapon ? 240 : 120);
    },
    async trap(r, el, b, tilt) {
      await anim(tilt, [{ transform: 'none' }, { transform: 'scale(.9)', offset: 0.55 }, { transform: 'scale(1.22)' }], 280, { easing: 'ease-in' });
      bits(b.cx, b.cy, COLOURS.C, 14);
      if (r.damage) hearts(r);
      hudHealth();
      if (r.coins) await coins(b, r.coins); else await wait(140);
    },
    async overdose(r, el, b, tilt) {
      await anim(tilt, [0, -10, 10, -14, 14, 0].map(a => ({ transform: `translateY(-14px) rotate(${a}deg) scale(${1 + Math.abs(a) / 80})` })), 420, { easing: 'linear' });
      bits(b.cx, b.cy, COLOURS.sick, 26, 130);
      ring(b.cx, b.cy, '#b9e04a', b.w * 2);
      float(b.cx, b.cy, 'Overdose', '#d6f06a');
      hearts(r);
      hudHealth();
      // The whole room swims for a moment.
      anim($('room'), [0, 2, -2, 1, 0].map(a => ({ transform: `rotate(${a}deg)`, filter: `hue-rotate(${a * 25}deg)` })), 600, { easing: 'ease-in-out' });
      await wait(300);
    },
    async potion(r, el, b, tilt) {
      const hp = box($('hp').firstElementChild);
      await anim(tilt, [{ transform: 'none' }, { transform: 'translateY(-18px) rotate(-14deg)' }, { transform: 'translateY(-18px) rotate(12deg)' }, { transform: 'translateY(-14px) rotate(0)' }], 300);
      if (!r.heal) return float(b.cx, b.cy, r.wasted ? 'No effect' : 'Full health', '#fff');
      for (let i = 0; i < (calm.matches ? 0 : 9); i++) {
        const d = add('bit', `border-radius:50%;background:${COLOURS.H[i % 2]};left:${b.cx - 5}px;top:${b.cy - 5}px`);
        const x = hp.cx - b.cx, y = hp.cy - b.cy;
        anim(d, [{ transform: 'scale(1.4)' }, { transform: `translate(${x * 0.3 + rnd(-60, 60)}px, ${y * 0.3 + rnd(-60, 20)}px) scale(1.7)`, offset: 0.45 }, { transform: `translate(${x}px, ${y}px) scale(.5)` }], 520, { delay: i * 25, fill: 'backwards', easing: 'ease-in-out' }).then(() => d.remove());
      }
      await wait(480);
      float(hp.cx + 60, hp.cy, `+${r.heal}`, '#9df0c9');
      anim($('hp').firstElementChild, [{ transform: 'scale(1.5)' }, { transform: 'none' }], 350);
      hudHealth();
    },
    async weapon(r, el, b, tilt) {
      bits(b.cx, b.cy, COLOURS.D, 10, 70);
      await anim(tilt, [{ transform: 'none' }, { transform: 'translateY(-16px) rotate(-8deg) scale(1.1)' }, { transform: 'none' }], 240);
    },
    async fireball(r, el, b, tilt) {
      await anim(tilt, [{ transform: 'none' }, { transform: 'scale(.9) rotate(-5deg)' }, { transform: 'scale(1.25) rotate(5deg)' }], 340);
      const room = box($('room'));
      ring(room.cx, room.cy, '#ffc24d', room.w * 1.3);
      ring(room.cx, room.cy, '#ff5a3c', room.w, 750);
      shake(3);
      bits(b.cx, b.cy, COLOURS.fire, 24, 170);
      const all = [r.card, ...r.gone].map(c => { const e = pool.get(c.id); pool.delete(c.id); return e; });
      await Promise.all(all.map(async (e, i) => { await wait(i * 90); await burn(e); }));
    },
    async nova(r, el, b, tilt) {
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
    async teleport(r, el, b, tilt) {
      const p = box($('pile'));
      anim(tilt, [{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'scale(1.12)' }], 760);
      ring(b.cx, b.cy, '#f7b6ff', b.w * 2.4, 800);
      r.gone.forEach((_, i) => {
        const e = add('back flying', `left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px;--w:${p.w}px`, backArt);
        anim(e, [{ transform: 'none', opacity: 1 }, { transform: `translate(${b.cx - p.cx}px, ${b.cy - p.cy}px) rotate(${rnd(200, 420)}deg) scale(0)`, opacity: 1 }], 480, { delay: i * 75, easing: 'ease-in', fill: 'backwards' }).then(() => e.remove());
      });
      $('left').textContent = s.draw.length || 'Empty';
      await wait(420 + r.gone.length * 75);
      bits(b.cx, b.cy, COLOURS.warp, 16);
    },
    async treasure(r, el, b, tilt) {
      await anim(tilt, [0, -7, 7, -9, 9, 0].map(a => ({ transform: `rotate(${a}deg) scale(${1 + Math.abs(a) / 90})` })), 480, { easing: 'linear' });
      bits(b.cx, b.cy, COLOURS.gold, 28, 190);
      // The found card grows out of the chest, waits, then flies to the deck button.
      const card = cardEl(r.found, { up: true }), size = cardWidth(), to = box($('deckBtn')), mid = box(board);
      const k = Math.min(1.5, (mid.h * 0.6) / (size * 1.4)), x = mid.w / 2 - (size * k) / 2, y = mid.h * 0.42 - size * 0.7 * k;
      card.style.zIndex = 45;
      fxl.append(card);
      const at = (px, py, sc) => ({ transform: `translate(${px}px, ${py}px) scale(${sc})` });
      float(mid.w / 2, y - 8, 'Added to your deck', '#ffe08a');
      if (calm.matches) await new Promise(ok => setTimeout(ok, 900));
      await anim(card, [at(b.cx, b.cy, 0), { ...at(x, y, k), offset: 0.3 }, { ...at(x, y, k), offset: 0.75, easing: 'ease-in' }, at(to.cx, to.cy, 0)], 1700, { easing: 'ease-out' });
      card.remove();
      $('deckN').textContent = s.deck.length;
      anim($('deckBtn'), [{ transform: 'scale(1.2)' }, { transform: 'none' }], 300);
    },
  };

  async function show(r, el, held) {
    el.classList.remove('live');
    el.style.zIndex = 30;
    await SHOW[r.kind](r, el, box(el), el.querySelector('.tilt'), held);
  }
  function hudHealth() {
    $('hpN').textContent = s.hp;
    $('bar').style.width = `${(s.hp / G.CONFIG.health) * 100}%`;
  }

  // ---------- turns ----------
  // Ends an animation. A resize during it left cards in the old places, so line them up again.
  function free() {
    busy = false;
    if (resized && s.phase === 'room') sync(true);
    resized = false;
  }
  const inPlay = () => !busy && s.phase === 'room' && !document.querySelector('dialog[open]');

  async function pick(id) {
    if (!inPlay()) return;
    const el = pool.get(id), before = s.draw.length, had = s.weapon ? s.weapon.slain.length : 0, held = s.weapon && s.weapon.card;
    const r = G.face(s, id);
    if (!r) return;
    busy = true;
    try {
      save();
      await show(r, el, held);
      if (s.phase === 'room') {
        sync();
        if (r.kind === 'monster' && r.kills > Math.max(had, 1)) setTimeout(combo, 260, r.kills);
        await wait(before !== s.draw.length ? 420 : 120);
      } else {
        // The dungeon is over: clear the table, then show what happens next.
        hudHealth();
        if (r.left && s.phase === 'loot') await leave(pool.get(r.left.id));
        for (const [k, c] of pool) { pool.delete(k); drop(c); }
        await wait(650);
        render();
      }
    } finally { free(); }
  }

  // The kills spiral into the weapon, which goes up in flames.
  async function sacrifice() {
    if (!inPlay() || !G.canSacrifice(s)) return;
    busy = true;
    try {
      const { card, slain } = G.sacrifice(s), el = pool.get(card.id), b = box(el);
      save();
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
        bits(b.cx, b.cy, COLOURS.fire, 6, 70 + i * 12);
      }));
      ring(b.cx, b.cy, '#ffd35c', b.w * 4, 800);
      ring(b.cx, b.cy, '#ff5a3c', b.w * 3, 650);
      shake(6, false);
      float(b.cx, b.y, 'Sacrificed', '#ffd35c', 1.2);
      await burn(el);
      // What is left is a star that goes up to wait for the win.
      const star = add('star', `left:${b.cx - 20}px;top:${b.cy - 20}px`, A.pip('M')), to = box($('fx'));
      hud();
      await anim(star, [{ transform: 'scale(0)' }, { transform: 'scale(1.6) rotate(140deg)', offset: 0.4 }, { transform: `translate(${to.x + 20 - b.cx}px, ${to.cy - b.cy}px) scale(.4) rotate(500deg)` }], 850, { easing: 'ease-in-out' });
      star.remove();
      sync();
    } finally { free(); }
  }

  async function runAway() {
    if (!inPlay() || G.runBlocked(s)) return;
    busy = true;
    try {
      const r = G.run(s), p = box($('pile')), size = cardWidth();
      save();
      r.cards.forEach((card, i) => {
        const el = pool.get(card.id);
        pool.delete(card.id);
        el.classList.remove('live', 'up');
        setTimeout(() => put(el, p.x, p.y, p.w / size, 1), calm.matches ? 0 : i * 60);
        setTimeout(() => el.remove(), calm.matches ? 0 : 620 + i * 60);
      });
      await wait(560);
      sync();
      await wait(420);
    } finally { free(); }
  }

  // ---------- between dungeons ----------
  const fan = '<div class="fan" data-fan></div>';
  const price = n => `${A.coin}${n}`;
  const small = card => `<b>${'MT'.includes(card.suit) ? A.name(card) : A.rank(card.v) + (card.power ? ` ${A.name(card)}` : '')}</b>`;
  const trimButton = c => {
    const cost = G.trimPrice(c), sell = cost < 0;
    return `<button class="mini${sell ? ' sell' : ''}" data-trim="${c.id}" ${cost > s.gold || !G.trimsLeft(s) ? 'disabled' : ''} aria-label="${sell ? 'Sell' : 'Remove'} ${title(c)} for ${Math.abs(cost)} gold">${small(c)}<span>${sell ? '+' : ''}${price(Math.abs(cost))}</span></button>`;
  };
  // The deck as small cards, one row per suit. In the shop each one is a button with a price.
  const deckRows = priced => [...'SCDHM'].map(suit => {
    const cards = s.deck.filter(c => c.suit === suit).sort((a, b) => a.v - b.v || a.id - b.id);
    if (!cards.length) return '';
    return `<div class="suit" data-suit="${suit}">${A.pip(suit)}<div>${cards.map(c => (priced
      ? trimButton(c)
      : `<span class="mini">${small(c)}</span>`)).join('')}</div></div>`;
  }).join('');
  // The starter sword: what you own, and the next tier for sale.
  const swordShelf = () => {
    const next = G.nextSword(s), own = G.CONFIG.swords[s.sword - 1];
    const tiers = G.CONFIG.swords.map((w, i) => `<span class="mini${i < s.sword ? '' : ' none'}" data-suit="D"><b>${w.v}</b></span>`).join('');
    return `<div><h3>Starter sword</h3><p>${own ? `You start every dungeon with your ${own.name.toLowerCase()}, worth ${own.v}.` : 'Start every dungeon with a sword in hand, even if the last one broke.'}</p></div>
      <div class="tiers" aria-label="Tier ${s.sword} of ${G.CONFIG.swords.length}">${tiers}</div>
      ${next ? `<button class="main" data-sword ${next.price > s.gold ? 'disabled' : ''}>${own ? 'Upgrade to' : 'Buy'} ${next.name.toLowerCase()} ${price(next.price)}</button>` : '<b>Best sword owned</b>'}`;
  };
  const RISK = { 1: 'Low risk', 2: 'Medium risk', 3: 'High risk' };

  // The weapons to choose from, or else everything a win put in your deck.
  const prizes = () => [...(s.loot.pulls || []), ...(s.loot.card && !s.loot.choose ? [s.loot.card] : [])];
  const SCREENS = {
    intro: () => `<div><h1>Dungeon card game</h1><p>The deck is the dungeon. Get through it alive, all the way to the dragon.</p></div>${fan}<button class="main" data-go>Set out</button>`,
    loot: () => `<div><h2>Dungeon ${s.dungeon - 1} cleared</h2><p>${s.loot.choose ? 'Your sacrifices are answered. Choose one weapon for your deck.' : (s.loot.pulls || []).length ? s.loot.card ? 'Your sacrifice is answered, and you also found a card.' : 'Your sacrifice is answered, and there is gold too.' : s.loot.card ? 'You found gold, and a card for your deck.' : 'You found gold.'}</p></div>${s.loot.place ? arrival() : GOLD()}${prizes().length ? fan : ''}${s.loot.choose ? '' : '<button class="main" data-shop>To the shop</button>'}`,
    lost: () => `<div><h2>The dungeon wins</h2><p>No loot, and ${s.added.length === 1 ? 'a monster joins' : 'monsters join'} your deck.${G.CONFIG.lossesPerRun - s.losses === 1 ? ' One more loss ends the run.' : ''}</p></div>${fan}<button class="main" data-shop>To the shop</button>`,
    shop: () => `<div class="wide"><h2>Shop</h2><p>New cards join your deck.</p>${fan}</div>
      <div class="wide sword">${swordShelf()}</div>
      <div class="wide"><h3>Remove or sell cards</h3><p>Pay to remove monsters and traps, or sell other cards for half their value. <b class="left">${G.trimsLeft(s) ? `${plural(G.trimsLeft(s), 'card')} left this visit.` : 'No more this visit.'}</b></p><div class="deck" data-deck>${deckRows(true)}</div></div>
      <div class="bar-end"><button data-undo ${undo.length ? '' : 'disabled'}>Undo</button><button class="main" data-leave>To the map</button></div>`,
    path: () => `${mapView({ gate: 'The road to the dragon', boss: 'The dragon waits' }[s.paths[0].key] || 'Choose your road')}<div class="paths">${s.paths.map(roadCard).join('')}</div>`,
    won: () => `<div><h2>The dragon is dead</h2><p>You cleared all ${s.map.length} dungeons with ${G.CONFIG.lossesPerRun - s.losses} of ${G.CONFIG.lossesPerRun} torches still burning.</p></div>${mapView()}<button class="main" data-new>Start a new run</button>`,
    over: () => `<div><h2>Your last torch is out</h2><p>You cleared ${plural(s.cleared, 'dungeon')} on this run.</p></div>${mapView()}<button class="main" data-new>Start a new run</button>`,
  };
  // ---------- the map ----------
  const LANES = 5;
  const spot = (col, lane) => ({ x: ((col + 0.5) / s.map.length) * 100, y: ((LANES - lane - 0.5) / LANES) * 100 });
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
        lines += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${done ? 'done' : road ? 'road' : open.has(k) ? '' : 'shut'}" ${road ? `data-risk="${G.DUNGEONS[s.paths[next.get(to)].key].risk}" data-i="${next.get(to)}"` : ''}/>`;
      }
      const state = walked.has(k) ? 'done' : i !== undefined ? 'next' : open.has(k) ? '' : 'shut';
      nodes += `<button class="node ${state} ${kind}" style="left:${a.x}%;top:${a.y}%" data-place="${kind}" ${i !== undefined ? `data-i="${i}" data-risk="${G.DUNGEONS[s.paths[i].key].risk}"` : ''} aria-label="${G.PLACES[kind].name}. ${G.PLACES[kind].text}">${A.place(kind)}</button>`;
    }));
    const me = at ? spot(at.col, at.lane) : { x: 1.2, y: 50 };
    return `<div class="map">${heading ? `<div class="legend"><h2>${heading}</h2><p class="caption">${CAPTION}</p></div>` : ''}<div class="chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${nodes}<i class="pawn" style="left:${me.x}%;top:${me.y}%">${heart(true)}</i></div></div>`;
  }
  const pays = p => {
    if (p.place === 'boss') return '<p>Win here and you win the run.</p>';
    const l = G.CONFIG.loot[p.place === 'gate' ? 0 : p.lane];
    return `<p class="pay">${A.coin}<b>${l.gold.join(' to ')}</b>, ${p.place === 'vault' ? 'and a card' : `${Math.round(l.card * 100)}% chance of a card`}</p>`;
  };
  const monsters = list => list.map(v => `<span class="mini"><b>${A.rank(v)}</b>${A.pip('S')}</span>`).join('');
  const roadCard = (p, i) => {
    const d = G.DUNGEONS[p.key], one = s.paths.length === 1;
    return `<article data-risk="${d.risk}" data-i="${i}">${A.door(p.key)}<div><h3>${d.name}</h3>${one ? '' : `<p class="risk">${RISK[d.risk]}</p>`}<p>${d.text}</p></div>
      <div class="cost">${p.adds.length ? `<p class="adds" data-suit="S">Adds ${monsters(p.adds)}</p>` : ''}<p class="adds" data-suit="S">If you lose ${monsters(G.lossCards(d.risk))}</p></div>
      <div class="goal">${A.place(p.place)}<div><p>${placeText(p.place)}</p>${pays(p)}</div></div>
      <button class="main" data-path="${i}" aria-label="Enter ${d.name}, the road to the ${G.PLACES[p.place].name}">Enter</button></article>`;
  };
  // Lights up a road on the map together with its card.
  function light(i) {
    screen.querySelectorAll('.lit').forEach(x => x.classList.remove('lit'));
    if (i !== undefined) screen.querySelectorAll(`[data-i="${i}"]`).forEach(x => x.classList.add('lit'));
  }
  for (const type of ['pointerover', 'focusin']) screen.addEventListener(type, e => {
    if (s.phase !== 'path' || busy) return;
    const node = e.target.closest('.node'), on = e.target.closest('[data-i]');
    light(on ? on.dataset.i : undefined);
    const caption = screen.querySelector('.caption');
    if (caption) caption.innerHTML = node ? placeText(node.dataset.place) : CAPTION;
  });
  // The torch walks the chosen road, then the dungeon starts.
  async function travel(i) {
    const p = s.paths[i], pawn = screen.querySelector('.pawn'), to = spot(p.col, p.lane);
    busy = true;
    try {
      light(i);
      screen.querySelector('.map').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
      const from = { left: pawn.style.left, top: pawn.style.top };
      await anim(pawn, [from, { left: `${to.x}%`, top: `${to.y}%` }], 850, { easing: 'ease-in-out', fill: 'forwards' });
      const node = screen.querySelector(`.node[data-i="${i}"]`), b = box(node);
      ring(b.cx, b.cy, '#ff7a5c', b.w * 4);
      await anim(node, [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], 260);
    } finally { busy = false; }
    begin(() => G.choose(s, i));
  }
  // Where the win took you, shown with the loot.
  const arrival = () => {
    const k = s.loot.place, own = G.CONFIG.swords[s.sword - 1];
    return `<div class="goal haul">${A.place(k)}<div><h3>You reach the ${G.PLACES[k].name.toLowerCase()}</h3><p>${k === 'forge' ? (s.loot.forged ? `Your starter sword is now ${/^[aeiou]/i.test(own.name) ? 'an' : 'a'} ${own.name.toLowerCase()}, worth ${own.v}.` : `Your sword is already the best, so the forge pays ${G.CONFIG.forgeGold} gold.`) : G.PLACES[k].text}</p></div>${GOLD()}</div>`;
  };
  const GOLD = () => `<div class="gold">${A.coin}<b data-count>+${s.loot.gold}</b></div>`;

  const TEACH = [
    [{ id: 1, suit: 'S', v: 13 }, 'Monsters cost health equal to their value.'],
    [{ id: 2, suit: 'D', v: 9 }, 'Weapons block, but wear down with each kill.'],
    [{ id: 3, suit: 'C', v: 6 }, 'Traps cost half, and weapons do not help.'],
    [{ id: 4, suit: 'H', v: 7 }, 'Potions heal. One works per room.'],
  ];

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
    const row = screen.querySelector('[data-fan]');
    const list = { intro: TEACH, loot: s.loot ? prizes().map(c => [c, '']) : [], lost: s.added.map(c => [c, '']), shop: s.shop.map(c => [c, '']) }[s.phase];
    if (row) list.forEach(([card, text], i) => {
      const cell = document.createElement('div');
      row.append(cell);
      if (!card) { cell.innerHTML = '<div class="slot"><span>Sold</span></div>'; return; }
      const shop = s.phase === 'shop', cost = shop && G.buyPrice(card);
      const el = cardEl(card, { live: true, up: still, label: shop ? `Buy ${title(card)} for ${cost} gold` : '' });
      cell.append(el);
      const about = text || (card.spell && G.SPELLS[card.spell].text) || (card.power && G.POWERS[card.power].text);
      if (about) cell.insertAdjacentHTML('beforeend', `<p>${about}</p>`);
      // A weapon won by sacrifice trembles before it turns over.
      const slow = card.power && s.phase === 'loot' && !calm.matches;
      if (slow) setTimeout(async () => {
        await anim(el.querySelector('.tilt'), Array.from({ length: 13 }, (_, k) => ({ transform: `rotate(${k === 12 ? 0 : (k % 2 ? 1 : -1) * k * 0.7}deg) scale(${1 + k * 0.012})` })), 900, { easing: 'linear' });
        if (!el.isConnected) return;
        el.classList.add('up');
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
    for (let i = 1; i <= to && el.isConnected; i++) { put(i); await wait(38); }
    if (el.isConnected) anim(el.parentElement, [{ transform: 'scale(1.2)' }, { transform: 'none' }], 300);
  }

  const spark = (el, colours, n, spread) => { const b = box(el); bits(b.cx, b.cy, colours, n, spread); };

  // Takes one special weapon; the others crumble.
  async function take(card, el) {
    if (busy || !el.classList.contains('up') || !G.takeWeapon(s, card.id)) return;
    busy = true;
    try {
      save();
      const others = [...screen.querySelectorAll('.fan .card')].filter(x => x !== el);
      el.classList.remove('live');
      const b = box(el);
      ring(b.cx, b.cy, '#ffd35c', b.w * 2.6, 700);
      bits(b.cx, b.cy, COLOURS.gold, 22, 160);
      anim(el.querySelector('.tilt'), [{ transform: 'none' }, { transform: 'scale(1.12)', offset: 0.4 }, { transform: 'none' }], 600);
      await Promise.all([...others.map(x => burn(x)), wait(600)]);
      $('deckN').textContent = s.deck.length;
      anim($('deckBtn'), [{ transform: 'scale(1.2)' }, { transform: 'none' }], 300);
    } finally { busy = false; render(true); }
  }

  async function buy(card, el) {
    if (busy) return;
    const before = JSON.stringify(s);
    if (!G.buy(s, card.id)) return;
    undo.push(before);
    busy = true;
    try {
      save();
      const from = el.getBoundingClientRect(), to = $('deckBtn').getBoundingClientRect();
      el.classList.remove('live');
      el.style.zIndex = 30;
      spark(el, COLOURS.gold, 16, 120);
      await anim(el, [{ transform: 'none' }, { transform: 'translateY(-16px) scale(1.06)', offset: 0.35 }, { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(.12)` }], 560, { easing: 'ease-in', fill: 'forwards' });
      anim($('deckBtn'), [{ transform: 'scale(1.2)' }, { transform: 'none' }], 300);
    } finally { busy = false; render(true); }
  }

  async function trim(id, el) {
    if (busy) return;
    const before = JSON.stringify(s), old = s.gold;
    if (!G.trim(s, id)) return;
    const sold = s.gold > old;
    undo.push(before);
    busy = true;
    try {
      save();
      spark(el, sold ? COLOURS.gold : COLOURS.fire, 14, 90);
      if (sold) coins(box(el), s.gold - old);
      await anim(el, [{ transform: 'scale(1)', clipPath: 'inset(-20% -20% 0 -20%)' }, { transform: 'scale(1.25)', clipPath: 'inset(-20% -20% 0 -20%)', offset: 0.3 }, { transform: 'scale(1.25)', clipPath: 'inset(-20% -20% 110% -20%)' }], 340, { easing: 'ease-in', fill: 'forwards' });
    } finally { busy = false; render(true); }
  }

  async function forge() {
    if (busy) return;
    const before = JSON.stringify(s);
    if (!G.buySword(s)) return;
    undo.push(before);
    busy = true;
    try {
      save();
      const mark = screen.querySelectorAll('.tiers .mini')[s.sword - 1];
      mark.classList.remove('none');
      spark(mark, COLOURS.gold, 18, 110);
      await anim(mark, [{ transform: 'scale(1)' }, { transform: 'scale(1.6) rotate(-10deg)', offset: 0.4 }, { transform: 'none' }], 450);
    } finally { busy = false; render(true); }
  }

  screen.addEventListener('click', e => {
    if (busy) return;
    const on = q => e.target.closest(`[data-${q}]`);
    if (on('new')) { s = G.newRun(); save(); render(); }
    else if (on('go')) { G.begin(s); save(); render(); }
    else if (on('path')) travel(Number(on('path').dataset.path));
    else if (on('shop')) { G.openShop(s); save(); render(); }
    else if (on('leave')) { G.leaveShop(s); save(); render(); }
    else if (on('undo') && undo.length) { s = JSON.parse(undo.pop()); save(); render(true); }
    else if (on('sword')) forge();
    else if (on('trim')) trim(Number(on('trim').dataset.trim), on('trim'));
  });
  async function begin(step) {
    busy = true;
    try { step(); save(); render(); await wait(500); } finally { free(); }
  }

  // ---------- dialogs, keys, saving ----------
  $('run').onclick = runAway;
  $('sacrifice').onclick = sacrifice;
  $('rulesBtn').onclick = () => $('rules').showModal();
  $('deckBtn').onclick = () => {
    $('deckGrid').innerHTML = deckRows(false);
    $('deckNote').textContent = `${plural(s.deck.length, 'card')} that you keep between dungeons.`;
    $('deckView').showModal();
  };
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));
  $('restart').onclick = () => { if (busy) return; $('rules').close(); s = G.newRun(); save(); render(); };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || !inPlay()) return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '8') { const c = s.room[k - 1]; if (c) pick(c.id); }
    else if (k === 'r') runAway();
    else if (k === 's') sacrifice();
  });

  const hot = self.claude?.hot;
  function save() { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch {} }
  function load() { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } }
  hot?.snapshot?.(() => ({ s }));

  function boot(data) {
    const old = data?.s || load();
    // Runs saved before a new field existed still load, but a run from before the map starts over.
    s = old?.map && (SCREENS[old.phase] || old.phase === 'room') ? { ...G.newRun(), ...old } : G.newRun();
    render();
    const ro = new ResizeObserver(() => { if (busy) resized = true; else if (s.phase === 'room') sync(true); });
    ro.observe(board);
  }
  hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
