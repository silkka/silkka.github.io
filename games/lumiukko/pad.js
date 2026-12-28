// Playing with a controller. In a level its buttons are held the way the ones on a touch screen are, and everywhere
// else it moves the focus around and presses what has it.
const Pad = (() => {
  // By place, not by letter: the lowest of the four jumps on every controller.
  const HOLD = { 0: 'jump', 1: 'throw', 2: 'saber', 3: 'board', 4: 'rewind', 5: 'call', 6: 'hook', 7: 'gun', 11: 'trick' }, START = 9;
  const NAMES = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', '', 'Start', '', 'RS'], sony: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', '', 'Options', '', 'R3'], nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '', '+', '', 'RS'] };
  const LEFT = 1 << 20, RIGHT = 1 << 21, UP = 1 << 22, DOWN = 1 << 23, bit = i => 1 << i;
  let on = false, names = NAMES.xbox, used = null, was = 0, stale = 0, where = null, since = 0, again = 0, words = '';

  const pads = () => { try { return [...navigator.getGamepads()].filter(p => p?.connected); } catch { return []; } };
  function read() {
    let all = 0;
    for (const p of pads()) {
      let b = 0;
      p.buttons.slice(0, 16).forEach((x, i) => { if (x.pressed || x.value > 0.3) b |= bit(i); });
      const [x = 0, y = 0, x2 = 0, y2 = 0] = p.axes;
      if (p.mapping === 'standard' && Math.hypot(x2, y2) > 0.6) b |= bit(11);
      // Down takes more of a push, so that he does not fall through a plank when the stick is only a little off.
      if (b & bit(14) || x < -0.35) b |= LEFT; if (b & bit(15) || x > 0.35) b |= RIGHT;
      if (b & bit(12) || y < -0.6) b |= UP; if (b & bit(13) || y > 0.75) b |= DOWN;
      if (b) used = p;
      all |= b;
    }
    return all;
  }
  // What is on top now, and so gets the buttons. The level is null.
  const top = () => $('link').open ? $('link') : !$('lobby').hidden ? $('lobby') : Works.picking ? $('recipes') : !$('tree').hidden ? $('tree') : !$('pause').hidden ? $('pause') : editing() ? $('editor') : !$('trip').hidden ? $('trip') : menu ? $('title') : !$('end').hidden ? $('end') : null;

  function mode(yes) {
    if (yes) { const id = used?.id || ''; names = NAMES[/054c|sony|playstation|dualsense|dualshock/i.test(id) ? 'sony' : /057e|nintendo|joy-con|pro controller/i.test(id) ? 'nintendo' : 'xbox']; }
    if (on === yes) return;
    on = yes; document.body.classList.toggle('pad', on); help();
    if (now.level) onSnowman(now);
  }
  const name = what => what === 'start' ? names[START] : names[Object.keys(HOLD).find(i => HOLD[i] === what)];
  const tell = text => text.replace(/\{(\w+)\}/g, (_, what) => name(what));
  const keys = $('keys').innerHTML;
  function help() {
    const k = what => `<kbd>${name(what)}</kbd>`;
    $('keys').innerHTML = !on ? keys : `<kbd>Stick</kbd> walk, and down to drop or for a longer rope ${k('jump')} jump, or kick off a wall ${k('gun')} hold to aim the smart pistol, let go to fire ${k('hook')} hold to hook a ring ${k('saber')} lightsaber ${k('throw')} snowball ${k('board')} skateboard ${k('trick')} in the air on it, a trick ${k('call')} call the help of a killstreak ${k('rewind')} hold to turn back time ${k('start')} pause`
      + (navigator.userActivation && !navigator.userActivation.hasBeenActive ? '<br><b>No sound? Click the page once. Browsers do not take a controller for an answer.</b>' : '');
  }

  function pause() {
    if (top() || !now.level || now.painting || now.state === 'won' || now.state === 'lost') return;
    snowman.pause(true); $('pauseTitle').textContent = now.mates ? 'Your friends go on' : 'Paused'; $('pauseMenu').textContent = now.mates ? 'Leave them' : 'Menu'; $('pause').hidden = false; $('pauseAi').textContent = now.driver === 'bot' ? 'Take the controls' : 'Let the AI play'; $('go').focus();
  }
  function go() { $('pause').hidden = true; snowman.pause(false); focusGame(); }

  const can = box => [...box.querySelectorAll('button, input[type=range]')].filter(b => !b.disabled && b.tabIndex >= 0 && b.getClientRects().length);
  function first(box) { const all = can(box), b = all.find(b => b.classList.contains('main')) || all[0]; show(b); return b; }
  function show(b) { b?.focus({ preventScroll: true }); b?.scrollIntoView({ block: 'nearest' }); }
  // Goes to the nearest thing that way. Being straight ahead counts for more than being close.
  function move(box, way) {
    const from = document.activeElement;
    if (!box.contains(from) || !can(box).includes(from)) return first(box);
    if (from.type === 'range' && way & (LEFT | RIGHT)) { way & LEFT ? from.stepDown() : from.stepUp(); return from.dispatchEvent(new Event('input', { bubbles: true })); }
    const a = from.getBoundingClientRect(), side = way & (LEFT | RIGHT), sign = way & (LEFT | UP) ? -1 : 1;
    let best = null, least = Infinity;
    for (const b of can(box)) {
      if (b === from) continue;
      const r = b.getBoundingClientRect(), dx = r.x + r.width / 2 - a.x - a.width / 2, dy = r.y + r.height / 2 - a.y - a.height / 2;
      const along = (side ? dx : dy) * sign, off = side ? Math.max(0, r.top - a.bottom, a.top - r.bottom) * 4 + Math.abs(dy) : Math.max(0, r.left - a.right, a.left - r.right) * 2 + Math.abs(dx) * 0.5;
      if (along > 4 && along + off < least) { least = along + off; best = b; }
    }
    show(best);
  }
  function back(box) {
    const id = box.id;
    if (id === 'link') $('shut').click(); else if (id === 'tree') Tree.shut(); else if (id === 'recipes') Works.unpick(); else if (id === 'lobby') Net.back(); else if (id === 'pause') go(); else if (id === 'editor') $('leave').click(); else if (id === 'end') $('home').click();
    else if (id === 'trip') { const leave = box.querySelector('[data-do=leave]'); leave ? show(leave) : box.querySelector('[data-do=home]')?.click(); }
  }

  // In the factory the stick moves a frame, and the buttons build.
  let holding = false;
  function yard(fresh, use, t) {
    const ways = use & (LEFT | RIGHT | UP | DOWN), way = ways & fresh || ways, one = way & -way;
    if (fresh & bit(0)) { Works.press(); holding = true; } else if (holding && !(use & bit(0))) { holding = false; Works.let(); }
    if (one && (fresh & one || t > again)) { again = t + (fresh & one ? 280 : 75); Works.move({ [RIGHT]: 0, [DOWN]: 1, [LEFT]: 2, [UP]: 3 }[one], holding); }
    if (fresh & bit(1)) Works.hand ? Tree.shut() : Works.drop(); else if (fresh & bit(2)) Works.wipe(); else if (fresh & bit(3)) Works.turn(); else if (fresh & bit(4)) Works.step(-1); else if (fresh & bit(5)) Works.step(1); else if (fresh & bit(START)) Tree.tab('web');
    return true;
  }

  function step(t) {
    requestAnimationFrame(step);
    const all = read(), fresh = all & ~was; was = all;
    if (fresh) mode(true);
    const box = top();
    // What was held when a screen came or went does nothing until it is let go: the press that sets out is not a jump.
    if (box !== where) { where = box; stale = all; since = t; }
    stale &= all;
    const use = all & ~stale;
    let say = '';
    if (!box) {
      for (const i in HOLD) if (use & bit(i)) say += HOLD[i] + ' ';
      if (use & LEFT) say += 'left '; if (use & RIGHT) say += 'right '; if (use & DOWN) say += 'down ';
    }
    if (say !== words) { words = say; press(); }
    if (!window.snowman) return;
    const now_ = fresh & ~stale;
    if (!box) { if (now_ & bit(START)) pause(); return; }
    if (Tree.yard && box.id === 'tree' && yard(now_, use, t)) return;
    const ways = use & (LEFT | RIGHT | UP | DOWN), way = ways & now_ || ways, one = way & -way;
    if (one && (now_ & one || t > again)) { again = t + (now_ & one ? 400 : 130); move(box, one); }
    if (t - since < 350) return; // a last jump should not press what just came up
    if (now_ & bit(START) && box.id === 'pause') go();
    else if (now_ & (bit(0) | bit(START))) { const b = document.activeElement; box.contains(b) && can(box).includes(b) ? b.type !== 'range' && b.click() : first(box); }
    else if (now_ & bit(1)) back(box);
  }

  $('go').onclick = go; $('pauseAi').onclick = () => { go(); $('ai').click(); }; $('pauseMenu').onclick = () => { $('pause').hidden = true; Net.road ? home() : $('menuBtn').click(); };
  addEventListener('gamepaddisconnected', () => { if (on) pause(); });
  for (const type of ['keydown', 'pointerdown']) addEventListener(type, e => { if (e.isTrusted) mode(false); }, true);
  requestAnimationFrame(step);
  return {
    pause, go: (box, way) => move(box, { left: LEFT, right: RIGHT, up: UP, down: DOWN }[way]),
    get on() { return on; }, get words() { return words; }, name, tell,
    rumble(ms, strong) { if (on) used?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong / 2 })?.catch?.(() => {}); },
  };
})();
