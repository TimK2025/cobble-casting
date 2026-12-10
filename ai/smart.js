// ---------------------------------------------------------------------------
// "Clever" computer players. They never look at hidden cards: they reason about
// what an opponent *might* hold by sampling from every card they can't see
// (the deck plus the other players' hands), sized to that opponent's hand.
// ---------------------------------------------------------------------------
import { PH, calc, cardsOf, isTrigger, rawEffects, selfDestroyed } from '../engine/power.js';
import { predictOutcome } from '../engine/preview.js';
import { meetsAnyCore } from '../engine/conditions.js';
import { AI } from './basic.js';
export const SMART = {
  // its own random stream, so it never disturbs the game's dealing. Seeded from what is on the table (pile and hand
  // sizes), not from the play-by-play, so rewording or splitting an event never changes how the computer plays.
  rng(game) {
    let a = (game.uid * 2654435761 + 12345) >>> 0;
    const mix = n => { a = Math.imul(a ^ (n + 0x9E3779B9), 2246822519) >>> 0; };
    mix(game.deck.length); mix(game.discard.length);
    for (const p of game.players) { mix(p.hand.length); mix(p.coll.length); mix((p.bank || []).length); }
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  },
  unseen(game, me) {
    const out = game.deck.slice();
    for (const p of game.players) if (p.id !== me) out.push(...p.hand);
    return out;
  },
  // rough Total Power a player could Block with: most of their hand's Structure (they keep a card or two back)
  blockSamples(game, me, target, k = 24) {
    const pool = SMART.unseen(game, me), h = game.players[target].hand.length, rnd = SMART.rng(game), out = [];
    if (!h || !pool.length) return [];
    for (let i = 0; i < k; i++) {
      const pick = [];
      for (let j = 0; j < Math.min(h, pool.length); j++) pick.push(pool[Math.floor(rnd() * pool.length)]);
      const bases = pick.map(c => c.def.base).sort((a, b) => b - a);
      const use = bases.slice(0, Math.max(1, h >= 4 ? h - 1 : h));
      out.push(Math.round(use.reduce((a, b) => a + b, 0) * 0.85));
    }
    return out;
  },
  // expected value (for me) of a Puck of this Total Power reaching this target
  evAgainst(game, me, target, power, unblockable, samples) {
    const n = game.players.length, coll = game.players[target].coll.length;
    const leader = Math.max(...game.players.map(p => p.coll.length));
    const deny = coll === leader && coll > 0 ? 3 : 0;      // a Hit on the leader also denies them a Collect
    if (!game.players[target].hand.length || unblockable) return 10 + deny;
    if (!samples.length) return 4;
    let tot = 0;
    for (const b of samples) {
      const d = power - b;
      if (b > power) tot += -7;                       // Puck Destroyed: their Block becomes a Puck, maybe at me
      else if (d === 0) tot += -1 - 3 / (n - 1);      // Redirected: could come straight back
      else if (d <= ((game.opts && game.opts.deflectBand) || 2)) tot += 2;   // Deflected to the biggest Collection
      else tot += 10 + deny;                          // Block Destroyed and a Hit: I Collect
    }
    return tot / samples.length;
  },
  pongScorer(game, me, handSize) {
    const targets = game.players.filter(p => p.id !== me).map(p => ({ id: p.id, s: SMART.blockSamples(game, me, p.id) }));
    return cr => {
      let r; try { r = calc(game, cr, null, PH.PLAY); } catch (e) { return -100; }
      if (selfDestroyed(game, cr)) return -100;
      let best = -Infinity;
      for (const t of targets) best = Math.max(best, SMART.evAgainst(game, me, t.id, r.power, r.unblockable, t.s));
      let v = best;
      for (const e of r.effs.concat(rawEffects(cr, null).filter(e => e.w === 'CC' || e.w === 'PC'))) {
        if ((e.do === 'destroy' && e.what === 'the Collider' && !isTrigger(e))) v += e.if && !meetsAnyCore(e.if) ? 1 : 3;
        if (e.is === 'unstoppable') v += 3;
        if (e.w === 'before:destroyed' && e.instead && e.role === 'pong') v += 2;
      }
      if (rawEffects(cr, null).some(e => e.w === 'IN')) v += 1.5;
      // keep cards back for Blocking: each card spent costs a little, and a near-empty hand costs a lot
      const used = cardsOf(cr).length, rd = AI.rdm(game, 'pong'), left = handSize - (rd === true ? 1 : rd === 'boo' ? used - cr.boo.length : used);
      v -= (rd === true ? 1 : rd === 'boo' ? used - cr.boo.length : used) * 0.9;
      if (handSize) v -= left >= 3 ? 0 : left === 2 ? 1.5 : left === 1 ? 4 : 9;
      return v;
    };
  },
  target(game, req) {
    const me = req.player, P = game.pong;
    let power = 0, unb = false;
    try { if (P && P.cr && P.cr.core) { const r = calc(game, P.cr, null, PH.OPPOSED); power = r.power; unb = r.unblockable; } } catch (e) { /* keep defaults */ }
    let best = null;
    for (const id of req.options) {
      const v = req.reason === 'replayFor'
        ? -game.players[id].hand.length                       // pick the helper least able to build me something weak… just the weakest hand
        : SMART.evAgainst(game, me, id, power, unb, SMART.blockSamples(game, me, id)) + game.players[id].coll.length * 0.4;
      if (!best || v > best.v + 1e-9) best = { id, v, ties: [id] };
      else if (Math.abs(v - best.v) <= 1e-9) best.ties.push(id);
    }
    // equal targets: pick one at random (from the game's seed), never the lowest seat by default
    return best.ties.length > 1 ? best.ties[Math.floor(game.rng() * best.ties.length)] : best.id;
  },
  // a Block is worth what its outcome is worth; if it Destroys the Puck it becomes my Puck, so its own power matters too
  blockScorer(game, me, pong, handSize) {
    const targets = game.players.filter(p => p.id !== me).map(p => ({ id: p.id, s: SMART.blockSamples(game, me, p.id, 16) }));
    return cr => {
      const o = predictOutcome(game, pong, cr);
      let v = { pongDestroyed: 6, redirect: 8, deflect: 6, both: 5, blockDestroyed: -50 }[o] ?? 0;
      if (o === 'deflect' && game.deflectTarget(me) === me) v = -50;
      if (o === 'pongDestroyed') {
        let pw = 0; try { pw = calc(game, cr, null, PH.PLAY).power; } catch (e) { /* ignore */ }
        let best = -Infinity; for (const t of targets) best = Math.max(best, SMART.evAgainst(game, me, t.id, pw, false, t.s));
        v += Math.max(-4, best * 0.5);
      }
      const rdb = AI.rdm(game, 'block'), nc = cardsOf(cr).length; const left = handSize - (rdb === true ? 1 : rdb === 'boo' ? nc - cr.boo.length : rdb === 'aside' ? nc - Math.min(game.opts.redrawMods === 'hand1' ? 1 : (game.opts.redrawCap || 1), nc - 1) : nc);
      v -= left >= 2 ? 0 : left === 1 ? 2 : 5;
      return v;
    };
  },
  // how bad Taking the Hit is: every other player Collects, so it hurts most when someone is close to winning
  hitValue(game, me) {
    const others = game.players.filter(p => p.id !== me);
    const close = Math.max(...others.map(p => p.coll.length));
    return -10 - close * 1.5;
  },
};

