// The page around the game: what it shows on top, and its buttons. The game is game.wasm, and it talks
// through window.snowman (see host_js.go). It calls onSnowman whenever something shown here has changed.
const $ = id => document.getElementById(id), store = { get: k => { try { return localStorage.getItem('snowman-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('snowman-' + k, v); } catch {} } };
const LEVELS = ['Autumn', 'Winter', 'Spring', 'Midsummer'];
let now = {}, menu = true, chosen = 0, asBot = false, hintFor = '', hintUntil = 0;
// A level somebody made: { name, author, season, rows, best, by }. `from` is where he goes back to: 'link' or 'editor'.
let own = null, from = '';

const CARROT = document.querySelector('.purse svg').outerHTML, HELP = [['parcel', 'Parcel', 'Snow and sand'], ['volley', 'Snowball strike', 'Seven giants ahead of you'], ['copter', 'Helicopter', 'Ten seconds of cover'], ['storm', 'Snowstorm', 'Everybody in sight']];
$('streak').innerHTML = HELP.map(([id, name]) => `<span title="${name}"><img src="sprites/${id}.png" alt="${name}"><b></b></span>`).join('');

// The game waits until this returns, so nothing in here may call snowman: that would never end. Use setTimeout.
window.onSnowman = s => {
  const was = now; now = s;
  document.body.dataset.season = s.season;
  document.body.dataset.state = s.painting ? 'painting' : menu ? 'menu' : 'play';
  if (menu && !s.painting) { $('load').hidden = true; $('choose').hidden = false; }
  const off = idle();
  $('hud').hidden = $('streak').hidden = off; $('pad').hidden = off || !fingers() || s.state === 'won' || s.state === 'lost' && !s.rescue;
  $('where').textContent = s.level;
  fill($('snow'), s.full); fill($('lives'), Math.max(3, s.lives)); $('snow').setAttribute('aria-valuemax', s.full);
  [...$('snow').children].forEach((x, i) => x.classList.toggle('on', i < s.snow));
  $('snow').classList.toggle('low', s.snow <= 3); $('snow').setAttribute('aria-valuenow', s.snow);
  [...$('lives').children].forEach((x, i) => x.classList.toggle('gone', i >= s.lives)); $('lives').setAttribute('aria-label', `${s.lives} lives left`);
  $('carrots').textContent = `${s.carrots}/${s.of}`;
  // The clock wears the medal that this time would still get, and says until when.
  const m = s.state === 'won' ? s.medal : s.medals.findLastIndex(x => x && s.time <= x) + 1;
  $('time').textContent = clock(s.time); $('worth').className = `medal m${m}`; $('worth').hidden = !s.medals[0]; $('until').textContent = m && s.state !== 'won' ? clock(s.medals[m - 1]) : '';
  $('clock').classList.toggle('soon', m > 0 && s.state === 'playing' && s.medals[m - 1] - s.time < 5);
  streak(s, was, off); combo(s, was, off); Net.mates(s, off);
  document.querySelector('[data-hold=trick]').hidden = !s.riding;
  document.querySelector('[data-hold=saber]').classList.toggle('none', !s.blade); document.querySelector('[data-hold=gun]').classList.toggle('none', !s.gun);
  $('sand').style.setProperty('--left', s.sand); $('sand').setAttribute('aria-valuenow', Math.round(s.sand * 100)); $('sand').classList.toggle('back', s.back);
  if (s.driver !== 'human' && !menu) byBot = true;
  $('ai').setAttribute('aria-pressed', s.driver === 'bot'); $('ai').textContent = s.driver === 'bot' ? 'The AI plays' : 'Let the AI play';
  document.querySelectorAll('.soundBtn').forEach(b => b.setAttribute('aria-pressed', s.sound));
  if (off || !s.paused) $('pause').hidden = true;
  if (!off && s.driver === 'human' && !s.back && was.level === s.level && s.snow < was.snow) Pad.rumble(s.snow ? 180 : 450, s.snow ? 0.6 : 1);
  if (hintFor !== s.level + s.number && !s.painting) { hintFor = s.level + s.number; hintUntil = performance.now() + 9000; setTimeout(say, 9100); }
  say();
  const won = s.state === 'won' && !off;
  if (won && was.state !== 'won') setTimeout(finish, 1300);
  const lost = s.state === 'lost', over = lost && !s.rescue; // he may still turn back time
  if (over && (was.state !== 'lost' || was.rescue)) setTimeout(menu ? again : grilled, was.rescue ? 500 : 1700);
  if (!won && !lost) $('end').hidden = true;
  $('ai').hidden = lost; $('sand').hidden = document.querySelector('[data-hold=rewind]').hidden = !!s.mates;
};
// The top of the page can take one line or two. What hangs below it moves along.
new ResizeObserver(() => { const h = $('hud').offsetHeight; if (h) document.body.style.setProperty('--hud', h + 'px'); }).observe($('hud'));
// Which controls he has: a controller while one is in use, or else fingers or keys.
const fingers = () => !Pad.on && matchMedia('(pointer: coarse)').matches;
const idle = () => menu || editing() || !$('trip').hidden;
const fill = (box, n) => { while (box.children.length < n) box.append(document.createElement('i')); while (box.children.length > n) box.lastChild.remove(); };
// What a killstreak has earned, and how far it is to the next help.
function streak(s, was, off) {
  const round = s.streak ? (s.streak - 1) % 10 + 1 : 0, has = i => s.earned >> i & 1;
  [...$('streak').children].forEach((x, i) => {
    x.className = [has(i) && 'has', s.ready === i && 'ready', s.active >> i & 1 && 'active'].filter(Boolean).join(' ');
    x.style.setProperty('--done', has(i) ? 1 : Math.min(1, round / s.prices[i])); x.lastChild.textContent = has(i) ? (s.ready === i ? Pad.on ? Pad.name('call') : 'G' : '✓') : s.prices[i];
  });
  const call = document.querySelector('[data-hold=call]'); call.classList.toggle('none', s.ready < 0); call.hidden = s.ready < 0 && s.riding; // the trick button takes its place
  call.firstChild.src = `sprites/${HELP[Math.max(0, s.ready)][0]}.png`;
  if (off || s.back || was.back || !('earned' in was) || was.level !== s.level) return;
  const fresh = s.earned & ~was.earned;
  if (fresh) { const i = 31 - Math.clz32(fresh); shout(`${s.streak} in a row!`, `${HELP[i][1]} ready`, HELP[i][0]); }
  else if (s.active & ~was.active) { const i = 31 - Math.clz32(s.active & ~was.active); shout(HELP[i][1] + '!', HELP[i][2], HELP[i][0]); }
  else if (was.streak >= s.prices[0] && !s.streak && s.state === 'playing') shout('Streak lost', `${was.streak} in a row`, '');
}
// The tricks he is in the middle of, and what became of them.
function combo(s, was, off) {
  const b = $('combo'), c = s.combo, same = was.level === s.level && !s.back;
  if (off || s.back || s.state !== 'playing') { b.hidden = true; return; }
  if (c?.links) { clearTimeout(combo.t); b.hidden = false; b.className = ''; b.firstChild.textContent = c.names.join(' + '); b.lastChild.textContent = `${c.points.toLocaleString('en')} × ${c.links}`; return; }
  if (s.fell && !was.fell && same) { b.hidden = false; b.className = 'bad'; b.firstChild.textContent = was.combo?.names.join(' + ') || ''; b.lastChild.textContent = 'Fell off!'; clearTimeout(combo.t); combo.t = setTimeout(() => { b.hidden = true; }, 1500); return; }
  if (!was.combo?.links || !same) { if (!same) b.hidden = true; return; }
  if (s.score <= was.score) return;
  b.className = 'good'; b.lastChild.textContent = `${(s.score - was.score).toLocaleString('en')} points!`;
  clearTimeout(combo.t); combo.t = setTimeout(() => { b.hidden = true; }, 1500);
}
function shout(big, small, pic) {
  const b = $('shout'); b.hidden = false; b.innerHTML = `${pic ? `<img src="sprites/${pic}.png" alt="">` : ''}<div><b>${big}</b><span>${small}</span></div>`;
  b.style.animation = 'none'; b.offsetWidth; b.style.animation = ''; clearTimeout(shout.t); shout.t = setTimeout(() => { b.hidden = true; }, 2100);
}
function say() {
  const s = now, touch = fingers(), words = idle() || s.painting || s.back || s.state === 'won' ? ''
    : s.mates && Net.hint(s) ? Net.hint(s) : s.rescue ? `Melted! ${Pad.on ? `Hold ${Pad.name('rewind')}` : touch ? 'Hold the hourglass' : 'Hold R'} to turn back time${s.state === 'lost' ? ', or you will be grilled!' : '.'}` : s.state === 'lost' ? '' : s.driver === 'agent' ? 'Someone else’s AI has the controls. Time stands still while it thinks. Press anything to take over.'
    : s.tip ? Pad.on ? Pad.tell(TIPS[s.tip][2]) : TIPS[s.tip][touch ? 1 : 0] : performance.now() < hintUntil ? s.hint : s.state === 'melted' ? `Melted! Back to the last lantern. ${s.lives === 1 ? 'This is your last try.' : `${s.lives} tries left.`}` : s.sun === 'staring' ? 'The sun is staring! Into the shade!' : s.sun === 'waking' ? 'The sun is waking up…' : '';
  $('say').hidden = !words; $('say').textContent = words || '';
}
// Moves nobody has told him about yet, for keys, for fingers and for a controller.
const TIPS = {
  call: ['Your killstreak has earned help. Press G to call it in.', 'Your killstreak has earned help. Press its picture to call it in.', 'Your killstreak has earned help. Press {call} to call it in.'],
  wall: ['Jump at the wall and keep holding towards it: he runs up. Press Space on the wall to kick off.', 'Jump at the wall and keep holding towards it: he runs up. Press ▲ on the wall to kick off.', 'Jump at the wall and keep holding towards it: he runs up. Press {jump} on the wall to kick off.'],
  panel: ['Jump up in front of the boards and keep holding the arrow: he runs along them. Press Space to jump off.', 'Jump up in front of the boards and keep holding the arrow: he runs along them. Press ▲ to jump off.', 'Jump up in front of the boards and keep holding that way: he runs along them. Press {jump} to jump off.'],
  gun: ['Hold F to lock the smart pistol on to them. Let go to fire.', 'Hold the pistol to lock on to them. Let go to fire.', 'Hold {gun} to lock the smart pistol on to them. Let go to fire.'],
  back: ['Ouch! Hold R to turn back time.', 'Ouch! Hold the hourglass to turn back time.', 'Ouch! Hold {rewind} to turn back time.'],
  hook: ['Jump and hold V to hook the ring and swing. Let go to fly, or press Space to jump off it.', 'Jump and hold the hook to take the ring and swing. Let go to fly, or jump off it.', 'Jump and hold {hook} to hook the ring and swing. Let go to fly, or press {jump} to jump off it.'],
  saber: ['Press C to swing the lightsaber.', 'Press the green button to swing the lightsaber.', 'Press {saber} to swing the lightsaber.'],
  trick: ['In the air on the skateboard, press T for a flip. The arrows change it, and holding on makes a grab. Let go before you land!', 'In the air on the skateboard, press ★ for a flip. The arrows change it, and holding on makes a grab. Let go before you land!', 'In the air on the skateboard, press {trick} for a flip. The stick changes it, and holding on makes a grab. Let go before you land!'],
  board: ['Press B to ride the skateboard. It is fast, jumps far, and runs over chilis.', 'Press the skateboard to ride it. It is fast, jumps far, and runs over chilis.', 'Press {board} to ride the skateboard. It is fast, jumps far, and runs over chilis.'],
};
// The AI behind the title just starts over.
function again() { if (now.state !== 'lost' || !menu || editing()) return; own ? snowman.startLevel(Editor.text(own)) : snowman.start(chosen); snowman.drive('bot'); }
function grilled() {
  if (now.state !== 'lost' || now.rescue || idle()) return;
  const run = now.trip && Trip.over(), us = !!now.mates;
  if (us && Net.guest && !run) return Net.arrived();
  $('end').classList.add('lost'); $('endTitle').textContent = 'Hävisit, joten sinut grillataan';
  $('endText').textContent = us ? 'You lost, so now you are all being grilled.' : now.driver === 'human' ? 'You lost, so now you are being grilled.' : 'The AI lost, so now it is being grilled.';
  if (run) $('endText').textContent += ` ${run.trail.length} of 8 roads done, ${clock(run.ticks / 60)} on the way, and ${run.streak} foes in a row at best.`;
  $('learn').hidden = !run; if (run) $('endText').textContent += Trip.learned(run);
  $('next').hidden = $('dare').hidden = true; $('back').hidden = from !== 'editor'; $('again').textContent = run ? 'Another year' : 'Try again'; $('again').classList.add('main');
  $('again').hidden = Net.guest; if (Net.guest) $('endText').textContent += ' Your friend can start another year.';
  $('end').hidden = false; (Net.guest ? $('home') : $('again')).focus();
}
function finish() {
  if (now.state !== 'won' || idle()) return;
  if (now.trip) return Trip.home();
  $('end').classList.remove('lost'); $('learn').hidden = true; $('again').hidden = false; $('again').textContent = 'Again'; $('again').classList.remove('main');
  const last = now.number === LEVELS.length - 1, who = now.driver === 'human' ? 'You' : 'The AI';
  $('endTitle').textContent = last ? 'The sun has set' : `${now.level} is behind you`;
  $('endText').textContent = `${who} got home in ${clock(now.time)} with ${now.carrots} of ${now.of} carrots${now.melts ? ` and melted ${now.melts === 1 ? 'once' : now.melts + ' times'}` : ' and never melted'}.${last ? ' The snowman made it through the summer.' : ''}`;
  $('next').hidden = last || !!own; $('dare').hidden = $('back').hidden = true;
  $('endMedal').className = `medal big m${now.medal}`; $('endMedal').hidden = !!own;
  if (!own) {
    const key = 'best-' + now.number, best = +store.get(key) || 0, mine = now.driver === 'human' && !byBot;
    const goal = now.medals[now.medal]; // the next one up
    $('endText').textContent += now.medal === 3 ? ' That is gold!' : ` ${['', 'Bronze', 'Silver'][now.medal]}${now.medal ? ' for that, and' : ' For'} ${['bronze', 'silver', 'gold'][now.medal]} ${now.medal ? 'takes' : 'you need'} ${clock(goal)}.`;
    if (mine && (!best || now.time < best)) { store.set(key, now.time); store.set(key + '-medal', now.medal); $('endText').textContent += best ? ` New best time, ${clock(best - now.time)} faster!` : ''; } else if (best) $('endText').textContent += ` Your best is ${clock(best)}.`;
  }
  if (own) {
    // Only a run by hand from start to finish counts as a time to beat.
    const mine = now.driver === 'human' && !byBot, better = mine && (!own.best || now.seconds < own.best);
    $('endTitle').textContent = better && own.best ? `You beat ${own.by || 'the best time'}!` : own.name || 'Home!';
    if (own.best && !better) $('endText').textContent += ` The time to beat is ${time(own.best)}${own.by ? ` by ${own.by}` : ''}.`;
    if (better) { own.best = now.seconds; own.by = store.get('author') || ''; if (from === 'editor') Editor.keep(); }
    $('dare').hidden = !better; $('dare').textContent = from === 'editor' ? 'Share the level' : 'Share your time'; $('back').hidden = from !== 'editor';
  }
  $('end').hidden = false; [...$('end').querySelectorAll('button')].find(b => !b.hidden).focus();
}
const time = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, clock = s => { const t = Math.floor(s * 10 + 0.001); return `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`; }, editing = () => document.body.classList.contains('editing');
let byBot = false; // whether the AI has had the controls at any time in this run

function begin(level) {
  menu = false; Trip.shut(); snowman.calm(false); $('title').hidden = true; $('end').hidden = true; hintFor = ''; byBot = false; chosen = level;
  if (own) { const r = snowman.startLevel(Editor.text(own)); if (r?.error) return home(r.error); } else snowman.start(level);
  snowman.drive(asBot ? 'bot' : 'human'); focusGame();
}
const focusGame = () => { document.activeElement?.blur(); document.querySelector('body > canvas')?.focus(); };
function home() {
  Net.leave(); menu = true; Trip.shut(); snowman.trip('drop'); snowman.pause(true); snowman.calm(true); $('title').hidden = false; $('end').hidden = true;
  if (from === 'editor') { own = null; from = ''; }
  own ? snowman.startLevel(Editor.text(own)) : snowman.start(chosen); snowman.drive('bot'); gift(); onSnowman(now);
}
// What the title says when somebody sent a level.
function gift() {
  const run = !own && Trip.kept();
  $('gift').hidden = !own; $('pitch').hidden = $('single').hidden = !!own; $('whole').hidden = !own; document.querySelector('#title .treeBtn').hidden = !!own; // skills do not count there
  $('play').textContent = own ? 'Play' : run ? `Go on: road ${run.trail.length + 1} of 8` : 'Set out'; $('fresh').hidden = !run;
  $('levels').innerHTML = LEVELS.map((n, i) => { const best = +store.get('best-' + i) || 0; return `<button data-level="${i}">${best ? `<i class="medal m${+store.get(`best-${i}-medal`) || 0}"></i>` : ''}<span>${n}${best ? `<small>${clock(best)}</small>` : ''}</span></button>`; }).join('');
  if (!own) return;
  $('giftName').textContent = own.name || 'A level for you';
  $('giftText').textContent = `${own.author ? `${own.author} built this for you. ` : ''}${own.best ? `${own.by || 'Somebody'} got home in ${time(own.best)}. Can you beat that?` : 'Nobody has got home yet. Be the first!'}`;
}

$('levels').onclick = e => { const b = e.target.closest('[data-level]'); if (b) { asBot = false; begin(+b.dataset.level); } };
$('play').onclick = () => { asBot = false; own ? begin(chosen) : Trip.kept() ? Trip.resume() : Trip.start(); };
$('fresh').onclick = () => Trip.start();
$('watch').onclick = () => { asBot = true; own ? begin(chosen) : Trip.start(true); };
$('ai').onclick = () => { asBot = now.driver !== 'bot'; snowman.drive(asBot ? 'bot' : 'human'); focusGame(); };
// The sound button and the volume are in three places, and all of them do the same.
const HEAR = document.querySelectorAll('.soundBtn'), VOLUME = document.querySelectorAll('.volume');
const sound = yes => { store.set('sound', yes ? 'on' : 'off'); snowman.sound(yes); };
function volume(v) { VOLUME.forEach(x => { x.value = v; x.style.setProperty('--at', v / 100); }); snowman.volume(v / 100); }
HEAR.forEach(b => b.onclick = () => { sound(!now.sound); if (b.closest('header')) focusGame(); });
VOLUME.forEach(x => {
  x.oninput = () => { volume(+x.value); store.set('volume', x.value); if (!now.sound) sound(true); };
  x.onchange = () => snowman.play('carrot');
  x.onpointerup = () => { if (x.closest('header')) setTimeout(focusGame); };
});
$('menuBtn').onclick = () => Net.road ? Pad.pause() : from === 'editor' ? Editor.open() : home(); $('home').onclick = home;
$('next').onclick = () => begin(now.number + 1);
$('again').onclick = () => now.trip ? Trip.start(Trip.demo) : begin(chosen);
$('dare').onclick = () => Editor.share(own);
$('back').onclick = () => Editor.open();
$('whole').onclick = () => { own = null; from = ''; history.replaceState(null, '', location.pathname); gift(); snowman.start(chosen); snowman.drive('bot'); };
$('build').onclick = () => Editor.open();
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('pause').hidden) return $('go').click(); if (e.key === 'Escape' && !$('lobby').hidden) return Net.back(); if (e.key === 'Escape' && now.level && !menu && !editing() && !$('link').open) $('menuBtn').click(); });

// The buttons on a touch screen. Several can be held at once.
const held = new Map(), press = () => window.snowman?.hold([...held.values(), Pad.words].join(' '));
$('pad').addEventListener('pointerdown', e => { const b = e.target.closest('[data-hold]'); if (b) { e.preventDefault(); held.set(e.pointerId, b.dataset.hold); press(); } });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { if (held.delete(e.pointerId)) press(); });
addEventListener('pointermove', e => { if (!held.has(e.pointerId)) return; const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-hold]'); if (b && b.dataset.hold !== held.get(e.pointerId)) { held.set(e.pointerId, b.dataset.hold); press(); } });

(async () => {
  const go = new Go();
  try {
    const { instance } = await WebAssembly.instantiateStreaming(fetch('game.wasm'), go.importObject).catch(async () => WebAssembly.instantiate(await (await fetch('game.wasm')).arrayBuffer(), go.importObject));
    go.run(instance);
    while (!window.snowman) await new Promise(ok => setTimeout(ok, 20));
    // Behind the title, the AI is already playing.
    if (store.get('sound') === 'off') snowman.sound(false);
    volume(Math.min(100, Math.max(0, +(store.get('volume') ?? 100) || 0)));
    Tree.load(); snowman.calm(true); snowman.drive('bot'); gift();
    await Editor.receive(); Net.receive();
  } catch (e) { $('load').textContent = 'The game could not start: ' + e.message; throw e; }
})();
