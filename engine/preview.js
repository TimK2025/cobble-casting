// ── Forecasts (engine contract, stage 4) ──
// predictOutcome: what a Block would do to the incoming Puck, by the same rules the Rally runs (Immediate Effects,
// Unblockable, the Collide, Power vs Power, then the "instead" Effects). The computer players weigh Blocks with it.
// preview(game, req, answer): what a Cob answer to a construct request would be, before it is sent: whether the
// engine would take it (and why not), its Total Power and Elements, and as a Block, the forecast outcome. Every
// front end (the table, the phone build screen, voice) asks this instead of working the numbers out itself.
// Play Effects (draws, pulls, Replacements) happen after Cobbling, so a forecast leaves them out; it names them
// instead (couldChange), so a front end can say the forecast may change.
import { EFFECTS } from '../cards/index.js';
import { holds, puckHolds } from './conditions.js';
import { stepNumbers } from './verbs.js';
import { PERSONAS } from './personas.js';
import {
  PH, activeImmediates, calc, calcPair, collideResult, isBond, newCreation, powerVsPower, selfDestroyed, triggersOf, visibleCards
} from './power.js';

// what one Immediate Effect does to the incoming Puck when it settles the Rally, or null. An Effect's own conditions
// (if: this Block, ifPuck: the Puck) must hold. A verb Effect settles it with the first destroy, redirect or deflect
// in its chain; one without (Staff of the Arcane: draw, then Replay) can't be foreseen, and forecastOutcome names it.
const passes = (game, e, p, b) => !(e.ifPuck && !puckHolds(e.ifPuck, p, game)) && !(e.if && !holds(e.if, b.view, p.view));
function verbOutcome(e) {
  if (e.do === 'destroy') return e.what === 'the Puck' ? 'pongDestroyed' : 'both';
  if (e.do === 'redirect' || e.do === 'deflect') return e.do;
  if ((e.do === 'place' || e.do === 'remove') && e.from === 'the Puck' && e.what === 'the Core') return 'pongDestroyed';   // the Puck loses its Core (Charm)
  for (const t of e.then || []) { const o = verbOutcome(t); if (o) return o; }
  return null;
}
function immediateOutcome(game, e, p, b) {
  if (!passes(game, e, p, b)) return null;
  if (e.do) return verbOutcome(e);
  return null;
}

// the "instead" triggers, in the order the engine applies them (Game.resolveOutcome): the Puck's own (Phoenix), then
// the Block's for the Puck being Destroyed or Redirected (Shield, Fog), each at most once
const replaysIn = e => e.do === 'replay' || (e.then || []).some(replaysIn);
function insteadOutcome(game, pong, block, o) {
  if (o === 'pongDestroyed') { const [t] = triggersOf(game, pong, 'before:destroyed', e => e.instead && !e.during); if (t && verbOutcome(t)) o = verbOutcome(t); }
  const fired = new Set();
  for (;;) {
    const w = o === 'pongDestroyed' ? 'before:destroying' : o === 'redirect' ? 'before:redirecting' : null;
    const [t] = w ? triggersOf(game, block, w, e => e.instead && !fired.has(e.src.uid + e.w)) : [];
    if (!t || !verbOutcome(t)) break;
    fired.add(t.src.uid + t.w); o = verbOutcome(t);
  }
  return o;
}

export function predictOutcome(game, pong, block) {
  const imms = activeImmediates(block);
  let o = null;
  for (const [, e] of imms) {
    const { p, b } = calcPair(game, pong, block, PH.OPPOSED);
    o = immediateOutcome(game, e, p, b);
    if (o) break;
  }
  if (!o) {
    if (selfDestroyed(game, block)) return 'blockDestroyed';
    const { p } = calcPair(game, pong, block, PH.OPPOSED);
    if (p.unblockable) return 'blockDestroyed';
    const col = collideResult(game, pong, block);
    if (col.pd && col.bd) o = 'both';
    else if (col.pd) o = 'pongDestroyed';
    else if (col.bd) o = 'blockDestroyed';
    else o = powerVsPower(game, pong, block, PH.PVP).outcome;
  }
  o = insteadOutcome(game, pong, block, o);
  return o;
}

// The forecast a player sees: the Rally's steps as the engine runs them, including what predictOutcome leaves out
// for the computer players (whose choices are tuned to it): this Receive's Time Skips, Time Skip on the Block,
// Unblockable as its own result, Eternal Flame, Destiny's Bond in Power vs Power, and a Replacement Block for
// Energy Drain (the Puck is Destroyed whatever the new Block is). notes collects what it can't foresee.
function forecastOutcome(game, req, pong, block, notes) {
  const flags = game.flags || {};
  const skips = flags.skips || new Set();
  let o = null, skip5 = skips.has(5), skip6 = skips.has(6), collide = false;
  // a Replacement Block played by an Immediate Effect that already settled the Puck (Energy Drain: destroy the Puck,
  // then Replay): the Puck goes whatever the new Block is
  const settled = req.replacing && (EFFECTS[req.replacing] || []).filter(e => e.w === 'IM').map(e => e.do ? verbOutcome(e) : null).find(Boolean);
  if (settled) o = settled === 'pongDestroyed' && selfDestroyed(game, block) ? 'both' : settled;
  if (!o && !skips.has(4)) {
    for (const [c, e] of activeImmediates(block)) {
      const { p, b } = calcPair(game, pong, block, PH.OPPOSED);
      if (e.do === 'skip') { if (passes(game, e, p, b)) { const n = stepNumbers(e.steps); skip5 = skip5 || n.includes(5); skip6 = skip6 || n.includes(6); } continue; }
      o = immediateOutcome(game, e, p, b);
      if (o) break;
      if (e.do && passes(game, e, p, b)) notes.push({ card: c.def.id, when: 'immediate' });
    }
  }
  if (!o) {
    if (selfDestroyed(game, block)) return 'blockDestroyed';
    if (!skip5 && calcPair(game, pong, block, PH.OPPOSED).p.unblockable) return 'unblockable';
    const collideSkipped = skip6;
    if (!collideSkipped) {
      const col = collideResult(game, pong, block);
      if (col.pd && col.bd) return 'both';
      if (col.pd) o = 'pongDestroyed'; else if (col.bd) o = 'blockDestroyed';
    }
    if (!o) { o = powerVsPower(game, pong, block, collideSkipped ? PH.OPPOSED : PH.PVP).outcome; collide = true; }
  }
  // the "instead" Effects, in the order the engine applies them (Game.resolveOutcome)
  o = insteadOutcome(game, pong, block, o);
  if (o === 'blockDestroyed') {   // the Block's own "when Destroyed": a Replay can't be foreseen (Death Ward); a Destroy takes the Puck too
    const [t] = triggersOf(game, block, 'before:destroyed', e => !e.during);
    if (t && replaysIn(t)) notes.push({ card: t.src.def.id, when: 'destroyed' });
    else if (t && verbOutcome(t)) o = verbOutcome(t);
  }
  if (collide && o === 'blockDestroyed' && triggersOf(game, block, 'after:destroyed', isBond).length) o = 'both';
  else if (collide && o === 'pongDestroyed' && triggersOf(game, pong, 'after:destroyed', isBond).length) o = 'both';
  return o;
}

// the Cob an answer describes, whether or not the engine would take it (null without a Core, or naming a card
// that isn't on offer). It belongs to the asking player and takes the role it would be played in.
export function cobFromAnswer(req, pool, ans) {
  if (!ans || ans.takeHit) return null;
  const byUid = u => pool.find(c => c.uid === u);
  const core = req.fixedCore || byUid(ans.core);
  if (!core) return null;
  const lists = ['str', 'enh', 'boo'].map(k => (ans[k] || []).map(byUid));
  if (lists.some(l => l.some(c => !c))) return null;
  const cr = newCreation(core, req.role || (req.purpose === 'block' ? 'block' : 'pong'), req.player);
  [cr.str, cr.enh, cr.boo] = lists;
  return cr;
}

// Effects that happen after Cobbling and before the result, which the forecast can't see: they draw, pull, choose or
// change the Cob. Each one could change the forecast, so preview names it:
//  - this Cob's Play Effects (Play), and for a Puck its Incoming Effects (they happen when it arrives);
//  - for a Block, Immediate Effects whose result can't be worked out ahead (Gem of Life Stealing, Remove, Staff of the
//    Arcane) and Death Ward (a Destroyed Block is Replayed), named by forecastOutcome;
//  - the player's own persona, when it acts On Cobble in this position (and its Element condition is met).
const PERSONA_NEEDS = { calida: 'fire' };
function couldChange(game, req, cr, view) {
  const out = [], seen = new Set();
  const add = x => { const key = JSON.stringify(x); if (!seen.has(key)) { seen.add(key); out.push(x); } };
  for (const c of visibleCards(cr)) {
    if (c.playDone) continue;
    for (const e of EFFECTS[c.def.id] || []) {
      if (e.w === 'PL' || e.w === 'OP') add({ card: c.def.id, when: 'play' });
      else if (e.w === 'IN' && cr.role === 'pong') add({ card: c.def.id, when: 'incoming' });
    }
  }
  const p = game.players[req.player], id = p && p.persona, pe = id && PERSONAS[id];
  if (pe && pe.hook === 'cobble' && (!pe.pos || pe.pos === cr.role)) {
    const need = (pe.eff && pe.eff.with) || PERSONA_NEEDS[id];
    if (!need || view.has(need)) add({ persona: id, when: 'onCobble' });
  }
  return out;
}

const elementsOf = els => Object.keys(els || {}).filter(k => k !== 'power' && els[k] > 0);   // Raw Power isn't an Element

// pool and opts: what the engine checks this request's answers against (Game.construct keeps them for preview)
export function preview(game, req, ans, pool, opts) {
  const why = ans && ans.takeHit ? (req.allowHit ? null : 'no-take-hit') : (v => (typeof v === 'string' ? v : null))(game.validate(ans, pool, opts));
  const out = { ok: !why, why, power: null, unblockable: false, elements: [], selfDestroys: false, outcome: null, puck: null, couldChange: [] };
  const cr = cobFromAnswer(req, pool, ans), P = game.pong && game.pong.cr;
  if (!cr) {
    // no Cob yet: a Block request still tells the incoming Puck's Total Power
    if (req.purpose === 'block' && P && P.core) { const p = calc(game, P, null, PH.PLAY); out.puck = { power: p.power, unblockable: !!p.unblockable }; }
    return out;
  }
  out.selfDestroys = !!selfDestroyed(game, cr);
  if (cr.role === 'block' && P && P.core) {
    // Total Powers as they meet in Power vs Power
    const { p, b } = calcPair(game, P, cr, PH.PVP);
    const notes = [];
    Object.assign(out, { power: b.power, unblockable: !!b.unblockable, elements: elementsOf(b.els), outcome: forecastOutcome(game, req, P, cr, notes), puck: { power: p.power, unblockable: !!p.unblockable } });
    out.res = b; out.couldChange = couldChange(game, req, cr, b.view).concat(notes);
  } else {
    const r = calc(game, cr, null, PH.PLAY);
    Object.assign(out, { power: r.power, unblockable: !!r.unblockable, elements: elementsOf(r.els) });
    out.res = r; out.couldChange = couldChange(game, req, cr, r.view);
  }
  // res: the full power breakdown, for a front end that shows how the total adds up (not plain data)
  Object.defineProperty(out, 'res', { enumerable: false });
  return out;
}
