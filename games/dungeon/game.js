// The rules of the game. No graphics here: every function changes the plain
// state object `s` and returns what happened, so the page can animate it.
(function (root) {
  // Numbers worth tuning.
  const CONFIG = {
    health: 20,
    roomSize: 4,
    facePerRoom: 3,
    novaCards: 3, // extra cards Frost nova deals
    roomMax: 8, // the most cards a room can grow to
    lossesPerRun: 3,
    lossCards: { 1: [4], 2: [7], 3: [10] }, // monsters that join the deck after a loss, by risk
    startBest: 10, // highest weapon and potion in the starting deck
    startTraps: 10, // highest trap in the starting deck
    startMonsters: 13, // highest monster in the starting deck
    shopSize: 3,
    trimsPerVisit: 2, // cards you may remove or sell in one shop visit
    teleportCards: 6, // two rooms' worth
    sacrificeKills: 3, // kills a weapon needs before you can sacrifice it
    trapStreak: 2, // traps in a row before you find coins
    overdose: 3, // potions in a row before one hurts instead
    // Loot by how high on the map you are, lowest first: gold range, and the chance of also finding a card.
    loot: [
      { gold: [5, 8], card: 0.1 },
      { gold: [8, 11], card: 0.2 },
      { gold: [11, 14], card: 0.3 },
      { gold: [14, 17], card: 0.35 },
      { gold: [17, 21], card: 0.4 },
    ],
    boss: 18, // value of the dragon at the end of the map
    marketSize: 5, // cards for sale in a market
    forgeGold: 10, // what a forge pays when your sword is already the best
    // The sword you start every dungeon with. Upgraded in the shop, one tier at a time.
    startSword: 1, // tier owned at the start of a run, 0 for none
    swords: [
      { name: 'Rusty sword', v: 4, price: 4 },
      { name: 'Iron sword', v: 7, price: 6 },
      { name: 'Steel sword', v: 10, price: 8 },
    ],
    price: { fireball: 20, teleport: 14, nova: 10 },
  };

  // Suits: S monsters, C traps, D weapons, H potions, M spells, T treasure.
  // v is the card's value: J 11, Q 12, K 13, A 14.
  const SPELLS = {
    fireball: { name: 'Fireball', text: 'Burns every other card in the room.' },
    nova: { name: 'Frost nova', text: `Keeps the other cards and deals ${CONFIG.novaCards} more. Face three of them all.` },
    teleport: { name: 'Teleport', text: `Skips the next ${CONFIG.teleportCards} cards in the deck.` },
  };

  // Special weapons only come from sacrifices. v is the value for the fewest kills; each extra kill adds 1.
  const POWERS = {
    blood: { name: 'Bloodthirster', v: 9, text: 'The first monster it kills cannot wear it down or break it.' },
    cleaver: { name: 'Cleaver', v: 8, text: 'One swing hits two: the monster you pick and the weakest other one in the room.' },
    scry: { name: 'Staff of scrying', v: 7, text: 'Shows the top card of the deck while you hold it.' },
  };

  // Places on the map. You reach one by winning the dungeon on the road to it.
  const PLACES = {
    gate: { name: 'Gate', text: 'The way in.' },
    camp: { name: 'Camp', text: 'Nothing but a fire and the shop.' },
    shrine: { name: 'Shrine', text: 'Remove or sell one more card here.' },
    market: { name: 'Market', text: `${CONFIG.marketSize} cards for sale instead of ${CONFIG.shopSize}.` },
    forge: { name: 'Forge', text: `Upgrades your starter sword for free, or pays ${CONFIG.forgeGold} gold if it is the best.` },
    vault: { name: 'Vault', text: 'Always holds a strong weapon, potion or spell.' },
    boss: { name: 'Dragon’s hoard', text: 'The end of the road.' },
  };
  // The map: one gate, then columns of places, then the boss. Lane 0 is the lowest and poorest.
  const MAP = {
    start: 2,
    columns: [[1, 3], [0, 4], [0, 4], [0, 4], [0, 4], [1, 3]], // lowest and highest lane in each column
    kinds: [['camp'], ['camp', 'shrine'], ['market', 'shrine'], ['market', 'shrine', 'forge'], ['forge', 'vault']],
  };

  const cap = v => Math.max(2, Math.min(14, v));
  // The dungeons on the roads. 
  // `change` and `runs` (how often you may run) last for that dungeon only. Risk 3 dungeons hide a treasure.
  // `adds` are the monsters that join your deck for good, for dungeon 2, 3 and so on: every road gets worse.
  const ROADS = {
    1: [[6], [9], [11, 8], [13, 10], [14, 12], [14, 13, 10]],
    2: [[7, 4], [10, 6], [12, 9], [14, 10, 6], [14, 13, 8], [14, 14, 10]],
    3: [[10, 6], [13, 8], [14, 11, 6], [14, 13, 9], [14, 14, 11], [14, 14, 13, 8]],
  };
  const DUNGEONS = {
    gate: { risk: 1, name: 'The gate', text: 'No surprises here.', adds: [] },
    boss: { risk: 3, name: 'Dragon’s lair', text: `A dragon worth ${CONFIG.boss} waits near the bottom of the deck. You cannot leave it behind or skip it.`, adds: [], boss: true },
    tunnels: { risk: 1, name: 'Trapped tunnels', text: 'Monsters worth 5 or less are traps here.', adds: ROADS[1], change: cards => cards.map(c => (c.suit === 'S' && c.v <= 5 ? { ...c, suit: 'C' } : c)) },
    slimes: { risk: 1, name: 'Slime pits', text: 'Three extra slimes live here.', adds: ROADS[1], change: (cards, make) => cards.concat([2, 3, 3].map(v => make('S', v))) },
    scrap: { risk: 2, name: 'Scrap yard', text: 'Five rusty weapons worth 2 are mixed in here.', adds: ROADS[2], change: (cards, make) => cards.concat([2, 2, 2, 2, 2].map(v => make('D', v))) },
    locked: { risk: 2, name: 'Locked keep', text: 'You can only run twice here.', adds: ROADS[2], runs: 2 },
    lair: { risk: 3, name: "Watcher's lair", text: 'A treasure is hidden here.', adds: ROADS[3], treasure: true },
    tomb: { risk: 3, name: 'Royal tomb', text: 'A treasure is hidden here.', adds: ROADS[3], treasure: true },
  };

  const shuffle = (list, rng) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const maker = s => (suit, v, extra) => ({ id: s.nextId++, suit, v, ...extra });
  const pickOne = (list, rng) => list[Math.floor(rng() * list.length)];

  function makeMap(rng) {
    const only = kind => MAP.kinds.map((_, lane) => (lane === MAP.start ? kind : null));
    const column = ([lo, hi]) => MAP.kinds.map((kinds, lane) => (lane >= lo && lane <= hi ? pickOne(kinds, rng) : null));
    return [only('gate'), ...MAP.columns.map(column), only('boss')];
  }
  // The lanes you can reach in the next column from a lane: three next to each other, lowest first.
  // The lowest is always the low risk road and the highest the high risk one.
  function reach(map, col, lane) {
    const open = (map[col + 1] || []).map((kind, i) => (kind ? i : -1)).filter(i => i >= 0);
    if (open.length <= 3) return open;
    const from = Math.max(open[0], Math.min(open[open.length - 1] - 2, lane - 1));
    return [from, from + 1, from + 2];
  }

  function newRun(rng = Math.random) {
    const s = {
      phase: 'intro', nextId: 1, dungeon: 1, cleared: 0, losses: 0, gold: 0, sword: CONFIG.startSword, where: null,
      map: makeMap(rng), trail: [], to: { col: 0, lane: MAP.start }, perk: '', // trail: places reached; to: where this road leads; perk: the place you shop in
      deck: [], draw: [], room: [], weapon: null, hp: CONFIG.health,
      ran: false, runs: 0, potionUsed: false, faced: 0, need: 0,
      streak: { suit: '', n: 0 }, pulls: [], // pulls: kills of each weapon sacrificed in this dungeon
      loot: null, found: [], shop: [], trims: 0, paths: [], added: [], // trims: cards removed or sold this visit
    };
    const make = maker(s);
    const upTo = { S: CONFIG.startMonsters, C: CONFIG.startTraps, D: CONFIG.startBest, H: CONFIG.startBest };
    for (const suit in upTo) for (let v = 2; v <= upTo[suit]; v++) s.deck.push(make(suit, v));
    s.paths = roads(s, rng);
    return s;
  }

  // `sword` is the tier owned, 0 for none. The card is never part of the deck.
  const swordCard = (s, tier) => maker(s)('D', CONFIG.swords[tier - 1].v, { sword: tier });
  // What losing in a dungeon of this risk would add.
  const lossCards = r => CONFIG.lossCards[r];
  const risk = s => (s.where ? DUNGEONS[s.where].risk : 1);

  function enter(s, rng = Math.random) {
    const at = DUNGEONS[s.where], make = maker(s);
    let cards = s.deck.slice();
    if (at && at.change) cards = at.change(cards, make);
    if (at && at.treasure) cards.push(make('T', 0));
    const draw = shuffle(cards, rng);
    if (at && at.boss) draw.splice(Math.floor(rng() * 3), 0, make('S', CONFIG.boss, { boss: true }));
    Object.assign(s, {
      phase: 'room', draw, room: Array(CONFIG.roomSize).fill(null),
      weapon: s.sword ? { card: swordCard(s, s.sword), slain: [] } : null,
      hp: CONFIG.health, ran: false, runs: 0, streak: { suit: '', n: 0 }, pulls: [], loot: null, found: [], shop: [], paths: [], added: [],
    });
    deal(s);
  }

  // Starts a room: fills the empty places, or adds `extra` cards to the ones that stay.
  // The top of the draw pile is the end of the array.
  function deal(s, extra = 0) {
    const stay = s.room.filter(Boolean);
    const size = Math.max(CONFIG.roomSize, Math.min(CONFIG.roomMax, stay.length + Math.min(extra, s.draw.length)), stay.length);
    if (s.room.length > size) s.room = stay;
    while (s.room.length < size) s.room.push(null);
    for (let i = 0; i < s.room.length; i++) if (!s.room[i] && s.draw.length) s.room[i] = s.draw.pop();
    const n = s.room.filter(Boolean).length;
    s.faced = 0;
    s.potionUsed = false;
    s.need = Math.max(1, Math.min(CONFIG.facePerRoom, n - 1)); // one card can always be left
  }

  // A weapon's power now: its own value until it kills, then the value of its last kill.
  const power = w => (w ? Math.min(w.card.v, ...w.slain.map(c => c.v)) : 0);

  // One blow against one monster. A monster above the weapon's power breaks it, after
  // the weapon has taken its power off the hit. Changes hp and weapon on `t`.
  function strike(t, card, p = power(t.weapon)) {
    const w = t.weapon, hit = { card, damage: Math.max(0, card.v - p), broke: false, loose: false };
    t.hp = Math.max(0, t.hp - hit.damage);
    if (!w) return hit;
    hit.loose = w.card.power === 'blood' && !w.used; // this kill neither breaks it, wears it down nor stays on it
    w.used = (w.used || 0) + 1;
    hit.broke = !hit.loose && card.v > p;
    if (hit.broke) t.weapon = null;
    else if (!hit.loose) w.slain.push(card);
    return hit;
  }

  const inRow = (s, card) => (s.streak.suit === card.suit ? s.streak.n : 0) + 1;

  // What the card at place i does to hp, weapon and room. `t` is the state, or a copy of it.
  function resolve(t, i) {
    const card = t.room[i], n = inRow(t, card);
    const r = { card, damage: 0, heal: 0, row: n };
    t.room[i] = null;
    if (card.suit === 'S') {
      r.kind = 'monster';
      r.withWeapon = !!t.weapon;
      const p = power(t.weapon); // a cleaver hits both monsters with the power it had before the swing
      Object.assign(r, strike(t, card));
      if (t.hp > 0 && t.weapon && t.weapon.card.power === 'cleaver') {
        const other = t.room.filter(c => c && c.suit === 'S').sort((a, b) => a.v - b.v)[0];
        if (other) {
          t.room[t.room.indexOf(other)] = null;
          r.cleave = strike(t, other, p);
          r.damage += r.cleave.damage;
          r.broke = r.cleave.broke;
        }
      }
      r.kills = t.weapon ? t.weapon.slain.length : 0;
    } else if (card.suit === 'C') {
      r.kind = 'trap';
      r.damage = Math.floor(card.v / 2);
      t.hp = Math.max(0, t.hp - r.damage);
      r.coins = t.hp > 0 && n >= CONFIG.trapStreak ? coinRange(n) : null;
    } else if (card.suit === 'H') {
      r.kind = n >= CONFIG.overdose ? 'overdose' : 'potion';
      r.wasted = t.potionUsed;
      if (r.kind === 'overdose') r.damage = card.v;
      else if (!t.potionUsed) r.heal = Math.min(CONFIG.health - t.hp, card.v);
      t.hp = Math.max(0, t.hp + r.heal - r.damage);
      t.potionUsed = true;
    } else if (card.suit === 'D') {
      r.kind = 'weapon';
      t.weapon = { card, slain: [], used: 0 };
    } else r.kind = card.suit === 'M' ? card.spell : 'treasure';
    t.streak = { suit: card.suit, n };
    return r;
  }
  // Coins found on the nth trap in a row: 1 to 2, then 1 to 3, and so on.
  const coinRange = n => [1, n];

  // What facing a card would do, without doing it.
  function foresee(s, card) {
    const t = { ...s, room: s.room.slice(), weapon: s.weapon && { ...s.weapon, slain: s.weapon.slain.slice() } };
    const r = resolve(t, s.room.indexOf(card));
    r.dead = t.hp <= 0;
    return r;
  }

  const canSacrifice = s => s.phase === 'room' && !!s.weapon && s.weapon.slain.length >= CONFIG.sacrificeKills;
  // Gives up the held weapon now for a special one, which you only get by winning.
  function sacrifice(s) {
    if (!canSacrifice(s)) return null;
    const { card, slain } = s.weapon;
    s.pulls.push(slain.length);
    s.weapon = null;
    return { card, slain };
  }

  // How many runs are left here, or Infinity when there is no limit.
  const runsLeft = s => ((s.where && DUNGEONS[s.where].runs) || Infinity) - s.runs;

  // Why running is not possible, or null when it is.
  function runBlocked(s) {
    if (s.phase !== 'room') return 'none';
    if (runsLeft(s) <= 0) return 'locked';
    if (s.faced) return 'entered';
    if (s.ran) return 'twice';
    if (!s.draw.length) return 'last';
    return null;
  }

  function run(s, rng = Math.random) {
    if (runBlocked(s)) return null;
    const cards = s.room.filter(Boolean);
    s.draw = shuffle(cards, rng).concat(s.draw);
    s.room = Array(CONFIG.roomSize).fill(null);
    deal(s);
    s.ran = true;
    s.runs++;
    return { kind: 'run', cards };
  }

  function face(s, id, rng = Math.random) {
    const i = s.room.findIndex(c => c && c.id === id);
    if (s.phase !== 'room' || i < 0) return null;
    const r = resolve(s, i);
    let next = false, extra = 0; // does this card end the room early, and with how many extra cards?
    if (r.coins) {
      const [lo, hi] = r.coins;
      r.coins = lo + Math.floor(rng() * (hi - lo + 1));
      s.gold += r.coins;
    } else if (r.kind === 'teleport') {
      const cut = s.draw.splice(-CONFIG.teleportCards);
      s.draw.push(...cut.filter(c => c.boss)); // the boss cannot be skipped
      r.gone = cut.filter(c => !c.boss);
    }
    else if (r.kind === 'nova') { next = true; extra = CONFIG.novaCards; }
    else if (r.kind === 'fireball') {
      next = true;
      r.gone = s.room.filter(c => c && !c.boss);
      s.room = s.room.map(c => (c && c.boss ? c : null));
    } else if (r.kind === 'treasure') {
      r.found = special(s, rng);
      s.deck.push(r.found);
      s.found.push(r.found);
    }
    s.faced += r.cleave ? 2 : 1;
    if (s.hp <= 0) lose(s, rng);
    else if (next || s.faced >= s.need || !s.room.some(Boolean)) {
      const left = s.room.filter(Boolean);
      // With the deck empty, the last card is left behind, unless it is the boss.
      if (!s.draw.length && left.length <= 1 && !(left[0] && left[0].boss)) { r.left = left[0] || null; win(s, rng); } else { deal(s, extra); s.ran = false; }
    }
    return r;
  }

  // Cards that are not in the starting deck: strong weapons, strong potions and spells.
  function special(s, rng) {
    const make = maker(s), roll = rng();
    if (roll < 0.3) return make('D', CONFIG.startBest + 1 + Math.floor(rng() * (14 - CONFIG.startBest)));
    if (roll < 0.6) return make('H', CONFIG.startBest + 1 + Math.floor(rng() * (14 - CONFIG.startBest)));
    return make('M', 0, { spell: pickOne(Object.keys(SPELLS), rng) });
  }

  // One weapon per sacrifice, with different powers for as long as there are enough.
  function specialWeapons(s, rng) {
    const make = maker(s);
    let left = [];
    return s.pulls.map(kills => {
      if (!left.length) left = shuffle(Object.keys(POWERS), rng);
      const power = left.pop();
      return make('D', cap(POWERS[power].v + kills - CONFIG.sacrificeKills), { power });
    });
  }

  function win(s, rng) {
    s.cleared++;
    s.trail.push(s.to);
    const place = s.map[s.to.col][s.to.lane];
    if (place === 'boss') { s.phase = 'won'; return; }
    const table = CONFIG.loot[place === 'gate' ? 0 : s.to.lane], [lo, hi] = table.gold;
    s.perk = place;
    s.loot = { place, gold: lo + Math.floor(rng() * (hi - lo + 1)), card: place === 'vault' || rng() < table.card ? special(s, rng) : null };
    if (place === 'forge') {
      if (nextSword(s)) { s.sword++; s.loot.forged = true; } else s.loot.gold += CONFIG.forgeGold;
    }
    s.gold += s.loot.gold;
    // You keep one special weapon per dungeon. After more than one sacrifice, you choose which.
    s.loot.pulls = specialWeapons(s, rng);
    s.loot.choose = s.loot.pulls.length > 1;
    if (!s.loot.choose) s.deck.push(...s.loot.pulls);
    if (s.loot.card) s.deck.push(s.loot.card);
    s.dungeon++;
    s.phase = 'loot';
    stock(s, rng);
  }

  function lose(s, rng) {
    s.losses++;
    s.phase = s.losses >= CONFIG.lossesPerRun ? 'over' : 'lost';
    if (s.phase === 'over') return;
    s.perk = '';
    const make = maker(s);
    s.added = lossCards(risk(s)).map(v => make('S', v));
    s.deck.push(...s.added);
    stock(s, rng);
  }

  // The roads from where you are. Each has a dungeon, and leads to a place.
  function roads(s, rng) {
    const at = s.trail[s.trail.length - 1], col = at ? at.col + 1 : 0;
    const lanes = at ? reach(s.map, at.col, at.lane) : [MAP.start];
    return lanes.map((lane, i) => {
      const place = s.map[col][lane];
      let key = place;
      if (!DUNGEONS[place]) {
        const all = Object.keys(DUNGEONS).filter(k => DUNGEONS[k].risk === i + 1 && !PLACES[k]);
        key = pickOne(all.filter(k => k !== s.where), rng);
      }
      return { key, col, lane, place, adds: DUNGEONS[key].adds[s.dungeon - 2] || [] };
    });
  }

  // Fills the shop and finds the roads that lead on.
  function stock(s, rng) {
    const seen = new Set();
    s.trims = 0;
    s.shop = [];
    while (s.shop.length < (s.perk === 'market' ? CONFIG.marketSize : CONFIG.shopSize)) {
      const c = special(s, rng), key = c.suit + c.v + (c.spell || '');
      if (!seen.has(key)) { seen.add(key); s.shop.push(c); }
    }
    s.paths = roads(s, rng);
  }

  const buyPrice = c => (c.spell ? CONFIG.price[c.spell] : c.v + 3);
  // What taking a card out of the deck costs. Monsters cost their value and traps what they
  // would hurt you. Everything else is sold for half its worth, so its price is negative.
  const trimPrice = c => (c.suit === 'S' ? c.v : c.suit === 'C' ? Math.max(1, Math.floor(c.v / 2)) : -Math.floor((c.spell ? CONFIG.price[c.spell] : c.v) / 2));
  const trimsLeft = s => CONFIG.trimsPerVisit + (s.perk === 'shrine' ? 1 : 0) - s.trims;

  function takeWeapon(s, id) {
    const c = s.phase === 'loot' && s.loot.choose && s.loot.pulls.find(x => x.id === id);
    if (!c) return false;
    s.loot.pulls = [c];
    s.loot.choose = false;
    s.deck.push(c);
    return true;
  }
  function openShop(s) {
    if (s.phase !== 'loot' && s.phase !== 'lost' || s.phase === 'loot' && s.loot.choose) return false;
    s.phase = 'shop';
    return true;
  }
  function buy(s, id) {
    const c = s.shop.find(x => x && x.id === id);
    if (s.phase !== 'shop' || !c || s.gold < buyPrice(c)) return false;
    s.gold -= buyPrice(c);
    s.shop = s.shop.map(x => (x === c ? null : x));
    s.deck.push(c);
    return true;
  }
  // The next sword tier for sale, or null when you own the best one.
  const nextSword = s => CONFIG.swords[s.sword] || null;
  function buySword(s) {
    const next = nextSword(s);
    if (s.phase !== 'shop' || !next || s.gold < next.price) return false;
    s.gold -= next.price;
    s.sword++;
    return true;
  }
  function trim(s, id) {
    const c = s.deck.find(x => x.id === id);
    if (s.phase !== 'shop' || !c || trimsLeft(s) <= 0 || s.gold < trimPrice(c)) return false;
    s.trims++;
    s.gold -= trimPrice(c);
    s.deck = s.deck.filter(x => x !== c);
    return true;
  }
  function leaveShop(s) {
    if (s.phase !== 'shop') return false;
    s.phase = 'path';
    return true;
  }
  // From the title to the map.
  function begin(s) {
    if (s.phase !== 'intro') return false;
    s.phase = 'path';
    return true;
  }
  function choose(s, i, rng = Math.random) {
    const p = s.paths[i];
    if (s.phase !== 'path' || !p) return false;
    const make = maker(s);
    s.deck.push(...p.adds.map(v => make('S', v)));
    s.where = p.key;
    if (p.col !== undefined) s.to = { col: p.col, lane: p.lane };
    enter(s, rng);
    return true;
  }

  const api = { CONFIG, SPELLS, POWERS, DUNGEONS, PLACES, reach, newRun, begin, enter, run, runBlocked, runsLeft, face, foresee, power, canSacrifice, sacrifice, buyPrice, trimPrice, trimsLeft, takeWeapon, openShop, buy, nextSword, buySword, lossCards, trim, leaveShop, choose };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Game = api;
})(typeof self !== 'undefined' ? self : this);
