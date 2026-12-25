// The rules of both games, in our own words, checked against Flip 7 ruleset 3.1 and With a Vengeance ruleset 1.
// page is the rulebook page. page: null means the rulebook doesn't say, and this is the app's own choice.
// steps: true shows the body as a numbered list. keywords only help the search.

export const SECTIONS = [
  { id: 'brutal', title: 'What Brutal Mode changes', cards: true },
  { id: 'play', title: 'How to play', cards: false },
  { id: 'number', title: 'Number cards', cards: true },
  { id: 'special', title: 'Special number cards', cards: true },
  { id: 'action', title: 'Action cards', cards: true },
  { id: 'modifier', title: 'Modifier cards', cards: true },
  { id: 'scoring', title: 'Scoring', cards: false },
  { id: 'ending', title: 'Rounds and winning', cards: false },
];

const TOPICS = [
  {
    version: 'classic', brutal: false, section: 'play', id: 'goal', title: 'The goal', copies: null, page: 1,
    keywords: 'objective aim win 200',
    body: [
      'Race to 200 points over as many rounds as it takes. Each round you build a line of cards and score what they add up to.',
      'Taking more cards can earn more, but if a number repeats in your line, the round is worth nothing to you.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'play', id: 'deck', title: 'The deck', copies: null, page: 2,
    keywords: 'how many copies count contents cards odds two decks',
    body: [
      'There are 94 cards. A number card’s value is also how many copies there are: twelve 12s, eleven 11s, and so on down to a single 1. There is also one 0. So the best cards are the likeliest to repeat.',
      'The rest are six modifiers, one of each, and nine action cards, three of each kind.',
      'For groups larger than 18, mix in a second deck.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'play', id: 'setup', title: 'Setting up', copies: null, page: 3,
    keywords: 'start shuffle dealer begin',
    body: [
      'Shuffle very well and pick someone to deal the first round.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'play', id: 'opening-deal', title: 'The opening deal', copies: null, page: 4,
    keywords: 'first card start round',
    body: [
      'Going round the table, everyone gets one face-up card, the dealer too.',
      'If an action card turns up, stop and carry it out straight away, then go on dealing.',
      'Because of that, someone may start with several cards, only a modifier, or nothing at all.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'play', id: 'turn', title: 'Your turn: hit or stay', copies: null, page: 4,
    keywords: 'draw take another card bank stop',
    body: [
      'The dealer goes round asking each player to hit or stay.',
      'Hit: you’re dealt one more card. Keep number cards in one row and put modifiers above them.',
      'Stay: you leave the round and keep your points. You need at least one card in front of you to stay.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'play', id: 'bust', title: 'Going bust', copies: null, page: 9,
    keywords: 'repeat duplicate same number out busted',
    body: [
      'If you’re dealt a number you already have, you’re out of the round and score 0. A Second Chance card can save you.',
      'Only number cards can bust you, never modifiers or actions.',
      'Turn your cards over to show you’re out. The same goes for players who have stayed.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'play', id: 'active', title: 'Active players', copies: null, page: 6,
    keywords: 'who can target still in',
    body: [
      'You’re active until you stay, bust or get frozen. Action cards can only be given to active players.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'play', id: 'flip-7-bonus', title: 'Getting a Flip 7', copies: null, page: 9,
    keywords: 'seven cards bonus fifteen 15',
    body: [
      'Seven different number cards in your row is a Flip 7. The round stops at once for everybody, and you get 15 extra points.',
      'The 0 counts as one of the seven. Modifiers and action cards don’t.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'number', id: 'number-cards', title: '1 to 12', copies: '78 cards', page: 2,
    keywords: 'number one two three four five six seven eight nine ten eleven twelve',
    body: [
      'Each is worth the number printed on it, and that number is also how many copies are in the deck.',
      'Get the same one twice in a round and you bust.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'number', id: 'zero', title: '0', copies: '1 card', page: 2,
    keywords: 'zero nought',
    body: [
      'Worth no points, but it’s a number card, so it helps you reach seven for the bonus.',
      'There’s only one, so it can’t repeat unless you’re using two decks.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'action', id: 'action-cards', title: 'Playing action cards', copies: null, page: 6,
    keywords: 'who target rules yourself',
    body: [
      'Whoever is dealt an action card picks which active player gets it. You can pick yourself.',
      'If you’re the last active player, you have to take it yourself. Action cards sit above the number row.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'action', id: 'freeze', title: 'Freeze', copies: '3 cards', page: 6,
    keywords: 'stop out bank',
    body: [
      'The player who gets it scores what they have so far and is finished for the round.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'action', id: 'flip-three', title: 'Flip Three', copies: '3 cards', page: 6,
    keywords: 'draw three 3',
    body: [
      'The player who gets it must take three more cards, turned over one by one.',
      'Every card counts as one of the three, whatever its kind. Stop early if they bust or reach a Flip 7.',
      'A Second Chance among the three can be kept and used right away.',
      'A Freeze or another Flip Three waits until all three cards are out. If the player busted, it’s ignored.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'action', id: 'second-chance', title: 'Second Chance', copies: '3 cards', page: 7,
    keywords: 'save bust protect extra life',
    body: [
      'Hold on to it. When you’re dealt a number you already have, throw away both the repeat and this card, and stay in the round.',
      'You can only hold one. If you’re dealt another, give it to an active player who has none. If there’s nobody to give it to, discard it.',
      'Unused ones are thrown away when the round finishes, including when you’re frozen or someone gets a Flip 7.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'modifier', id: 'modifiers', title: 'How modifiers work', copies: null, page: 8,
    keywords: 'bonus rules',
    body: [
      'Modifiers change your score. They aren’t number cards, so they never bust you and never count toward a Flip 7.',
      'You can stay with only a modifier and no numbers, and a plus card still scores.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'modifier', id: 'plus-cards', title: '+2, +4, +6, +8, +10', copies: '1 of each', page: 8,
    keywords: 'plus bonus add points',
    body: [
      'Add this many points to your number cards. If you also have ×2, double first and add this afterwards.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'modifier', id: 'times-two', title: '×2', copies: '1 card', page: 8,
    keywords: 'times two double multiplier x2',
    body: [
      'Doubles the total of your number cards. It doesn’t double plus cards or the 15 for a Flip 7.',
      'With no number cards, it’s worth nothing.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'scoring', id: 'scoring', title: 'Adding up your score', copies: null, page: 10,
    keywords: 'calculate count order example',
    steps: true,
    body: [
      'Total your number cards.',
      'Double that if you have ×2.',
      'Add your plus cards.',
      'Add 15 if you got a Flip 7.',
    ],
    example: 'For example, 3, 11, 5, 7 and 10 make 36. With ×2 that becomes 72, or with +10 instead, 46. Add a 9 and a 4 to the original five for a Flip 7: 49 plus 15 is 64.',
  },
  {
    version: 'classic', brutal: false, section: 'ending', id: 'round-end', title: 'When a round ends', copies: null, page: 9,
    keywords: 'finish over',
    body: [
      'It ends when nobody is active any more, or the moment someone gets a Flip 7.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'ending', id: 'next-round', title: 'The next round', copies: null, page: 12,
    keywords: 'dealer pass left reshuffle deck runs out',
    body: [
      'Put the used cards aside without shuffling them in. The deck goes to the player on the left, who deals next.',
      'When the deck is used up, shuffle the discards into a new one. If that happens partway through a round, everyone’s cards stay on the table, even those of players who have busted.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'ending', id: 'game-end', title: 'Winning', copies: null, page: 12,
    keywords: 'game end 200 finish highest',
    body: [
      'Once someone has 200 or more after a round, the game is over and the highest total wins. That isn’t always whoever got to 200 first.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'ending', id: 'ties', title: 'Ties', copies: null, page: null,
    keywords: 'tie tied draw equal shared',
    body: [
      'Everyone tied for the lead shares the win.',
    ],
  },
  {
    version: 'classic', brutal: false, section: 'ending', id: 'few-players', title: 'One or two players', copies: null, page: 12,
    keywords: 'solo alone small',
    body: [
      'The game is made for three or more. With fewer, count how many rounds you need to reach 200.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'play', id: 'goal', title: 'The goal', copies: null, page: 1,
    keywords: 'objective aim win 200',
    body: [
      'Race to 200 points over as many rounds as it takes. Each round you build a line of cards and score what they add up to.',
      'If a number repeats in your line, the round is worth nothing to you. And here, other players can change your cards right up to the end of the round.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'play', id: 'deck', title: 'The deck', copies: null, page: 2,
    keywords: 'how many copies count contents cards odds two decks',
    body: [
      'There are 108 cards. As in Flip 7, higher numbers have more copies, from one 1 up to thirteen 13s.',
      'One of the 7s is the Unlucky 7, one of the 13s is the Lucky 13, and there is one Zero.',
      'The rest are six modifiers, one of each, and ten action cards, two of each kind.',
      'For groups larger than 18, mix in a second deck.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'play', id: 'setup', title: 'Setting up', copies: null, page: 4,
    keywords: 'start shuffle dealer begin',
    body: [
      'Shuffle very well and pick someone to deal the first round.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'play', id: 'opening-deal', title: 'The opening deal', copies: null, page: 4,
    keywords: 'first card start round left clockwise',
    body: [
      'The player to the dealer’s left gets the first face-up card, then everyone else in clockwise order.',
      'If an action or modifier turns up, stop and deal with it before going on. Someone may start with several cards, or none.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'play', id: 'turn', title: 'Your turn: hit or stay', copies: null, page: 5,
    keywords: 'draw take another card stop sideways',
    body: [
      'The dealer keeps going round, asking each active player to hit or stay, until nobody is active.',
      'Hit: you’re dealt one more card. Keep number cards in one row and put modifiers above them.',
      'Stay: you take no more cards. Turn the card at the left of your row sideways to show it. You’re still in the round, so your cards can still be stolen, swapped, discarded or modified.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'play', id: 'bust', title: 'Going bust', copies: null, page: 3,
    keywords: 'repeat duplicate same number out busted',
    body: [
      'If you’re dealt a number you already have, you’re out and score 0. Turn your cards face down. They’re out of play.',
      'The Unlucky 7 and Lucky 13 are exceptions. Modifiers never bust you.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'play', id: 'active', title: 'Active players', copies: null, page: 3,
    keywords: 'who can target still in',
    body: [
      'You’re active until you stay or bust. Unlike in Flip 7, players who have stayed can still be given action and modifier cards.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'play', id: 'flip-7-bonus', title: 'Getting a Flip 7', copies: null, page: 4,
    keywords: 'seven cards bonus fifteen 15',
    body: [
      'Seven different number cards in your row is a Flip 7. The round stops at once for everybody, and you get 15 extra points.',
      'The Zero counts as one of the seven. With the Lucky 13, so do both of your 13s. Modifiers and action cards don’t count.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'number', id: 'number-cards', title: '1 to 13', copies: '91 cards', page: 2,
    keywords: 'number one two three four five six seven eight nine ten eleven twelve thirteen',
    body: [
      'Each is worth the number printed on it. There are as many copies as the number, counting the Unlucky 7 and the Lucky 13.',
      'Have the same one twice and you bust.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'special', id: 'special-numbers', title: 'How special numbers work', copies: null, page: 8,
    keywords: 'zero unlucky lucky steal swap',
    body: [
      'These are number cards with an extra effect. It applies to whoever has the card, from the moment they get it until it leaves them.',
      'They can be swapped or stolen like any other card.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'special', id: 'zero', title: 'The Zero', copies: '1 card', page: 8,
    keywords: '0 nought hit must',
    body: [
      'While you have it, your round scores 0 unless you reach a Flip 7. It counts as one of the seven.',
      'You aren’t allowed to stay: on your turn you must hit.',
      'If someone plays Just One More on you, you get one last card and have to stop, which may leave you short of seven.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'special', id: 'unlucky-7', title: 'Unlucky 7', copies: '1 card', page: 8,
    keywords: 'seven discard lose all',
    body: [
      'Throw away every number and modifier you have. The 7 is all you keep.',
      'It can’t bust you when it arrives, even if you already had a 7. After that it’s your 7, so another one busts you.',
      'If it comes up during a Flip Four, throw away your earlier cards first, then take the rest of the four.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'special', id: 'lucky-13', title: 'Lucky 13', copies: '1 card', page: 9,
    keywords: 'thirteen second two 13s',
    body: [
      'You can have one other 13 alongside it without busting. Both score, and both count toward a Flip 7. A third 13 busts you.',
      'The rulebook doesn’t say what happens if you already had a 13 when this arrives. We read the card as allowing it.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'action', id: 'action-cards', title: 'Playing action cards', copies: null, page: 9,
    keywords: 'who target rules yourself stayed',
    body: [
      'Carry out an action card as soon as it turns up, then discard it. Each is used once.',
      'Choose anyone who hasn’t busted, including yourself and players who have stayed. If everyone else has busted, you must use it on yourself.',
      'If you’ve stayed and get an action card, you still have to carry it out, but that doesn’t bring you back into the round.',
      'If Swap, Steal or Discard comes up at the start of a round with no cards to use it on, just discard it.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'action', id: 'just-one-more', title: 'Just One More', copies: '2 cards', page: 10,
    keywords: 'force freeze stay lock',
    body: [
      'Pick any player. They take the next card and then have to stay.',
      'If that card is an action, they get to carry it out.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'action', id: 'swap', title: 'Swap', copies: '2 cards', page: 10,
    keywords: 'trade exchange',
    body: [
      'Exchange two face-up cards belonging to different players. One can be yours, or both can be other people’s.',
      'Cards of players who have busted are face down, so they can’t be swapped.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'action', id: 'steal', title: 'Steal', copies: '2 cards', page: 10,
    keywords: 'take rob',
    body: [
      'Take one face-up card from anyone and put it in your own line.',
      'The rulebook doesn’t say what happens if you take a number you already have. We read that as a bust.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'action', id: 'discard', title: 'Discard', copies: '2 cards', page: 10,
    keywords: 'remove throw away burn',
    body: [
      'Pick a player and choose one of their cards. That card is thrown away.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'action', id: 'flip-four', title: 'Flip Four', copies: '2 cards', page: 10,
    keywords: 'draw four 4',
    body: [
      'Pick any player. They must take four more cards, turned over one by one.',
      'Every card counts as one of the four, whatever its kind. Stop early if they bust or reach a Flip 7.',
      'Actions and modifiers wait until all four cards are out, then happen in the order they appeared. If the player busted, they’re ignored.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'modifier', id: 'modifiers', title: 'How modifiers work', copies: null, page: 11,
    keywords: 'minus penalty give rules',
    body: [
      'When you’re dealt a modifier, give it to anyone who hasn’t busted, including players who have stayed. If everyone else has busted, you keep it.',
      'Modifiers aren’t number cards, so they never bust you and never count toward a Flip 7.',
      'They can be swapped or discarded later in the round.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'modifier', id: 'minus-cards', title: '−2, −4, −6, −8, −10', copies: '1 of each', page: 12,
    keywords: 'minus penalty subtract take off -2 -4 -6 -8 -10',
    body: [
      'Take this many points off the player’s number cards. In the standard game, this can’t push a round score under 0.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'modifier', id: 'divide-two', title: '÷2', copies: '1 card', page: 12,
    keywords: 'divide half halve two',
    body: [
      'Halves the total of the player’s number cards, rounding down. Do this before taking off any minus cards.',
      'It doesn’t halve the 15 for a Flip 7.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'scoring', id: 'scoring', title: 'Adding up your score', copies: null, page: 6,
    keywords: 'calculate count order example',
    steps: true,
    body: [
      'Wait until the round is over, since cards can change until then. Total your number cards.',
      'Halve that if you have ÷2, rounding down.',
      'Take off your minus cards, stopping at 0.',
      'Add 15 if you got a Flip 7.',
    ],
    example: 'For example, 3, 11, 5, 7, 10, 8 and 4 make 48. With ÷2 that’s 24, with −4 it’s 20, and the Flip 7 brings it to 35.',
  },
  {
    version: 'vengeance', brutal: false, section: 'ending', id: 'round-end', title: 'When a round ends', copies: null, page: 5,
    keywords: 'finish over',
    body: [
      'It ends when everyone has stayed or busted, or the moment someone gets a Flip 7.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'ending', id: 'next-round', title: 'The next round', copies: null, page: 6,
    keywords: 'dealer pass left reshuffle deck runs out',
    body: [
      'Put the used cards aside without shuffling them in. The deck goes to the player on the left, who deals next.',
      'When the deck is used up, shuffle the discards into a new one. If that happens partway through a round, everyone’s cards stay on the table, even those of players who have busted.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'ending', id: 'game-end', title: 'Winning', copies: null, page: 7,
    keywords: 'game end 200 finish highest',
    body: [
      'Once someone has 200 or more after a round, the game is over and the highest total wins. That isn’t always whoever got to 200 first.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'ending', id: 'ties', title: 'Ties', copies: null, page: null,
    keywords: 'tie tied draw equal shared',
    body: [
      'Everyone tied for the lead shares the win.',
    ],
  },
  {
    version: 'vengeance', brutal: false, section: 'ending', id: 'few-players', title: 'One or two players', copies: null, page: 7,
    keywords: 'solo alone small',
    body: [
      'The game is made for three or more. With fewer, count how many rounds you need to reach 200.',
    ],
  },
  {
    version: 'vengeance', brutal: true, section: 'brutal', id: 'brutal-negative', title: 'Scores can go below zero', copies: null, page: 7,
    keywords: 'negative minus under',
    body: [
      'Minus cards can push a round score under 0. That comes off your running total.',
    ],
  },
  {
    version: 'vengeance', brutal: true, section: 'brutal', id: 'brutal-busted', title: 'Busted players aren’t safe', copies: null, page: 7,
    keywords: 'bust modifier minus give',
    body: [
      'You can give a modifier to anyone, including players who have already busted.',
    ],
  },
  {
    version: 'vengeance', brutal: true, section: 'brutal', id: 'brutal-attack', title: 'A Flip 7 can be an attack', copies: null, page: 7,
    keywords: '15 fifteen take subtract another',
    body: [
      'If you get a Flip 7, choose one: add 15 to your own score, or take 15 off someone else’s.',
    ],
  },
  {
    version: 'vengeance', brutal: true, section: 'brutal', id: 'brutal-after-bust', title: 'Minus cards and busting', copies: null, page: null,
    keywords: 'bust modifier before after half',
    body: [
      'Minus cards you had before busting go out with the rest of your hand. Only ones given to you afterwards count. ÷2 does nothing to a busted player.',
    ],
  },
  {
    version: 'vengeance', brutal: true, section: 'brutal', id: 'brutal-zero', title: 'The Zero in Brutal Mode', copies: null, page: null,
    keywords: '0 negative minus',
    body: [
      'Without a Flip 7, the Zero makes your round exactly 0, even if you have minus cards. A 15-point attack still comes off.',
    ],
  },
];

export const topicsFor = (version, brutal) => TOPICS.filter(t => t.version === version && (!t.brutal || brutal));

// Every word has to appear somewhere. A match in the title counts most, then keywords, then the text.
export function searchRules(query, version, brutal) {
  const tidy = s => s.toLowerCase().replace(/-(?=\d)/g, '−').replace(/\bx2\b/g, '×2');
  const words = tidy(query).split(/\s+/).filter(Boolean);
  const rank = topic => {
    const title = tidy(topic.title), keywords = tidy(topic.keywords), text = tidy([...topic.body, topic.example ?? ''].join(' '));
    let points = 0;
    for (const w of words) {
      const p = title.split(/[\s,:]+/).includes(w) ? 9 : title.includes(w) ? 6 : keywords.split(' ').includes(w) ? 4 : keywords.includes(w) ? 3 : text.includes(w) ? 1 : 0;
      if (!p) return 0;
      points += p;
    }
    return points;
  };
  return topicsFor(version, brutal).map(topic => ({ topic, points: rank(topic) })).filter(r => r.points)
    .sort((a, b) => b.points - a.points).map(r => r.topic);
}
