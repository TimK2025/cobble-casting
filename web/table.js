// ---------------------------------------------------------------------------
// Cobble Casting — playtest table UI
// ---------------------------------------------------------------------------
import { ART, CARD_DATA, EFFECTS, ELEMENTS, FLAVOR, ICONS, STD_T1_RARITY } from '../cards/index.js';
import { PERSONAS, PERSONA_IDS } from '../engine/personas.js';
import {
  DEFS, PH, calc, calcPair, cardsOf, newCreation
} from '../engine/power.js';
import { OUTCOME_LABEL, couldChangeText, describeCreation, lineRefs, lineText } from '../narrate/lines.js';
import { BEAT_OF } from '../narrate/state.js';
import { isBankCode } from '../engine/bank.js';
import { holds } from '../engine/conditions.js';
import { SLOT_NAME } from '../engine/game.js';
import { AI } from '../ai/basic.js';
import { answerCurrent, flash, handRowsFit, minCobShort } from './drive.js';
import { CLOCK, drawFx, follow, personaFire, personaMini, promoteFx, rolloverFx } from './modals.js';
import { bankConstructInfo, bankRowHTML, bankTargetBtn, markBankedInHand, renderArenaBank } from './bank.js';
import { bandWords } from './setup.js';
import { bsCard, renderBuildSheet } from './phone-build.js';
import { campOverHTML } from './campaign.js';
import { tutOverHTML } from './tutorial.js';
import { tutIconAll } from './icons-and-words.js';
export const $ = s => document.querySelector(s);
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const EL_LABEL = { light: 'Light', darkness: 'Darkness', space: 'Space', time: 'Time', force: 'Force', earth: 'Earth', air: 'Air', fire: 'Fire', water: 'Water', life: 'Life', mind: 'Mind', cold: 'Cold', fate: 'Fate', power: 'Raw Power' };
// Tim's own icon art (assets.css holds one class per icon: .ix-<key>)
export const TOK_LABEL = {
  anyelement: ['Any Element', ''], totalpower: ['Total Power', 'Raw Power plus every Element in the Cob'], augment: ['Augment', ''], block: ['Block', 'The Cob sent to stop a Puck'], blockcollide: ['Block · Collide', 'Works when the Block collides'],
  blockcollidetriggered: ['Block · Collide · Trigger', ''], blocktriggered: ['Block · Trigger', ''], boost: ['Boost', 'Face-down Modifier'],
  boostaction: ['Boost', 'Place face-down as a Boost'], boostedenhance: ['Boosted Enhance', ''], boosts: ['Boosts', 'Face-down Modifiers'], card: ['Card', ''],
  collect: ['Collect', 'Take into your Collection'], collide: ['Collide', 'The moment of impact'], collideAdvantage: ['Collide', 'Spells Collide'], conditionarrow: ['Then', ''],
  continuous: ['Always', 'Applies the whole time'], continuouscollide: ['Collide', 'Works whenever Spells collide'], continuouscollidetriggered: ['Collide · Trigger', ''],
  continuoustriggered: ['Always · Trigger', ''], corecard: ['Core', 'The Cob\'s Core card'], deck: ['Deck', ''], deflect: ['Deflect', 'The Puck careens to another player'],
  destroy: ['Destroy', ''], destroyedby: ['Destroyed by', ''], discard: ['Discard', ''], discarddeck: ['Discards', 'The discard pile'], draw: ['Draw', ''],
  each: ['Each', 'For each'], enhance: ['Enhance', 'Modifier showing its Effect'], enhanceaction: ['Enhance', 'Place as an Enhance'], equip: ['Equip', ''],
  held: ['Held card', 'A card in hand'], ifarrow: ['If', ''], immediate: ['Immediate', 'Resolves first when receiving'], incoming: ['Incoming', 'When a Puck comes at you'],
  incoming_pong: ['Incoming Puck', ''], magic: ['Magic', ''], modifiers: ['Modifier', 'Strengthen, Enhance or Boost'], move: ['Move', ''], opposing: ['Opposing', 'The other Cob'],
  persistence: ['Persistence', ''], place: ['Place', ''], play: ['Play', 'Once, as the card lands'], player: ['Player', ''], playoptional: ['Play · optional', 'When played, if you choose'],
  plus: ['Plus', 'Gains'], pong: ['Puck', 'The Cob sent at a player'], pongcollide: ['Puck · Collide', ''], pongtriggered: ['Puck · Trigger', ''],
  powerVPower: ['Power vs Power', ''], pull: ['Pull', ''], receiverReacts: ['Receiver reacts', ''], redirect: ['Redirect', 'Send the Puck at another player'],
  remove: ['Destroys', ''], replace: ['Replace', ''], replay: ['Replay', ''], reveal: ['Reveal', ''], shift: ['Shift', ''], strengthenaction: ['Strengthen', 'Place as a Strengthen'],
  strengthened: ['Strengthen', 'Modifier adding its Structure'], surge: ['Surge', ''], swap: ['Swap', ''], thiscard: ['This card', ''], thiscreation: ['This Cob', ''],
  triggeredarrow: ['Triggers', ''], triggered: ['Triggered', 'Watches for its trigger'], optional: ['Optional', 'You may'],
  'lead-rallystart': ['On Rally Start', ''], 'lead-service': ['On Service', 'The start of your serve'], 'lead-touch': ['On Touch', 'When the Puck is sent'],
  'lead-receive': ['On Receive', 'Set to receive'], 'lead-takehit': ['On Take the Hit', ''], firststrike: ['First Strike', 'Its Collide Effects happen first'], effect: ['Effect', ''],
  'step-firststrike': ['First Strike Effects', 'Collide, step 1'], 'step-effects': ['Collide Effects', 'Collide, step 2'], 'step-pvp': ['Power vs Power', 'Collide, step 3'], unblockable: ['Unblockable', 'Can\'t be Blocked'], witharrow: ['With', ''], withoutarrow: ['Without', ''],
  bank: ['Bank'], 'ctx-always-bank': ['Bank · Always'], 'ctx-triggered-bank': ['Bank · Triggered'],
};
export const ic = (el, cls = '') => {
  const dim = typeof ICONS !== 'undefined' && ICONS[el];
  const lab = EL_LABEL[el] || (TOK_LABEL[el] || [el])[0];
  if (!dim) return `<span class="ic-txt ${cls}" data-el="${el}">${esc(lab)}</span>`;
  const ar = (dim[0] / dim[1]).toFixed(2);
  return `<i class="ic ix-${el} ${cls}${EL_LABEL[el] ? '' : ' ntk'}" style="--ar:${ar}" data-el="${el}" aria-label="${esc(lab)}" role="img"></i>`;
};
// short glosses from the rulebook's Element descriptions
export const EL_GLOSS = {
  light: 'Creation, purity, clarity', darkness: 'Death, decay, fear, the unknown', space: 'Distance, volume, dimension',
  time: 'Speed, sequence, change', force: 'Electricity, motion, sound, energy', earth: 'Stone, solidity, endurance',
  air: 'Wind, movement, unseen forces', fire: 'Heat, passion, destruction, renewal', water: 'Fluidity, adaptability, erosion',
  life: 'Nature, growth, vitality', mind: 'Thought, perception, belief', cold: 'Stillness, stasis, negation',
  fate: 'Chance, luck, destiny', power: 'Adds Power but no Element',
};
export const FX_LABEL = {
  receiving: 'On Receive (persona)', when: 'Triggered (persona/Kit)', 'when-puck': 'Puck · Triggered (persona/Kit)', 'when-block': 'Block · Triggered (persona/Kit)',
  continuous: 'Always', pong: 'Puck · Always', block: 'Block · Always',
  play: 'Play', 'play-pong': 'Puck · Play', 'play-block': 'Block · Play', 'casting-optional': 'Play', 'play-optional': 'Play',
  'continuous-triggered': 'Triggered', 'pong-triggered': 'Puck · Triggered', 'block-triggered': 'Block · Triggered',
  'continuous-collide-triggered': 'Triggered', 'block-collide-triggered': 'Block · Triggered', 'pong-on': 'Puck · Triggered', 'collide-on': 'Triggered', 'block-on': 'Block · Triggered',
  'continuous-collide': 'Collide', 'block-collide': 'Block · Collide', 'pong-collide': 'Puck · Collide', incoming: 'Incoming', immediate: 'Immediate',
  surge: 'Surge', equip: 'Equip', augment: 'Augment',
  bank: 'Bank · Always', 'bank-triggered': 'Bank · Triggered', 'bank-collide': 'Bank · Collide (bank shots only)',
};
// Element words take their Element's colour (outside tags only)
const EL_WORD_RE = /\b(Light|Darkness|Space|Time|Force|Earth|Air|Fire|Water|Life|Mind|Cold|Fate|Magic)\b/g;
export function colorEl(html) { return String(html).split(/(<[^>]+>)/).map(s => s[0] === '<' ? s : s.replace(EL_WORD_RE, w => `<span class="ew ew-${w.toLowerCase()}">${w}</span>`)).join(''); }
export function fxText(t) {
  return esc(t)
    .replace(/\{\{([\w-]+)\}\}/g, (m, k) => {
      if (k === 'spacer') return ' ';
      if (k === 'nobr') return '';
      if (EL_LABEL[k] || ICONS[k]) return ic(k, 'in');
      return '';
    }).replace(/⇨/g, '<b class="arr">⇨</b>');
}
// Effect types use the icon from the physical card
const FX_ICON = {
  // the new set (Tim, 2026-11-28/29): Play / Always / Triggered sit outside the Receive (Role beside the Timing);
  // Collide / Incoming / Immediate sit inside it (on the diagonal); When (grey) is the persona and Kit marker
  continuous: 'ctx-always', pong: 'ctx-always-puck', block: 'ctx-always-block',
  play: 'ctx-play', 'play-optional': 'ctx-play', 'casting-optional': 'ctx-play', 'play-pong': 'ctx-play-puck', 'play-block': 'ctx-play-block',
  'continuous-triggered': 'ctx-triggered', 'collide-on': 'ctx-triggered', 'continuous-collide-triggered': 'ctx-triggered',
  'pong-triggered': 'ctx-triggered-puck', 'pong-on': 'ctx-triggered-puck', 'block-triggered': 'ctx-triggered-block', 'block-on': 'ctx-triggered-block', 'block-collide-triggered': 'ctx-triggered-block',
  'continuous-collide': 'ctx-collide', 'pong-collide': 'ctx-collide-puck', 'block-collide': 'ctx-collide-block',
  incoming: 'ctx-incoming', immediate: 'ctx-immediate',
  receiving: 'ctx-when', when: 'ctx-when', 'when-puck': 'ctx-when-puck', 'when-block': 'ctx-when-block',
  surge: 'surge', equip: 'equip', augment: 'augment',
  bank: 'ctx-always-bank', 'bank-triggered': 'ctx-triggered-bank', 'bank-collide': 'ctx-collide-bank',
};
export function fxKind(t) {
  const k = FX_ICON[t];
  if (k && ICONS[k]) return `<i class="ic fxi ix-${k}" style="--ar:${(ICONS[k][0] / ICONS[k][1]).toFixed(2)}" data-el="fx:${t}" aria-label="${esc(FX_LABEL[t] || t)}" role="img"></i>`;
  return `<span class="fxk">${esc(FX_LABEL[t] || t)}</span>`;
}
// Plain-text reading of an Effect (the wording from the early drafts), shown beside the big card view
function fxPlain(t) {
  return esc(t)
    .replace(/\{\{(\w+)\}\}/g, (m, k) => {
      if (EL_LABEL[k]) return ic(k, 'in');
      if (k === 'conditionarrow') return '<b class="arr">⇨</b>';
      if (k === 'plus') return '+';
      if (k === 'unblockable') return '<span class="tag tag-u">Unblockable</span> ';
      if (k === 'boosts') return '<span class="tag tag-b">Boosts</span>';
      if (['each'].includes(k)) return 'each <b class="arr">⇨</b>';
      if (['witharrow', 'ifarrow', 'triggeredarrow', 'withoutarrow'].includes(k)) return '<b class="arr">⇨</b>';
      if (k === 'strengthened') return '<span class="tag">Strengthen</span> ';
      if (k === 'modifiers') return 'Modifier';
      if (k === 'opposing') return 'Opposing';
      if (k === 'deck') return 'deck';
      if (k === 'discarddeck') return 'discards';
      if (k === 'held') return 'held card';
      if (k === 'card') return 'card';
      if (k === 'thiscard') return 'this card';
      if (k === 'thiscreation') return 'this Cob';
      if (k === 'corecard') return 'Core';
      if (k === 'anyelement') return 'any Element';
      if (k === 'pong') return '<span class="tag">Puck</span>';
      if (k === 'block') return '<span class="tag">Block</span>';
      if (k === 'continuous') return '<span class="tag">Always</span>';
      if (k === 'play') return '<span class="tag">Play</span>';
      if (k === 'powerVPower') return '<span class="tag">Power vs Power</span>';
      if (k === 'collideAdvantage') return '<span class="tag">Collide</span>';
      return '';
    }).replace(/⇨/g, '<b class="arr">⇨</b>');
}
// Card names anywhere in text become hoverable links that pop up the card's face
const NAME_DEFS = {};
// persona cards: drawn with the same card face as the deck cards (no Structure, no art yet)
// each character's persona card (the characters and their locked abilities are in engine.js: CHARACTERS)
export const PERSONA_FX = {};
for (const id of PERSONA_IDS) { PERSONA_FX[id] = PERSONAS[id].fx; DEFS['persona-' + id] = { id: 'persona-' + id, name: PERSONAS[id].name, base: 0, comp: [PERSONAS[id].el], fx: [PERSONAS[id].fx], type: 'Persona', release: 'Persona', persona: id, flavor: PERSONAS[id].blurb }; }
for (const d of CARD_DATA) (NAME_DEFS[d.name] = NAME_DEFS[d.name] || []).push(d.id);
const NAME_RE = new RegExp('(?<![\\w\'-])(' + Object.keys(NAME_DEFS).sort((a, b) => b.length - a.length)
  .map(n => esc(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\w-])', 'g');
function linkNames(escaped, refs) {
  return escaped.replace(NAME_RE, m => `<span class="cn" data-card="${m}"${refs && refs[m] ? ` data-id="${esc(refs[m])}"` : ''} tabindex="0">${m}</span>`);
}
export function cn(name, id) { return `<span class="cn" data-card="${esc(name)}"${id ? ` data-id="${esc(id)}"` : ''} tabindex="0">${esc(name)}</span>`; }
function refsOf(cards) { const r = {}; for (const c of cards) if (c && !c.faceDown) r[c.def.name] = c.def.id; return r; }

function compHTML(comp) {
  if (!comp.length) return '<span class="nocomp">no Structure</span>';
  return comp.map(e => ic(e)).join('');
}

// ----- state -----------------------------------------------------------------
export const UI = {
  game: null, runner: null, pending: null, sel: new Map(), pick: [], viewer: 0,
  handoffFor: null, revealedTo: null, busy: false, token: 0,
  settings: { speed: 1400, revealAI: false, revealColl: false, privacy: true, follow: true, checkpoints: true },
  paused: false, wake: null, timer: null,
};

export function humans() { return UI.game ? UI.game.players.filter(p => !p.ai) : []; }

function mainEl(d) {
  const n = {};
  for (const x of d.comp) n[x] = (n[x] || 0) + 1;
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || 'power';
}
export function cardBack(o = {}) {
  return `<div class="card back ${o.cls || ''}" aria-label="Face-down card"></div>`;
}
// Art fills the whole card (as in component.studio); Image_Offset / Image_Zoom from the card sheet nudge the crop
function artLayer(d, el) {
  const a = ART[d.id];
  if (!a) return `<div class="cbg noart el-${el}"></div>`;
  const off = Math.max(-40, Math.min(40, Math.round(a[1] * 0.12)));
  // never let a nudge open a gap at the card's edge: zoom in just enough to keep it covered
  const zoom = Math.max(a[2] || 0, Math.ceil(100 * (244 + 2 * Math.abs(off)) / 251), 100);
  return `<div class="cbg art-${a[0].slice(4, -5)}" style="--ao:${off}px;--az:${zoom}%"></div>`;
}
const compRows = n => n > 4 ? Math.ceil(n / 2) : Math.max(n, 1);
const layOK = d => Array.isArray(d.lay) && d.lay.length === d.comp.length && d.comp.length > 0;
const layPad = lay => { const cols = lay.filter(x => x <= 6).map(x => (x - 1) % 3); return cols.length ? 7 + (3 - Math.min(...cols)) * 25 + 4 : 10; };
const compCls = d => layOK(d) ? 'laid' : (d.comp.length > 4 ? 'comp2' + (d.name.length > 16 ? ' longname' : '') : d.comp.length ? '' : 'comp0');
export function cardHTML(c, o = {}) {
  if (!c) return '';
  if (o.back || c.faceDown) return cardBack(o);
  const d = c.def, el = mainEl(d);
  const role = o.role ? `<span class="role role-${o.role}">${SLOT_NAME[o.role]}</span>` : '';
  const fx = d.fx.length ? d.fx.map(([t, txt], i) => `<div class="fx${o.fireIdx === i ? ' fired' : ''}${o.rowState && o.rowState[i] ? ' ' + o.rowState[i] : ''}"><span class="fxkind">${fxKind(t)}</span><span class="fxt">${colorEl(fxText(txt))}</span></div>`).join('') : '';
  return `<div class="card ${o.cls || ''} ${o.role ? 'has-role' : ''} ${compCls(d)}" data-pid="${esc(d.id)}" data-uid="${c.uid}" ${o.flip ? 'data-flip="1"' : ''} ${o.drag ? 'data-drag="1"' : ''} ${o.click ? `data-act="${o.click}" tabindex="0" role="button"` : ''}>
    ${role}
    ${artLayer(d, el)}
    <div class="chead"${layOK(d) ? ` style="padding-right:${layPad(d.lay)}px"` : ''}><div class="ctop"><span class="cname">${esc(d.name)}</span></div></div>
    ${layOK(d) ? `<div class="ccomp lay" title="Structure ${d.base}">${d.comp.map((e, i) => { const x = d.lay[i] - 1; return `<span class="lc" style="right:${(2 - x % 3) * 25}px;top:${Math.floor(x / 3) * 25}px">${ic(e)}</span>`; }).join('')}</div>` : `<div class="ccomp" style="--rows:${compRows(d.comp.length)}" title="Structure ${d.base}">${d.comp.map(e => ic(e)).join('')}</div>`}
    <div class="cart" aria-hidden="true">${ART[d.id] ? '' : ic(el, 'art-ic')}</div>
    ${fx || FLAVOR[d.id] ? `<div class="cfx">${fx}${FLAVOR[d.id] ? `<div class="flavor">${esc(FLAVOR[d.id])}</div>` : ''}</div>` : ''}
    <div class="cfoot">${ic('magic')}<b class="rel">${esc(d.release || 'B1')}</b> • Cobble &amp; Collide™ • © 2026</div>
  </div>`;
}

// ----- physical stacks: Modifiers tucked under the Core the way they sit on the table -----
// Strengthen peeks out above and to the right (Name + Structure), Enhance below (Effect text),
// Boost to the left (face-down edges). Offsets are relative to the Core.
const CARD_W = 172, CARD_H = 240, STR_DX = 34, BOO_DX = 22;
// How much of each card shows when tucked, measured from the real card face (name strip on top, Effect box at the bottom)
const REVEAL = {};
export function measureCards() {
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden';
  box.innerHTML = CARD_DATA.map(d => `<div class="sc-measure" data-id="${esc(d.id)}">${cardHTML({ uid: 0, def: d })}</div>`).join('');
  document.body.appendChild(box);
  box.querySelectorAll('.sc-measure').forEach(m => {
    const card = m.firstElementChild, cr = card.getBoundingClientRect();
    const name = card.querySelector('.ctop').getBoundingClientRect(), fxEl = card.querySelector('.cfx') || card.querySelector('.cfoot'), fx = fxEl.getBoundingClientRect();
    REVEAL[m.dataset.id] = { str: Math.round(name.bottom - cr.top + 11), enh: Math.round(cr.bottom - fx.top + 4) };
  });
  box.remove();
}
function strReveal(c) { return c.faceDown ? 34 : Math.max(34, REVEAL[c.def.id] ? REVEAL[c.def.id].str : 40); }
function enhReveal(c) { return c.faceDown ? 40 : Math.min(200, REVEAL[c.def.id] ? REVEAL[c.def.id].enh : 80); }
function jitter(uid, amt) { const x = Math.sin(uid * 12.9898) * 43758.5453; return ((x - Math.floor(x)) - 0.5) * 2 * amt; }
function stackScale() { return window.innerWidth < 640 ? 1.3 : 1.15; }
// every Puck/Block spot on the table is a fixed size; a big Cob shrinks to fit instead of pushing the table around
function spotSize() {
  // phones: Puck and Block sit side by side in fixed-height boxes; measure the real spot (in its own CSS pixels)
  if (window.innerWidth <= 640) { const sp = document.querySelector('#arena .crea:not(.empty) .spot'); if (sp && sp.clientWidth > 40) return { w: sp.clientWidth - 6, h: sp.clientHeight - 6 }; }
  const aw = ($('#arena') && $('#arena').clientWidth) || 900, one = window.innerWidth <= 900;
  return { w: Math.max(160, (one ? aw : (aw - 56) / 2) - 24 - 104), h: one ? 330 : 456 };
}
function layoutStack(cr, phantom) {
  const str = cr ? cr.str : [], enh = cr ? cr.enh : [], boo = cr ? cr.boo : [];
  const extra = phantom ? 1 : 0;
  const sr = str.map(strReveal), er = enh.map(enhReveal);
  const top = sr.reduce((a, b) => a + b, 0) + (phantom ? 40 : 0);
  const bottom = er.reduce((a, b) => a + b, 0) + (phantom ? 70 : 0);
  const coreX = BOO_DX * (boo.length + extra) + 6, coreY = top + 6;
  const items = [];
  let acc = 0;
  str.forEach((c, i) => { acc += sr[i]; items.push({ c, slot: 'str', dx: STR_DX * (i + 1), dy: -acc, z: 60 - i }); });
  acc = 0;
  enh.forEach((c, i) => { acc += er[i]; items.push({ c, slot: 'enh', dx: jitter(c.uid, 4), dy: acc, z: 40 - i }); });
  boo.forEach((c, i) => items.push({ c, slot: 'boo', dx: -BOO_DX * (i + 1), dy: 8, z: 20 - i }));
  const ph = phantom ? {
    str: { dx: STR_DX * (str.length + 1), dy: -(sr.reduce((a, b) => a + b, 0) + 40) },
    enh: { dx: 0, dy: er.reduce((a, b) => a + b, 0) + 70 },
    boo: { dx: -BOO_DX * (boo.length + 1), dy: 8 },
  } : null;
  return { coreX, coreY, items, ph, w: coreX + CARD_W + STR_DX * (str.length + extra) + 10, h: coreY + CARD_H + bottom + 10 };
}
function slotDiv(c, slot, dx, dy, z, o = {}) {
  const pop = slot !== 'core' && !c.faceDown;
  const firing = UI.firing && UI.firing.has(c.uid) ? ' firing' : '';
  return `<div class="sc sc-${slot}${firing}" data-slot="${slot}" data-uid="${c.uid}" data-flip="1" ${pop ? `data-card="${esc(c.def.name)}" data-id="${esc(c.def.id)}"` : ''}
    ${o.drag ? 'data-drag="1"' : ''} ${o.drag ? 'data-act="cycle" tabindex="0" role="button"' : ''}
    style="--dx:${dx.toFixed(1)};--dy:${dy.toFixed(1)};--r:${(slot === 'core' ? jitter(c.uid, 0.6) : jitter(c.uid + 7, 1.4)).toFixed(2)};z-index:${z};transform-origin:${(CARD_W / 2 + dx).toFixed(1)}px ${(CARD_H / 2 + dy).toFixed(1)}px">
    ${slot === 'boo' ? cardBack() : cardHTML(c, { rowState: o.rowState, fireIdx: UI.firingFx && UI.firingFx.has(c.uid) && UI.firing && UI.firing.has(c.uid) ? UI.firingFx.get(c.uid) : -1 })}</div>`;
}
// Each Effect line on a Cob is bright when it can occur and dim ('off') when it can't right now:
// wrong position (a Puck line on the Block), its condition isn't met, or its On-Play has already occurred.
const FX_W = { continuous: ['C'], pong: ['P'], block: ['B'], 'continuous-collide': ['CC'], 'block-collide': ['BC'], 'pong-collide': ['PC'],
  incoming: ['IN'], immediate: ['IM'], play: ['PL'], 'play-optional': ['OP'], 'casting-optional': ['OP'] };
const FX_ROLE = t => /^(pong|incoming)/.test(t) ? 'pong' : /^(block|immediate)/.test(t) ? 'block' : null;
function blockPreview() {
  const req = UI.pending, g = UI.game;
  if (!helpOn('preview')) return null;
  if (!req || req.type !== 'construct' || req.purpose !== 'block' || !g || !g.pong || !g.pong.cr) return null;
  const b = buildSel(req);
  if (!b) return null;
  try { return calcPair(g, g.pong.cr, b, PH.OPPOSED); } catch (e) { return null; }
}
function fxRowStates(c, cr) {
  if (!c || !cr || c.faceDown || !helpOn('cues')) return null;
  const g = UI.game, d = c.def, effs = EFFECTS[d.id] || [];
  // while a Block is being built, the Puck's lines show what the Block as it stands now would trigger
  const pv = cr.role === 'pong' ? blockPreview() : null;
  const mine = pv ? pv.p : cr.role === 'pong' ? UI.lastRes && UI.lastRes.pong : UI.lastRes && UI.lastRes.block;
  const theirs = pv ? pv.b : cr.role === 'pong' ? UI.lastRes && UI.lastRes.block : UI.lastRes && UI.lastRes.pong;
  const used = {};
  return d.fx.map(([t]) => {
    if (/^(play|casting)/.test(t)) return c.playDone ? 'off' : '';
    const need = FX_ROLE(t);
    if (need && cr.role !== need) return 'off';
    // pair this line with the matching engine Effect, in order, to test its condition
    const ws = FX_W[t]; if (!ws) return '';
    const list = effs.filter(e => ws.includes(e.w)); const k = used[t] || 0; used[t] = k + 1;
    const e = list[k]; if (!e || !mine || !mine.view) return '';
    try {
      if (!holds(e.if, mine.view, theirs ? theirs.view : null)) return 'off';
      const v = mine.view, ov = theirs ? theirs.view : null;
      if (e.k === 'add' && e.per) {   // "each X" lines with no X give nothing
        const mult = e.per === 'BOOST' ? v.boosts : e.per === 'mod' ? v.mods : e.per.startsWith('oppEl:') ? (ov ? ov.count(e.per.slice(6)) : 0)
          : e.per === 'shared' ? (ov ? ELEMENTS.filter(el => v.has(el) && ov.has(el)).length : 0) : 1;
        if (!mult) return 'off';
      }
    } catch (err) { return ''; }
    return '';
  });
}
// The imaginary Strengthen: Elements and Raw Power a Cob gains from Effects (Core, Enhances, persona, and later Kit, Arena…)
// sit on one see-through Strengthen at the top of the stack. It is not a card: nothing can target, move or count it.
function gainSources(res) {
  if (!res || !res.parts) return null;
  const tot = {}, src = [];
  for (const p of res.parts) {
    if (!p.gains || p.set != null) continue;
    const pos = Object.entries(p.gains).filter(([, n]) => n > 0);
    if (!pos.length) continue;
    for (const [k, n] of pos) tot[k] = (tot[k] || 0) + n;
    src.push({ name: p.name, id: p.id, gains: Object.fromEntries(pos) });
  }
  return src.length ? { tot, src } : null;
}
// shown as a see-through tab to the right of the whole Cob, level with the Core: clearly not a card in the stack
const IMAG_W = 74;
function imaginaryHTML(gs, x, y) {
  const order = ELEMENTS.concat(['power']), icons = [];
  for (const k of order) for (let i = 0; i < (gs.tot[k] || 0); i++) icons.push(k);
  const shown = icons.slice(0, 16), more = icons.length - shown.length;
  const rows = gs.src.map(s => `<div class="it-src"><b>${esc(s.name)}</b> ${Object.entries(s.gains).map(([k, n]) => `${ic(k, 'in')}${n > 1 ? `<small>×${n}</small>` : ''}`).join(' ')}</div>`).join('');
  const tip = gs.src.map(s => `${s.name}: ${Object.entries(s.gains).map(([k, n]) => `+${n} ${EL_LABEL[k] || k}`).join(', ')}`).join(' · ');
  return `<div class="imag-tab" data-act="imagtab" tabindex="0" role="button" aria-label="${esc('Gained from Effects: ' + tip)}" title="${esc('Gained from Effects (not a card) — ' + tip)}" style="left:${x}px;top:${y}px">
    <div class="it-head">From<br>Effects</div><div class="it-icons">${shown.map(e => ic(e)).join('')}</div>${more > 0 ? `<div class="it-more">+${more}</div>` : ''}
    <div class="it-pop">${rows}<div class="it-note">Not a card: what Effects add to this Cob.</div></div></div>`;
}
export function stackHTML(cr, o = {}) {
  const gs = cr && cr.core && helpOn('gains') ? gainSources(o.res) : null;
  const L = layoutStack(cr, o.building);
  if (gs) L.w += IMAG_W + 8;   // room for the gains tab on the right
  const fit = spotSize();
  const s = Math.min(stackScale(), fit.w / L.w, fit.h / L.h);
  const drag = !!o.building;
  let inner = '';
  // On-Play Effects that have already occurred are covered, like a Strengthen's Effects
  const rs = c => o.building ? null : fxRowStates(c, cr);
  if (gs) inner += imaginaryHTML(gs, L.w - IMAG_W - 2, L.coreY + CARD_H / 2);
  for (const it of L.items) inner += slotDiv(it.c, it.slot, it.dx, it.dy, it.z, { drag, rowState: rs(it.c) });
  if (cr && cr.core) inner += slotDiv(cr.core, 'core', 0, 0, 100, { drag: drag && !o.fixedCore, rowState: rs(cr.core) });
  if (o.building) {
    const lbl = { str: 'Strengthen', enh: 'Enhance', boo: 'Boost' };
    for (const k of ['boo', 'str', 'enh']) {
      const p = L.ph[k];
      inner += `<div class="phs phs-${k}" style="--dx:${p.dx};--dy:${p.dy};z-index:${k === 'boo' ? 1 : 2}"><span>${lbl[k]}</span></div>`;
    }
    if (!cr || !cr.core) {
      const waiting = cr && (cr.str.length + cr.enh.length + cr.boo.length);   // Modifiers waiting for a Core: the empty Core spot sits on top of them
      inner += `<div class="phs phs-core ${waiting ? 'phs-wait' : ''}" data-slot="core" style="--dx:0;--dy:0;z-index:${waiting ? 101 : 3}"><span>Core</span><em>${waiting ? 'Add a Core to Cobble' : 'Drop your first card here'}</em></div>`;
    }
  }
  return `<div class="stack-wrap ${o.building ? 'building' : ''}" ${o.building ? 'data-buildstack="1"' : ''} data-owner="${cr && cr.owner != null ? cr.owner : ''}" style="width:${(L.w * s).toFixed(0)}px;height:${(L.h * s).toFixed(0)}px">
    <div class="stack" style="width:${L.w}px;height:${L.h}px;--s:${s};--cx:${L.coreX}px;--cy:${L.coreY}px">${inner}</div></div>`;
}

// FLIP: remember where every card was, re-render, then glide each card from its old spot to its new one
function flip(fn) {
  const sel = '[data-flip][data-uid]';
  const before = new Map();
  document.querySelectorAll(sel).forEach(el => { if (el.dataset.uid !== '0') before.set(el.dataset.uid, el.getBoundingClientRect()); });
  const seats = {};
  document.querySelectorAll('[data-seat]').forEach(el => seats[el.dataset.seat] = el.getBoundingClientRect());
  const olds = new Map();
  document.querySelectorAll('#arena [data-flip][data-uid], #hand [data-flip][data-uid]').forEach(el => { if (el.dataset.uid !== '0') olds.set(el.dataset.uid, el); });
  const collBefore = UI.game ? UI.game.players.map(p => p.coll.map(c => c.uid)) : null;
  const handRects = {};
  document.querySelectorAll('[data-seat] .minihand').forEach(el => { handRects[el.closest('[data-seat]').dataset.seat] = el.getBoundingClientRect(); });
  // cards that were in the deck, the discards or a pull at the last render: if they turn up on the table or in a hand, they fly from that pile
  // (the game state has already moved on when render() runs, so compare with the snapshot taken after the previous render)
  const snap = UI.game && UI.snap && UI.snap.game === UI.game ? UI.snap : null;
  const src = snap ? snap.src : new Map(), handsBefore = snap ? snap.hands : null, pileR = {};
  const blockWrap = stackEl('block'), blockR = blockWrap ? blockWrap.getBoundingClientRect() : null;   // where the Block stood, for a rollover
  for (const q of ['#pileDeck', '#pileDisc']) { const el = document.querySelector(q + ' .pile-cards'); if (el) pileR[q] = el.getBoundingClientRect(); }
  fn();
  if (UI.game) {
    const g = UI.game, m = new Map();
    for (const c of g.deck) m.set(String(c.uid), '#pileDeck');
    for (const c of (g.pulled || [])) m.set(String(c.uid), '#pileDeck');
    for (const c of g.discard) m.set(String(c.uid), '#pileDisc');
    const wasBlock = snap && snap.blockCore, pc = g.pong && g.pong.cr && g.pong.cr.core;
    if (wasBlock && pc && String(pc.uid) === wasBlock && !g.block) UI.rollover = { from: blockR };   // the Block rolled over into the Puck
    UI.snap = { game: g, src: m, hands: g.players.map(p => new Set(p.hand.map(c => String(c.uid)))), blockCore: g.block && g.block.core ? String(g.block.core.uid) : null };
  }
  try { drawFx(src, handsBefore); } catch (e) { console.error(e); }
  try { ghosts(olds, before); collectFx(collBefore, olds, handRects); } catch (e) { console.error(e); }
  try { tableFx(); } catch (e) { console.error(e); }
  const drop = UI.dropFrom; UI.dropFrom = null;
  const roll = UI.rollover; UI.rollover = null;
  if (UI.settings.speed === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // a rollover: the whole Cob slides from the Block spot to the Puck spot as one piece (its cards skip their own glide)
  let rollUids = null;
  if (roll) { const w = stackEl('pong'); if (w && roll.from) { rollUids = new Set([...w.querySelectorAll('[data-uid]')].map(e => e.dataset.uid)); rolloverFx(w, roll.from); } else promoteFx(); }
  const dur = Math.max(220, Math.min(560, UI.settings.speed * 0.32));
  document.querySelectorAll(sel).forEach(el => {
    const u = el.dataset.uid;
    if (rollUids && rollUids.has(u)) return;
    let r0 = drop && String(drop.uid) === u ? drop.rect : before.get(u);
    let fade = false, delay = 0;
    if (!r0 && src.has(u) && pileR[src.get(u)]) { r0 = pileR[src.get(u)]; delay = (UI.fromPile = (UI.fromPile || 0) + 1) * 110 - 110; }
    if (!r0) {
      const w = el.closest('[data-owner]');
      const sr = w && seats[w.dataset.owner];
      if (!sr || !el.closest('#arena')) return;
      r0 = { left: sr.left + sr.width / 2 - 20, top: sr.top + sr.height / 2 - 28, width: 40, height: 56 };
      fade = true;
    }
    const r1 = el.getBoundingClientRect();
    if (!r1.width) return;
    const k = r1.width / (el.offsetWidth || r1.width);
    const dx = (r0.left + r0.width / 2 - (r1.left + r1.width / 2)) / k, dy = (r0.top + r0.height / 2 - (r1.top + r1.height / 2)) / k;
    const sc = r0.width / r1.width;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sc - 1) < 0.02) return;
    el.animate([
      { translate: `${dx}px ${dy}px`, scale: `${sc}`, opacity: fade ? 0 : 1 },
      { translate: '0px 0px', scale: '1', opacity: 1 },
    ], { duration: delay ? dur * 1.25 : dur, delay, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.25,1)' });
  });
  UI.fromPile = 0;
}

// cards that left the table fly to wherever they went: the discards, a player's hand or Collection, the deck
// a Collected card that wasn't visible (another player's hand, or the deck) slides from their seat's hand
// into their Collection; the Collection pile bumps when a card lands
function collectFx(collBefore, olds, handRects) {
  const g = UI.game; if (!g || !collBefore) return;
  if (UI.settings.speed === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dur = Math.max(500, Math.min(1100, UI.settings.speed * 0.6));
  g.players.forEach((p, id) => {
    const fresh = p.coll.filter(c => !collBefore[id] || !collBefore[id].includes(c.uid));
    if (!fresh.length) return;
    const dest = document.querySelector(`[data-seat="${id}"] .minicoll`); if (!dest) return;
    fresh.forEach((c, k) => {
      const seen = olds.has(String(c.uid));
      const delay = k * 90 + (seen ? 0 : 0);
      if (!seen) {
        const r0 = handRects[id] || document.querySelector(`[data-seat="${id}"] .minihand`).getBoundingClientRect(), r1 = dest.getBoundingClientRect();
        const gh = document.createElement('div'); gh.className = 'ghost-card'; gh.innerHTML = cardBack();
        gh.style.cssText = `left:${r0.left + r0.width / 2 - CARD_W / 2}px;top:${r0.top + r0.height / 2 - CARD_H / 2}px;width:${CARD_W}px;height:${CARD_H}px`;
        document.body.appendChild(gh);
        const dx = r1.left + r1.width / 2 - (r0.left + r0.width / 2), dy = r1.top + r1.height / 2 - (r0.top + r0.height / 2);
        gh.animate([{ translate: '0 0', scale: '.14', rotate: '0deg' }, { translate: `${dx / 2}px ${dy / 2 - 40}px`, scale: '.3', rotate: '-14deg', offset: .5 }, { translate: `${dx}px ${dy}px`, scale: '.1', rotate: '0deg' }],
          { duration: dur, delay, easing: 'cubic-bezier(.3,.6,.35,1)', fill: 'both' }).finished.then(() => gh.remove(), () => gh.remove());
      }
      setTimeout(() => {
        const d = document.querySelector(`[data-seat="${id}"] .minicoll`);
        if (d) d.animate([{ scale: '1' }, { scale: '1.35', filter: 'drop-shadow(0 0 8px #ffd36b)' }, { scale: '1' }], { duration: 420 });
        const tag = document.createElement('div'); tag.className = 'impact ib-coll'; tag.innerHTML = '<span class="ib-k">Collected</span><b>+1</b>';
        const r = (d || dest).getBoundingClientRect(); tag.style.left = (r.left + r.width / 2) + 'px'; tag.style.top = r.top + 'px';
        document.body.appendChild(tag);
        tag.animate([{ opacity: 0, translate: '-50% 0' }, { opacity: 1, translate: '-50% -60%', offset: .2 }, { opacity: 1, translate: '-50% -90%', offset: .7 }, { opacity: 0, translate: '-50% -130%' }], { duration: 1300, fill: 'both' }).finished.then(() => tag.remove(), () => tag.remove());
      }, delay + dur * 0.9);
    });
  });
}
function ghosts(olds, before) {
  if (UI.settings.speed === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const g = UI.game; if (!g) return;
  const where = new Map();
  for (const c of g.discard) where.set(String(c.uid), ['#pileDisc', true]);
  const me = viewerId();
  for (const c of g.deck) where.set(String(c.uid), ['#pileDeck', false]);
  for (const p of g.players) {
    for (const c of p.hand) where.set(String(c.uid), [`[data-seat="${p.id}"] .minihand`, false]);
    for (const c of p.coll) where.set(String(c.uid), [`[data-seat="${p.id}"] .minicoll`, p.id === me]);
  }
  const dur = Math.max(380, Math.min(900, UI.settings.speed * 0.5));
  let n = 0;
  for (const [u, el] of olds) {
    if (document.querySelector(`[data-flip][data-uid="${u}"]`) || n > 24) continue;
    const w = where.get(u); if (!w) continue;
    const dest = document.querySelector(w[0]); if (!dest) continue;
    const r0 = before.get(u), r1 = dest.getBoundingClientRect();
    if (!r0 || !r1.width) continue;
    const gh = document.createElement('div');
    gh.className = 'ghost-card';
    const card = el.querySelector('.card') || el;
    gh.innerHTML = w[1] ? card.outerHTML : cardBack();
    const k = r0.width / CARD_W, k1 = Math.min(0.3, r1.height / CARD_H);
    gh.style.cssText = `left:${r0.left}px;top:${r0.top}px;width:${CARD_W}px;height:${CARD_H}px`;
    document.body.appendChild(gh);
    // transform-origin is the centre, so translate moves the centre: start on the old spot, end on the destination
    const x0 = r0.width / 2 - CARD_W / 2, y0 = r0.height / 2 - CARD_H / 2;
    const x1 = r1.left + r1.width / 2 - r0.left - CARD_W / 2, y1 = r1.top + r1.height / 2 - r0.top - CARD_H / 2;
    const spin = jitter(+u, 160), delay = n * 45;
    gh.animate([
      { translate: `${x0}px ${y0}px`, rotate: '0deg', scale: `${k}`, opacity: 1 },
      { translate: `${x0 + (x1 - x0) * 0.45}px ${y0 + (y1 - y0) * 0.45 - 60}px`, rotate: `${spin * 0.5}deg`, scale: `${(k + k1) / 2}`, opacity: 1, offset: 0.45 },
      { translate: `${x1}px ${y1}px`, rotate: `${spin}deg`, scale: `${k1}`, opacity: 0.25 },
    ], { duration: dur, delay, easing: 'cubic-bezier(.3,.6,.35,1)', fill: 'both' }).finished.then(() => gh.remove(), () => gh.remove());
    n++;
  }
}

// ----- the table: rally path, the ball, and the physical beats (serve, collide, hit) -----
export const TABLE = { path: [], lastAnim: -1, ball: null };
function tableBox() { const tt = $('#tabletop'), r = tt.getBoundingClientRect(); return { left: r.left, top: r.top, width: tt.offsetWidth, height: tt.offsetHeight, k: r.width / (tt.offsetWidth || r.width) }; }
function seatCenter(id, box) {
  const el = document.querySelector(`[data-seat="${id}"]`); if (!el) return null;
  const r = el.getBoundingClientRect(), k = box.k || 1;
  return { x: (r.left + r.width / 2 - box.left) / k, y: (r.top + r.height / 2 - box.top) / k };
}
function curveBetween(a, b, box, bend) {
  // bow the throw toward the middle of the table, like a ball lobbed across it
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, cx = box.width / 2, cy = box.height / 2;
  const qx = mx + (cx - mx) * bend, qy = my + (cy - my) * bend - 40;
  return `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${qx.toFixed(1)},${qy.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
}
export function drawPath() {
  const svg = $('#rallyPath'), tt = $('#tabletop'); if (!svg || !tt) return null;
  const r = tt.getBoundingClientRect(), k = r.width / (tt.offsetWidth || r.width);
  const box = { left: r.left, top: r.top, width: tt.offsetWidth, height: tt.offsetHeight, k };
  svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  const segs = TABLE.path.slice(-6);
  let out = '', last = null;
  segs.forEach((s, i) => {
    const a = seatCenter(s.from, box), b = seatCenter(s.to, box); if (!a || !b) return;
    const d = curveBetween(a, b, box, s.t === 'deflect' ? -0.25 : 0.45);
    const age = segs.length - 1 - i;
    out += `<path d="${d}" class="seg seg-${s.t} ${age ? 'old' : 'cur'}" style="--age:${age}" ${age ? '' : 'marker-end="url(#arrowHead)"'}/>`;
    if (!age) last = d;
  });
  svg.innerHTML = `<defs><marker id="arrowHead" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#ffd27a"/></marker></defs>${out}<path id="ballTrack" d="${last || ''}" fill="none" stroke="none"/>`;
  return last;
}
export function placeBall(atEnd = true) {
  const ball = $('#ball'), track = $('#ballTrack');
  const g = UI.game;
  if (!ball) return;
  if (!track || !track.getAttribute('d') || !g.pong) { ball.hidden = true; return; }
  const L = track.getTotalLength(), f = CLOCK.req ? CLOCK.f || 0 : (atEnd ? 1 : 0);   // on the clock, the Puck travels the arrow as time runs out
  const pt = track.getPointAtLength(Math.max(0, L - 34) * f);
  ball.hidden = false; ball.style.left = pt.x + 'px'; ball.style.top = pt.y + 'px';
  const lab = document.getElementById('ballClock');
  if (lab) { lab.style.left = pt.x + 'px'; lab.style.top = pt.y + 'px'; }
}
function flyBall(dur, careen) {
  const ball = $('#ball'), track = $('#ballTrack');
  if (!ball || !track || !track.getAttribute('d')) return;
  const L = track.getTotalLength(), frames = [];
  for (let i = 0; i <= 24; i++) {
    const p = track.getPointAtLength((L - 34) * i / 24);
    frames.push({ left: p.x + 'px', top: p.y + 'px', rotate: `${i * (careen ? 50 : 25)}deg`, scale: `${1 + Math.sin(Math.PI * i / 24) * 0.45}` });
  }
  ball.hidden = false;
  ball.animate(frames, { duration: dur, easing: 'cubic-bezier(.35,.1,.3,1)' });
}
function shake(el, mag = 6, dur = 420) {
  if (!el) return;
  el.animate([0, 1, -1, 0.8, -0.6, 0.3, 0].map((k, i) => ({ translate: `${k * mag}px ${i % 2 ? -k * mag * 0.4 : 0}px` })), { duration: dur, easing: 'linear' });
}
function lunge(el, dx, dur) {
  if (!el) return;
  el.animate([{ translate: '0 0' }, { translate: `${dx}px 0`, offset: 0.45 }, { translate: `${-dx * 0.25}px 0`, offset: 0.7 }, { translate: '0 0' }], { duration: dur, easing: 'cubic-bezier(.3,.7,.3,1)' });
}
// Casting: the cards land one at a time (Core, then each Strengthen, Enhance and Boost) and a little tag
// shows what each one did to the Cob while the Total Power counts up
function castSequence(cr, role) {
  const wrap = stackEl(role), g = UI.game;
  if (!wrap) return 0;
  const order = [['core', cr.core], ...cr.str.map(c => ['str', c]), ...cr.enh.map(c => ['enh', c]), ...cr.boo.map(c => ['boo', c])];
  const step = Math.max(200, Math.min(650, UI.settings.speed * 0.3));
  const part = newCreation(cr.core, cr.role, cr.owner);
  const steps = [];
  let prev = null;
  for (const [slot, c] of order) {
    if (slot !== 'core') part[slot].push(c);
    let r = null;
    try { r = calc(g, part, null, PH.PLAY); } catch (e) { /* partial Cobs can be odd; skip the numbers */ }
    steps.push({ slot, c, r, prev });
    if (r) prev = r;
  }
  const pwB = wrap.closest('.crea') && wrap.closest('.crea').querySelector('.pw > b');
  const finalTxt = pwB ? pwB.textContent : '';
  if (pwB) pwB.textContent = '0';
  const FROM = { core: [0, -46], str: [56, -56], enh: [0, 80], boo: [-70, 0] };
  // the imaginary Strengthen (gains from Effects) appears once the real cards have landed
  const im = wrap.querySelector('.imag-tab');
  if (im) im.animate([{ opacity: 0, translate: '-24px 0px' }, { opacity: 1, translate: '0px 0px' }], { duration: step * 0.9, delay: steps.length * step, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' });
  steps.forEach((st, i) => {
    const el = wrap.querySelector(`.sc[data-uid="${st.c.uid}"]`);
    if (!el) return;
    const f = FROM[st.slot];
    el.animate([{ opacity: 0, translate: `${f[0]}px ${f[1]}px`, scale: '1.12' }, { opacity: 1, translate: '0px 0px', scale: '1' }],
      { duration: step * 0.9, delay: i * step, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' });
    setTimeout(() => {
      if (!el.isConnected) return;
      impactBadge(el, st);
      if (pwB && pwB.isConnected && st.r) {
        pwB.textContent = i === steps.length - 1 ? finalTxt : st.r.power;
        pwB.animate([{ scale: '1' }, { scale: '1.35', color: '#ffd36b' }, { scale: '1' }], { duration: 360 });
      }
    }, i * step + step * 0.55);
  });
  if (pwB) setTimeout(() => { if (pwB.isConnected) pwB.textContent = finalTxt; }, steps.length * step + 200);
  return steps.length * step + 500;
}
function elDiff(a, b) {
  const out = [];
  for (const el of ELEMENTS.concat(['power'])) { const d = ((a && a.els[el]) || 0) - ((b && b.els[el]) || 0); for (let k = 0; k < Math.min(Math.abs(d), 6); k++) out.push([el, d > 0]); }
  return out;
}
function impactBadge(el, st) {
  if (!helpOn('power')) return;
  const c = st.c, r = st.r, p = st.prev;
  const dp = r && p ? r.power - p.power : r ? r.power : 0;
  const icons = list => list.map(([e, plus]) => `<span class="${plus ? '' : 'minus'}">${ic(e)}</span>`).join('');
  let html = '';
  if (st.slot === 'core') html = `<span class="ib-k">Core</span>${c.def.comp.map(e => ic(e)).join('')}<b>${r ? r.power : c.def.base}</b>`;
  else if (st.slot === 'str') html = `<span class="ib-k">Strengthen</span>${c.def.comp.map(e => ic(e)).join('')}<b>+${c.def.comp.length}</b>${dp !== c.def.comp.length && r && p ? `<em>= ${r.power}</em>` : ''}`;
  else if (st.slot === 'boo') html = `<span class="ib-k">Boost</span><i class="ib-back"></i>${dp ? `<b>${dp > 0 ? '+' : '−'}${Math.abs(dp)}</b>` : '<b>+1 Boost</b>'}`;
  else {
    const gained = elDiff(r, p), unb = r && r.unblockable && !(p && p.unblockable);
    const kinds = c.def.fx.map(([t]) => fxKind(t)).join('');
    if (dp || gained.length || unb) html = `<span class="ib-k">Enhance</span>${kinds}${icons(gained)}${dp ? `<b>${dp > 0 ? '+' : '−'}${Math.abs(dp)}</b>` : ''}${unb ? '<span class="flag u">Unblockable</span>' : ''}`;
    else html = `<span class="ib-k">Enhance</span>${kinds}<em>${c.def.fx.length ? 'Effect ready' : 'no Effect'}</em>`;
  }
  const rr = el.getBoundingClientRect();
  const pos = { core: [rr.left + rr.width / 2, rr.top + rr.height * 0.45], str: [rr.right - 6, rr.top + 14], enh: [rr.left + rr.width / 2, rr.bottom - 12], boo: [rr.left + 8, rr.top + rr.height / 2] }[st.slot];
  const b = document.createElement('div');
  b.className = `impact ib-${st.slot}`;
  b.innerHTML = html;
  b.style.left = pos[0] + 'px'; b.style.top = pos[1] + 'px';
  document.body.appendChild(b);
  const life = Math.max(900, Math.min(2200, UI.settings.speed * 1.1));
  b.animate([{ opacity: 0, translate: '-50% -30%', scale: '.7' }, { opacity: 1, translate: '-50% -70%', scale: '1', offset: 0.15 }, { opacity: 1, translate: '-50% -95%', offset: 0.75 }, { opacity: 0, translate: '-50% -140%' }],
    { duration: life, easing: 'ease-out', fill: 'both' }).finished.then(() => b.remove(), () => b.remove());
}
// An Effect firing: a large call-out of that Effect beside its card, with the Elements it refers to
// and how many of each the Puck and Block have; matching Element icons on the cards pulse
function effectCallout(f, k, calm) {
  if (!helpOn('callouts')) return;
  const el = document.querySelector(`#arena .sc[data-uid="${f.c.uid}"]`);
  if (!el || f.i < 0) return;
  const [t, txt] = f.c.def.fx[f.i];
  const refs = [...new Set((txt.match(/\{\{(\w+)\}\}/g) || []).map(m => m.slice(2, -2)).filter(e => ELEMENTS.includes(e)))];
  const R = UI.lastRes || {}, cnt = (res, e) => (res && res.els && res.els[e]) || 0;
  const els = refs.map(e => {
    const pc = cnt(R.pong, e), bc = cnt(R.block, e), hot = pc + bc > 0;
    return `<span class="co-el ${hot ? 'hot' : ''}">${ic(e)}<em>${R.pong ? `Puck <b>${pc}</b>` : ''}${R.pong && R.block ? ' · ' : ''}${R.block ? `Block <b>${bc}</b>` : ''}</em></span>`;
  }).join('');
  const box = document.createElement('div');
  box.className = `callout co-${f.role}`;
  box.innerHTML = `<div class="co-head">${fxKind(t)}<b>${esc(f.c.def.name)}</b><span>${esc(FX_LABEL[t] || t)}</span></div>
    <div class="co-text">${fxText(txt)}</div>${els ? `<div class="co-els">${els}</div>` : ''}`;
  document.body.appendChild(box);
  const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
  let x = f.role === 'pong' ? r.right + 14 : r.left - w - 14, y = r.top + 10 + k * (h + 10);
  if (x + w > window.innerWidth - 8) x = r.left - w - 14;
  if (x < 8) x = Math.min(window.innerWidth - w - 8, r.right + 14);
  y = Math.max(70, Math.min(window.innerHeight - h - 8, y));
  box.style.left = x + 'px'; box.style.top = y + 'px';
  for (const e of refs) document.querySelectorAll(`#arena .sc .ccomp .ic[data-el="${e}"]`).forEach(n => n.classList.add('el-hot'));
  const life = Math.max(1700, Math.min(3600, UI.settings.speed * 1.5));
  if (calm) { setTimeout(() => box.remove(), life); return; }
  box.animate([{ opacity: 0, scale: '.6', translate: `${f.role === 'pong' ? -30 : 30}px 0` }, { opacity: 1, scale: '1.08', translate: '0 0', offset: 0.12 }, { opacity: 1, scale: '1', offset: 0.2 }, { opacity: 1, scale: '1', offset: 0.85 }, { opacity: 0, scale: '.96' }],
    { duration: life, easing: 'ease-out', fill: 'both' }).finished.then(() => box.remove(), () => box.remove());
  // a beam from the card to the call-out
  const beam = document.createElement('div');
  beam.className = 'co-beam';
  const x0 = f.role === 'pong' ? r.right - 8 : r.left + 8, x1 = f.role === 'pong' ? x : x + w, y0 = r.top + r.height * 0.75, y1 = y + 22;
  const len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
  beam.style.cssText = `left:${x0}px;top:${y0}px;width:${len}px;rotate:${ang}deg`;
  document.body.appendChild(beam);
  beam.animate([{ opacity: 0, scale: '0 1' }, { opacity: .9, scale: '1 1', offset: 0.15 }, { opacity: .7, offset: 0.8 }, { opacity: 0 }], { duration: life, fill: 'both' }).finished.then(() => beam.remove(), () => beam.remove());
}
export function stackEl(role) { return document.querySelector(`#arena .crea.${role} .stack-wrap`); }
function tableFx() {
  const g = UI.game; if (!g) return;
  if (TABLE.game !== g) { TABLE.game = g; TABLE.path = []; TABLE.lastAnim = -1; }
  // catch up on every line logged since the last render, so the rally path never misses a throw
  let line = null;
  for (let i = TABLE.lastAnim + 1; i < g.log.length; i++) {
    const l = g.log[i];
    if (l.anim) {
      if (l.anim.t === 'rally') TABLE.path = [];
      if (['serve', 'redirect', 'deflect'].includes(l.anim.t)) TABLE.path.push({ from: l.anim.from, to: l.anim.to, t: l.anim.t });
      line = l;
    }
  }
  const fresh = !!line && line === currentLine();
  TABLE.lastAnim = g.log.length - 1;
  if (g.over) TABLE.path = [];
  const calm = UI.settings.speed === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dur = Math.max(320, Math.min(1100, UI.settings.speed * 0.55));
  drawPath();
  placeBall(true);
  const cur = currentLine();
  if (cur && UI.firingNamed && UI.firingNamed.length && TABLE.calledFor !== cur.n) {
    TABLE.calledFor = cur.n;
    UI.firingNamed.slice(0, 2).forEach((f, k) => effectCallout(f, k, calm));
  }
  if (!fresh || calm) return;
  const a = line.anim, P = stackEl('pong'), B = stackEl('block');
  if (a.t === 'persona') { personaFire(a.pid); return; }
  if (['serve', 'redirect', 'deflect'].includes(a.t)) {
    flyBall(dur, a.t === 'deflect');
    // the Puck stack whooshes off toward its target
    const ttb = tableBox(), from = seatCenter(a.from, ttb), to = seatCenter(a.to, ttb);
    if (P && from && to) {
      const vx = to.x - from.x, vy = to.y - from.y, m = Math.hypot(vx, vy) || 1, ux = vx / m, uy = vy / m;
      const spin = a.t === 'deflect' ? 14 : 5;
      P.animate([
        { translate: `${-ux * 26}px ${-uy * 26}px`, rotate: `${-spin}deg` },
        { translate: `${ux * 34}px ${uy * 34 - 10}px`, rotate: `${spin}deg`, offset: 0.4 },
        { translate: `${-ux * 6}px ${-uy * 6}px`, rotate: `${-spin * 0.3}deg`, offset: 0.75 },
        { translate: '0 0', rotate: '0deg' },
      ], { duration: dur, easing: 'cubic-bezier(.3,.7,.3,1)' });
    }
    if (a.t === 'deflect') shake($('#tabletop'), 3, 380);
    const recv = document.querySelector(`[data-seat="${a.to}"]`);
    if (recv) recv.animate([{ boxShadow: '0 0 0 0 rgba(255,140,60,0)' }, { boxShadow: '0 0 0 6px rgba(255,140,60,.55)', offset: 0.6 }, { boxShadow: '0 0 0 0 rgba(255,140,60,0)' }], { duration: dur * 1.3, delay: dur * 0.6 });
  } else if (a.t === 'cast') {
    const cr = a.role === 'block' ? g.block : g.pong && g.pong.cr;
    if (cr && cr.core && (a.core == null || cr.core.uid === a.core)) TABLE.hold = castSequence(cr, a.role);
  } else if (a.t === 'collide' || a.t === 'clash') {
    lunge(P, 30, dur); lunge(B, -30, dur);
    setTimeout(() => { shake(P, a.t === 'collide' ? 7 : 4); shake(B, a.t === 'collide' ? 7 : 4); }, dur * 0.42);
    if (a.t === 'collide') setTimeout(() => shake($('#tabletop'), 2, 300), dur * 0.42);
  } else if (a.t === 'outcome') {
    const loser = { pongDestroyed: [P], blockDestroyed: [B], both: [P, B], unblockable: [B] }[a.o] || [];
    for (const el of loser) if (el) { shake(el, 9, 520); el.animate([{ filter: 'none' }, { filter: 'brightness(1.6) sepia(1) hue-rotate(-40deg) saturate(3)', offset: 0.3 }, { filter: 'none' }], { duration: 700 }); }
    if (a.o === 'redirect' || a.o === 'deflect') lunge(P, -24, dur * 0.8);
  } else if (a.t === 'hit') {
    const seat = document.querySelector(`[data-seat="${a.R}"]`), tt = tableBox();
    const to = seatCenter(a.R, tt);
    if (P && to) {
      const pr = P.getBoundingClientRect(), dx = (to.x * tt.k + tt.left - (pr.left + pr.width / 2)) / tt.k, dy = (to.y * tt.k + tt.top - (pr.top + pr.height / 2)) / tt.k;
      P.animate([{ translate: '0 0' }, { translate: `${dx * 0.55}px ${dy * 0.55}px`, scale: '.7', offset: 0.5 }, { translate: '0 0', scale: '1' }], { duration: dur, easing: 'cubic-bezier(.5,0,.3,1)' });
    }
    if (seat) setTimeout(() => { shake(seat, 8, 500); seat.animate([{ background: 'rgba(200,40,40,.0)' }, { background: 'rgba(200,40,40,.55)', offset: 0.3 }, { background: 'rgba(200,40,40,0)' }], { duration: 900 }); }, dur * 0.5);
  }
}
window.addEventListener('resize', () => { if (UI.game) { drawPath(); placeBall(true); } });

function elsTally(els) {
  const parts = [];
  for (const el of ELEMENTS.concat(['power'])) { const n = els[el] || 0; if (n) parts.push(`<span class="tally">${ic(el)}<b>${n}</b></span>`); }
  return parts.join('') || '<span class="muted">nothing</span>';
}

// Structure icons, then each Effect's contribution, so the Power total can be checked by eye
function powerLine(res, cr) {
  const bits = [`<span>Structure <b>${res.structure}</b></span>`];
  let setBy = null;
  for (const p of res.parts) {
    if (p.set != null) { setBy = p; continue; }
    if (p.note) bits.push(`<span class="pnote">${cn(p.name, p.id)}: ${esc(p.note)}</span>`);
    else {
      const icons = p.gains ? Object.entries(p.gains).map(([el, n]) => `<span class="tally">${ic(el)}<b>${n > 0 ? n : '−' + Math.abs(n)}</b></span>`).join('') : '';
      bits.push(`<span class="pgain">${p.amt >= 0 ? '+' : '−'} ${icons || `<b>${Math.abs(p.amt)}</b>`} from ${cn(p.name, p.id)}</span>`);
    }
  }
  const total = setBy ? `<span class="ptot">set to <b>${setBy.set}</b> by ${cn(setBy.name, setBy.id)}</span>` : `<span class="ptot">= <b>${res.power}</b></span>`;
  const idle = cr ? cr.str.concat(cr.boo).filter(c => !c.faceDown && c.def.fx.length) : [];
  const idleNote = idle.length ? `<div class="pidle">Not counted: ${idle.map(c => cn(c.def.name, c.def.id)).join(', ')} ${idle.length > 1 ? 'are' : 'is'} placed as ${[...new Set(idle.map(c => cr.str.includes(c) ? 'Strengthen' : 'Boost'))].join('/')}, so ${idle.length > 1 ? 'their' : 'its'} Effects are inactive. Only the Core and Enhance cards' Effects count.</div>` : '';
  const added = res.parts.some(p => p.gains && Object.keys(p.gains).some(k => k !== 'power'));
  const allRow = added ? `<div class="pall"><span>All Elements</span><div class="tallies">${elsTally(res.els)}</div></div>` : '';
  return `<div class="tallies">${elsTally(res.inh)}</div><div class="pline">${bits.join('')}${total}</div>${allRow}${idleNote}`;
}

// small "?" with a hover/tap card of instructions, so the table itself stays quiet
// The Cob's own Elements tint its box: soft glows in each Element's colour plus faint, drifting Element marks
const AURA_SPOTS = [[20, 24], [80, 76], [78, 22], [24, 80], [50, 50]];
function auraHTML(els) {
  if (!helpOn('aura')) return '<div class="aura" aria-hidden="true"></div>';
  const top = Object.entries(els || {}).filter(([e, n]) => n > 0 && e !== 'power').sort((a, b) => b[1] - a[1]).slice(0, 4);
  if (!top.length) return '<div class="aura" aria-hidden="true"></div>';
  const grads = top.map(([e, n], i) => `radial-gradient(circle at ${AURA_SPOTS[i][0]}% ${AURA_SPOTS[i][1]}%, color-mix(in srgb, var(--${e}) ${Math.min(60, 26 + n * 6)}%, transparent), transparent ${Math.min(62, 36 + n * 5)}%)`).join(', ');
  const marks = top.map(([e, n], i) => `<i class="aura-ic ix-${e}" style="left:${AURA_SPOTS[i][0]}%;top:${AURA_SPOTS[i][1]}%;--sz:${Math.min(150, 78 + n * 12)}px;--d:${i}"></i>`).join('');
  return `<div class="aura" aria-hidden="true" style="background:${grads}">${marks}</div>`;
}
// the play-by-play without numbers when the Rink hides Total Power (Pro): who did what, never how much
function logText(l) {
  if (helpOn('power')) return lineText(UI.game, l);
  return lineText(UI.game, l).replace(/ \((Puck )?Total Power \d+\)/g, '').replace(/Puck \d+ vs Block \d+ Total Power/g, 'Puck vs Block').replace(/ \(\d+ vs \d+\)/g, '');
}
// ----- Rink level: how much help the table gives (Club → House → Pro); each switch can be changed as an accommodation -----
export const HELP_KEYS = [
  ['tips', 'Help tips (the ? buttons)'],
  ['power', 'Total Power numbers and how they add up'],
  ['forecast', 'Forecast while building a Block (the likely result of Power vs Power)'],
  ['preview', "Puck preview while building a Block (the Puck's Effects your Block would trigger light up)"],
  ['gains', '"From Effects" tab beside a Cob'],
  ['cues', 'Effect and state cues (lit or faded Effect lines, Facing / Collide, Unblockable, persona lights)'],
  ['aura', 'Element glow behind each Cob'],
  ['callouts', 'Effect call-outs in words when an Effect occurs'],
  ['pauses', 'Click-through pauses between segments'],
];
export const RINKS = {
  club: { label: 'Club Rink', blurb: 'Training ground at the rail: everything shown and explained, generous pauses, slower play.', speed: 1800, clock: 0,
    help: { tips: 1, power: 1, forecast: 1, preview: 1, gains: 1, cues: 1, aura: 1, callouts: 1, pauses: 1 } },
  house: { label: 'House Rink', blurb: 'Amateur play: Total Power and Effect cues stay; no Forecast, no Puck preview, no pauses.', speed: 1400, clock: 45,
    help: { tips: 1, power: 1, forecast: 0, preview: 0, gains: 1, cues: 1, aura: 1, callouts: 1, pauses: 0 } },
  pro: { label: 'Pro Rink', blurb: 'Neutral turf, inside the circle: only the cards and where they sit. No numbers, cues, forecasts, tips or pauses; faster play; on the clock.', speed: 1000, clock: 30,
    help: { tips: 0, power: 0, forecast: 0, preview: 0, gains: 0, cues: 0, aura: 0, callouts: 0, pauses: 0 } },
};
UI.settings.rink = 'club'; UI.settings.help = { ...RINKS.club.help }; UI.settings.clock = 0; UI.settings.fling = true;
export const helpOn = k => !UI.settings.help || UI.settings.help[k] !== 0;
function helpTip(html) {
  if (!helpOn('tips')) return '';
  return `<span class="help" tabindex="0" role="button" aria-label="Help">?<span class="tip-pop" role="tooltip">${html}</span></span>`;
}
// Total Power with its whole breakdown in a hover/tap card
function powerBadge(power, popHTML, cls = '') {
  if (!helpOn('power')) return '';
  return `<div class="pw ${cls}" tabindex="0" role="button" aria-label="Total Power ${power}, show how it adds up"><span>Total Power</span><b>${power}</b>${popHTML ? `<div class="tip-pop pw-pop" role="tooltip">${popHTML}</div>` : ''}</div>`;
}
function creationHTML(cr, res, title, sub) {
  const role = title === 'Puck' ? 'pong' : 'block';
  if (!cr || !cr.core) return `<div class="crea ${role} empty"><div class="crea-head"><i class="crea-ic ix-${role}" aria-hidden="true"></i><div class="crea-title">${title}</div></div><div class="spot"><div class="muted">—</div></div></div>`;
  const flags = [];
  if (helpOn('cues') && res && res.unblockable && cr.role === 'pong') flags.push('<span class="flag u">Unblockable</span>');
  const l = currentLine();
  const lit = helpOn('cues') && l && (cr.role === 'pong' ? /\bPong\b/.test(lineText(UI.game, l)) : /\bBlock(s|ed)?\b/.test(lineText(UI.game, l)));
  const counts = [cr.str.length && `${cr.str.length} Strengthen`, cr.enh.length && `${cr.enh.length} Enhance`, cr.boo.length && `${cr.boo.length} Boost`].filter(Boolean).join(' · ');
  const pop = res ? `<div class="pp-title">${linkNames(esc(describeCreation(cr)), refsOf(cardsOf(cr)))}</div>${counts ? `<div class="counts">${counts}</div>` : ''}<div class="pp-sub">How the Total Power adds up</div>${powerLine(res, cr)}` : '';
  return `<div class="crea ${cr.role} ${lit ? 'lit' : ''}">${auraHTML(res && res.els)}
    <div class="crea-head"><i class="crea-ic ix-${cr.role === 'block' ? 'block' : 'pong'}" aria-hidden="true"></i><div class="crea-title">${title}</div>${sub ? `<div class="crea-sub">${sub}</div>` : ''}${flags.join('')}
      ${helpTip('Hover or tap the stack to fan it open. Hover any card for a large view with its Effects in words. Hover <b>Total Power</b> to see how it adds up.')}
      ${powerBadge(res ? res.power : '?', pop)}</div>
    <div class="spot">${stackHTML(cr, { res })}</div>
  </div>`;
}

// ----- rendering ---------------------------------------------------------------
function phaseForStep(step) { return step >= 7 ? PH.PVP : step >= 6 ? PH.COLLIDE : step >= 4 ? PH.OPPOSED : PH.PLAY; }

export function render() { flip(renderNow_); follow(); renderArenaBank(); }
// Desktop: scale the whole table so the prompt and your hand always fit in the window without scrolling.
// The table is laid out wider than the screen by the same factor, so after scaling it still fills the width.
const FIT = { s: 1 };
function fitTable() {
  const tt = $('#tabletop'), box = $('#tableFit'), main = $('main.table');
  if (!tt || !box || !main) return;
  const on = window.innerWidth > 900 && window.innerHeight >= 560;
  document.body.classList.toggle('fit', on);
  if (!on) { tt.style.width = ''; tt.style.transform = ''; box.style.height = ''; box.style.width = ''; FIT.s = 1; tt.style.removeProperty('--inv'); return; }
  const cs = getComputedStyle(main), padV = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom), gap = parseFloat(cs.rowGap) || 0;
  const others = [...main.children].filter(el => el !== box && !el.hidden);
  const used = others.reduce((a, el) => a + el.offsetHeight, 0) + gap * others.length;
  const avail = main.clientHeight - padV - used, W = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  let s = FIT.s || 1;
  for (let i = 0; i < 3; i++) {
    tt.style.width = (W / s) + 'px';
    const H = tt.offsetHeight;
    s = Math.max(0.45, Math.min(1, avail / H));
  }
  tt.style.width = (W / s) + 'px';
  tt.style.transform = `scale(${s})`;
  tt.style.setProperty('--inv', (1 / s).toFixed(4));
  box.style.width = W + 'px';
  box.style.height = (tt.offsetHeight * s) + 'px';
  if (Math.abs(s - FIT.s) > 0.001) { FIT.s = s; }
}
window.addEventListener('resize', () => { fitTable(); if (UI.game) render(); });
function renderNow_() {
  const g = UI.game;
  if (!g) return;
  $('#rallyNo').textContent = g.rallyNo || '—';
  $('#deckN').textContent = g.deck.length;
  $('#discN').textContent = g.discard.length;
  renderSeats(); renderArena(); renderPrompt(); renderHand(); renderLog();
  if (!FIT.done || FIT.w !== window.innerWidth || FIT.h !== window.innerHeight) { fitTable(); FIT.done = true; FIT.w = window.innerWidth; FIT.h = window.innerHeight; renderArena(); }
}

// a seat, with its Bank row in Bank games
function seatHTML(p, me) { const h = seatCoreHTML(p, me), row = bankRowHTML(p); return row ? h.replace('class="seat ', 'class="seat hasbank ').replace('<div class="sts">', row + '<div class="sts">') : h; }
function seatCoreHTML(p, me) {
  const g = UI.game, P = g.pong, req = UI.pending;
  const st = [];
  if (P && P.from === p.id && P.cr) st.push('<span class="st s-send">sent the Puck</span>');
  if (P && P.to === p.id) st.push('<span class="st s-recv">Receiving</span>');
  if (req && req.player === p.id && req.type !== 'tick') st.push('<span class="st s-turn">deciding</span>');
  const showHand = (p.ai && UI.settings.revealAI) || (!p.ai && humans().length === 1);
  const showColl = UI.settings.revealColl || g.over;
  const collScore = p.coll.reduce((a, c) => a + c.def.base, 0);
  const targetable = req && req.type === 'target' && req.options.includes(p.id) && !g.players[req.player].ai;
  const lit = lineMentions(currentLine(), p.name);
  const nf = Math.min(p.hand.length, 9), fan = Array.from({ length: nf }, (_, i) => `<i style="--i:${i - (nf - 1) / 2}"></i>`).join('');
  const coll = Array.from({ length: p.coll.length }, (_, i) => `<i style="--i:${i}"></i>`).join('');
  return `<div data-seat="${p.id}" class="seat ${me ? 'me' : ''} ${lit ? 'lit' : ''} ${targetable ? 'pickable' : ''} ${g.over && g.winners.includes(p.id) ? 'win' : ''}" ${targetable ? `data-act="target" data-pid="${p.id}" role="button" tabindex="0"` : ''}>
    <div class="seat-top"><span class="pn">${esc(p.name)}</span><span class="kind">${p.ai ? 'computer' : 'player'}</span></div>
    ${p.persona ? personaMini(p) : ''}
    <div class="seat-row">
      <div class="minihand" title="${p.hand.length} in hand">${fan}<b>${p.hand.length}</b></div>
      <div class="minicoll ${collectZoneFor(p) ? 'collect-target' : ''}" ${collectZoneFor(p) ? 'data-zone="collect"' : ''} title="${collectZoneFor(p) ? 'Drag a card here to Collect it' : `${p.coll.length} of ${g.opts.collectTarget} collected`}">${coll}<span>${p.coll.length}/${g.opts.collectTarget}${showColl ? ` · ${collScore} pts` : ''}</span></div>
    </div>
    ${showHand && p.ai ? `<div class="peek">${p.hand.map(c => cn(c.def.name, c.def.id)).join(' · ') || '—'}</div>` : ''}
    ${showColl && p.coll.length ? `<div class="peek coll">${p.coll.map(c => cn(c.def.name, c.def.id) + ' ' + c.def.base).join(' · ')}</div>` : ''}
    <div class="sts">${st.join('')}</div>
    ${targetable ? '<div class="aim">Send it here</div>' : ''}
  </div>`;
}
function renderSeats() {
  const g = UI.game, n = g.players.length;
  const me = viewerId() ?? 0;
  // the others sit around the far side of the table, clockwise: the player on your left is at the far left
  const others = Array.from({ length: n - 1 }, (_, k) => g.players[(me + 1 + k) % n]);
  $('#seats').innerHTML = others.map(p => seatHTML(p, false)).join('');
  $('#seatMe').innerHTML = seatHTML(g.players[me], true);
  // piles on the table
  const top = g.discard[g.discard.length - 1];
  $('#pileDeck').innerHTML = `<div class="pile-cards">${g.deck.length ? '<i></i><i></i><i></i>' : ''}</div><span>Deck ${g.deck.length}</span>`;
  $('#pileDisc').innerHTML = `<div class="pile-cards">${top ? `<div class="pile-top">${cardHTML(top)}</div>` : ''}</div><span>Discards ${g.discard.length}</span>`;
}

// which cards' Effects are acting right now: cards the narration names (not a Cob's description),
// and in Power vs Power every card whose Effect changed the total
// which of a card's Effects is acting, judged by the step the narration is in
function pickFx(c, l) {
  const fx = c.def.fx; if (!fx.length) return -1;
  const step = l ? l.step : 0;
  const want = step === 1 ? /^incoming/ : step === 4 ? /^immediate/ : step === 6 ? /collide/ : step === 7 ? /^(continuous|pong|block)(?!.*collide)/ : /^(play|casting)/;
  let i = fx.findIndex(([t]) => want.test(t));
  if (i < 0 && step >= 6) i = fx.findIndex(([t]) => /^(continuous|pong|block)/.test(t));
  return i < 0 ? 0 : i;
}
// which cards' Effects are acting right now: cards the narration names (not a Cob's description),
// and in Power vs Power every card whose Effect changed the total
function firingSet(g, P, B, pRes, bRes) {
  const set = new Set(), l = currentLine();
  UI.firingFx = new Map(); UI.firingNamed = [];
  if (!l || !l.rally || !g.pong || ['cast', 'serve', 'rally', 'sys'].includes(l.kind) || lineText(UI.game, l).includes('[')) return set;
  const sides = [[P && P.cr, 'pong'], [B, 'block']].filter(([cr]) => cr && cr.core);
  const names = new Set((lineText(UI.game, l).match(NAME_RE) || []));
  for (const [cr, role] of sides) for (const c of [cr.core, ...cr.str, ...cr.enh]) {
    if (!c || c.faceDown || !c.def.fx.length) continue;
    if (names.has(c.def.name)) {
      set.add(c.uid);
      const i = pickFx(c, l); UI.firingFx.set(c.uid, i);
      UI.firingNamed.push({ c, role, i });
    }
  }
  if (l.anim && (l.anim.t === 'clash' || l.anim.t === 'collide')) {
    for (const [res, side] of [[pRes, 'pong'], [bRes, 'block']]) if (res) for (const part of res.parts) {
      const sideCr = side === 'pong' ? P && P.cr : B;
      const c = sideCr && [sideCr.core, ...sideCr.enh].find(x => x && !x.faceDown && (x.def.id === part.id || x.def.name === part.name));
      if (c) { set.add(c.uid); if (!UI.firingFx.has(c.uid)) UI.firingFx.set(c.uid, pickFx(c, l)); }
    }
  }
  return set;
}
const BEATS = [['Incoming', [[1, 'Incoming'], [2, 'Auto Hit']]], ['React', [[3, 'React']]], ['Resolve', [[4, 'Immediate'], [5, 'Unblockable'], [6, 'Collide: Effects'], [7, 'Collide: Power vs Power']]]];
function renderArena() {
  const g = UI.game, P = g.pong, B = g.block;
  // three beats each time a Puck arrives; the engine's step numbers stay internal
  const cls = n => g.step === n ? 'now' : g.step > n && P && P.to != null ? 'done' : '';
  $('#steps').innerHTML = BEATS.map(([beat, parts]) => `<li class="beat ${parts.some(([n]) => g.step === n) ? 'on' : ''}"><em>${beat}</em>${parts.map(([n, s]) => `<i class="${cls(n)}" title="${beat} · ${s}">${s}</i>`).join('')}</li>`).join('');
  let pRes = null, bRes = null;
  try {
    if (P && P.cr && P.cr.core && B && B.core) { const r = calcPair(g, P.cr, B, phaseForStep(g.step)); pRes = r.p; bRes = r.b; }
    else if (P && P.cr && P.cr.core) pRes = calc(g, P.cr, null, PH.PLAY);
  } catch (e) { console.error(e); }
  UI.firing = firingSet(g, P, B, pRes, bRes); UI.lastRes = { pong: pRes, block: bRes };
  const pSub = P ? `${esc(g.pname(P.from))} → ${P.to != null ? esc(g.pname(P.to)) : '…'}` : '';
  const req = UI.pending;
  const building = req && req.type === 'construct' && !g.players[req.player].ai && UI.handoffFor == null
    ? (req.role || (req.purpose === 'block' ? 'block' : 'pong')) : null;
  const arena = $('#arena');
  arena.className = '';
  if (g.over) { arena.innerHTML = overHTML(); return; }
  const pongSide = building === 'pong' ? buildPanelHTML(req, 'pong') : creationHTML(P && P.cr, pRes, 'Puck', pSub);
  const blockSide = building === 'block' ? buildPanelHTML(req, 'block') : creationHTML(B, bRes, 'Block', B ? esc(g.pname(B.owner)) : '');
  // Facing (Block Cobbled → Immediate → Unblockable) and Colliding (Collide Effects, Power vs Power): a screen cue only
  const facing = helpOn('cues') && !!(P && P.cr && P.cr.core && B && B.core && g.step >= 3);
  const colliding = facing && g.step >= 6;
  if (facing) arena.classList.add(colliding ? 'colliding' : 'facing');
  const vs = colliding ? '<span class="vsw">Collide</span>' : facing ? '<span class="vsl" aria-hidden="true"></span><span class="vsw">Facing</span>' : (B || building === 'block' ? 'vs' : '');
  arena.innerHTML = `${pongSide}<div class="vs" title="${colliding ? 'The Cobs Collide: only now is the other Cob the Collider' : facing ? 'The Puck and the Block face each other: Against applies; they have not Collided yet' : ''}">${vs}</div>${blockSide}`;
}

function overHTML() { return tutOverHTML(campOverHTML(overCoreHTML())); }
function overCoreHTML() {
  const g = UI.game;
  const rows = g.scores.slice().sort((a, b) => b.score - a.score).map(s => {
    const p = g.players[s.id];
    return `<tr class="${g.winners.includes(s.id) ? 'win' : ''}"><td>${esc(s.name)}</td><td class="num">${s.score}</td><td>${p.coll.map(c => cn(c.def.name, c.def.id) + ' <span class="muted">' + c.def.base + '</span>').join(', ')}</td></tr>`;
  }).join('');
  return `<div class="over"><h2>${g.winners.map(id => esc(g.pname(id))).join(' & ')} win${g.winners.length > 1 ? '' : 's'}</h2>
    <p class="muted">${g.rallyNo} Rallies · ${g.stats.receives} Receives · seed ${g.opts.seed}</p>
    <div class="tblwrap"><table><thead><tr><th>Player</th><th class="num">Collection</th><th>Collected cards</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="row"><button class="btn primary" data-act="again">Play again</button><button class="btn" data-act="setup">Change setup</button></div></div>`;
}

export function poolFor(req) { const p = req.pool || UI.game.players[req.player].hand; return req.bankCards && req.bankCards.length ? p.concat(req.bankCards) : p; }

// what the workbench shows: Modifiers may wait there with the Core spot empty; only a Cob with a Core can be Cobbled
function buildShape(req) {
  const cr = buildSel(req);
  if (cr) return cr;
  const pool = poolFor(req), shape = { core: null, str: [], enh: [], boo: [], role: req.role || (req.purpose === 'block' ? 'block' : 'pong') };
  for (const c of pool) { const r = UI.sel.get(c.uid); if (r && r !== 'core') shape[r].push(c); }
  return shape.str.length + shape.enh.length + shape.boo.length ? shape : null;
}
export function buildSel(req) {
  const pool = poolFor(req);
  const core = req.fixedCore || pool.find(c => UI.sel.get(c.uid) === 'core');
  if (!core) return null;
  const cr = newCreation(core, req.role || (req.purpose === 'block' ? 'block' : 'pong'), req.player);   // owner set, so persona power shows in the forecast
  for (const c of pool) { const r = UI.sel.get(c.uid); if (r && r !== 'core') cr[r].push(c); }
  return cr;
}

const BUILD_HELP = 'Drag a card from your hand onto the <b>Core</b> spot. Then tuck more cards under it: drop <b>above or to the right</b> to Strengthen, <b>below</b> to Enhance, <b>to the left</b> to Boost. Drag a card back to your hand to take it out. Clicking a card works too.<br><br>Play Effects (drawing, pulling, replacing) resolve after you Cobble; the forecast ignores them.<br><br>Hover <b>Total Power</b> for the forecast and how it adds up.';
// what the Cob being built would do, plus the Bank's building rules
export function constructInfo(req) { return bankConstructInfo(req, cobInfo(req)); }
function cobInfo(req) {
  const g = UI.game;
  const cr = buildSel(req);
  if (!cr) return { html: '', warn: '', power: null, outcome: null };
  // the engine's forecast for this answer (engine/preview.js): whether it would be taken, Total Power, outcome
  let pv = null; try { pv = g.preview(req, AI.toAnswer(cr)); } catch (e) { console.error(e); }
  let msg = '';
  if (pv && pv.why === 'exact-count') msg = `Use exactly ${req.exact} card${req.exact > 1 ? 's' : ''}.`;
  if (pv && pv.why === 'use-all') msg = `Use all ${poolFor(req).length} cards.`;
  if (pv && pv.why === 'only-boosts') msg = 'Blizzard cannot have Modifiers except Boosts.';
  let pred = '', power = null, outcome = null, els = null, res = null;
  if (pv && pv.power != null) {
    res = pv.res; power = pv.power; els = res.els;
    if (pv.puck) {
      outcome = pv.outcome;
      if (helpOn('forecast')) pred = `<div class="pred o-${outcome}"><span>Forecast</span><b>${OUTCOME_LABEL[outcome] || outcome}</b><em>Block ${pv.power} vs Puck ${pv.puck.power}${pv.puck.unblockable ? ' · Puck is Unblockable' : ''}</em></div>`;
      pred += powerLine(res, cr);
      if (!helpOn('forecast')) outcome = null;
    } else pred = `${pv.unblockable ? '<div class="pred"><b>Unblockable</b></div>' : ''}${powerLine(res, cr)}`;
  }
  // Effects still to come (Play, Incoming, some Immediate, an On Cobble persona) that could change the forecast
  const could = pv && pv.couldChange && pv.couldChange.length ? pv.couldChange : null;
  if (could && pred) pred += `<div class="pred-could muted small">Could change this: ${linkNames(esc(couldChangeText(could)), null)}.</div>`;
  if (pv && pv.selfDestroys) msg = (msg ? msg + ' ' : '') + 'This Cob would destroy itself.';
  return { html: `<div class="pp-title">${linkNames(esc(describeCreation(cr)), refsOf(cardsOf(cr)))}</div>${pred}${msg ? `<div class="warn">${msg}</div>` : ''}`, warn: msg, power, outcome, els, res, puck: pv && pv.puck, could };
}

export function renderPrompt() {
  renderDecide();
  tutIconAll('#decide h3, #decide p, #decide .muted, #decide label, #decide .waiting');
}
function renderDecide() {
  const g = UI.game, req = UI.pending, el = $('#decide');
  if (g.over) { el.innerHTML = ''; el.hidden = true; return; }
  el.hidden = false;
  if (UI.handoffFor != null) {
    el.innerHTML = `<div class="handoff"><h3>Pass to ${esc(g.pname(UI.handoffFor))}</h3><p class="muted">Hands are hidden until ${esc(g.pname(UI.handoffFor))} is ready.</p><button class="btn primary" data-act="reveal">I'm ${esc(g.pname(UI.handoffFor))} — show my hand</button></div>`;
    return;
  }
  if (!req || g.players[req.player].ai) { el.innerHTML = `<div class="waiting"><span class="dot"></span>${UI.paused ? 'Paused — press Next to advance one step, or Resume.' : req ? esc(g.pname(req.player)) + ' is deciding…' : 'Playing out…'}</div>`; return; }
  const who = esc(g.pname(req.player));
  const purposeText = {
    pong: 'Cobble a Cob as the Puck', block: 'React: Cobble a Block, or Take the Hit', replace: 'Play a Replacement',
    wish: `Wish: build ${esc(g.pname(req.forPlayer ?? req.player))}'s Replacement from all of these cards`, modifiers: 'Summoning: add Modifiers from your hand (optional)',
  };
  if (req.type === 'construct') {
    const limits = req.exact ? ` — use exactly ${req.exact}` : req.mustAll ? ' — use every card' : '';
    const pongPw = req.purpose === 'block' && g.pong && g.pong.cr ? calc(g, g.pong.cr, null, PH.OPPOSED) : null;
    el.innerHTML = `<div class="ph"><span class="who">${who}</span><h3>${purposeText[req.purpose] || 'Cobble a Cob'}${limits}</h3>
      ${pongPw ? `<p class="muted small">Incoming Puck Total Power <b>${pongPw.power}</b>${pongPw.unblockable ? ' · Unblockable' : ''} ${helpTip(`Power vs Power, Block against Puck:<br>Block greater → Puck is Destroyed<br>${bandWords().redirect} → Puck is Redirected<br>${bandWords().deflect} → Puck is Deflected<br>${bandWords().destroyed} → Block is Destroyed`)}</p>` : ''}</div>
      <div class="row">
        <button class="btn" data-act="suggest" title="Fill in what the computer would play">Suggest</button>
        <button class="btn ghost" data-act="clear">Clear</button>
        ${req.allowHit ? `<button class="btn danger" data-act="hit">${req.purpose === 'modifiers' ? 'No Modifiers' : 'Take the Hit'}</button>` : ''}
      </div>`;
  } else if (req.type === 'target') {
    const why = { serve: 'Serve the Puck at…', newPong: 'Your Block is the new Puck. Send it at…', redirect: 'Redirect the Puck at…', wish: 'Wish: who builds your Replacement?' }[req.reason] || 'Choose a player';
    el.innerHTML = `<div class="ph"><span class="who">${who}</span><h3>${why}</h3></div>
      <div class="row">${req.options.map(id => isBankCode(id) ? bankTargetBtn(g, id) : `<button class="btn" data-act="target" data-pid="${id}">${esc(g.pname(id))} <span class="muted">${g.players[id].hand.length} cards · ${g.players[id].coll.length} collected</span></button>`).join('')}</div>`;
  } else if (req.type === 'cards') {
    el.innerHTML = `<div class="ph"><span class="who">${who}</span><h3>${esc(req.prompt)}</h3><p class="muted small">Choose ${req.count}. ${req.purpose === 'collect' ? 'Collected cards score their Base Power at the end.' : ''}</p></div>
      <div class="row"><button class="btn primary" data-act="pickok" ${UI.pick.length === req.count ? '' : 'disabled'}>Confirm</button></div>`;
  } else if (req.type === 'choose') {
    el.innerHTML = `<div class="ph"><span class="who">${who}</span><h3>${esc(req.prompt)}</h3></div>
      ${req.purpose === 'playOrder' ? '<p class="muted small">Play Effects may resolve in any order you like. Each one finishes before the next starts.</p>' : ''}
      <div class="row ${req.options.some(o => o.card) ? 'choices' : ''}">${req.options.map((o, i) => o.card
        ? `<button class="btn choice" data-act="choose" data-i="${i}"><b>${esc(o.label)}</b>${o.card.def.fx.filter(([t]) => t.startsWith('play') || t.startsWith('casting')).map(([, x]) => `<span class="fx">${fxText(x)}</span>`).join('')}</button>`
        : `<button class="btn ${i === 0 ? 'primary' : ''}" data-act="choose" data-i="${i}">${esc(o.label)}</button>`).join('')}</div>`;
  } else if (req.type === 'placement') {
    el.innerHTML = `<div class="ph"><span class="who">${who}</span><h3>Place ${cn(req.card.def.name, req.card.def.id)} as a Modifier</h3><p class="muted small">Strengthen adds its Structure, Enhance adds its Effects, Boost counts for Boost Effects.</p></div>
      <div class="row">${['str', 'enh', 'boo'].map(s => `<button class="btn" data-act="place" data-s="${s}">${SLOT_NAME[s]}</button>`).join('')}</div>
      <div class="cards solo">${cardHTML(req.card)}</div>`;
  }
}

// ----- the workbench: build the Cob right in the play spot, as a real stack -----
function buildPanelHTML(req, role) {
  const g = UI.game;
  const forWhom = req.purpose === 'wish' ? g.pname(req.forPlayer ?? req.player) : g.pname(req.player);
  const info = constructInfo(req);
  const good = { pongDestroyed: 'good', redirect: 'good', deflect: 'ok', both: 'ok', blockDestroyed: 'bad' }[info.outcome] || '';
  return `<div class="crea ${role} building">${auraHTML(info.els)}
    <div class="crea-head"><i class="crea-ic ix-${role}" aria-hidden="true"></i><div class="crea-title">${role === 'pong' ? 'Puck' : 'Block'}</div><div class="crea-sub">${esc(forWhom)} is building</div>
      ${info.warn ? `<span class="warnchip" title="${esc(info.warn)}">${esc(info.warn)}</span>` : ''}
      ${helpTip(BUILD_HELP)}
      ${info.power != null ? powerBadge(info.power, info.html, good ? 'fc-' + good : '') : ''}</div>
    <div class="spot">${stackHTML(buildShape(req), { building: true, fixedCore: !!req.fixedCore, res: info.res })}</div>
    <div class="buildbar"><button class="btn primary" data-act="cast" ${buildSel(req) ? '' : 'disabled title="Put a card in the Core spot first"'}>${req.purpose === 'block' ? 'Cobble Block' : req.purpose === 'modifiers' ? 'Add these' : 'Cobble'}</button></div>
  </div>`;
}
export function renderBuild() { flip(() => { renderArena(); renderPrompt(); renderHand(); }); renderBuildSheet(); }
export function placeCard(uid, zone) {
  const req = UI.pending;
  if (!req || req.type !== 'construct') return;
  const prev = UI.sel.get(uid);
  if (zone === 'core' && req.fixedCore) { flash('Summoning already set the Core.'); return; }
  if (zone === 'core') {
    for (const [k, v] of UI.sel) if (v === 'core' && k !== uid) { if (prev) UI.sel.set(k, prev); else UI.sel.delete(k); }
  }
  if (!zone || zone === 'hand') UI.sel.delete(uid); else UI.sel.set(uid, zone);
  renderBuild();
}


// hover (or tap / focus) a card name to see the card
function popText(d) {
  const fx = d.fx.map(([t, txt]) => `<div class="fx"><span class="fxk">${esc(FX_LABEL[t] || t)}</span>${fxPlain(txt)}</div>`).join('');
  return `<div class="poptext">
    <div class="pt-name">${esc(d.name)}</div>
    <div class="pt-meta">${esc(d.type || '')}${d.training && typeof STD_T1_RARITY !== 'undefined' && UI.game && ['standard', 'rink'].includes(UI.game.opts.deckMode) ? ' · ' + esc(STD_T1_RARITY[d.name] || '') : d.rarity ? ' · ' + esc(d.rarity) : ''}</div>
    ${d.persona ? '<div class="pt-struct"><span>Persona · stays in front of its player all game, never used up</span></div>' : `<div class="pt-struct"><span>Structure ${d.base}</span>${d.comp.map(e => ic(e, 'in')).join('')}</div>`}
    ${fx || '<div class="fx none">No Effects — this card adds its Structure only.</div>'}
    ${FLAVOR[d.id] ? `<div class="pt-flavor">${esc(FLAVOR[d.id])}</div>` : ''}
  </div>`;
}
function showPop(el) {
  const ids = el.dataset.pid ? [el.dataset.pid] : el.dataset.id ? [el.dataset.id] : NAME_DEFS[el.dataset.card];
  if (!ids) return;
  const pop = $('#cardpop');
  pop.innerHTML = ids.map(id => `<div class="popset">${cardHTML({ uid: 0, def: DEFS[id], faceDown: false })}${popText(DEFS[id])}</div>`).join('');
  pop.hidden = false;
  const r = el.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
  let x = r.right + 10, y = r.top - 20;
  if (x + pw > window.innerWidth - 8) x = r.left - pw - 10;
  if (x < 8) x = Math.max(8, Math.min(window.innerWidth - pw - 8, r.left));
  if (x === Math.max(8, Math.min(window.innerWidth - pw - 8, r.left))) y = r.bottom + 8;
  if (y + ph > window.innerHeight - 8) y = Math.max(8, r.top - ph - 8);
  // cards in the hand: show the big view above the card so it doesn't cover its neighbours
  if (el.closest('#hand') && r.top - ph - 10 >= 8) { y = r.top - ph - 10; x = Math.max(8, Math.min(window.innerWidth - pw - 8, r.left + r.width / 2 - pw / 2)); }
  pop.style.left = x + 'px'; pop.style.top = Math.max(8, y) + 'px';
  UI.popFor = el;
}
function showElTip(el) {
  if (el.closest('.tut-wheel')) return;   // the Elements wheel has its own caption
  const k = el.dataset.el, tip = $('#eltip');
  const [lab, gl] = EL_LABEL[k] ? [EL_LABEL[k], EL_GLOSS[k]] : k.startsWith('fx:') ? [FX_LABEL[k.slice(3)] || k.slice(3), 'Effect type'] : (TOK_LABEL[k] || [k, '']);
  tip.innerHTML = `<b>${lab}</b>${gl ? `<span>${gl}</span>` : ''}`;
  tip.hidden = false;
  const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  let x = r.left + r.width / 2 - w / 2, y = r.top - h - 6;
  if (y < 6) y = r.bottom + 6;
  x = Math.max(6, Math.min(window.innerWidth - w - 6, x));
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
  UI.tipFor = el;
}
function hideElTip() { $('#eltip').hidden = true; UI.tipFor = null; }
document.addEventListener('mouseover', ev => { const el = ev.target.closest && ev.target.closest('.ic[data-el]'); if (el && !DRAG.d) showElTip(el); });
document.addEventListener('mouseout', ev => { const el = ev.target.closest && ev.target.closest('.ic[data-el]'); if (el && UI.tipFor === el && !el.contains(ev.relatedTarget)) hideElTip(); });
document.addEventListener('pointerdown', ev => {
  const el = ev.target.closest && ev.target.closest('.ic[data-el]');
  if (el && ev.pointerType !== 'mouse' && (el.closest('[data-drag]') || el.closest('#buildSheet'))) { hideElTip(); return; }   // tapping a hand card is for playing it
  if (el && ev.pointerType !== 'mouse') { if (UI.tipFor === el) hideElTip(); else showElTip(el); }
  else if (!el) hideElTip();
}, true);
window.addEventListener('scroll', hideElTip, true);
export function hidePop() { if (UI.popFor) UI.popHid = Date.now(); $('#cardpop').hidden = true; UI.popFor = null; }
// hovering a card name, or any face-up card on the table or in hand, shows a large view of it
const POP_SEL = '.cn, .sc[data-card], .card[data-pid], .pcard-mini';
let popTimer = null;
document.addEventListener('mouseover', ev => {
  const el = ev.target.closest(POP_SEL);
  if (!el || DRAG.d || el.closest('#cardpop') || UI.popFor === el) return;
  if (ev.target.closest('.ic[data-el]') && !el.classList.contains('cn')) { clearTimeout(popTimer); hidePop(); return; } // icon tooltip wins
  clearTimeout(popTimer); UI.hoverEl = el;
  if (el.classList.contains('cn')) showPop(el);
  else popTimer = setTimeout(() => { if (!DRAG.d && el.isConnected && UI.hoverEl === el) showPop(el); }, UI.popFor || Date.now() - (UI.popHid || 0) < 250 ? 40 : 260);
});
document.addEventListener('mouseout', ev => {
  const el = ev.target.closest(POP_SEL);
  if (el && !el.contains(ev.relatedTarget)) { clearTimeout(popTimer); if (UI.hoverEl === el) UI.hoverEl = null; if (UI.popFor === el) hidePop(); }
});
document.addEventListener('focusin', ev => { if (ev.target.classList && ev.target.classList.contains('cn')) showPop(ev.target); });
document.addEventListener('focusout', ev => { if (ev.target.classList && ev.target.classList.contains('cn')) hidePop(); });
document.addEventListener('pointerdown', ev => {
  const el = ev.target.closest('.cn, .pcard-mini');
  if (el && ev.pointerType !== 'mouse' && el.closest('#buildSheet')) return;
  if (el && ev.pointerType !== 'mouse') { if (UI.popFor === el) hidePop(); else showPop(el); return; }
  if (!el && !ev.target.closest('#cardpop')) hidePop();
}, true);
window.addEventListener('scroll', hidePop, true);

// pointer-based dragging (mouse, pen and touch)
export const DRAG = { d: null, justDropped: false };
document.addEventListener('pointerdown', ev => {
  const el = ev.target.closest('[data-drag]');
  if (!el || ev.button > 0 || !UI.pending) return;
  if (UI.pending.type !== 'construct' && !(UI.pending.type === 'cards' && UI.pending.purpose === 'collect')) return;
  if (ev.pointerType === 'mouse') ev.preventDefault(); // no text selection while dragging
  DRAG.d = { uid: +el.dataset.uid, el, x0: ev.clientX, y0: ev.clientY, started: false, touch: ev.pointerType !== 'mouse', inHand: !!el.closest('#hand') };
});
// touch: a sideways swipe over the hand scrolls it; only a mostly-upward pull lifts a card out.
// A tap that moved, or that lands just after the hand scrolled, is not a tap on a card.
const TAP = { x: 0, y: 0, moved: false, scrolled: 0 };
document.addEventListener('pointerdown', ev => { TAP.x = ev.clientX; TAP.y = ev.clientY; TAP.moved = false; }, true);
document.addEventListener('pointermove', ev => { if (ev.pointerType !== 'mouse' && Math.hypot(ev.clientX - TAP.x, ev.clientY - TAP.y) > 10) TAP.moved = true; }, true);
document.addEventListener('scroll', ev => { if (ev.target && ev.target.id === 'hand') TAP.scrolled = Date.now(); }, true);
document.addEventListener('click', ev => {
  const c = ev.target.closest && ev.target.closest('#hand .card');
  if (c && (TAP.moved || Date.now() - TAP.scrolled < 350)) { ev.stopPropagation(); ev.preventDefault(); }
}, true);
// scroll the table while a card is held near the top or bottom edge
function scroller() { const m = $('main.table'); return m.scrollHeight > m.clientHeight + 4 && getComputedStyle(m).overflowY !== 'visible' ? m : null; }
function autoScroll() {
  const d = DRAG.d;
  if (!d || !d.started) return;
  if (!d.armed) { requestAnimationFrame(autoScroll); return; }
  const m = scroller();
  const top = m ? m.getBoundingClientRect().top : 0, bottom = m ? m.getBoundingClientRect().bottom : window.innerHeight;
  const edge = 80;
  let v = 0;
  if (d.y < top + edge) v = -Math.ceil((top + edge - d.y) / 5);
  else if (d.y > bottom - edge) v = Math.ceil((d.y - (bottom - edge)) / 5);
  if (v) { if (m) m.scrollTop += v; else window.scrollBy(0, v); hoverZone(d.x, d.y); }
  requestAnimationFrame(autoScroll);
}
function hoverZone(x, y) {
  const d = DRAG.d, req = UI.pending;
  const over = document.elementFromPoint(x, y);
  let host = null, zone = null;
  const bs = over && over.closest('[data-buildstack]');
  if (bs && req) {
    host = bs;
    const core = bs.querySelector('.sc-core, .phs-core');
    const hasCore = !!bs.querySelector('.sc-core');
    if (!hasCore) zone = req.fixedCore ? null : 'core';
    else {
      const r = core.getBoundingClientRect();
      const dx = (x - (r.left + r.width / 2)) / (r.width / 2), dy = (y - (r.top + r.height / 2)) / (r.height / 2);
      if (Math.abs(dx) < 0.55 && Math.abs(dy) < 0.55 && !req.fixedCore) zone = 'core';
      else if (dy > 0.55 && dx > -0.85) zone = 'enh';
      else if (dx < -0.55) zone = 'boo';
      else zone = 'str';
    }
  } else {
    const z = over && over.closest('[data-zone]');
    if (z) { host = z; zone = z.dataset.zone; }
  }
  document.querySelectorAll('.over').forEach(el => { if (el !== host) { el.classList.remove('over'); delete el.dataset.over; } });
  if (host) { host.classList.add('over'); host.dataset.over = zone || ''; }
  d.zone = zone;
}
document.addEventListener('pointermove', ev => {
  const d = DRAG.d;
  if (!d) return;
  if (d.scrolling) {   // touch: we scroll the hand ourselves, so a flick up is never taken by the browser
    const h = $('#hand'); h.scrollLeft = d.sl0 - (ev.clientX - d.x0); TAP.scrolled = Date.now();
    (d.trail = d.trail || []).push({ x: ev.clientX, y: ev.clientY, t: performance.now() }); if (d.trail.length > 6) d.trail.shift();
    ev.preventDefault(); return;
  }
  if (!d.started) {
    if (Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < (d.touch ? 12 : 7)) return;
    if (d.touch && d.inHand) {
      const ax = Math.abs(ev.clientX - d.x0), up = d.y0 - ev.clientY;
      if (up < ax * 1.2) { d.scrolling = true; d.sl0 = $('#hand').scrollLeft; d.x0 = ev.clientX; return; }   // sideways or downward: scroll the hand
    }
    const r = d.el.getBoundingClientRect();
    d.dx = d.x0 - r.left; d.dy = d.y0 - r.top;
    const src = d.el.classList.contains('sc') ? d.el.querySelector('.card') : d.el;
    d.ghost = src.cloneNode(true);
    d.ghost.classList.add('drag-ghost');
    d.ghost.style.width = CARD_W + 'px';
    const k = CARD_W / r.width;
    d.dx *= k; d.dy *= k;
    document.body.appendChild(d.ghost);
    d.el.classList.add('dragging');
    document.body.classList.add('is-dragging');
    d.started = true; clearTimeout(popTimer); hidePop();
    requestAnimationFrame(autoScroll);
  }
  d.x = ev.clientX; d.y = ev.clientY;
  (d.trail = d.trail || []).push({ x: ev.clientX, y: ev.clientY, t: performance.now() }); if (d.trail.length > 6) d.trail.shift();
  if (!d.armed && Math.hypot(d.x - d.x0, d.y - d.y0) > 110) d.armed = true; // no edge-scrolling until the card has left its starting spot
  ev.preventDefault();
  d.ghost.style.transform = `translate(${ev.clientX - d.dx}px, ${ev.clientY - d.dy}px) rotate(-2deg)`;
  hoverZone(ev.clientX, ev.clientY);
}, { passive: false });
function endDrag(drop) {
  const d = DRAG.d;
  DRAG.d = null;
  if (d && d.scrolling) {   // let the hand glide on after a quick sideways swipe
    const f = d.trail && d.trail.length > 1 ? d.trail : null;
    if (f) { const a = f[0], b = f[f.length - 1]; let v = -(b.x - a.x) / Math.max(1, b.t - a.t) * 16; const h = $('#hand');
      const glide = () => { if (Math.abs(v) < 0.5) return; h.scrollLeft += v; v *= 0.92; requestAnimationFrame(glide); }; if (performance.now() - b.t < 120) glide(); }
    return;
  }
  if (!d || !d.started) return;
  const cancelled = drop === 'cancel'; if (cancelled) drop = true;
  const gr = d.ghost.getBoundingClientRect();
  d.ghost.remove(); d.el.classList.remove('dragging');
  document.body.classList.remove('is-dragging');
  document.querySelectorAll('.over').forEach(x => { x.classList.remove('over'); delete x.dataset.over; });
  DRAG.justDropped = true; setTimeout(() => DRAG.justDropped = false, 0);
  if (!cancelled && drop && d.zone === 'collect') { UI.pick = [d.uid]; answerCurrent([d.uid]); return; }
  if (!cancelled && drop && d.zone) { UI.dropFrom = { uid: d.uid, rect: gr }; placeCard(d.uid, d.zone); return; }
  // fling: a quick swipe released away from any drop zone
  const f = drop && UI.settings.fling ? flingVec(d.trail) : null;
  if (!f) return;
  const req = UI.pending;
  if (!req || req.type !== 'construct') return;
  if (d.el.closest('[data-buildstack]')) { flingCob(f, d.el.closest('[data-buildstack]')); return; }   // a swipe that starts on the Cob throws the whole Cob
  if (f.vy > -0.25) return;                                                                      // hand cards only fly upward
  const ang = Math.atan2(f.vx, -f.vy) * 180 / Math.PI;                                          // 0 = straight up, + = to the right
  const hasCore = req.fixedCore || [...UI.sel.values()].includes('core');
  const zone = ang < -24 ? 'boo' : ang > 24 ? 'enh' : hasCore ? 'str' : 'core';
  UI.dropFrom = { uid: d.uid, rect: gr }; placeCard(d.uid, zone);
}
// the speed of the last part of a swipe (px per ms), or null if it wasn't quick enough to count as a fling
function flingVec(trail) {
  if (!trail || trail.length < 2) return null;
  const a = trail[0], b = trail[trail.length - 1], dt = Math.max(1, b.t - a.t);
  if (performance.now() - b.t > 180) return null;
  const vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
  return Math.hypot(vx, vy) > 0.45 ? { vx, vy, x: b.x, y: b.y } : null;
}
function centre(el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
// the target a swipe points at: the closest bearing within 50°, among { key: element }
function flingAim(from, f, targets) {
  let best = null, bestA = 50;
  for (const [k, el] of targets) {
    if (!el) continue;
    const c = centre(el), ax = Math.atan2(c.y - from.y, c.x - from.x), av = Math.atan2(f.vy, f.vx);
    let dA = Math.abs(ax - av) * 180 / Math.PI; if (dA > 180) dA = 360 - dA;
    if (dA < bestA) { bestA = dA; best = { k, el }; }
  }
  return best;
}
function flyAway(el, to) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const a = centre(el), b = centre(to);
  el.animate([{ translate: '0 0', opacity: 1 }, { translate: `${(b.x - a.x) * .6}px ${(b.y - a.y) * .6}px`, opacity: .2 }], { duration: 220, easing: 'ease-in' });
}
// swipe the finished Cob: at the Puck to Cobble it as the Block; at a player to Serve (the Puck then goes to them)
function flingCob(f, stackEl) {
  const req = UI.pending, g = UI.game;
  const cr = buildSel(req);
  if (!cr) { flash('Fling a Core in first.'); return; }
  const from = centre(stackEl);
  let aim = null;
  if (req.purpose === 'block') aim = flingAim(from, f, [['puck', stackEl.closest('#arena') && document.querySelector('#arena .crea.pong .stack-wrap')]]);
  else if (req.purpose === 'pong') aim = flingAim(from, f, g.players.filter(p => p.id !== req.player).map(p => [p.id, document.querySelector(`.seat[data-seat="${p.id}"]`)]));
  if (!aim) return;
  const ans = AI.toAnswer(cr), v = g.validate(ans, poolFor(req), req);
  if (minCobShort(g, ans, req)) { flash(`A Cob needs at least ${g.opts.minCob} cards — fling in a Strengthen, Enhance or Boost.`); return; }
  if (typeof v === 'string') { flash('That Cob isn\'t valid.'); return; }
  if (req.purpose === 'pong') UI.flingTarget = { pid: req.player, to: aim.k };
  flyAway(stackEl, aim.el);
  setTimeout(() => answerCurrent(ans), 160);
}
// swipe the Puck at a player when you choose where it goes (Serve, Redirect)
document.addEventListener('pointerdown', ev => {
  const req = UI.pending;
  if (!UI.settings.fling || !req || req.type !== 'target' || UI.game.players[req.player].ai) return;
  const st = ev.target.closest && ev.target.closest('#arena .crea.pong .stack-wrap'); if (!st) return;
  const trail = [{ x: ev.clientX, y: ev.clientY, t: performance.now() }];
  const mv = e => { trail.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (trail.length > 6) trail.shift(); };
  const up = () => {
    document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up);
    const f = flingVec(trail); if (!f || UI.pending !== req) return;
    const aim = flingAim(centre(st), f, req.options.map(id => [id, document.querySelector(`.seat[data-seat="${id}"]`)]));
    if (aim) { flyAway(st, aim.el); setTimeout(() => answerCurrent(aim.k), 160); }
  };
  document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
});
document.addEventListener('pointerup', () => endDrag(true));
document.addEventListener('pointercancel', () => endDrag('cancel'));   // a quick flick can still count if the browser cancels the touch

// end of a Rally: the player choosing what to Collect can drag the card onto their own Collection
function collectZoneFor(p) {
  const req = UI.pending;
  return !!(req && req.type === 'cards' && req.purpose === 'collect' && req.player === p.id && !p.ai && UI.handoffFor == null);
}
// whose seat is at the bottom of the table: the person whose hand is showing
export function viewerId() {
  const g = UI.game, req = UI.pending;
  return req && !g.players[req.player].ai ? req.player : (UI.revealedTo ?? (humans()[0] && humans()[0].id));
}
// the hand tray; while Cobbling with Banked cards available, they join the tray, marked
function renderHand() {
  renderHandCards();
  markBankedInHand();
}
function renderHandCards() {
  const g = UI.game, req = UI.pending, el = $('#hand');
  let viewer = viewerId();
  if (UI.handoffFor != null || viewer == null) { el.innerHTML = humans().length ? '<div class="muted">Hand hidden.</div>' : '<div class="muted">All players are computers — watching.</div>'; $('#handTitle').textContent = 'Hand'; return; }
  const p = g.players[viewer];
  let cards = p.hand, mode = 'view', title = p.name === 'You' ? 'Your hand' : `${p.name}'s hand`;
  if (req && req.player === viewer) {
    if (req.type === 'construct') { mode = 'build'; cards = poolFor(req); if (!req.fromHand) title = req.purpose === 'wish' ? 'Cards for the Wish' : 'Pulled cards'; }
    if (req.type === 'cards') { mode = 'pick'; cards = req.cards; title = 'Choose from'; }
  }
  $('#handTitle').textContent = title;
  el.dataset.zone = mode === 'build' ? 'hand' : '';
  if (mode !== 'build') delete el.dataset.zone;
  if (mode === 'build' && cards.length && cards.every(c => UI.sel.has(c.uid))) { el.innerHTML = '<div class="muted zhint">Every card is on the workbench. Drag one back here to take it out.</div>'; $('#handTitle').textContent = title; return; }
  // phones, at the table (not building): the hand as compact rows, like the Cobbling screen, so every card fits (Tim, 2026-11-26)
  const rows = mode !== 'build' && window.innerWidth <= 640 && !document.body.classList.contains('fit');
  el.classList.toggle('hand-rows', rows);
  if (rows) {
    el.innerHTML = cards.length ? cards.map(c => mode === 'pick'
      ? bsCard(c, { act: 'pick', cls: 'hr-row' + (UI.pick.includes(c.uid) ? ' picked' : '') })
      : bsCard(c, { cls: 'hr-row' + (UI.handOpen === c.uid ? ' open' : '') }).replace('class="bs-card', `data-row="${c.uid}" class="bs-card`)).join('') : '<div class="muted">No cards.</div>';
    handRowsFit();
    return;
  }
  el.innerHTML = cards.length ? cards.map(c => {
    if (mode === 'build') return UI.sel.has(c.uid) ? '' : cardHTML(c, { click: 'quickplace', drag: true, flip: true });
    if (mode === 'pick') return cardHTML(c, { click: 'pick', cls: UI.pick.includes(c.uid) ? 'picked' : '', flip: true, drag: req.purpose === 'collect' });
    return cardHTML(c, { flip: true });
  }).join('') : '<div class="muted">No cards.</div>';
}

// The Chronicle groups lines by Rally; earlier Rallies fold up to a one-line summary (who Took the Hit)
function rallySummary(g, lines) {
  const hit = lines.find(l => l.anim && l.anim.t === 'hit');
  if (hit) return `<em class="hit">${esc(g.pname(hit.anim.R))} Took the Hit</em>`;
  if (lines.some(l => /No-Win Rally/.test(lineText(UI.game, l)))) return '<em>No-Win Rally</em>';
  if (lines.some(l => /abandoned/.test(lineText(UI.game, l)))) return '<em>abandoned</em>';
  return '';
}
function renderLog() {
  const g = UI.game, el = $('#log');
  const last = g.log.length - 1;
  const line = (l, i) => `<div class="ln k-${l.kind} ${i === last ? 'cur' : ''}">${l.step ? `<i>${l.step}</i>` : ''}<span>${linkNames(esc(logText(l)), lineRefs(UI.game, l))}</span></div>`;
  const groups = [];
  g.log.forEach((l, i) => {
    const k = l.rally || 0;
    if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, items: [] });
    groups[groups.length - 1].items.push([l, i]);
  });
  UI.openRallies = UI.openRallies || new Set();
  const curK = groups.length ? groups[groups.length - 1].k : 0;
  el.innerHTML = groups.map(gr => {
    const body = gr.items.map(([l, i]) => line(l, i)).join('');
    if (gr.k === 0) return gr.k === curK ? body : `<details class="rally-grp" data-k="0" ${UI.openRallies.has(0) ? 'open' : ''}><summary>Setup</summary><div class="grp-body">${body}</div></details>`;
    if (gr.k === curK) return `<div class="ln k-rally">Rally ${gr.k}</div>` + gr.items.filter(([l]) => l.kind !== 'rally').map(([l, i]) => line(l, i)).join('');
    return `<details class="rally-grp" data-k="${gr.k}" ${UI.openRallies.has(gr.k) ? 'open' : ''}><summary>Rally ${gr.k} ${rallySummary(g, gr.items.map(([l]) => l))}</summary><div class="grp-body">${body}</div></details>`;
  }).join('');
  el.scrollTop = el.scrollHeight;
  renderNow();
}
document.addEventListener('toggle', ev => {
  const d = ev.target;
  if (!(d instanceof HTMLDetailsElement) || !d.classList.contains('rally-grp')) return;
  UI.openRallies = UI.openRallies || new Set();
  const k = +d.dataset.k;
  if (d.open) UI.openRallies.add(k); else UI.openRallies.delete(k);
}, true);

// The line being narrated right now, shown above the table and highlighted everywhere it applies
function currentLine() { const g = UI.game; return g && g.log.length ? g.log[g.log.length - 1] : null; }
function lineMentions(line, name) { return !!line && new RegExp('(^|[^\\w])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w])').test(lineText(UI.game, line)); }
function renderNow() {
  renderNowBar();
  tutIconAll('#now .now-text, #stageNow .now-text');
}
function renderNowBar() {
  const l = currentLine(), el = $('#now');
  if (!l) { el.innerHTML = ''; return; }
  el.className = 'nowbar k-' + l.kind;
  el.innerHTML = `<div class="now-where">${UI.game.rallyNo ? 'Rally ' + UI.game.rallyNo : 'Setup'}${l.step ? ' · ' + BEAT_OF[l.step] : ''}</div><div class="now-text">${linkNames(esc(logText(l)), lineRefs(UI.game, l))}</div>`;
  // phones: the same play-by-play rides in a bar across the top of the screen
  const sn = document.getElementById('stageNow');
  if (sn) { sn.className = 'nowbar k-' + l.kind; sn.innerHTML = el.innerHTML; }
}
export function renderPlayback() {
  document.querySelectorAll('[data-act=speed]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.ms === UI.settings.speed)));
  const pb = $('#pauseBtn');
  pb.textContent = UI.paused ? 'Resume' : 'Pause';
  pb.setAttribute('aria-pressed', String(UI.paused));
  $('#nextBtn').disabled = !UI.busy;
}
// wait one beat; Pause holds the beat open until Next or Resume
export function beat(ms) {
  // each beat owns its timer: an old game's beat finishing must never cancel the new game's timer
  return new Promise(res => {
    let t = null;
    const wake = () => { clearTimeout(t); if (UI.wake === wake) UI.wake = null; res(); };
    UI.wake = wake;
    if (!UI.paused) { t = setTimeout(wake, ms); UI.timer = t; }
  });
}
export const BEAT = { rally: 1.3, outcome: 1.5, hit: 1.8, big: 1.5, pvp: 1.3, cast: 1.2, serve: 1.1, sys: 0.6 };

