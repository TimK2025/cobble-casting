// ── Phone build screen (2026-11-17) ─────────────────────────────────────────────────────────────
// On a phone, Cobbling opens a full-screen sheet: the incoming Puck at the top, your Cob in the middle with a live forecast,
// your hand as readable rows below. Tap a hand card to see where it can go (Core / Strengthen / Enhance / Boost, each with
// what it would do); tap a card in the Cob to move it or take it back. No tooltips or card pop-ups while the sheet is open.
import { OUTCOME_LABEL, couldChangeText } from '../narrate/lines.js';
import { SLOT_NAME } from '../engine/game.js';
import { cardLines } from '../narrate/printed.js';
import { UI, buildSel, constructInfo, helpOn, placeCard, poolFor } from './table.js';
import { FX_LABEL, esc, fxKind, fxText, ic } from './card-face.js';
import { CLOCK } from './modals.js';
import { tutIconAll } from './icons-and-words.js';
function bsOn() {
  const g = UI.game, req = UI.pending, body = document.body;
  return !!(g && !g.over && req && req.type === 'construct' && UI.handoffFor == null && !g.players[req.player].ai
    && window.innerWidth <= 640 && !body.classList.contains('fit') && UI.settings.buildSheet !== false);
}
// which role an Effect line works in: 'pong' (Puck only), 'block' (Block only) or null (either)
function bsFxRole(t) {
  if (/^(pong|play-pong)/.test(t) || t === 'incoming') return 'pong';
  if (/^(block|play-block)/.test(t) || t === 'immediate') return 'block';
  return null;
}
export function bsCard(c, o = {}) {
  const d = c.def;
  const own = (d.comp || []).map(e => ic(e, 'bs-i')).join('');
  const fx = o.noFx ? '' : cardLines(d).map(([t, x]) => {
    const r = bsFxRole(t), off = o.role && r && r !== o.role;
    return `<div class="bs-fx${off ? ' off' : ''}"><span class="bs-ctx">${fxKind(t)}<span>${esc(FX_LABEL[t] || t)}</span></span>${fxText(x)}${off ? `<em class="bs-off">only as the ${r === 'pong' ? 'Puck' : 'Block'}</em>` : ''}</div>`;
  }).join('') || '<div class="bs-fx muted">No Effect</div>';
  return `<div class="bs-card${o.cls ? ' ' + o.cls : ''}"${o.act ? ` data-act="${o.act}" data-uid="${c.uid}"` : ''} role="button" tabindex="0">
    <div class="bs-nm"><b>${esc(d.name)}</b><span class="bs-ic">${own || '<span class="muted">no icons</span>'}</span></div>${fx}</div>`;
}
// what the Cob would be with this card moved to zone (same rule as placeCard), without changing anything
function bsTry(uid, zone) {
  const req = UI.pending, saved = new Map(UI.sel), prev = UI.sel.get(uid);
  if (zone === 'core') for (const [k, v] of UI.sel) if (v === 'core' && k !== uid) { if (prev) UI.sel.set(k, prev); else UI.sel.delete(k); }
  if (zone === 'hand') UI.sel.delete(uid); else UI.sel.set(uid, zone);
  let r = null; try { r = constructInfo(req); } catch (e) {}
  UI.sel = saved; return r;
}
function bsOutcome(r, lead = '') {
  if (!r || r.power == null) return '';
  const pow = helpOn('power') ? `${lead ? `<i class="bs-tot">${lead}</i>` : ''}<b>${r.power}</b>` : '';
  const unb = r.res && r.res.unblockable && UI.pending && UI.pending.purpose === 'pong' ? '<span class="bs-o o-unblockable">Unblockable</span>' : '';
  const out = r.outcome && helpOn('forecast') ? `<span class="bs-o o-${r.outcome}">${esc(OUTCOME_LABEL[r.outcome] || r.outcome)}</span>` : '';
  const could = r.could && (out || pow) ? `<span class="bs-o bs-could" title="${esc('Could change this: ' + couldChangeText(r.could))}">may change</span>` : '';
  return pow + out + unb + could;
}
export function renderBuildSheet() {
  renderBuildSheetCore();
  tutIconAll('#buildSheet');   // its headings and hints; the cards keep their own icons
}
function renderBuildSheetCore() {
  const body = document.body;
  let el = document.getElementById('buildSheet');
  if (!bsOn()) { if (el) el.remove(); body.classList.remove('buildsheet', 'bs-peek'); UI.bsOpen = null; return; }
  body.classList.add('buildsheet');
  if (!el) { el = document.createElement('div'); el.id = 'buildSheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Build your Cob'); body.appendChild(el); UI.bsOpen = null; }
  const g = UI.game, req = UI.pending, pool = poolFor(req);
  const cr = buildSel(req), info = constructInfo(req);
  const purpose = req.purpose;
  const title = purpose === 'block' ? `Block ${esc(g.pname(g.pong && g.pong.from != null ? g.pong.from : req.player))}'s Puck`
    : purpose === 'pong' ? 'Cobble your Puck' : purpose === 'modifiers' ? 'Add Modifiers' : 'Cobble';
  // the incoming Puck
  let puck = '';
  if (purpose === 'block' && g.pong && g.pong.cr && g.pong.cr.core) {
    const P = g.pong.cr;
    let pp = null; try { pp = cr ? info.puck : g.preview(req, null).puck; } catch (e) {}   // the engine's numbers: Power vs Power with your Block, or the Puck alone
    // laid out by position, like your own Cob: Strengthens show only their icons (covered), Boosts are face down
    const row = (z, cs) => cs.length ? `<div class="bs-zone bsz-${z}"><span class="bs-zn">${SLOT_NAME[z]}</span><div class="bs-row">${cs}</div></div>` : '';
    puck = `<div class="bs-puck" data-role="pong"><div class="bs-lab">Incoming Puck${pp && helpOn('power') ? ` <b class="bs-pp">${pp.power}</b>` : ''}${pp && pp.unblockable ? ' <span class="bs-o o-unblockable">Unblockable</span>' : ''}</div>
      ${row('core', bsCard(P.core, { cls: 'bs-sm', role: 'pong' }))}
      ${row('str', P.str.map(c => bsCard(c, { cls: 'bs-sm bs-str', noFx: true })).join(''))}
      ${row('enh', P.enh.map(c => bsCard(c, { cls: 'bs-sm', role: 'pong' })).join(''))}
      ${row('boo', P.boo.length ? `<div class="bs-card bs-sm bs-boo"><b>${P.boo.length} face down</b></div>` : '')}</div>`;
  }
  // your Cob, by position
  const zones = req.fixedCore ? ['str', 'enh', 'boo'] : ['core', 'str', 'enh', 'boo'];
  const role = purpose === 'block' ? 'block' : purpose === 'pong' ? 'pong' : null;
  const inZone = z => z === 'core' && req.fixedCore ? [req.fixedCore] : pool.filter(c => UI.sel.get(c.uid) === z);
  const cob = `<div class="bs-cob"><div class="bs-lab">Your ${purpose === 'block' ? 'Block' : purpose === 'pong' ? 'Puck' : 'Cob'} ${cr ? bsOutcome(info) : '<span class="bs-hint">tap a card below to make it the Core</span>'}</div>
    ${zones.map(z => { const cs = inZone(z); return `<div class="bs-zone bsz-${z}"><span class="bs-zn">${SLOT_NAME[z]}</span><div class="bs-row">${cs.length ? cs.map(c => bsCard(c, { cls: 'bs-sm' + (z === 'str' ? ' bs-str' : z === 'boo' ? ' bs-boo' : ''), act: req.fixedCore && z === 'core' ? '' : 'bsopen', noFx: z === 'str' || z === 'boo', role })).join('') : '<span class="bs-empty">—</span>'}</div></div>`; }).join('')}
    ${info.warn ? `<div class="warn">${esc(info.warn)}</div>` : ''}</div>`;
  // the options for the open card (in hand or in the Cob)
  const open = UI.bsOpen != null ? pool.find(c => c.uid === UI.bsOpen) : null;
  const optsFor = c => {
    const cur = UI.sel.get(c.uid);
    const hasCore = req.fixedCore || [...UI.sel.values()].includes('core');
    const list = zones.filter(z => z !== cur).map(z => {
      const r = bsTry(c.uid, z);
      const note = z === 'core' ? (hasCore && cur !== 'core' ? 'swap Cores' : 'its Effects + icons') : z === 'str' ? 'adds its icons' : z === 'enh' ? 'adds its Effects' : 'face down';
      return `<button class="btn bs-opt bso-${z}" data-act="bsput" data-uid="${c.uid}" data-z="${z}"><b>${SLOT_NAME[z]}</b><em>${note}</em><span>${bsOutcome(r, 'Total')}</span></button>`;
    });
    if (cur) list.push(`<button class="btn ghost bs-opt" data-act="bsput" data-uid="${c.uid}" data-z="hand"><b>Back to hand</b></button>`);
    return `<div class="bs-opts">${list.join('')}</div>`;
  };
  const hand = pool.filter(c => !UI.sel.has(c.uid));
  const handHTML = `<div class="bs-lab">Your hand (${hand.length})</div><div class="bs-hand">${hand.map(c => bsCard(c, { act: 'bsopen', cls: UI.bsOpen === c.uid ? 'open' : '', role }) + (UI.bsOpen === c.uid ? optsFor(c) : '')).join('') || '<div class="muted">Every card is in the Cob.</div>'}</div>`;
  const cobOpts = open && UI.sel.has(open.uid) ? `<div class="bs-cobopts"><div class="bs-lab">${esc(open.def.name)}</div>${optsFor(open)}</div>` : '';
  const castLabel = purpose === 'block' ? 'Cobble Block' : purpose === 'modifiers' ? 'Add these' : 'Cobble';
  const clock = CLOCK.req === req && CLOCK.dur ? `<span class="bs-clock${CLOCK.dur - CLOCK.used < 5500 ? ' hurry' : ''}">${Math.max(0, Math.ceil((CLOCK.dur - CLOCK.used) / 1000))} s</span>` : '';
  const keep = (el.querySelector('.bs-body') || {}).scrollTop || 0;
  el.innerHTML = `<div class="bs-head"><b>${title}</b>${clock}<button class="btn small ghost" data-act="bspeek" aria-pressed="false">Table</button></div>
    <div class="bs-body">${puck}${cob}${cobOpts}${handHTML}</div>
    <div class="bs-bar"><button class="btn small" data-act="suggest">Suggest</button><button class="btn small ghost" data-act="clear">Clear</button>
      ${req.allowHit ? `<button class="btn small danger" data-act="hit">${purpose === 'modifiers' ? 'None' : 'Take the Hit'}</button>` : ''}
      <button class="btn primary bs-cast" data-act="cast" ${cr ? '' : 'disabled'}>${castLabel}${cr && info.power != null && helpOn('power') ? ` · ${info.power}` : ''}</button></div>`;
  const bodyEl = el.querySelector('.bs-body'); bodyEl.scrollTop = keep;
  if (UI.bsReveal) { UI.bsReveal = false; const o = el.querySelector('.bs-hand .bs-opts, .bs-cobopts'); if (o) o.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;
  if (act === 'bsopen') { const u = +t.dataset.uid; UI.bsOpen = UI.bsOpen === u ? null : u; UI.bsReveal = UI.bsOpen != null; renderBuildSheet(); }
  else if (act === 'bsput') { UI.bsOpen = null; placeCard(+t.dataset.uid, t.dataset.z); renderBuildSheet(); }
  else if (act === 'bspeek') { const on = document.body.classList.toggle('bs-peek'); t.setAttribute('aria-pressed', on); }
});
// keep the clock in the sheet ticking
setInterval(() => { if (document.body.classList.contains('buildsheet') && CLOCK.req && CLOCK.req === UI.pending) { const c = document.querySelector('#buildSheet .bs-clock'); if (c) { const left = Math.max(0, Math.ceil((CLOCK.dur - CLOCK.used) / 1000)); c.textContent = left + ' s'; c.classList.toggle('hurry', left <= 5); } } }, 250);

