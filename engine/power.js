// ---------------------------------------------------------------------------
// Cobble Casting — rules engine (Basic rules, manual V34)
// The game runs as a generator: it yields requests (decisions a player must
// make) and receives the answers. The UI answers for humans, AI.answer for bots.
// ---------------------------------------------------------------------------
import { CARD_DATA, CLASSIC4, EFFECTS, ELEMENTS } from '../cards/index.js';
import { holds, isIfBoosted } from './conditions.js';
import { isNumber, numberOf } from './numbers.js';
import { PERSONAS } from './personas.js';
export const PH = { PLAY: 0, OPPOSED: 1, COLLIDE: 2, PVP: 3 };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const AMBIGUOUS_NAMES = (() => { const n = {}; for (const d of CARD_DATA) n[d.name] = (n[d.name] || 0) + 1; return Object.keys(n).filter(k => n[k] > 1); })();
export const DEFS = {};
for (const d of CARD_DATA) { d.fullComp = d.comp; d.base = d.comp.length; DEFS[d.id] = d; }
// test switch (Tim, 2026-11-15): Training cards with one Element kind each; icon count, and so printed power, unchanged
export function setMonoTraining(on) { for (const d of CARD_DATA) if (d.training && d.monoComp) { d.comp = on ? d.monoComp : d.fullComp; d.base = d.comp.length; } }

// ----- creations ------------------------------------------------------------
export function newCreation(core, role = null, owner = null) {
  return { core, str: [], enh: [], boo: [], role, owner, resolved: new Set(), destroyed: false };
}
export function cardsOf(cr) { return cr ? [cr.core, ...cr.str, ...cr.enh, ...cr.boo].filter(Boolean) : []; }
export function visibleCards(cr) { return [cr.core, ...cr.enh].filter(c => c && !c.faceDown); }
function slotOf(cr, card) {
  if (cr.core === card) return 'core';
  for (const s of ['str', 'enh', 'boo']) if (cr[s].includes(card)) return s;
  return null;
}
export function removeFromCreation(cr, card) {
  if (cr.core === card) { cr.core = null; return 'core'; }
  for (const s of ['str', 'enh', 'boo']) {
    const i = cr[s].indexOf(card);
    if (i >= 0) { cr[s].splice(i, 1); return s; }
  }
  return null;
}
function putInSlot(cr, card, slot) { if (slot === 'core') cr.core = card; else cr[slot].push(card); }
export function replaceCard(cr, oldC, newC) {
  if (cr.core === oldC) { cr.core = newC; return 'core'; }
  for (const s of ['str', 'enh', 'boo']) {
    const i = cr[s].indexOf(oldC);
    if (i >= 0) { cr[s][i] = newC; return s; }
  }
  return null;
}

// ----- power calculation ----------------------------------------------------
export function compOf(card, oppV) {
  if (card.faceDown) return [];
  if (card.def.id === 'Clone') {
    const oc = oppV && oppV.cr && oppV.cr.core;
    if (oc && !oc.faceDown && oc.def.id !== 'Clone') return oc.def.comp;
    return [];
  }
  return card.def.comp;
}
function countComp(list) {
  const o = {};
  for (const x of list) o[x] = (o[x] || 0) + 1;
  return o;
}
function effectDefOf(card, oppV) {
  if (card.def.id === 'Clone') {
    const oc = oppV && oppV.cr && oppV.cr.core;
    if (oc && !oc.faceDown && oc.def.id !== 'Clone') return oc.def;
  }
  return card.def;
}
function isActive(e, role, phase) {
  // Role: in the Bank only Bank-marked lines work; Bank lines work nowhere else (unmarked = Puck or Block)
  if (role === 'bank') return e.w === 'K' || e.w === 'KT' || (e.w === 'KC' && phase >= PH.COLLIDE);
  let w = e.w;
  if (e.roleIs) {   // Role is: the Effect counts only in that Role
    if (role !== e.roleIs) return false;
    const R = e.roleIs === 'pong' ? 'P' : 'B';
    if (w === 'C' || w === 'B' || w === 'P') w = R;
    if (w === 'CC' || w === 'BC' || w === 'PC') w = R + 'C';
  }
  switch (w) {
    case 'C': return true;
    case 'P': return role === 'pong';
    case 'B': return role === 'block';
    case 'CC': return phase >= PH.COLLIDE;
    case 'BC': return role === 'block' && phase >= PH.COLLIDE;
    case 'PC': return role === 'pong' && phase >= PH.COLLIDE;
    default: {   // a trigger ('before:<event>', 'after:<event>'): works in its Role (with Battle Rage, only in a Puck)
      if (!isTrigger(e)) return false;
      const need = e.roleIs || e.role;
      return !need || need === role;
    }
  }
}
// a trigger: an Effect whose w names a moment, 'before:<event>' or 'after:<event>' (sets FORMAT.md, Triggers)
export const isTrigger = e => /^(before|after):/.test(e.w || '');
// a Cob's triggers for a moment whose conditions hold now (pick: a further test on the Effect)
export function triggersOf(game, cr, w, pick = () => true) {
  if (!cr || !cr.core) return [];
  const r = calc(game, cr, null, PH.PVP);
  return r.effs.filter(e => e.w === w && pick(e) && holds(e.if, r.view, null, { card: e.src, cr }));
}
// Destiny's Bond: "when Destroyed by the Collider, Destroy it too"
export const isBond = e => e.w === 'after:destroyed' && e.by === 'the Collider';
export const bondCard = (game, cr) => { const [t] = triggersOf(game, cr, 'after:destroyed', isBond); return t ? t.src.def.id : null; };
export function rawEffects(cr, oppV) {
  const vis = visibleCards(cr);
  // "Role is": a card whose Effects say the Cob's other cards' Effects count as Puck (Battle Rage) or Block Effects
  const roleOf = def => { const e = (EFFECTS[def.id] || []).find(x => x.is === 'roleIs'); return e ? e.role : null; };
  let forced = null, forcer = null;
  for (const c of vis) { const def = effectDefOf(c, oppV), r = roleOf(def); if (r) { forced = r; forcer = def.id; break; } }
  const out = [];
  for (const c of vis) {
    const def = effectDefOf(c, oppV);
    for (const e of (EFFECTS[def.id] || [])) out.push({ ...e, src: c, roleIs: forced && def.id !== forcer ? forced : null });
  }
  return out;
}
// a gains line whose count comes to nothing on this Cob now ("+1 Darkness for each Boost" with no Boosts): the table
// greys it out. Counts it can't read from the view alone count as something.
const VIEW_COUNTS = { boosts: v => v.boosts, modifiers: v => v.mods, colliderElements: (v, ov, s) => ov ? ov.count(s.el) : 0,
  sharedElements: (v, ov) => ov ? ELEMENTS.filter(el => v.has(el) && ov.has(el)).length : 0 };
export function gainsNothing(e, view, oppV) {
  const counts = Object.values(e.add || {}).filter(isNumber);
  return counts.length > 0 && counts.every(n => VIEW_COUNTS[n.of] && VIEW_COUNTS[n.of](view, oppV, n) === 0);
}
export function activeEffects(cr, phase, oppV) {
  let list = rawEffects(cr, oppV).filter(e => isActive(e, cr.role, phase));
  // Copies (Mimic): at the Collide, the Collider's Always Effects count as this Cob's too
  const copies = e => e.is === 'copies' && e.what === "the Collider's Always Effects";
  if (phase >= PH.COLLIDE && oppV && list.some(copies)) {
    const borrowed = rawEffects(oppV.cr, null).filter(e => e.w === 'C' && !copies(e))
      .map(e => ({ ...e, roleIs: null, borrowed: true }));
    list = list.concat(borrowed);
  }
  return list;
}

function makeView(cr, els, power, oppV) {
  return {
    cr, els, power,
    has: el => (els[el] || 0) > 0,
    count: el => els[el] || 0,
    boosts: cr.boo.length,
    mods: cr.str.length + cr.enh.length + cr.boo.length,
    strengthened: cr.str.length > 0,
    strHas: el => cr.str.some(c => compOf(c, oppV).includes(el)),
    cards: cardsOf(cr).length,
  };
}

// A Cob's Power and Effects. calcCob works the Cob out from its own cards; calc (below) adds what the table
// around it contributes: a player's Banked cards, and the Bank's own rule that a blind card has no Power.
function calcCob(game, cr, oppV, phase) {
  const effs = activeEffects(cr, phase, oppV);
  const coreEls = cr.core ? countComp(compOf(cr.core, oppV)) : {};
  const strEls = countComp(cr.str.flatMap(c => compOf(c, oppV)));
  const enhEls = countComp(cr.enh.flatMap(c => compOf(c, oppV)));
  const boostMode = game ? game.opts.boostMode : 'per';
  let view = makeView(cr, { ...coreEls, ...Object.fromEntries(Object.entries(strEls).map(([k, v]) => [k, (coreEls[k] || 0) + v])) }, 0, oppV);
  let els, power, inh, parts = [];
  for (let iter = 0; iter < 6; iter++) {
    const ok = e => holds(e.if, view, oppV);
    const strF = {}, inhF = {};
    let enhF = 0, inferno = false;
    for (const e of effs) {
      if (!ok(e)) continue;
      const list = e.els === 'all' ? ELEMENTS : e.els;
      if (e.is === 'strengthenRule' && e.multiply) for (const el of list) strF[el] = (strF[el] || 1) * e.multiply;
      if (e.k === 'mulInh') for (const el of list) inhF[el] = (inhF[el] || 1) * e.f;
      if (e.k === 'enhEls') enhF += e.f;
      if (e.k === 'inferno') inferno = true;
    }
    inh = {};
    for (const el of ELEMENTS) inh[el] = ((coreEls[el] || 0) + (strEls[el] || 0) * (strF[el] || 1)) * (inhF[el] || 1);
    inh.power = (coreEls.power || 0) + (strEls.power || 0);
    if (inferno) {
      const tot = ELEMENTS.reduce((a, el) => a + inh[el], 0);
      for (const el of ELEMENTS) inh[el] = 0;
      inh.fire = tot * 2;
    }
    els = { ...inh };
    const ec = game && game.opts && game.opts.enhCount;   // test: Enhances count their icons — 'els' (Elements) or 'all' (Elements + Raw Power)
    if (ec) enhF += 1;
    if (enhF) for (const el of ELEMENTS) els[el] += (enhEls[el] || 0) * enhF;
    if (ec === 'all') els.power = (els.power || 0) + (enhEls.power || 0);
    if (phase >= PH.COLLIDE && oppV && oppV.cr && oppV.cr.core)   // Element shifting: "Collide: all the Collider's Water becomes Cold"
      for (const e of rawEffects(oppV.cr, null)) {
        if (!isActive(e, oppV.cr.role, phase)) continue;
        if (e.is === 'colliderShift' && els[e.from]) { els[e.to] = (els[e.to] || 0) + els[e.from]; els[e.from] = 0; }
        else if (e.is === 'colliderGains') els[e.el] = (els[e.el] || 0) + (e.n || 1);   // "Collide: the Collider gains Darkness"
        else if (e.is === 'colliderLoses') els[e.el] = 0;                               // "Collide: the Collider loses Fire"
      }
    let addPower = 0;
    parts = [];
    for (const e of effs) {
      if (['mulInh', 'enhEls', 'inferno'].includes(e.k) && ok(e)) parts.push({ name: e.src.def.name, id: e.src.def.id, note: e.k === 'inferno' ? 'Elements become Fire ×2' : e.k === 'enhEls' ? 'Enhance Elements ×' + e.f : (e.els === 'all' ? 'Elements' : e.els.join('/')) + ' ×' + e.f });
      if (e.is === 'strengthenRule' && e.multiply && ok(e)) parts.push({ name: e.src.def.name, id: e.src.def.id, note: 'Strengthen ' + (e.els === 'all' ? 'Elements' : e.els.join('/')) + ' ×' + e.multiply });
    }
    // the gains quality: { is: 'gains', add: { el: n or a Number } } (sets FORMAT.md, Numbers)
    const refs = (name, spec) => {
      switch (name) {
        case 'boosts': return boostMode === 'once' ? (view.boosts > 0 ? 1 : 0) : view.boosts;
        case 'modifiers': return view.mods;
        case 'strengthens': return cr.str.length;
        case 'enhances': return cr.enh.length;
        case 'structureElements': return inh[spec.el] || 0;
        case 'colliderElements': return oppV ? oppV.count(spec.el) : 0;
        case 'strengthenElements': return spec.el ? strEls[spec.el] || 0 : ELEMENTS.reduce((a, el) => a + (strEls[el] || 0), 0);
        case 'sharedElements': return oppV ? ELEMENTS.filter(el => view.has(el) && oppV.has(el)).length : 0;
        case 'cardsInThisCob': return view.cards;
      }
      throw new Error(`the Number reference ${name} isn't readable in a Cob's Power yet`);
    };
    for (const e of effs) {
      if (e.is !== 'gains' || e.matching || !ok(e)) continue;
      let gained = 0; const gains = {};
      const bt = game && game.opts && game.opts.boostTarget;
      const perBoost = Object.values(e.add).some(v => isNumber(v) && v.of === 'boosts');
      if (bt && (perBoost || isIfBoosted(e.if))) {   // test: lift each Boost payoff to the target Total Power
        const base = Object.values(e.add).reduce((a, v) => a + (isNumber(v) ? (v.mul == null ? 1 : v.mul) : v), 0);
        const extra = Math.max(0, bt - base) * (perBoost ? refs('boosts') : 1);
        if (extra) { addPower += extra; gained += extra; gains.power = (gains.power || 0) + extra; }
      }
      for (const [el, v] of Object.entries(e.add)) {
        const n = numberOf(v, refs);
        if (el === 'power') addPower += n; else els[el] = (els[el] || 0) + n;
        gained += n;
        if (n) gains[el] = (gains[el] || 0) + n;
      }
      if (gained) parts.push({ name: e.src.def.name, id: e.src.def.id, amt: gained, gains });
    }
    for (const e of effs) {
      // a gain to the matching Element (Orb of Elemental Control): the one of `matching` this Cob has after its other
      // gains, if it has exactly one
      if (e.is === 'gains' && e.matching && ok(e)) {
        const list = e.matching, n = numberOf(e.add.matching, refs);
        const present = list.filter(el => els[el] > 0);
        if (present.length === 1) { els[present[0]] += n; parts.push({ name: e.src.def.name, id: e.src.def.id, amt: n, gains: { [present[0]]: n } }); }
      }
      if (e.k === 'magicMirror' && ok(e)) {
        if (view.boosts >= 1) for (const el of CLASSIC4) els[el] += 1;
        if (view.boosts >= 2) for (const el of ['light', 'life', 'mind']) els[el] += 1;
        if (view.boosts) parts.push({ name: e.src.def.name, id: e.src.def.id, amt: view.boosts >= 2 ? 7 : 4 });
      }
    }
    // (the old Molo special case is now a character kit: Brin, Always · Block +1)
    { // a player's own (custom) persona with an Always Effect
      const op = game && game.players && cr.owner != null && game.players[cr.owner], pd = op && PERSONAS[op.persona];
      if (pd && pd.custom && pd.hook === 'always' && (!pd.pos || pd.pos === cr.role)) {
        const e = pd.eff; let mult = e.with && !view.has(e.with) ? 0 : 1;
        if (e.per === 'mod') mult *= view.mods;
        const n = (e.n || 0) * mult;
        if (n) { if (e.el) els[e.el] = (els[e.el] || 0) + n; else addPower += n; parts.push({ name: pd.name, amt: n, gains: { [e.el || 'power']: n } }); }
      }
    }
    power = ELEMENTS.reduce((a, el) => a + (els[el] || 0), 0) + (els.power || 0) + addPower;
    const noStr = effs.find(e => (e.is === 'strengthenRule' && e.noElementPower) && ok(e));
    if (noStr) {
      const lost = ELEMENTS.reduce((a, el) => a + (strEls[el] || 0) * (strF[el] || 1) * (inhF[el] || 1), 0);
      if (lost) { power -= lost; parts.push({ name: noStr.src.def.name, id: noStr.src.def.id, amt: -lost }); }
    }
    const setEffs = effs.filter(e => e.is === 'totalPower' && ok(e));
    if (setEffs.length) {
      const vOf = e => numberOf(e.v, refs);
      power = Math.max(...setEffs.map(vOf));
      const top = setEffs.find(e => vOf(e) === power);
      parts.push({ name: top.src.def.name, id: top.src.def.id, set: power });
    }
    const nv = makeView(cr, els, power, oppV);
    const same = nv.power === view.power && ELEMENTS.every(el => (nv.els[el] || 0) === (view.els[el] || 0));
    view = nv;
    if (same && iter > 0) break;
  }
  const ok = e => holds(e.if, view, oppV);
  return {
    els, power, view, effs, inh, parts,
    structure: ELEMENTS.reduce((a, el) => a + (inh[el] || 0), 0) + (inh.power || 0),
    unblockable: !effs.some(e => e.is === 'refuses' && e.to === 'unblockable' && ok(e)) && effs.some(e => e.is === 'unblockable' && ok(e)),
    immovable: effs.some(e => e.is === 'immovable'),
    unstoppable: effs.some(e => e.is === 'unstoppable'),
    parry: effs.some(e => (e.w === 'before:destroyed' && e.during === 'pvp' && e.instead && e.do === 'deflect') && ok(e)),
    immuneDestroys: effs.some(e => e.is === 'refuses' && e.to === 'destroy' && ok(e)),
    firstStrike: effs.some(e => e.is === 'firstStrike' && ok(e)),   // Block: if it would be Destroyed by Power vs Power, Deflect instead
  };
}

export function calc(game, cr, oppV, phase) {
  // a blind (face-down) Banked card has no Power and no Effects (Tim, 2026-12-02)
  if (cr && cr.role === 'bank' && isBlind(cr)) {
    cr.core.faceDown = true;
    try { const r = calcCob(game, cr, oppV, phase); r.power = 0; r.els = {}; r.parts = []; r.effs = []; r.view = makeView(cr, r.els, 0, oppV); return r; }
    finally { cr.core.faceDown = false; }
  }
  const r = calcCob(game, cr, oppV, phase);
  const add = [];
  for (const [c, e] of bankBuffs(game, cr)) add.push([c.def.name + ' (Banked)', c.def.id, e.n]);
  // Ogre: +1 Raw Power for each card in your Bank (reads the table, so no memory)
  if (game && game.players && cr && cr.owner != null && ['pong', 'block'].includes(cr.role)) {
    const p = game.players[cr.owner];
    if (p && p.bank) for (const c of visibleCards(cr)) for (const e of (EFFECTS[c.def.id] || [])) if (e.k === 'perBank' && isActive(e, cr.role, phase) && p.bank.length) add.push([c.def.name, c.def.id, e.n * p.bank.length]);
  }
  if (add.length) {
    let n = 0; for (const [name, id, amt] of add) { n += amt; r.parts.push({ name, id, amt, gains: { power: amt } }); }
    r.power += n; r.els = { ...r.els, power: (r.els.power || 0) + n }; r.view = makeView(cr, r.els, r.power, oppV);
  }
  return r;
}
export function calcPair(game, pong, block, phase) {
  let p = calc(game, pong, null, phase), b = calc(game, block, null, phase);
  for (let i = 0; i < 3; i++) {
    const p2 = calc(game, pong, b.view, phase), b2 = calc(game, block, p.view, phase);
    p = p2; b = b2;
  }
  return { p, b };
}

export function selfDestroyed(game, cr) {
  if (!cr.core) return true;
  const r = calc(game, cr, null, PH.PLAY);
  return r.effs.some(e => (e.is === 'destroyed' && holds(e.if, r.view, null)) ||
    (e.is === 'destroyedBy' && e.el && r.view.has(e.el)));
}

export function collideResult(game, pong, block) {
  const { p, b } = calcPair(game, pong, block, PH.COLLIDE);
  let pd = false, bd = false, pByC = false, bByC = false;   // ByC = Destroyed by the Collider (not by itself)
  const notes = [];   // events, worded by narrate/lines.js
  let sides = [[p, b, 'pong'], [b, p, 'block']];
  if (p.firstStrike !== b.firstStrike) sides = p.firstStrike ? sides : [sides[1], sides[0]];   // First Strike: its Collide Effects first
  const fsOnly = p.firstStrike !== b.firstStrike;
  for (const [me, op, who] of sides) {
    if (fsOnly && (who === 'pong' ? pd : bd)) break;   // struck first and Destroyed: its Collide Effects never happen
    for (const e of me.effs) {
      const card = e.src.def.id;
      const destroys = e.do === 'destroy' && e.what === 'the Collider' && !isTrigger(e);
      if (destroys && holds(e.if, me.view, op.view) && op.immuneDestroys) { notes.push({ k: 'collide', act: 'immune', card, side: who }); continue; }
      if (destroys && holds(e.if, me.view, op.view)) {
        if (who === 'pong') bd = bByC = true; else pd = pByC = true;
        notes.push({ k: 'collide', act: 'destroys', card, side: who });
      }
      if (e.is === 'destroyedBy' && (e.el ? op.view.has(e.el) : holds(e.if, me.view, op.view))) {
        if (who === 'pong') pd = pByC = true; else bd = bByC = true;
        notes.push({ k: 'collide', act: 'destroyed', card, side: who });
      }
      if (e.is === 'destroyed' && holds(e.if, me.view, op.view)) {
        if (who === 'pong') pd = true; else bd = true;
        notes.push({ k: 'collide', act: 'self', card, side: who });
      }
    }
  }
  // Destiny's Bond: only when Destroyed by the Collider, never when its own Cob destroys itself
  const bondOf = isBond;
  const bondSrc = st => { const e = st.effs.find(bondOf); return e.src ? e.src.def.id : null; };
  if (pByC && p.effs.some(bondOf) && !bd && !(fsOnly && b.firstStrike)) { bd = true; notes.push({ k: 'collide', act: 'bond', card: bondSrc(p), side: 'pong' }); }
  if (bByC && b.effs.some(bondOf) && !pd && !(fsOnly && p.firstStrike)) { pd = true; notes.push({ k: 'collide', act: 'bond', card: bondSrc(b), side: 'block' }); }
  return { pd, bd, p, b, notes };
}

export function powerVsPower(game, pong, block, phase) {
  const r = powerVsPowerRaw(game, pong, block, phase);
  if (r && r.outcome === 'blockDestroyed' && r.b && r.b.parry && !(r.p && r.p.unblockable)) return { ...r, outcome: 'deflect', parried: true };
  return r;
}
function powerVsPowerRaw(game, pong, block, phase) {
  const { p, b } = calcPair(game, pong, block, phase);
  let pp = p.power, bp = b.power;
  if (b.immovable) bp = pp + 1;
  if (p.unstoppable) pp = Math.max(pp, bp + 1);
  const diff = bp - pp;
  let outcome;
  const rb = game && game.opts && game.opts.relBands;   // test: bands scale with the Puck's power
  const fb = game && game.opts && game.opts.fixedBands;   // test: fixed but wider bands [Redirect within, Deflect within]
  const rBand = fb ? fb[0] : rb ? Math.floor(Math.max(0, pp) / rb[0]) : 0, dBand = fb ? fb[1] : rb ? Math.ceil(Math.max(0, pp) / rb[1]) : ((game && game.opts && game.opts.deflectBand) || 2);
  const br = game && game.opts && game.opts.bandRule;   // test: band rules a person can apply without division
  if (br && diff <= 0) {
    const r1 = br.endsWith('1') ? 1 : 0, kind = br.replace(/1$/, '');
    const defl = kind === 'half' ? bp * 2 >= pp
      : kind === 'cards' ? cardsOf(block).length >= cardsOf(pong).length
      : kind === 'shared' ? ELEMENTS.some(el => p.view.has(el) && b.view.has(el)) : false;
    return { pp, bp, outcome: diff >= -r1 ? 'redirect' : defl ? 'deflect' : 'blockDestroyed', p, b };
  }
  if (diff > 0) outcome = 'pongDestroyed';
  else if (diff >= -rBand) outcome = 'redirect';
  else if (diff >= -Math.max(rBand + 1, dBand)) outcome = 'deflect';   // 2026-11-11: Deflect at 1–2 below the Puck; 3+ below Destroys the Block
  else outcome = 'blockDestroyed';
  return { pp, bp, outcome, p, b };
}

// the name of the card giving a Cob an Effect (for notes)
export function effSrc(game, cr, k, phase = PH.PVP) { const e = activeEffects(cr, phase, null).find(e => e.k === k); return e && e.src ? e.src.def.id : null; }   // the card behind an Effect (null if none)
export function hasEffect(game, cr, k, phase = PH.PVP, oppV = null) {
  return activeEffects(cr, phase, oppV).some(e => e.k === k);
}

// ── the Bank's Power rules (moved here from engine/bank.js) ──
// a card Banked blind (face down)
export const isBlind = cob => !!(cob && cob.core && cob.core.bankBlind);
// Banked "Always" lines reach the owner's own Pucks and Blocks
function bankBuffs(game, cr) {
  const out = [];
  if (!game || !game.opts || !game.opts.bank || !cr || cr.owner == null || !['pong', 'block'].includes(cr.role)) return out;
  const p = game.players && game.players[cr.owner]; if (!p || !p.bank) return out;
  for (const cob of p.bank) if (!isBlind(cob)) for (const c of visibleCards(cob)) for (const e of (EFFECTS[c.def.id] || [])) if (e.w === 'K' && e.k === 'bankBuff' && e.role === cr.role) out.push([c, e]);
  return out;
}
// a Block's Immediate Effects that will happen (Battle Rage turns them all Puck-only)
// the Role a Cob's Effects are held to ("Role is", Battle Rage), or null
export const forcedRole = cr => { const e = rawEffects(cr, null).find(x => x.roleIs); return e ? e.roleIs : null; };
// the Modifier slots a Cob may use ("only Boosts": Blizzard), or null for any
export function allowedSlots(cr) {
  for (const c of visibleCards(cr)) for (const e of (EFFECTS[c.def.id] || [])) {
    if (e.is === 'onlySlots') return e.slots.map(x => ({ strengthen: 'str', enhance: 'enh', boost: 'boo' })[x]);
  }
  return null;
}
export const breaksSlots = cr => { const a = allowedSlots(cr); return !!a && ['str', 'enh', 'boo'].some(s => cr[s].length && !a.includes(s)); };
export function activeImmediates(block) {
  const out = [];
  if (forcedRole(block) === 'pong') return out;   // Role is Puck (Battle Rage): no Block Effects
  for (const c of visibleCards(block)) for (const e of (EFFECTS[c.def.id] || [])) if (e.w === 'IM') out.push([c, e]);
  return out;
}
