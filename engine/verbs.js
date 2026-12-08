// The verb vocabulary (sets repository FORMAT.md, "The verb vocabulary"): an Effect written as { w, do, ...settings,
// then? } runs here, with no code for any one card. A chain (`then`) runs its steps in order; each step can name what
// earlier steps produced: `them` (the cards a pull took) and `it` (the card or Cob last acted on).
// Being built in stages (the Effect kinds audit, 2026-12-08). This stage: draw, pull, place, replace, reveal, Numbers.
import { cardsOf, replaceCard } from './power.js';
import { numberOf } from './numbers.js';

export const VERBS = ['draw', 'pull', 'place', 'replace', 'reveal'];
const SLOT = { strengthen: 'str', enhance: 'enh', boost: 'boo' };

// the situation an Effect runs in: the game, the Cob and card it belongs to, the player acting, and what earlier
// steps of its chain produced
export function verbContext(g, cr, card, pid) { return { g, cr, card, pid, them: [], it: null }; }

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
      default: throw new Error(`the Number reference ${name} isn't readable here yet`);
    }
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

// an Effect and its chain; cards a pull took that the chain didn't use go to the discards
export function* runEffect(x, e) {
  yield* runVerb(x, e);
  if (x.them.length) { x.g.toDiscard(x.them); x.g.releasePulled(x.them); x.them = []; }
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
      break;
    }
    case 'reveal': {
      const cs = cardsNamed(x, e.what || 'them');
      yield* g.note({ k: 'reveals', card: x.card.def.id, cards: cs.map(c => c.def.id) });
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
        x.cr[s].push(t); g.releasePulled([t]); x.it = t;
        yield* g.note({ k: 'addedAs', card: x.card.def.id, added: t.def.id, slot: s });
      }
      break;
    }
    case 'replace': {
      const [old] = cardsNamed(x, e.what || 'this card');
      if (!old) break;
      const t = e.from === 'them' ? x.them.shift() : takeOne(g, e.from);
      if (!t) break;
      g.releasePulled([t]);
      replaceCard(x.cr, old, t); g.toDiscard([old]); x.it = t;
      yield* g.note({ k: 'replacedBy', card: old.def.id, by: t.def.id });
      break;
    }
    default: throw new Error(`unknown verb: ${e.do}`);
  }
  for (const step of e.then || []) yield* runVerb(x, step);
}
// a card taken out of a Cob leaves no gap
function compact(cr) { for (const s of ['str', 'enh', 'boo']) cr[s] = cr[s].filter(Boolean); }
