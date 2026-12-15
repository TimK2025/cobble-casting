// ----- modals ----------------------------------------------------------------------
import { INTERPRETATIONS } from '../cards/index.js';
import { cardLines } from '../narrate/printed.js';
import { PERSONAS, PERSONA_IDS } from '../engine/personas.js';
import { DEFS, PH } from '../engine/power.js';
import { AI } from '../ai/basic.js';
import { DRAG, RINKS, UI, beat, buildSel, drawPath, helpOn, hidePop, humans, placeBall, stackEl, viewerId } from './table.js';
import { $, FX_LABEL, cardBack, cardHTML, colorEl, esc, fxKind, fxText, ic } from './card-face.js';
import { answerCurrent, drawRuleOf, flash, handRowsFit, minCobShort } from './drive.js';
import { addBankRules } from './bank.js';
import { bandWords } from './setup.js';
import { renderBuildSheet } from './phone-build.js';
import { CAMP, CAMP_RINKS, campObserve } from './campaign.js';
import { RESUME, hollisFace, resumeClear } from './resume.js';
import { TUT, tutTipResume } from './modes-home.js';
import { tutCheck, tutMeetLine } from './tutorial.js';
import { tutGlossaryHTML, tutIconizeModal, tutModalIcons } from './icons-and-words.js';
export function openModal(title, html) {
  html = tutModalIcons(title, html);
  showModal(title, html);
  tutIconizeModal();
}
function showModal(title, html) {
  $('#modal').innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="sheet-head"><h2>${esc(title)}</h2><button class="btn ghost" data-act="close" aria-label="Close">Close</button></div><div class="sheet-body">${html}</div></div>`;
  $('#modal').hidden = false;
}
// the deal: a card back flies from the deck to the seat (or into your hand)
function dealFx(pid) {
  if (UI.settings.speed === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const from = document.querySelector('#pileDeck .pile-cards'); if (!from) return;
  const mine = pid === viewerId() && !UI.handoffFor;
  const to = mine ? (document.querySelector('#hand .card:last-child') || document.querySelector('#hand')) : document.querySelector(`[data-seat="${pid}"] .minihand`);
  if (!to) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const g = document.createElement('div'); g.className = 'deal-ghost';
  g.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`;
  document.body.appendChild(g);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const dur = Math.max(260, Math.min(520, UI.settings.speed * 0.55));
  g.animate([{ transform: 'translate(0,0) rotate(-8deg) scale(1)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) rotate(${mine ? 0 : 12}deg) scale(${mine ? 1.6 : .6})`, opacity: .2 }],
    { duration: dur, easing: 'cubic-bezier(.3,.7,.3,1)' }).onfinish = () => g.remove();
}
// who Serves first: the reveal-then-draw, staged in the middle of the table
const fdK = () => Math.max(.55, Math.min(1.7, UI.settings.speed / 1400));
const fdStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function fdClose(now) { const o = document.getElementById('fdraw'); if (!o) return; if (now || fdStill()) { o.remove(); return; } o.classList.add('out'); setTimeout(() => o.remove(), 380); }
function fdAnim(el, frames, opts) { if (!el || fdStill()) return; try { el.animate(frames, opts); } catch (e) {} }
export async function firstDrawFx(req, my) {
  const g = UI.game, k = fdK();
  let o = document.getElementById('fdraw');
  hidePop();
  if (!o) { o = document.createElement('div'); o.id = 'fdraw'; document.body.appendChild(o); }
  o.className = req.round > 1 ? 'again' : '';
  o.innerHTML = `<div class="fd-box"><div class="fd-title">${req.round > 1 ? 'Tie! Draw again' : 'Who Serves first?'}</div>
    <div class="fd-sub">Everyone reveals the top card · lowest Base Power Serves first</div>
    <div class="fd-row">${req.dealt.map(([id, c]) => `<div class="fd-seat" data-fd="${id}"><div class="fd-slot"><div class="fd-flip"><div class="fd-face fd-back">${cardBack()}</div><div class="fd-face fd-front">${cardHTML(c)}</div></div><div class="fd-pow">${c.def.base}</div></div><div class="fd-name">${esc(g.pname(id))}</div></div>`).join('')}</div>
    <div class="fd-verdict"></div></div>`;
  if (req.round === 1) fdAnim(o.querySelector('.fd-box'), [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 300 * k, easing: 'ease-out' });
  const deck = document.querySelector('#pileDeck .pile-cards');
  const seats = [...o.querySelectorAll('.fd-seat')];
  // fly each card back in from the deck, one after another
  for (const st of seats) {
    const slot = st.querySelector('.fd-slot'); slot.style.visibility = 'visible';
    if (deck) { const a = deck.getBoundingClientRect(), b = slot.getBoundingClientRect();
      fdAnim(slot, [{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(.35) rotate(-14deg)`, opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 420 * k, easing: 'cubic-bezier(.25,.8,.3,1)', fill: 'backwards' }); }
    await beat(170 * k); if (my !== UI.token) return;
  }
  await beat(380 * k); if (my !== UI.token) return;
  // turn them over, one at a time
  for (const st of seats) {
    st.classList.add('up');
    await beat(520 * k); if (my !== UI.token) return;
  }
  // the Base Power numbers
  for (const st of seats) { st.classList.add('pow'); }
  await beat(650 * k); if (my !== UI.token) return;
  // lowest glows, the rest fall back
  for (const st of seats) st.classList.add(req.tied.includes(+st.dataset.fd) ? 'low' : 'out');
  const v = o.querySelector('.fd-verdict');
  if (req.tied.length > 1) {
    v.textContent = `Tie at ${req.low}: ${req.tied.map(id => g.pname(id)).join(' and ')} draw again`; v.classList.add('show', 'tie');
    seats.filter(st => req.tied.includes(+st.dataset.fd)).forEach(st => fdAnim(st.querySelector('.fd-slot'), [{ transform: 'translateX(0)' }, { transform: 'translateX(-7px) rotate(-2deg)' }, { transform: 'translateX(7px) rotate(2deg)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 480, delay: 120 }));
    await beat(900 * k);
  } else {
    v.textContent = `Lowest is ${req.low}`; v.classList.add('show');
    await beat(150 * k);
  }
}
export async function firstWinFx(req, my) {
  const g = UI.game, k = fdK(), o = document.getElementById('fdraw');
  if (!o) return;
  const st = o.querySelector(`.fd-seat[data-fd="${req.pid}"]`);
  const v = o.querySelector('.fd-verdict');
  v.classList.remove('tie'); v.innerHTML = `<b>${esc(g.pname(req.pid))}</b> Serves first, and keeps ${esc(req.card.def.name)}${req.collect ? ', then Collects a card' : ''}`; v.classList.add('show', 'win');
  fdAnim(v, [{ transform: 'scale(.7)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, easing: 'ease-out' });
  if (st) { st.classList.add('win'); fdAnim(st.querySelector('.fd-slot'), [{ transform: 'scale(1)' }, { transform: 'scale(1.16)', offset: .5 }, { transform: 'scale(1.08)' }], { duration: 600, easing: 'ease-out', fill: 'forwards' }); }
  await beat(cpOn() ? 700 * k : 1500 * k); if (my !== UI.token) return;
  if (cpOn()) { await checkpoint(null, null, o.querySelector('.fd-box')); if (my !== UI.token) return; }
  // the winning card goes into that player's hand; the rest are discarded
  const mine = req.pid === viewerId() && !UI.handoffFor;
  const to = mine ? document.querySelector('#hand') : document.querySelector(`[data-seat="${req.pid}"] .minihand`);
  const slot = st && st.querySelector('.fd-slot');
  if (slot && to && !fdStill()) {
    const a = slot.getBoundingClientRect(), b = to.getBoundingClientRect();
    o.classList.add('fly');
    slot.animate([{ transform: 'scale(1.08)' }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(${mine ? .9 : .3})`, opacity: .3 }], { duration: 600 * k, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' });
    await beat(560 * k); if (my !== UI.token) return;
  }
  fdClose();
  await beat(250 * k);
}
// click-through pauses between segments that don't end in a player's choice
export function cpOn() { return UI.settings.checkpoints && UI.game && humans().length > 0; }
export function cpDone() { const w = UI.cpWait; UI.cpWait = null; document.querySelectorAll('.cp-bar, .cp-inline').forEach(el => el.remove()); if (w) w(); }
export function checkpoint(title, sub, host) {
  if (RESUME.replaying) return Promise.resolve();   // no pauses while a saved game replays
  cpDone();
  return new Promise(res => {
    UI.cpWait = res;
    if (host) {
      const d = document.createElement('div'); d.className = 'cp-inline';
      d.innerHTML = `<button class="btn primary" data-act="cpok">Continue</button>`;
      host.appendChild(d); d.querySelector('button').focus({ preventScroll: true });
      return;
    }
    const bar = document.createElement('div'); bar.className = 'cp-bar'; bar.setAttribute('role', 'status');
    bar.innerHTML = `<div class="cp-text"><b>${esc(title || '')}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div><button class="btn primary" data-act="cpok">Continue</button>`;
    document.body.appendChild(bar);
    bar.querySelector('button').focus({ preventScroll: true });
  });
}
// a player's persona, on their seat: a small card that lights up while its Effect applies and flashes when it fires
function personaState(p) {
  if (!helpOn('cues')) return '';
  const g = UI.game, id = p.persona, req = UI.pending;
  const building = req && req.type === 'construct' && req.player === p.id ? req.purpose : null;
  const pe = PERSONAS[id]; if (!pe) return 'off';
  if (pe.hook === 'receiving') return req && req.player === p.id && (req.prompt || '').startsWith(pe.name + ':') ? 'lit' : 'off';
  const e = pe.eff || {}, role = pe.pos;
  if (pe.hook === 'always' && role === 'block' && g.block && g.block.owner === p.id && !g.block.destroyed && !building) {
    if (!e.with) return 'lit';
    try { return g.calc(g.block, null, PH.PLAY).view.has(e.with) ? 'lit' : 'off'; } catch (er) { return 'off'; }
  }
  if (building && (!role || role === building)) {
    if (!e.with) return 'lit';
    try { const b = buildSel(req); return b && g.calc(b, null, PH.PLAY).view.has(e.with) ? 'lit' : 'off'; } catch (er) { return 'off'; }
  }
  return 'off';
}
export function personaMini(p) {
  const d = DEFS['persona-' + p.persona]; if (!d) return '';
  const [t, txt] = cardLines(d)[0], st = personaState(p), fired = UI.personaFired && UI.personaFired.pid === p.id && Date.now() - UI.personaFired.at < 2500;
  return `<div class="pcard-mini ${st}${fired ? ' fired' : ''}" data-pid="${esc(d.id)}" data-persona="${p.id}" tabindex="0" aria-label="${esc(d.name)} persona: ${esc(PERSONAS[p.persona].moment)}, ${esc(PERSONAS[p.persona].text)}">
<b class="pm-name">${esc(d.name)}</b> <span class="pm-k">${fxKind(t)}</span> <span class="pm-t">${colorEl(fxText(txt))}</span></div>`;
}
export function personaFire(pid) {
  UI.personaFired = { pid, at: Date.now() };
  const el = document.querySelector(`.pcard-mini[data-persona="${pid}"]`);
  if (!el) return;
  el.classList.add('fired');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ scale: '1' }, { scale: '1.12', offset: .3 }, { scale: '1' }], { duration: 700, easing: 'ease-out' });
  // the same call-out the deck cards get when an Effect fires
  if (!helpOn('callouts')) return;
  const d = DEFS['persona-' + UI.game.players[pid].persona], [t, txt] = cardLines(d)[0];
  const box = document.createElement('div'); box.className = 'callout co-pong';
  box.innerHTML = `<div class="co-head">${fxKind(t)}<b>${esc(d.name)}</b><span>${esc(FX_LABEL[t] || t)} · Persona</span></div><div class="co-text">${fxText(txt)}</div>`;
  document.body.appendChild(box);
  const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
  let x = r.left + r.width / 2 - w / 2, y = r.bottom + 10;
  if (y + h > window.innerHeight - 8) y = r.top - h - 10;
  box.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x)) + 'px'; box.style.top = Math.max(8, y) + 'px';
  const life = Math.max(1700, Math.min(3600, UI.settings.speed * 1.5));
  box.animate([{ opacity: 0, scale: '.6' }, { opacity: 1, scale: '1.08', offset: .12 }, { opacity: 1, scale: '1', offset: .2 }, { opacity: 1, offset: .85 }, { opacity: 0 }], { duration: life, easing: 'ease-out', fill: 'both' }).finished.then(() => box.remove(), () => box.remove());
}
// the Block wins Power vs Power and turns round to become the new Puck
// Tim (2026-11-26): a stronger rollover — the Block lifts, slides along an arc into the Puck spot leaving a fading trail,
// then lands with the glow and the "Puck ← Block" tag
export function rolloverFx(w, from) {
  const to = w.getBoundingClientRect(), tt = $('#tabletop'); if (!to.width || !tt) return promoteFx();
  // the copies live inside the table, so they get the table's own scaling (phones, the desktop fit) and stay card-sized;
  // the table element itself is never redrawn, so a re-render mid-slide can't cut them short
  const tr = tt.getBoundingClientRect(), s = tr.width / (tt.offsetWidth || tr.width) || 1;
  if (getComputedStyle(tt).position === 'static') tt.style.position = 'relative';
  const k = Math.max(.7, Math.min(1.5, UI.settings.speed / 1400)), dur = 1400 * k;
  const dx = ((from.left + from.width / 2) - (to.left + to.width / 2)) / s, dy = ((from.top + from.height / 2) - (to.top + to.height / 2)) / s;
  const sc = from.width / to.width, lift = -Math.max(24, Math.min(60, Math.hypot(dx, dy) * .22));
  const frames = [
    { transform: `translate(${dx}px, ${dy}px) scale(${sc})`, filter: 'brightness(1)', offset: 0 },
    { transform: `translate(${dx}px, ${dy + lift * .5}px) scale(${sc * 1.04}) rotate(-3deg)`, filter: 'brightness(1.2) drop-shadow(0 8px 10px rgba(0,0,0,.5))', offset: .16 },
    { transform: `translate(${dx * .5}px, ${dy * .5 + lift}px) scale(${(sc + 1) / 2 * 1.05}) rotate(-6deg)`, filter: 'brightness(1.3) drop-shadow(0 0 10px rgba(255,180,80,.8))', offset: .5 },
    { transform: `translate(${dx * .08}px, ${dy * .08 + lift * .15}px) scale(1.03) rotate(2deg)`, filter: 'brightness(1.15) drop-shadow(0 0 8px rgba(255,170,70,.7))', offset: .86 },
    { transform: 'translate(0px, 0px) scale(1) rotate(0deg)', filter: 'none', offset: 1 },
  ];
  // place one copy, then measure it and correct its size and centre to match the real Cob exactly
  // (the Cob's box can be shrunk by rules that depend on where it sits, which differ between phone and desktop)
  const W = w.offsetWidth || to.width / s, H = w.offsetHeight || to.height / s;
  let L = (to.left - tr.left) / s, T = (to.top - tr.top) / s, base = 1;
  const copy = (op, z) => {
    const g = w.cloneNode(true); g.removeAttribute('data-buildstack');
    g.querySelectorAll('[data-uid],[data-act],[data-drag]').forEach(e => { e.removeAttribute('data-uid'); e.removeAttribute('data-flip'); e.removeAttribute('data-act'); e.removeAttribute('data-drag'); });
    g.classList.add('roll-ghost'); g.style.cssText += `;position:absolute;left:${L}px;top:${T}px;width:${W}px;height:${H}px;margin:0;z-index:${z};pointer-events:none;opacity:${op};transform-origin:50% 50%`;
    tt.appendChild(g); return g;
  };
  { const probe = copy(0, 1), pr = probe.getBoundingClientRect(); probe.remove();
    if (pr.width > 0) {
      base = to.width / pr.width;
      L += ((to.left + to.width / 2) - (pr.left + pr.width / 2)) / s; T += ((to.top + to.height / 2) - (pr.top + pr.height / 2)) / s;
    } }
  if (Math.abs(base - 1) > .01) frames.forEach(f => { f.transform += ` scale(${base})`; });
  const lead = copy(1, 60), trail = [1, 2, 3].map(i => copy(0, 59 - i));
  document.body.classList.add('rolling');
  // the "Puck ← Block" tag shows the moment the Block becomes the Puck — over the Block — and rides along with it (Tim, 2026-11-26)
  const tag = document.createElement('div'); tag.className = 'promote-tag'; tag.innerHTML = 'Puck <span>←</span> Block';
  const fx = from.left + from.width / 2, fy = from.top + from.height * .3, tx = to.left + to.width / 2, ty = to.top + to.height * .3, ly = lift * s;
  tag.style.cssText = `left:${tx}px;top:${ty}px`; document.body.appendChild(tag);
  const off = (p, y) => `translate(calc(-50% + ${(fx - tx) * (1 - p)}px), ${(fy - ty) * (1 - p) + y}px)`;
  tag.animate([
    { opacity: 0, transform: off(0, 10) + ' scale(.6)', offset: 0 },
    { opacity: 1, transform: off(0, -14) + ' scale(1.1)', offset: .1 },
    { opacity: 1, transform: off(.5, ly - 18) + ' scale(1)', offset: .5 },
    { opacity: 1, transform: off(1, -22) + ' scale(1)', offset: .85 },
    { opacity: 0, transform: off(1, -40) + ' scale(.95)', offset: 1 }], { duration: dur + 500 * k, easing: 'cubic-bezier(.4,0,.35,1)' }).onfinish = () => tag.remove();
  const done = () => { document.body.classList.remove('rolling'); lead.remove(); trail.forEach(g => g.remove()); promoteFx(false); };
  lead.animate(frames, { duration: dur, easing: 'cubic-bezier(.4,0,.35,1)', fill: 'both' }).onfinish = done;
  trail.forEach((g, i) => g.animate(frames.map(f => ({ ...f, opacity: f.offset === 0 || f.offset === 1 ? 0 : .3 / (i + 1) })), { duration: dur, delay: (i + 1) * 70 * k, easing: 'cubic-bezier(.4,0,.35,1)', fill: 'both' }));
  setTimeout(() => { if (document.body.classList.contains('rolling')) done(); }, dur + 600);   // safety net
}
export function promoteFx(withTag = true) {
  if (UI.settings.speed === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const P = stackEl('pong'), crea = document.querySelector('#arena .crea.pong');
  if (!P) return;
  const k = Math.max(.6, Math.min(1.5, UI.settings.speed / 1400));
  P.animate([
    { scale: '1', rotate: '0deg', filter: 'none' },
    { scale: '1.18', rotate: '-6deg', filter: 'brightness(1.5) drop-shadow(0 0 18px rgba(255,190,90,.95))', offset: .35 },
    { scale: '1.06', rotate: '3deg', filter: 'brightness(1.2) drop-shadow(0 0 12px rgba(255,170,70,.8))', offset: .65 },
    { scale: '1', rotate: '0deg', filter: 'none' }], { duration: 1100 * k, easing: 'cubic-bezier(.3,.7,.3,1)' });
  if (crea) crea.animate([{ boxShadow: '0 0 0 0 rgba(255,150,60,0)' }, { boxShadow: '0 0 0 4px rgba(255,150,60,.9), 0 0 38px rgba(255,150,60,.6)', offset: .3 }, { boxShadow: '0 0 0 0 rgba(255,150,60,0)' }], { duration: 1400 * k });
  if (!withTag) return;
  const r = P.getBoundingClientRect(), tag = document.createElement('div');
  tag.className = 'promote-tag'; tag.innerHTML = 'Puck <span>←</span> Block';
  tag.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height * .3}px`;
  document.body.appendChild(tag);
  tag.animate([{ opacity: 0, transform: 'translate(-50%,10px) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-14px) scale(1.1)', offset: .25 }, { opacity: 1, transform: 'translate(-50%,-22px) scale(1)', offset: .75 }, { opacity: 0, transform: 'translate(-50%,-40px) scale(.95)' }], { duration: 1600 * k, easing: 'ease-out' }).onfinish = () => tag.remove();
}
// small screens: keep where play is happening on screen, unless the player has just scrolled themselves
const FOLLOW = { key: null, touched: 0 };
['touchstart', 'wheel'].forEach(t => window.addEventListener(t, ev => { if (!(ev.target.closest && ev.target.closest('#hand'))) FOLLOW.touched = Date.now(); }, { passive: true }));
// ----- the Receiver's clock: a Puck icon crosses the top of the screen while a human Receiver Cobbles a Block -----
export const CLOCK = { req: null, start: 0, used: 0, raf: 0, last: 0 };
export function clockStop() {
  const was = !!CLOCK.req;
  CLOCK.req = null; CLOCK.f = 0; cancelAnimationFrame(CLOCK.raf);
  const el = document.getElementById('ballClock'); if (el) el.remove();
  const ball = $('#ball'); if (ball) ball.classList.remove('clocked', 'hurry');
  if (was && UI.game) try { placeBall(true); } catch (e) {}
}
function clockCheck() {
  const g = UI.game, req = UI.pending, sec = UI.settings.clock;
  const timed = !!(sec && g && !g.over && req && req.type === 'construct' && req.purpose === 'block' && UI.handoffFor == null && !g.players[req.player].ai);
  if (!timed) { if (CLOCK.req) clockStop(); return; }
  if (CLOCK.req === req) return;
  clockStop();
  CLOCK.req = req; CLOCK.used = 0; CLOCK.last = performance.now(); CLOCK.dur = sec * 1000;
  const ball = $('#ball');
  const el = document.createElement('div'); el.id = 'ballClock'; el.setAttribute('role', 'timer');
  if (ball && ball.parentNode) ball.parentNode.appendChild(el); else document.body.appendChild(el);
  if (ball) ball.classList.add('clocked');
  const tick = now => {
    if (CLOCK.req !== req) return;
    if (UI.pending !== req) { clockStop(); return; }
    if (!UI.paused && !document.querySelector('#modal:not([hidden])')) CLOCK.used += now - CLOCK.last;
    CLOCK.last = now;
    const f = Math.min(1, CLOCK.used / CLOCK.dur), left = Math.max(0, Math.ceil((CLOCK.dur - CLOCK.used) / 1000));
    CLOCK.f = f;
    const b = $('#ball'); if (b) b.classList.toggle('hurry', left <= 5);
    el.classList.toggle('hurry', left <= 5);
    el.textContent = left + ' s';
    try { placeBall(); } catch (e) {}
    if (f >= 1) { clockOut(req); return; }
    CLOCK.raf = requestAnimationFrame(tick);
  };
  CLOCK.raf = requestAnimationFrame(tick);
}
function clockOut(req) {
  clockStop();
  if (UI.pending !== req) return;
  const g = UI.game, cr = buildSel(req);
  if (cr && !minCobShort(g, AI.toAnswer(cr), req)) { flash('Time! Your build is Cobbled as the Block, as it stands.'); answerCurrent(AI.toAnswer(cr)); return; }
  UI.sel = new Map();
  flash('Time! No Block — the cards go back to your hand and you Take the Hit.');
  answerCurrent({ takeHit: true });
}
// phone hand tray size while you build: the cards grow with the tray
const TRAY_MIN = 170, TRAY_BASE = 222;
function trayMax() { return Math.round(window.innerHeight * 0.86); }
function trayApply() {
  const H = Math.max(TRAY_MIN, Math.min(trayMax(), UI.trayH || 222));
  const z = Math.max(.5, Math.min(1.7, (H - 66) / 250));
  document.body.style.setProperty('--trayH', H + 'px'); document.body.style.setProperty('--trayZ', z.toFixed(3));
  if (typeof handRowsFit === 'function') handRowsFit();   // a taller tray lets the hand rows show more
}
document.addEventListener('pointerdown', ev => {
  const g = ev.target.closest && ev.target.closest('#trayGrip'); if (!g) return;
  ev.preventDefault(); g.setPointerCapture(ev.pointerId); g.classList.add('dragging');
  const y0 = ev.clientY, h0 = parseFloat(getComputedStyle(document.body).getPropertyValue('--trayH')) || TRAY_MIN + 20; let moved = 0;
  const mv = e => { moved = Math.max(moved, Math.abs(e.clientY - y0)); UI.trayH = h0 + (y0 - e.clientY); trayApply(); };
  const up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); g.classList.remove('dragging');
    if (moved < 6) UI.trayH = h0 < window.innerHeight * 0.4 ? Math.round(window.innerHeight * 0.62) : 222;
    trayApply(); };
  g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
});
// scale the table to fit the space above the hand tray (phones)
function stageFit() {
  const tt = $('#tabletop'); if (!tt) return;
  const sn = document.getElementById('stageNow'), top = sn && sn.offsetHeight ? Math.round(sn.getBoundingClientRect().bottom) + 4 : 4;   // below the bar, safe area included
  const avail = window.innerHeight - TRAY_BASE - top - 4;   // the table fits above the compact tray; pulling the tray up slides it over the table
  document.body.style.setProperty('--stageTop', top + 'px');
  let s = parseFloat(getComputedStyle(document.body).getPropertyValue('--stageS')) || 1;
  for (let i = 0; i < 2; i++) {
    const nh = tt.offsetHeight || 1;
    const next = Math.max(.55, Math.min(1, avail / nh));
    if (Math.abs(next - s) < .005) break;
    s = next; document.body.style.setProperty('--stageS', s.toFixed(3));
  }
  drawPath(); placeBall(true);
}
// after every step: keep the table in view, let the Campaign record what happened, forget a finished saved game, and let the tutorial speak
export function follow() {
  followTable();
  try { campObserve(); } catch (e) { console.error('Campaign record', e); }
  if (UI.game && UI.game.over && RESUME.rec && !RESUME.replaying) resumeClear();   // a finished game has nothing to resume
  try { tutCheck(); } catch (e) { console.error('Tutorial', e); }
}
function followTable() {
  const g = UI.game, req = UI.pending, body = document.body;
  clockCheck();
  renderBuildSheet();
  const phone = !body.classList.contains('fit') && window.innerWidth <= 900;
  const myBuild = !!(phone && g && !g.over && req && req.type === 'construct' && UI.handoffFor == null && !g.players[req.player].ai);
  body.classList.toggle('my-build', myBuild);
  // phones: the table stays put on screen; the hand tray, prompt and log come over it
  const stage = !!(g && window.innerWidth <= 640 && !body.classList.contains('fit'));
  body.classList.toggle('stage', stage);
  body.classList.toggle('tray', myBuild || stage);
  const decide = !!(req && UI.handoffFor == null && !g.players[req.player].ai && req.type !== 'construct');
  body.classList.toggle('has-decide', decide);
  let mb = document.getElementById('stageMenu');
  if (stage && !mb) { mb = document.createElement('button'); mb.id = 'stageMenu'; mb.className = 'btn small'; mb.dataset.act = 'stagemenu'; mb.setAttribute('aria-label', 'Game log and controls'); mb.textContent = '☰'; document.body.appendChild(mb); }
  if (!stage && mb) { mb.remove(); body.classList.remove('chron-open'); }
  let sn = document.getElementById('stageNow');
  if (stage && !sn) { sn = document.createElement('div'); sn.id = 'stageNow'; sn.setAttribute('aria-live', 'polite'); document.body.appendChild(sn); const n = $('#now'); sn.className = n.className; sn.innerHTML = n.innerHTML; }
  if (!stage && sn) sn.remove();
  // the prompt's buttons (Suggest, Clear, Take the Hit…) ride along in the hand tray
  const hw = document.querySelector('.handwrap'); let tb = document.getElementById('trayBtns');
  if (myBuild && hw) {
    if (!tb) { tb = document.createElement('div'); tb.id = 'trayBtns'; hw.insertBefore(tb, hw.firstChild); }
    tb.innerHTML = '';
    document.querySelectorAll('#decide button[data-act]').forEach(btn => { const c = btn.cloneNode(true); c.removeAttribute('id'); tb.appendChild(c); });
  } else if (tb) tb.remove();
  // the hand tray's pull handle: drag it up for bigger cards (tap to switch between small and big)
  let grip = document.getElementById('trayGrip');
  if ((myBuild || stage) && hw) { if (!grip) { grip = document.createElement('div'); grip.id = 'trayGrip'; grip.setAttribute('role', 'slider'); grip.setAttribute('aria-label', 'Hand size: drag up for bigger cards'); hw.insertBefore(grip, hw.firstChild); } trayApply(); }
  if (stage) { stageFit(); return; }   // nothing to scroll: the table is fixed in place
  if (!phone || !g || !UI.settings.follow || DRAG.d) return;
  let el, key, block = 'start';
  if (req && UI.handoffFor == null && !g.players[req.player].ai && req.type !== 'construct') { el = $('#prompt'); key = 'prompt:' + req.type + ':' + (req.purpose || '') + ':' + g.log.length; block = 'start'; }
  else { el = $('#tabletop'); key = 'table'; }
  if (!el) return;
  const r = el.getBoundingClientRect(), vh = window.innerHeight;
  // already comfortably on screen? leave it be
  const visible = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) / Math.min(r.height, vh);
  if (key === FOLLOW.key && visible > .8) return;
  if (visible > .92 && Math.abs(r.top) < 40) { FOLLOW.key = key; return; }
  if (Date.now() - FOLLOW.touched < 2500) return;
  FOLLOW.key = key;
  requestAnimationFrame(() => el.scrollIntoView({ block, behavior: 'smooth' }));
}
// cards drawn into a hand that isn't laid out on screen (another player's, or a hidden one): a card back flies to that seat
export function drawFx(src, handsBefore) {
  const g = UI.game; if (!g || !handsBefore) return;
  let n = 0;
  g.players.forEach((p, id) => {
    for (const c of p.hand) {
      const u = String(c.uid);
      if (handsBefore[id].has(u) || !src.has(u)) continue;
      if (document.querySelector(`#hand [data-uid="${u}"]`)) continue;   // shown face up: the FLIP pass flies it in
      const k = n++; setTimeout(() => dealFx(id), k * 120);
    }
  });
}
// before the first Rally: each human player sees their persona and clicks through
// before the first Serve: each human looks over their opening hand at full size, then clicks Ready
export async function handReview(req) {
  if (RESUME.replaying) return;
  const g = UI.game, hs = g.players.filter(p => !p.ai), many = hs.length > 1 && UI.settings.privacy;
  const rally = (req && req.rally) || 1, server = req && req.server != null ? req.server : g.firstServer;
  const coll = g.players.map(q => `${esc(q.name)} ${q.coll.length}`).join(' · ');
  for (const p of hs) {
    if (many) await new Promise(res => { UI.personaWait = res; openModal(`Pass to ${p.name}`, `<p>${esc(p.name)}, take the device to look over your hand.</p><div class="row"><button class="btn primary" data-act="personaok">Show my hand</button></div>`); });
    await new Promise(res => {
      UI.personaWait = res;
      const first = server === p.id;
      openModal(rally > 1 ? `${p.name}, your hand · Rally ${rally}` : `${p.name}, your opening hand`, `<div class="hand-review">
        <p class="muted">${first ? (rally > 1 ? (req && req.drawn ? 'You Took the Hit, so you Serve first — you have drawn your card to start the Rally. ' : 'You Took the Hit, so you Serve first (you draw 1 as you Serve). ') : 'You Serve first. ') : `${esc(g.pname(server))} Serves first. `}${rally > 1 ? `Collected so far: ${coll}. ` : ''}Tap a card to read it larger.</p>
        <div class="hr-cards">${p.hand.map(c => `<div class="hr-card">${cardHTML(c)}</div>`).join('')}</div>
        <div class="row"><button class="btn primary" data-act="personaok">${hs[hs.length - 1] === p ? 'Ready' : 'Next player'}</button></div></div>`);
    });
  }
  $('#modal').hidden = true;
}
// "Meet the players" (Tim, 2026-11-27): every game opens on the whole table — each seat, its character and ability, in play order
export async function personaIntro() {
  if (RESUME.replaying) return;
  const g = UI.game; if (!g) return;
  const tut = typeof TUT !== 'undefined' && TUT.active;
  const deckName = { tutorial: 'the practice deck', training: 'the Training deck', standard: 'the Standard deck', basic60: 'the Basic deck', pool: 'every card', rink: 'this Rink\'s pool' }[g.opts.deckMode] || 'a shared deck';
  const camp = typeof CAMP !== 'undefined' && CAMP.active && typeof CAMP_RINKS !== 'undefined' ? CAMP_RINKS.find(r => r.id === CAMP.active) : null;
  const rinkName = camp ? camp.name : tut ? 'the Saltmarket Club' : RINKS[g.opts.rink] ? RINKS[g.opts.rink].label : '';
  const row = p => {
    const pe = p.persona ? PERSONAS[p.persona] : null, el = pe && pe.el;
    const who = p.ai ? 'Computer' : 'You';
    const plays = pe && !p.ai && pe.name !== p.name ? ` <span class="muted">playing ${esc(pe.name)}</span>` : '';
    const ability = pe ? `<div class="mp-ab"><span class="mp-k">${esc(pe.moment)}</span> ${esc(pe.text)}</div>` : '<div class="mp-ab muted">No persona — just the cards.</div>';
    return `<div class="mp-row${p.ai ? '' : ' me'}"><span class="mp-badge">${el ? ic(el) : `<b>${esc((p.name || '?').charAt(0))}</b>`}</span>
      <div class="mp-txt"><div class="mp-name"><b>${esc(p.name)}</b>${plays} <span class="mp-who">${who}</span></div>${ability}${pe && pe.blurb ? `<div class="mp-blurb">${esc(pe.blurb)}</div>` : ''}</div></div>`;
  };
  const first = g.opts.firstServer != null ? `${esc(g.pname(g.opts.firstServer))} Serve${g.players[g.opts.firstServer].ai ? 's' : ''} first.` : `A card draw decides who Serves first: lowest Base Power. They keep that card${g.players.length >= 3 ? ', then Collect one card from their hand before Serving' : ''}.`;
  await new Promise(res => {
    UI.personaWait = res;
    openModal('Meet the players', `<div class="meet">
      ${tut && typeof hollisFace === 'function' ? `<div class="tut-coach mp-coach">${hollisFace(52)}${typeof tutMeetLine === 'function' ? `<div>${tutMeetLine()}</div>` : ''}</div>` : ''}
      <div class="mp-list">${g.players.map(row).join('')}</div>
      <p class="muted small">${g.players.length} players · ${deckName}${rinkName ? ' · ' + esc(rinkName) : ''} · ${g.opts.rallyLimit ? `just one Rally: it ends when someone Takes the Hit` : `first to Collect ${g.opts.collectTarget} cards ends the game`}. ${first}</p>
      <div class="row"><button class="btn primary" data-act="personaok">Let's play</button></div></div>`);
  });
  $('#modal').hidden = true;
}
// Close: a tutorial tip goes back to the game it paused
export function closeModal() {
  const r = tutTipResume();
  hideModal();
  if (r) r();
}
function hideModal() {
  if (UI.personaWait) { const r = UI.personaWait; UI.personaWait = null; $('#modal').hidden = true; r(); return; } if (!UI.game && !$('#modal').hidden && $('#modal').querySelector('#setupForm')) return; $('#modal').hidden = true; }

export function openRules() { openRulesBase(); addBankRules(); }
function openRulesBase() {
  openModal('Rules reference', `
    <div class="rules">
      <section><h3>A Rally</h3><p>The Server draws a card, Cobbles a Cob as the Puck, and directs it at another player. ${(UI.game ? UI.game.opts.receiveDraw === 'top' : drawRuleOf(UI.lastConfig) === 'receive') ? 'Every Cob needs at least 2 cards; a Server holding fewer draws up to 2. ' : (UI.game ? UI.game.opts.redrawMods === 'hand1' : drawRuleOf(UI.lastConfig) === 'modified') ? 'Whenever you finish Cobbling a Cob with any Strengthen, Enhance or Boost, draw 1 (before its Play Effects). ' : ''}The Receiver goes through three beats: Incoming, React and Resolve. When someone Takes the Hit with a Puck above 0 Power, every other player Collects a card from their hand, everyone draws back to 5, and the player who was hit Serves next. The game ends after a Rally in which someone has Collected one more card than there are players (3 in a 2-player game, 4 with 3 players, and so on); the highest total Base Power wins.</p></section>
      <section><h3>Receiving</h3><ol class="steplist">
        <li><b>Incoming</b> — ${(UI.game ? UI.game.opts.receiveDraw === 'top' : drawRuleOf(UI.lastConfig) === 'receive') ? 'first, the Receiver\'s On Receive Effects. Then a Receiver with no cards Takes the Hit (Automatic Hit); otherwise they draw 1. Then the Puck\'s Incoming Effects occur. A Receiver who can\'t Cobble 2 cards Takes the Hit.' : 'the Puck\'s Incoming Effects occur. A Receiver with no cards Takes the Hit (Automatic Hit).'}</li>
        <li><b>React</b> — Cobble a Block (its Play Effects occur) or Take the Hit. The Puck and the Block now face each other.</li>
        <li><b>Resolve</b> — in order, as long as both Cobs are standing:
          <ol type="a"><li><b>Immediate</b> — the Block's Immediate Effects occur.</li>
          <li><b>Unblockable</b> — an Unblockable Puck skips the rest; the Receiver Takes the Hit.</li>
          <li><b>Collide</b> — the two Cobs Collide, in two parts. Only here is the other Cob “the Collider”, and only here is anything Destroyed by the Collider. Before this the Cobs are only facing; if the Receiver Takes the Hit or the Puck is Unblockable, nothing Collides.
            <ol type="i"><li><b>Collide Effects</b> — if only one Cob has First Strike, its Collide Effects occur first (no Basic card has it yet); otherwise both Cobs' Collide Effects occur at once, so mutual destruction can happen.</li>
            <li><b>Power vs Power</b> — compare Total Power.</li></ol></li></ol></li></ol></section>
      <section><h3>Effect markers</h3><p>Each Effect line starts with a marker: <b>when</b> it works, and for which Role. No Role shown means a Puck or a Block.</p><div class="mkgrid"><div class="mkrow">${ic('ctx-play')}<b>Play</b><span>Once, as the card lands — then forget it.</span></div><div class="mkrow">${ic('ctx-always')}<b>Always</b><span>Applies the whole time.</span></div><div class="mkrow">${ic('ctx-triggered')}<b>Triggered</b><span>Watches for its trigger, then does its Effect.</span></div><div class="mkrow">${ic('ctx-collide')}<b>Collide</b><span>At the moment of impact.</span></div><div class="mkrow">${ic('ctx-incoming')}<b>Incoming</b><span>On a Puck, as it arrives.</span></div><div class="mkrow">${ic('ctx-immediate')}<b>Immediate</b><span>On a Block, first of all.</span></div><div class="mkrow">${ic('ctx-when')}<b>Triggered (persona or Kit)</b><span>A persona or Kit ability watching for its trigger.</span></div><div class="mkrow">${ic('optional')}<b>Optional</b><span>You choose whether to do it.</span></div></div><p>A Puck or Block beside a marker limits the line to that Role: ${ic('ctx-always-puck')} works only on a Puck, ${ic('ctx-collide-block')} only on a Block.</p></section>
      <section><h3>Power vs. Power</h3><div class="tblwrap"><table><tbody>
        <tr><td>Block greater</td><td>Puck is Destroyed — the Block becomes the new Puck</td></tr>
        <tr><td>${bandWords().redirect}</td><td>Puck is Redirected — the Receiver chooses where it goes</td></tr>
        <tr><td>${bandWords().deflect}</td><td>Puck is Deflected — to the player with the most Collected cards plus cards in hand; ties go to the nearest on the Receiver's left</td></tr>
        <tr><td>${bandWords().destroyed}</td><td>Block is Destroyed — the Receiver Takes the Hit</td></tr>
        <tr><td>Both destroyed</td><td>The Receiver draws a card and Serves a new Puck</td></tr></tbody></table></div></section>
      <section><h3>Characters and personas</h3><p>Each seat may be a character, whose persona card sits in front of them for the whole game. Each character always has the same ability. A persona's Effects fire only at that player's own choice moments, never on drawing or dealing. If several of a player's Effects fall in the same beat, that player picks the order and each one fires once. Nothing is tapped or used up.</p><ul>${PERSONA_IDS.map(id => `<li><b>${esc(PERSONAS[id].name)}</b> · ${esc(PERSONAS[id].moment)} — ${esc(PERSONAS[id].text)}</li>`).join('')}</ul><p class="muted small">On Cobble occurs after you finish Cobbling a Puck or Block, before its Play Effects. On Receive comes first when you Receive — before the no-hand check, the draw and the Puck's Incoming Effects. Words: <b>On …</b> names a moment in the turn (the player's view); <b>When …</b> names something that happens to a card or Cob (Destroyed, Redirected, Deflected).</p></section>${typeof tutGlossaryHTML === 'function' ? `<section><h3>Icons & words</h3>${tutGlossaryHTML({ intro: false })}</section>` : ''}
      <section><h3>The deck</h3><p>When anyone draws from an empty deck, the discards are shuffled to make a new deck, so a draw only fails when the deck and the discards are both empty.</p></section>
      <section><h3>Building a Cob</h3><p><b>Core</b> — fully counted. <b>Strengthen</b> — adds its Structure (Element and Raw Power icons). <b>Enhance</b> — adds its Effects. <b>Boost</b> — face-down; only counts for Boost Effects. Power = every icon from the Core and Strengthens, plus Effects.</p></section>
      <section><h3>Rulings made for this build</h3><dl class="interp">${INTERPRETATIONS.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></section>
    </div>`);
}
export function openDeck() {
  const g = UI.game;
  const defs = g.deckList.map(id => DEFS[id]).sort((a, b) => a.name.localeCompare(b.name));
  openModal(`This game's deck · ${defs.length} cards`, `<div class="cards grid">${defs.map(d => cardHTML({ uid: 0, def: d, faceDown: false })).join('')}</div>`);
}

