// ---------------------------------------------------------------------------
// Cobble Casting — rules engine (Basic rules, manual V34)
// The game runs as a generator: it yields requests (decisions a player must
// make) and receives the answers. The UI answers for humans, AI.answer for bots.
// ---------------------------------------------------------------------------
import { CARD_DATA, CLASSIC4, EFFECTS, ELEMENTS, boosted } from '../cards/index.js';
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
  if (e.br) {
    if (role !== 'pong') return false;
    if (w === 'C' || w === 'B') w = 'P';
    if (w === 'CC' || w === 'BC') w = 'PC';
  }
  switch (w) {
    case 'C': return true;
    case 'P': return role === 'pong';
    case 'B': return role === 'block';
    case 'CC': return phase >= PH.COLLIDE;
    case 'BC': return role === 'block' && phase >= PH.COLLIDE;
    case 'PC': return role === 'pong' && phase >= PH.COLLIDE;
    default: return false;
  }
}
export function rawEffects(cr, oppV) {
  const vis = visibleCards(cr);
  const br = vis.some(c => effectDefOf(c, oppV).id === 'Battle Rage');
  const out = [];
  for (const c of vis) {
    const def = effectDefOf(c, oppV);
    for (const e of (EFFECTS[def.id] || [])) out.push({ ...e, src: c, br: br && def.id !== 'Battle Rage' });
  }
  return out;
}
export function activeEffects(cr, phase, oppV) {
  let list = rawEffects(cr, oppV).filter(e => isActive(e, cr.role, phase));
  if (phase >= PH.COLLIDE && oppV && list.some(e => e.k === 'mimic')) {
    const borrowed = rawEffects(oppV.cr, null).filter(e => e.w === 'C' && e.k !== 'mimic')
      .map(e => ({ ...e, br: false, borrowed: true }));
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
    const ok = e => !e.if || e.if(view, oppV);
    const strF = {}, inhF = {};
    let enhF = 0, inferno = false;
    for (const e of effs) {
      if (!ok(e)) continue;
      const list = e.els === 'all' ? ELEMENTS : e.els;
      if (e.k === 'mulStr') for (const el of list) strF[el] = (strF[el] || 1) * e.f;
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
        if (e.k === 'shift' && els[e.from]) { els[e.to] = (els[e.to] || 0) + els[e.from]; els[e.from] = 0; }
        else if (e.k === 'grant') els[e.el] = (els[e.el] || 0) + (e.n || 1);   // "Collide: the Collider gains Darkness"
        else if (e.k === 'strip') els[e.el] = 0;                               // "Collide: the Collider loses Fire"
      }
    let addPower = 0;
    parts = [];
    for (const e of effs) {
      if (['mulStr', 'mulInh', 'enhEls', 'inferno'].includes(e.k) && ok(e)) parts.push({ name: e.src.def.name, id: e.src.def.id, note: e.k === 'inferno' ? 'Elements become Fire ×2' : e.k === 'enhEls' ? 'Enhance Elements ×' + e.f : (e.k === 'mulStr' ? 'Strengthen ' : '') + (e.els === 'all' ? 'Elements' : e.els.join('/')) + ' ×' + e.f });
    }
    for (const e of effs) {
      if (e.k !== 'add' || !ok(e)) continue;
      let mult = 1;
      if (e.per === 'BOOST') mult = boostMode === 'once' ? (view.boosts > 0 ? 1 : 0) : view.boosts;
      else if (e.per === 'mod') mult = view.mods;
      else if (e.per === 'str') mult = cr.str.length;
      else if (e.per === 'enh') mult = cr.enh.length;
      else if (e.per && e.per.startsWith('inh:')) mult = inh[e.per.slice(4)] || 0;
      else if (e.per && e.per.startsWith('oppEl:')) mult = oppV ? oppV.count(e.per.slice(6)) : 0;
      else if (e.per === 'strAny') mult = ELEMENTS.reduce((a, el) => a + (strEls[el] || 0), 0);
      else if (e.per && e.per.startsWith('strEl:')) mult = strEls[e.per.slice(6)] || 0;
      else if (e.per === 'shared') mult = oppV ? ELEMENTS.filter(el => view.has(el) && oppV.has(el)).length : 0;
      let gained = 0; const gains = {};
      const bt = game && game.opts && game.opts.boostTarget;
      if (bt && (e.per === 'BOOST' || e.if === boosted)) {   // test: lift each Boost payoff to the target Total Power
        const base = Object.values(e.add).reduce((a, n) => a + n, 0), extra = Math.max(0, bt - base) * mult;
        if (extra) { addPower += extra; gained += extra; gains.power = (gains.power || 0) + extra; }
      }
      for (const [el, n] of Object.entries(e.add)) {
        if (el === 'power') addPower += n * mult; else els[el] = (els[el] || 0) + n * mult;
        gained += n * mult;
        if (n * mult) gains[el] = (gains[el] || 0) + n * mult;
      }
      if (gained) parts.push({ name: e.src.def.name, id: e.src.def.id, amt: gained, gains });
    }
    for (const e of effs) {
      if (e.k === 'orb' && ok(e)) {
        const present = CLASSIC4.filter(el => els[el] > 0);
        if (present.length === 1) { els[present[0]] += 3; parts.push({ name: e.src.def.name, id: e.src.def.id, amt: 3, gains: { [present[0]]: 3 } }); }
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
    const noStr = effs.find(e => e.k === 'noStrElPower' && ok(e));
    if (noStr) {
      const lost = ELEMENTS.reduce((a, el) => a + (strEls[el] || 0) * (strF[el] || 1) * (inhF[el] || 1), 0);
      if (lost) { power -= lost; parts.push({ name: noStr.src.def.name, id: noStr.src.def.id, amt: -lost }); }
    }
    const setEffs = effs.filter(e => e.k === 'set' && ok(e));
    if (setEffs.length) {
      power = Math.max(...setEffs.map(e => e.v));
      const top = setEffs.find(e => e.v === power);
      parts.push({ name: top.src.def.name, id: top.src.def.id, set: power });
    }
    const nv = makeView(cr, els, power, oppV);
    const same = nv.power === view.power && ELEMENTS.every(el => (nv.els[el] || 0) === (view.els[el] || 0));
    view = nv;
    if (same && iter > 0) break;
  }
  const ok = e => !e.if || e.if(view, oppV);
  return {
    els, power, view, effs, inh, parts,
    structure: ELEMENTS.reduce((a, el) => a + (inh[el] || 0), 0) + (inh.power || 0),
    unblockable: !effs.some(e => e.k === 'battleRage') && effs.some(e => e.k === 'unblockable' && ok(e)),
    immovable: effs.some(e => e.k === 'immovable'),
    unstoppable: effs.some(e => e.k === 'unstoppable'),
    parry: effs.some(e => e.k === 'parry' && ok(e)),
    immuneDestroys: effs.some(e => e.k === 'immune' && e.to === 'destroys' && ok(e)),
    firstStrike: effs.some(e => e.k === 'firstStrike' && ok(e)),   // Block: if it would be Destroyed by Power vs Power, Deflect instead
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
  return r.effs.some(e => (e.k === 'selfDestruct' && (!e.if || e.if(r.view, null))) ||
    (e.k === 'destroyedBy' && e.el && r.view.has(e.el)));
}

export function collideResult(game, pong, block) {
  const { p, b } = calcPair(game, pong, block, PH.COLLIDE);
  let pd = false, bd = false, pByC = false, bByC = false;   // ByC = Destroyed by the Collider (not by itself)
  const notes = [];
  let sides = [[p, b, 'pong'], [b, p, 'block']];
  if (p.firstStrike !== b.firstStrike) sides = p.firstStrike ? sides : [sides[1], sides[0]];   // First Strike: its Collide Effects first
  const fsOnly = p.firstStrike !== b.firstStrike;
  for (const [me, op, who] of sides) {
    if (fsOnly && (who === 'pong' ? pd : bd)) break;   // struck first and Destroyed: its Collide Effects never happen
    for (const e of me.effs) {
      const name = e.src.def.name;
      if (e.k === 'destroys' && (!e.if || e.if(me.view, op.view)) && op.immuneDestroys) { notes.push(`${name} can't Destroy: the ${who === 'pong' ? 'Block' : 'Puck'} is Immune to Destroys`); continue; }
      if (e.k === 'destroys' && (!e.if || e.if(me.view, op.view))) {
        if (who === 'pong') bd = bByC = true; else pd = pByC = true;
        notes.push(`${name} destroys the ${who === 'pong' ? 'Block' : 'Puck'}`);
      }
      if (e.k === 'destroyedBy' && (e.el ? op.view.has(e.el) : e.if(me.view, op.view))) {
        if (who === 'pong') pd = pByC = true; else bd = bByC = true;
        notes.push(`${name}: the ${who === 'pong' ? 'Puck' : 'Block'} is destroyed`);
      }
      if (e.k === 'selfDestruct' && (!e.if || e.if(me.view, op.view))) {
        if (who === 'pong') pd = true; else bd = true;
        notes.push(`${name}: the ${who === 'pong' ? 'Puck' : 'Block'} destroys itself`);
      }
    }
  }
  // Destiny's Bond: only when Destroyed by the Collider, never when its own Cob destroys itself
  if (pByC && p.effs.some(e => e.k === 'bond') && !bd && !(fsOnly && b.firstStrike)) { bd = true; notes.push(`${(p.effs.find(e => e.k === 'bond').src || { def: { name: "Destiny's Bond" } }).def.name}: Destroyed by the Collider, so it Destroys the Block too`); }
  if (bByC && b.effs.some(e => e.k === 'bond') && !pd && !(fsOnly && p.firstStrike)) { pd = true; notes.push(`${(b.effs.find(e => e.k === 'bond').src || { def: { name: "Destiny's Bond" } }).def.name}: Destroyed by the Collider, so it Destroys the Puck too`); }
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
export function effSrc(game, cr, k, phase = PH.PVP) { const e = activeEffects(cr, phase, null).find(e => e.k === k); return e && e.src ? e.src.def.name : k; }
export function hasEffect(game, cr, k, phase = PH.PVP, oppV = null) {
  return activeEffects(cr, phase, oppV).some(e => e.k === k);
}

export function describeCreation(cr) {
  if (!cr || !cr.core) return '—';
  const nm = c => c.faceDown ? '(face-down)' : c.def.name;
  let s = nm(cr.core);
  const parts = [];
  if (cr.str.length) parts.push('Str: ' + cr.str.map(nm).join(', '));
  if (cr.enh.length) parts.push('Enh: ' + cr.enh.map(nm).join(', '));
  if (cr.boo.length) parts.push(cr.boo.length + ' Boost' + (cr.boo.length > 1 ? 's' : ''));
  return parts.length ? `${s} [${parts.join(' · ')}]` : s;
}

export const OUTCOME_LABEL = {
  pongDestroyed: 'Puck is Destroyed', redirect: 'Puck is Redirected', deflect: 'Puck is Deflected',
  blockDestroyed: 'Block is Destroyed', both: 'Both Cobs are Destroyed', unblockable: 'Puck is Unblockable',
};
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
