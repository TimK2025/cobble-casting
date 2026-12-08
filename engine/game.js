// ----- the game ------------------------------------------------------------
import { CARD_DATA, CLASSIC4, EFFECTS, STANDARD_RECIPE, STD_T1_RARITY } from '../cards/index.js';
import { PERSONAS, PERSONA_IDS, tutorialStages } from './personas.js';
import { holds, puckHolds } from './conditions.js';
import {
  PH, activeEffects, activeImmediates, calc, calcPair, cardsOf, collideResult, compOf,
  effSrc, hasEffect, isBlind, mulberry32, newCreation, powerVsPower, removeFromCreation,
  replaceCard, selfDestroyed, setMonoTraining, visibleCards
} from './power.js';
import {
  ARENA_SEAT, BANK_KIT, BANK_ON, autoDeckSize, bankCob, bankCobOf, bankCode, bankDecode, bankList, bankMarkSaves,
  bankPut, bankRoom, isBankCode, setBankCards
} from './bank.js';
import { fromChoice, withChoices } from './choices.js';
import { view } from './view.js';
import { preview } from './preview.js';
import { runEffect, verbContext } from './verbs.js';

// the outcomes the play-by-play announces (the others are reported by their own events)
const ANNOUNCED_OUTCOMES = new Set(['pongDestroyed', 'redirect', 'deflect', 'blockDestroyed', 'both', 'unblockable']);
// drawing rule (2026-11-21): 'receive' = Receiving opens with the no-hand check, then Draw 1; Cobs need 2+ cards
function drawRuleOpts(r) { return r === 'receive' ? { redrawMods: false, receiveDraw: 'top', minCob: 2 } : { redrawMods: r === 'modified' ? 'hand1' : false }; }
export class Game {
  constructor(opts) {
    this.opts = Object.assign({ seed: Date.now() % 1e9, deflectBand: 2, deckMode: 'basic60', boostMode: 'per', startHand: 5, redrawMods: 'hand1', bandRule: 'half' }, opts);
    // the game ends as soon as anyone has Collected one more card than there are players (2 players: 3, 3 players: 4, …)
    if (this.opts.collectTarget == null) this.opts.collectTarget = this.opts.players.length + 1;
    // the drawing rule by name (the table's setup gives it this way): 'receive' · 'modified' · 'none'
    if (this.opts.drawRule) Object.assign(this.opts, drawRuleOpts(this.opts.drawRule));
    // rules that change the cards themselves: one-Element Training cards (on unless turned off) and the Bank's card lines
    setMonoTraining(this.opts.monoT1 ?? true);
    setBankCards(!!this.opts.bank);
    this.rng = mulberry32(this.opts.seed);
    this.players = this.opts.players.map((p, i) => ({ id: i, name: p.name, ai: !!p.ai, level: p.level || this.opts.aiLevel || 'clever', hand: [], aside: [], coll: [], persona: null, bank: [] }));
    this.deck = []; this.discard = []; this.pulled = [];
    this.pong = null; this.block = null;
    this.log = []; this.step = 0; this.rallyNo = 0; this.receives = 0;
    this.over = false; this.uid = 0; this.asking = null; this.checks = new WeakMap(); this.flags = {};
    this.stats = { rallies: 0, receives: 0, outcomes: {}, noWins: 0 };
    this.buildDeck();
    // personas: chosen per player, or 'random' (dealt from the personas no one else chose)
    const taken = this.opts.players.map(p => PERSONAS[p.persona] ? p.persona : null);
    const nameFromChar = () => this.players.forEach((pl, i) => { if (!pl.name && pl.persona && PERSONAS[pl.persona]) pl.name = PERSONAS[pl.persona].name; if (!pl.name) pl.name = 'Player ' + (i + 1); });
    this.opts.players.forEach((p, i) => {
      if (taken[i]) { this.players[i].persona = taken[i]; return; }
      if (p.persona !== 'random') return;
      const ids = PERSONA_IDS.filter(id => this.opts.bank || !PERSONAS[id].bankOnly);
      const free = ids.filter(id => !taken.includes(id));
      const pick = (free.length ? free : ids)[this.rand((free.length ? free : ids).length)];
      this.players[i].persona = pick; taken[i] = pick;
    });
    nameFromChar();   // a seat with no name of its own is the character sitting there
  }
  puckUnblockable() { return !!(this.pong && this.pong.cr && this.block && calcPair(this, this.pong.cr, this.block, PH.OPPOSED).p.unblockable); }
  personaOf(pid) { const p = this.players[pid]; return p && p.persona ? PERSONAS[p.persona] : null; }
  // every Effect of this player's that falls in this beat; if there are several the player orders them, and each fires once
  *personaHooks(pid, hook, ctx = {}) {
    const mine = [];
    const pe = this.personaOf(pid);
    if (pe && pe.hook === hook && (!pe.pos || !ctx.role || pe.pos === ctx.role)) mine.push(this.players[pid].persona);
    let left = mine.slice();
    while (left.length) {
      let id = left[0];
      if (left.length > 1) id = yield* this.choose(pid, 'Which of your Effects goes next?', left.map(x => ({ label: PERSONAS[x].name, value: x })), 'hookOrder');
      left = left.filter(x => x !== id);
      yield* this.firePersona(pid, id, ctx);
    }
    // Persona → (Kit) → Bank: a player's Banked On Receive lines come after their persona's
    if (this.opts.bank && hook === 'receiving') yield* this.bankHooks(pid, 'receiving');
  }
  *firePersona(pid, id, ctx) {
    const P = PERSONAS[id], who = this.pname(pid);
    if (P && P.bankKind === 'saver') {
      if (!this.players[pid].hand.length || bankRoom(this, pid) <= 0) return;
      const yes = yield* this.choose(pid, `${P.name}: On Rally Start, Bank a card from your hand?`, [{ label: 'Yes', value: true }, { label: 'No', value: false }], 'optional:saver');
      if (yes) yield* this.bankDeposit(pid, P.name, 'bank', { persona: id });
      return;
    }
    if (P && P.bankKind === 'investor') {
      if (this.players[pid].bank.length < 3) return;
      const got = this.draw(pid, 1); if (got) yield { type: 'tick', label: 'deal', pid };
      yield* this.note({ k: 'investor', persona: id, seat: pid, n: this.players[pid].bank.length, got: !!got }, 'info', { t: 'persona', pid });
      return;
    }
    if (P && P.bankKind) return;   // Ysolde and Carrick are Always: they work in calc and in the bank shot
    if (P && P.custom) {   // a player's own persona: Place from the deck when Cobbling, or Replace when Receiving
      const e = P.eff;
      if (e.kind === 'place') {
        const cr = ctx.cr;
        if (!cr || !cr.core || cr.destroyed) return;
        if (e.with && !this.calc(cr, null, PH.PLAY).view.has(e.with)) return;
        const t = this.drawTop(); if (!t) return;
        if (e.place === 'boo') t.faceDown = true;
        t.playDone = true; cr[e.place].push(t);
        yield* this.note({ k: 'myPlace', persona: id, seat: pid, el: e.with || null, place: e.place, card: e.place === 'boo' ? null : t.def.id }, 'info', { t: 'persona', pid });
      } else if (e.kind === 'replace') {
        const hand = this.players[pid].hand;
        if (!hand.length) return;
        if (e.against && !(this.pong && this.pong.cr && this.calc(this.pong.cr, null, PH.PLAY).view.has(e.against))) return;
        const yes = yield* this.choose(pid, `${P.name}: Discard ${e.n > 1 ? e.n + ' cards' : 'a card'}, then Draw ${e.n > 1 ? e.n : ''}?`, [{ label: 'Yes', value: true }, { label: 'No', value: false }], 'optional:me');
        if (!yes) return;
        const cs = yield* this.chooseCards(pid, hand, `${P.name}: choose ${e.n > 1 ? e.n + ' cards' : 'a card'} to Discard`, Math.min(e.n || 1, hand.length), 'weak');
        if (!cs || !cs.length) return;
        for (const c of cs) { hand.splice(hand.indexOf(c), 1); } this.toDiscard(cs);
        const got = this.draw(pid, cs.length);
        yield* this.note({ k: 'myReplace', persona: id, seat: pid, cards: cs.map(c => c.def.id), got: !!got }, 'info', { t: 'persona', pid });
      }
      return;
    }
    if (id === 'calida') {
      const cr = ctx.cr;
      if (!cr || !cr.core || cr.destroyed) return;
      if (!this.calc(cr, null, PH.PLAY).view.has('fire')) return;
      const t = this.drawTop();
      if (!t) return;
      t.faceDown = true; t.playDone = true; cr.boo.push(t);
      yield* this.note({ k: 'calida', persona: id, seat: pid }, 'info', { t: 'persona', pid });
    } else if (id === 'lecta') {
      const hand = this.players[pid].hand;
      if (!hand.length) return;
      const yes = yield* this.choose(pid, `${P.name}: Discard a card, then Draw?`, [{ label: 'Yes', value: true }, { label: 'No', value: false }], 'optional:lecta');
      if (!yes) return;
      const [c] = yield* this.chooseCards(pid, hand, `${P.name}: choose a card to Discard`, 1, 'weak');
      if (!c) return;
      hand.splice(hand.indexOf(c), 1); this.toDiscard([c]);
      const got = this.draw(pid, 1);
      yield* this.note({ k: 'lecta', persona: id, seat: pid, card: c.def.id, got: !!got }, 'info', { t: 'persona', pid });
    }
  }
  // -- utilities
  rand(n) { return Math.floor(this.rng() * n); }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = this.rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  mk(def) { return { uid: ++this.uid, def, faceDown: false }; }
  pname(pid) { return this.players[pid].name; }
  // the log records events as data (engine contract, stage 2): ev = { k: kind, …who, which cards, numbers }. Seats are
  // numbers, cards are their ids, a Cob is cobOf(cr). The words are narrate/lines.js's: front ends word each event.
  say(ev, kind = 'info', anim = null) { this.log.push({ ev, kind, rally: this.rallyNo, step: this.step, anim, n: this.log.length }); }
  // log an event and give the table a beat so the UI can show it
  // anim: a hint for the table view (who threw the Puck where, a collision, a hit…); the rules never read it
  *note(ev, kind = 'info', anim = null) { this.say(ev, kind, anim); yield { type: 'tick', label: 'note', kind }; }
  // a Cob as it stands now: card ids (null for a face-down card) and the number of Boosts
  cobOf(cr) { if (!cr || !cr.core) return null; const id = c => c.faceDown ? null : c.def.id; return { core: id(cr.core), str: cr.str.map(id), enh: cr.enh.map(id), boo: cr.boo.length }; }
  // where a Puck is sent: a seat, or (a bank shot) a Banked card: { seat } or { seat, bank: owner seat or 'arena', cob }
  aimOf(t) { const P = this.pong, B = P && P.bankCob; return B ? { seat: t, bank: P.bankOwner === ARENA_SEAT ? 'arena' : t, cob: bankCobOf(B) } : { seat: t }; }
  other(pid) { return this.players.filter(p => p.id !== pid).map(p => p.id); }
  leftOf(pid, k = 1) { return (pid + k) % this.players.length; }

  buildDeck() {
    const pool = CARD_DATA.filter(d => d.rarity !== 'Foundation' && !d.jumbo && !d.training && !d.standard && !d.rink && !d.tutorial);
    let defs;
    if (this.opts.deckMode === 'rink' && this.opts.rinkPool) {
      // a Rink's own pool (Campaign): a base pool, minus exclusions, plus the Rink's signature cards; its lean is a weighting
      const R = this.opts.rinkPool, w = R.weight || 3, ex = new Set(R.exclude || []);
      const leans = d => (R.els || []).some(el => (d.fullComp || d.comp).includes(el)) || (EFFECTS[d.id] || []).some(e => (R.kinds || []).includes(e.k));
      const weightOf = d => d.rink ? w : leans(d) ? w : 1;
      const pick = (bag, n) => bag.map(d => [d, Math.pow(this.rng(), 1 / weightOf(d))]).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
      const sig = CARD_DATA.filter(d => d.rink === R.id);
      if (R.base === 'training') defs = pick([...CARD_DATA.filter(d => d.training && !ex.has(d.name)), ...sig], 60);
      else {
        const rar = d => d.training ? STD_T1_RARITY[d.name] : d.rarity;
        const all = [...CARD_DATA.filter(d => (d.training || d.standard) && !ex.has(d.name)), ...sig];
        defs = [];
        for (const [r, n] of STANDARD_RECIPE) defs.push(...pick(all.filter(d => rar(d) === r), n));
      }
      this.poolSize = (R.base === 'training' ? CARD_DATA.filter(d => d.training && !ex.has(d.name)).length : CARD_DATA.filter(d => (d.training || d.standard) && !ex.has(d.name)).length) + sig.length;
    } else if (this.opts.deckMode === 'training') {
      defs = CARD_DATA.filter(d => d.training);
    } else if (this.opts.deckMode === 'standard') {
      // 120-card Standard pool (Training T1 + Standard S1); a game pulls a fixed count of each rarity at random
      const rar = d => d.training ? STD_T1_RARITY[d.name] : d.rarity;
      const all = CARD_DATA.filter(d => d.training || d.standard);
      defs = [];
      for (const [r, n] of STANDARD_RECIPE) defs.push(...this.shuffle(all.filter(d => rar(d) === r)).slice(0, n));
    } else if (this.opts.deckMode === 'pool') {
      defs = CARD_DATA.filter(d => !d.training && !d.standard && !d.rink && !d.tutorial);
    } else {
      // Basic 60 recipe from the Game Design Bible: all 12 Core cards, then by type and rarity
      const core = CARD_DATA.filter(d => d.rarity === 'Foundation');
      const chosen = [];
      for (const [type, rar, n] of BASIC60_RECIPE) {
        const bag = pool.filter(d => (type === 'Legendary' ? d.rarity === 'Legendary' : d.type === type && d.rarity === rar) && !chosen.includes(d));
        this.shuffle(bag);
        chosen.push(...bag.slice(0, n));
      }
      // each player beyond five adds a 14-card pack in the same spirit (Spells 3/2/1, Creatures 3/2, Items 2/1)
      const extra = Math.max(0, this.players.length - 5);
      for (let k = 0; k < extra; k++) for (const [type, rar, n] of EXTRA_PACK_RECIPE) {
        const bag = this.shuffle(pool.filter(d => d.type === type && d.rarity === rar && !chosen.includes(d)));
        chosen.push(...bag.slice(0, n));
      }
      const target = this.opts.deckSize || (this.opts.deckAuto && autoDeckSize(this)) || (60 + extra * (this.opts.extraPerPlayer || 14));
      if (target < core.length + chosen.length) chosen.length = Math.max(0, target - core.length);
      // top up from the rest of the pool if any slot ran short
      const rest = this.shuffle(pool.filter(d => !chosen.includes(d)));
      while (core.length + chosen.length < target && rest.length) chosen.push(rest.pop());
      defs = core.concat(chosen);
    }
    if (this.opts.deckMode === 'tutorial') {
      // the tutorial's stacked deck (Tim, 2026-11-26): plain cards first, then complexity added in stages.
      // The deck is drawn from the end, so the last stage listed is dealt first. Each stage is shuffled (seeded, so Resume replays it).
      // paced to about one stage per Rally: the 24 practice cards, then 5 power and 5 Collide cards, then every ability; the rest go to the bottom
      const st = tutorialStages().map(s => this.shuffle(s.slice()));
      const order = [st[0], st[1].slice(0, 5), st[2].slice(0, 5), st[3], [...st[1].slice(5), ...st[2].slice(5)]];
      this.deckList = order.flat().map(d => d.id);
      this.deck = [...order].reverse().flatMap(s => this.shuffle(s.map(d => this.mk(d))));
      this.totalCards = this.deck.length;
      return;
    }
    this.deckList = defs.map(d => d.id);
    this.deck = this.shuffle(defs.map(d => this.mk(d)));
    this.totalCards = this.deck.length;
  }

  drawTop() {
    if (!this.deck.length) {
      if (!this.discard.length) { this.starved = true; return null; }   // no cards left anywhere to draw: the game ends at the next check
      if (this.discard.length < this.players.length) this.starved = true;   // too few cards left in circulation to keep playing
      this.deck = this.shuffle(this.discard.map(c => (c.faceDown = false, c)));
      this.discard = [];
      this.say({ k: 'reshuffle' }, 'sys');
    }
    const c = this.deck.pop();
    if (!this.discard.length && this.deck.length) this.discard.push(this.deck.pop());
    return c;
  }
  takeDiscard() {
    if (!this.discard.length) {
      const t = this.drawTop();
      if (t) this.discard.push(t); else return null;
    }
    const c = this.discard.splice(this.rand(this.discard.length), 1)[0];
    if (!this.discard.length && this.deck.length) this.discard.push(this.deck.pop());
    return c;
  }
  takeFrom(src) { return src === 'discard' ? this.takeDiscard() : this.drawTop(); }
  draw(pid, n = 1) {
    let got = 0;
    for (let i = 0; i < n; i++) {
      const c = this.drawTop();
      if (!c) break;
      this.players[pid].hand.push(c); got++;
    }
    return got;
  }
  drawTo(pid, n) { const h = this.players[pid].hand; return this.draw(pid, Math.max(0, n - h.length)); }
  toDiscard(cards) {
    for (const c of cards || []) {
      // Skeleton (Bank games): a card marked to be Banked instead goes to its owner's Bank, if there's room
      if (c && c.bankSaveTo != null) {
        const to = c.bankSaveTo; delete c.bankSaveTo;
        if (bankPut(this, to, c)) { this.stats.bankSaved = (this.stats.bankSaved || 0) + 1; this.say({ k: 'skeletonSaved', card: c.def.id }, 'info'); continue; }
      }
      if (!c) continue; c.faceDown = false; c.playDone = false; this.discard.push(c);
    }
  }
  discardCreation(cr) { if (cr) this.toDiscard(cardsOf(cr)); }
  pull(n, src) {
    const out = [];
    for (let i = 0; i < n; i++) { const c = this.takeFrom(src); if (c) out.push(c); }
    this.pulled = this.pulled.concat(out);
    return out;
  }
  releasePulled(cards) {
    this.pulled = this.pulled.filter(c => !cards.includes(c));
  }
  discardPulled() { this.toDiscard(this.pulled); this.pulled = []; }

  // the table as one seat sees it (engine/view.js); seat null = a spectator
  view(seat = null) { return view(this, seat); }
  // what a Cob answer to a construct request would be: { ok, why, power, unblockable, elements, selfDestroys,
  // outcome (a Block: the forecast), puck (a Block: the incoming Puck's Total Power), couldChange (Effects still to come
  // that could change it: [{ card, when } | { persona, when }]) } (engine/preview.js)
  preview(req, ans) { const c = this.checks.get(req); return c ? preview(this, req, ans, c.pool, c.opts) : null; }
  calc(cr, oppV = null, phase = PH.PLAY) { return calc(this, cr, oppV, phase); }

  // conservation check, used by tests
  countAll() {
    let n = this.deck.length + this.discard.length + this.pulled.length;
    for (const p of this.players) n += p.hand.length + p.coll.length;
    n += cardsOf(this.pong && this.pong.cr).length + cardsOf(this.block).length;
    return n + this.bankCount();
  }

  // -- generic requests
  // every request lists its choices with ids (engine/choices.js); the answer may name a choice by its id.
  // check(answer) returns { ok: value } or { why: code }. An answer that isn't a legal choice is refused: the same
  // request comes again with rejected: { why, answer }, until a legal answer arrives. Codes (the front end words them):
  //   not-a-choice · wrong-count · no-take-hit · card-twice · exact-count · use-all · banked-core ·
  //   needs-two-hand-cards · too-few-cards · too-many-modifiers · only-boosts
  *askValid(req, check) {
    withChoices(req);
    this.asking = { seat: req.player, type: req.type, purpose: req.purpose || req.reason || null };
    for (;;) {
      const raw = yield req, a = fromChoice(req, raw), r = check(a);
      if (!('why' in r)) { delete req.rejected; this.asking = null; return r.ok; }
      this.stats.rejected = (this.stats.rejected || 0) + 1;
      req.rejected = { why: r.why, answer: raw };
    }
  }
  *tick(label) { yield { type: 'tick', label }; }

  *chooseTarget(pid, reason, exclude = [pid]) {
    // directing a Puck (serve, rollover, Redirect) in a Bank game: other players' Banked cards and the Arena's are
    // targets too, never your own (bank-shot codes: see engine/bank.js)
    if (this.opts.bank && this.pong && ['serve', 'newPong', 'redirect'].includes(reason)) {
      this.pong.bankCob = null; this.pong.bankOwner = null;
      const players = this.players.map(p => p.id).filter(id => !exclude.includes(id));
      const codes = [];
      for (const p of this.players) if (p.id !== pid) (p.bank || []).forEach((cob, i) => codes.push(bankCode(p.id, i)));
      (this.arenaBank || []).forEach((cob, i) => codes.push(bankCode(ARENA_SEAT, i)));
      if (codes.length) {
        const options = [...players, ...codes];
        const v = yield* this.askValid({ type: 'target', player: pid, options, reason }, a => options.includes(a) ? { ok: a } : { why: 'not-a-choice' });
        if (isBankCode(v)) {
          const { pid: o } = bankDecode(v);
          this.pong.bankCob = bankCob(this, v); this.pong.bankOwner = o;
          return o === ARENA_SEAT ? pid : o;   // the Puck's Receiver seat: the owner, or (the Arena) the shooter for display
        }
        return v;
      }
    }
    const options = this.players.map(p => p.id).filter(id => !exclude.includes(id));
    if (options.length === 1) return options[0];
    return yield* this.askValid({ type: 'target', player: pid, options, reason }, a => options.includes(a) ? { ok: a } : { why: 'not-a-choice' });
  }
  *chooseCards(pid, cards, prompt, count = 1, purpose = 'select', extra = {}) {
    if (!cards.length) return [];
    if (cards.length <= count) return cards.slice();
    return yield* this.askValid({ type: 'cards', player: pid, cards, prompt, count, purpose, ...extra }, a => {
      const list = Array.isArray(a) ? a : [], picked = list.map(u => cards.find(c => c.uid === u));
      if (picked.some(c => !c)) return { why: 'not-a-choice' };
      if (new Set(picked).size !== picked.length) return { why: 'card-twice' };
      return picked.length === count ? { ok: picked } : { why: 'wrong-count' };
    });
  }
  *choose(pid, prompt, options, purpose = 'choose') {
    return yield* this.askValid({ type: 'choose', player: pid, prompt, options, purpose }, a => options.some(o => o.value === a) ? { ok: a } : { why: 'not-a-choice' });
  }
  *placement(pid, card, cr) {
    return yield* this.askValid({ type: 'placement', player: pid, card, cr }, a => ['str', 'enh', 'boo'].includes(a) ? { ok: a } : { why: 'not-a-choice' });
  }

  // -- construction: build a Cob from a pool of cards
  // opts: purpose ('pong'|'block'|'replace'|'wish'), pool (array, default hand),
  //       allowHit, exact, min, mustAll, fixedCore, role
  pickUpAside(pid) { const p = this.players[pid]; if (p.aside && p.aside.length) { p.hand.push(...p.aside); p.aside = []; } }
  *construct(pid, opts) {
    const fromHand = !opts.pool;
    if (fromHand && this.opts.redrawMods === 'aside') this.pickUpAside(pid);
    const pool = opts.pool || this.players[pid].hand;
    if (!pool.length && !opts.fixedCore) return null;
    // the Bank (Tim, 2026-12-02): once a Cob from hand has its two hand cards, any Banked cards may join as Modifiers
    const bankOK = fromHand && !opts.fixedCore && this.opts.bank && ['pong', 'block', 'replace'].includes(opts.purpose);
    // your own Banked cards, plus (Common Bank Arena) the Arena's
    const bankCards = bankOK ? [...(this.players[pid].bank || []), ...(this.opts.bankArena === 'common' ? (this.arenaBank || []) : [])].map(b => b.core) : [];
    if (bankCards.length) opts = { ...opts, bankCards, signet: this.players[pid].kit === 'signet' && !this.players[pid].kitSpent };
    const vpool = bankCards.length ? pool.concat(bankCards) : pool;
    const req = { type: 'construct', player: pid, ...opts, pool, fromHand };
    this.checks.set(req, { pool: vpool, opts });   // what its answers are checked against, for preview
    // when no legal Cob can be built from this pool (e.g. an exact-count Pull), nothing can be asked: the caller falls back
    if (!opts.allowHit && !this.legalCobExists(pool, opts)) return null;
    const cr = yield* this.askValid(req, a => { const v = this.validate(a, vpool, opts); return typeof v === 'string' && v !== 'hit' ? { why: v } : { ok: v }; });
    if (cr === 'hit') return null;
    const fromBank = [];
    for (const c of cardsOf(cr)) { const i = pool.indexOf(c); if (i >= 0) pool.splice(i, 1); else if (bankCards.includes(c)) { for (const b of [this.players[pid].bank, this.arenaBank || []]) { const j = b.findIndex(x => x.core === c); if (j >= 0) b.splice(j, 1); } fromBank.push(c); } }
    if (fromBank.includes(cr.core)) { this.players[pid].kitSpent = true; yield* this.note({ k: 'signet', seat: pid, card: cr.core.def.id }, 'info'); }
    if (fromBank.length) {
      this.stats.withdrawn = (this.stats.withdrawn || 0) + fromBank.length;
      const shown = c => !(c.bankBlind && cr.boo.includes(c));   // a blind Banked card may stay hidden as a Boost (Tim, 2026-12-02)
      const rev = fromBank.filter(c => c.bankBlind && shown(c));
      yield* this.note({ k: 'withdraw', seat: pid, cards: fromBank.map(c => shown(c) ? c.def.id : null) }, 'cast');
      if (rev.length) yield* this.note({ k: 'blindRevealed', cards: rev.map(c => c.def.id) }, 'info');
      for (const c of fromBank) delete c.bankBlind;
    }
    if (!fromHand) this.releasePulled(cardsOf(cr));
    // test rule (redrawMods): when you finish Cobbling from hand, draw one card per modifier, before On Play
    // Draw 1: On Cobble, if your Cob is modified, draw 1 — done once the Cob is on the table, before On Play (resolvePlay)
    if (fromHand && this.opts.redrawMods === 'hand1' && cr.str.length + cr.enh.length + cr.boo.length > 0) cr.draw1 = pid;
    if (fromHand && this.opts.redrawMods === 'aside') {   // test rule: one card per modifier, up to the tier number, set aside face down unseen
      const n = Math.min(this.opts.redrawCap || 1, cr.str.length + cr.enh.length + cr.boo.length);
      for (let i = 0; i < n; i++) { const t = this.drawTop(); if (t) this.players[pid].aside.push(t); }
      this.stats.redrawn = (this.stats.redrawn || 0) + n;
    }
    const rdm = (this.opts.redrawMods === 'aside' || this.opts.redrawMods === 'hand1') ? false : this.opts.redrawMods === 'block' ? (opts.purpose === 'block' ? true : false) : this.opts.redrawMods;
    if (fromHand && rdm) {
      const n = rdm === 'boo' ? cr.boo.length : cr.str.length + cr.enh.length + cr.boo.length;
      for (let i = 0; i < n; i++) if (this.draw(pid, 1)) yield { type: 'tick', label: 'deal', pid };
      this.stats.redrawn = (this.stats.redrawn || 0) + n;
    }
    // these cards are arriving on the table (from hand, a Pull, or Summoning's chosen pile), so their On-Play will occur
    for (const c of cardsOf(cr)) c.playDone = false;
    cr.owner = pid;
    cr.role = opts.role || (opts.purpose === 'block' ? 'block' : 'pong');
    return cr;
  }
  // is there any legal Cob from this pool (hand cards only)? The rules that depend on which card goes where are met by
  // making every Modifier a Boost, so trying each Core with 0, 1, 2, … Boosts covers every count
  legalCobExists(pool, opts) {
    const o = { ...opts, bankCards: undefined };
    for (const core of opts.fixedCore ? [opts.fixedCore] : pool) {
      const rest = pool.filter(c => c !== core);
      for (let k = 0; k <= rest.length; k++) if (typeof this.validate({ core: core.uid, str: [], enh: [], boo: rest.slice(0, k).map(c => c.uid) }, pool, o) === 'object') return true;
    }
    return false;
  }
  // a Cob answer → the Cob, 'hit', or why it isn't legal (see askValid for the codes)
  validate(ans, pool, opts) {
    if (!ans || ans.takeHit) return opts.allowHit ? 'hit' : 'no-take-hit';
    const byUid = u => pool.find(c => c.uid === u);
    const core = opts.fixedCore || byUid(ans.core);
    if (!core) return 'not-a-choice';
    const lists = ['str', 'enh', 'boo'].map(k => (ans[k] || []).map(byUid));
    if (lists.some(l => l.some(c => !c))) return 'not-a-choice';
    const all = (opts.fixedCore ? [] : [core]).concat(...lists);
    if (new Set(all).size !== all.length) return 'card-twice';
    if (opts.exact && all.length !== opts.exact) return 'exact-count';
    if (opts.mustAll && all.length !== pool.length) return 'use-all';
    const bankSet = new Set(opts.bankCards || []), nBank = all.filter(c => bankSet.has(c)).length, nHand = all.length - nBank;
    if (bankSet.has(core) && !opts.signet) return 'banked-core';
    if (nBank && nHand < 2) return 'needs-two-hand-cards';
    if (this.opts.minCob > 1 && !opts.pool && !opts.fixedCore && nHand < Math.min(this.opts.minCob, pool.length - pool.filter(c => bankSet.has(c)).length)) return 'too-few-cards';
    if (this.opts.maxMods != null && !opts.mustAll && !opts.exact && nHand - (opts.fixedCore ? 0 : 1) > this.opts.maxMods) return 'too-many-modifiers';
    const cr = newCreation(core);
    [cr.str, cr.enh, cr.boo] = lists;
    if (visibleCards(cr).some(c => (EFFECTS[c.def.id] || []).some(e => e.k === 'onlyBoosts')) && (cr.str.length || cr.enh.length)) return 'only-boosts';
    return cr;
  }
  buildFromAnswer(ans, pool, opts) {
    const v = this.validate(ans, pool, opts);
    if (v === 'hit') return 'hit';
    if (typeof v === 'string') return null;
    return v;
  }

  // -- play effects
  *resolvePlay(cr, pid) {
    if (cr && cr.draw1 != null) {
      const who = cr.draw1; delete cr.draw1;
      if (this.draw(who, 1)) { yield { type: 'tick', label: 'deal', pid: who }; yield* this.note({ k: 'modDraw', seat: who }, 'sys'); }
      this.stats.redrawn = (this.stats.redrawn || 0) + 1;
    }
    let guard = 0;
    while (guard++ < 40) {
      if (cr.destroyed || !cr.core) break;
      const pending = visibleCards(cr).filter(c => !c.playDone && !cr.resolved.has(c.uid) && (EFFECTS[c.def.id] || []).some(e => e.w === 'PL' || e.w === 'OP'));
      if (!pending.length) break;
      let next = pending[0];
      if (pending.length > 1) {
        // the player chooses the order of Play Effects
        const v = yield* this.choose(pid, 'Which Play Effect resolves next?', pending.map(c => ({ label: c.def.name, value: c.uid, card: c })), 'playOrder');
        next = pending.find(c => c.uid === v) || pending[0];
      }
      cr.resolved.add(next.uid); next.playDone = true;
      for (const e of EFFECTS[next.def.id].filter(e => e.w === 'PL' || e.w === 'OP')) {
        if (!cardsOf(cr).includes(next) || next.faceDown || cr.destroyed) break;
        if (e.role && e.role !== cr.role) continue;
        if (e.if) {
          const other = cr.role === 'block' ? (this.pong && this.pong.cr) : null;   // Against works only while facing (a Block's On-Play)
          let sv, ov = null;
          if (other && other.core) { const r = calcPair(this, other, cr, PH.PLAY); sv = r.b.view; ov = r.p.view; } else sv = calc(this, cr, null, PH.PLAY).view;
          if (!holds(e.if, sv, ov)) continue;
        }
        if (e.w === 'OP') {
          if (e.k === 'treasure' && cr.core === next) continue;
          if (e.k === 'lich' && !(cr.str.length + cr.enh.length + cr.boo.length)) continue;
          const yes = yield* this.choose(pid, `${next.def.name}: ${e.label}?`, [{ label: 'Yes', value: true }, { label: 'No', value: false }], 'optional:' + (e.k || e.do));
          if (!yes) continue;
        }
        const r = yield* this.playEffect(cr, next, e, pid);
        if (r && r.replaced) return r.replaced;
      }
    }
    // every card now on this Cob has had its arrival; moving it later (another slot or Cob) never triggers On-Play
    for (const c of cardsOf(cr)) c.playDone = true;
    if (!cr.destroyed && selfDestroyed(this, cr)) {
      cr.destroyed = true;
      yield* this.note({ k: 'selfDestroyed', cob: this.cobOf(cr) }, 'bad');
    }
    return cr;
  }

  *replacement(cr, pid, opts, why) {
    // discard the old creation, then play a new one from opts.pool (or hand)
    const role = cr.role;
    this.discardCreation(cr);
    if (this.pong && this.pong.cr === cr) this.pong.cr = null;
    if (this.block === cr) this.block = null;
    const pool = opts.pool || this.players[pid].hand;
    let nc;
    if (!pool.length) {
      const t = this.drawTop();
      if (!t) { const dead = newCreation(null, role, pid); dead.destroyed = true; return dead; }
      nc = newCreation(t, role, pid);
      yield* this.note({ k: 'replaceFromDeck', seat: pid, card: t.def.id });
    } else {
      nc = yield* this.construct(pid, { ...opts, purpose: opts.purpose || 'replace', role, replacing: why });   // replacing: the card it replaces for (preview reads it)
      if (!nc) { const t = pool.shift(); nc = newCreation(t, role, pid); }
      else nc.cobbled = true;
    }
    nc.role = role; nc.owner = cr.owner;
    if (opts.pool) { this.discardPulled(); }
    if (this.pong && this.pong.cr === null) this.pong.cr = nc;
    if (role === 'block') this.block = nc;
    if (opts.faceDownUnless && !nc.core.def.comp.includes(opts.faceDownUnless)) {
      nc.core.faceDown = true;
      yield* this.note({ k: 'playedFaceDown', card: nc.core.def.id, el: opts.faceDownUnless });
    }
    if (this.pong && this.pong.cr === null) this.pong.cr = nc;
    if (role === 'block') this.block = nc;
    yield* this.note({ k: 'replacement', src: why, cob: this.cobOf(nc) }, 'info', { t: 'cast', role, core: nc.core && nc.core.uid });
    if (nc.cobbled) { delete nc.cobbled; yield* this.personaHooks(pid, 'cobble', { cr: nc, role }); }
    return yield* this.resolvePlay(nc, nc.owner);
  }

  *playEffect(cr, c, e, pid) {
    // an Effect written in the verb vocabulary (engine/verbs.js)
    if (e.do) { yield* runEffect(verbContext(this, cr, c, pid), e); return; }
    // deck-card Bank Effects: Play (Goblin, Fireball)
    if (e.k === 'bankDeposit') { if (BANK_ON) yield* this.bankDeposit(pid, c.def.name, 'bank', { card: c.def.id }); return; }
    if (e.k === 'spendBoosts') {
      const p = this.players[pid];
      if (p.bank.length < e.n) { yield* this.note({ k: 'spendShort', card: c.def.id }, 'sys'); return; }
      const cs = yield* this.chooseCards(pid, p.bank.map(b => b.core), `${c.def.name}: choose ${e.n} Banked cards to Spend as Boosts`, e.n, 'weak');
      for (const x of cs) { const j = p.bank.findIndex(b => b.core === x); if (j >= 0) p.bank.splice(j, 1); x.faceDown = true; cr.boo.push(x); }
      this.stats.withdrawn = (this.stats.withdrawn || 0) + cs.length;
      yield* this.note({ k: 'spend', card: c.def.id, seat: pid, n: cs.length }, 'info');
      return;
    }
    const nm = c.def.name;
    switch (e.k) {
      case 'animate': {
        const t = this.drawTop(); if (!t) return;
        const oldCore = cr.core;
        removeFromCreation(cr, c);
        if (oldCore !== c) this.toDiscard([oldCore]);
        cr.core = t; cr.str.push(c);
        yield* this.note({ k: 'animate', card: c.def.id, core: t.def.id });
        return;
      }
      case 'potion': {
        if (!this.calc(cr, null, PH.PLAY).view.has('life')) return;
        const got = this.pull(3, 'deck');
        for (const t of got) { const slot = yield* this.placement(pid, t, cr); cr[slot].push(t); this.releasePulled([t]); }
        const wasCore = cr.core === c;
        removeFromCreation(cr, c); this.toDiscard([c]);
        if (wasCore) { cr.destroyed = true; yield* this.note({ k: 'potionCore', n: got.length }, 'bad'); }
        else yield* this.note({ k: 'potion', cards: got.map(x => x.def.id) });
        return;
      }
      case 'raiseDead': {
        const got = this.pull(5, 'discard');
        if (!got.length) return;
        const [pick] = yield* this.chooseCards(pid, got, `Raise Dead: choose a discard to become the new Core`, 1, 'strong');
        this.releasePulled([pick]);
        const oldCore = cr.core;
        removeFromCreation(cr, c);
        if (oldCore !== c) this.toDiscard([oldCore]);
        cr.core = pick; cr.enh.push(c);
        this.discardPulled();
        yield* this.note({ k: 'raiseDead', card: pick.def.id });
        return;
      }
      case 'replaceSelfDeck': {
        const t = this.drawTop(); if (!t) return;
        replaceCard(cr, c, t); this.toDiscard([c]);
        yield* this.note({ k: 'replacedBy', card: c.def.id, by: t.def.id });
        return;
      }
      case 'modifyFrom': {
        const got = this.pull(e.n, e.from);
        for (const t of got) {
          const slot = e.place === 'any' ? yield* this.placement(pid, t, cr) : e.place;
          cr[slot].push(t); this.releasePulled([t]);
          yield* this.note({ k: 'addedAs', card: c.def.id, added: t.def.id, slot });
        }
        return;
      }
      case 'healing': {
        const n = this.drawTo(pid, 5);
        yield* this.note({ k: 'effectDraw', card: c.def.id, seat: pid, n });
        const hand = this.players[pid].hand;
        if (!hand.length) return;
        const [pick] = yield* this.chooseCards(pid, hand, `${nm}: choose a held card to Replace ${nm}`, 1, 'strong');
        hand.splice(hand.indexOf(pick), 1);
        replaceCard(cr, c, pick); this.toDiscard([c]);
        yield* this.note({ k: 'replacedBy', card: c.def.id, by: pick.def.id });
        return;
      }
      case 'drawReplace': {
        let n;
        if (e.drawTo) n = this.drawTo(pid, e.drawTo);
        else n = this.draw(pid, e.perCard * cardsOf(cr).length);
        yield* this.note({ k: 'drawReplace', card: c.def.id, seat: pid, n });
        return { replaced: yield* this.replacement(cr, pid, {}, c.def.id) };
      }
      case 'pullReplace': {
        const got = this.pull(e.perCard ? e.perCard * cardsOf(cr).length : e.n, e.from);
        if (!got.length) return;
        const opts = { pool: got, faceDownUnless: e.faceDownUnless };
        if (e.use === 'any') opts.min = 1; else opts.exact = Math.min(e.use, got.length);
        yield* this.note({ k: 'pulls', card: c.def.id, from: e.from === 'discard' ? 'discard' : 'deck', cards: got.map(x => x.def.id) });
        return { replaced: yield* this.replacement(cr, pid, opts, c.def.id) };
      }
      case 'pullReplaceCard': {
        const got = this.pull(e.n, e.from);
        if (!got.length) return;
        const [pick] = yield* this.chooseCards(pid, got, `${nm}: choose a card to Replace ${nm}`, 1, 'strong');
        this.releasePulled([pick]);
        replaceCard(cr, c, pick); this.toDiscard([c]); this.discardPulled();
        yield* this.note({ k: 'replacedBy', card: c.def.id, by: pick.def.id });
        return;
      }
      case 'kraken': {
        for (const o of this.other(pid)) {
          const h = this.players[o].hand;
          if (!h.length) continue;
          const [d] = yield* this.chooseCards(o, h, `Kraken: discard a card`, 1, 'weak');
          h.splice(h.indexOf(d), 1); this.toDiscard([d]);
          yield* this.note({ k: 'kraken', seat: o, card: d.def.id });
        }
        return;
      }
      case 'mending': {
        const t = this.takeDiscard(); if (!t) return;
        this.pulled.push(t);
        const [old] = yield* this.chooseCards(pid, cardsOf(cr), `Mending: which card should ${t.def.name} (a discard) Replace?`, 1, 'weakInCreation');
        this.releasePulled([t]);
        replaceCard(cr, old, t); this.toDiscard([old]);
        if (old === c) cr.resolved.add(t.uid);
        yield* this.note({ k: 'mending', card: old.def.id, by: t.def.id });
        return;
      }
      case 'mirrorSwap': {
        if (cr.role === 'block') { this.swapPending = true; yield* this.note({ k: 'swap', card: c.def.id }, 'big'); }
        return;
      }
      case 'rapidDecay': {
        const mods = cr.str.concat(cr.enh, cr.boo);
        for (const x of mods) {
          removeFromCreation(cr, x); this.toDiscard([x]);
          for (const t of this.pull(2, 'deck')) { cr.boo.push(t); this.releasePulled([t]); }
        }
        if (mods.length) yield* this.note({ k: 'modsToBoosts', card: c.def.id, n: mods.length, boo: cr.boo.length });
        return;
      }
      case 'scroll': {
        const a = this.pull(1, 'deck'), b = this.pull(1, 'discard');
        const got = a.concat(b);
        if (!got.length) return;
        const [use] = yield* this.chooseCards(pid, got, `Scroll: choose the card to put into the Cob (the other becomes a Boost)`, 1, 'strong');
        const [old] = yield* this.chooseCards(pid, cardsOf(cr), `Scroll: which card should ${use.def.name} Replace?`, 1, 'weakInCreation');
        this.releasePulled(got);
        replaceCard(cr, old, use); this.toDiscard([old]);
        for (const x of got) if (x !== use) { x.faceDown = true; x.playDone = true; cr.boo.push(x); }   // 2026-12-01 (hand rule): Boost, not Draw
        yield* this.note({ k: 'scroll', card: old.def.id, by: use.def.id });
        return;
      }
      case 'summonFamiliar': {
        const got = this.pull(5, 'deck');
        if (!got.length) return;
        const [pick] = yield* this.chooseCards(pid, got, `Summon Familiar: choose the new Core`, 1, 'strong');
        this.releasePulled([pick]);
        const oldCore = cr.core;
        removeFromCreation(cr, c);
        if (oldCore !== c) this.toDiscard([oldCore]);
        cr.core = pick; cr.enh.push(c);
        this.discardPulled();
        yield* this.note({ k: 'familiar', card: pick.def.id });
        return;
      }
      case 'summonUndead': {
        const got = this.pull(5, 'discard');
        if (!got.length) return;
        const life = got.filter(x => x.def.comp.includes('life'));
        for (const x of life) cr.str.push(x);
        this.releasePulled(life); this.discardPulled();
        yield* this.note({ k: 'summonUndead', cards: got.map(x => x.def.id), rise: life.map(x => x.def.id) });
        return;
      }
      case 'summoning': {
        const me = this.players[pid];
        const opts = [{ label: 'A deck card', value: 'deck' }, { label: 'A discard', value: 'discard' }];
        if (me.coll.length) opts.unshift({ label: 'One of my Collected cards', value: 'coll' });
        const src = yield* this.choose(pid, 'Summoning: Replace this Spell with…', opts, 'summoning');
        let t;
        if (src === 'coll') {
          [t] = yield* this.chooseCards(pid, me.coll, 'Summoning: choose a Collected card', 1, 'strong');
          me.coll.splice(me.coll.indexOf(t), 1);
        } else t = this.takeFrom(src);
        if (!t) return;
        this.discardCreation(cr);
        const nc = newCreation(t, cr.role, cr.owner);
        if (this.pong && this.pong.cr === cr) this.pong.cr = nc;
        if (this.block === cr) this.block = nc;
        if (me.hand.length) {
          const extra = yield* this.construct(pid, { purpose: 'modifiers', fixedCore: t, role: cr.role, allowHit: true });
          if (extra) { nc.str = extra.str; nc.enh = extra.enh; nc.boo = extra.boo; }
        }
        yield* this.note({ k: 'summoning', cob: this.cobOf(nc) });
        return { replaced: yield* this.resolvePlay(nc, cr.owner) };
      }
      case 'sword': {
        const earthStr = cr.str.filter(x => compOf(x, null).includes('earth'));
        if (!earthStr.length) { cr.destroyed = true; yield* this.note({ k: 'swordFails' }, 'bad'); return; }
        for (const x of earthStr) { removeFromCreation(cr, x); this.toDiscard([x]); }
        yield* this.note({ k: 'sword', n: earthStr.length });
        return;
      }
      case 'treasure': {
        removeFromCreation(cr, c);
        this.players[pid].coll.push(c);
        yield* this.note({ k: 'chest', seat: pid }, 'big');
        return;
      }
      case 'lich': {
        const mods = cr.str.concat(cr.enh, cr.boo).filter(x => x !== c);
        if (!mods.length) return;
        const [d] = yield* this.chooseCards(pid, mods, 'Lich: discard which Modifier?', 1, 'lich');
        removeFromCreation(cr, d); this.toDiscard([d]);
        const got = this.pull(d.def.base, 'discard');
        for (const t of got) { const slot = yield* this.placement(pid, t, cr); cr[slot].push(t); this.releasePulled([t]); }
        yield* this.note({ k: 'lich', card: d.def.id, n: got.length });
        return;
      }
      case 'wish': {
        const helper = yield* this.chooseTarget(pid, 'wish');
        const got = this.pull(5, 'deck');
        if (!got.length) return;
        yield* this.note({ k: 'wish', seat: helper, for: pid, n: got.length });
        const role = cr.role;
        this.discardCreation(cr);
        if (this.pong && this.pong.cr === cr) this.pong.cr = null;
        if (this.block === cr) this.block = null;
        let nc = yield* this.construct(helper, { pool: got, mustAll: true, purpose: 'wish', role, forPlayer: pid });
        if (!nc) nc = newCreation(got.shift(), role);
        this.discardPulled();
        nc.owner = pid; nc.role = role;
        if (this.pong && this.pong.cr === null) this.pong.cr = nc;
        if (role === 'block') this.block = nc;
        yield* this.note({ k: 'wishCob', cob: this.cobOf(nc) });
        return { replaced: yield* this.resolvePlay(nc, pid) };
      }
    }
  }

  // -- the flow
  *run() {
    // the Bank Kit stand-in: one random piece each, dealt with the seed at the start
    if (this.opts.bank && this.opts.bankKit) {
      const kinds = Object.keys(BANK_KIT);
      for (const p of this.players) { p.kit = kinds[this.rand(kinds.length)]; p.kitSpent = false; }
    }
    yield* this.setup();
    let server = this.firstServer, draw = false;
    if (this.opts.bank) yield* this.bankRound(server, 'start');
    while (!this.over) {
      const hit = yield* this.rally(server, draw);
      if (hit === 'starved') { yield* this.finishGame('starved'); break; }
      yield* this.endRally(hit);
      server = hit; draw = true;
    }
    yield { type: 'over' };
  }

  *setup() {
    const n = this.players.length;
    // deal one card at a time, round the table, so the table can show it
    if (this.players.some(p => !p.ai)) yield { type: 'tick', label: 'personas' };   // "Meet the players" (Tim, 2026-11-27)
    for (let r = 0; r < this.opts.startHand; r++) for (const p of this.players) { p.hand.push(this.drawTop()); yield { type: 'tick', label: 'deal', pid: p.id }; }
    yield { type: 'tick', label: 'checkpoint', title: 'Hands dealt', sub: this.opts.firstServer != null ? 'Next: the first Serve.' : 'Next: everyone reveals a card to see who Serves first.' };
    this.discard.push(this.deck.pop());
    yield* this.note({ k: 'newGame', n, deck: this.totalCards, seed: this.opts.seed }, 'sys');
    // the tutorial skips the first-player draw: you Serve first (its plain cards all have Base Power 4, so every draw would tie)
    if (this.opts.firstServer != null && this.players[this.opts.firstServer]) {
      this.firstServer = this.opts.firstServer; this.revealed = null;
      // like the winner of the first-player draw, who keeps the card they revealed, the first server starts with one extra card
      const extra = this.drawTop(); if (extra) { this.players[this.firstServer].hand.push(extra); yield { type: 'tick', label: 'deal', pid: this.firstServer }; }
      yield* this.note({ k: 'firstServer', seat: this.firstServer }, 'big');
      if (this.players.some(p => !p.ai)) yield { type: 'tick', label: 'handreview', server: this.firstServer, rally: 1 };
      yield* this.tick('setup');
      return;
    }
    // First player: lowest Base Power card dealt face-up
    let tied = this.players.map(p => p.id), revealed = [], last = {};
    this.revealed = revealed;
    let round = 0;
    while (tied.length > 1 && round < 20) {
      round++;
      const dealt = tied.map(id => { const c = this.drawTop(); revealed.push(c); last[id] = c; return [id, c]; });
      // test rule firstBy 'high' (Tim, 2026-12-06): the highest card Serves first; the game's rule is the lowest
      const high = this.opts.firstBy === 'high', low = (high ? Math.max : Math.min)(...dealt.map(([, c]) => c.def.base));
      const nextTied = dealt.filter(([, c]) => c.def.base === low).map(([id]) => id);
      yield { type: 'tick', label: 'firstdraw', round, dealt, low, tied: nextTied };
      yield* this.note({ k: 'firstDraw', cards: dealt.map(([id, c]) => ({ seat: id, card: c.def.id, base: c.def.base })) });
      tied = dealt.filter(([, c]) => c.def.base === low).map(([id]) => id);
    }
    const first = tied[0];
    const won = last[first];
    // the game's rule (Tim, 2026-12-06, from the first-Server draw test): the first Server keeps their revealed card,
    // then, with 3 or more players, Collects one card from their hand before Serving (it makes up for the extra Serve);
    // with 2 players they only keep it. Other firstPay values are test rules (sim/seats.mjs --first-pay).
    const pay = this.opts.firstPay || (this.players.length >= 3 ? 'collectOneNoDraw' : 'revealed');
    yield { type: 'tick', label: 'firstwin', pid: first, card: won, collect: pay === 'collectOneNoDraw' || pay === 'collectOne' };
    if (pay === 'revealed') {
      this.players[first].hand.push(won);
      this.toDiscard(revealed.filter(c => c !== won));
      this.firstServer = first; this.revealed = null;
      yield* this.note({ k: 'firstDrawWon', seat: first, card: won.def.id, ...(this.opts.firstBy === 'high' ? { high: true } : {}) }, 'big');
    } else if (pay === 'collectOne' || pay === 'collectOneNoDraw') {
      // test rule (Tim, 2026-12-06): the first Server takes their revealed card and one from the deck, Collects one
      // card from their hand, then Serves
      const p = this.players[first];
      p.hand.push(won);
      this.toDiscard(revealed.filter(c => c !== won));
      this.firstServer = first; this.revealed = null;
      const t = pay === 'collectOne' ? this.drawTop() : null; if (t) p.hand.push(t);   // collectOneNoDraw: no deck card
      yield* this.note({ k: 'firstDrawCollectOne', seat: first, card: won.def.id, drew: !!t, ...(this.opts.firstBy === 'high' ? { high: true } : {}) }, 'big');
      const [c] = yield* this.chooseCards(first, p.hand, 'Collect a card from your hand', 1, 'collect');
      if (c) { p.hand.splice(p.hand.indexOf(c), 1); p.coll.push(c); yield* this.note({ k: 'collect', seat: first, card: this.opts.revealCollect ? c.def.id : null, base: this.opts.revealCollect ? c.def.base : null }); }
    } else if (pay === 'collect') {
      // test rule (Tim, 2026-12-06): the first Server Collects their revealed card, then draws 1 to start Serving
      this.players[first].coll.push(won);
      this.toDiscard(revealed.filter(c => c !== won));
      this.firstServer = first; this.revealed = null;
      const t = this.drawTop(); if (t) this.players[first].hand.push(t);
      yield* this.note({ k: 'firstDrawCollected', seat: first, card: won.def.id, drew: !!t }, 'big');
    } else {
      // test rules (first-Server draw test, 2026-12-06): what the first Server gets instead of their revealed card.
      // 'best' the highest revealed card · 'top' one card from the deck · 'top2' two · 'none' nothing ·
      // 'both' their revealed card and one from the deck
      const keep = pay === 'best' ? [revealed.reduce((a, c) => (c.def.base > a.def.base ? c : a))] : pay === 'both' ? [won] : [];
      this.toDiscard(revealed.filter(c => !keep.includes(c)));
      this.revealed = null;
      const n = pay === 'top' || pay === 'both' ? 1 : pay === 'top2' ? 2 : 0;
      for (let i = 0; i < n; i++) { const t = this.drawTop(); if (t) keep.push(t); }
      this.players[first].hand.push(...keep);
      this.firstServer = first;
      yield* this.note({ k: 'firstDrawPaid', seat: first, cards: keep.map(c => (keep.indexOf(c) < keep.length - n ? c.def.id : null)) }, 'big');
    }
    if (this.players.some(p => !p.ai)) yield { type: 'tick', label: 'handreview', server: this.firstServer, rally: 1 };
    yield* this.tick('setup');
  }

  *rally(server, draw) {
    this.rallyNo++; this.stats.rallies++;
    yield* this.note({ k: 'rally', n: this.rallyNo }, 'rally', { t: 'rally' });
    if (this.opts.bank) yield* this.rallyStartBank(server);   // the Bank prototype (Tim, 2026-12-01)
    // Tim (2026-11-26): a pause to look over your hand at the start of every Rally, not only the first.
    // Tim (2026-11-30): if you Serve, the pause comes after your Rally-start draw, so you see the card you drew.
    const anyHuman = this.players.some(p => !p.ai), youServe = anyHuman && !this.players[server].ai;
    if (this.rallyNo > 1 && anyHuman && !youServe) yield { type: 'tick', label: 'handreview', server, rally: this.rallyNo };
    yield* this.serve(server, draw, this.rallyNo > 1 && youServe ? this.rallyNo : 0);
    this.seen = new Set(); let count = 0;
    while (true) {
      if (this.starved) { this.discardCreation(this.pong && this.pong.cr); this.discardCreation(this.block); this.pong = null; this.block = null; return 'starved'; }
      const r = yield* this.receive();
      if (r && r.hit !== undefined) return r.hit;
      if (this.starved) { this.discardCreation(this.pong && this.pong.cr); this.discardCreation(this.block); this.pong = null; this.block = null; return 'starved'; }
      if (++count > 150) {
        yield* this.note({ k: 'noWin' }, 'sys');
        this.stats.noWins++;
        const R = this.pong.to;
        this.discardCreation(this.pong.cr); this.discardCreation(this.block); this.block = null; this.pong = null;
        yield* this.serve(R, true);
        count = 0;
      }
    }
  }

  *serve(pid, draw, review = 0) {
    this.step = 0; this.block = null;
    if (draw && this.draw(pid, 1)) yield { type: 'tick', label: 'deal', pid };
    if (this.opts.redrawMods === 'aside') this.pickUpAside(pid);
    while (this.opts.minCob > 1 && this.players[pid].hand.length < this.opts.minCob && this.draw(pid, 1)) { this.stats.minCobServeDraws = (this.stats.minCobServeDraws || 0) + 1; yield { type: 'tick', label: 'deal', pid }; }
    if (review) yield { type: 'tick', label: 'handreview', server: pid, rally: review, drawn: !!draw };
    let tries = 0;
    while (true) {
      let cr;
      const hand = this.players[pid].hand;
      if (!hand.length) {
        const t = this.drawTop();
        if (!t) { yield* this.note({ k: 'abandoned' }, 'sys'); cr = null; }
        else { cr = newCreation(t, 'pong', pid); yield* this.note({ k: 'serveTop', seat: pid }); }
        if (!cr) { this.pong = { cr: newCreation(null, 'pong', pid), from: pid, to: this.other(pid)[0] }; return; }
      } else {
        cr = yield* this.construct(pid, { purpose: 'pong', role: 'pong' });
        if (cr) cr.cobbled = true;
      }
      cr.role = 'pong'; cr.owner = pid;
      this.pong = { cr, from: pid, to: null };
      yield* this.note({ k: 'cobblePuck', seat: pid, cob: this.cobOf(cr) }, 'cast', { t: 'cast', role: 'pong', core: cr.core && cr.core.uid });
      if (cr.cobbled) { delete cr.cobbled; yield* this.personaHooks(pid, 'cobble', { cr, role: 'pong' }); }
      const fin = yield* this.resolvePlay(cr, pid);
      this.pong.cr = fin;
      if (fin.destroyed || !fin.core) {
        this.discardCreation(fin); this.pong = null;
        if (++tries > 8 && !this.players[pid].hand.length) { /* will serve top deck */ }
        yield* this.note({ k: 'puckSelfDestroyed', seat: pid }, 'bad');
        continue;
      }
      break;
    }
    const t = yield* this.chooseTarget(pid, 'serve');
    this.pong.to = t; this.pong.from = pid;
    yield* this.note({ k: 'serve', seat: pid, aim: this.aimOf(t), power: this.calc(this.pong.cr, null, PH.PLAY).power }, 'serve', { t: 'serve', from: pid, to: t });
    yield* this.tick('serve');
  }

  signature() {
    const P = this.pong;
    const ids = cr => ['core', 'str', 'enh', 'boo'].map(s => s === 'core' ? (cr.core ? cr.core.uid : 0) : cr[s].map(c => c.uid).sort().join('.')).join('|');
    return [P.to, ids(P.cr), this.players.map(p => p.hand.map(c => c.uid).sort().join('.') + '/' + p.coll.length).join(';'), this.deck.length].join('#');
  }

  *receive() {
    // a bank shot: the Puck was sent at a Banked card, not a player
    if (this.opts.bank && this.pong && this.pong.bankCob) {
      const B = this.pong.bankCob, list = bankList(this, this.pong.bankOwner);
      if (list.includes(B)) return yield* this.bankShot();
      this.pong.bankCob = null; this.pong.bankOwner = null;
    }
    const P = this.pong, R = P.to;
    this.block = null; this.swapPending = false;
    this.receives++; this.stats.receives++;
    const sig = this.signature();
    if (this.seen.has(sig)) {
      yield* this.note({ k: 'samePuck', seat: R }, 'sys');
      this.stats.noWins++;
      this.discardCreation(P.cr); this.pong = null;
      yield* this.serve(R, true);
      return {};
    }
    this.seen.add(sig);
    const flags = {}; this.flags = flags;   // this Receive's Time Skips etc., public (each was announced); preview reads them
    // Receiving (Tim, 2026-11-28, rule receiveDraw 'top'): On Receive first — the window where a
    // teammate could give cards to an empty-handed Receiver — then the no-hand check, then Draw 1, then Incoming
    if (this.opts.receiveDraw === 'top') {
      yield* this.personaHooks(R, 'receiving', {});
      if (!this.players[R].hand.length) {
        yield* this.note({ k: 'autoHit', seat: R }, 'bad');
        return yield* this.takeHit(R);
      }
      if (this.draw(R, 1)) { this.stats.recvDrawn = (this.stats.recvDrawn || 0) + 1; yield { type: 'tick', label: 'deal', pid: R }; }
    }
    // ① Incoming Puck effects
    this.step = 1;
    const handler = P.from;
    for (const c of visibleCards(P.cr)) {
      for (const e of (EFFECTS[c.def.id] || []).filter(e => e.w === 'IN')) {
        if (!cardsOf(P.cr).includes(c) || c.faceDown) break;
        const r = yield* this.incoming(P, c, e, handler, flags);
        if (r === 'replaced') break;
      }
    }
    if (!P.cr || !P.cr.core || P.cr.destroyed || selfDestroyed(this, P.cr)) {
      yield* this.note({ k: 'puckGone', seat: R });
      this.discardCreation(P.cr); this.pong = null;
      yield* this.serve(R, true);
      return {};
    }
    // On Receiving (persona hook) under the older draw rules: after the Puck's Incoming Effects
    if (this.opts.receiveDraw !== 'top') yield* this.personaHooks(R, 'receiving', {});
    // test rule (receiveDraw): On Receiving, draw 1 — after the Puck's Incoming Effects, before any Block
    if (this.opts.receiveDraw === true && this.draw(R, 1)) { this.stats.recvDrawn = (this.stats.recvDrawn || 0) + 1; yield { type: 'tick', label: 'deal', pid: R }; }
    // ② Automatic Hit
    if (!flags.skipEven) {
      this.step = 2;
      if (!this.players[R].hand.length) {
        yield* this.note({ k: 'autoHit', seat: R }, 'bad');
        return yield* this.takeHit(R);
      }
    } else yield* this.note({ k: 'timeSkip', steps: [2] });
    // ③ Receiver Reacts
    this.step = 3;
    yield* this.tick('react');
    if (flags.silence) {
      yield* this.note({ k: 'silence', seat: R }, 'bad');
      return yield* this.takeHit(R);
    }
    let block;
    if (this.opts.redrawMods === 'aside') this.pickUpAside(R);
    if (flags.randomBlock) {
      const h = this.players[R].hand;
      if (!h.length) return yield* this.takeHit(R);
      const c = h.splice(this.rand(h.length), 1)[0];
      block = newCreation(c, 'block', R);
      yield* this.note({ k: 'lightning', seat: R, card: c.def.id });
    } else if (this.opts.minCob > 1 && this.players[R].hand.length < this.opts.minCob) {
      yield* this.note({ k: 'cantBlock', seat: R, n: this.opts.minCob }, 'bad');
      this.stats.minCobHits = (this.stats.minCobHits || 0) + 1;
      return yield* this.takeHit(R);
    } else {
      block = yield* this.construct(R, { purpose: 'block', role: 'block', allowHit: true, pong: P.cr });
      if (!block) {
        yield* this.note({ k: 'choosesHit', seat: R });
        return yield* this.takeHit(R);
      }
    }
    block.role = 'block'; block.owner = R;
    this.block = block;
    yield* this.note({ k: 'cobbleBlock', seat: R, cob: this.cobOf(block) }, 'cast', { t: 'cast', role: 'block', R, core: block.core && block.core.uid });
    if (!flags.randomBlock) yield* this.personaHooks(R, 'cobble', { cr: block, role: 'block' });
    block = yield* this.resolvePlay(block, R);
    this.block = block;
    if (this.swapPending) {
      const old = P.cr;
      P.cr = this.block; P.cr.role = 'pong';
      this.block = old; old.role = 'block';
      this.swapPending = false;
    }
    if (!this.block || this.block.destroyed || !this.block.core) {
      return yield* this.outcome('blockDestroyed', { why: { code: 'blockSelf' }, self: true });
    }
    if (!P.cr.core || P.cr.destroyed) return yield* this.outcome('pongDestroyed', { why: { code: 'puckGone' } });
    yield* this.tick('opposed');
    // ④ Immediate Block effects
    if (!flags.skipEven) {
      this.step = 4;
      let guard = 0;
      for (let i = 0; this.block && i < 12 && guard++ < 30; i++) {
        const effs = activeImmediates(this.block);
        if (i >= effs.length) break;
        const [c, e] = effs[i];
        const r = yield* this.immediate(P, c, e, R, flags);
        if (r === 'restart') { i = -1; continue; }
        if (r) return yield* this.outcome(r.outcome || r, r);
      }
    } else yield* this.note({ k: 'timeSkip', steps: [4] });
    // ⑤ Unblockable check
    if (!flags.skip5) {
      this.step = 5;
      const { p } = calcPair(this, P.cr, this.block, PH.OPPOSED);
      if (p.unblockable) {
        this.lastPongPower = p.power;
        return yield* this.outcome('unblockable', { why: { code: 'unblockable' } });
      }
    }
    // ⑥ Cobs Collide
    const collideSkipped = flags.skipEven || flags.skip6;
    if (!collideSkipped) {
      this.step = 6;
      const r = collideResult(this, P.cr, this.block);
      for (const [i, n] of r.notes.entries()) yield* this.note(n, 'info', i === 0 ? { t: 'collide' } : null);
      if (!r.notes.length) this.anim = { t: 'collide' };
      if (r.pd && r.bd) return yield* this.outcome('both', { why: { code: 'collideBoth' } });
      if (r.pd) return yield* this.outcome('pongDestroyed', { why: { code: 'collide' }, bondDone: true });
      if (r.bd) return yield* this.outcome('blockDestroyed', { why: { code: 'collide' }, bondDone: true });
    } else yield* this.note({ k: 'timeSkip', steps: [6] });
    // ⑦ Power vs Power
    this.step = 7;
    const pv = powerVsPower(this, P.cr, this.block, collideSkipped ? PH.OPPOSED : PH.PVP);
    this.lastPongPower = pv.pp;
    yield* this.note({ k: 'pvp', pp: pv.pp, bp: pv.bp }, 'pvp', { t: 'clash', win: pv.pp > pv.bp ? 'pong' : pv.bp > pv.pp ? 'block' : 'tie' });
    return yield* this.outcome(pv.outcome, { why: { bp: pv.bp, pp: pv.pp }, collide: true });
  }

  *incoming(P, c, e, handler, flags) {
    const nm = c.def.name;
    switch (e.k) {
      case 'inReplaceCore': {
        const t = this.drawTop(); if (!t || !P.cr.core) return;
        const old = P.cr.core; replaceCard(P.cr, old, t); this.toDiscard([old]); t.playDone = true;
        yield* this.note({ k: 'puckCoreReplaced', card: c.def.id, old: old.def.id, by: t.def.id });
        return old === c ? 'replaced' : undefined;
      }
      case 'inModify': {
        if (e.if && !holds(e.if, calc(this, P.cr, null, PH.PLAY).view, null)) return;
        const got = this.pull(e.n, e.from);
        for (const t of got) { if (e.place === 'boo') { t.faceDown = true; } t.playDone = true; P.cr[e.place].push(t); this.releasePulled([t]); }
        if (got.length) yield* this.note({ k: 'puckAdded', card: c.def.id, place: e.place === 'boo' ? 'boo' : 'str', from: e.from === 'deck' ? 'deck' : 'discard', n: got.length });
        return;
      }
      case 'randomBlock': flags.randomBlock = true; return;
      case 'silence': flags.silence = true; return;
      case 'timeSkipIn': flags.skipEven = true; yield* this.note({ k: 'timeSkipWill', steps: [2, 4, 6] }); return;
      case 'chaos':
      case 'fairy': {
        const mods = P.cr.str.concat(P.cr.enh, P.cr.boo);
        P.cr.str = []; P.cr.enh = []; P.cr.boo = [];
        this.toDiscard(mods);
        const enhSrc = e.k === 'chaos' ? 'deck' : 'discard', strSrc = e.k === 'chaos' ? 'discard' : 'deck';
        const en = this.takeFrom(enhSrc), st = this.takeFrom(strSrc);
        if (en) P.cr.enh.push(en);
        if (st) P.cr.str.push(st);
        yield* this.note({ k: 'modsDiscarded', card: c.def.id, cob: this.cobOf(P.cr) });
        P.cr = yield* this.resolvePlay(P.cr, handler);
        return;
      }
      case 'boggart': {
        const got = this.pull(5, 'discard');
        if (!got.length) return;
        yield* this.note({ k: 'boggart', seat: handler, n: got.length });
        P.cr = yield* this.replacement(P.cr, handler, { pool: got, min: 1 }, 'Boggart');
        return 'replaced';
      }
      case 'snowball': {
        const n = P.cr.boo.length;
        const got = this.pull(n, 'deck');
        for (const t of got) { P.cr.boo.push(t); this.releasePulled([t]); }
        if (n) yield* this.note({ k: 'snowball', from: n, to: P.cr.boo.length });
        return;
      }
    }
  }

  *immediate(P, c, e, R, flags) {
    // the Bank's Immediate Effect (Levitation)
    if (e.k === 'bankSteal') {
      const mods = [...P.cr.str, ...P.cr.enh, ...P.cr.boo];
      if (!mods.length || bankRoom(this, R) <= 0) return;
      const [t] = yield* this.chooseCards(R, mods, `${c.def.name}: choose a Modifier of the Puck to Bank`, 1, 'strong');
      removeFromCreation(P.cr, t); bankPut(this, R, t);
      yield* this.note({ k: 'lift', card: c.def.id, seat: R, lifted: t.def.id }, 'info');
      return;
    }
    const nm = c.def.name;
    const opp = () => calcPair(this, P.cr, this.block, PH.OPPOSED);
    if (e.ifPuck && !puckHolds(e.ifPuck, opp().p, this)) return;
    if (e.if) { const pr = opp(); if (!holds(e.if, pr.b.view, pr.p.view)) return; }   // the Block's own condition, e.g. If Boosted
    switch (e.k) {
      case 'charm': {
        if (!opp().p.view.has('mind')) return;
        const core = P.cr.core;
        removeFromCreation(P.cr, core);
        this.block.str.push(core);   // 2026-12-01 (hand rule): Placed as a Strengthen of this Block, not drawn
        yield* this.note({ k: 'charm', card: core.def.id, seat: R }, 'big');
        return { outcome: 'pongDestroyed', why: { card: 'Charm' } };
      }
      case 'energyDrain': {
        // 2026-12-01 (hand rule): the draw is capped at this Block's size and repaid by Replaying the Block; the Puck is Destroyed
        const n = this.draw(R, Math.min(Math.floor(opp().p.power / 3), cardsOf(this.block).length));
        yield* this.note({ k: 'energyDrain', seat: R, n });
        this.block = yield* this.replacement(this.block, R, { purpose: 'block' }, 'Energy Drain');
        if (!this.block || this.block.destroyed) return { outcome: 'both', why: { card: 'Energy Drain' } };
        return { outcome: 'pongDestroyed', why: { card: 'Energy Drain' } };
      }
      case 'destroyPong': return { outcome: 'pongDestroyed', why: { card: c.def.id } };
      case 'remove': {   // "Immediate: Remove all cards with visible X from the Puck" — visible = physically visible; taking the Core Destroys the Puck
        const els = e.els, cr = P.cr;
        const hit = c2 => !c2.faceDown && compOf(c2, null).some(x => els.includes(x));
        const gone = [...cr.str, ...cr.enh].filter(hit);
        const coreHit = cr.core && hit(cr.core);
        if (!gone.length && !coreHit) return;
        for (const g of gone) removeFromCreation(cr, g);
        this.toDiscard(gone);
        if (coreHit) {
          yield* this.note({ k: 'removesCore', card: c.def.id, cards: [cr.core, ...gone].map(x => x.def.id) }, 'big');
          return { outcome: 'pongDestroyed', why: { card: c.def.id } };
        }
        yield* this.note({ k: 'removes', card: c.def.id, cards: gone.map(x => x.def.id) });
        return;
      }
      case 'polymorph': return { outcome: 'both', why: { card: 'Polymorph' } };
      case 'gust': {
        if (opp().b.power >= 3) return { outcome: 'deflect', why: { card: 'Gust' } };
        return;
      }
      case 'redirect': return { outcome: 'redirect', why: { card: c.def.id } };
      case 'commandRedirect': {
        if (opp().p.view.has('mind')) return { outcome: 'redirect', why: { card: 'Command' } };
        return;
      }
      case 'echo': return { outcome: 'redirect', why: { card: 'Perfect Echo' }, target: P.from === R ? null : P.from };
      case 'wisp': {
        removeFromCreation(this.block, c);
        P.cr.enh.push(c);
        yield* this.note({ k: 'wisp' });
        return { outcome: 'redirect', why: { card: "Will-o'-the-Wisp" } };
      }
      case 'gem': {
        const lifeCards = cardsOf(P.cr).filter(x => !x.faceDown && x.def.comp.includes('life'));
        if (!lifeCards.length) return;
        const coreTaken = lifeCards.includes(P.cr.core);
        for (const x of lifeCards) { removeFromCreation(P.cr, x); this.block.boo.push(x); }
        yield* this.note({ k: 'gemOfLife', cards: lifeCards.map(x => x.def.id) });
        if (coreTaken) { this.toDiscard(cardsOf(P.cr)); P.cr.str = []; P.cr.enh = []; P.cr.boo = []; return { outcome: 'pongDestroyed', why: { code: 'coreStolen' } }; }
        return;
      }
      case 'cerberus': {
        const pv = opp().p.view;
        if (!(pv.has('darkness') && pv.has('life'))) return { outcome: 'pongDestroyed', why: { card: 'Cerberus' } };
        return;
      }
      case 'deflect': return { outcome: 'deflect', why: { card: c.def.id } };
      case 'fogDeflect': return this.block.boo.length ? { outcome: 'deflect', why: { card: 'Fog' } } : undefined;
      case 'wallDeflect': {
        const bv = opp().b.view;
        if (CLASSIC4.every(el => bv.has(el))) return { outcome: 'deflect', why: { card: 'Elemental Wall' } };
        return;
      }
      case 'staff': {
        const n = this.draw(R, cardsOf(this.block).length);   // 2026-12-01: per card in this Cob (hand rule)
        yield* this.note({ k: 'staff', seat: R, n });
        this.block = yield* this.replacement(this.block, R, { purpose: 'block' }, 'Staff of the Arcane');
        if (!this.block || this.block.destroyed) return { outcome: 'blockDestroyed', why: { code: 'replacementSelf' } };
        return 'restart';
      }
      case 'timeSkipIm': flags.skip5 = true; flags.skip6 = true; yield* this.note({ k: 'timeSkipWill', steps: [5, 6] }); return;
    }
  }

  // an outcome, with the Bank's Skeleton marks around it (Bank games): a visible Skeleton in a Destroyed Cob is
  // marked to go to its owner's Bank instead of the discard (toDiscard)
  *outcome(o, info = {}) {
    const marked = [];
    if (this.opts.bank) {
      const P = this.pong;
      if ((o === 'pongDestroyed' || o === 'both') && P && P.cr && !hasEffect(this, P.cr, 'phoenix')) { bankMarkSaves(this, P.cr); marked.push(P.cr); }
      if ((o === 'blockDestroyed' || o === 'both') && this.block) { bankMarkSaves(this, this.block); marked.push(this.block); }
    }
    try { return yield* this.resolveOutcome(o, info); }
    // a Puck rescued by its own Effect (Shield, Fog: Redirected or Deflected instead) is still in play: its marks go.
    // A Destroyed Block stays on the table until the Rally clears it, so its marks stay until it reaches the discard.
    finally { for (const cr of marked) if (this.pong && this.pong.cr === cr) for (const c of cardsOf(cr)) delete c.bankSaveTo; }
  }
  *resolveOutcome(o, info = {}) {
    const P = this.pong, R = P.to;
    // outcome-changing effects
    if (o === 'pongDestroyed' && P.cr && P.cr.core && hasEffect(this, P.cr, 'phoenix')) {
      const t = this.takeDiscard(); if (t) P.cr.boo.push(t);
      yield* this.note({ k: 'phoenix', src: effSrc(this, P.cr, 'phoenix'), card: t ? t.def.id : null }, 'big'); o = 'deflect'; info.target = null;
    }
    if (this.block && this.block.core) {
      if (o === 'pongDestroyed' && hasEffect(this, this.block, 'shield')) { yield* this.note({ k: 'insteadRedirect', src: effSrc(this, this.block, 'shield') }); o = 'redirect'; }
      if ((o === 'pongDestroyed' || o === 'redirect') && hasEffect(this, this.block, 'fog')) { yield* this.note({ k: 'insteadDeflect', src: effSrc(this, this.block, 'fog') }); o = 'deflect'; info.target = null; }
    }
    if (o === 'blockDestroyed' && this.block && this.block.core && this.block.boo.length) {
      if (hasEffect(this, this.block, 'deathWard')) {
        // 2026-11-10: Discard a Boost, Draw this card (Death Ward only), then Replay the Block: the rest of it goes to discards and a new Block is Cobbled
        const b = this.block, x = b.boo[0];
        removeFromCreation(b, x); this.toDiscard([x]);
        const dw = cardsOf(b).find(c => c.def && c.def.name === 'Death Ward');
        if (dw) removeFromCreation(b, dw);
        this.toDiscard(cardsOf(b)); if (dw) this.players[R].hand.push(dw); this.block = null;
        yield* this.note({ k: 'deathWard', seat: R }, 'big');
        return yield* this.receive();
      }
      if (hasEffect(this, this.block, 'eternalFlame')) {
        const b = this.block, x = b.boo[0];
        removeFromCreation(b, x); this.toDiscard([x]);
        yield* this.note({ k: 'eternalFlame' }, 'big');   // 2026-12-01 (hand rule): no return to hand
        o = 'both';
      }
    }
    // Destiny's Bond: "When Destroyed by the Collider, Destroys it too" — only in Collide (Collide Effects are handled in collideResult; this is Power vs Power).
    // Facing Cobs (React → Immediate → Unblockable) have not Collided yet, so an Immediate or On-Play Destruction doesn't count.
    if (o === 'blockDestroyed' && info.collide && this.block && this.block.core && P.cr && P.cr.core && hasEffect(this, this.block, 'bond', PH.COLLIDE)) {
      yield* this.note({ k: 'bond', src: effSrc(this, this.block, 'bond', PH.COLLIDE), side: 'block' }, 'big'); o = 'both';
    } else if (o === 'pongDestroyed' && info.collide && P.cr && P.cr.core && this.block && this.block.core && hasEffect(this, P.cr, 'bond', PH.COLLIDE)) {
      yield* this.note({ k: 'bond', src: effSrc(this, P.cr, 'bond', PH.COLLIDE), side: 'pong' }, 'big'); o = 'both';
    }
    this.stats.outcomes[o] = (this.stats.outcomes[o] || 0) + 1;
    const oa = Object.assign({ t: 'outcome', o, R }, this.anim && this.anim.t === 'collide' ? { collide: true } : {}); this.anim = null;
    if (ANNOUNCED_OUTCOMES.has(o)) yield* this.note({ k: 'outcome', o, why: info.why || null }, 'outcome', oa);
    switch (o) {
      case 'both':
      case 'eternal': {
        this.discardCreation(P.cr); this.discardCreation(this.block); this.block = null; this.pong = null;
        yield* this.tick('outcome');
        yield* this.serve(R, true);
        return {};
      }
      case 'unblockable':
      case 'blockDestroyed': {
        this.discardCreation(this.block); this.block = null;
        return yield* this.takeHit(R);
      }
      case 'pongDestroyed': {
        this.discardCreation(P.cr); P.cr = null;
        const b = this.block; this.block = null;
        if (!b || !b.core) { this.pong = null; yield* this.serve(R, true); return {}; }
        // success payoff: "On Destroying the Puck, Boost from the discards" — before the Block rolls over into the Puck
        for (const c of visibleCards(b)) for (const e of (EFFECTS[c.def.id] || [])) if (e.k === 'onDestroys') {
          let n = 0; for (let i = 0; i < (e.n || 1); i++) { const t = this.takeFrom(e.from || 'discard'); if (t) { if ((e.place || 'boo') === 'boo') t.faceDown = true; b[e.place || 'boo'].push(t); n++; } }
          if (n) yield* this.note({ k: 'onDestroyAdd', card: c.def.id, place: (e.place || 'boo') === 'str' ? 'str' : 'boo', n, from: e.from === 'deck' ? 'deck' : 'discard' });
        }
        b.role = 'pong';
        this.pong = { cr: b, from: R, to: null };
        yield* this.tick('outcome');
        const t = yield* this.chooseTarget(R, 'newPong');
        this.pong.to = t;
        yield* this.note({ k: 'rollover', seat: R, aim: this.aimOf(t) }, 'serve', { t: 'serve', from: R, to: t });
        return {};
      }
      case 'redirect':
      case 'deflect': {
        yield* this.pongMoved();
        // the Block stays on the table until the Receiver has chosen where the Puck goes
        // momentum (experimental): every Redirect or Deflect adds the top deck card to the Puck
        if (this.opts.momentum && this.opts.momentum !== 'off' && P.cr && P.cr.core) {
          const top = this.drawTop();
          if (top) {
            const slot = this.opts.momentum === 'choose' ? yield* this.placement(R, top, P.cr) : 'boo';
            P.cr[slot].push(top);
            yield* this.note(this.opts.momentum === 'choose' ? { k: 'momentumChoose', seat: R, card: top.def.id, slot } : { k: 'momentum' });
          }
        }
        let t;
        if (o === 'deflect') t = this.deflectTarget(R);
        else if (info.target != null && info.target !== R) t = info.target;
        else t = yield* this.chooseTarget(R, 'redirect');
        this.discardCreation(this.block); this.block = null;
        P.from = R; P.to = t;
        yield* this.note({ k: 'flies', aim: this.aimOf(t) }, 'serve', { t: o, from: R, to: t });
        yield* this.tick('outcome');
        return {};
      }
    }
    return {};
  }

  *pongMoved() {
    const P = this.pong;
    if (!P.cr || !P.cr.core) return;
    const effs = activeEffects(P.cr, PH.PVP, null);
    for (const e of effs) {
      if (e.k === 'hydra') { const t = this.drawTop(); if (t) { P.cr.boo.push(t); yield* this.note({ k: 'hydra', src: e.src ? e.src.def.id : 'Hydra' }); } }
      if (e.k === 'phoenixBoost') { const t = this.takeDiscard(); if (t) { P.cr.boo.push(t); yield* this.note({ k: 'phoenixFeeds' }); } }
      if (e.k === 'spark' && this.block) {
        const bc = cardsOf(this.block); P.cr.boo.push(...bc); this.block = null;
        yield* this.note({ k: 'spark', n: bc.length });
      }
    }
  }

  // Deflect pulls toward whoever is doing best: the most Collected cards plus cards in hand; ties go to the nearest on the Receiver's left
  deflectTarget(R) {
    const n = this.players.length, weight = p => p.coll.length + p.hand.length;
    let best = null;
    for (let k = 1; k < n; k++) {
      const id = this.leftOf(R, k);
      if (best === null || weight(this.players[id]) > weight(this.players[best])) best = id;
    }
    return best;
  }

  *takeHit(R) {
    // Run on the Bank (Arena) and the Purse (Kit), On Take the Hit: Arena first, then Kit
    if (this.opts.bank) {
      const p = this.players[R];
      if (this.opts.bankArena === 'run' && p.bank.length) {
        const n = p.bank.length; for (const b of p.bank.splice(0)) this.discardCreation(b);
        this.stats.bankRun = (this.stats.bankRun || 0) + n;
        yield* this.note({ k: 'bankRun', seat: p.id, n }, 'bad');
      }
      if (p.kit === 'purse' && p.hand.length && bankRoom(this, R) > 0) {
        const yes = yield* this.choose(R, 'Purse (Kit): On Take the Hit, Bank a card from your hand?', [{ label: 'Yes', value: true }, { label: 'No', value: false }], 'optional:purse');
        if (yes) yield* this.bankDeposit(R, 'Purse', 'bank', { kit: 'purse' });
      }
    }
    const P = this.pong;
    const power = this.lastPongPower != null && this.step >= 5 ? this.lastPongPower : this.calc(P.cr, null, PH.OPPOSED).power;
    this.lastPongPower = null;
    if (this.block) { this.discardCreation(this.block); this.block = null; }
    if (power > 0) {
      yield* this.note({ k: 'hit', seat: R, power }, 'hit', { t: 'hit', R });
      return { hit: R };
    }
    yield* this.note({ k: 'hitZero', seat: R });
    this.discardCreation(P.cr); this.pong = null;
    yield* this.serve(R, true);
    return {};
  }

  *endRally(hit) {
    this.step = 0;
    this.discardCreation(this.pong && this.pong.cr); this.discardCreation(this.block);
    this.pong = null; this.block = null;
    this.discardPulled();
    yield* this.tick('rallyEnd');
    const n = this.players.length;
    for (let k = 1; k < n; k++) {
      const id = this.leftOf(hit, k), p = this.players[id];
      let c;
      if (p.hand.length) {
        [c] = yield* this.chooseCards(id, p.hand, 'Collect a card from your hand', 1, 'collect');
        p.hand.splice(p.hand.indexOf(c), 1);
      } else c = this.drawTop();
      if (c) { p.coll.push(c); yield* this.note({ k: 'collect', seat: p.id, card: this.opts.revealCollect ? c.def.id : null, base: this.opts.revealCollect ? c.def.base : null }); }
    }
    if (this.opts.bank && !this.opts.bankAfterRefill && !(this.players.some(p => p.coll.length >= this.opts.collectTarget) || (this.opts.rallyLimit && this.rallyNo >= this.opts.rallyLimit))) yield* this.bankRound(this.leftOf(hit, 1), 'end');
    // draw back up to 5: one card at a time, round the table from the hit player's left (not when the game has just been won)
    const won = this.players.some(p => p.coll.length >= this.opts.collectTarget) || (this.opts.rallyLimit && this.rallyNo >= this.opts.rallyLimit);
    for (const p of this.players) this.pickUpAside(p.id);
    for (let more = !won; more;) {
      more = false;
      for (let k = 1; k <= n; k++) {
        const id = this.leftOf(hit, k);
        if (this.players[id].hand.length < this.opts.startHand && this.draw(id, 1)) { more = true; yield { type: 'tick', label: 'deal', pid: id }; }
      }
    }
    if (!won)
      yield { type: 'tick', label: 'checkpoint', title: `Rally ${this.rallyNo} is over`, sub: `${this.pname(hit)} took the Hit. Collections done, hands back to 5. Next: Rally ${this.rallyNo + 1}, ${this.pname(hit)} Serves.` };
    if (!won && this.opts.bank && this.opts.bankAfterRefill) yield* this.bankRound(this.leftOf(hit, 1), 'end');
    if (won) yield* this.finishGame();
  }

  collectTargetUnmet() { return !this.players.some(p => p.coll.length >= this.opts.collectTarget); }
  *finishGame(why) {
    {
      this.over = true;
      this.step = 0;
      if (why) yield* this.note({ k: 'gameEnds', why }, 'sys');
      const scores = this.players.map(p => ({ id: p.id, name: p.name, score: p.coll.reduce((a, c) => a + c.def.base, 0), cards: p.coll.length }));
      const top = Math.max(...scores.map(s => s.score));
      this.winners = scores.filter(s => s.score === top).map(s => s.id);
      this.scores = scores;
      if (this.opts.rallyLimit && this.collectTargetUnmet()) { yield* this.note({ k: 'rallyOnly' }, 'rally'); return; }   // a one-Rally game (the tutorial's first stage) has no winner
      yield* this.note({ k: 'gameOver', scores: scores.map(s => ({ seat: s.id, score: s.score })) }, 'rally');
      yield* this.note({ k: 'winners', seats: this.winners.slice() }, 'big');
    }
  }
  // ── the Bank's methods (moved here from engine/bank.js) ──
  bankCount() { return this.players.reduce((a, p) => a + (p.bank || []).length, 0) + (this.arenaBank || []).length; }
  // why: the prompt's words; src: what Banks it, for the event ({ persona } · { card } · { kit: 'purse' } · { round: 'start' | 'end' })
  *bankDeposit(pid, why, purpose, src) {
    const p = this.players[pid];
    if (!p.hand.length || bankRoom(this, pid) <= 0) return false;
    const [c] = yield* this.chooseCards(pid, p.hand, `${why}: choose a card to Bank`, 1, 'bank');
    if (!c) return false;
    const blind = yield* this.choose(pid, `Bank ${c.def.name} face up (its Bank lines work) or face down (blind: hidden, no Power and no Effects until revealed)?`, [{ label: 'Face up', value: false }, { label: 'Face down (blind)', value: true }], 'bankFace');
    p.hand.splice(p.hand.indexOf(c), 1); bankPut(this, pid, c, blind);
    this.stats.banked = (this.stats.banked || 0) + 1; if (blind) this.stats.blind = (this.stats.blind || 0) + 1;
    yield* this.note({ k: 'deposit', src, seat: pid, card: blind ? null : c.def.id }, 'cast');
    return true;
  }
  // the Bank round (Tim, 2026-12-02): at the start of the game and after each Rally's Collect, round the table,
  // every player with cards in hand may Bank one of them
  *bankRound(start, when) {
    const n = this.players.length;
    if (when === 'start') yield* this.arenaFill();
    for (let k = 0; k < n; k++) {
      const pid = this.leftOf(start, k), p = this.players[pid];
      if (!p.hand.length || bankRoom(this, pid) <= 0) continue;
      const yes = yield* this.choose(pid, `${when === 'start' ? 'Start of the game' : 'End of the Rally'}: Bank a card from your hand? Banked cards stay all game, and can be added to any Cob you Cobble as Modifiers.`, [{ label: 'Bank a card', value: true }, { label: 'No', value: false }], 'bankDeposit:' + when);
      if (yes) yield* this.bankDeposit(pid, when === 'start' ? 'Start of the game' : 'End of the Rally', 'bank', { round: when });
    }
    if (when === 'end') yield* this.arenaFill();
  }
  // The Reserve / Common Bank: the Arena keeps 3 cards Banked, topped up from the deck
  *arenaFill() {
    if (!['reserve', 'common'].includes(this.opts.bankArena)) return;
    this.arenaBank = this.arenaBank || [];
    const got = [];
    while (this.arenaBank.length < 3) { const t = this.drawTop(); if (!t) break; t.faceDown = false; this.arenaBank.push(newCreation(t, 'bank', null)); got.push(t.def.id); }
    if (got.length) yield* this.note({ k: 'arenaBanks', cards: got }, 'info');
  }
  // On Rally Start: from the Server round to the left, each player's persona → Kit → Banked triggers
  *rallyStartBank(server) {
    for (let k = 0; k < this.players.length; k++) {
      const pid = this.leftOf(server, k);
      yield* this.personaHooks(pid, 'rallyStart');
      yield* this.bankHooks(pid, 'rallyStart');
    }
  }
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
  }
  *fireBank(pid, cob, c, e) {
    const who = this.pname(pid);
    if (e.k === 'bankDraw') {
      const got = this.draw(pid, e.n || 1);
      if (got) yield { type: 'tick', label: 'deal', pid };
      yield* this.note({ k: 'bankDraw', card: c.def.id, seat: pid, got: !!got }, 'info');
    } else if (e.k === 'bankHoard') {
      if (bankRoom(this, pid) <= 0) return;
      const yes = yield* this.choose(pid, `${c.def.name} (Banked): Pull ${e.n} from the deck and Bank 1?`, [{ label: 'Yes', value: true }, { label: 'No', value: false }], 'optional:bankHoard');
      if (!yes) return;
      const got = this.pull(e.n || 2, 'deck');
      if (!got.length) return;
      const [t] = yield* this.chooseCards(pid, got, `${c.def.name}: choose a card to Bank`, 1, 'strong');
      this.releasePulled(got); bankPut(this, pid, t);
      this.toDiscard(got.filter(x => x !== t));
      yield* this.note({ k: 'hoard', card: c.def.id, seat: pid, hoarded: t.def.id }, 'info');
    }
  }
  // a bank shot: a Receive with no On Receive, no-hand check, draw, Incoming or Immediate — straight to Collide,
  // with the Banked card in the Block's place. Only its Bank-marked lines work.
  *bankShot() {
    const P = this.pong, ownerSeat = P.bankOwner, arena = ownerSeat === ARENA_SEAT, B = P.bankCob, shooter = P.from;
    const list = bankList(this, ownerSeat);
    P.bankCob = null; P.bankOwner = null;
    this.receives++; this.stats.receives++; this.stats.bankShots = (this.stats.bankShots || 0) + 1;
    if (arena) this.stats.arenaShots = (this.stats.arenaShots || 0) + 1;
    this.step = 6;
    yield* this.note({ k: 'bankShot', owner: arena ? 'arena' : ownerSeat, cob: bankCobOf(B) }, 'info');
    let revealKill = false;
    if (isBlind(B)) {   // revealed when hit, before the Collide: its Power and Bank lines count from here
      delete B.core.bankBlind; this.stats.revealed = (this.stats.revealed || 0) + 1;
      yield* this.note({ k: 'revealed', card: B.core.def.id }, 'info');
      for (const e of (EFFECTS[B.core.def.id] || [])) if (e.w === 'KR' && e.k === 'revealDestroy') { revealKill = true; yield* this.note({ k: 'revealDestroy', card: B.core.def.id }, 'big'); }
    }
    const r = revealKill ? { pd: true, bd: false, notes: [] } : collideResult(this, P.cr, B);
    for (const n of r.notes) yield* this.note({ ...n, banked: true }, 'info');
    let pd = r.pd, bd = r.bd;
    if (!pd && !bd) {
      const { p: pc, b: bc } = calcPair(this, P.cr, B, PH.PVP);
      yield* this.note({ k: 'pvp', pp: pc.power, bp: bc.power, banked: true }, 'pvp');
      if (bc.power > pc.power) pd = true;
      else if (bc.power * 2 < pc.power) bd = true;
    }
    if (bd) {
      list.splice(list.indexOf(B), 1); this.discardCreation(B);
      this.stats.bankSpent = (this.stats.bankSpent || 0) + 1;
      yield* this.note({ k: 'bankedDestroyed', owner: arena ? 'arena' : ownerSeat, cob: bankCobOf(B) }, 'bad');
    }
    this.step = 0;
    // the Arena has no seat: a stopped Puck goes back to the shooter, who Serves again; a Deflect is measured from the shooter
    const ref = arena ? shooter : ownerSeat;
    if (pd) {
      this.stats.outcomes.bankStop = (this.stats.outcomes.bankStop || 0) + 1;
      yield* this.note({ k: 'bankStops', seat: ref }, 'big');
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
      if (this.players.length > ex.length) { t = yield* this.chooseTarget(shooter, 'carom', ex); yield* this.note({ k: 'carom', persona: this.players[shooter].persona, seat: shooter }, 'info'); }
    }
    P.from = ref; P.to = t;
    yield* this.note({ k: 'bankDeflect', seat: t }, 'serve', { t: 'deflect', from: arena ? shooter : ownerSeat, to: t });
    yield* this.tick('outcome');
    return {};
  }
}

const EXTRA_PACK_RECIPE = [
  ['Spell', 'Common', 3], ['Spell', 'Uncommon', 2], ['Spell', 'Rare', 1],
  ['Creature', 'Common', 3], ['Creature', 'Uncommon', 2], ['Item', 'Common', 2], ['Item', 'Uncommon', 1],
];
const BASIC60_RECIPE = [
  ['Spell', 'Common', 11], ['Spell', 'Uncommon', 9], ['Spell', 'Rare', 3],
  ['Creature', 'Common', 8], ['Creature', 'Uncommon', 6], ['Creature', 'Rare', 2],
  ['Item', 'Common', 4], ['Item', 'Uncommon', 3], ['Item', 'Rare', 1],
  ['Legendary', 'Legendary', 1],
];
export const SLOT_NAME = { core: 'Core', str: 'Strengthen', enh: 'Enhance', boo: 'Boost' };


