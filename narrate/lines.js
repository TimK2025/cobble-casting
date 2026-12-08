// ── The play-by-play in words ──
// The engine logs events as data ({ k: kind, …seats, card ids, numbers }; see Game.say in engine/game.js). This file
// is the one place that puts them into English sentences, for the table's log and Now line, the voice front ends and
// the sims. A different wording (an in-world caller, another language) is another file like this one: the engine
// does not change.
import { AMBIGUOUS_NAMES, DEFS, isBlind } from '../engine/power.js';
import { EL_NAME_E, PERSONAS } from '../engine/personas.js';
import { ARENA_SEAT } from '../engine/bank.js';
import { SLOT_NAME } from '../engine/game.js';

// a card's name from its id (a few events carry a plain name, which reads as itself)
export const cardName = id => (id != null && DEFS[id] ? DEFS[id].name : id);
const names = ids => ids.map(cardName).join(', ');
const s = (n, one = '', many = 's') => (n === 1 ? one : many);

export const OUTCOME_LABEL = {
  pongDestroyed: 'Puck is Destroyed', redirect: 'Puck is Redirected', deflect: 'Puck is Deflected',
  blockDestroyed: 'Block is Destroyed', both: 'Both Cobs are Destroyed', unblockable: 'Puck is Unblockable',
};
const WHY_WORDS = {
  blockSelf: 'the Block destroyed itself', puckGone: 'the Puck was destroyed', unblockable: 'the Puck is Unblockable',
  collideBoth: 'they Collide', collide: 'Collide', coreStolen: 'its Core was stolen', replacementSelf: 'the Replacement destroyed itself',
};

// a Cob in words: Core [Str: a, b · Enh: c · 2 Boosts]
function cobWords(core, str, enh, boo) {
  if (core === undefined) return '—';
  const parts = [];
  if (str.length) parts.push('Str: ' + str.join(', '));
  if (enh.length) parts.push('Enh: ' + enh.join(', '));
  if (boo) parts.push(boo + ' Boost' + (boo > 1 ? 's' : ''));
  return parts.length ? `${core} [${parts.join(' · ')}]` : core;
}
// a Cob on the table (the engine's own object)
export function describeCreation(cr) {
  if (!cr || !cr.core) return '—';
  const nm = c => (c.faceDown ? '(face-down)' : c.def.name);
  return cobWords(nm(cr.core), cr.str.map(nm), cr.enh.map(nm), cr.boo.length);
}
// a Cob as an event records it (Game.cobOf: ids, null for face-down)
function cobText(cob) {
  if (!cob) return '—';
  const nm = id => (id == null ? '(face-down)' : cardName(id));
  return cobWords(nm(cob.core), cob.str.map(nm), cob.enh.map(nm), cob.boo);
}
// a Banked card: by the table's view (viewer sees their own blind cards) …
export function bankCobName(cob, viewer) { return cob && cob.core ? (isBlind(cob) && viewer !== cob.owner ? 'face-down card' : cob.core.def.name + (isBlind(cob) ? ' (blind)' : '')) : '—'; }
export const bankOwnerName = (g, pid) => (pid === ARENA_SEAT ? 'the Arena' : g.pname(pid));
// … and as an event records it (bankCobOf)
const bankCobText = b => (!b || b.none ? '—' : b.blind ? 'face-down card' : cardName(b.card));
const aimText = (g, a) => (a.bank != null ? `${a.bank === 'arena' ? 'the Arena' : g.pname(a.seat) + "'s"} Banked ${bankCobText(a.cob)}` : g.pname(a.seat));
// why a Rally result happened, in words: a card's name, '5 vs 8' (Block vs Puck Total Power) or a reason
export const whyText = w => (w == null ? '' : typeof w === 'string' ? w : w.code ? WHY_WORDS[w.code] : w.card != null ? cardName(w.card) : `${w.bp} vs ${w.pp}`);
const depositWho = src => (src.persona ? PERSONAS[src.persona].name : src.card ? cardName(src.card) : src.kit ? 'Purse' : src.round === 'start' ? 'Start of the game' : 'End of the Rally');
const persona = id => PERSONAS[id].name;
const STEP = { 2: '②', 4: '④', 5: '⑤', 6: '⑥' };
const stepList = st => (st.length === 1 ? STEP[st[0]] : st.slice(0, -1).map(n => STEP[n]).join(', ') + ' and ' + STEP[st[st.length - 1]]);

function collideText(e) {
  const nm = cardName(e.card), puck = e.side === 'pong';
  const other = puck ? 'Block' : 'Puck', own = puck ? 'Puck' : 'Block';
  switch (e.act) {
    case 'immune': return `${nm} can't Destroy: the ${other} is Immune to Destroys`;
    case 'destroys': return `${nm} destroys the ${other}`;
    case 'destroyed': return `${nm}: the ${own} is destroyed`;
    case 'self': return `${nm}: the ${own} destroys itself`;
    case 'bond': return `${e.card == null ? "Destiny's Bond" : nm}: Destroyed by the Collider, so it Destroys the ${other} too`;
  }
}

// one event in words
export function eventText(g, e) {
  const P = g.pname.bind(g), N = cardName;
  switch (e.k) {
    case 'investor': return `${persona(e.persona)} (${P(e.seat)}): the Bank holds ${e.n} — ${e.got ? 'Draws 1' : 'nothing left to Draw'}.`;
    case 'myPlace': return `${persona(e.persona)} (${P(e.seat)}): ${e.el ? `the Cob has ${EL_NAME_E(e.el)}, so ` : ''}${e.place === 'boo' ? 'a Boost is' : N(e.card) + ' is'} Placed from the deck${e.place === 'str' ? ' as a Strengthen' : ''}.`;
    case 'myReplace': return `${persona(e.persona)} (${P(e.seat)}): Discards ${names(e.cards)}${e.got ? `, then Draws ${e.cards.length}` : ' — nothing left to Draw'}.`;
    case 'calida': return `${persona(e.persona)} (${P(e.seat)}): the Puck has Fire, so a Boost is Placed on it from the deck.`;
    case 'lecta': return `${persona(e.persona)} (${P(e.seat)}): Discards ${N(e.card)}${e.got ? ', then Draws a card' : ' — nothing left to Draw'}.`;
    case 'reshuffle': return 'The deck ran out — the discards are shuffled into a new deck.';
    case 'skeletonSaved': return `${N(e.card)} is Destroyed — and Banked instead.`;
    case 'signet': return `Signet glove: ${P(e.seat)} Cobbles with Banked ${N(e.card)} as the Core — the glove flips face down.`;
    case 'withdraw': return `${P(e.seat)} adds from the Bank: ${e.cards.map(c => (c == null ? 'a face-down card' : N(c))).join(', ')}.`;
    case 'blindRevealed': return `Revealed from a blind Bank: ${names(e.cards)}.`;
    case 'modDraw': return `${P(e.seat)} draws 1 for a modified Cob.`;
    case 'selfDestroyed': return `${cobText(e.cob)} destroys itself.`;
    case 'replaceFromDeck': return `${P(e.seat)} has no cards, so the top deck card (${N(e.card)}) is the Replacement.`;
    case 'playedFaceDown': return `${N(e.card)} has no ${e.el}, so it is played face-down.`;
    case 'replacement': return `${N(e.src)} → Replacement: ${cobText(e.cob)}`;
    case 'spendShort': return `${N(e.card)}: not enough Banked cards to Spend.`;
    case 'spend': return `${N(e.card)}: ${P(e.seat)} Spends ${e.n} Banked cards as Boosts.`;
    case 'animate': return `${N(e.card)}: ${N(e.core)} from the deck becomes the Core; ${N(e.card)} becomes a Strengthen.`;
    case 'potionCore': return `Potion: Placed ${e.n} cards, then discarded itself — it was the Core, so the Cob is destroyed.`;
    case 'potion': return `Potion: Placed ${names(e.cards)}, then discarded itself.`;
    case 'raiseDead': return `Raise Dead: ${N(e.card)} rises as the Core; Raise Dead becomes an Enhance.`;
    case 'replacedBy': return `${N(e.card)} is Replaced by ${N(e.by)}.`;
    case 'addedAs': return `${N(e.card)}: ${N(e.added)} added as ${SLOT_NAME[e.slot]}.`;
    case 'reveals': return `${N(e.card)} reveals ${e.cards.map(N).join(', ') || 'nothing'}.`;
    case 'effectDraw': return `${N(e.card)}: ${P(e.seat)} draws ${e.n} card${s(e.n)}.`;
    case 'drawReplace': return `${N(e.card)}: ${P(e.seat)} draws ${e.n} card${s(e.n)}, then plays a Replacement.`;
    case 'pulls': return `${N(e.card)}: pulls ${e.cards.length} ${e.from === 'discard' ? 'discards' : 'deck cards'} (${names(e.cards)}).`;
    case 'kraken': return `Kraken: ${P(e.seat)} discards ${N(e.card)}.`;
    case 'mending': return `Mending: ${N(e.card)} is Replaced by ${N(e.by)}.`;
    case 'swap': return `${N(e.card)}: the Puck and Block swap places!`;
    case 'modsToBoosts': return `${N(e.card)}: ${e.n} Modifier${e.n > 1 ? 's' : ''} become${e.n > 1 ? '' : 's'} ${e.boo} Boosts.`;
    case 'scroll': return `Scroll: ${N(e.card)} is Replaced by ${N(e.by)}; the other card becomes a Boost.`;
    case 'familiar': return `Summon Familiar: ${N(e.card)} becomes the Core; Summon Familiar becomes an Enhance.`;
    case 'summonUndead': return `Summon Undead reveals ${names(e.cards)}` + (e.rise.length ? ` — ${names(e.rise)} rise${e.rise.length > 1 ? '' : 's'} as Strengthen${e.rise.length > 1 ? 's' : ''}.` : ' — none have Life.');
    case 'summoning': return `Summoning: ${cobText(e.cob)}`;
    case 'swordFails': return 'The Sword has no Earth Strengthen — destroyed!';
    case 'sword': return `The Sword is drawn from the stone (${e.n} Earth Strengthen removed).`;
    case 'chest': return `${P(e.seat)} Collects the Treasure Chest mid-Rally!`;
    case 'lich': return `Lich: discards ${N(e.card)} and raises ${e.n} discard${s(e.n)} as Modifiers.`;
    case 'wish': return `Wish: ${P(e.seat)} must build ${P(e.for)}'s Replacement from ${e.n} deck cards.`;
    case 'wishCob': return `Wish → ${cobText(e.cob)}`;
    case 'newGame': return `New game · ${e.n} players · ${e.deck}-card deck · seed ${e.seed}`;
    case 'firstServer': return `${P(e.seat)} Serves first and takes an extra card.`;
    case 'firstDraw': return 'First player draw: ' + e.cards.map(d => `${P(d.seat)} ${N(d.card)} (${d.base})`).join(', ');
    case 'firstDrawCollected': return `${P(e.seat)} has the lowest card, Collects ${N(e.card)}${e.drew ? ', draws 1' : ''}, and Serves first.`;
    case 'firstDrawCollectOne': return `${P(e.seat)} has the ${e.high ? 'highest' : 'lowest'} card, takes ${N(e.card)}${e.drew ? ' and a card from the deck' : ''} into hand, Collects one, and Serves first.`;
    case 'firstDrawPaid': return `${P(e.seat)} has the lowest card and Serves first, taking ${e.cards.length ? e.cards.map(c => (c == null ? 'a card from the deck' : N(c))).join(' and ') : 'no extra card'}.`;
    case 'firstDrawWon': return `${P(e.seat)} has the ${e.high ? 'highest' : 'lowest'} card, takes ${N(e.card)} into hand, and Serves first.`;
    case 'rally': return `Rally ${e.n}`;
    case 'noWin': return 'This Rally cannot end — No-Win Rally.';
    case 'abandoned': return 'No cards left anywhere — the Rally is abandoned.';
    case 'serveTop': return `${P(e.seat)} has no cards and Serves the top deck card.`;
    case 'cobblePuck': return `${P(e.seat)} Cobbles ${cobText(e.cob)} as the Puck.`;
    case 'puckSelfDestroyed': return `The Puck destroyed itself — ${P(e.seat)} must Cobble again.`;
    case 'serve': return `${P(e.seat)} Serves at ${aimText(g, e.aim)} (Puck Total Power ${e.power}).`;
    case 'samePuck': return `${P(e.seat)} receives the same Puck again with nothing changed — Automatic No-Win Rally.`;
    case 'autoHit': return `${P(e.seat)} has no cards — Automatic Hit.`;
    case 'puckGone': return `The Puck is gone before ${P(e.seat)} could React — ${P(e.seat)} draws and Serves.`;
    case 'timeSkip': return `Time Skip: Step ${stepList(e.steps)} is skipped.`;
    case 'timeSkipWill': return `Time Skip: Steps ${stepList(e.steps)} will be skipped.`;
    case 'silence': return `Silence: ${P(e.seat)} cannot React.`;
    case 'lightning': return `Lightning Bolt: ${P(e.seat)} must Block with a random card — ${N(e.card)}.`;
    case 'cantBlock': return `${P(e.seat)} can't Cobble a ${e.n}-card Block — Take the Hit.`;
    case 'choosesHit': return `${P(e.seat)} chooses to Take the Hit.`;
    case 'cobbleBlock': return `${P(e.seat)} Blocks with ${cobText(e.cob)}.`;
    case 'pvp': return `Power vs. Power: Puck ${e.pp} vs ${e.banked ? 'Banked card' : 'Block'} ${e.bp} Total Power.`;
    case 'puckCoreReplaced': return `${N(e.card)}: the Puck's Core ${N(e.old)} is Replaced by ${N(e.by)} from the deck.`;
    case 'puckAdded': return `${N(e.card)}: the Puck is ${e.place === 'boo' ? 'Boosted' : 'Strengthened'} from the ${e.from === 'deck' ? 'deck' : 'discards'} (${e.n}).`;
    case 'modsDiscarded': return `${N(e.card)}: Modifiers discarded; now ${cobText(e.cob)}.`;
    case 'boggart': return `Boggart: ${P(e.seat)} pulls ${e.n} discards to build a Replacement Puck.`;
    case 'snowball': return `Snowball: Boosts doubled (${e.from} → ${e.to}).`;
    case 'lift': return `${N(e.card)}: ${P(e.seat)} lifts ${N(e.lifted)} off the Puck into their Bank.`;
    case 'charm': return `Charm: the Puck's Core (${N(e.card)}) is Placed as a Strengthen of ${P(e.seat)}'s Block — the Puck is destroyed.`;
    case 'energyDrain': return `Energy Drain: ${P(e.seat)} draws ${e.n}, destroys the Puck, then Replays this Block.`;
    case 'removesCore': return `${N(e.card)}: Removes ${names(e.cards)} from the Puck — the Core is gone, so the Puck is Destroyed.`;
    case 'removes': return `${N(e.card)}: Removes ${names(e.cards)} from the Puck.`;
    case 'wisp': return "Will-o'-the-Wisp joins the Puck as an Enhance.";
    case 'gemOfLife': return `Gem of Life Stealing: takes ${names(e.cards)} from the Puck as Boosts.`;
    case 'staff': return `Staff of the Arcane: ${P(e.seat)} draws ${e.n}, then plays a Replacement Block.`;
    case 'phoenix': return `${e.src == null ? 'phoenix' : N(e.src)} rises — Boosted with ${e.card == null ? 'nothing' : N(e.card)} from the discards and Deflected instead!`;
    case 'insteadRedirect': return `${e.src == null ? 'shield' : N(e.src)}: Redirected instead.`;
    case 'insteadDeflect': return `${e.src == null ? 'fog' : N(e.src)}: Deflected instead.`;
    case 'deathWard': return `Death Ward: a Boost is spent, ${P(e.seat)} draws Death Ward back into hand and Replays the Block.`;
    case 'eternalFlame': return 'Eternal Flame: a Boost is spent, and the Puck is destroyed too.';
    case 'bond': return `${e.src == null ? 'bond' : N(e.src)}: Destroyed by the Collider, so it Destroys the ${e.side === 'block' ? 'Puck' : 'Block'} too.`;
    case 'outcome': { const w = whyText(e.why); return `${OUTCOME_LABEL[e.o]}${w ? ' (' + w + ')' : ''}.`; }
    case 'onDestroyAdd': return `${N(e.card)}: On Destroying the Puck — ${e.place === 'str' ? 'Strengthens' : 'Boosts'} ${e.n} from the ${e.from === 'deck' ? 'deck' : 'discards'}.`;
    case 'rollover': return `${P(e.seat)}'s Block becomes the new Puck, sent at ${aimText(g, e.aim)}.`;
    case 'momentumChoose': return `${P(e.seat)} adds ${N(e.card)} to the Puck as ${e.slot === 'boo' ? 'a Boost' : 'a' + (e.slot === 'enh' ? 'n ' : ' ') + SLOT_NAME[e.slot]}.`;
    case 'momentum': return 'The Puck picks up speed: the top deck card joins it as a Boost.';
    case 'flies': return `The Puck flies to ${aimText(g, e.aim)}.`;
    case 'hydra': return `${N(e.src)} grows — Boosted with a deck card.`;
    case 'phoenixFeeds': return 'Phoenix feeds — Boosted with a discard.';
    case 'spark': return `Spark catches — the Block's ${e.n} card${e.n > 1 ? 's' : ''} become Boosts.`;
    case 'bankRun': return `Run on the Bank: ${P(e.seat)} Takes the Hit and Spends their whole Bank (${e.n}).`;
    case 'hit': return `${P(e.seat)} Takes the Hit (Puck Total Power ${e.power}). The Rally is over!`;
    case 'hitZero': return `${P(e.seat)} Takes the Hit — but the Puck has 0 Power, so the Rally continues with ${P(e.seat)} Serving.`;
    case 'collect': return `${P(e.seat)} Collects a card${e.card != null ? ' (' + N(e.card) + ', ' + e.base + ')' : ''}.`;
    case 'gameEnds': return e.why === 'starved' ? 'The cards have run out, so the game ends.' : String(e.why);
    case 'rallyOnly': return "That's the Rally.";
    case 'gameOver': return 'Game over! ' + e.scores.map(x => `${P(x.seat)} ${x.score}`).join(' · ');
    case 'winners': return `${e.seats.map(P).join(' & ')} win${e.seats.length > 1 ? '' : 's'}!`;
    case 'deposit': return `${depositWho(e.src)}: ${P(e.seat)} Banks ${e.card == null ? 'a card face down' : N(e.card)}.`;
    case 'arenaBanks': return `The Arena Banks ${names(e.cards)}.`;
    case 'bankDraw': return `${N(e.card)} (${P(e.seat)}'s Bank) · On Rally Start: ${e.got ? 'Draws 1' : 'nothing left to Draw'}.`;
    case 'hoard': return `${N(e.card)} (${P(e.seat)}'s Bank) hoards ${N(e.hoarded)}.`;
    case 'bankShot': return `Bank shot! The Puck hits ${e.owner === 'arena' ? "the Arena's" : P(e.owner) + "'s"} Banked ${bankCobText(e.cob)}.`;
    case 'revealed': return `It's revealed: ${N(e.card)}.`;
    case 'revealDestroy': return `${N(e.card)} · When Revealed: Destroys the Puck!`;
    case 'collide': { const t = collideText(e); return e.banked ? t.replace(/the Block/g, 'the Banked card') : t; }
    case 'bankedDestroyed': return `${e.owner === 'arena' ? "The Arena's" : P(e.owner) + "'s"} Banked ${bankCobText(e.cob)} is Destroyed — Spent to the discard.`;
    case 'bankStops': return `The Bank stops the Puck — ${P(e.seat)} draws and Serves.`;
    case 'carom': return `${persona(e.persona)} (${P(e.seat)}) plays the carom.`;
    case 'bankDeflect': return `The Puck is Deflected off the Bank to ${P(e.seat)}.`;
    case 'engineError': return `Engine error: ${e.message} — please copy the log and send it over.`;
  }
  return `[${e.k}]`;   // an event this file doesn't word yet
}

// why the engine refused an answer (rejected.why, or preview's why), in words
export function refusalText(g, req, why) {
  return {
    'not-a-choice': 'That isn\'t one of the choices.', 'wrong-count': `Choose ${req.count} card${req.count > 1 ? 's' : ''}.`,
    'no-take-hit': 'You can\'t Take the Hit here: Cobble a Cob.', 'card-twice': 'A card can only be used once.',
    'exact-count': `Use exactly ${req.exact} cards.`, 'use-all': 'Use every card.', 'banked-core': 'A Banked card can\'t be the Core.',
    'needs-two-hand-cards': 'Banked cards join only once the Cob has two cards from your hand.',
    'too-few-cards': `A Cob needs at least ${g.opts.minCob} cards — add a Strengthen, Enhance or Boost.`,
    'too-many-modifiers': 'That Cob has too many Modifiers.', 'only-boosts': 'Blizzard can only take Boosts.',
  }[why] || 'That answer isn\'t allowed here.';
}

// the Effects still to come that could change a forecast (preview's couldChange), in words
const WHEN_WORDS = { play: 'Play Effect', incoming: 'Incoming Effect', immediate: 'Immediate Effect', onCobble: 'On Cobble', destroyed: 'Effect if the Block is Destroyed' };
export function couldChangeText(list) {
  const xs = list.map(x => `${x.persona ? persona(x.persona) : cardName(x.card)}'s ${WHEN_WORDS[x.when]}`);
  return xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
}

// a forecast (game.preview) in words, for voice: "Total Power 7, Fire and Life. As a Block: Puck is Redirected (Block 7 vs Puck 9)."
export function previewText(g, req, pv) {
  if (!pv) return '';
  const out = [];
  if (pv.power != null) out.push(`Total Power ${pv.power}${pv.elements.length ? ', ' + pv.elements.map(EL_NAME_E).join(', ') : ''}${pv.unblockable ? ', Unblockable' : ''}.`);
  if (pv.outcome) out.push(`Forecast: ${OUTCOME_LABEL[pv.outcome]} (Block ${pv.power} vs Puck ${pv.puck.power}${pv.puck.unblockable ? ', the Puck is Unblockable' : ''}).`);
  else if (pv.puck) out.push(`The incoming Puck has Total Power ${pv.puck.power}${pv.puck.unblockable ? ' and is Unblockable' : ''}.`);
  if (pv.couldChange && pv.couldChange.length) out.push(`Could change this: ${couldChangeText(pv.couldChange)}.`);
  if (pv.selfDestroys) out.push('This Cob would destroy itself.');
  if (pv.why && pv.why !== 'hit') out.push(refusalText(g, req, pv.why));
  return out.join(' ');
}

// the card ids an event names (for card links on the table)
function eventCards(e) {
  const out = [];
  const add = v => { if (v == null) return; if (Array.isArray(v)) v.forEach(add); else if (typeof v === 'string') { if (DEFS[v]) out.push(v); } else if (typeof v === 'object') Object.values(v).forEach(add); };
  for (const [key, v] of Object.entries(e)) if (key !== 'k') add(v);
  return out;
}

const TEXT = new WeakMap(), REFS = new WeakMap();
// a log entry's sentence
export function lineText(g, l) {
  if (typeof l === 'string') return l;
  if (l.text != null) return l.text;
  let t = TEXT.get(l);
  if (t === undefined) { t = eventText(g, l.ev); TEXT.set(l, t); }
  return t;
}
// which card each shared name in the sentence means ({ name: id } or null), e.g. which of the three Cleansings
export function lineRefs(g, l) {
  if (!l || typeof l !== 'object' || !l.ev) return (l && l.refs) || null;
  if (REFS.has(l)) return REFS.get(l);
  let refs = null;
  for (const id of eventCards(l.ev)) { const nm = DEFS[id].name; if (AMBIGUOUS_NAMES.includes(nm)) (refs = refs || {})[nm] = refs[nm] || id; }
  REFS.set(l, refs);
  return refs;
}
