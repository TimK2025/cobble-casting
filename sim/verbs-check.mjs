// Checks Effects rewritten in the verb vocabulary (engine/verbs.js) against the kinds they replace: the same games are
// played with each card's Effects as the sets hold them and as rewritten, and must match move by move.
// usage: node sim/verbs-check.mjs [games per setup]
import { Game } from '../engine/game.js';
import { AI } from '../ai/basic.js';
import { EFFECTS } from '../cards/index.js';
import { lineText } from '../narrate/lines.js';
import { numberOf } from '../engine/numbers.js';

// Numbers (FORMAT.md): Energy Drain's count is the Puck's Total Power ÷ 3, rounded down, at most the cards in this Cob
const R = { puckTotalPower: 11, cardsInThisCob: 2, boosts: 3 };
const NUMBER_CASES = [[7, 7], [{ of: 'boosts' }, 3], [{ of: 'puckTotalPower', div: 3, round: 'down' }, 3],
  [{ of: 'puckTotalPower', div: 3, round: 'down', max: { of: 'cardsInThisCob' } }, 2], [{ of: 'puckTotalPower', div: 3, round: 'up' }, 4],
  [{ of: 'boosts', mul: 2, min: 8 }, 8]];
for (const [spec, want] of NUMBER_CASES) { const got = numberOf(spec, k => R[k]); if (got !== want) { console.error(`Number ${JSON.stringify(spec)} = ${got}, expected ${want}`); process.exit(1); } }

const N = Number(process.argv[2] || 30);
const PILE = { deck: 'deck', discard: 'discards' }, SLOT = { str: 'strengthen', enh: 'enhance', boo: 'boost' };
// the rewrites under test: kind → its verb form
const REWRITE = {
  replaceSelfDeck: e => ({ do: 'replace', what: 'this card', from: 'deck' }),
  modifyFrom: e => ({ do: 'place', from: PILE[e.from], n: e.n, ...(e.place === 'any' ? {} : { to: SLOT[e.place] }) }),
  inModify: e => ({ do: 'place', from: PILE[e.from], n: e.n, to: SLOT[e.place] }),
  inReplaceCore: e => ({ do: 'replace', what: 'the Core', from: 'deck' }),
  pullReplaceCard: e => ({ do: 'pull', from: PILE[e.from], n: e.n, then: [{ do: 'replace', what: 'this card', from: 'them', pick: 'choose' }] }),
  drawReplace: e => ({ do: 'draw', from: 'deck', n: { of: 'cardsInThisCob', mul: e.perCard }, then: [{ do: 'replay' }] }),
  staff: e => ({ do: 'draw', from: 'deck', n: { of: 'cardsInThisCob' }, then: [{ do: 'replay' }] }),
  energyDrain: e => ({ do: 'draw', from: 'deck', n: { of: 'puckTotalPower', div: 3, round: 'down', max: { of: 'cardsInThisCob' } }, then: [{ do: 'destroy', what: 'the Puck' }, { do: 'replay' }] }),
  redirect: e => ({ do: 'redirect' }),
  deflect: e => ({ do: 'deflect' }),
  destroyPong: e => ({ do: 'destroy', what: 'the Puck' }),
  polymorph: e => ({ do: 'destroy', what: 'both' }),
  commandRedirect: e => ({ do: 'redirect', ifPuck: { has: ['mind'] } }),
  cerberus: e => ({ do: 'destroy', what: 'the Puck', ifPuck: { missing: ['darkness', 'life'] } }),
  fogDeflect: e => ({ do: 'deflect', if: { boosted: true } }),
  wallDeflect: e => ({ do: 'deflect', if: { withAll: ['earth', 'air', 'fire', 'water'] } }),
  kraken: e => ({ do: 'discard', who: 'others', n: 1 }),
  treasure: e => ({ do: 'collect', what: 'this card', if: { core: false } }),
  lich: e => ({ do: 'remove', what: 'another Modifier', if: { modified: true }, then: [{ do: 'place', from: 'discards', n: { of: 'itsRawPower' } }] }),
  summonUndead: e => ({ do: 'pull', from: 'discards', n: 5, then: [{ do: 'reveal' }, { do: 'place', from: 'them', with: ['life'], to: 'strengthen' }] }),
  rapidDecay: e => ({ do: 'remove', what: 'all Modifiers', then: [{ do: 'place', from: 'deck', n: { of: 'removed', mul: 2 }, to: 'boost' }] }),
  potion: e => ({ do: 'place', from: 'deck', n: 3, if: { with: ['life'] }, then: [{ do: 'remove', what: 'this card' }] }),
  animate: e => ({ do: 'replace', what: 'the Core', from: 'deck', then: [{ do: 'place', what: 'this card', to: 'strengthen' }] }),
  raiseDead: e => ({ do: 'pull', from: 'discards', n: 5, then: [{ do: 'replace', what: 'the Core', from: 'them', pick: 'choose' }, { do: 'place', what: 'this card', to: 'enhance' }] }),
  summonFamiliar: e => ({ do: 'pull', from: 'deck', n: 5, then: [{ do: 'replace', what: 'the Core', from: 'them', pick: 'choose' }, { do: 'place', what: 'this card', to: 'enhance' }] }),
  scroll: e => ({ do: 'pull', from: 'deck', n: 1, then: [{ do: 'pull', from: 'discards', n: 1 }, { do: 'replace', what: 'any card', from: 'them', pick: 'choose' }, { do: 'place', from: 'them', to: 'boost' }] }),
  mending: e => ({ do: 'pull', from: 'discards', n: 1, then: [{ do: 'replace', what: 'any card', from: 'them' }] }),
  // gains: add { el: n } with per → add { el: Number }
  add: e => ({ is: 'gains', add: Object.fromEntries(Object.entries(e.add).map(([el, n]) => [el, perNumber(e.per, n)])) }),
  destroys: e => ({ do: 'destroy', what: 'the Collider' }),
  unblockable: e => ({ is: 'unblockable' }),
  set: e => ({ is: 'totalPower', v: e.v }),
  firstStrike: e => ({ is: 'firstStrike' }),
  immovable: e => ({ is: 'immovable' }),
  unstoppable: e => ({ is: 'unstoppable' }),
  immune: e => ({ is: 'refuses', to: e.to === 'destroys' ? 'destroy' : e.to }),
  destroyedBy: e => ({ is: 'destroyedBy', ...(e.el ? { el: e.el } : {}) }),
  grant: e => ({ is: 'colliderGains', el: e.el, ...(e.n != null ? { n: e.n } : {}) }),
  strip: e => ({ is: 'colliderLoses', el: e.el }),
  shift: e => ({ is: 'colliderShift', from: e.from, to: e.to }),
  mulStr: e => ({ is: 'strengthenRule', multiply: e.f, els: e.els }),
  noStrElPower: e => ({ is: 'strengthenRule', noElementPower: true }),
  selfDestruct: e => ({ is: 'destroyed' }),
  mimic: e => ({ is: 'copies', what: "the Collider's Always Effects" }),
  orb: e => ({ is: 'gains', add: { matching: 3 }, matching: ['earth', 'air', 'fire', 'water'] }),
  onlyBoosts: e => ({ is: 'onlySlots', slots: ['boost'] }),
  wish: e => ({ do: 'pull', who: 'another player', from: 'deck', n: 5, then: [{ do: 'replay', from: 'them', use: 'all' }] }),
  summoning: e => ({ do: 'pull', from: ['collection', 'deck', 'discards'], n: 1, then: [{ do: 'replay', core: 'them' }] }),
  fairy: e => ({ do: 'remove', what: 'all Modifiers', then: [{ do: 'place', from: 'discards', n: 1, to: 'enhance' }, { do: 'place', from: 'deck', n: 1, to: 'strengthen' }] }),
  boggart: e => ({ do: 'pull', from: 'discards', n: 5, then: [{ do: 'replay', from: 'them' }] }),
  snowball: e => ({ do: 'place', from: 'deck', n: { of: 'boosts' }, to: 'boost' }),
  silence: e => ({ do: 'skip', steps: ['react'] }),
  timeSkipIn: e => ({ do: 'skip', steps: ['automaticHit', 'immediate', 'collide'] }),
  timeSkipIm: e => ({ do: 'skip', steps: ['unblockable', 'collide'] }),
  randomBlock: e => ({ do: 'cobble', who: 'the Receiver', n: 1, pick: 'random' }),
  charm: e => ({ ifPuck: { has: ['mind'] }, do: 'place', what: 'the Core', from: 'the Puck', to: 'strengthen' }),
  gem: e => ({ do: 'place', what: 'cards', from: 'the Puck', with: ['life'], to: 'boost' }),
  remove: e => ({ do: 'remove', what: 'cards', from: 'the Puck', with: e.els }),
  wisp: e => ({ do: 'place', what: 'this card', of: 'the Puck', to: 'enhance', then: [{ do: 'redirect' }] }),
  phoenix: e => ({ w: 'before:destroyed', role: 'pong', instead: true, do: 'place', from: 'discards', n: 1, to: 'boost', then: [{ do: 'deflect' }] }),
  shield: e => ({ w: 'before:destroying', role: 'block', instead: true, do: 'redirect' }),
  deathWard: e => ({ w: 'before:destroyed', role: 'block', if: { boosted: true }, instead: true, do: 'remove', what: 'a Boost', then: [{ do: 'draw', what: 'this card' }, { do: 'replay' }] }),
  eternalFlame: e => ({ w: 'before:destroyed', role: 'block', if: { boosted: true }, do: 'remove', what: 'a Boost', then: [{ do: 'destroy', what: 'the Collider' }] }),
  bond: e => ({ w: 'after:destroyed', by: 'the Collider', do: 'destroy', what: 'the Collider' }),
  parry: e => ({ w: 'before:destroyed', role: 'block', during: 'pvp', instead: true, do: 'deflect' }),
  onDestroys: e => ({ w: 'after:destroying', role: 'block', do: 'place', from: e.from === 'deck' ? 'deck' : 'discards', n: e.n || 1, to: (e.place || 'boo') === 'str' ? 'strengthen' : 'boost' }),
  // The Sword becomes two Effects (see SPLIT)
  pullReplace: e => ({ do: 'pull', from: PILE[e.from], n: e.perCard ? { of: 'cardsInThisCob', mul: e.perCard } : e.n, then: [{ do: 'reveal' }, { do: 'replay', from: 'them', use: e.use }] }),
};
// kinds that become more than one Effect
const SPLIT = {
  fog: e => [{ w: 'before:destroying', role: 'block', instead: true, do: 'deflect' }, { w: 'before:redirecting', role: 'block', instead: true, do: 'deflect' }],
  battleRage: e => [{ w: 'C', is: 'roleIs', role: 'pong' }, { w: 'C', is: 'refuses', to: 'unblockable' }],
  spark: e => [{ w: 'after:redirected', role: 'pong', do: 'place', what: 'all cards', from: 'the Collider', to: 'boost' }, { w: 'after:deflected', role: 'pong', do: 'place', what: 'all cards', from: 'the Collider', to: 'boost' }],
  hydra: e => [{ w: 'after:redirected', role: 'pong', do: 'place', from: 'deck', n: 1, to: 'boost' }, { w: 'after:deflected', role: 'pong', do: 'place', from: 'deck', n: 1, to: 'boost' }],
  sword: e => [{ w: e.w, if: { not: { strengthenedWith: ['earth'] } }, do: 'destroy', what: 'this Cob' }, { w: e.w, do: 'remove', what: 'Strengthens', with: ['earth'] }],
};
function perNumber(per, n) {
  if (!per) return n;
  const [k, el] = per.split(':');
  const ref = { BOOST: { of: 'boosts' }, mod: { of: 'modifiers' }, str: { of: 'strengthens' }, enh: { of: 'enhances' }, strAny: { of: 'strengthenElements' },
    shared: { of: 'sharedElements' }, inh: { of: 'structureElements', el }, oppEl: { of: 'colliderElements', el }, strEl: { of: 'strengthenElements', el } }[k];
  if (!ref) throw new Error('unknown per ' + per);
  return n === 1 ? ref : { ...ref, mul: n };
}
const keep = e => { const o = {}; for (const k of ['w', 'role', 'label', 'if', 'ifPuck']) if (e[k] !== undefined) o[k] = e[k]; return o; };
// lines the verbs word differently on purpose: a card's own draw line (Energy Drain, Staff, Winds of Fate) becomes the
// plain draw line; compared as who drew how many
const DRAW_LINES = new Set(['energyDrain', 'staff', 'drawReplace', 'effectDraw']);
// an outcome's reason may name the card that did it rather than a code (Gem of Life Stealing): compared without it
const lineOf = (g, l) => l.ev && DRAW_LINES.has(l.ev.k) ? `DRAW ${l.ev.seat} ${l.ev.n}` : l.ev && l.ev.k === 'outcome' ? `OUTCOME ${l.ev.o}` : l.ev && (l.ev.k === 'wishCob' || l.ev.k === 'replacement') ? `REPL ${JSON.stringify(l.ev.cob)}` : lineText(g, l);
// an Effect's own play-by-play, which a rewrite words in the verbs' lines (one per step) on purpose: left out of the
// line comparison. What the Effect did is still compared: the table at every request (snap) and at the end.
const EFFECT_LINES = new Set(['animate', 'potion', 'potionCore', 'raiseDead', 'kraken', 'scroll', 'familiar', 'summonUndead', 'swordFails',
  'sword', 'lich', 'chest', 'mending', 'phoenix', 'insteadRedirect', 'insteadDeflect', 'deathWard', 'eternalFlame', 'onDestroyAdd', 'hydra', 'placesFrom', 'toHand', 'replaysBlock', 'destroysCollider', 'cobDestroyed', 'cobRemoves', 'cobRemovesCore', 'spark', 'takesCob', 'summoning', 'replaysAround', 'wish', 'modsDiscarded', 'boggart', 'snowball', 'timeSkipWill', 'charm', 'removes', 'removesCore', 'wisp', 'gemOfLife', 'placesOn', 'takesFromPuck', 'puckAdded', 'discards', 'collects', 'addedAs', 'replacedBy', 'pulls', 'reveals', 'modsToBoosts']);
const ids = cs => cs.map(c => c.uid).join('.');
const cobIds = cr => cr && cr.core ? [cr.core.uid, ids(cr.str), ids(cr.enh), ids(cr.boo), cr.destroyed ? 'X' : ''].join('/') : '-';
const snap = g => [g.deck.length, g.discard.length, g.players.map(p => ids(p.hand.slice().sort((a, b) => a.uid - b.uid)) + ':' + ids(p.coll)).join(';'), cobIds(g.pong && g.pong.cr), cobIds(g.block)].join('|');
// INJECT='{"w":"B","k":"deathWard"}' gives every 6th card that Effect too, so a rare trigger fires often (both runs)
const INJECT = process.env.INJECT && JSON.parse(process.env.INJECT);
if (INJECT) Object.keys(EFFECTS).forEach((id, i) => { if (i % 6 === 0) EFFECTS[id] = [...(EFFECTS[id] || []), ...[].concat(INJECT)]; });
const ORIGINAL = JSON.parse(JSON.stringify(EFFECTS));
const rewritten = new Set();
function useRewrites(on) {
  for (const id in ORIGINAL) EFFECTS[id] = ORIGINAL[id].flatMap(e => {
    if (!on || !(REWRITE[e.k] || SPLIT[e.k]) || (process.env.K && process.env.K !== e.k)) return [e];
    rewritten.add(id);
    return SPLIT[e.k] ? SPLIT[e.k](e) : [{ ...keep(e), ...REWRITE[e.k](e) }];
  });
}
const BASE = { aiLevel: 'clever', boostMode: 'per', redrawMods: false, receiveDraw: 'top', minCob: 2, bandRule: 'half', deckAuto: true, deckExtra: 0 };
const SETUPS = [{ n: 2, deckMode: 'basic60' }, { n: 4, deckMode: 'basic60' }, { n: 2, deckMode: 'training' }, { n: 3, deckMode: 'training' }, { n: 2, deckMode: 'standard' }, { n: 4, deckMode: 'standard' }];
function play(su, seed) {
  const players = Array.from({ length: su.n }, (_, i) => ({ name: 'P' + i, ai: true, persona: 'random' }));
  const g = new Game({ ...BASE, deckMode: su.deckMode, players, seed });
  const it = g.run(); let r = it.next(); const reqs = [];
  try { while (!r.done) { const q = r.value; if (q.type === 'over') break; if (q.type !== 'tick') reqs.push(q.type + ':' + ({ wish: 'replayFor', summoning: 'pullFrom' }[q.purpose] || q.purpose || '').replace(/^optional:.*/, 'optional') + ' ' + snap(g)); r = q.type === 'tick' ? it.next() : it.next(AI.answer(g, q)); } }
  catch (e) { return { err: e.stack.split('\n').slice(0, 3).join(' ') }; }
  return { lines: g.log.filter(l => !(l.ev && EFFECT_LINES.has(l.ev.k))).map(l => lineOf(g, l)), reqs, end: JSON.stringify([g.winners, g.players.map(p => [p.hand.length, p.coll.length])]), used: g.log.some(l => l.ev && (l.ev.k === 'addedAs' || l.ev.k === 'replacedBy')), kinds: g.log.filter(l => l.ev && EFFECT_LINES.has(l.ev.k)).map(l => l.ev.k) };
}
// where two games part: the first line of play, else the first request, else the end
function firstDiff(a, b) {
  for (const part of ['lines', 'reqs']) for (let i = 0; i < Math.max(a[part].length, b[part].length); i++) if (a[part][i] !== b[part][i]) return `${part} ${i}: ${JSON.stringify(a[part][i])} vs ${JSON.stringify(b[part][i])}`;
  return `end: ${a.end} vs ${b.end}`;
}
let games = 0, same = 0, touched = 0; const diffs = [], seen = {};
const ONLY = process.argv[3]; for (const su of SETUPS.filter(s => !ONLY || s.deckMode === ONLY)) for (let k = 0; k < N; k++) { const t0 = Date.now();
  const seed = 9000 + k * 7919 + su.n; if (process.env.SEED && +process.env.SEED !== seed) continue;
  useRewrites(false); const a = play(su, seed);
  useRewrites(true); const b = play(su, seed);
  games++; if (a.used) touched++; for (const k of a.kinds || []) seen[k] = (seen[k] || 0) + 1; if (process.env.V) console.log(su.deckMode, su.n, seed, Date.now() - t0, "ms");
  const A = JSON.stringify([a.lines, a.reqs, a.end, a.err]), B = JSON.stringify([b.lines, b.reqs, b.end, b.err]);
  if (A === B) { same++; continue; }
  if (diffs.length < 5) diffs.push(`${su.deckMode} ${su.n}p seed ${seed}: ${b.err || a.err || firstDiff(a, b)}`);
}
useRewrites(false);
console.log(`Verbs check: ${same} of ${games} games identical (${touched} used a rewritten card's Effect); rewritten: ${[...rewritten].length} cards`);
for (const d of diffs) console.log('  ' + d);
if (process.env.SEEN) console.log('Effect lines in the original games:', JSON.stringify(seen));
if (same !== games) process.exit(1);
