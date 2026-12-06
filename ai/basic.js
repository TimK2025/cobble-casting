// ---------------------------------------------------------------------------
// Cobble Casting — simple computer opponents (greedy, rules-aware, no lookahead)
// ---------------------------------------------------------------------------
// how good a Block's outcome is, for adding Banked cards to a Block
import { CLASSIC4, EFFECTS } from '../cards/index.js';
import {
  PH, calc, calcPair, cardsOf, collideResult, hasEffect, isBlind, newCreation, powerVsPower, rawEffects,
  selfDestroyed, visibleCards
} from '../engine/power.js';
import { ARENA_SEAT, bankCob, bankDecode, hasBankFx, isBankCode } from '../engine/bank.js';
import { activeImmediates } from '../engine/game.js';
import { SMART } from './smart.js';
const OUT_RANK = { pongDestroyed: 4, redirect: 3, deflect: 2, both: 2, blockDestroyed: 0, unblockable: 0 };
export const AI = {
  clever(game, pid) { const p = game.players[pid]; return !p || p.level !== 'easy'; },
  answer(game, req) {
    switch (req.type) {
      case 'construct': return AI.construct(game, req);
      case 'target': return AI.target(game, req);
      case 'cards': return AI.cards(game, req);
      case 'choose': return AI.choose(game, req);
      case 'placement': return AI.placement(game, req);
    }
    return null;
  },

  // Blizzard and the like: "Cannot have Modifiers except Boosts"
  breaksOnlyBoosts(cr) { return (cr.str.length || cr.enh.length) && visibleCards(cr).some(x => (EFFECTS[x.def.id] || []).some(e => e.k === 'onlyBoosts')); },
  toAnswer(cr) {
    return { core: cr.core.uid, str: cr.str.map(c => c.uid), enh: cr.enh.map(c => c.uid), boo: cr.boo.map(c => c.uid) };
  },
  cost(cards) { return cards.reduce((a, c) => a + 1.2 + c.def.base * 0.3, 0); },
  rdm(game, role) { const r = game.opts.redrawMods; return r === 'block' ? role === 'block' : r === 'hand1' ? 'aside' : r; },
  modCost(game, cards, slots, role) { const rd = AI.rdm(game, role);
    if (rd === 'aside') { const cap = game.opts.redrawMods === 'hand1' ? 1 : (game.opts.redrawCap || 1); return cards.reduce((a, c, i) => a + (i < cap ? Math.max(-0.3, 0.3 * (c.def.base - 3)) : 1.2 + c.def.base * 0.3), 0); } return cards.reduce((a, c, i) => a + ((rd === true || (rd === 'boo' && slots && slots[i] === 'boo')) ? Math.max(-0.3, 0.3 * (c.def.base - 3)) : 1.2 + c.def.base * 0.3), 0); },   // 2026-11-11: was 2.2; less hand-hoarding, closer to how people play
  // keeping cards in hand matters: an empty hand is an Automatic Hit
  reservePenalty(left) { return left >= 3 ? 0 : left === 2 ? 2 : left === 1 ? 6 : 14; },

  // value of a Puck (serving / redirect)
  pongValue(game, cr) {
    const r = calc(game, cr, null, PH.PLAY);
    let v = r.power > 0 ? 7 * Math.log2(1 + r.power) : r.power;
    if (r.unblockable) v += 7;
    for (const e of r.effs.concat(rawEffects(cr, null).filter(e => e.w === 'CC' || e.w === 'PC'))) {
      if (e.k === 'destroys') v += e.if ? 1.5 : 4;
      if (e.k === 'unstoppable') v += 5;
      if (e.k === 'phoenix') v += 3;
    }
    if (rawEffects(cr, null).some(e => e.w === 'IN')) v += 2;
    if (selfDestroyed(game, cr)) v -= 100;
    return v;
  },

  predictBlock(game, pong, block) {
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
  },
  blockValue(game, pong, block, me) {
    const o = AI.predictBlock(game, pong, block);
    const V = { pongDestroyed: 10, redirect: 9, deflect: 7, both: 6, blockDestroyed: -50 };
    let v = V[o] ?? 0;
    if (o === 'deflect' && game.deflectTarget(me) === me) v = -50;
    return v;
  },

  // greedy builder: start from each possible core, add the best card/slot while it pays
  build(game, pool, scoreFn, opts = {}) {
    const slots = ['str', 'enh', 'boo'];
    let best = null;
    const cores = opts.fixedCore ? [opts.fixedCore] : pool;
    for (const core of cores) {
      const cr = newCreation(core, opts.role);
      const rest = pool.filter(c => c !== core);
      const keep = opts.keep ? (n) => AI.reservePenalty(n) : () => 0;
      let val = scoreFn(cr) - (opts.fixedCore ? 0 : AI.cost([core])) - keep(rest.length);
      let used = [], usedS = [];
      while (rest.length) {
        if (game.opts.maxMods != null && used.length >= game.opts.maxMods) break;
        let pick = null;
        for (const c of rest) for (const s of slots) {
          cr[s].push(c);
          const okB = !AI.breaksOnlyBoosts(cr);
          const v = okB ? scoreFn(cr) - AI.modCost(game, used.concat([c]), usedS.concat([s]), opts.role) - (opts.fixedCore ? 0 : AI.cost([core])) - keep(AI.rdm(game, opts.role) === 'aside' ? rest.length - 1 + Math.min(game.opts.redrawMods === 'hand1' ? 1 : (game.opts.redrawCap || 1), used.length + 1) : AI.rdm(game, opts.role) === true ? rest.length + used.length : AI.rdm(game, opts.role) === 'boo' ? rest.length - 1 + usedS.filter(x => x === 'boo').length + (s === 'boo' ? 1 : 0) : rest.length - 1) : -1e9;
          cr[s].pop();
          if (!pick || v > pick.v) pick = { c, s, v };
        }
        if (!pick || pick.v <= val + 0.01) break;
        cr[pick.s].push(pick.c); used.push(pick.c); usedS.push(pick.s); rest.splice(rest.indexOf(pick.c), 1); val = pick.v;
      }
      if (!best || val > best.val) best = { cr: { ...cr, str: cr.str.slice(), enh: cr.enh.slice(), boo: cr.boo.slice() }, val };
    }
    return best;
  },

  // withdrawals (Bank games): build from hand first, then add Banked cards as Strengthens where they change the result
  construct(game, req) {
    const bank = req.bankCards || [];
    const base = AI.constructFromHand(game, bank.length ? { ...req, bankCards: undefined } : req);
    if (!bank.length || !base || base.takeHit) return base;
    const nHand = 1 + (base.str || []).length + (base.enh || []).length + (base.boo || []).length;
    if (nHand < 2) return base;
    const pool = req.pool.concat(bank), opts = { bankCards: bank };
    const build = add => game.validate({ ...base, str: (base.str || []).concat(add.map(c => c.uid)) }, pool, opts);
    const sorted = bank.slice().sort((a, b) => b.def.base - a.def.base);
    try {
      if (req.purpose === 'block' && game.pong && game.pong.cr) {
        const rank = cr => (cr && typeof cr === 'object') ? (OUT_RANK[AI.predictBlock(game, game.pong.cr, cr)] ?? 0) : -1;
        const r0 = rank(build([])); let add = [], best = r0, bestAdd = [];
        for (const c of sorted) { add = add.concat([c]); const r = rank(build(add)); if (r > best) { best = r; bestAdd = add.slice(); } if (r >= 4) break; }
        return best > r0 ? { ...base, str: (base.str || []).concat(bestAdd.map(c => c.uid)) } : base;
      }
      // serving: spend the strongest Banked card when the hand is running low, or the Bank is getting big
      const hand = game.players[req.player].hand.length - nHand;
      if ((hand <= 1 || bank.length >= 3) && typeof build([sorted[0]]) === 'object') return { ...base, str: (base.str || []).concat([sorted[0].uid]) };
    } catch (e) {}
    return base;
  },
  constructFromHand(game, req) {
    const pool = req.pool;
    const me = req.player;
    const role = req.role || (req.purpose === 'block' ? 'block' : 'pong');
    if (req.purpose === 'wish') {
      // building someone else's spell: use every card, make it as weak as possible
      let best = null;
      for (const core of pool) for (const s of ['boo', 'enh', 'str']) {
        const cr = newCreation(core, role); cr[s] = pool.filter(c => c !== core);
        if (AI.breaksOnlyBoosts(cr)) continue;
        const v = calc(game, cr, null, PH.PLAY).power;
        if (!best || v < best.v) best = { cr, v };
      }
      return AI.toAnswer(best.cr);
    }
    if (req.exact || req.mustAll) {
      const need = req.mustAll ? pool.length : req.exact;
      let best = null;
      for (const core of pool) {
        const rest = pool.filter(c => c !== core).sort((a, b) => b.def.base - a.def.base).slice(0, need - 1);
        const cr = newCreation(core, role); cr.str = rest;
        if (AI.breaksOnlyBoosts(cr)) { cr.boo = cr.str; cr.str = []; }
        const v = AI.pongValue(game, cr);
        if (!best || v > best.v) best = { cr, v };
      }
      return AI.toAnswer(best.cr);
    }
    if (req.purpose === 'block') {
      const pong = req.pong || (game.pong && game.pong.cr);
      const pv = calc(game, pong, null, PH.OPPOSED).power;
      const smartB = AI.clever(game, me) ? SMART.blockScorer(game, me, pong, pool.length) : null;
      const r = AI.build(game, pool, cr => { cr.role = 'block'; return smartB ? smartB(cr) : AI.blockValue(game, pong, cr, me); }, { role: 'block' });
      const hitValue = pv <= 0 ? 2 : AI.clever(game, me) ? SMART.hitValue(game, me) : -12;
      // Take the Hit only where it's allowed (a Block Replayed by Energy Drain or Staff of the Arcane must be Cobbled)
      if (!r || (req.allowHit && (r.val < hitValue || r.val < -20))) return { takeHit: true };
      if (game.opts.minCob > 1 && cardsOf(r.cr).length < game.opts.minCob) AI.padCob(game, r.cr, pool, 'block', me);
      return AI.toAnswer(r.cr);
    }
    if (req.purpose === 'modifiers') {
      const smart = AI.clever(game, me) && role === 'pong' ? SMART.pongScorer(game, me, pool.length) : null;
      const r = AI.build(game, pool, cr => { cr.role = role; return smart ? smart(cr) : AI.pongValue(game, cr); }, { fixedCore: req.fixedCore, role });
      if (!r) return { takeHit: true };
      return { core: req.fixedCore.uid, str: r.cr.str.map(c => c.uid), enh: r.cr.enh.map(c => c.uid), boo: r.cr.boo.map(c => c.uid) };
    }
    // pong / replacement
    const keep = !req.pool || req.pool === game.players[me].hand;
    const smart = AI.clever(game, me) && role === 'pong' ? SMART.pongScorer(game, me, keep ? pool.length : 0) : null;
    const r = AI.build(game, pool, cr => { cr.role = role; return role === 'block' && game.pong ? AI.blockValue(game, game.pong.cr, cr, me) : smart ? smart(cr) : AI.pongValue(game, cr); }, { role, keep: keep && req.purpose === 'pong' && !smart });
    if (r && game.opts.minCob > 1 && keep && !req.fixedCore && cardsOf(r.cr).length < game.opts.minCob) AI.padCob(game, r.cr, pool, role, me);
    return AI.toAnswer(r.cr);
  },

  // test rule minCob: add the cheapest helpful extra card(s) until the Cob is big enough
  padCob(game, cr, pool, role, me) {
    while (cardsOf(cr).length < game.opts.minCob) {
      const used = new Set(cardsOf(cr)); let best = null;
      for (const c of pool) if (!used.has(c)) for (const k of ['str', 'enh', 'boo']) {
        cr[k].push(c); cr.role = role;
        if (AI.breaksOnlyBoosts(cr)) { cr[k].pop(); continue; }
        let v; try { v = role === 'block' && game.pong ? AI.blockValue(game, game.pong.cr, cr, me) : AI.pongValue(game, cr); } catch (e) { v = -1e9; }
        v -= AI.cost([c]);
        cr[k].pop();
        if (!best || v > best.v) best = { c, k, v };
      }
      if (!best) break;
      cr[best.k].push(best.c);
    }
  },

  // directing a Puck: in Bank games the options include bank-shot codes (engine/bank.js)
  target(game, req) {
    const codes = req.options.filter(isBankCode);
    if (!codes.length) return AI.targetPlayer(game, req);
    const players = req.options.filter(x => !isBankCode(x));
    // shoot a Bank only when the Puck is sure to knock it out (under half the Puck's power), the Deflect won't come
    // straight back, and the Banked Cob is worth removing (it carries a Bank line)
    let best = null;
    try {
      const P = game.pong, pp = calc(game, P.cr, null, PH.PVP).power;
      for (const code of codes) {
        const cob = bankCob(game, code), owner = bankDecode(code).pid;
        if (!cob || (owner !== ARENA_SEAT && game.deflectTarget(owner) === req.player)) continue;
        const blind = isBlind(cob), bp = blind ? 5 : calc(game, cob, null, PH.PVP).power;   // a blind card: assume a typical 5, and it may be a trap
        const v = blind ? 3 : cob.core.def.base + (hasBankFx(cob.core) ? 3 : 0);
        if (bp * 2 < pp && (!best || v > best.v)) best = { code, v };
      }
    } catch (e) { best = null; }
    if (best && best.v >= 3 && (AI.clever(game, req.player) || game.rng() < 0.5)) return best.code;
    return players.length === 1 ? players[0] : AI.targetPlayer(game, { ...req, options: players });
  },
  // choosing among players
  targetPlayer(game, req) {
    if (AI.clever(game, req.player)) return SMART.target(game, req);
    let best = null;
    for (const id of req.options) {
      const p = game.players[id];
      const v = p.coll.length * 2 - p.hand.length * 1.5 + game.rng() * 0.5;
      if (!best || v > best.v) best = { id, v };
    }
    return best.id;
  },

  cards(game, req) {
    if (req.purpose === 'bank') {
      const cs = req.cards.slice().sort((a, b) => (hasBankFx(b) - hasBankFx(a)) || (b.def.base - a.def.base));   // Bank lines first, then the strongest Modifier for later
      return cs.slice(0, req.count).map(c => c.uid);
    }
    const cs = req.cards.slice();
    const byBase = (a, b) => b.def.base - a.def.base;
    if (req.purpose === 'collect' || req.purpose === 'strong') cs.sort(byBase);
    else if (req.purpose === 'weak' || req.purpose === 'weakInCreation' || req.purpose === 'lich') cs.sort((a, b) => a.def.base - b.def.base);
    if (req.purpose === 'weakInCreation' && game) {
      // never pick the Core unless it's the weakest option
      cs.sort((a, b) => a.def.base - b.def.base);
    }
    return cs.slice(0, req.count).map(c => c.uid);
  },

  choose(game, req) {
    // the Bank: face up only for cards whose Bank lines need it; always deposit after the Collect (hands refill),
    // and at the start only with a Bank-line card (it costs a hand card)
    if (req.purpose === 'bankFace') { const m = /^Bank (.+) face up/.exec(req.prompt || ''); const h = game.players[req.player]; const c = [...h.hand].find(x => m && x.def.name === m[1]); return !(c && (EFFECTS[c.def.id] || []).some(e => e.w === 'K' || e.w === 'KT')); }
    if (req.purpose === 'bankDeposit:end') return true;   // after the Collect: hands refill, so a deposit costs nothing
    if (req.purpose === 'bankDeposit:start') return game.players[req.player].hand.some(hasBankFx);   // at the start it costs a hand card
    if (req.purpose === 'playOrder') {
      // build the Cob up first; anything that draws per card or replays goes last
      const late = ['drawReplace', 'pullReplace', 'summoning', 'wish', 'raiseDead', 'summonFamiliar', 'potion', 'kraken', 'healing'];
      const rank = o => Math.max(...(EFFECTS[o.card.def.id] || []).filter(e => e.w === 'PL' || e.w === 'OP').map(e => late.indexOf(e.k)));
      return req.options.slice().sort((x, y) => rank(x) - rank(y))[0].value;
    }
    if (req.purpose === 'summoning') {
      const me = game.players[req.player];
      if (me.coll.length && Math.max(...me.coll.map(c => c.def.base)) >= 4) return 'coll';
      return 'deck';
    }
    if (req.purpose && req.purpose.startsWith('optional:')) return true;
    return req.options[0].value;
  },

  placement(game, req) {
    const cr = req.cr;
    let best = null;
    for (const s of ['str', 'enh', 'boo']) {
      cr[s].push(req.card);
      const v = calc(game, cr, null, PH.PLAY).power;
      cr[s].pop();
      if (!best || v > best.v) best = { s, v };
    }
    return best.s;
  },
};


