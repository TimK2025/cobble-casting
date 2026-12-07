// ----- setup ---------------------------------------------------------------------
import { CARD_DATA } from '../cards/index.js';
import { PERSONAS, PERSONA_IDS } from '../engine/personas.js';
import { Game } from '../engine/game.js';
import { HELP_KEYS, RINKS, UI, measureCards, render } from './table.js';
import { $, esc } from './card-face.js';
import { advance, drawRuleOf, flash } from './drive.js';
import { clockStop, cpDone, fdClose, openModal } from './modals.js';
import { CAMP, campLoad, campRefresh } from './campaign.js';
import { RESUME, resumeRecordStart, resumeRefreshSetup } from './resume.js';
import { holdGame, homeSetupBack, openHome } from './modes-home.js';
import { tutAfterStart, tutBeforeStart } from './tutorial.js';
const DEFAULT_NAMES = ['Tim', 'Player 2', 'Player 3', 'Player 4', 'Player 5', 'Player 6'];
// a seat: a human keeps their own name and plays a character; a computer seat IS the character (2026-11-26)
function setupRow(name, ai, persona = 'random') {
  if (persona && persona !== 'random' && persona !== 'none' && persona !== 'me' && !PERSONAS[persona]) persona = 'random';   // retired personas
  const popt = [['random', 'Random character'], ...PERSONA_IDS.map(id => [id, PERSONAS[id].name + ' — ' + PERSONAS[id].moment + ': ' + PERSONAS[id].text]), ['none', 'No character (no persona)']];
  return `<div class="prow"><input class="inp pname" aria-label="Player name" value="${esc(ai ? '' : name)}" placeholder="${ai ? 'the character' : 'Your name'}" maxlength="14" ${ai ? 'disabled' : ''}>
    <select class="inp pwho" aria-label="Who plays"><option value="h" ${ai ? '' : 'selected'}>Human</option><option value="a" ${ai ? 'selected' : ''}>Computer</option></select>
    <select class="inp psel" aria-label="Character">${popt.map(([v, l]) => `<option value="${v}" ${v === persona ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
    <button class="btn ghost small" data-act="delp" aria-label="Remove player">Remove</button></div>`;
}
export function addSetupRow() {
  const rows = document.querySelectorAll('.prow');
  if (rows.length >= 6) return;
  $('#prows').insertAdjacentHTML('beforeend', setupRow(DEFAULT_NAMES[rows.length], true));
  syncSetup();
}
export function syncSetup() {
  const n = document.querySelectorAll('.prow').length;
  $('#addp').disabled = n >= 6;
  document.querySelectorAll('[data-act=delp]').forEach(b => b.disabled = n <= 2);
}
// the Stand-alone setup: the form, Resume game when one is saved, and a way back to the modes
export function openSetup() {
  holdGame();
  openSetupForm();
  resumeRefreshSetup(); campLoad().then(campRefresh).then(resumeRefreshSetup);
  homeSetupBack();
}
function openSetupForm() {
  const c = UI.lastConfig || { players: [{ name: 'Tim', ai: false, persona: 'random' }, { name: '', ai: true, persona: 'random' }, { name: '', ai: true, persona: 'random' }], deckMode: 'basic60', boostMode: 'per' };
  openModal('New game', `<form id="setupForm" class="setup" onsubmit="return false">
    <fieldset><legend>Players (2–6)</legend><div id="prows">${(c.seats || c.players).map(p => setupRow(p.name, p.ai, p.persona || 'random')).join('')}</div>
    <button class="btn small" id="addp" type="button" data-act="addp">Add player</button>
    <label class="opt"><input type="checkbox" id="optRandTable" ${(c.randomTable ?? true) ? 'checked' : ''}> Random table size — 2 to 5 players (3 most often, about 45 %; 2 and 4 equally; 5 rarely). Your seats stay; computer seats are added or left out, extra ones as random characters.</label></fieldset>
    <fieldset><legend>Deck</legend>
      <label class="opt"><input type="radio" name="deck" value="basic60" ${!c.deckMode || c.deckMode === 'basic60' ? 'checked' : ''}> Basic 60 — the 12 Foundation cards plus 48 drawn by type and rarity (Spells 11 Common · 9 Uncommon · 3 Rare, Creatures 8 · 6 · 2, Items 4 · 3 · 1, and 1 Legendary). Each player beyond five adds a 14-card pack.</label>
      <label class="opt"><input type="radio" name="deck" value="training" ${c.deckMode === 'training' ? 'checked' : ''}> Training deck T1 (draft) — 60 unique Training-level cards (no art yet)</label>
      <label class="opt"><input type="radio" name="deck" value="standard" ${c.deckMode === 'standard' ? 'checked' : ''}> Standard (draft) — 60 cards pulled at random from the 120-card Standard pool (the 60 Training cards + 60 new Standard cards): 32 Common · 18 Uncommon · 8 Rare · 2 Legendary (no art yet for the new cards)</label>
      <label class="opt"><input type="radio" name="deck" value="pool" ${c.deckMode === 'pool' ? 'checked' : ''}> Everything — all ${CARD_DATA.filter(d => !d.training && !d.standard && !d.rink && !d.tutorial).length} Basic and Jumbo cards in one deck</label></fieldset>
    <fieldset><legend>Computer players</legend>
      <label class="opt"><input type="radio" name="ailevel" value="clever" ${c.aiLevel !== 'easy' ? 'checked' : ''}> Clever — aim at the leader and at weak hands, size each Puck to beat a likely Block, keep cards back for Blocking</label>
      <label class="opt"><input type="radio" name="ailevel" value="easy" ${c.aiLevel === 'easy' ? 'checked' : ''}> Easy — the original greedy players: build the strongest Cob they can, every time</label></fieldset>
    <fieldset><legend>Rink level (how much help the table gives)</legend>
      ${Object.entries(RINKS).map(([k, r]) => `<label class="opt"><input type="radio" name="rink" value="${k}" ${(c.rink || 'club') === k ? 'checked' : ''}> <b>${r.label}</b> — ${r.blurb}</label>`).join('')}
      <details class="accom" ${c.help && c.rink && JSON.stringify(c.help) !== JSON.stringify(RINKS[c.rink].help) ? 'open' : ''}><summary>Accommodations: change any switch (choosing a Rink resets them)</summary>
        ${HELP_KEYS.map(([k, lbl]) => `<label class="opt"><input type="checkbox" data-help="${k}" ${(c.help || RINKS[c.rink || 'club'].help)[k] ? 'checked' : ''}> ${lbl}</label>`).join('')}
      </details>
      <div class="opt clockrow"><b>Receiver's clock</b> (time to Cobble a Block; when it runs out, a build with a Core is played as the Block, otherwise the cards go back to hand and the Receiver Takes the Hit):
        ${[0, 15, 30, 45].map(n => `<label><input type="radio" name="clock" value="${n}" ${(c.clock ?? RINKS[c.rink || 'club'].clock) === n ? 'checked' : ''}> ${n ? n + ' s' : 'Off'}</label>`).join(' ')}</div>
    </fieldset>
    <fieldset><legend>Table</legend>
      <div class="opt"><b>Drawing during a Rally</b>
        <label><input type="radio" name="drawrule" value="receive" ${drawRuleOf(c) === 'receive' ? 'checked' : ''}> On Receiving: no cards in hand → Take the Hit; otherwise draw 1. Every Cob needs at least 2 cards (a Server with fewer draws up to 2).</label>
        <label><input type="radio" name="drawrule" value="modified" ${drawRuleOf(c) === 'modified' ? 'checked' : ''}> On Cobble, if your Cob has any Strengthen, Enhance or Boost, draw 1</label>
        <label><input type="radio" name="drawrule" value="none" ${drawRuleOf(c) === 'none' ? 'checked' : ''}> No extra draws (original)</label></div>
      <div class="opt">When the Block is less than the Puck, it Deflects if:
        <label><input type="radio" name="defl" value="half" ${(c.defl ?? 'half') === 'half' ? 'checked' : ''}> it has at least half the Puck's Total Power (rounded up)</label>
        <label><input type="radio" name="defl" value="old" ${c.defl === 'old' ? 'checked' : ''}> it is 1–2 less (old rule)</label>
        <label><input type="radio" name="defl" value="shared" ${c.defl === 'shared' ? 'checked' : ''}> it shares an Element with the Puck</label></div>
      <label class="opt">The Bank (prototype): <select id="optBankMode"><option value="none" ${(c.bankMode || (c.bank === false ? 'none' : 'unl')) === 'none' ? 'selected' : ''}>No Bank</option><option value="cap" ${c.bankMode === 'cap' ? 'selected' : ''}>Capped Bank</option><option value="unl" ${(c.bankMode || (c.bank === false ? 'none' : 'unl')) === 'unl' ? 'selected' : ''}>Unlimited Bank</option></select> cap <input type="number" id="optBankCap" min="1" max="10" value="${c.bankCap || 3}" style="width:3.5em"> — at the start of the game and after each Rally's Collect, each player may Bank a card from hand. When you Cobble, after two cards from hand, add any of your Banked cards as Modifiers. Pucks can be sent at other players' Banked cards (bank shots). </label>
      <label class="opt">Deck size (Basic deck): <select id="optDeckExtra">${[0, 20, 40, 60].map(n => `<option value="${n}" ${(c.deckExtra || 0) === n ? 'selected' : ''}>${n ? '+' + n + ' over the minimum' : 'The minimum: 20 per player, at least 60'}</option>`).join('')}</select></label>
      <label class="opt">Hand size: <select id="optHand">${[5, 6, 7].map(n => `<option value="${n}" ${(c.startHand || 5) === n ? 'selected' : ''}>${n}${n === 5 ? ' (Tiers 1–3)' : n === 6 ? ' (Tier 4, proposed)' : ' (Tier 5, proposed)'}</option>`).join('')}</select></label>
      <label class="opt">Bank Arena: <select id="optBankArena"><option value="none" ${(c.bankArena || 'none') === 'none' ? 'selected' : ''}>None</option><option value="reserve" ${c.bankArena === 'reserve' ? 'selected' : ''}>The Reserve — the Arena Banks 3 cards; bank shots only</option><option value="common" ${c.bankArena === 'common' ? 'selected' : ''}>Common Bank — the Arena Banks 3 cards; anyone may add them to a Cob</option><option value="run" ${c.bankArena === 'run' ? 'selected' : ''}>Run on the Bank — whoever Takes the Hit Spends their whole Bank</option></select></label>
      <label class="opt"><input type="checkbox" id="optBankKit" ${c.bankKit ?? true ? 'checked' : ''}> Bank Kit (stand-in until Kit is built): each player wears one random piece — Strongbox, Purse or Signet glove.</label>
      <label class="opt"><input type="checkbox" id="optMono" ${c.monoT1 ?? true ? 'checked' : ''}> Training cards: one Element kind each (test) — affects the Training deck and the Training half of the Standard pool</label>
      <label class="opt"><input type="checkbox" id="optFling" ${c.fling ?? true ? 'checked' : ''}> Fling to build: swipe a hand card up to place it (left = Boost, straight up = Core, then Strengthen, right = Enhance); swipe the finished Cob at the Puck to Block, or at a player to Serve or send the Puck</label>
      <label class="opt"><input type="checkbox" id="optReveal" ${UI.settings.revealAI ? 'checked' : ''}> Show the computer players' hands</label>
      <label class="opt"><input type="checkbox" id="optColl" ${UI.settings.revealColl ? 'checked' : ''}> Show Collections and scores during play</label>
      <label class="opt"><input type="checkbox" id="optPriv" ${UI.settings.privacy ? 'checked' : ''}> Hide hands between human turns (pass-and-play)</label>
      <label class="opt"><input type="checkbox" id="optFollow" ${UI.settings.follow ? 'checked' : ''}> Follow the action on small screens (scrolls to where play is happening)</label>
      <label class="opt">Seed <input class="inp" id="optSeed" inputmode="numeric" placeholder="random" value="${c.seed ?? ''}"></label></fieldset>
    <div class="row"><button class="btn primary" type="button" data-act="start">Deal the cards</button></div></form>`);
  syncSetup();
}
export function readSetupAndStart() {
  const players = [...document.querySelectorAll('.prow')].map((r, i) => { const ai = r.querySelector('.pwho').value === 'a', persona = r.querySelector('.psel').value;
    return { name: ai ? (persona === 'none' ? 'Computer ' + (i + 1) : '') : (r.querySelector('.pname').value.trim() || DEFAULT_NAMES[i]), ai, persona }; });
  { const picked = players.map(p => p.persona).filter(x => PERSONAS[x]); const dup = picked.find((x, i) => picked.indexOf(x) !== i);
    if (dup) { flash(`${PERSONAS[dup].name} can only sit at one seat — pick another character.`); return; } }
  UI.settings.revealAI = $('#optReveal').checked;
  UI.settings.revealColl = $('#optColl').checked;
  UI.settings.privacy = $('#optPriv').checked;
  UI.settings.follow = $('#optFollow').checked;
  const rink = (document.querySelector('[name=rink]:checked') || {}).value || 'club';
  const help = {}; document.querySelectorAll('[data-help]').forEach(b => help[b.dataset.help] = b.checked ? 1 : 0);
  const clock = +((document.querySelector('[name=clock]:checked') || {}).value || 0), fling = $('#optFling').checked, monoT1 = $('#optMono').checked, drawRule = (document.querySelector('[name=drawrule]:checked') || {}).value || 'receive', draw1 = drawRule === 'modified', defl = (document.querySelector('[name=defl]:checked') || {}).value || '';
  const seedTxt = $('#optSeed').value.trim();
  const cfg = { players, aiLevel: (document.querySelector('[name=ailevel]:checked') || {}).value || 'clever', deckMode: document.querySelector('[name=deck]:checked').value, boostMode: 'per', rink, help, clock, fling, monoT1, draw1, drawRule, defl, bankMode: $('#optBankMode').value, bankCap: Math.max(1, +$('#optBankCap').value || 3), bankArena: $('#optBankArena').value, startHand: +$('#optHand').value || 5, deckExtra: +$('#optDeckExtra').value || 0, bankKit: $('#optBankKit').checked, bank: $('#optBankMode').value !== 'none', randomTable: $('#optRandTable').checked, seed: seedTxt ? (parseInt(seedTxt, 10) || 1) : undefined };
  $('#modal').hidden = true;
  startGame(rollTable(cfg));
}


// Power vs Power band wording: fixed bands, or bands that scale with the Puck's Total Power (test rule)
export function bandWords() {
  const r = UI.game && UI.game.opts ? (UI.game.opts.bandRule || '') : ((UI.lastConfig && UI.lastConfig.defl) ?? 'half');
  if (r === 'half') return { redirect: 'Equal', deflect: "Less, but at least half the Puck's Total Power (rounded up)", destroyed: "Less than half the Puck's Total Power" };
  if (r === 'shared') return { redirect: 'Equal', deflect: 'Less, but sharing an Element with the Puck', destroyed: 'Less, sharing no Element with the Puck' };
  return { redirect: 'Equal', deflect: 'Block 1–2 less', destroyed: 'Block 3+ less' };
}
// Random table size (Tim, 2026-11-26): 2–5 players, 3 about 45 % of the time, 2 and 4 equal, 5 the rarest.
const TABLE_ODDS = [[2, 0.225], [3, 0.45], [4, 0.225], [5, 0.10]];
export function rollTable(cfg) {
  if (!cfg.randomTable) return cfg;
  const seats = cfg.seats || cfg.players, humans = seats.filter(p => !p.ai);
  let r = Math.random(), n = 3; for (const [k, w] of TABLE_ODDS) { if (r < w) { n = k; break; } r -= w; }
  n = Math.max(n, humans.length, 2);
  const comps = seats.filter(p => p.ai).slice(0, n - humans.length);
  while (humans.length + comps.length < n) comps.push({ name: '', ai: true, persona: 'random' });
  // keep the seats in the order you set them, then add the extra computer seats after
  const players = []; let c = 0;
  for (const p of seats) { if (!p.ai) players.push(p); else if (c < comps.length) players.push(comps[c++]); }
  while (c < comps.length) players.push(comps[c++]);
  return { ...cfg, seats, players };
}
// every new game: the table, then the saved-game recording and the tutorial's bookkeeping
export function startGame(cfg) {
  if (UI.menuHold) { UI.menuHold = null; UI.paused = false; }   // the old game is replaced, not resumed
  clearTimeout(UI.timer);
  tutBeforeStart(cfg);
  startTableGame(cfg);
  if (!RESUME.replaying) resumeRecordStart(cfg);
  tutAfterStart(cfg);
}
function startTableGame(cfg) {
  // a Campaign match: the Rink chosen in the Campaign becomes the active one
  CAMP.active = CAMP.pending; CAMP.pending = null; CAMP.lastResult = null;
  const keep = UI.lastConfig;
  UI.lastConfig = cfg;
  if (cfg.rink && RINKS[cfg.rink]) {
    UI.settings.rink = cfg.rink;
    UI.settings.help = { ...RINKS[cfg.rink].help, ...(cfg.help || {}) };
    UI.settings.speed = RINKS[cfg.rink].speed;
    UI.settings.checkpoints = !!UI.settings.help.pauses;
  }
  UI.settings.clock = cfg.clock ?? (RINKS[cfg.rink] || RINKS.club).clock; UI.settings.fling = cfg.fling ?? true;
  clockStop();
  try { const { seed, ...keep } = cfg; localStorage.setItem('cc-last-setup', JSON.stringify(keep)); } catch (e) {}
  UI.token++;
  const seed = cfg.seed ?? Math.floor(Math.random() * 1e9);
  UI.game = new Game({ players: cfg.players, aiLevel: cfg.aiLevel || 'clever', deckMode: cfg.deckMode, boostMode: cfg.boostMode, seed, revealCollect: UI.settings.revealColl, drawRule: drawRuleOf(cfg), monoT1: cfg.monoT1 ?? true, bandRule: (cfg.defl ?? 'half') === 'old' ? null : (cfg.defl ?? 'half'), ...(cfg.rinkPool ? { rinkPool: cfg.rinkPool } : {}), ...(cfg.firstServer != null ? { firstServer: cfg.firstServer } : {}), ...(cfg.rallyLimit ? { rallyLimit: cfg.rallyLimit } : {}), ...(cfg.bank ? { bank: true, bankCap: cfg.bankMode === 'cap' ? (cfg.bankCap || 3) : null, bankArena: cfg.bankArena || 'none', bankKit: cfg.bankKit ?? true } : {}), deckAuto: true, startHand: cfg.startHand || 5, deckExtra: cfg.deckExtra || 0 });
  UI.runner = UI.game.run();
  fdClose(true); cpDone(); UI.handoffFor = null; UI.revealedTo = null;
  $('#seedN').textContent = seed;
  { const rn = document.getElementById('rinkN'); if (rn) { const r = RINKS[UI.settings.rink]; const changed = JSON.stringify(UI.settings.help) !== JSON.stringify(r.help); rn.textContent = r.label + (changed ? ' + accommodations' : ''); } }
  advance();
  if (CAMP.active) { UI.lastConfig = keep; try { localStorage.setItem('cc-last-setup', JSON.stringify(keep)); } catch (e) {} }   // a Campaign match doesn't overwrite your quick-game setup
  CAMP.rec = CAMP.active ? { g: UI.game, per: {}, seen: 0, rallies: 0, tablePow: 0, tablePucks: 0, done: false } : null;
}

window.addEventListener('DOMContentLoaded', () => {
  measureCards();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measureCards(); if (UI.game) render(); });
  // the card-name font may arrive after the first measure; measure again once it is really loaded
  if (document.fonts && document.fonts.load) Promise.all(['16px "MedievalSharp"', '500 11.5px "Arimo"', '12.5px "Charm"'].map(f => document.fonts.load(f).catch(() => null)))
    .then(() => { measureCards(); if (UI.game) render(); });
  // a new session opens on the New game screen, filled in with the last setup this browser used
  try { const saved = JSON.parse(localStorage.getItem('cc-last-setup') || 'null'); if (saved && Array.isArray(saved.players)) UI.lastConfig = saved; } catch (e) {}
  (typeof openHome === 'function' ? openHome : openSetup)();   // the home screen: Tutorial · Stand-alone game · Campaign
});

// a mouse wheel over the hand scrolls it sideways
document.addEventListener('wheel', ev => {
  const h = ev.target.closest && ev.target.closest('#hand');
  if (!h || h.scrollWidth <= h.clientWidth || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) return;
  h.scrollLeft += ev.deltaY; ev.preventDefault();
}, { passive: false });

