// ---------------------------------------------------------------------------
// Cobble Casting — the card face: how a card is drawn, its icons and its Effect lines. Shared by the playtest table
// and the Card Editor, so a card looks the same in both.
// ---------------------------------------------------------------------------
import { ART, FLAVOR, ICONS } from '../cards/index.js';
import { SLOT_NAME } from '../engine/game.js';
import { cardLines } from '../narrate/printed.js';
export const $ = s => document.querySelector(s);
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const EL_LABEL = { light: 'Light', darkness: 'Darkness', space: 'Space', time: 'Time', force: 'Force', earth: 'Earth', air: 'Air', fire: 'Fire', water: 'Water', life: 'Life', mind: 'Mind', cold: 'Cold', fate: 'Fate', power: 'Raw Power' };
// Tim's own icon art (assets.css holds one class per icon: .ix-<key>)
export const TOK_LABEL = {
  anyelement: ['Any Element', ''], totalpower: ['Total Power', 'All the Cob\'s Power: every Element and Raw Power'], augment: ['Augment', ''], block: ['Block', 'The Cob sent to stop a Puck'], blockcollide: ['Block · Collide', 'Works when the Block collides'],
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
  gains: ['Gains', 'Has this state while it applies'], loses: ['Loses', 'Cannot have this state'],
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
export const EL_WORD_RE = /\b(Light|Darkness|Space|Time|Force|Earth|Air|Fire|Water|Life|Mind|Cold|Fate|Magic)\b/g;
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
export const FX_ICON = {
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
export function mainEl(d) {
  const n = {};
  for (const x of d.comp) n[x] = (n[x] || 0) + 1;
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || 'power';
}
export function cardBack(o = {}) {
  return `<div class="card back ${o.cls || ''}" aria-label="Face-down card"></div>`;
}
// Art fills the whole card (as in component.studio); Image_Offset / Image_Zoom from the card sheet nudge the crop
export function artLayer(d, el) {
  const a = ART[d.id];
  if (!a) return `<div class="cbg noart el-${el}"></div>`;
  const off = Math.max(-40, Math.min(40, Math.round(a[1] * 0.12)));
  // never let a nudge open a gap at the card's edge: zoom in just enough to keep it covered
  const zoom = Math.max(a[2] || 0, Math.ceil(100 * (244 + 2 * Math.abs(off)) / 251), 100);
  return `<div class="cbg art-${a[0].slice(4, -5)}" style="--ao:${off}px;--az:${zoom}%"></div>`;
}
export const compRows = n => n > 4 ? Math.ceil(n / 2) : Math.max(n, 1);
export const layOK = d => Array.isArray(d.lay) && d.lay.length === d.comp.length && d.comp.length > 0;
export const layPad = lay => { const cols = lay.filter(x => x <= 6).map(x => (x - 1) % 3); return cols.length ? 7 + (3 - Math.min(...cols)) * 25 + 4 : 10; };
export const compCls = d => layOK(d) ? 'laid' : (d.comp.length > 4 ? 'comp2' + (d.name.length > 16 ? ' longname' : '') : d.comp.length ? '' : 'comp0');
export function cardHTML(c, o = {}) {
  if (!c) return '';
  if (o.back || c.faceDown) return cardBack(o);
  const d = c.def, el = mainEl(d);
  const role = o.role ? `<span class="role role-${o.role}">${SLOT_NAME[o.role]}</span>` : '';
  const lines = cardLines(d);
  const fx = lines.length ? lines.map(([t, txt], i) => `<div class="fx${o.fireIdx === i ? ' fired' : ''}${o.rowState && o.rowState[i] ? ' ' + o.rowState[i] : ''}"><span class="fxkind">${fxKind(t)}</span><span class="fxt">${colorEl(fxText(txt))}</span></div>`).join('') : '';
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
