// ── The table in words, from one seat's view ──
// stateText(view) answers "where are we?" for a voice front end, using only what view(game, seat) shows that seat
// (engine/view.js): the moment, who acts next, the Puck and the Block, the seat's own hand, every player's counts and
// Bank, the deck and the discards. Nothing here reads the Game itself.
import { PERSONAS } from '../engine/personas.js';
import { BANK_KIT } from '../engine/bank.js';
import { cardName } from './lines.js';

// the three beats of Receiving, by the engine's step number
export const BEAT_OF = { 1: 'Incoming', 2: 'Incoming · Automatic Hit', 3: 'React', 4: 'Resolve · Immediate', 5: 'Resolve · Unblockable', 6: 'Resolve · Collide · Effects', 7: 'Resolve · Collide · Power vs Power' };
const ASKING = {
  construct: 'to Cobble', target: 'to choose where the Puck goes', cards: 'to choose cards', choose: 'to choose', placement: 'to place a card',
};

const countOf = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const andList = xs => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);
const cardSpoken = c => (c.hidden ? 'a face-down card' : cardName(c.id));
function cobSpoken(cob) {
  if (!cob || !cob.core) return 'nothing';
  const parts = [];
  if (cob.str.length) parts.push('Strengthened by ' + andList(cob.str.map(cardSpoken)));
  if (cob.enh.length) parts.push('Enhanced by ' + andList(cob.enh.map(cardSpoken)));
  if (cob.boo.length) parts.push(countOf(cob.boo.length, 'Boost'));
  return cardSpoken(cob.core) + (parts.length ? ', ' + parts.join(', ') : '');
}
const bankSpoken = bank => andList(bank.map(b => (b.card.hidden ? 'a face-down card' : cardName(b.card.id) + (b.blind ? ' (blind)' : ''))));

// the view in sentences, one per line
export function stateText(v) {
  const name = s => v.players[s].name, me = v.seat;
  const who = s => (s === me ? 'you' : name(s));
  const out = [];
  if (v.over) out.push(v.winners && v.winners.length ? `The game is over. ${andList(v.winners.map(name))} won.` : 'The game is over.');
  else out.push(v.rally ? `Rally ${v.rally}${v.step ? ', ' + BEAT_OF[v.step] : ''}.` : 'Setting up.');
  if (v.asking) out.push(`Waiting for ${who(v.asking.seat)} ${ASKING[v.asking.type] || 'to answer'}.`);
  if (v.puck && v.puck.cob && v.puck.cob.core) out.push(`The Puck, from ${who(v.puck.from)}${v.puck.to != null ? ' at ' + who(v.puck.to) : ''}: ${cobSpoken(v.puck.cob)}.`);
  if (v.block && v.block.core) out.push(`${v.block.owner != null ? who(v.block.owner) === 'you' ? 'Your' : name(v.block.owner) + "'s" : 'The'} Block: ${cobSpoken(v.block)}.`);
  if (me != null) {
    const h = v.players[me].hand;
    out.push(h.length ? `Your hand: ${andList(h.map(c => cardName(c.id)))}.` : 'Your hand is empty.');
  }
  for (const p of v.players) {
    const bits = [];
    if (p.seat !== me) bits.push(countOf(p.handCount, 'card') + ' in hand');
    bits.push(countOf(p.collected, 'card') + ' Collected' + (p.collection && p.collection.length ? ` (${andList(p.collection.map(c => cardName(c.id)))})` : ''));
    if (p.bank.length) bits.push('Bank: ' + bankSpoken(p.bank));
    if (p.kit) bits.push('Kit: ' + (BANK_KIT[p.kit] ? BANK_KIT[p.kit][0] : p.kit) + (p.kitSpent ? ' (used)' : ''));
    const persona = p.persona && PERSONAS[p.persona] ? ` (${PERSONAS[p.persona].name})` : '';
    out.push(`${p.seat === me ? 'You' : p.name}${persona}: ${bits.join('; ')}.`);
  }
  if (v.arenaBank.length) out.push(`The Arena's Bank: ${bankSpoken(v.arenaBank)}.`);
  const top = v.discard[v.discard.length - 1];
  out.push(`Deck: ${v.deck}. Discards: ${v.discard.length}${top ? ', ' + cardName(top.id) + ' on top' : ''}.`);
  return out.join('\n');
}
