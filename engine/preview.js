// ── Forecasts (engine contract, stage 4) ──
// predictOutcome: what a Block would do to the incoming Puck, by the same rules the Rally runs (Immediate Effects,
// Unblockable, the Collide, Power vs Power, then the "instead" Effects). The computer players weigh Blocks with it.
// preview(game, req, answer): what a Cob answer to a construct request would be, before it is sent: whether the
// engine would take it (and why not), its Total Power and Elements, and as a Block, the forecast outcome. Every
// front end (the table, the phone build screen, voice) asks this instead of working the numbers out itself.
// Play Effects (draws, pulls, Replacements) happen after Cobbling, so a forecast leaves them out.
import { CLASSIC4 } from '../cards/index.js';
import {
  PH, activeImmediates, calc, calcPair, collideResult, hasEffect, newCreation, powerVsPower, selfDestroyed
} from './power.js';

export function predictOutcome(game, pong, block) {
  const imms = activeImmediates(block);
  let o = null;
  for (const [, e] of imms) {
    const { p, b } = calcPair(game, pong, block, PH.OPPOSED);
    if (e.k === 'redirect' || e.k === 'echo' || e.k === 'wisp') o = 'redirect';
    else if (e.k === 'commandRedirect' && p.view.has('mind')) o = 'redirect';
    else if (e.k === 'destroyPong' || e.k === 'energyDrain') o = 'pongDestroyed';
    else if (e.k === 'charm' && p.view.has('mind')) o = 'pongDestroyed';
    else if (e.k === 'polymorph') o = 'both';
    else if (e.k === 'gust' && b.power >= 3) o = 'deflect';
    else if (e.k === 'deflect' || (e.k === 'fogDeflect' && block.boo.length) || (e.k === 'wallDeflect' && CLASSIC4.every(el => b.view.has(el)))) o = 'deflect';
    else if (e.k === 'cerberus' && !(p.view.has('darkness') && p.view.has('life'))) o = 'pongDestroyed';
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
  if (o === 'pongDestroyed' && hasEffect(game, pong, 'phoenix')) o = 'deflect';
  if (o === 'pongDestroyed' && hasEffect(game, block, 'shield')) o = 'redirect';
  if ((o === 'pongDestroyed' || o === 'redirect') && hasEffect(game, block, 'fog')) o = 'deflect';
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

const elementsOf = els => Object.keys(els || {}).filter(k => k !== 'power' && els[k] > 0);   // Raw Power isn't an Element

// pool and opts: what the engine checks this request's answers against (Game.construct keeps them for preview)
export function preview(game, req, ans, pool, opts) {
  const why = ans && ans.takeHit ? (req.allowHit ? null : 'no-take-hit') : (v => (typeof v === 'string' ? v : null))(game.validate(ans, pool, opts));
  const out = { ok: !why, why, power: null, unblockable: false, elements: [], selfDestroys: false, outcome: null, puck: null };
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
    Object.assign(out, { power: b.power, unblockable: !!b.unblockable, elements: elementsOf(b.els), outcome: predictOutcome(game, P, cr), puck: { power: p.power, unblockable: !!p.unblockable } });
    out.res = b;
  } else {
    const r = calc(game, cr, null, PH.PLAY);
    Object.assign(out, { power: r.power, unblockable: !!r.unblockable, elements: elementsOf(r.els) });
    out.res = r;
  }
  // res: the full power breakdown, for a front end that shows how the total adds up (not plain data)
  Object.defineProperty(out, 'res', { enumerable: false });
  return out;
}
