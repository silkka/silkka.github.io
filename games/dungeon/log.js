// Tells what happened in words, from the events in game.js. No graphics here.
(function (root) {
  const G = root.Game, A = root.Art;
  const card = c => ('MT'.includes(c.suit) ? A.name(c) : `${A.name(c)} (${A.rank(c.v)})`);
  const list = cards => cards.map(card).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const joined = cards => (cards.length ? `${list(cards)} joined your deck` : '');
  const sword = tier => G.CONFIG.swords[tier - 1].name.toLowerCase();
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const carrots = n => count(n, 'carrot');

  // One entry per type of event. An empty text means the events around it already say it.
  const WORDS = {
    setOut: () => '',
    chose: e => joined(e.cards),
    entered: () => '', // becomes the title of the dungeon
    dealt: () => '',
    faced: () => '',
    killed: e => (e.cleaved ? `The same push beat ${card(e.card)}` : e.weapon ? `Beat ${card(e.card)} with your ${A.name(e.weapon)}` : `Beat ${card(e.card)} bare-handed`),
    broke: e => `Your ${A.name(e.card)} broke`,
    blocked: () => 'No damage',
    hurt: e => `Lost ${e.amount} snow`,
    sprung: e => `Walked into ${card(e.card)}`,
    coins: e => `Found ${carrots(e.amount)}`,
    healed: e => `Ate ${card(e.card)}. Gained ${e.amount} snow`,
    wasted: e => `Ate ${card(e.card)}. ${e.why === 'second' ? 'No effect, as only the first treat of the day works' : 'No effect when fully frozen'}`,
    overdosed: e => `Ate ${card(e.card)}. Brain freeze`,
    equipped: e => `Picked up ${card(e.card)}`,
    found: e => `Opened a cool box. ${joined([e.card])}`,
    burned: e => (e.cards.length ? `The avalanche took ${list(e.cards)}` : 'The avalanche had nothing to take'),
    froze: () => 'The cold snap kept the day and brought in more cards',
    skipped: e => `The sled ride skipped ${count(e.cards.length, 'card')}`, // you never see which
    whetted: e => (e.card ? `Your ${A.name(e.card)} is like new and worth ${A.rank(e.to)}` : 'You had no weapon for the fresh ice'),
    chilled: e => (e.card ? `The flash freeze turned ${card(e.card)} into ${card(e.into)}` : 'The flash freeze found no enemy'),
    built: () => 'Built a snow fort',
    sheltered: e => `The snow fort took ${e.amount}`,
    grew: e => `Overnight, ${card(e.card)} grew to ${A.rank(e.to)}`,
    hopped: e => `The ${A.name(e.card)} ate ${carrots(e.amount)} and hopped off`,
    left: e => `Left ${card(e.card)} behind`,
    ran: e => `Hid from ${list(e.cards)}`,
    sacrificed: e => `Buried ${card(e.card)} with ${count(e.cards.length, 'kill')}`,
    cleared: e => [
      `Cleared the stage and reached the ${G.PLACES[e.place].name.toLowerCase()}`, `Found ${carrots(e.gold)}`,
      e.forged ? `Your arm is now a ${sword(e.forged)}` : '', joined(e.cards),
    ].filter(Boolean).join('. '),
    lost: e => `You melted. ${joined(e.added)}`,
    over: () => 'Your last snowball melted',
    won: () => 'You outlasted the summer',
    took: e => `Chose ${card(e.card)} for your deck`,
    openedShop: () => '',
    bought: e => `Bought ${card(e.card)} for ${carrots(e.amount)}`,
    unpacked: e => `Opened a booster pack for ${carrots(e.amount)}. ${joined(e.cards)}`,
    upgraded: e => `Upgraded to a ${sword(e.sword)} for ${carrots(e.amount)}`,
    removed: e => `Paid ${carrots(e.amount)} to remove ${card(e.card)}`,
    sold: e => `Sold ${card(e.card)} for ${carrots(e.amount)}`,
    leftShop: () => '',
  };

  // One move as one line, or '' when there is nothing to say.
  const line = events => events.map(e => WORDS[e.type](e)).filter(Boolean).map(text => `${text}.`).join(' ');

  // A whole run, from the events of each move: a title and lines for every dungeon. What you do
  // between dungeons goes under the last one.
  function tell(moves) {
    const parts = [];
    for (const events of moves) {
      const start = events.find(e => e.type === 'entered'), text = line(events);
      if (start) parts.push({ title: `${G.timeAt(start.dungeon)}: ${G.nameAt(start.where, start.dungeon)}`, lines: [] });
      if (text && parts.length) parts[parts.length - 1].lines.push(text);
    }
    return parts;
  }

  root.Log = { WORDS, line, tell };
})(self);
