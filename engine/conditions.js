// Effect conditions, read from card data. A condition is a plain object; every key in it must hold.
//   Against the Collider (o):      against [els] (any) · againstAll [els] · except [els] ("except against": none, or no opponent)
//   This Cob (s):                  with [els] (any) · withAll [els] · boosted · boosts n (at least n) · modified · unmodified
//                                  unstrengthened · strengthenedWith [els] (any Strengthen carries one)
//   This card (needs the card):    core (true: it is its Cob's Core)
//   A Banked card's trigger:       bankRoom (true: its owner's Bank has room)
//   Any condition:                 not {condition} (holds when that condition doesn't)
//   The incoming Puck (ifPuck):    has [els] (any) · missing [els] (lacks any) · power n (at least n) · unblockable
// A list may name a Turning (cosmic, foundational, alchemical) in place of its Elements, a Realm (magic) or a set
// (its code, e.g. S1): a Cob carries a Realm or a set when its Core does ("Destroys Magic": Magic-Core Cobs).
import { TURNINGS, REALMS, SET_CODES, REALM_OF, SET_OF } from '../cards/index.js';

const els = list => list.flatMap(x => TURNINGS[x] || [x]);
// does this Cob's view carry x: an Element, or its Core's Realm or set?
export function carries(view, x) {
  if (REALMS.includes(x)) return !!view.cr.core && REALM_OF[view.cr.core.def.id] === x;
  if (SET_CODES.includes(x)) return !!view.cr.core && SET_OF[view.cr.core.def.id] === x;
  return view.has(x);
}
const TESTS = {
  against: (v, s, o) => !!o && els(v).some(e => carries(o, e)),
  againstAll: (v, s, o) => !!o && els(v).every(e => carries(o, e)),
  except: (v, s, o) => !o || !els(v).some(e => carries(o, e)),
  with: (v, s) => els(v).some(e => carries(s, e)),
  withAll: (v, s) => els(v).every(e => carries(s, e)),
  boosted: (v, s) => (s.boosts > 0) === v,
  boosts: (v, s) => s.boosts >= v,
  modified: (v, s) => (s.mods > 0) === v,
  unmodified: (v, s) => (s.mods === 0) === v,
  unstrengthened: (v, s) => !s.strengthened === v,
  strengthenedWith: (v, s) => els(v).some(e => s.strHas(e)),
  core: (v, s, o, at) => { if (!at) throw new Error('the core condition needs its card'); return (at.cr.core === at.card) === v; },
  not: (v, s, o, at) => !holds(v, s, o, at),
  bankRoom: (v, s, o, at) => { if (!at || at.bankRoom == null) throw new Error('the bankRoom condition needs the Bank'); return (at.bankRoom > 0) === v; },
};
// the condition keys the engine reads (the Card Editor checks card data against them)
export const CONDITION_KEYS = Object.keys(TESTS);
// does condition c hold for this Cob's view s, facing the Collider's view o (null when nothing faces it)?
// at: { card, cr }, the card the Effect is on and its Cob, for the conditions about the card itself
export function holds(c, s, o, at = null) {
  if (!c) return true;
  for (const k in c) { const t = TESTS[k]; if (!t) throw new Error(`unknown condition: ${k}`); if (!t(c[k], s, o, at)) return false; }
  return true;
}
const PUCK_TESTS = {
  has: (v, p) => els(v).some(e => carries(p.view, e)),
  missing: (v, p) => els(v).some(e => !carries(p.view, e)),
  power: (v, p) => p.power >= v,
  unblockable: (v, p, g) => !!g.puckUnblockable() === v,
};
export const PUCK_CONDITION_KEYS = Object.keys(PUCK_TESTS);
// a Block's Immediate condition on the incoming Puck: p is the Puck's calculation, g the game
export function puckHolds(c, p, g) {
  if (!c) return true;
  for (const k in c) { const t = PUCK_TESTS[k]; if (!t) throw new Error(`unknown Puck condition: ${k}`); if (!t(c[k], p, g)) return false; }
  return true;
}
// a condition every Cob with a Core meets: "against" naming every Realm there is ("Destroys Magic" while every card is
// Magic); a player sizing up a card can count it as no condition at all
export const meetsAnyCore = c => !!c && Object.keys(c).length === 1 && Array.isArray(c.against) && REALMS.every(r => c.against.includes(r));
// "If Boosted" alone: the payoff a Boost-target test lifts
export const isIfBoosted = c => !!c && c.boosted === true && Object.keys(c).length === 1;
