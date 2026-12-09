// Effect conditions, read from card data. A condition is a plain object; every key in it must hold.
//   Against the opposing Cob (o):  against [els] (any) · againstAll [els] · except [els] ("except against": none, or no opponent)
//   This Cob (s):                  with [els] (any) · withAll [els] · boosted · boosts n (at least n) · modified · unmodified
//                                  unstrengthened · strengthenedWith [els] (any Strengthen carries one)
//   This card (needs the card):    core (true: it is its Cob's Core)
//   A Banked card's trigger:       bankRoom (true: its owner's Bank has room)
//   Any condition:                 not {condition} (holds when that condition doesn't)
//   The incoming Puck (ifPuck):    has [els] (any) · missing [els] (lacks any) · power n (at least n) · unblockable
// A list may name a Turning (cosmic, foundational, alchemical) in place of its Elements.
import { TURNINGS } from '../cards/index.js';

const els = list => list.flatMap(x => TURNINGS[x] || [x]);
const TESTS = {
  against: (v, s, o) => !!o && els(v).some(e => o.has(e)),
  againstAll: (v, s, o) => !!o && els(v).every(e => o.has(e)),
  except: (v, s, o) => !o || !els(v).some(e => o.has(e)),
  with: (v, s) => els(v).some(e => s.has(e)),
  withAll: (v, s) => els(v).every(e => s.has(e)),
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
// does condition c hold for this Cob's view s, facing the opposing view o (null when nothing faces it)?
// at: { card, cr }, the card the Effect is on and its Cob, for the conditions about the card itself
export function holds(c, s, o, at = null) {
  if (!c) return true;
  for (const k in c) { const t = TESTS[k]; if (!t) throw new Error(`unknown condition: ${k}`); if (!t(c[k], s, o, at)) return false; }
  return true;
}
const PUCK_TESTS = {
  has: (v, p) => els(v).some(e => p.view.has(e)),
  missing: (v, p) => els(v).some(e => !p.view.has(e)),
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
// "If Boosted" alone: the payoff a Boost-target test lifts
export const isIfBoosted = c => !!c && c.boosted === true && Object.keys(c).length === 1;
