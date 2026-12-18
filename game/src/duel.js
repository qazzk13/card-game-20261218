// Duel state and rules. Pure logic, no DOM: the UI renders whatever this
// module says the table looks like, and the rival's turn runs here too.

import { buildDeck, cardById } from './cards.js';

export const HERO_LIFE = 24;
export const BOARD_LIMIT = 5;
export const HAND_LIMIT = 7;

let nextUid = 1;

export function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeSide(name, rng) {
  return {
    name,
    life: HERO_LIFE,
    deck: buildDeck(rng),
    hand: [],
    board: [],
    energy: 0,
    energyCap: 0,
    fatigue: 0,
  };
}

export function newDuel(seed = 1) {
  const rng = seededRng(seed);
  const duel = {
    rng,
    turn: 1,
    active: 'you',
    over: null, // 'you' | 'rival' once somebody's lantern goes out
    log: ['The lanterns are lit. Your move.'],
    you: makeSide('You', rng),
    rival: makeSide('The Lamplighter', rng),
  };
  for (let i = 0; i < 4; i++) { drawCard(duel, 'you'); drawCard(duel, 'rival'); }
  startTurn(duel, 'you');
  return duel;
}

export function drawCard(duel, who) {
  const side = duel[who];
  if (side.deck.length === 0) {
    side.fatigue += 1;
    side.life -= side.fatigue;
    duel.log.push(`${side.name} has no cards left — fatigue ${side.fatigue}.`);
    checkOver(duel);
    return null;
  }
  const id = side.deck.pop();
  if (side.hand.length < HAND_LIMIT) side.hand.push(id);
  return id;
}

export function startTurn(duel, who) {
  const side = duel[who];
  duel.active = who;
  side.energyCap = Math.min(8, side.energyCap + 1);
  side.energy = side.energyCap;
  for (const c of side.board) c.ready = true;
  if (duel.turn > 1 || who === 'rival') drawCard(duel, who);
}

export function canPlay(duel, who, handIndex) {
  const side = duel[who];
  if (duel.over || duel.active !== who) return false;
  const card = cardById(side.hand[handIndex]);
  return !!card && card.cost <= side.energy && side.board.length < BOARD_LIMIT;
}

export function playCard(duel, who, handIndex) {
  if (!canPlay(duel, who, handIndex)) return null;
  const side = duel[who];
  const foe = duel[who === 'you' ? 'rival' : 'you'];
  const card = cardById(side.hand.splice(handIndex, 1)[0]);
  side.energy -= card.cost;
  const creature = {
    uid: nextUid++, id: card.id, name: card.name, glyph: card.glyph, hue: card.hue,
    atk: card.atk, hp: card.hp, maxHp: card.hp,
    guard: !!card.guard, ready: !!card.swift,
  };
  side.board.push(creature);
  duel.log.push(`${side.name} played ${card.name}.`);
  if (card.arrival === 'draw') drawCard(duel, who);
  if (card.arrival === 'heal') side.life = Math.min(HERO_LIFE, side.life + 3);
  if (card.arrival === 'ping') { foe.life -= 2; checkOver(duel); }
  return creature;
}

// Legal attack targets for a ready creature: guards first, else anything.
export function attackTargets(duel, who) {
  const foe = duel[who === 'you' ? 'rival' : 'you'];
  const guards = foe.board.filter((c) => c.guard);
  return guards.length ? guards.map((c) => c.uid) : [...foe.board.map((c) => c.uid), 'hero'];
}

export function attack(duel, who, attackerUid, targetUid) {
  const side = duel[who];
  const foe = duel[who === 'you' ? 'rival' : 'you'];
  const attacker = side.board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready || duel.over || duel.active !== who) return false;
  if (!attackTargets(duel, who).includes(targetUid)) return false;
  attacker.ready = false;
  if (targetUid === 'hero') {
    foe.life -= attacker.atk;
    duel.log.push(`${attacker.name} hit ${foe.name} for ${attacker.atk}.`);
  } else {
    const target = foe.board.find((c) => c.uid === targetUid);
    target.hp -= attacker.atk;
    attacker.hp -= target.atk;
    duel.log.push(`${attacker.name} traded with ${target.name}.`);
    foe.board = foe.board.filter((c) => c.hp > 0);
    side.board = side.board.filter((c) => c.hp > 0);
  }
  checkOver(duel);
  return true;
}

export function checkOver(duel) {
  if (duel.rival.life <= 0) duel.over = 'you';
  else if (duel.you.life <= 0) duel.over = 'rival';
  if (duel.over) duel.log.push(duel.over === 'you' ? 'The rival lantern goes dark.' : 'Your lantern goes dark.');
  return duel.over;
}

export function endTurn(duel) {
  if (duel.over) return duel;
  if (duel.active === 'you') {
    startTurn(duel, 'rival');
    rivalTurn(duel);
    if (!duel.over) { duel.turn += 1; startTurn(duel, 'you'); }
  }
  return duel;
}

// The Lamplighter: play the priciest affordable cards, clear guards, then
// send everything else at your hero unless a trade is clearly free.
export function rivalTurn(duel) {
  const side = duel.rival;
  let guard = 0;
  while (guard++ < 12) {
    const options = side.hand
      .map((id, i) => ({ i, card: cardById(id) }))
      .filter(({ i }) => canPlay(duel, 'rival', i))
      .sort((a, b) => b.card.cost - a.card.cost);
    if (!options.length) break;
    playCard(duel, 'rival', options[0].i);
    if (duel.over) return;
  }
  for (const creature of [...side.board]) {
    if (duel.over) return;
    if (!creature.ready || !side.board.includes(creature)) continue;
    const targets = attackTargets(duel, 'rival');
    const killable = duel.you.board.find((c) => targets.includes(c.uid) && c.hp <= creature.atk && c.atk < creature.hp);
    const guardTarget = duel.you.board.find((c) => targets.includes(c.uid) && c.guard);
    if (killable) attack(duel, 'rival', creature.uid, killable.uid);
    else if (guardTarget) attack(duel, 'rival', creature.uid, guardTarget.uid);
    else if (targets.includes('hero')) attack(duel, 'rival', creature.uid, 'hero');
  }
}

// A staged mid-game table for screenshots and for curious first-time eyes.
export function stagedDuel(kind) {
  const duel = newDuel(7);
  const put = (who, id, ready, hp) => {
    const card = cardById(id);
    duel[who].board.push({
      uid: nextUid++, id, name: card.name, glyph: card.glyph, hue: card.hue,
      atk: card.atk, hp: hp ?? card.hp, maxHp: card.hp, guard: !!card.guard, ready,
    });
  };
  duel.turn = 6;
  duel.you.life = 17; duel.rival.life = 14;
  duel.you.energyCap = 6; duel.you.energy = 4;
  duel.rival.energyCap = 6; duel.rival.energy = 0;
  duel.you.hand = ['fox', 'smith', 'moth', 'crane'];
  duel.rival.hand = ['koi', 'warden', 'singer'];
  put('rival', 'turtle', false, 4);
  put('rival', 'koi', false);
  put('rival', 'duelist', false, 2);
  put('you', 'keeper', true);
  put('you', 'crane', true, 3);
  put('you', 'moth', true);
  duel.log = ['Turn 6 — your Crane is ready. The Lamplighter guards the canal.'];
  if (kind === 'end') { duel.rival.life = 0; duel.over = 'you'; }
  if (kind === 'loss') { duel.you.life = 0; duel.over = 'rival'; }
  return duel;
}
