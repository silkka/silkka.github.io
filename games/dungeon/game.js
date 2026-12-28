// The rules of the game. No graphics here, only a plain state object `s`.
// Everything you can do is a step: it leaves `s` alone and returns { state, events }, the next
// state and a list of what happened, in order, which the page plays. No events means the rules
// do not allow it now, and the state is the one you gave.
// Chance is part of the state too, so the same state and move always lead to the same step, and a
// run is its `seed` and its `moves`: see `replay`.
//
// The code keeps plain card game words, and only names and texts know about the snowman. On screen
// a room is a day, a dungeon is a stage half a season long, running is hiding, health is snow, gold is carrots,
// potions are treats, traps are hazards, the sword is his arm and a sacrifice is a weapon you bury.
(function (root) {
  // Numbers worth tuning.
  const CONFIG = {
    health: 20,
    roomSize: 4,
    facePerRoom: 3,
    novaCards: 3, // extra cards a cold snap deals
    roomMax: 8, // the most cards a room can grow to
    lossesPerRun: 3,
    lossCards: { 1: [4], 2: [7], 3: [10] }, // monsters that join the deck after a loss, by risk
    startBest: 10, // highest weapon and potion in the starting deck
    startTraps: 10, // highest trap in the starting deck
    startMonsters: 13, // highest monster in the starting deck
    shopSize: 3,
    pack: { size: 3, better: 0.2, price: 16 }, // booster pack: cards in it, and the chance of each to be a special one
    trimsPerVisit: 2, // cards you may remove or sell in one shop visit
    teleportCards: 6, // two rooms' worth
    sacrificeKills: 3, // kills a weapon needs before you can sacrifice it
    trapStreak: 2, // traps in a row before you find coins
    overdose: 3, // potions in a row before one hurts instead
    climb: 2, // how far above its last kill a giant snowball is worth
    whet: 3, // what fresh ice adds to a weapon
    fort: 10, // the most a snow fort takes off one hit
    theft: 4, // gold a hare takes when you leave it behind
    // Loot by how high on the map you are, lowest first: gold range, and the chance of also finding a card.
    loot: [
      { gold: [5, 8], card: 0.1 },
      { gold: [8, 11], card: 0.2 },
      { gold: [11, 14], card: 0.3 },
      { gold: [14, 17], card: 0.35 },
      { gold: [17, 21], card: 0.4 },
    ],
    boss: 18, // value of the sun at the end of the map
    marketSize: 5, // cards for sale in a market
    forgeGold: 10, // what a forge pays when your sword is already the best
    // The arm you start every dungeon with. Upgraded in the shop, one tier at a time.
    startSword: 1, // tier owned at the start of a run, 0 for none
    swords: [
      { name: 'Twig arm', v: 4, price: 4 },
      { name: 'Branch arm', v: 7, price: 6 },
      { name: 'Birch arm', v: 10, price: 8 },
    ],
    price: { fireball: 20, freeze: 20, teleport: 14, whet: 14, fort: 14, nova: 10 },
  };

  // Suits: S monsters, C traps, D weapons, H potions, M spells, T treasure.
  // v is the card's value: J 11, Q 12, K 13, A 14.
  const SPELLS = {
    fireball: { name: 'Avalanche', text: 'Sweeps away every other card of the day.' },
    nova: { name: 'Cold snap', text: `Keeps the other cards and deals ${CONFIG.novaCards} more. Face three of them all.` },
    teleport: { name: 'Sled ride', text: `Skips the next ${CONFIG.teleportCards} cards in the deck.` },
    whet: { name: 'Fresh ice', text: `Your weapon is like new and worth ${CONFIG.whet} more, but its kills no longer count for burying it.` },
    freeze: { name: 'Flash freeze', text: 'The strongest other enemy of the day freezes into an icicle worth half.' },
    fort: { name: 'Snow fort', text: `Takes up to ${CONFIG.fort} off the next hit, big or small.` },
  };

  // Special weapons only come from sacrifices. v is the value for the fewest kills; each extra kill adds 1.
  const POWERS = {
    blood: { name: 'Everfrost', v: 9, text: 'The first enemy it beats cannot wear it down or break it.' },
    cleaver: { name: 'Snow plough', v: 8, text: 'One push hits two: the enemy you pick and the weakest other one that day.' },
    scry: { name: 'Weathervane', v: 7, text: 'Shows the top card of the deck while you hold it.' },
    snowball: { name: 'Giant snowball', v: 6, text: `After a kill it is worth ${CONFIG.climb} more than that enemy, so start small.` },
    sweeper: { name: 'Street sweeper', v: 8, text: 'Fights hazards too. They wear it down, break it and count as kills.' },
  };

  // Cards that change when you leave them behind for the next day. v is the value they start at,
  // and `grow` what they gain each time.
  const TRAITS = {
    sorbet: { suit: 'H', v: 5, grow: 4, name: 'Slow-set sorbet', text: 'Gains 4 each day you leave it behind, up to 14.' },
    bonfire: { suit: 'S', v: 5, grow: 3, name: 'Bonfire', text: 'Gains 3 each day you leave it behind, up to 14.' },
    hare: { suit: 'S', v: 10, name: 'Hungry hare', text: `Leave it behind and it eats ${CONFIG.theft} carrots, then hops off. It stays if you have fewer.` },
  };

  // Places on the map. You reach one by winning the dungeon on the road to it.
  const PLACES = {
    gate: { name: 'Front yard', text: 'Where you were built.' },
    camp: { name: 'Snowdrift', text: 'Nothing but some shade and the shop.' },
    shrine: { name: 'Ice hole', text: 'Remove or sell one more card here.' },
    market: { name: 'Market', text: `${CONFIG.marketSize} cards for sale instead of ${CONFIG.shopSize}.` },
    forge: { name: 'Toolshed', text: `Upgrades your arm for free, or pays ${CONFIG.forgeGold} carrots if it is the best.` },
    vault: { name: 'Freezer', text: 'Always holds a strong weapon, treat or spell.' },
    boss: { name: 'Midsummer', text: 'The end of the road.' },
  };
  // The map: one gate, then columns of places, then the boss. Lane 0 is the lowest and poorest.
  const MAP = {
    start: 2,
    columns: [[1, 3], [0, 4], [0, 4], [0, 4], [0, 4], [1, 3]], // lowest and highest lane in each column
    kinds: [['camp'], ['camp', 'shrine'], ['market', 'shrine'], ['market', 'shrine', 'forge'], ['forge', 'vault']],
  };

  // A run goes through the year, one dungeon after the other. Seasons are for names and looks only.
  const SEASONS = [
    { id: 'autumn', name: 'Autumn', times: ['Early autumn', 'Late autumn'] },
    { id: 'winter', name: 'Winter', times: ['Early winter', 'Late winter'] },
    { id: 'spring', name: 'Spring', times: ['Early spring', 'Late spring'] },
    { id: 'summer', name: 'Summer', times: ['Early summer', 'Midsummer'] },
  ];
  const HALVES = 2; // dungeons per season
  // Both take the number of the dungeon, which counts from 1.
  const seasonAt = n => SEASONS[Math.min(SEASONS.length, Math.ceil(n / HALVES)) - 1];
  const timeAt = n => seasonAt(n).times[(n - 1) % HALVES];

  const cap = v => Math.max(2, Math.min(14, v));
  // The dungeons on the roads.
  // `change` and `runs` (how often you may run) last for that dungeon only. Risk 3 dungeons hide a cool box.
  // `name` is one for all year, or one per season.
  // `adds` are the monsters that join your deck for good, for dungeon 2, 3 and so on: every road gets worse.
  // A name is a monster from TRAITS, about as bad as a plain 6.
  const ROADS = {
    1: [[6], [9], [11, 8], [13, 10], [14, 12], [14, 13, 10]],
    2: [[7, 4], [10, 'hare'], [12, 9], [14, 10, 'bonfire'], [14, 13, 8], [14, 14, 10]],
    3: [[10, 'bonfire'], [13, 8], [14, 11, 'hare'], [14, 13, 9], [14, 14, 11], [14, 14, 13, 8]],
  };
  // Cards mixed in for one dungeon. `guest` marks them, so the page can say they are not from your deck.
  const guests = (suit, values) => cards => cards.concat(values.map(v => ({ suit, v, guest: true })));
  const DUNGEONS = {
    gate: { risk: 1, name: 'The front yard', text: 'No surprises here.', adds: [] },
    boss: { risk: 3, name: 'Midsummer day', text: `The sun waits near the bottom, worth ${CONFIG.boss}. You cannot skip it.`, adds: [], boss: true },
    tunnels: { risk: 1, name: ['Slippery leaves', 'Salted road', 'Muddy track', 'Hot sand'], text: 'Enemies worth 5 or less are hazards here.', adds: ROADS[1], change: cards => cards.map(c => (c.suit === 'S' && c.v <= 5 ? { ...c, suit: 'C' } : c)) },
    slimes: { risk: 1, name: ['Lantern path', 'Candle street', 'May Day picnic', 'Camping site'], text: 'Three extra matches are lit here.', adds: ROADS[1], change: guests('S', [2, 3, 3]) },
    scrap: { risk: 2, name: ['First frost', 'Icy eaves', 'Dripping eaves', 'Cold cellar'], text: 'Five small icicles worth 2 are mixed in here.', adds: ROADS[2], change: guests('D', [2, 2, 2, 2, 2]) },
    locked: { risk: 2, name: ['Bare forest', 'Open ice', 'Flooded field', 'Treeless beach'], text: 'Little shade. You can only hide twice here.', adds: ROADS[2], runs: 2 },
    lair: { risk: 3, name: ['Harvest fair', 'Power plant', 'Greenhouse', 'Beach resort'], text: 'A cool box is hidden here.', adds: ROADS[3], treasure: true },
    tomb: { risk: 3, name: ['Smokehouse', 'Sauna village', 'Hot spring', 'Desert'], text: 'A cool box is hidden here.', adds: ROADS[3], treasure: true },
  };

  // What a dungeon is called when it is the nth of the run.
  const nameAt = (key, n) => {
    const { name } = DUNGEONS[key];
    return Array.isArray(name) ? name[SEASONS.indexOf(seasonAt(n))] : name;
  };

  const shuffle = (list, rng) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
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

  // ---------- steps ----------
  // A step is the next state, and the events that led to it.
  const step = (state, ...events) => ({ state, events });
  // Carries on from a step with the next rule, and adds its events to the list.
  const then = (before, rule) => {
    const after = rule(before.state);
    return step(after.state, ...before.events, ...after.events);
  };
  const has = (events, type) => events.some(e => e.type === type);
  // Gives new cards their ids; cards that have one keep it. Returns the state that has counted them, and the cards.
  const mint = (s, cards) => [{ ...s, nextId: s.nextId + cards.length }, cards.map((c, i) => (c.id ? c : { id: s.nextId + i, ...c }))];
  const odd = trait => ({ suit: TRAITS[trait].suit, v: TRAITS[trait].v, trait });
  const monsters = list => list.map(v => (TRAITS[v] ? odd(v) : { suit: 'S', v }));
  // Dice that always roll the same after the same seed (mulberry32). `at` is the seed to carry on from.
  function dice(seed) {
    const rng = () => {
      rng.at = (rng.at + 0x6d2b79f5) | 0;
      let t = Math.imul(rng.at ^ (rng.at >>> 15), 1 | rng.at);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    rng.at = seed;
    return rng;
  }
  const roll = ([lo, hi], rng) => lo + Math.floor(rng() * (hi - lo + 1));

  // The only real chance is in picking a seed.
  function newRun(seed = Math.floor(Math.random() * 2 ** 32)) {
    const rng = dice(seed);
    const top = { S: CONFIG.startMonsters, C: CONFIG.startTraps, D: CONFIG.startBest, H: CONFIG.startBest };
    const cards = Object.keys(top).flatMap(suit => Array.from({ length: top[suit] - 1 }, (_, i) => ({ suit, v: i + 2 })));
    const [s, deck] = mint({
      seed, luck: seed, moves: [], // luck: the seed for the next move; moves: everything done so far, as [name, id or place]
      phase: 'intro', nextId: 1, dungeon: 1, cleared: 0, losses: 0, gold: 0, sword: CONFIG.startSword, where: null,
      map: makeMap(rng), trail: [], to: { col: 0, lane: MAP.start }, perk: '', // trail: places reached; to: where this road leads; perk: the place you shop in
      deck: [], draw: [], room: [], weapon: null, hp: CONFIG.health, fort: 0, // fort: what a snow fort takes off the next hit
      ran: false, runs: 0, potionUsed: false, faced: 0, need: 0,
      streak: { suit: '', n: 0 }, pulls: [], // pulls: kills of each weapon sacrificed in this dungeon
      loot: null, found: [], shop: [], pack: false, trims: 0, paths: [], added: [], // pack: is one for sale; trims: cards removed or sold this visit
    }, cards);
    const paths = roads(s, rng);
    return { ...s, deck, paths, luck: rng.at };
  }

  // What losing in a dungeon of this risk would add.
  const lossCards = r => CONFIG.lossCards[r];
  const risk = s => (s.where ? DUNGEONS[s.where].risk : 1);

  function enter(s, rng) {
    const at = DUNGEONS[s.where] || {};
    const cards = at.change ? at.change(s.deck) : s.deck;
    const [a, pile] = mint(s, at.treasure ? [...cards, { suit: 'T', v: 0 }] : cards);
    const [b, boss] = mint(a, at.boss ? [{ suit: 'S', v: CONFIG.boss, boss: true }] : []);
    // `sword` is the tier owned, 0 for none. The card is never part of the deck.
    const [c, [sword]] = mint(b, s.sword ? [{ suit: 'D', v: CONFIG.swords[s.sword - 1].v, sword: s.sword }] : []);
    const mixed = shuffle(pile, rng), under = boss.length ? Math.floor(rng() * 3) : 0; // cards below the boss
    return then(step({
      ...c,
      phase: 'room', draw: [...mixed.slice(0, under), ...boss, ...mixed.slice(under)], room: Array(CONFIG.roomSize).fill(null),
      weapon: sword ? { card: sword, slain: [] } : null,
      hp: CONFIG.health, fort: 0, ran: false, runs: 0, streak: { suit: '', n: 0 }, pulls: [], loot: null, found: [], shop: [], paths: [], added: [],
    }, { type: 'entered', where: s.where, dungeon: s.dungeon }), t => deal(t));
  }

  // Starts a room: fills the empty places, or adds `extra` cards to the ones that stay.
  // The top of the draw pile is the end of the array.
  function deal(s, extra = 0) {
    const stay = s.room.filter(Boolean);
    const size = Math.max(CONFIG.roomSize, Math.min(CONFIG.roomMax, stay.length + Math.min(extra, s.draw.length)), stay.length);
    const places = s.room.length > size ? stay : s.room;
    const left = Math.max(0, s.draw.length - (size - stay.length)); // cards still in the pile afterwards
    const cards = s.draw.slice(left).reverse(), next = cards.values();
    return step({
      ...s,
      room: Array.from({ length: size }, (_, i) => places[i] || next.next().value || null),
      draw: s.draw.slice(0, left),
      faced: 0,
      potionUsed: false,
      need: Math.max(1, Math.min(CONFIG.facePerRoom, stay.length + cards.length - 1)), // one card can always be left
    }, { type: 'dealt', cards });
  }

  // Leaving cards for the next day: some grow, and a hare takes your gold and goes.
  function overnight(s) {
    return s.room.filter(c => c && c.trait).reduce((before, card) => then(before, t => {
      const { grow } = TRAITS[card.trait], swap = to => t.room.map(c => (c === card ? to : c));
      if (grow) {
        const v = cap(card.v + grow);
        return v > card.v ? step({ ...t, room: swap({ ...card, v }) }, { type: 'grew', card, to: v }) : step(t);
      }
      if (t.gold < CONFIG.theft) return step(t);
      return step({ ...t, gold: t.gold - CONFIG.theft, room: swap(null) }, { type: 'hopped', card, amount: CONFIG.theft });
    }), step(s));
  }

  // A weapon's power now: its own value until it kills, then the value of its last kill. `edge` is
  // what fresh ice added. A giant snowball goes by its last kill alone, so it can also gain power.
  const power = w => {
    if (!w) return 0;
    const last = w.slain[w.slain.length - 1];
    if (last && w.card.power === 'snowball') return cap(last.v + CONFIG.climb);
    return Math.min(cap(w.card.v + (w.edge || 0)), ...w.slain.map(c => c.v));
  };

  // Takes a card out of the room to face it.
  const take = (s, card) => ({ ...s, room: s.room.map(c => (c && c.id === card.id ? null : c)), faced: s.faced + 1 });
  // A snow fort takes the first hit, and is gone after it.
  const hurt = (s, amount) => {
    const off = Math.min(s.fort, amount), left = amount - off;
    return step({ ...s, fort: 0, hp: Math.max(0, s.hp - left) }, ...(off ? [{ type: 'sheltered', amount: off }] : []), ...(left ? [{ type: 'hurt', amount: left }] : []));
  };

  // ---------- what each card does ----------
  // `s` is the state after the card has left the room and joined the streak.
  const RULES = { S: fight, C: spring, H: drink, D: equip, T: openChest, fireball, nova, teleport, whet, freeze, fort };
  const play = (s, card, rng) => then(
    step({ ...take(s, card), streak: { suit: card.suit, n: inRow(s, card) } }, { type: 'faced', card }),
    t => RULES[card.spell || card.suit](t, card, rng),
  );
  const inRow = (s, card) => (s.streak.suit === card.suit ? s.streak.n : 0) + 1;

  function fight(s, card) {
    const p = power(s.weapon); // a cleaver hits both monsters with the power it had before the swing
    const first = strike(s, card, p), w = first.state.weapon;
    const other = w && w.card.power === 'cleaver' && s.room.filter(c => c && c.suit === 'S').sort((a, b) => a.v - b.v)[0];
    const blows = other ? then(first, t => strike(take(t, other), other, p, true)) : first;
    return blocked(blows, card);
  }
  // Says so when a card did no damage at all.
  const blocked = (before, card) => (has(before.events, 'hurt') || has(before.events, 'sheltered') ? before : then(before, t => step(t, { type: 'blocked', card })));

  // One blow against one monster, or against a trap with a street sweeper. A card above the weapon's
  // power breaks it, after the weapon has taken its power off the hit. Traps hurt for half of what is left.
  function strike(s, card, p, cleaved = false) {
    const w = s.weapon, over = Math.max(0, card.v - p), damage = card.suit === 'C' ? Math.floor(over / 2) : over;
    const loose = !!w && w.card.power === 'blood' && !w.used; // this kill neither breaks it, wears it down nor stays on it
    const broke = !!w && !loose && card.v > p;
    const weapon = w && !broke ? { ...w, used: (w.used || 0) + 1, slain: loose ? w.slain : [...w.slain, card] } : null;
    const kill = step({ ...s, weapon }, { type: 'killed', card, weapon: w ? w.card : null, loose, cleaved }, ...(broke ? [{ type: 'broke', card: w.card }] : []));
    return damage ? then(kill, t => hurt(t, damage)) : kill;
  }

  function spring(s, card, rng) {
    const n = s.streak.n;
    const sprung = s.weapon && s.weapon.card.power === 'sweeper' ? blocked(strike(s, card, power(s.weapon)), card)
      : then(step(s, { type: 'sprung', card }), t => hurt(t, Math.floor(card.v / 2)));
    return sprung.state.hp > 0 && n >= CONFIG.trapStreak ? then(sprung, t => findCoins(t, coinRange(n), rng)) : sprung;
  }
  // Coins found on the nth trap in a row: 1 to 2, then 1 to 3, and so on.
  const coinRange = n => [1, n];
  function findCoins(s, range, rng) {
    const amount = roll(range, rng);
    return step({ ...s, gold: s.gold + amount }, { type: 'coins', amount, range });
  }

  function drink(s, card) {
    const t = { ...s, potionUsed: true };
    if (s.streak.n >= CONFIG.overdose) return then(step(t, { type: 'overdosed', card }), u => hurt(u, card.v));
    if (s.potionUsed) return step(t, { type: 'wasted', card, why: 'second' });
    const amount = Math.min(CONFIG.health - s.hp, card.v);
    return amount ? step({ ...t, hp: s.hp + amount }, { type: 'healed', card, amount }) : step(t, { type: 'wasted', card, why: 'full' });
  }

  function equip(s, card) {
    return step({ ...s, weapon: { card, slain: [], used: 0 } }, { type: 'equipped', card });
  }

  function openChest(s, card, rng) {
    const [t, [found]] = mint(s, [special(rng)]);
    return step({ ...t, deck: [...t.deck, found], found: [...t.found, found] }, { type: 'found', card: found });
  }

  // Spells never touch the boss.
  function fireball(s) {
    return step({ ...s, room: s.room.map(c => (c && c.boss ? c : null)) }, { type: 'burned', cards: s.room.filter(c => c && !c.boss) });
  }
  function nova(s) {
    return step(s, { type: 'froze', cards: s.room.filter(Boolean) });
  }
  function teleport(s) {
    const cut = s.draw.slice(-CONFIG.teleportCards), rest = s.draw.slice(0, -CONFIG.teleportCards);
    return step({ ...s, draw: [...rest, ...cut.filter(c => c.boss)] }, { type: 'skipped', cards: cut.filter(c => !c.boss) });
  }

  function whet(s) {
    const weapon = s.weapon && { ...s.weapon, slain: [], used: 0, edge: CONFIG.whet };
    return step({ ...s, weapon }, { type: 'whetted', card: weapon && weapon.card, to: power(weapon) });
  }
  // The icicle only lasts for this dungeon, as the monster is still in your deck.
  function freeze(s) {
    const card = s.room.filter(c => c && c.suit === 'S' && !c.boss).sort((a, b) => b.v - a.v)[0];
    if (!card) return step(s, { type: 'chilled', card: null });
    const [t, [into]] = mint(s, [{ suit: 'D', v: cap(Math.ceil(card.v / 2)), frozen: true, guest: true }]);
    return step({ ...t, room: t.room.map(c => (c === card ? into : c)) }, { type: 'chilled', card, into });
  }
  function fort(s) {
    return step({ ...s, fort: CONFIG.fort }, { type: 'built', amount: CONFIG.fort });
  }

  // What facing a card would do: the step it would take, up to where the room might end.
  // Nothing random is given away: coins say what `range` they are in, and `amount` is always the least.
  const foresee = (s, card) => play(s, card, () => 0);

  // ---------- facing a card ----------
  function face(s, id, rng) {
    const card = s.phase === 'room' && s.room.find(c => c && c.id === id);
    return card ? then(play(s, card, rng), t => endTurn(t, card, rng)) : step(s);
  }

  // After a card: lose, stay in the room, win, or go on to the next room.
  function endTurn(s, card, rng) {
    if (s.hp <= 0) return lose(s, rng);
    const cold = card.spell === 'nova', cutShort = cold || card.spell === 'fireball';
    if (!cutShort && s.faced < s.need && s.room.some(Boolean)) return step(s);
    if (isLast(s)) return finish(s, rng);
    // A cold snap keeps the day going, so nothing is left overnight. A hare that leaves can end the dungeon.
    return then(cold ? step(s) : overnight(s), t => (isLast(t) ? finish(t, rng) : deal({ ...t, ran: false }, cold ? CONFIG.novaCards : 0)));
  }
  // With the deck empty, the last card is left behind, unless it is the boss.
  function isLast(s) {
    const left = s.room.filter(Boolean);
    return !s.draw.length && left.length <= 1 && !left.some(c => c.boss);
  }
  function finish(s, rng) {
    const last = s.room.find(Boolean);
    return then(step(s, ...(last ? [{ type: 'left', card: last }] : [])), t => win(t, rng));
  }

  const canSacrifice = s => s.phase === 'room' && !!s.weapon && s.weapon.slain.length >= CONFIG.sacrificeKills;
  // Gives up the held weapon now for a special one, which you only get by winning.
  function sacrifice(s) {
    if (!canSacrifice(s)) return step(s);
    const { card, slain } = s.weapon;
    return step({ ...s, weapon: null, pulls: [...s.pulls, slain.length] }, { type: 'sacrificed', card, cards: slain });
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

  function run(s, _, rng) {
    if (runBlocked(s)) return step(s);
    const cards = s.room.filter(Boolean);
    return then(step({
      ...s, draw: [...shuffle(cards, rng), ...s.draw], room: Array(CONFIG.roomSize).fill(null), ran: true, runs: s.runs + 1,
    }, { type: 'ran', cards }), t => deal(t));
  }

  // Cards that are not in the starting deck: strong weapons, strong potions, potions that grow, and spells.
  // They have no id yet: `mint` gives them one.
  function special(rng) {
    const kind = rng(), strong = () => CONFIG.startBest + 1 + Math.floor(rng() * (14 - CONFIG.startBest));
    if (kind < 0.3) return { suit: 'D', v: strong() };
    if (kind < 0.52) return { suit: 'H', v: strong() };
    if (kind < 0.6) return odd('sorbet');
    return { suit: 'M', v: 0, spell: pickOne(Object.keys(SPELLS), rng) };
  }

  // A booster pack: weapons and potions like the ones you start with, and now and then something better.
  const boosters = rng => Array.from({ length: CONFIG.pack.size }, () => (
    rng() < CONFIG.pack.better ? special(rng) : { suit: pickOne(['D', 'H'], rng), v: roll([2, CONFIG.startBest], rng) }));

  // One weapon per sacrifice, with different powers for as long as there are enough.
  function specialWeapons(pulls, rng) {
    let left = [];
    return pulls.map(kills => {
      if (!left.length) left = shuffle(Object.keys(POWERS), rng);
      const power = left.pop();
      return { suit: 'D', v: cap(POWERS[power].v + kills - CONFIG.sacrificeKills), power };
    });
  }

  function win(s, rng) {
    const place = s.map[s.to.col][s.to.lane];
    const won = { ...s, cleared: s.cleared + 1, trail: [...s.trail, s.to] };
    if (place === 'boss') return step({ ...won, phase: 'won' }, { type: 'won' });
    const table = CONFIG.loot[place === 'gate' ? 0 : s.to.lane];
    const forged = place === 'forge' && !!nextSword(s);
    const gold = roll(table.gold, rng) + (place === 'forge' && !forged ? CONFIG.forgeGold : 0);
    const prize = place === 'vault' || rng() < table.card ? [special(rng)] : [];
    const [t, cards] = mint(won, [...prize, ...specialWeapons(s.pulls, rng)]);
    const card = prize.length ? cards[0] : null, pulls = cards.slice(prize.length);
    const choose = pulls.length > 1; // you keep one special weapon per dungeon, so after several sacrifices you choose
    return step(stock({
      ...t,
      phase: 'loot', perk: place, dungeon: s.dungeon + 1, gold: s.gold + gold, sword: s.sword + (forged ? 1 : 0),
      loot: { place, gold, card, forged, pulls, choose },
      deck: [...t.deck, ...(choose ? [] : pulls), ...(card ? [card] : [])],
    }, rng), { type: 'cleared', place, gold, forged: forged ? s.sword + 1 : 0, cards: [...(choose ? [] : pulls), ...(card ? [card] : [])] });
  }

  function lose(s, rng) {
    const losses = s.losses + 1;
    if (losses >= CONFIG.lossesPerRun) return step({ ...s, losses, phase: 'over' }, { type: 'over' });
    const [t, added] = mint(s, monsters(lossCards(risk(s))));
    return step(stock({ ...t, losses, phase: 'lost', perk: '', added, deck: [...t.deck, ...added] }, rng), { type: 'lost', added });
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
    const size = s.perk === 'market' ? CONFIG.marketSize : CONFIG.shopSize, goods = new Map();
    while (goods.size < size) {
      const c = special(rng), key = c.suit + c.v + (c.spell || '');
      if (!goods.has(key)) goods.set(key, c);
    }
    const [t, shop] = mint(s, [...goods.values()]);
    return { ...t, trims: 0, shop, pack: true, paths: roads(t, rng) };
  }

  const buyPrice = c => (c.spell ? CONFIG.price[c.spell] : c.v + 3);
  // What taking a card out of the deck costs. Monsters cost their value and traps what they
  // would hurt you. Everything else is sold for half its worth, so its price is negative.
  const trimPrice = c => (c.suit === 'S' ? c.v : c.suit === 'C' ? Math.max(1, Math.floor(c.v / 2)) : -Math.floor((c.spell ? CONFIG.price[c.spell] : c.v) / 2));
  const trimsLeft = s => CONFIG.trimsPerVisit + (s.perk === 'shrine' ? 1 : 0) - s.trims;

  // ---------- between dungeons ----------
  function takeWeapon(s, id) {
    const card = s.phase === 'loot' && s.loot.choose && s.loot.pulls.find(x => x.id === id);
    if (!card) return step(s);
    return step({ ...s, loot: { ...s.loot, pulls: [card], choose: false }, deck: [...s.deck, card] }, { type: 'took', card });
  }
  function openShop(s) {
    const open = s.phase === 'lost' || (s.phase === 'loot' && !s.loot.choose);
    return open ? step({ ...s, phase: 'shop' }, { type: 'openedShop' }) : step(s);
  }
  function buy(s, id) {
    const card = s.shop.find(x => x && x.id === id);
    if (s.phase !== 'shop' || !card || s.gold < buyPrice(card)) return step(s);
    const amount = buyPrice(card);
    return step({ ...s, gold: s.gold - amount, shop: s.shop.map(x => (x === card ? null : x)), deck: [...s.deck, card] }, { type: 'bought', card, amount });
  }
  // One pack per visit. You only see the cards once they are yours.
  function openPack(s, _, rng) {
    const { price } = CONFIG.pack;
    if (s.phase !== 'shop' || !s.pack || s.gold < price) return step(s);
    const [t, cards] = mint(s, boosters(rng));
    return step({ ...t, gold: s.gold - price, pack: false, deck: [...t.deck, ...cards] }, { type: 'unpacked', cards, amount: price });
  }
  // The next sword tier for sale, or null when you own the best one.
  const nextSword = s => CONFIG.swords[s.sword] || null;
  function buySword(s) {
    const next = nextSword(s);
    if (s.phase !== 'shop' || !next || s.gold < next.price) return step(s);
    return step({ ...s, gold: s.gold - next.price, sword: s.sword + 1 }, { type: 'upgraded', sword: s.sword + 1, amount: next.price });
  }
  // Takes a card out of the deck for good. You pay to remove monsters and traps, and are paid for the rest.
  function trim(s, id) {
    const card = s.deck.find(x => x.id === id);
    if (s.phase !== 'shop' || !card || trimsLeft(s) <= 0 || s.gold < trimPrice(card)) return step(s);
    const cost = trimPrice(card);
    return step({ ...s, trims: s.trims + 1, gold: s.gold - cost, deck: s.deck.filter(x => x !== card) }, { type: cost < 0 ? 'sold' : 'removed', card, amount: Math.abs(cost) });
  }
  const leaveShop = s => (s.phase === 'shop' ? step({ ...s, phase: 'path' }, { type: 'leftShop' }) : step(s));
  // From the title to the map.
  const begin = s => (s.phase === 'intro' ? step({ ...s, phase: 'path' }, { type: 'setOut' }) : step(s));
  // Takes a road: its monsters join the deck, and you enter its dungeon.
  function choose(s, i, rng) {
    const road = s.paths[i];
    if (s.phase !== 'path' || !road) return step(s);
    const [t, added] = mint(s, monsters(road.adds));
    const to = road.col === undefined ? s.to : { col: road.col, lane: road.lane };
    return then(step({ ...t, deck: [...t.deck, ...added], where: road.key, to }, { type: 'chose', where: road.key, cards: added }), u => enter(u, rng));
  }

  // ---------- moves ----------
  // Everything the player can do: move(state, id or place). Rolls the dice from where the last move
  // left them, and writes the move down.
  const move = (name, rule) => (s, pick) => {
    const rng = dice(s.luck), { state, events } = rule(s, pick, rng);
    if (!events.length) return step(s);
    return step({ ...state, luck: rng.at, moves: [...s.moves, pick === undefined ? [name] : [name, pick]] }, ...events);
  };
  const rules = { begin, choose, face, run, sacrifice, takeWeapon, openShop, buy, openPack, buySword, trim, leaveShop };
  const MOVES = Object.fromEntries(Object.entries(rules).map(([name, rule]) => [name, move(name, rule)]));

  // Plays a run again. Returns every step of it, starting with the new run.
  // Only works with the rules and numbers the run was played with.
  function replay(seed, moves) {
    const steps = [step(newRun(seed))];
    moves.forEach(([name, pick], i) => {
      const next = MOVES[name](steps[i].state, pick);
      if (!next.events.length) throw new Error(`Move ${i + 1} (${name}${pick === undefined ? '' : ` ${pick}`}) is not allowed. Have the rules changed since this run?`);
      steps.push(next);
    });
    return steps;
  }

  const api = { CONFIG, SPELLS, POWERS, TRAITS, DUNGEONS, PLACES, SEASONS, seasonAt, timeAt, nameAt, reach, newRun, ...MOVES, replay, foresee, power, canSacrifice, runBlocked, runsLeft, buyPrice, trimPrice, trimsLeft, nextSword, lossCards };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Game = api;
})(typeof self !== 'undefined' ? self : this);
