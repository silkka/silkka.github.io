// Playing with friends. Browsers talk straight to each other over WebRTC, and PeerJS's public server only introduces them
// (Google's tells each its own address, as is usual with PeerJS):
// one browser is the host, and the link it gives out has the name of its room. What is said during a road is in
// coop/line.go, and this only carries it. Everything else goes as short messages: who is here, the run, and which road is next.
const Net = (() => {
  const SERVER = 'wss://0.peerjs.com/peerjs', ICE = [{ urls: 'stun:stun.l.google.com:19302' }], MOST = 4, SLOW = 25;
  const COLORS = ['#e8503f', '#4a9df0', '#f0b92c', '#b06ae8'], box = $('lobby'), wait = ms => new Promise(ok => setTimeout(ok, ms));
  const browser = /firefox/i.test(navigator.userAgent) ? 'firefox' : /chrome/i.test(navigator.userAgent) ? 'chrome' : 'safari';
  const random = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join('');
  const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Snowman';
  let role = '', room = '', me = '', socket = null, beat = 0, state = '', trouble = ''; // role: host, guest or none
  let guests = [], host = null; // lines: { id, pc, dc, name, taken, seat }
  let crew = [], mine = 0, aboard = [], seats = [], seat = 0, round = 0, road = false, news = null, due = false, paid = 0;

  // ---------- being introduced ----------
  function knock(id) {
    return new Promise((ok, no) => {
      const s = new WebSocket(`${SERVER}?key=peerjs&id=${id}&token=${random(12)}&version=1.5.4`), late = setTimeout(() => no(new Error('late')), 10000);
      s.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.type === 'OPEN') { clearTimeout(late); socket = s; clearInterval(beat); beat = setInterval(() => s.readyState === 1 && s.send('{"type":"HEARTBEAT"}'), 5000); ok(); }
        else if (m.type === 'OFFER' && role === 'host') answer(m.src, m.payload).catch(() => {});
        else if (m.type === 'ANSWER' && host && m.src === room) host.pc.setRemoteDescription(m.payload?.sdp).catch(() => {});
        else if (m.type === 'EXPIRE' && role === 'guest' && !host?.dc.ready) fail('Nobody is waiting behind this link any more. Ask for a new one.');
      };
      s.onerror = () => { clearTimeout(late); no(new Error('closed')); };
      // The host stays easy to find for those who come later. The lines to those who are here do not need it.
      s.onclose = () => { clearTimeout(late); if (socket === s) { socket = null; if (role === 'host') setTimeout(() => role === 'host' && !socket && knock(me).catch(() => {}), 3000); } };
    });
  }
  const post = (type, to, sdp, id) => socket?.readyState === 1 && socket.send(JSON.stringify({ type, dst: to, payload: { sdp: { type: sdp.type, sdp: sdp.sdp }, type: 'data', connectionId: id, label: id, reliable: true, serialization: 'raw', browser } }));
  const gathered = pc => pc.iceGatheringState === 'complete' ? null : Promise.race([wait(2500), new Promise(ok => pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && ok()))]);
  function line(id) {
    const l = { id, pc: new RTCPeerConnection({ iceServers: ICE }), dc: { ready: false }, name: '', taken: [], seat: -1 };
    l.pc.onconnectionstatechange = () => { if (l.pc.connectionState === 'failed') lost(l); };
    return l;
  }
  function open(l, dc) {
    l.dc = dc; dc.binaryType = 'arraybuffer';
    dc.onopen = () => { dc.ready = true; if (role === 'guest') say(l, { t: 'hi', build: snowman.build, name: name(), taken: taken() }); };
    if (dc.readyState === 'open') dc.onopen();
    dc.onmessage = e => { if (typeof e.data === 'string') { let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') hear(l, m); } else if (l.seat >= 0) snowman.net('hear', l.seat, new Uint8Array(e.data)); };
    dc.onclose = () => lost(l);
  }
  const say = (l, m) => { if (l.dc.readyState === 'open') l.dc.send(JSON.stringify(m)); };
  const tellAll = m => guests.forEach(g => g.name && say(g, m));

  async function answer(id, payload) {
    if (guests.length >= MOST + 2 || typeof payload?.sdp?.sdp !== 'string') return;
    const l = line(id); guests.push(l); l.pc.ondatachannel = e => open(l, e.channel);
    setTimeout(() => { if (!l.name) lost(l); }, 25000);
    await l.pc.setRemoteDescription(payload.sdp); await l.pc.setLocalDescription(); await gathered(l.pc);
    post('ANSWER', id, l.pc.localDescription, payload.connectionId);
  }

  async function invite() {
    leave(); role = 'host'; room = me = random(16); state = 'opening'; draw();
    try { await knock(me); } catch { return fail('The server that introduces friends does not answer. Try again in a moment.'); }
    if (role !== 'host') return;
    state = 'open'; mine = 0; list();
  }
  async function join() {
    const to = room; leave(); role = 'guest'; room = to; me = random(16); state = 'joining'; draw();
    try {
      await knock(me);
      const l = host = line(room); l.seat = 0; open(l, l.pc.createDataChannel('snow', { ordered: true }));
      await l.pc.setLocalDescription(); await gathered(l.pc);
      post('OFFER', room, l.pc.localDescription, 'dc_' + random(12));
    } catch { return fail('The server that introduces friends does not answer. Try again in a moment.'); }
    const l = host; await wait(18000);
    if (l && host === l && !l.dc.ready) fail('No connection to your friend. Some office and mobile networks do not let browsers talk to each other. Another network may help.');
  }

  // ---------- who is here ----------
  const name = () => clean(store.get('author')), taken = () => snowman.tree().state.taken;
  function list() {
    crew = [name(), ...guests.filter(g => g.name).map(g => g.name)];
    guests.filter(g => g.name).forEach((g, i) => say(g, { t: 'crew', crew, you: i + 1, road })); draw();
  }
  function hear(l, m) {
    if (role === 'host') {
      if (m.t === 'hi' && !l.name) {
        const no = m.build !== snowman.build ? 'You two have different versions of the game. Reload the page on both sides.' : guests.filter(g => g.name).length >= MOST - 1 ? 'There are four of them already.' : '';
        if (no) { say(l, { t: 'no', why: no }); setTimeout(() => lost(l), 500); return; }
        l.name = clean(m.name); l.taken = words(m.taken); snowman.play('lantern'); list();
        if (!road && Trip.now) say(l, { t: 'trip', trip: Trip.now });
      } else if (m.t === 'taken') l.taken = words(m.taken);
      else if (m.t === 'bye') lost(l);
      return;
    }
    if (l !== host) return;
    if (m.t === 'crew' && Array.isArray(m.crew)) { crew = m.crew.slice(0, MOST).map(clean); mine = m.you | 0; state = m.road && !road ? 'late' : 'open'; draw(); if (!$('trip').hidden) Trip.follow(news); }
    else if (m.t === 'road') { state = 'open'; enter(m); }
    else if (m.t === 'trip') { const on = !!news; news = m.trip; pay(); if (!road || due || on) show(); /* the second one means that the host has moved on */ else { const r = round; setTimeout(() => { if (road && r === round && news?.phase !== 'road' && now.state === 'playing') show(); }, 9000); } }
    else if (m.t === 'sit') { road = false; state = 'late'; aside(); }
    else if (m.t === 'no') fail(String(m.why).slice(0, 120));
    else if (m.t === 'bye') fail(`${crew[0] || 'Your friend'} closed the game.`);
  }
  const words = a => Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 200) : [];
  function lost(l) {
    if (role === 'host') {
      if (!guests.includes(l)) return;
      guests = guests.filter(g => g !== l); shut(l);
      if (road && l.seat > 0) { seats[l.seat] = null; snowman.net('drop', l.seat); if (l.name && now.level) shout(`${esc(l.name)} left`, 'You go on without them', ''); }
      if (l.name) list();
    } else if (role === 'guest' && l === host) fail(l.dc.ready ? 'The line to your friend broke.' : 'No connection to your friend.');
  }
  const shut = l => { l.dc.onclose = null; l.pc.onconnectionstatechange = null; try { l.pc.close(); } catch {} };
  function leave() {
    const all = role === 'host' ? guests : host ? [host] : [];
    for (const l of all) { try { say(l, { t: 'bye' }); } catch {} const old = l; l.dc.onclose = null; setTimeout(() => shut(old), 300); }
    role = state = trouble = room = ''; guests = []; host = null; crew = []; road = due = false; news = null; seats = []; aboard = [];
    clearInterval(beat); const s = socket; socket = null; s?.close(); document.body.classList.remove('with');
  }
  function fail(why) { const to = room, was = role; leave(); if (!menu) home(); trouble = why; if (was === 'guest') { room = to; state = 'asked'; } $('title').hidden = true; box.hidden = false; draw(); }

  // ---------- a road together ----------
  // The host calls this with the run, once a road is taken.
  function out(trip) {
    const all = guests.filter(g => g.name && g.dc.readyState === 'open'); round = round % 250 + 1; seats = [null, ...all];
    const skills = [taken(), ...all.map(g => g.taken)]; aboard = [name(), ...all.map(g => g.name)];
    guests.forEach(g => { g.seat = -1; }); all.forEach((g, i) => { g.seat = i + 1; say(g, { t: 'road', trip, taken: skills, names: aboard, me: i + 1, round }); });
    return enter({ trip, taken: skills, names: aboard, me: 0, round });
  }
  function enter(m) {
    seat = m.me | 0; round = m.round | 0; aboard = words(m.names).slice(0, MOST).map(clean); due = false; if (role === 'guest') news = null; // what the host said before this road is old
    const r = snowman.net('road', JSON.stringify({ trip: m.trip, taken: m.taken, me: seat, round }), carry);
    if (r?.error) return fail(r.error);
    road = true; box.hidden = true; document.body.classList.add('with'); mates.told = '';
    Trip.shut(); menu = false; byBot = false; hintFor = ''; $('title').hidden = $('end').hidden = $('tree').hidden = true;
    snowman.calm(false); snowman.pause(false); snowman.drive('human'); aboard.forEach(tag); focusGame();
  }
  // The game calls this in the middle of a frame.
  function carry(to, data) {
    const dc = role === 'host' ? seats[to]?.dc : host?.dc;
    if (dc?.readyState === 'open') try { dc.send(data); } catch {}
  }
  // The names over their heads.
  function tag(who, i) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), font = '800 25px Nunito, sans-serif'; x.font = font;
    c.width = Math.ceil(x.measureText(who).width) + 28; c.height = 38; x.font = font; x.textBaseline = 'middle';
    x.fillStyle = '#14202ee0'; x.beginPath(); x.roundRect(0, 0, c.width, 38, 11); x.fill(); x.fillStyle = COLORS[i]; x.beginPath(); x.roundRect(0, 32, c.width, 6, [0, 0, 11, 11]); x.fill(); x.fillStyle = '#fff'; x.fillText(who, 14, 18);
    const d = x.getImageData(0, 0, c.width, 38).data;
    for (let k = 0; k < d.length; k += 4) for (let j = 0; j < 3; j++) d[k + j] = d[k + j] * d[k + 3] / 255;
    snowman.net('tag', i, c.width, 38, new Uint8Array(d.buffer));
  }

  // Everybody is home, or nobody is left. The host works out what the road was worth and tells the others.
  function tell(trip) { news = trip; if (role === 'host') tellAll({ t: 'trip', trip }); if (trip.phase !== 'road') { road = false; pay(); } }
  function pay() { if (!news || news.phase === 'path' || news.phase === 'road' || paid === round || !round) return; paid = round; if (!byBot) Trip.got(Tree.bring(news.last)); }
  // For guests: they see what the host does.
  function show() { if (!news || news.phase === 'road') { due = true; return; } due = false; if (news.phase === 'over' && now.state === 'lost') return grilled(); road = false; box.hidden = true; Trip.follow(news); }
  function aside() { Trip.shut(); menu = true; snowman.pause(true); snowman.calm(true); snowman.start(chosen); snowman.drive('bot'); document.body.classList.remove('with'); $('title').hidden = $('end').hidden = true; box.hidden = false; draw(); }

  // ---------- what the page shows ----------
  const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  function draw() {
    const asked = role === '' && state === 'asked', guest = role === 'guest', url = `${location.origin}${location.pathname}#with=${room}`;
    $('lobbyTitle').textContent = asked ? 'A friend is waiting for you' : 'Play with friends';
    $('lobbyText').textContent = trouble || (asked ? 'Run through the year together. Carrots, lives and killstreaks belong to all of you.' : state === 'opening' ? 'Opening a room…' : state === 'joining' ? 'Looking for your friend…' : state === 'late' ? 'They are on the road just now. You go with them on the next one.' : guest ? `${crew[0] || 'Your friend'} says when you set out.` : role === 'host' ? 'Send this link to up to three friends. Keep this page open while they join.' : 'Two to four snowmen run through the year together. Whoever melts can be helped up by a friend.');
    $('lobbyText').classList.toggle('bad', !!trouble);
    $('lobbyLink').hidden = role !== 'host' || state !== 'open'; $('lobbyUrl').value = url;
    $('crew').innerHTML = role && state !== 'opening' && state !== 'joining' ? crew.map((n, i) => `<li style="--scarf:${COLORS[i]}">${esc(n)}${i === mine ? ' <small>you</small>' : ''}</li>`).join('') + '<li class="free">Free</li>'.repeat(role === 'host' ? MOST - crew.length : 0) : '';
    $('lobbyGo').hidden = guest || state === 'opening'; $('lobbyGo').disabled = role === 'host' && crew.length < 2;
    $('lobbyGo').textContent = asked ? 'Join' : role === 'host' ? crew.length < 2 ? 'Waiting for a friend' : `Set out, ${crew.length} of you` : 'Get a link';
    $('lobbyName').disabled = state === 'joining' || state === 'opening'; $('lobbyNote').hidden = role !== '';
  }
  function lobby() { trouble = ''; if (state === 'asked' && !room) state = ''; $('lobbyName').value = store.get('author') || ''; $('title').hidden = true; box.hidden = false; draw(); (store.get('author') ? $('lobbyGo') : $('lobbyName')).focus(); }
  function back() { leave(); state = ''; if (location.hash.startsWith('#with=')) history.replaceState(null, '', location.pathname); box.hidden = true; $('title').hidden = false; $('play').focus(); }
  $('lobbyGo').onclick = () => { if (role === 'host') { box.hidden = true; Trip.start(); } else { trouble = ''; state === 'asked' ? join() : invite(); } };
  $('lobbyBack').onclick = back;
  $('lobbyCopy').onclick = async () => { const u = $('lobbyUrl'); try { await navigator.clipboard.writeText(u.value); } catch { u.select(); document.execCommand('copy'); } $('lobbyCopy').textContent = 'Copied'; setTimeout(() => { $('lobbyCopy').textContent = 'Copy the link'; }, 1600); };
  $('lobbyName').oninput = () => { store.set('author', $('lobbyName').value.trim().slice(0, 16)); if (role === 'host') list(); };
  $('withBtn').onclick = lobby;
  addEventListener('pagehide', leave);
  // Somebody opened a link.
  function receive() { const m = location.hash.match(/^#with=([a-z0-9]{8,40})$/); if (!m || role) return; if (!menu) home(); room = m[1]; state = 'asked'; lobby(); }
  addEventListener('hashchange', () => { if (window.snowman) receive(); });

  // Called with everything the game tells the page.
  function mates(s, off) {
    const m = $('mates'), key = off || !s.mates ? '' : JSON.stringify([s.mates, s.homing]); m.hidden = !key;
    if (key !== mates.told) {
      mates.told = key;
      if (key) m.innerHTML = s.mates.map((x, i) => i === s.me ? '' : `<span class="${x.is}" style="--scarf:${COLORS[i]}"><b>${esc(aboard[i] || '')}</b>${{ up: `<i style="--full:${x.snow / x.full}"></i>`, down: '<em>melted</em>', home: '<em>home</em>', gone: '<em>left</em>' }[x.is]}</span>`).join('');
    }
    // Somebody whose computer sleeps cannot hold up the others for ever.
    if (role === 'host' && s.mates && s.wait > 0 && s.late >= SLOW && seats[s.wait]) { const g = seats[s.wait], i = s.wait; seats[i] = null; g.seat = -1; setTimeout(() => { snowman.net('drop', i); say(g, { t: 'sit' }); shout(`${esc(g.name)} is away`, 'They can join the next road', ''); }); }
  }
  // What to tell him now, before anything else.
  function hint(s) {
    if (!s.mates) return '';
    const mine = s.mates[s.me], who = i => aboard[i] || 'a friend';
    if (s.apart) return 'You two no longer see the same world. Set out on the next road to put that right.';
    if (s.wait >= 0) return `Waiting for ${who(s.wait)}…`;
    if (mine.is === 'down') return s.state === 'melted' ? '' : `You melted! A friend can stand next to your puddle to help you up.${s.lives > 1 ? ' Otherwise you come back in a moment, for a life.' : ''}`;
    if (s.homing && s.state === 'playing') return mine.is === 'home' ? `You are home! The others have ${s.homing} seconds.` : `${who(s.mates.findIndex(x => x.is === 'home'))} is home. Get there in ${s.homing} seconds!`;
    const down = s.mates.findIndex((x, i) => i !== s.me && x.is === 'down');
    return down >= 0 ? `${who(down)} has melted. Stand next to the puddle to help them up.` : '';
  }
  return {
    lobby, back, leave, receive, out, tell, mates, hint, arrived: show, skills() { const l = { t: 'taken', taken: taken() }; if (host) say(host, l); },
    get on() { return role !== ''; }, get host() { return role === 'host'; }, get guest() { return role === 'guest'; }, get road() { return road; }, get news() { return news; }, get names() { return crew.map(esc); },
  };
})();
