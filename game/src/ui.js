// Rendering and input for Lantern Duels. The whole table is redrawn from
// duel state after every action; clicks and number keys drive the same calls.

import { cardById } from './cards.js';
import { attack, attackTargets, canPlay, endTurn, newDuel, playCard, stagedDuel } from './duel.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1);

let screen = shot === 'play' || shot === 'end' || shot === 'loss' ? 'table' : 'title';
let duel = shot === 'play' ? stagedDuel('play')
  : shot === 'end' ? stagedDuel('end')
  : shot === 'loss' ? stagedDuel('loss')
  : newDuel(seed);
let selected = null; // uid of your creature chosen to attack with
let notice = '';

function esc(s) { return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function energyPips(side) {
  let out = '';
  for (let i = 0; i < side.energyCap; i++) out += `<span class="pip${i < side.energy ? ' lit' : ''}"></span>`;
  return out || '<span class="pip"></span>';
}

function heroBlock(who) {
  const side = duel[who];
  const targetable = who === 'rival' && selected !== null && attackTargets(duel, 'you').includes('hero');
  return `<div class="hero ${who}${targetable ? ' targetable' : ''}" data-hero="${who}">
    <div class="lantern">${who === 'you' ? '🏮' : '🕯️'}</div>
    <div class="hero-meta">
      <div class="hero-name">${esc(side.name)}</div>
      <div class="hero-life">♥ ${side.life} life · deck ${side.deck.length}</div>
      <div class="pips">${energyPips(side)}<span class="energy-num">${side.energy}/${side.energyCap}</span></div>
    </div>
  </div>`;
}

function creatureCard(c, who) {
  const mine = who === 'you';
  const ready = mine && c.ready && !duel.over;
  const targetable = !mine && selected !== null && attackTargets(duel, 'you').includes(c.uid);
  const hurt = c.hp < c.maxHp;
  return `<button class="card creature${ready ? ' ready' : ''}${selected === c.uid ? ' chosen' : ''}${targetable ? ' targetable' : ''}"
      style="--hue:${c.hue}" data-creature="${c.uid}" data-owner="${who}">
    <span class="glyph">${c.glyph}</span>
    <span class="card-name">${esc(c.name)}</span>
    ${c.guard ? '<span class="tag">GUARD</span>' : ''}
    <span class="stats"><b class="atk">⚔ ${c.atk}</b><b class="hp${hurt ? ' hurt' : ''}">♥ ${c.hp}</b></span>
  </button>`;
}

function handCard(id, i) {
  const card = cardById(id);
  const playable = canPlay(duel, 'you', i);
  return `<button class="card hand-card${playable ? ' playable' : ' dim'}" style="--hue:${card.hue}" data-hand="${i}">
    <span class="cost">${card.cost}</span>
    <span class="glyph">${card.glyph}</span>
    <span class="card-name">${esc(card.name)}</span>
    <span class="card-text">${esc(card.text)}</span>
    <span class="stats"><b class="atk">⚔ ${card.atk}</b><b class="hp">♥ ${card.hp}</b></span>
    <span class="key">${i + 1}</span>
  </button>`;
}

function rivalHand() {
  return duel.rival.hand.map(() => '<div class="card back"><span>🏮</span></div>').join('');
}

function titleScreen() {
  return `<section class="title-screen">
    <div class="title-lanterns">🏮 🕯️ 🏮</div>
    <h1>Lantern Duels</h1>
    <p class="subtitle">A card game by lamplight, against the Lamplighter.</p>
    <div class="rules">
      <p>Play creatures with your energy. Click a glowing creature, then click what it should attack.</p>
      <p><b>Guard</b> creatures must be attacked first. <b>Swift</b> creatures can attack the turn they arrive.</p>
      <p>Snuff the rival lantern — bring their 24 life to zero before yours goes dark.</p>
      <p class="keys">Keys: <b>1–7</b> play a card · <b>Enter</b> end turn · <b>R</b> restart</p>
    </div>
    <button id="start" class="big-btn">Light the lanterns</button>
  </section>`;
}

function endBanner() {
  if (!duel.over) return '';
  const won = duel.over === 'you';
  return `<div class="end-banner ${won ? 'won' : 'lost'}">
    <h2>${won ? '🏮 You win — the canal is yours' : '🕯️ You lose — your lantern went dark'}</h2>
    <p>${won ? 'The Lamplighter bows and relights your way home.' : 'The Lamplighter keeps the last light tonight. Shuffle up and try again.'}</p>
    <button id="again" class="big-btn">Play again</button>
  </div>`;
}

function tableScreen() {
  const log = duel.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join('');
  return `<section class="table">
    <header class="topbar">
      <span class="brand">🏮 Lantern Duels</span>
      <span class="turn">Turn ${duel.turn}</span>
      <button id="restart" class="small-btn">Restart (R)</button>
    </header>
    <div class="side rival-side">
      ${heroBlock('rival')}
      <div class="hand rival-hand">${rivalHand()}</div>
    </div>
    <div class="board rival-board">${duel.rival.board.map((c) => creatureCard(c, 'rival')).join('') || '<div class="empty">— rival table empty —</div>'}</div>
    <div class="midline"><span>${notice || (selected ? 'Choose a target…' : 'Your move')}</span></div>
    <div class="board your-board">${duel.you.board.map((c) => creatureCard(c, 'you')).join('') || '<div class="empty">— play a creature from your hand —</div>'}</div>
    <div class="side your-side">
      ${heroBlock('you')}
      <button id="end-turn" class="big-btn end-btn" ${duel.over ? 'disabled' : ''}>End turn ⏎</button>
    </div>
    <div class="hand your-hand">${duel.you.hand.map(handCard).join('')}</div>
    <footer class="log">${log}</footer>
    ${endBanner()}
  </section>`;
}

function render() {
  app.innerHTML = screen === 'title' ? titleScreen() : tableScreen();
  const start = document.getElementById('start');
  if (start) start.onclick = () => { screen = 'table'; render(); };
  const again = document.getElementById('again');
  if (again) again.onclick = restart;
  const restartBtn = document.getElementById('restart');
  if (restartBtn) restartBtn.onclick = restart;
  const endBtn = document.getElementById('end-turn');
  if (endBtn) endBtn.onclick = doEndTurn;
  app.querySelectorAll('[data-hand]').forEach((el) => { el.onclick = () => playFromHand(Number(el.dataset.hand)); });
  app.querySelectorAll('[data-creature]').forEach((el) => {
    el.onclick = () => clickCreature(Number(el.dataset.creature), el.dataset.owner);
  });
  app.querySelectorAll('[data-hero]').forEach((el) => { el.onclick = () => clickHero(el.dataset.hero); });
}

function restart() {
  duel = newDuel(Math.floor(Math.random() * 1e9));
  selected = null; notice = ''; screen = 'table';
  render();
}

function playFromHand(i) {
  const played = playCard(duel, 'you', i);
  notice = played ? `${played.name} joins your table.` : 'Not enough energy, or your table is full.';
  selected = null;
  render();
}

function clickCreature(uid, owner) {
  if (duel.over) return;
  if (owner === 'you') {
    const c = duel.you.board.find((x) => x.uid === uid);
    selected = c && c.ready ? (selected === uid ? null : uid) : null;
    notice = selected ? `${c.name} is ready — pick a target.` : '';
  } else if (selected !== null) {
    notice = attack(duel, 'you', selected, uid) ? '' : 'A Guard creature blocks that attack.';
    selected = null;
  }
  render();
}

function clickHero(who) {
  if (who === 'rival' && selected !== null && !duel.over) {
    notice = attack(duel, 'you', selected, 'hero') ? '' : 'A Guard creature blocks that attack.';
    selected = null;
    render();
  }
}

function doEndTurn() {
  selected = null; notice = '';
  endTurn(duel);
  render();
}

document.addEventListener('keydown', (e) => {
  if (screen === 'title' && (e.key === 'Enter' || e.key === ' ')) { screen = 'table'; render(); return; }
  if (e.key >= '1' && e.key <= '7') playFromHand(Number(e.key) - 1);
  else if (e.key === 'Enter') doEndTurn();
  else if (e.key === 'r' || e.key === 'R') restart();
});

render();
