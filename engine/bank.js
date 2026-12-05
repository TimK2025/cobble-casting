// ── The Bank: engine side (prototype, Tim 2026-12-01/02) ──
// Design record: bank-design-notes.md. The cards' Bank lines are in cards/bank-cards.js. The Bank's rules inside
// the turn (bank shots as targets, Bank hooks, Spend, Skeleton, Run on the Bank, the Purse, the Kit deal) are
// written into the Game methods they belong to (engine/game.js); its Power rules into calc (engine/power.js).
const BANK_FX0 = {}, BANK_EFF0 = {};
let BANK_ON = false;
function setBankCards(on) {
  BANK_ON = !!on;
  for (const [id, [lines, effs]] of Object.entries(BANK_CARDS)) {
    const d = DEFS[id]; if (!d) continue;
    if (!(id in BANK_FX0)) { BANK_FX0[id] = d.fx.slice(); BANK_EFF0[id] = (EFFECTS[id] || []).slice(); }
    d.fx = on ? [...BANK_FX0[id], ...lines] : BANK_FX0[id].slice();
    EFFECTS[id] = on ? [...BANK_EFF0[id], ...effs] : BANK_EFF0[id].slice();
  }
}
const hasBankFx = c => c && !c.faceDown && (EFFECTS[c.def.id] || []).some(e => e.w === 'K' || e.w === 'KT' || e.w === 'KC');
// a player's Bank limit: the game's cap (Rink and game setting), +1 with the Strongbox
const bankRoom = (g, pid) => { if (g.opts.bankCap == null) return Infinity; const p = g.players[pid]; return g.opts.bankCap + (p.kit === 'strongbox' ? 1 : 0) - p.bank.length; };
function bankPut(g, pid, c, blind = false) { if (bankRoom(g, pid) <= 0) return false; c.faceDown = false; if (blind) c.bankBlind = true; else delete c.bankBlind; g.players[pid].bank.push(newCreation(c, 'bank', pid)); return true; }
const isBlind = cob => !!(cob && cob.core && cob.core.bankBlind);

// ── Bank characters (Tim, 2026-12-02): one Effect each; only dealt at random in Bank games ──
const BANK_CHARACTERS = [
  { id: 'mott', name: 'Mott', el: 'earth', blurb: 'Puts something by every Rally, just in case.', hook: 'rallyStart', moment: 'On Rally Start', text: 'Optional: Bank a card from your hand.', fx: ['when', '{{lead-rallystart}} On Rally Start, {{optional}} Optional: {{bank}} Bank a card from your {{held}} hand.'], bankKind: 'saver', eff: {} },
  { id: 'ysolde', name: 'Ysolde', el: 'cold', blurb: 'Keeps her savings behind ice. Shoot at them if you dare.', hook: 'always', pos: 'bank', moment: 'Always · Bank', text: 'Your Banked cards: +2 Raw Power.', fx: ['bank', 'Your {{bank}} Banked cards: {{plus}}{{power}}{{power}}'], bankKind: 'vault', eff: { n: 2 } },
  { id: 'carrick', name: 'Carrick', el: 'air', blurb: 'Plays the rails. Every Bank on the table is a cushion to him.', hook: 'always', moment: 'Always', text: 'When your Puck is Deflected off a Bank, you choose where it goes.', fx: ['continuous', 'When your {{pong}} Puck is {{deflect}} Deflected off a {{bank}} Bank, you choose where it goes.'], bankKind: 'carom', eff: {} },
  { id: 'penn', name: 'Penn', el: 'fate', blurb: 'Lets the Bank do the work.', hook: 'rallyStart', moment: 'On Rally Start', text: 'If your Bank holds 3+ cards, Draw 1.', fx: ['when', '{{lead-rallystart}} On Rally Start, if your {{bank}} Bank holds 3+ cards, {{draw}} Draw 1.'], bankKind: 'investor', eff: {} },
];
for (const c of BANK_CHARACTERS) {
  PERSONAS[c.id] = Object.assign({ custom: true, character: true, bankOnly: true }, c);
  PERSONA_IDS.push(c.id);
}
const BANK_KIT = {
  strongbox: ['Strongbox', 'Body', 'Always: your Bank holds 1 more card (capped games).'],
  purse: ['Purse', 'Waist', 'On Take the Hit, Optional: Bank a card from your hand.'],
  signet: ['Signet glove', 'Hand', 'One-time: when you Cobble, one Banked card may be the Core (still two cards from hand). Then it flips face down.'],
};

// the game's minimum deck (Tim, 2026-12-02): 20 cards per player, never fewer than 60. Bigger decks are allowed:
// the New game setting adds 20, 40 or 60. (Behind it: the 2026-12-02 grid by hand size, players and Bank setting —
// bank-design-notes.md; at 6 players, hand 7 and an unlimited Bank, 120 ran out in 1 of 48 games.)
const deckMinimum = n => Math.max(60, 20 * n);
function autoDeckSize(g) { return deckMinimum(g.players.length) + (g.opts.deckExtra || 0); }
// Banked "Always" lines reach the owner's own Pucks and Blocks
function bankBuffs(game, cr) {
  const out = [];
  if (!game || !game.opts || !game.opts.bank || !cr || cr.owner == null || !['pong', 'block'].includes(cr.role)) return out;
  const p = game.players && game.players[cr.owner]; if (!p || !p.bank) return out;
  for (const cob of p.bank) if (!isBlind(cob)) for (const c of visibleCards(cob)) for (const e of (EFFECTS[c.def.id] || [])) if (e.w === 'K' && e.k === 'bankBuff' && e.role === cr.role) out.push([c, e]);
  return out;
}

// bank-shot targets ride in the target list as codes: 1000 + seat × 100 + the card's place in that seat's Bank;
// seat 99 = the Arena's Bank (Tim, 2026-12-02: no one may Spend Arena Banked cards without a specific Effect, but anyone may bank-shoot them)
const ARENA_SEAT = 99;
const isBankCode = id => typeof id === 'number' && id >= 1000;
const bankCode = (pid, i) => 1000 + pid * 100 + i;
const bankDecode = code => ({ pid: Math.floor((code - 1000) / 100), i: code % 100 });
function bankList(game, pid) { return pid === ARENA_SEAT ? (game.arenaBank || []) : (game.players[pid] && game.players[pid].bank) || []; }
function bankCob(game, code) { const { pid, i } = bankDecode(code); return bankList(game, pid)[i] || null; }
function bankCobName(cob, viewer) { return cob && cob.core ? (isBlind(cob) && viewer !== cob.owner ? 'face-down card' : cob.core.def.name + (isBlind(cob) ? ' (blind)' : '')) : '—'; }
const bankOwnerName = (g, pid) => pid === ARENA_SEAT ? 'the Arena' : g.pname(pid);

Object.assign(Game.prototype, {
  aimName(t) { const P = this.pong, B = P && P.bankCob; return B ? `${P.bankOwner === ARENA_SEAT ? "the Arena" : this.pname(t) + "'s"} Banked ${bankCobName(B)}` : this.pname(t); },
  bankCount() { return this.players.reduce((a, p) => a + (p.bank || []).length, 0) + (this.arenaBank || []).length; },
  *bankDeposit(pid, why, purpose) {
    const p = this.players[pid];
    if (!p.hand.length || bankRoom(this, pid) <= 0) return false;
    const [c] = yield* this.chooseCards(pid, p.hand, `${why}: choose a card to Bank`, 1, 'bank');
    if (!c) return false;
    const blind = yield* this.choose(pid, `Bank ${c.def.name} face up (its Bank lines work) or face down (blind: hidden, no Power and no Effects until revealed)?`, [{ label: 'Face up', value: false }, { label: 'Face down (blind)', value: true }], 'bankFace');
    p.hand.splice(p.hand.indexOf(c), 1); bankPut(this, pid, c, blind);
    this.stats.banked = (this.stats.banked || 0) + 1; if (blind) this.stats.blind = (this.stats.blind || 0) + 1;
    yield* this.note(`${why}: ${p.name} Banks ${blind ? 'a card face down' : c.def.name}.`, 'cast');
    return true;
  },
  // the Bank round (Tim, 2026-12-02): at the start of the game and after each Rally's Collect, round the table,
  // every player with cards in hand may Bank one of them
  *bankRound(start, when) {
    const n = this.players.length;
    if (when === 'start') yield* this.arenaFill();
    for (let k = 0; k < n; k++) {
      const pid = this.leftOf(start, k), p = this.players[pid];
      if (!p.hand.length || bankRoom(this, pid) <= 0) continue;
      const yes = yield* this.choose(pid, `${when === 'start' ? 'Start of the game' : 'End of the Rally'}: Bank a card from your hand? Banked cards stay all game, and can be added to any Cob you Cobble as Modifiers.`, [{ label: 'Bank a card', value: true }, { label: 'No', value: false }], 'bankDeposit:' + when);
      if (yes) yield* this.bankDeposit(pid, when === 'start' ? 'Start of the game' : 'End of the Rally', 'bank');
    }
    if (when === 'end') yield* this.arenaFill();
  },
  // The Reserve / Common Bank: the Arena keeps 3 cards Banked, topped up from the deck
  *arenaFill() {
    if (!['reserve', 'common'].includes(this.opts.bankArena)) return;
    this.arenaBank = this.arenaBank || [];
    const got = [];
    while (this.arenaBank.length < 3) { const t = this.drawTop(); if (!t) break; t.faceDown = false; this.arenaBank.push(newCreation(t, 'bank', null)); got.push(t.def.name); }
    if (got.length) yield* this.note(`The Arena Banks ${got.join(', ')}.`, 'info');
  },
  // On Rally Start: from the Server round to the left, each player's persona → Kit → Banked triggers
  *rallyStartBank(server) {
    for (let k = 0; k < this.players.length; k++) {
      const pid = this.leftOf(server, k);
      yield* this.personaHooks(pid, 'rallyStart');
      yield* this.bankHooks(pid, 'rallyStart');
    }
  },
  // a player's Banked triggers for one moment; several at once: that player picks the order, each fires once
  *bankHooks(pid, hook) {
    const p = this.players[pid]; if (!this.opts.bank || !p.bank || !p.bank.length) return;
    let left = [];
    for (const cob of p.bank) if (!isBlind(cob)) for (const c of visibleCards(cob)) for (const e of (EFFECTS[c.def.id] || [])) if (e.w === 'KT' && e.on === hook) left.push([cob, c, e]);
    while (left.length) {
      let i = 0;
      if (left.length > 1) i = yield* this.choose(pid, 'Which of your Banked Effects goes next?', left.map(([, c], j) => ({ label: c.def.name, value: j })), 'hookOrder');
      const [cob, c, e] = left[i]; left = left.filter((_, j) => j !== i);
      if (p.bank.includes(cob)) yield* this.fireBank(pid, cob, c, e);
    }
  },
  *fireBank(pid, cob, c, e) {
    const who = this.pname(pid);
    if (e.k === 'bankDraw') {
      const got = this.draw(pid, e.n || 1);
      if (got) yield { type: 'tick', label: 'deal', pid };
      yield* this.note(`${c.def.name} (${who}'s Bank) · On Rally Start: ${got ? 'Draws 1' : 'nothing left to Draw'}.`, 'info');
    } else if (e.k === 'bankHoard') {
      if (bankRoom(this, pid) <= 0) return;
      const yes = yield* this.choose(pid, `${c.def.name} (Banked): Pull ${e.n} from the deck and Bank 1?`, [{ label: 'Yes', value: true }, { label: 'No', value: false }], 'optional:bankHoard');
      if (!yes) return;
      const got = this.pull(e.n || 2, 'deck');
      if (!got.length) return;
      const [t] = yield* this.chooseCards(pid, got, `${c.def.name}: choose a card to Bank`, 1, 'strong');
      this.releasePulled(got); bankPut(this, pid, t);
      this.toDiscard(got.filter(x => x !== t));
      yield* this.note(`${c.def.name} (${who}'s Bank) hoards ${t.def.name}.`, 'info');
    }
  },
  // a bank shot: a Receive with no On Receive, no-hand check, draw, Incoming or Immediate — straight to Collide,
  // with the Banked card in the Block's place. Only its Bank-marked lines work.
  *bankShot() {
    const P = this.pong, ownerSeat = P.bankOwner, arena = ownerSeat === ARENA_SEAT, B = P.bankCob, shooter = P.from;
    const list = bankList(this, ownerSeat), ownerName = bankOwnerName(this, ownerSeat);
    P.bankCob = null; P.bankOwner = null;
    this.receives++; this.stats.receives++; this.stats.bankShots = (this.stats.bankShots || 0) + 1;
    if (arena) this.stats.arenaShots = (this.stats.arenaShots || 0) + 1;
    this.step = 6;
    yield* this.note(`Bank shot! The Puck hits ${arena ? "the Arena's" : ownerName + "'s"} Banked ${isBlind(B) ? 'face-down card' : bankCobName(B)}.`, 'info');
    let revealKill = false;
    if (isBlind(B)) {   // revealed when hit, before the Collide: its Power and Bank lines count from here
      delete B.core.bankBlind; this.stats.revealed = (this.stats.revealed || 0) + 1;
      yield* this.note(`It's revealed: ${B.core.def.name}.`, 'info');
      for (const e of (EFFECTS[B.core.def.id] || [])) if (e.w === 'KR' && e.k === 'revealDestroy') { revealKill = true; yield* this.note(`${B.core.def.name} · When Revealed: Destroys the Puck!`, 'big'); }
    }
    const r = revealKill ? { pd: true, bd: false, notes: [] } : collideResult(this, P.cr, B);
    for (const n of r.notes) yield* this.note(n.replace(/the Block/g, 'the Banked card'), 'info');
    let pd = r.pd, bd = r.bd;
    if (!pd && !bd) {
      const { p: pc, b: bc } = calcPair(this, P.cr, B, PH.PVP);
      yield* this.note(`Power vs. Power: Puck ${pc.power} vs Banked card ${bc.power} Total Power.`, 'pvp');
      if (bc.power > pc.power) pd = true;
      else if (bc.power * 2 < pc.power) bd = true;
    }
    if (bd) {
      list.splice(list.indexOf(B), 1); this.discardCreation(B);
      this.stats.bankSpent = (this.stats.bankSpent || 0) + 1;
      yield* this.note(`${arena ? "The Arena's" : ownerName + "'s"} Banked ${bankCobName(B)} is Destroyed — Spent to the discard.`, 'bad');
    }
    this.step = 0;
    // the Arena has no seat: a stopped Puck goes back to the shooter, who Serves again; a Deflect is measured from the shooter
    const ref = arena ? shooter : ownerSeat;
    if (pd) {
      this.stats.outcomes.bankStop = (this.stats.outcomes.bankStop || 0) + 1;
      yield* this.note(`The Bank stops the Puck — ${this.pname(ref)} draws and Serves.`, 'big');
      this.discardCreation(P.cr); this.pong = null;
      yield* this.tick('outcome');
      yield* this.serve(ref, true);
      return {};
    }
    this.stats.outcomes.bankDeflect = (this.stats.outcomes.bankDeflect || 0) + 1;
    yield* this.pongMoved();
    let t = this.deflectTarget(ref);   // as if the Bank's owner were the Receiver: never back to the owner
    const sp = this.personaOf(shooter);
    if (sp && sp.bankKind === 'carom') {   // Carrick: you choose where it goes
      const ex = arena ? [shooter] : [ownerSeat, shooter];
      if (this.players.length > ex.length) { t = yield* this.chooseTarget(shooter, 'carom', ex); yield* this.note(`${sp.name} (${this.pname(shooter)}) plays the carom.`, 'info'); }
    }
    P.from = ref; P.to = t;
    yield* this.note(`The Puck is Deflected off the Bank to ${this.pname(t)}.`, 'serve', { t: 'deflect', from: arena ? shooter : ownerSeat, to: t });
    yield* this.tick('outcome');
    return {};
  },
});
// Skeleton: When Destroyed, Bank this card instead (of going to the discard). The outcome marks each visible
// Skeleton in a Destroyed Cob; when that card reaches the discard it goes to its owner's Bank instead.
function bankMarkSaves(g, cr) {
  if (!BANK_ON || !cr || !cr.core || cr.owner == null) return;
  for (const c of visibleCards(cr)) if ((EFFECTS[c.def.id] || []).some(e => e.k === 'bankSave')) c.bankSaveTo = cr.owner;
}
