// The verb vocabulary (sets repository FORMAT.md, "The verb vocabulary"): an Effect written as { w, do, ...settings,
// then? } runs here, with no code for any one card. A chain (`then`) runs its steps in order; each step can name what
// earlier steps produced: `them` (the cards a pull took) and `it` (the card or Cob last acted on).
// Being built in stages (the Effect kinds audit, 2026-12-08). So far: draw, pull, place, replace, reveal, replay, destroy,
// redirect, deflect, discard, remove, collect, Numbers.
import { TURNINGS } from '../cards/index.js';
import { cardsOf, compOf, newCreation, removeFromCreation, replaceCard } from './power.js';
import { numberOf } from './numbers.js';
import { BANK_ON, bankPut, bankRoom } from './bank.js';

export const VERBS = ['draw', 'pull', 'place', 'replace', 'reveal', 'replay', 'destroy', 'redirect', 'deflect', 'discard', 'remove', 'collect', 'skip', 'cobble', 'bank'];
// the qualities (`is`): what a Cob is or has while the card shows, worked out with its Power (engine/power.js)
export const QUALITIES = ['gains', 'totalPower', 'unblockable', 'firstStrike', 'immovable', 'unstoppable', 'refuses', 'destroyedBy',
  'colliderGains', 'colliderLoses', 'colliderShift', 'strengthenRule', 'destroyed', 'roleIs', 'copies', 'onlySlots'];
// the moments a trigger can name (w): before one may cancel it (instead: true); after can't
export const TRIGGERS = ['before:destroyed', 'before:destroying', 'before:redirecting', 'after:destroyed', 'after:destroying',
  'after:redirected', 'after:deflected'];
// a name for what an Effect does, for matching Effects by kind of thing (a Rink's leanings): its verb (with what it
// names, e.g. 'destroy the Collider'), its quality, or an engine kind not yet moved
// a trigger's name leads with its moment ('after:destroying: place'), so it never passes for the plain verb
const plainName = e => e.do ? (e.what ? `${e.do} ${e.what}` : e.do) : e.is === 'refuses' ? `refuses ${e.to}` : e.is || e.k;
export const effectName = e => TRIGGERS.includes(e.w) ? `${e.w}${e.during ? ' ' + e.during : ''}: ${plainName(e)}` : plainName(e);
const SLOT = { strengthen: 'str', enhance: 'enh', boost: 'boo' };

// the situation an Effect runs in: the game, the Cob and card it belongs to, the player acting, and what earlier
// steps of its chain produced
// phase: 'play' (the Play step), 'incoming' (a Puck's Incoming Effects, step 1 of Receiving), 'immediate' (a Block's,
// step 4) or 'trigger' (a trigger's Effect, at the moment it names: Game.runTrigger)
export function verbContext(g, cr, card, pid, phase = 'play') { return { g, cr, card, pid, phase, them: [], it: null, removed: [], replacedSelf: false }; }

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
      case 'removed': return x.removed.length;
      case 'itsRawPower': return x.it ? x.it.def.base : 0;
      case 'puckTotalPower': if (x.puckPower) return x.puckPower(); break;
    }
    throw new Error(`the Number reference ${name} isn't readable here yet`);
  };
}
const count = (x, spec, dflt = 1) => spec == null ? dflt : numberOf(spec, verbRefs(x));
// a pile named in card data
const takeOne = (g, from) => from === 'discards' ? g.takeDiscard() : g.drawTop();
// a card list narrowed to those carrying any of the Elements (a Turning names its Elements)
const withEls = (cards, list) => list ? cards.filter(c => compOf(c, null).some(el => list.flatMap(y => TURNINGS[y] || [y]).includes(el))) : cards;
const modifiersOf = cr => cr.str.concat(cr.enh, cr.boo);
// a Receive's steps by name (FORMAT.md, skip), as the engine numbers them
export const STEP_NUMBER = { automaticHit: 2, react: 3, immediate: 4, unblockable: 5, collide: 6 };
export const stepNumbers = names => names.map(n => { if (!STEP_NUMBER[n]) throw new Error(`no step named ${n}`); return STEP_NUMBER[n]; });
// the Puck, for a Block's Immediate Effect (or the Puck's own)
const thePuck = x => { const P = x.g.pong && x.g.pong.cr; if (!P) throw new Error('no Puck to name'); return P; };
// a Cob's showing cards (face-down Boosts hide), narrowed by `with`
const showingWith = (cr, list) => withEls(cardsOf(cr).filter(c => !c.faceDown), list);
// cards taken out of the Puck by a Block's Immediate Effect: taking its Core Destroys it (the rest of it goes with it)
function takenFromPuck(x, P, cs) {
  for (const c of cs) if (removeFromCreation(P, c) === 'core') x.outcome = 'pongDestroyed';
}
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
// did the chain bring cards onto the table after the Play step? Then their Play happens (Game.resolvePlay): a Play
// Effect occurs whenever a card hits the table, subject to its restrictions (Tim, 2026-12-08)
export const arrivals = x => !!x.arrived;
// the Cob an Effect's chain left in play after a Replay (the Play step carries on with it), or null
export const replayedCob = x => x.replayed || null;
// how a Block's Immediate Effect settles the Receive: an outcome for the Puck (a Replayed Block that ended Destroyed
// takes itself down with it), 'restart' after a Replay (the new Block's Immediates run), or nothing
export function immediateResult(x) {
  const gone = x.replayed && (!x.g.block || x.g.block.destroyed);
  if (x.outcome) return { outcome: x.outcome === 'pongDestroyed' && gone ? 'both' : x.outcome, why: { card: x.card.def.id }, ...(x.target !== undefined ? { target: x.target } : {}) };
  if (gone) return { outcome: 'blockDestroyed', why: { code: 'replacementSelf' } };
  if (x.replayed) return 'restart';
  return undefined;
}

export function* runVerb(x, e) {
  const { g } = x;
  switch (e.do) {
    case 'draw': {
      if (e.what) {   // a named card goes to its owner's hand from wherever it is (Death Ward: this card)
        for (const c of cardsNamed(x, e.what)) { if (replaceCard(x.cr, c, null) === null) continue; g.players[x.pid].hand.push(c); x.it = c; yield* g.note({ k: 'toHand', card: c.def.id, seat: x.pid }); }
        compact(x.cr);
      } else {
        const n = count(x, e.n);
        let got = 0; for (let i = 0; i < n; i++) { const c = takeOne(g, e.from); if (!c) break; g.players[x.pid].hand.push(c); got++; }
        yield* g.note({ k: 'effectDraw', card: x.card.def.id, seat: x.pid, n: got });
      }
      break;
    }
    case 'pull': {
      // who: 'another player' (of this player's choice) pulls, and later steps (a Replay) are theirs to do
      if (e.who === 'another player') x.actor = yield* g.chooseTarget(x.pid, 'replayFor');
      // from a list: the player picks the pile (the Collection: they pick the card)
      if (Array.isArray(e.from)) {
        const me = g.players[x.pid], LABEL = { collection: 'One of my Collected cards', deck: 'A deck card', discards: 'A discard' };
        const opts = e.from.filter(f => f !== 'collection' || me.coll.length).map(f => ({ label: LABEL[f], value: f }));
        const src = yield* g.choose(x.pid, `${x.card.def.name}: pull from…`, opts, 'pullFrom');
        let t;
        if (src === 'collection') { [t] = yield* g.chooseCards(x.pid, me.coll, `${x.card.def.name}: choose a Collected card`, 1, 'strong'); me.coll.splice(me.coll.indexOf(t), 1); }
        else [t] = g.pull(1, src === 'discards' ? 'discard' : 'deck');
        if (!t) return;
        x.them = x.them.concat([t]);
        break;
      }
      x.them = x.them.concat(g.pull(count(x, e.n), e.from === 'discards' ? 'discard' : 'deck'));   // a second Pull adds to them
      if (!x.them.length) return;   // nothing to use: the chain ends here
      x.pulledFrom = e.from === 'discards' ? 'discard' : 'deck';   // a Pull shows no one; chain a Reveal to show them
      break;
    }
    case 'replay': {   // rebuild this Cob: from the hand, or from the cards a pull took (use: how many, or 'any')
      if (x.phase === 'trigger') {   // a Block's "when Destroyed … Replay": its Receive starts over (Game.resolveOutcome)
        x.replayed = 'receive'; yield* g.note({ k: 'replaysBlock', card: x.card.def.id, seat: x.pid }); break;
      }
      if (e.core === 'them') {   // a new Cob around the pulled card, with Modifiers from the hand if the player wants (Summoning)
        const [t] = x.them, cr = x.cr, me = g.players[x.pid];
        x.them = []; g.releasePulled([t]);
        g.discardCreation(cr);
        const nc = newCreation(t, cr.role, cr.owner);
        if (g.pong && g.pong.cr === cr) g.pong.cr = nc;
        if (g.block === cr) g.block = nc;
        if (me.hand.length) {
          const extra = yield* g.construct(x.pid, { purpose: 'modifiers', fixedCore: t, role: cr.role, allowHit: true });
          if (extra) { nc.str = extra.str; nc.enh = extra.enh; nc.boo = extra.boo; }
        }
        yield* g.note({ k: 'replaysAround', card: x.card.def.id, cob: g.cobOf(nc) });
        x.cr = x.replayed = yield* g.resolvePlay(nc, cr.owner);
        break;
      }
      const opts = {};
      if (e.from === 'them') { opts.pool = x.them; if (e.use === 'all') opts.mustAll = true; else if (e.use === 'any' || e.use == null) opts.min = 1; else opts.exact = Math.min(count(x, e.use), x.them.length); }
      const builder = x.actor != null ? x.actor : x.pid;
      if (builder !== x.pid) { opts.purpose = 'replayFor'; opts.forPlayer = x.pid; }
      if (x.phase === 'immediate') opts.purpose = 'block';
      x.cr = yield* g.replacement(x.cr, builder, opts, x.card.def.id);
      if (x.phase === 'immediate') g.block = x.cr;
      x.replayed = x.cr; x.them = [];
      break;
    }
    // what happens to the Puck: at the Immediate step these settle the Receive (immediateResult)
    case 'destroy': {
      if (x.phase === 'trigger' && e.what === 'the Collider') {   // a Cob being Destroyed takes the Collider with it
        x.outcome = 'both'; yield* g.note({ k: 'destroysCollider', card: x.card.def.id }, 'big'); break;
      }
      if (e.what === 'this Cob') { x.cr.destroyed = true; yield* g.note({ k: 'cobDestroyed', card: x.card.def.id, seat: x.cr.owner }, 'bad'); break; }
      if (x.phase !== 'immediate') throw new Error('Destroy works on the Puck at the Immediate step so far');
      x.outcome = { 'the Puck': 'pongDestroyed', both: 'both' }[e.what];
      if (!x.outcome) throw new Error(`Destroy can't name ${JSON.stringify(e.what)} yet`);
      break;
    }
    case 'redirect': case 'deflect': {
      if (x.phase !== 'immediate' && x.phase !== 'trigger') throw new Error(`${e.do} works at the Immediate step and in triggers so far`);
      x.outcome = e.do;
      if (e.to === 'the sender') { const P = g.pong; x.target = P && P.from !== x.pid ? P.from : null; }   // back where it came from (Perfect Echo)
      if (x.instead) yield* g.note({ k: e.do === 'redirect' ? 'insteadRedirect' : 'insteadDeflect', src: x.card.def.id });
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
      if (e.what === 'this card') {   // move this card into a slot of its Cob (or of: the Puck), from wherever it is now (its Cob or the discards)
        const c = x.card, onto = e.of === 'the Puck' ? thePuck(x) : x.cr;
        if (removeFromCreation(x.cr, c) === null) { const i = g.discard.indexOf(c); if (i < 0) break; g.discard.splice(i, 1); }
        onto[slot].push(c); x.it = c;
        if (onto !== x.cr) yield* g.note({ k: 'placesOn', card: c.def.id, slot, on: 'the Puck' });
        if (x.phase === 'play') yield* g.note({ k: 'addedAs', card: c.def.id, added: c.def.id, slot });
        break;
      }
      // the cards are taken first, then placed one by one (as at the table: lift them off the pile, then lay them).
      // From them: n of them (all, if n is left out) that carry the Elements named in `with`, if it is given
      let got;
      if (e.from === 'bank') {   // Banked cards Spent into this Cob (Fireball): the player picks them; too few, none
        const p = g.players[x.pid], n = count(x, e.n);
        if (p.bank.length < n) { yield* g.note({ k: 'spendShort', card: x.card.def.id }, 'sys'); break; }
        const cs = yield* g.chooseCards(x.pid, p.bank.map(b => b.core), `${x.card.def.name}: choose ${n} Banked cards to Spend as ${slot === 'boo' ? 'Boosts' : 'Modifiers'}`, n, 'weak');
        for (const t of cs) { const j = p.bank.findIndex(b => b.core === t); if (j >= 0) p.bank.splice(j, 1); if (slot === 'boo') t.faceDown = true; x.cr[slot].push(t); x.it = t; }
        g.stats.withdrawn = (g.stats.withdrawn || 0) + cs.length;
        yield* g.note({ k: 'spend', card: x.card.def.id, seat: x.pid, n: cs.length }, 'info');
        break;
      }
      if (e.from === 'the Collider' && e.what === 'all cards') {   // the whole facing Cob joins this one (Spark): it is gone
        const src = x.cr === g.block ? g.pong && g.pong.cr : g.block;
        const cs = src ? cardsOf(src) : [];   // a Block that lost its Core still has its cards
        if (!cs.length) break;
        for (const t of cs) { if (slot === 'boo') t.faceDown = true; x.cr[slot].push(t); }
        if (src === g.block) g.block = null; else g.pong.cr = null;
        yield* g.note({ k: 'takesCob', card: x.card.def.id, n: cs.length, slot });
        break;
      }
      if (e.from === 'the Puck') {   // a Block's Immediate: the Puck's Core, or its showing cards with the Elements
        const P = thePuck(x);
        got = e.what === 'the Core' ? (P.core ? [P.core] : []) : showingWith(P, e.with);
        if (!got.length) break;
        takenFromPuck(x, P, got);
        for (const t of got) { if (slot === 'boo') t.faceDown = true; x.cr[slot].push(t); x.it = t; }
        yield* g.note({ k: 'takesFromPuck', card: x.card.def.id, cards: got.map(c => c.def.id), slot, core: x.outcome === 'pongDestroyed' }, x.outcome ? 'big' : undefined);
        break;
      }
      if (e.from === 'them') { const ok = withEls(x.them, e.with), take = e.n == null ? ok : ok.slice(0, count(x, e.n)); x.them = x.them.filter(c => !take.includes(c)); got = take; }
      else got = g.pull(count(x, e.n), e.from === 'discards' ? 'discard' : 'deck');
      for (const t of got) {
        const s = slot || (yield* g.placement(x.pid, t, x.cr));
        if (s === 'boo') t.faceDown = true;
        if (x.phase !== 'play') x.arrived = true;   // after the Play step: its Play happens once the chain is done (arrivals)
        x.cr[s].push(t); g.releasePulled([t]); x.it = t;
        if (x.phase === 'play') yield* g.note({ k: 'addedAs', card: x.card.def.id, added: s === 'boo' ? null : t.def.id, slot: s });   // a Boost is face down: no name
      }
      if (x.phase === 'trigger' && got.length) yield* g.note({ k: 'placesFrom', card: x.card.def.id, place: slot === 'boo' ? 'boo' : slot || 'str', n: got.length, from: e.from === 'deck' ? 'deck' : 'discard' });
      if (x.phase === 'incoming' && got.length) yield* g.note({ k: 'puckAdded', card: x.card.def.id, place: slot === 'boo' ? 'boo' : 'str', from: e.from === 'deck' ? 'deck' : 'discard', n: got.length });
      break;
    }
    case 'replace': {
      // what: a named card, or 'any card' (the player picks one in this Cob, after the card it is Replaced with)
      const any = e.what === 'any card';
      let [old] = any ? cardsOf(x.cr) : cardsNamed(x, e.what || 'this card');
      if (!old) break;
      let t;
      if (e.from !== 'them') t = takeOne(g, e.from);
      else if (e.pick === 'choose') [t] = yield* g.chooseCards(x.pid, x.them, any ? `${x.card.def.name}: choose the card to put into the Cob` : `${x.card.def.name}: choose a card to Replace ${old.def.name}`, 1, 'strong');
      else t = x.them[0];
      if (!t) break;
      if (any) [old] = yield* g.chooseCards(x.pid, cardsOf(x.cr), `${x.card.def.name}: which card should ${t.def.name} Replace?`, 1, 'weakInCreation');
      if (x.them.includes(t)) x.them.splice(x.them.indexOf(t), 1);
      g.releasePulled([t]);
      replaceCard(x.cr, old, t); g.toDiscard([old]); x.it = t;
      if (old === x.card) x.replacedSelf = true;
      if (x.phase === 'play') yield* g.note({ k: 'replacedBy', card: old.def.id, by: t.def.id });
      else { x.arrived = true; yield* g.note({ k: 'puckCoreReplaced', card: x.card.def.id, old: old.def.id, by: t.def.id }); }
      break;
    }
    // a card out of a Cob to the discards: this card, another Modifier (the player picks), all Modifiers, or the
    // Strengthens (with: only those carrying the Elements). Taking a Cob's Core Destroys it.
    case 'remove': {
      let cs;
      if (e.from === 'the Puck') {   // a Block's Immediate: the Puck's showing cards with the Elements (its Core too)
        const P = thePuck(x), all = showingWith(P, e.with), core = all.includes(P.core), gone = all.filter(c => c !== P.core);
        x.removed = all;
        if (!all.length) break;
        for (const c of gone) removeFromCreation(P, c);
        g.toDiscard(gone);
        if (core) { x.outcome = 'pongDestroyed'; yield* g.note({ k: 'removesCore', card: x.card.def.id, cards: [P.core, ...gone].map(c => c.def.id) }, 'big'); }
        else yield* g.note({ k: 'removes', card: x.card.def.id, cards: gone.map(c => c.def.id) });
        break;
      }
      if (e.what === 'this card') cs = [x.card];
      else if (e.what === 'a Boost') cs = x.cr.boo.slice(0, 1);
      else if (e.what === 'another Modifier') {
        const mods = modifiersOf(x.cr).filter(c => c !== x.card);
        cs = mods.length ? yield* g.chooseCards(x.pid, mods, `${x.card.def.name}: Remove which Modifier?`, 1, 'weak') : [];
      } else if (e.what === 'all Modifiers') cs = modifiersOf(x.cr);
      else if (e.what === 'Strengthens') cs = withEls(x.cr.str, e.with);
      else throw new Error(`Remove can't name ${JSON.stringify(e.what)} yet`);
      x.removed = cs;
      if (!cs.length) break;   // nothing Removed: the chain goes on (its counts are 0)
      let core = false;
      for (const c of cs) { if (removeFromCreation(x.cr, c) === 'core') core = true; g.toDiscard([c]); x.it = c; }
      const shown = cs.map(c => c.faceDown ? null : c.def.id);   // a face-down card stays unnamed
      if (core) { x.cr.destroyed = true; yield* g.note({ k: 'cobRemovesCore', card: x.card.def.id, cards: shown }, 'bad'); return; }
      yield* g.note({ k: 'cobRemoves', card: x.card.def.id, cards: shown });
      break;
    }
    // cards from hands to the discards; who: 'others' (every other player, each choosing their own)
    case 'discard': {
      const seats = e.who === 'others' ? g.other(x.pid) : [x.pid];
      for (const o of seats) {
        const h = g.players[o].hand;
        if (!h.length) continue;
        const cs = yield* g.chooseCards(o, h, `${x.card.def.name}: discard ${count(x, e.n) === 1 ? 'a card' : count(x, e.n) + ' cards'}`, Math.min(count(x, e.n), h.length), 'weak');
        for (const c of cs) h.splice(h.indexOf(c), 1);
        g.toDiscard(cs);
        yield* g.note({ k: 'discards', card: x.card.def.id, seat: o, cards: cs.map(c => c.def.id) });
      }
      break;
    }
    // a card to its player's Bank (Bank games): from the hand (they pick it, face up or down), from them (they pick
    // one), or a Modifier of the Puck (a Block's Immediate). this card at WD ("When Destroyed, Bank this card instead")
    // is read where Destroyed Cobs go to the discards (bankMarkSaves), not run here.
    case 'bank': {
      if (e.from === 'hand') { if (BANK_ON) yield* g.bankDeposit(x.pid, x.card.def.name, 'bank', { card: x.card.def.id }); break; }
      if (bankRoom(g, x.pid) <= 0) break;
      if (e.from === 'them') {
        if (!x.them.length) break;
        const [t] = yield* g.chooseCards(x.pid, x.them, `${x.card.def.name}: choose a card to Bank`, 1, 'strong');
        x.them.splice(x.them.indexOf(t), 1); g.releasePulled([t]); bankPut(g, x.pid, t); x.it = t;
        yield* g.note({ k: 'hoard', card: x.card.def.id, seat: x.pid, hoarded: t.def.id }, 'info');
        break;
      }
      if (e.from === 'the Puck' && e.what === 'a Modifier') {
        const P = thePuck(x), mods = modifiersOf(P);
        if (!mods.length) break;
        const [t] = yield* g.chooseCards(x.pid, mods, `${x.card.def.name}: choose a Modifier of the Puck to Bank`, 1, 'strong');
        removeFromCreation(P, t); bankPut(g, x.pid, t); x.it = t;
        yield* g.note({ k: 'lift', card: x.card.def.id, seat: x.pid, lifted: t.def.id }, 'info');
        break;
      }
      throw new Error(`Bank can't take ${JSON.stringify(e.what || e.from)} yet`);
    }
    // steps of this Receive are skipped (Time Skip; Silence: no React, so the Receiver Takes the Hit)
    case 'skip': {
      if (x.phase !== 'incoming' && x.phase !== 'immediate') throw new Error('Skip works on a Receive\'s steps so far');
      const f = g.flags; f.skips = f.skips || new Set();
      const steps = stepNumbers(e.steps);
      for (const n of steps) f.skips.add(n);
      yield* g.note({ k: 'timeSkipWill', card: x.card.def.id, steps });
      break;
    }
    // the Receiver Cobbles their Block from n random cards of their hand (Lightning Bolt)
    case 'cobble': {
      if (x.phase !== 'incoming' || e.who !== 'the Receiver' || e.pick !== 'random') throw new Error('Cobble works as the Receiver, at random, from an Incoming Puck so far');
      g.flags.randomBlock = count(x, e.n);
      break;
    }
    // a card to its player's Collection: this card, out of its Cob
    case 'collect': {
      const cs = cardsNamed(x, e.what || 'this card');
      for (const c of cs) { removeFromCreation(x.cr, c); g.players[x.pid].coll.push(c); x.it = c; yield* g.note({ k: 'collects', card: c.def.id, seat: x.pid }, 'big'); }
      break;
    }
    default: throw new Error(`unknown verb: ${e.do}`);
  }
  for (const step of e.then || []) yield* runVerb(x, step);
}
// a card taken out of a Cob leaves no gap
function compact(cr) { for (const s of ['str', 'enh', 'boo']) cr[s] = cr[s].filter(Boolean); }
