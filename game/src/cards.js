// The lantern-market card pool. Every card is a creature you can put on the
// table; a few carry a trick that fires the moment they arrive.

export const CARD_POOL = [
  { id: 'moth',    name: 'Paper Moth',     cost: 1, atk: 2, hp: 1, glyph: '✦', hue: 42,  text: 'Swift — can attack at once.', swift: true },
  { id: 'keeper',  name: 'Wick Keeper',    cost: 2, atk: 2, hp: 3, glyph: '◆', hue: 28,  text: 'Guard — enemies must attack this first.', guard: true },
  { id: 'koi',     name: 'Ember Koi',      cost: 2, atk: 3, hp: 2, glyph: '●', hue: 12,  text: 'A fish that swims in lamplight.' },
  { id: 'fox',     name: 'Alley Fox',      cost: 3, atk: 3, hp: 3, glyph: '▲', hue: 24,  text: 'Arrival: draw a card.', arrival: 'draw' },
  { id: 'turtle',  name: 'Canal Turtle',   cost: 3, atk: 2, hp: 6, glyph: '⬢', hue: 150, text: 'Guard — enemies must attack this first.', guard: true },
  { id: 'singer',  name: 'Night Singer',   cost: 3, atk: 2, hp: 4, glyph: '♪', hue: 265, text: 'Arrival: restore 3 life to your hero.', arrival: 'heal' },
  { id: 'duelist', name: 'Rooftop Duelist',cost: 4, atk: 5, hp: 3, glyph: '✕', hue: 340, text: 'Swift — can attack at once.', swift: true },
  { id: 'crane',   name: 'Mist Crane',     cost: 4, atk: 4, hp: 5, glyph: '❋', hue: 200, text: 'It lands without a sound.' },
  { id: 'smith',   name: 'Lantern Smith',  cost: 5, atk: 5, hp: 6, glyph: '⚒', hue: 36,  text: 'Arrival: deal 2 damage to the enemy hero.', arrival: 'ping' },
  { id: 'serpent', name: 'River Serpent',  cost: 6, atk: 7, hp: 6, glyph: '∿', hue: 175, text: 'The canal keeps its own counsel.' },
  { id: 'warden',  name: 'Gate Warden',    cost: 6, atk: 4, hp: 9, glyph: '⬣', hue: 220, text: 'Guard — enemies must attack this first.', guard: true },
  { id: 'phoenix', name: 'Festival Phoenix',cost: 8, atk: 9, hp: 8, glyph: '☀', hue: 18,  text: 'Swift — can attack at once.', swift: true },
];

export function cardById(id) {
  return CARD_POOL.find((c) => c.id === id);
}

// Two copies of everything, shuffled with the caller's seeded rng.
export function buildDeck(rng) {
  const deck = [];
  for (const card of CARD_POOL) deck.push(card.id, card.id);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
