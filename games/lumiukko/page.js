// The page around the game: what it shows on top, and its buttons. The game is game.wasm, and it talks
// through window.snowman (see host_js.go). It calls onSnowman whenever something shown here has changed.
const $ = id => document.getElementById(id), store = { get: k => { try { return localStorage.getItem('snowman-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('snowman-' + k, v); } catch {} } };
const LEVELS = ['Autumn', 'Winter', 'Spring', 'Midsummer'];
let now = {}, menu = true, chosen = 0, asBot = false, hintFor = '', hintUntil = 0;
// A level somebody made: { name, author, season, rows, best, by }. `from` is where he goes back to: 'link' or 'editor'.
let own = null, from = '';

$('snow').innerHTML = '<i></i>'.repeat(10); $('lives').innerHTML = '<i></i>'.repeat(3);
$('levels').innerHTML = LEVELS.map((n, i) => `<button data-level="${i}" aria-pressed="${!i}">${n}</button>`).join('');

// The game waits until this returns, so nothing in here may call snowman: that would never end. Use setTimeout.
window.onSnowman = s => {
  const was = now; now = s;
  document.body.dataset.season = s.season;
  document.body.dataset.state = s.painting ? 'painting' : menu ? 'menu' : 'play';
  if (menu && !s.painting) { $('load').hidden = true; $('choose').hidden = false; }
  $('hud').hidden = menu || editing(); $('pad').hidden = menu || editing() || !matchMedia('(pointer: coarse)').matches || s.state === 'won' || s.state === 'lost' && !s.rescue;
  $('where').textContent = s.level;
  [...$('snow').children].forEach((x, i) => x.classList.toggle('on', i < s.snow));
  $('snow').classList.toggle('low', s.snow <= 3); $('snow').setAttribute('aria-valuenow', s.snow);
  [...$('lives').children].forEach((x, i) => x.classList.toggle('gone', i >= s.lives)); $('lives').setAttribute('aria-label', `${s.lives} lives left`);
  $('carrots').textContent = `${s.carrots}/${s.of}`;
  $('clock').textContent = time(s.seconds);
  $('sand').style.setProperty('--left', s.sand); $('sand').setAttribute('aria-valuenow', Math.round(s.sand * 100)); $('sand').classList.toggle('back', s.back);
  if (s.driver !== 'human' && !menu) byBot = true;
  $('ai').setAttribute('aria-pressed', s.driver === 'bot'); $('ai').textContent = s.driver === 'bot' ? 'The AI plays' : 'Let the AI play';
  $('soundBtn').setAttribute('aria-pressed', s.sound);
  if (hintFor !== s.level + s.number && !s.painting) { hintFor = s.level + s.number; hintUntil = performance.now() + 9000; setTimeout(say, 9100); }
  say();
  const won = s.state === 'won' && !menu && !editing();
  if (won && was.state !== 'won') setTimeout(finish, 1300);
  const lost = s.state === 'lost', over = lost && !s.rescue; // he may still turn back time
  if (over && (was.state !== 'lost' || was.rescue)) setTimeout(menu ? again : grilled, was.rescue ? 500 : 1700);
  if (!won && !lost) $('end').hidden = true;
  $('ai').hidden = lost;
};
function say() {
  const s = now, touch = matchMedia('(pointer: coarse)').matches, words = menu || editing() || s.painting || s.back || s.state === 'won' ? ''
    : s.rescue ? `Melted! ${touch ? 'Hold the hourglass' : 'Hold R'} to turn back time${s.state === 'lost' ? ', or you will be grilled!' : '.'}` : s.state === 'lost' ? '' : s.driver === 'agent' ? 'Someone else’s AI has the controls. Time stands still while it thinks. Press a key to take over.'
    : s.tip ? TIPS[s.tip][touch ? 1 : 0] : performance.now() < hintUntil ? s.hint : s.state === 'melted' ? `Melted! Back to the last lantern. ${s.lives === 1 ? 'This is your last try.' : `${s.lives} tries left.`}` : s.sun === 'staring' ? 'The sun is staring! Into the shade!' : s.sun === 'waking' ? 'The sun is waking up…' : '';
  $('say').hidden = !words; $('say').textContent = words || '';
}
// Moves nobody has told him about yet, for keys and for fingers.
const TIPS = {
  wall: ['Jump at the wall and keep holding towards it: he runs up. Press Space on the wall to kick off.', 'Jump at the wall and keep holding towards it: he runs up. Press ▲ on the wall to kick off.'],
  panel: ['Jump up in front of the boards and keep holding the arrow: he runs along them. Press Space to jump off.', 'Jump up in front of the boards and keep holding the arrow: he runs along them. Press ▲ to jump off.'],
  gun: ['Hold F to lock the smart pistol on to them. Let go to fire.', 'Hold the pistol to lock on to them. Let go to fire.'],
  back: ['Ouch! Hold R to turn back time.', 'Ouch! Hold the hourglass to turn back time.'],
  hook: ['Jump and hold V to hook the ring and swing. Let go to fly, or press Space to jump off it.', 'Jump and hold the hook to take the ring and swing. Let go to fly, or jump off it.'],
  saber: ['Press C to swing the lightsaber.', 'Press the green button to swing the lightsaber.'],
  board: ['Press B to ride the skateboard. It is fast, jumps far, and runs over chilis.', 'Press the skateboard to ride it. It is fast, jumps far, and runs over chilis.'],
};
// The AI behind the title just starts over.
function again() { if (now.state !== 'lost' || !menu || editing()) return; own ? snowman.startLevel(Editor.text(own)) : snowman.start(chosen); snowman.drive('bot'); }
function grilled() {
  if (now.state !== 'lost' || now.rescue || menu || editing()) return;
  $('end').classList.add('lost'); $('endTitle').textContent = 'Hävisit, joten sinut grillataan';
  $('endText').textContent = now.driver === 'human' ? 'You lost, so now you are being grilled.' : 'The AI lost, so now it is being grilled.';
  $('next').hidden = $('dare').hidden = true; $('back').hidden = from !== 'editor'; $('again').textContent = 'Try again'; $('again').classList.add('main');
  $('end').hidden = false; $('again').focus();
}
function finish() {
  if (now.state !== 'won' || menu) return;
  $('end').classList.remove('lost'); $('again').textContent = 'Again'; $('again').classList.remove('main');
  const last = now.number === LEVELS.length - 1, who = now.driver === 'human' ? 'You' : 'The AI';
  $('endTitle').textContent = last ? 'The sun has set' : `${now.level} is behind you`;
  $('endText').textContent = `${who} got home in ${$('clock').textContent} with ${now.carrots} of ${now.of} carrots${now.melts ? ` and melted ${now.melts === 1 ? 'once' : now.melts + ' times'}` : ' and never melted'}.${last ? ' The snowman made it through the summer.' : ''}`;
  $('next').hidden = last || !!own; $('dare').hidden = $('back').hidden = true;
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
const time = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, editing = () => document.body.classList.contains('editing');
let byBot = false; // whether the AI has had the controls at any time in this run

function begin(level) {
  menu = false; snowman.calm(false); $('title').hidden = true; $('end').hidden = true; hintFor = ''; byBot = false; chosen = level;
  if (own) { const r = snowman.startLevel(Editor.text(own)); if (r?.error) return home(r.error); } else snowman.start(level);
  snowman.drive(asBot ? 'bot' : 'human'); focusGame();
}
const focusGame = () => { document.activeElement?.blur(); document.querySelector('body > canvas')?.focus(); };
function home() {
  menu = true; snowman.pause(true); snowman.calm(true); $('title').hidden = false; $('end').hidden = true;
  if (from === 'editor') { own = null; from = ''; }
  again(); gift(); onSnowman(now);
}
// What the title says when somebody sent a level.
function gift() {
  $('gift').hidden = !own; $('pitch').hidden = $('levels').hidden = !!own; $('whole').hidden = !own;
  if (!own) return;
  $('giftName').textContent = own.name || 'A level for you';
  $('giftText').textContent = `${own.author ? `${own.author} built this for you. ` : ''}${own.best ? `${own.by || 'Somebody'} got home in ${time(own.best)}. Can you beat that?` : 'Nobody has got home yet. Be the first!'}`;
}
function pick(i) { chosen = i; document.querySelectorAll('[data-level]').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); }

$('levels').onclick = e => { const b = e.target.closest('[data-level]'); if (!b || +b.dataset.level === chosen) return; pick(+b.dataset.level); snowman.start(chosen); snowman.drive('bot'); };
$('play').onclick = () => { asBot = false; begin(chosen); };
$('watch').onclick = () => { asBot = true; begin(chosen); };
$('ai').onclick = () => { asBot = now.driver !== 'bot'; snowman.drive(asBot ? 'bot' : 'human'); focusGame(); };
$('soundBtn').onclick = () => { store.set('sound', now.sound ? 'off' : 'on'); snowman.sound(!now.sound); focusGame(); };
$('menuBtn').onclick = () => from === 'editor' ? Editor.open() : home(); $('home').onclick = home;
$('next').onclick = () => { pick(now.number + 1); begin(chosen); };
$('again').onclick = () => begin(chosen);
$('dare').onclick = () => Editor.share(own);
$('back').onclick = () => Editor.open();
$('whole').onclick = () => { own = null; from = ''; history.replaceState(null, '', location.pathname); gift(); snowman.start(chosen); snowman.drive('bot'); };
$('build').onclick = () => Editor.open();
addEventListener('keydown', e => { if (e.key === 'Escape' && now.level && !menu && !editing() && !$('link').open) $('menuBtn').click(); });

// The buttons on a touch screen. Several can be held at once.
const held = new Map(), press = () => snowman.hold([...held.values()].join(' '));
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
    snowman.calm(true); snowman.drive('bot');
    await Editor.receive();
  } catch (e) { $('load').textContent = 'The game could not start: ' + e.message; throw e; }
})();
