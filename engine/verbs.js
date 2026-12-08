// The verb vocabulary (sets repository FORMAT.md, "The verb vocabulary"): an Effect written as { w, do, ...settings,
// then? } runs here, with no code for any one card. A chain (`then`) runs its steps in order; each step can name what
// earlier steps produced: `them` (the cards a pull took) and `it` (the card or Cob last acted on).
// Being built in stages (the Effect kinds audit, 2026-12-08). So far: draw, pull, place, replace, reveal, replay, Numbers.
import { cardsOf, replaceCard } from './power.js';
import { numberOf } from './numbers.js';

export const VERBS = ['draw', 'pull', 'place', 'replace', 'reveal', 'replay', 'destroy', 'redirect', 'deflect'];
const SLOT = { strengthen: 'str', enhance: 'enh', boost: 'boo' };

// the situation an Effect runs in: the game, the Cob and card it belongs to, the player acting, and what earlier
// steps of its chain produced
// phase: 'play' (On-Play), 'incoming' (a Puck's Incoming Effects, step 1 of Receiving) or 'immediate' (a Block's, step 4)
export function verbContext(g, cr, card, pid, phase = 'play') { return { g, cr, card, pid, phase, them: [], it: null, replacedSelf: false }; }

function verbRefs(x) {
  const { cr, g } = x;
  return name => {
    switch (name) {
      case 'cardsInThisCob': return cardsOf(cr).length;
      case 'boosts': return cr.boo.length;
      case 'strengthens': return cr.str.length;
      case 'modifiers': return cr.str.length + cr.enh.length + cr.boo.length;
      case 'heldCards': return g.players[x.pid].hand.length;
      case 'banked': return (g.players[x.pid].bank || []).length;
      case 'them': return x.them.length;
      case 'puckTotalPower': if (x.puckPower) return x.puckPower(); break;
    }
    throw new Error(`the Number reference ${name} isn't readable here yet`);
  };
}
const count = (x, spec, dflt = 1) => spec == null ? dflt : numberOf(spec, verbRefs(x));
// a pile named in card data
const takeOne = (g, from) => from === 'discards' ? g.takeDiscard() : g.drawTop();
// "this card", "the Core", "them", "it"
function cardsNamed(x, what) {
  if (what === 'this card') return [x.card];
  if (what === 'the Core') return x.cr.core ? [x.cr.core] : [];
  if (what === 'them') return x.them.slice();
  if (what === 'it') return x.it ? [x.it] : [];
  throw new Error(`a verb can't name ${JSON.stringify(what)} yet`);
}

// an Effect and its chain; cards a pull took that the chain didn't use go to the discards.
// Returns 'replaced' when the chain Replaced the card the Effect is on (its other Effects then don't run).
export function* runEffect(x, e) {
  yield* runVerb(x, e);
  if (x.them.length) { x.g.toDiscard(x.them); x.g.releasePulled(x.them); x.them = []; }
  return x.replacedSelf ? 'replaced' : undefined;
}
// the Cob an Effect's chain left in play after a Replay (the Play step carries on with it), or null
export const replayedCob = x => x.replayed || null;
// how a Block's Immediate Effect settles the Receive: an outcome for the Puck (a Replayed Block that ended Destroyed
// takes itself down with it), 'restart' after a Replay (the new Block's Immediates run), or nothing
export function immediateResult(x) {
  const gone = x.replayed && (!x.g.block || x.g.block.destroyed);
  if (x.outcome) return { outcome: x.outcome === 'pongDestroyed' && gone ? 'both' : x.outcome, why: { card: x.card.def.id } };
  if (gone) return { outcome: 'blockDestroyed', why: { code: 'replacementSelf' } };
  if (x.replayed) return 'restart';
  return undefined;
}

export function* runVerb(x, e) {
  const { g } = x;
  switch (e.do) {
    case 'draw': {
      if (e.what) {   // a named card goes to its owner's hand from wherever it is (Death Ward: this card)
        for (const c of cardsNamed(x, e.what)) { if (replaceCard(x.cr, c, null) === null) continue; g.players[x.pid].hand.push(c); x.it = c; }
        compact(x.cr);
      } else {
        const n = count(x, e.n);
        let got = 0; for (let i = 0; i < n; i++) { const c = takeOne(g, e.from); if (!c) break; g.players[x.pid].hand.push(c); got++; }
        yield* g.note({ k: 'effectDraw', card: x.card.def.id, seat: x.pid, n: got });
      }
      break;
    }
    case 'pull': {
      x.them = g.pull(count(x, e.n), e.from === 'discards' ? 'discard' : 'deck');
      if (!x.them.length) return;   // nothing to use: the chain ends here
      x.pulledFrom = e.from === 'discards' ? 'discard' : 'deck';   // a Pull shows no one; chain a Reveal to show them
      break;
    }
    case 'replay': {   // rebuild this Cob: from the hand, or from the cards a pull took (use: how many, or 'any')
      const opts = {};
      if (e.from === 'them') { opts.pool = x.them; if (e.use === 'any' || e.use == null) opts.min = 1; else opts.exact = Math.min(count(x, e.use), x.them.length); }
      if (x.phase === 'immediate') opts.purpose = 'block';
      x.cr = yield* g.replacement(x.cr, x.pid, opts, x.card.def.id);
      if (x.phase === 'immediate') g.block = x.cr;
      x.replayed = x.cr; x.them = [];
      break;
    }
    // what happens to the Puck: at the Immediate step these settle the Receive (immediateResult)
    case 'destroy': {
      if (x.phase !== 'immediate') throw new Error('Destroy works at the Immediate step so far');
      x.outcome = { 'the Puck': 'pongDestroyed', both: 'both' }[e.what];
      if (!x.outcome) throw new Error(`Destroy can't name ${JSON.stringify(e.what)} yet`);
      break;
    }
    case 'redirect': case 'deflect': {
      if (x.phase !== 'immediate') throw new Error(`${e.do} works at the Immediate step so far`);
      x.outcome = e.do;
      break;
    }
    case 'reveal': {
      const cs = cardsNamed(x, e.what || 'them');
      if ((e.what || 'them') === 'them' && x.pulledFrom) yield* g.note({ k: 'pulls', card: x.card.def.id, from: x.pulledFrom, cards: cs.map(c => c.def.id) });
      else yield* g.note({ k: 'reveals', card: x.card.def.id, cards: cs.map(c => c.def.id) });
      break;
    }
    case 'place': {
      const slot = SLOT[e.to] || null;
      const n = count(x, e.n);
      // the cards are taken first, then placed one by one (as at the table: lift them off the pile, then lay them)
      const got = e.from === 'them' ? x.them.splice(0, n) : g.pull(n, e.from === 'discards' ? 'discard' : 'deck');
      for (const t of got) {
        const s = slot || (yield* g.placement(x.pid, t, x.cr));
        if (s === 'boo') t.faceDown = true;
        if (x.phase !== 'play') t.playDone = true;   // a card Placed after the Play step never has its Play
        x.cr[s].push(t); g.releasePulled([t]); x.it = t;
        if (x.phase === 'play') yield* g.note({ k: 'addedAs', card: x.card.def.id, added: t.def.id, slot: s });
      }
      if (x.phase === 'incoming' && got.length) yield* g.note({ k: 'puckAdded', card: x.card.def.id, place: slot === 'boo' ? 'boo' : 'str', from: e.from === 'deck' ? 'deck' : 'discard', n: got.length });
      break;
    }
    case 'replace': {
      const [old] = cardsNamed(x, e.what || 'this card');
      if (!old) break;
      let t;
      if (e.from !== 'them') t = takeOne(g, e.from);
      else if (e.pick === 'choose') [t] = yield* g.chooseCards(x.pid, x.them, `${x.card.def.name}: choose a card to Replace ${old.def.name}`, 1, 'strong');
      else t = x.them[0];
      if (!t) break;
      if (x.them.includes(t)) x.them.splice(x.them.indexOf(t), 1);
      g.releasePulled([t]);
      replaceCard(x.cr, old, t); g.toDiscard([old]); x.it = t;
      if (old === x.card) x.replacedSelf = true;
      if (x.phase === 'play') yield* g.note({ k: 'replacedBy', card: old.def.id, by: t.def.id });
      else { t.playDone = true; yield* g.note({ k: 'puckCoreReplaced', card: x.card.def.id, old: old.def.id, by: t.def.id }); }
      break;
    }
    default: throw new Error(`unknown verb: ${e.do}`);
  }
  for (const step of e.then || []) yield* runVerb(x, step);
}
// a card taken out of a Cob leaves no gap
function compact(cr) { for (const s of ['str', 'enh', 'boo']) cr[s] = cr[s].filter(Boolean); }
