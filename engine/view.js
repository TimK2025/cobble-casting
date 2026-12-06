// ── What one seat can see (engine contract, stage 3) ──
// view(game, seat) is the table as that player sees it, as plain data (JSON-safe, no card objects): everything on
// the table, their own hand, and only counts for what is hidden from them. seat null = a spectator (no hand).
// Hidden: other players' hands and Collections, the deck, other players' blind Banked cards, and every face-down card
// (Boosts and face-down Cores: their own player can't look at them either). Public: what's face up on the table, the
// discards, cards pulled or revealed by an Effect, each Bank's face-up cards, Kits and personas, every count.
// A hidden card carries no uid, so it can't be followed through a shuffle. Front ends (the voice server first) read
// this instead of the Game's insides; sim/view-check.mjs checks that nothing hidden leaks.
import { ARENA_SEAT } from './bank.js';
import { isBlind } from './power.js';

const shown = c => ({ uid: c.uid, id: c.def.id });
const HIDDEN = Object.freeze({ hidden: true });
// a card on the table: face up for everyone, face down for no one
const tableCard = c => (c.faceDown ? HIDDEN : shown(c));
function cobView(cr) {
  if (!cr) return null;
  return { core: cr.core ? tableCard(cr.core) : null, str: cr.str.map(tableCard), enh: cr.enh.map(tableCard), boo: cr.boo.map(tableCard), owner: cr.owner == null ? null : cr.owner };
}
// a Banked card: face up for everyone; Banked blind, only its owner sees it
function bankedView(cob, seat) {
  if (!isBlind(cob)) return { card: shown(cob.core) };
  return cob.owner === seat ? { card: shown(cob.core), blind: true } : { card: HIDDEN, blind: true };
}

export function view(game, seat = null) {
  const g = game, P = g.pong, revealCollect = !!g.opts.revealCollect;
  return {
    seat,
    rally: g.rallyNo, step: g.step, over: g.over,
    // who has the next action, and what kind (null between requests)
    asking: g.asking ? { ...g.asking } : null,
    firstServer: g.firstServer == null ? null : g.firstServer,
    deck: g.deck.length,
    discard: g.discard.map(shown),
    pulled: g.pulled.map(shown),
    revealed: (g.revealed || []).map(shown),
    players: g.players.map(p => {
      const me = p.id === seat;
      return {
        seat: p.id, name: p.name, ai: p.ai, persona: p.persona || null, kit: p.kit || null, kitSpent: !!p.kitSpent,
        handCount: p.hand.length, hand: me ? p.hand.map(shown) : null,
        aside: (p.aside || []).length,
        collected: p.coll.length, collection: me || revealCollect ? p.coll.map(shown) : null,
        bank: (p.bank || []).map(b => bankedView(b, seat)),
      };
    }),
    arenaBank: (g.arenaBank || []).map(b => bankedView(b, ARENA_SEAT)),
    puck: P ? { from: P.from, to: P.to == null ? null : P.to, cob: cobView(P.cr) } : null,
    block: cobView(g.block),
    winners: g.winners ? g.winners.slice() : null,
    scores: g.scores ? g.scores.map(s => ({ seat: s.id, score: s.score })) : null,
  };
}
