// Playing together without a server of our own. The host's page runs the game
// (src/net/home.rs) and the others connect straight to it over WebRTC. PeerJS's
// public server only introduces them, and Google's tells each browser its own
// address. This file carries the messages; it knows nothing about what they say.
window.friends = (() => {
  // For tests: ?signal=PORT uses a server on this computer for introductions.
  const query = new URLSearchParams(location.search);
  const test = ["localhost", "127.0.0.1"].includes(location.hostname) && Number(query.get("signal"));
  const SERVER = test ? `ws://localhost:${test}/peerjs` : "wss://0.peerjs.com/peerjs";
  const ICE = test ? [] : [{ urls: "stun:stun.l.google.com:19302" }];
  // The host can have lines that are just breaking up besides three friends.
  const LINES = 8;
  const KEEP = "car-combat-hosting";
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const random = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join("");
  const peer = (code) => "car-combat-" + code.toLowerCase();

  let game = null; // what the game itself offers, see `start`
  let role = "", room = "", me = "", token = "";
  let socket = null; // to the server that introduces people
  let trouble = "";

  // ---------- being introduced ----------

  function knock() {
    return new Promise((done, failed) => {
      const s = new WebSocket(`${SERVER}?key=peerjs&id=${me}&token=${token}&version=1.5.4`);
      const late = setTimeout(() => { s.close(); failed(new Error("no answer")); }, 8000);
      s.onmessage = (e) => {
        let m;
        try { m = JSON.parse(e.data); } catch { return; }
        if (m.type === "OPEN") { clearTimeout(late); socket = s; done(); }
        // After a reload the server may still believe we are here.
        else if (m.type === "ID-TAKEN" || m.type === "ERROR") { s.close(); failed(new Error(m.type)); }
        else if (m.type === "OFFER" && role === "host") answer(m.src, m.payload).catch(() => {});
        else if (m.type === "ANSWER" && role === "guest" && m.src === peer(room)) host?.pc.setRemoteDescription(m.payload?.sdp).catch(() => {});
        else if (m.type === "EXPIRE" && role === "guest" && host && !host.up) { host.nobody = true; lost(host); }
      };
      s.onclose = () => { clearTimeout(late); if (socket === s) socket = null; failed(new Error("closed")); };
    });
  }
  const introduce = (type, to, pc, id) => socket?.readyState === 1 && socket.send(JSON.stringify({
    type, dst: to, payload: {
      sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
      type: "data", connectionId: id, label: id, reliable: true, serialization: "raw",
    },
  }));

  // ---------- a line to one other browser ----------

  function line(id) {
    const l = { id, pc: new RTCPeerConnection({ iceServers: ICE }), dc: null, up: false, nobody: false, heard: 0, shaky: 0 };
    l.pc.onconnectionstatechange = () => {
      const state = l.pc.connectionState;
      clearTimeout(l.shaky);
      if (state === "failed" || state === "closed") lost(l);
      else if (state === "disconnected") l.shaky = setTimeout(() => lost(l), 8000);
    };
    return l;
  }
  function open(l, dc, opened, heard) {
    l.dc = dc;
    dc.binaryType = "arraybuffer";
    dc.onopen = () => { l.up = true; l.heard = performance.now(); opened(); };
    dc.onmessage = (e) => { l.heard = performance.now(); heard(e.data); };
    dc.onclose = () => lost(l);
    if (dc.readyState === "open") dc.onopen();
  }
  function shut(l) {
    clearTimeout(l.shaky);
    l.pc.onconnectionstatechange = null;
    if (l.dc) l.dc.onclose = l.dc.onmessage = null;
    l.pc.close();
  }
  // The whole list of addresses goes in one message, so wait for it.
  const gathered = (pc) => pc.iceGatheringState === "complete" ? null : Promise.race([wait(2500), new Promise((done) =>
    pc.addEventListener("icegatheringstatechange", () => pc.iceGatheringState === "complete" && done()))]);
  function send(l, data) {
    if (l?.dc?.readyState !== "open") return false;
    // Too far behind to ever catch up.
    if (l.dc.bufferedAmount > 1e6) { setTimeout(() => lost(l)); return false; }
    try { l.dc.send(data); return true; } catch { return false; }
  }
  function lost(l) {
    if (role === "host") {
      const conn = [...guests].find(([, g]) => g === l)?.[0];
      if (conn === undefined) return;
      guests.delete(conn);
      shut(l);
      game.host_gone(conn);
    } else if (l === host) {
      host = null;
      shut(l);
      failed(l);
    }
  }

  // ---------- the host ----------

  const guests = new Map(); // connection number -> line
  let count = 0;

  async function answer(id, payload) {
    if (typeof payload?.sdp?.sdp !== "string") return;
    // The same browser again: its old line is dead, whatever it looks like.
    for (const l of [...guests.values()]) if (l.id === id) lost(l);
    if (guests.size >= LINES) return;
    const l = line(id), conn = ++count;
    guests.set(conn, l);
    l.pc.ondatachannel = (e) => open(l, e.channel, () => {}, (data) => {
      if (typeof data === "string" || game.host_said(conn, new Uint8Array(data))) return;
      // Give the reason time to get there.
      setTimeout(() => lost(l), 500);
    });
    setTimeout(() => { if (!l.up) lost(l); }, 25000);
    await l.pc.setRemoteDescription(payload.sdp);
    await l.pc.setLocalDescription();
    await gathered(l.pc);
    introduce("ANSWER", id, l.pc, payload.connectionId);
  }
  // Stays findable for friends who come later. Those who are here don't need it.
  async function listen() {
    while (role === "host") {
      if (!socket) {
        try { await knock(); trouble = ""; }
        catch { trouble = "The service that introduces friends doesn\u2019t answer. Trying again\u2026"; }
      }
      await wait(2000);
    }
  }

  // ---------- a guest ----------

  let host = null, been = 0, tries = 0;

  // The game calls this, and again two seconds after `guest_line(false)`.
  async function dial() {
    if (host) { const old = host; host = null; shut(old); }
    try { if (!socket) await knock(); }
    catch { return failed({ silent: true }); }
    const l = host = line(peer(room));
    open(l, l.pc.createDataChannel("game", { ordered: true }), () => {
      been = 1;
      tries = 0;
      game.guest_line(true);
    }, (data) => {
      if (typeof data !== "string") game.guest_heard(new Uint8Array(data));
      else if (data === "over") giveUp("The host closed the game.");
    });
    setTimeout(() => { if (!l.up) lost(l); }, 15000);
    await l.pc.setLocalDescription();
    await gathered(l.pc);
    if (l === host) introduce("OFFER", l.id, l.pc, "dc_" + random(12));
  }
  function failed(l) {
    tries++;
    // A host who reloads the page is back within seconds.
    if (tries >= (been ? 8 : 2)) {
      return giveUp(l.silent ? "The service that introduces friends doesn\u2019t answer. Try again in a moment."
        : been ? "The host is gone, so this game is over."
          : l.nobody ? "Nobody is waiting behind this link any more. Ask your friend for a new one."
            : "No connection to your friend. Some office and mobile networks don\u2019t let browsers talk to each other. Another network may help.");
    }
    game.guest_line(false);
  }
  function giveUp(why) {
    if (role !== "guest") return;
    role = "";
    game.guest_refused(why);
    if (host) { const old = host; host = null; shut(old); }
    socket?.close();
  }

  // ---------- time ----------

  // Browsers slow down timers of a hidden tab, but not those of a worker, and
  // the game has to go on for the friends while the host looks elsewhere.
  function runClock() {
    const worker = new Worker(URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 1000 / 60)"])));
    let beat = 0;
    worker.onmessage = () => {
      const now = performance.now();
      if (role === "host") game.host_step(now);
      // The browser itself may take half a minute to notice a dead line.
      if (role === "guest" && host?.up && now - host.heard > 6000) lost(host);
      if (now - beat > 5000) {
        beat = now;
        if (socket?.readyState === 1) socket.send('{"type":"HEARTBEAT"}');
      }
    };
  }

  // ---------- what the page uses ----------

  const saved = () => { try { return JSON.parse(sessionStorage.getItem(KEEP)); } catch { return null; } };
  const save = (what) => { try { what ? sessionStorage.setItem(KEEP, JSON.stringify(what)) : sessionStorage.removeItem(KEEP); } catch {} };
  function begin(as, code) {
    role = as;
    room = code;
    runClock();
  }
  // Closing the page ends the game, but a reload brings the host back to it.
  addEventListener("pagehide", () => {
    if (role === "host") save({ room, token, left: Date.now() });
    for (const l of role === "host" ? guests.values() : host ? [host] : []) shut(l);
    socket?.close();
  });

  return {
    dial,
    tell: (bytes) => { send(host, bytes); },
    send: (conn, bytes) => send(guests.get(conn), bytes),
    /** Hands over the functions of the game that this file calls. */
    start(functions) { game = functions; },
    /** Whether this page was running the game `code` before it was reloaded. */
    hosted(code) {
      const was = saved();
      return !!was?.left && was.room === code && Date.now() - was.left < 60e3;
    },
    host(code) {
      const was = saved();
      token = this.hosted(code) ? was.token : random(12);
      me = peer(code);
      // A copy of this tab must not think that it is the host too.
      save(null);
      begin("host", code);
    },
    /** Lets friends in, once the host is in the game. */
    listen() { if (role === "host" && !this.listening) { this.listening = true; listen(); } },
    listening: false,
    guest(code) {
      me = random(16);
      token = random(12);
      begin("guest", code);
    },
    /** The host leaves for good. */
    async over() {
      if (role !== "host") return;
      for (const l of guests.values()) send(l, "over");
      await wait(200);
      role = "";
      save(null);
    },
    get trouble() { return trouble; },
    get hosting() { return role === "host"; },
  };
})();
