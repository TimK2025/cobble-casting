// ── The Bank (prototype, Tim 2026-12-01) ───────────────────────────────────────────────────────────────
// Design record: project doc bank-design-notes.md. A Bank is both a Role and a Location. Revised 2026-12-02 (Tim):
// Banked cards are individual face-up cards (not Cobs). At the start of the game and after each Rally's Collect,
// every player may Bank one card from hand. Once a Cob from hand has its two hand cards, any Banked cards may join
// it as Modifiers in any Placement (they are Spent with the Cob). Four Basic cards gain Bank lines; Pucks can be sent
// at other players' Banked cards (bank shots). The Bank lasts all game. (Each Banked card is kept internally as a
// one-card creation in the 'bank' role, so power and Effects work as for any card.)
// [card: [fx lines], [Effects]] — every line and Effect here exists only in Bank games (setBankCards)
import { oHas } from './effects.js';
export const BANK_CARDS = {
  'Healing': [[['bank-triggered', '{{lead-rallystart}} On Rally Start, {{draw}} Draw 1.']], [{ w: 'KT', k: 'bankDraw', on: 'rallyStart', n: 1 }]],
  'Amulet of Protection': [[['bank', 'Your {{block}} Blocks: {{plus}}{{power}}{{power}}']], [{ w: 'K', k: 'bankBuff', role: 'block', n: 2 }]],
  'Belt of Giant Strength': [[['bank', 'Your {{pong}} Pucks: {{plus}}{{power}}{{power}}']], [{ w: 'K', k: 'bankBuff', role: 'pong', n: 2 }]],
  'Dragon': [[['bank-triggered', '{{lead-receive}} On Receive, {{optional}} Optional: {{pull}} Pull 2 {{deck}} and {{bank}} Bank 1.']], [{ w: 'KT', k: 'bankHoard', on: 'receiving', n: 2 }]],
  // Bank Effects on deck cards (Tim, 2026-12-02: "try them all")
  'Goblin': [[['play-optional', '{{optional}} Optional: {{bank}} Bank a card from your {{held}} hand.']], [{ w: 'OP', k: 'bankDeposit', label: 'Bank a card from your hand' }]],
  'Skeleton': [[['continuous-triggered', 'When Destroyed, {{bank}} Bank this card instead.']], [{ w: 'WD', k: 'bankSave' }]],
  'Levitation': [[['immediate', 'If the {{pong}} Puck has a {{modifiers}} Modifier, {{bank}} Bank one of them.']], [{ w: 'IM', k: 'bankSteal' }]],
  'Ogre': [[['continuous', '{{plus}}{{power}} for each card in your {{bank}} Bank.']], [{ w: 'C', k: 'perBank', n: 1 }]],
  'Fireball': [[['play-optional', '{{optional}} Optional: Spend 2 {{bank}} Banked cards as {{boost}} Boosts of {{thiscreation}}.'], ['pong', 'With 2+ {{boosts}} Boosts, {{unblockable}} Unblockable.']],
    [{ w: 'OP', k: 'spendBoosts', n: 2, label: 'Spend 2 Banked cards as Boosts of this Cob' }, { w: 'P', k: 'unblockable', if: s => s.boosts >= 2 }]],
  'Haunt': [[['bank-triggered', 'When Revealed by a bank shot, {{destroy}} Destroys the {{pong}} Puck.']], [{ w: 'KR', k: 'revealDestroy' }]],
  'Mud Pit': [[['bank-collide', '{{destroy}} Destroys a {{pong}} Puck with {{fire}} Fire.']], [{ w: 'KC', k: 'destroys', if: oHas('fire') }]],
};
