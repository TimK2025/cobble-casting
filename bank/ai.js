// computer players
const bankAIchoose0 = AI.choose, bankAIcards0 = AI.cards, bankAItarget0 = AI.target;
AI.choose = function (game, req) {
  if (req.purpose === 'bankFace') { const m = /^Bank (.+) face up/.exec(req.prompt || ''); const h = game.players[req.player]; const c = [...h.hand].find(x => m && x.def.name === m[1]); return !(c && (EFFECTS[c.def.id] || []).some(e => e.w === 'K' || e.w === 'KT')); }
  if (req.purpose === 'bankDeposit:end') return true;   // after the Collect: hands refill, so a deposit costs nothing
  if (req.purpose === 'bankDeposit:start') return game.players[req.player].hand.some(hasBankFx);   // at the start it costs a hand card

  return bankAIchoose0.call(AI, game, req);
};
AI.cards = function (game, req) {
  if (req.purpose === 'bank') {
    const cs = req.cards.slice().sort((a, b) => (hasBankFx(b) - hasBankFx(a)) || (b.def.base - a.def.base));   // Bank lines first, then the strongest Modifier for later
    return cs.slice(0, req.count).map(c => c.uid);
  }
  return bankAIcards0.call(AI, game, req);
};
AI.target = function (game, req) {
  const codes = req.options.filter(isBankCode);
  if (!codes.length) return bankAItarget0.call(AI, game, req);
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
  return players.length === 1 ? players[0] : bankAItarget0.call(AI, game, { ...req, options: players });
};

// withdrawals: build from hand first, then add Banked cards as Strengthens where they change the result
const bankAIconstruct0 = AI.construct;
const OUT_RANK = { pongDestroyed: 4, redirect: 3, deflect: 2, both: 2, blockDestroyed: 0, unblockable: 0 };
AI.construct = function (game, req) {
  const bank = req.bankCards || [];
  const base = bankAIconstruct0.call(AI, game, bank.length ? { ...req, bankCards: undefined } : req);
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
};

