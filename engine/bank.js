// ── The Bank: engine side (prototype, Tim 2026-12-01/02) ──
// Design record: bank-design-notes.md. The cards' Bank lines are in cards/bank-cards.js. The Bank's rules inside
// the turn (bank shots as targets, Bank hooks, Spend, Skeleton, Run on the Bank, the Purse, the Kit deal) are
// written into the Game methods they belong to (engine/game.js); its Power rules into calc (engine/power.js).
import { BANK_CARDS, EFFECTS } from '../cards/index.js';
import { PERSONAS, PERSONA_IDS } from './personas.js';
import { DEFS, isBlind, newCreation, visibleCards } from './power.js';
const BANK_FX0 = {}, BANK_EFF0 = {};
export let BANK_ON = false;
export function setBankCards(on) {
  BANK_ON = !!on;
  for (const [id, [lines, effs]] of Object.entries(BANK_CARDS)) {
    const d = DEFS[id]; if (!d) continue;
    if (!(id in BANK_FX0)) { BANK_FX0[id] = d.fx.slice(); BANK_EFF0[id] = (EFFECTS[id] || []).slice(); }
    d.fx = on ? [...BANK_FX0[id], ...lines] : BANK_FX0[id].slice();
    EFFECTS[id] = on ? [...BANK_EFF0[id], ...effs] : BANK_EFF0[id].slice();
  }
}
export const hasBankFx = c => c && !c.faceDown && (EFFECTS[c.def.id] || []).some(e => e.w === 'K' || e.w === 'KT' || e.w === 'KC');
// a player's Bank limit: the game's cap (Rink and game setting), +1 with the Strongbox
export const bankRoom = (g, pid) => { if (g.opts.bankCap == null) return Infinity; const p = g.players[pid]; return g.opts.bankCap + (p.kit === 'strongbox' ? 1 : 0) - p.bank.length; };
export function bankPut(g, pid, c, blind = false) { if (bankRoom(g, pid) <= 0) return false; c.faceDown = false; if (blind) c.bankBlind = true; else delete c.bankBlind; g.players[pid].bank.push(newCreation(c, 'bank', pid)); return true; }

// ── Bank characters (Tim, 2026-12-02): one Effect each; only dealt at random in Bank games ──
const BANK_CHARACTERS = [
  { id: 'mott', name: 'Mott', el: 'earth', blurb: 'Puts something by every Rally, just in case.', hook: 'rallyStart', moment: 'On Rally Start', text: 'Optional: Bank a card from your hand.', fx: ['when', '{{lead-rallystart}} On Rally Start, {{optional}} Optional: {{bank}} Bank a card from your {{held}} hand.'], bankKind: 'saver', eff: {} },
  { id: 'ysolde', name: 'Ysolde', el: 'cold', blurb: 'Keeps her savings behind ice. Shoot at them if you dare.', hook: 'always', pos: 'bank', moment: 'Always · Bank', text: 'Your Banked cards: +2 Raw Power.', fx: ['bank', 'Your {{bank}} Banked cards: {{plus}}{{power}}{{power}}'], bankKind: 'vault', eff: { n: 2 } },
  { id: 'carrick', name: 'Carrick', el: 'air', blurb: 'Plays the rails. Every Bank on the table is a cushion to him.', hook: 'always', moment: 'Always', text: 'When your Puck is Deflected off a Bank, you choose where it goes.', fx: ['continuous', 'When your {{pong}} Puck is {{deflect}} Deflected off a {{bank}} Bank, you choose where it goes.'], bankKind: 'carom', eff: {} },
  { id: 'penn', name: 'Penn', el: 'fate', blurb: 'Lets the Bank do the work.', hook: 'rallyStart', moment: 'On Rally Start', text: 'If your Bank holds 3+ cards, Draw 1.', fx: ['when', '{{lead-rallystart}} On Rally Start, if your {{bank}} Bank holds 3+ cards, {{draw}} Draw 1.'], bankKind: 'investor', eff: {} },
];
for (const c of BANK_CHARACTERS) {
  PERSONAS[c.id] = Object.assign({ custom: true, character: true, bankOnly: true }, c);
  PERSONA_IDS.push(c.id);
}
export const BANK_KIT = {
  strongbox: ['Strongbox', 'Body', 'Always: your Bank holds 1 more card (capped games).'],
  purse: ['Purse', 'Waist', 'On Take the Hit, Optional: Bank a card from your hand.'],
  signet: ['Signet glove', 'Hand', 'One-time: when you Cobble, one Banked card may be the Core (still two cards from hand). Then it flips face down.'],
};

// the game's minimum deck (Tim, 2026-12-02): 20 cards per player, never fewer than 60. Bigger decks are allowed:
// the New game setting adds 20, 40 or 60. (Behind it: the 2026-12-02 grid by hand size, players and Bank setting —
// bank-design-notes.md; at 6 players, hand 7 and an unlimited Bank, 120 ran out in 1 of 48 games.)
const deckMinimum = n => Math.max(60, 20 * n);
export function autoDeckSize(g) { return deckMinimum(g.players.length) + (g.opts.deckExtra || 0); }

// bank-shot targets ride in the target list as codes: 1000 + seat × 100 + the card's place in that seat's Bank;
// seat 99 = the Arena's Bank (Tim, 2026-12-02: no one may Spend Arena Banked cards without a specific Effect, but anyone may bank-shoot them)
export const ARENA_SEAT = 99;
export const isBankCode = id => typeof id === 'number' && id >= 1000;
export const bankCode = (pid, i) => 1000 + pid * 100 + i;
export const bankDecode = code => ({ pid: Math.floor((code - 1000) / 100), i: code % 100 });
export function bankList(game, pid) { return pid === ARENA_SEAT ? (game.arenaBank || []) : (game.players[pid] && game.players[pid].bank) || []; }
export function bankCob(game, code) { const { pid, i } = bankDecode(code); return bankList(game, pid)[i] || null; }
export function bankCobName(cob, viewer) { return cob && cob.core ? (isBlind(cob) && viewer !== cob.owner ? 'face-down card' : cob.core.def.name + (isBlind(cob) ? ' (blind)' : '')) : '—'; }
export const bankOwnerName = (g, pid) => pid === ARENA_SEAT ? 'the Arena' : g.pname(pid);

// Skeleton: When Destroyed, Bank this card instead (of going to the discard). The outcome marks each visible
// Skeleton in a Destroyed Cob; when that card reaches the discard it goes to its owner's Bank instead.
export function bankMarkSaves(g, cr) {
  if (!BANK_ON || !cr || !cr.core || cr.owner == null) return;
  for (const c of visibleCards(cr)) if ((EFFECTS[c.def.id] || []).some(e => e.k === 'bankSave')) c.bankSaveTo = cr.owner;
}
