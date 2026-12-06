// ----- driving the engine ----------------------------------------------------------
import { AI } from '../ai/basic.js';
import { toChoice } from '../engine/choices.js';
import { lineText } from '../narrate/lines.js';
import {
  $, BEAT, DRAG, RINKS, TABLE, UI, beat, buildSel, esc, humans, placeCard, poolFor, render, renderBuild,
  renderPlayback, renderPrompt
} from './table.js';
import {
  checkpoint, closeModal, cpDone, cpOn, firstDrawFx, firstWinFx, handReview, openDeck, openModal, openRules,
  personaIntro
} from './modals.js';
import { addSetupRow, openSetup, readSetupAndStart, rollTable, startGame, syncSetup } from './setup.js';
import { resumeRecordAnswer } from './resume.js';
import { tutPause } from './tutorial.js';
export async function advance(answer) {
  const my = UI.token;
  UI.pending = null; UI.sel = new Map(); UI.pick = []; UI.busy = true;
  let res;
  try { res = UI.runner.next(answer); } catch (e) { crash(e); return; }
  while (!res.done && my === UI.token) {
    const req = res.value;
    if (req.type === 'over') break;
    if (req.type === 'tick' && req.label === 'deal') {
      render(); renderPlayback();
      const ms = UI.settings.speed === 0 ? 0 : Math.max(170, Math.min(420, UI.settings.speed * 0.45));
      if (ms > 0 || UI.paused) await beat(ms);
      if (my !== UI.token) return;
      try { res = UI.runner.next(); } catch (e) { crash(e); return; }
      continue;
    }
    if (req.type === 'tick' && (req.label === 'firstdraw' || req.label === 'firstwin')) {
      render(); renderPlayback();
      if (UI.settings.speed > 0) await (req.label === 'firstdraw' ? firstDrawFx(req, my) : firstWinFx(req, my));
      if (my !== UI.token) return;
      try { res = UI.runner.next(); } catch (e) { crash(e); return; }
      continue;
    }
    // the tutorial can hold the table at a moment (e.g. a Power vs Power result, while both Cobs are still showing)
    if (req.type === 'tick' && typeof tutPause === 'function') {
      const wait = tutPause(req);
      if (wait) { render(); renderPlayback(); await wait; if (my !== UI.token) return; }
    }
    if (req.type === 'tick' && req.label === 'checkpoint') {
      render(); renderPlayback();
      if (cpOn()) { await checkpoint(req.title, req.sub); if (my !== UI.token) return; }
      try { res = UI.runner.next(); } catch (e) { crash(e); return; }
      continue;
    }
    if (req.type === 'tick' && req.label === 'handreview') {
      render(); renderPlayback();
      await handReview(req); if (my !== UI.token) return;
      try { res = UI.runner.next(); } catch (e) { crash(e); return; }
      continue;
    }
    if (req.type === 'tick' && req.label === 'personas') {
      render(); renderPlayback();
      await personaIntro();
      if (my !== UI.token) return;
      try { res = UI.runner.next(); } catch (e) { crash(e); return; }
      continue;
    }
    if (req.type === 'tick') {
      render(); renderPlayback();
      let ms = req.label === 'note' ? UI.settings.speed * (BEAT[req.kind] || 1) : UI.settings.speed * 0.25;
      if (TABLE.hold) { ms = Math.max(ms, TABLE.hold); TABLE.hold = 0; }
      if (ms > 0 || UI.paused) await beat(ms);
      if (my !== UI.token) return;
      try { res = UI.runner.next(); } catch (e) { crash(e); return; }
      continue;
    }
    const p = UI.game.players[req.player];
    // the engine refused the last answer: a computer player's mistake is a bug; a person hears why and chooses again
    if (req.rejected && p.ai) { crash(new Error(`${p.name}'s ${req.type} answer was refused (${req.rejected.why})`)); return; }
    if (req.rejected) flash(rejectWords(req));
    if (p.ai) {
      UI.pending = req; render(); renderPlayback();
      if (UI.settings.speed > 0 || UI.paused) await beat(UI.settings.speed * 0.5);
      if (my !== UI.token) return;
      UI.pending = null;
      try { res = UI.runner.next(toChoice(req, AI.answer(UI.game, req))); } catch (e) { crash(e); return; }
      continue;
    }
    // human decision — unless a fling already answered it (the Puck was thrown at a player)
    { const ft = flungTarget(req); if (ft != null) { try { res = UI.runner.next(toChoice(req, ft)); } catch (e) { crash(e); return; } continue; } }
    UI.flingTarget = null;
    UI.busy = false;
    UI.pending = req;
    if (UI.settings.privacy && humans().length > 1 && UI.revealedTo !== req.player) UI.handoffFor = req.player;
    else UI.revealedTo = req.player;
    render(); renderPlayback();
    return;
  }
  UI.busy = false; UI.pending = null;
  render(); renderPlayback();
}
// why the engine refused an answer (engine/game.js askValid), in the table's words
export function rejectWords(req) {
  const g = UI.game, why = req.rejected && req.rejected.why;
  return {
    'not-a-choice': 'That isn\'t one of the choices.', 'wrong-count': `Choose ${req.count} card${req.count > 1 ? 's' : ''}.`,
    'no-take-hit': 'You can\'t Take the Hit here: Cobble a Cob.', 'card-twice': 'A card can only be used once.',
    'exact-count': `Use exactly ${req.exact} cards.`, 'use-all': 'Use every card.', 'banked-core': 'A Banked card can\'t be the Core.',
    'needs-two-hand-cards': 'Banked cards join only once the Cob has two cards from your hand.',
    'too-few-cards': `A Cob needs at least ${g.opts.minCob} cards — add a Strengthen, Enhance or Boost.`,
    'too-many-modifiers': 'That Cob has too many Modifiers.', 'only-boosts': 'Blizzard can only take Boosts.',
  }[why] || 'That answer isn\'t allowed here.';
}
function crash(e) {
  console.error(e);
  UI.game.say('Engine error: ' + e.message + ' — please copy the log and send it over.', 'bad');
  UI.busy = false; render();
}

// every answer goes to the engine by the id of the choice it names (engine/choices.js)
export function answerCurrent(a) { resumeRecordAnswer(a); if (!UI.pending) return; advance(toChoice(UI.pending, a)); }
// drawing rule (2026-11-21): 'receive' = Receiving opens with the no-hand check, then Draw 1; Cobs need 2+ cards
export function drawRuleOf(c) { return (c && c.drawRule) || (c && c.draw1 === false ? 'none' : c && c.draw1 === true && !c.drawRule ? 'modified' : 'receive'); }
export function minCobShort(g, ans, req) {
  const n = g.opts.minCob || 0; if (n < 2 || req.fromHand === false || req.fixedCore || !ans || ans.takeHit) return false;
  return 1 + ['str', 'enh', 'boo'].reduce((a, k) => a + (ans[k] || []).length, 0) < Math.min(n, (req.pool || g.players[req.player].hand).length);
}
// after a Puck is flung at a player, its Serve target is already chosen
function flungTarget(req) {
  const t = flingChoice(req);
  if (t != null) resumeRecordAnswer(t, true);
  return t;
}
function flingChoice(req) {
  const f = UI.flingTarget;
  if (!f || req.type !== 'target' || req.player !== f.pid || !req.options.includes(f.to)) return null;
  UI.flingTarget = null; return f.to;
}

// ----- events --------------------------------------------------------------------
// tighten the rows until the whole hand fits the tray: two lines of Effect → one line → name and icons only
export function handRowsFit() {
  const el = $('#hand'); if (!el || !el.classList.contains('hand-rows')) return;
  el.classList.remove('t1', 't2');
  requestAnimationFrame(() => {
    if (el.scrollHeight > el.clientHeight + 2) el.classList.add('t1');
    if (el.scrollHeight > el.clientHeight + 2) { el.classList.remove('t1'); el.classList.add('t2'); }
  });
}
window.addEventListener('resize', () => { try { handRowsFit(); } catch (e) {} });
// tap a hand row to read its full Effect text (tap again to fold it)
document.addEventListener('click', ev => {
  const r = ev.target.closest && ev.target.closest('#hand.hand-rows [data-row]');
  if (!r) return;
  const uid = +r.dataset.row; UI.handOpen = UI.handOpen === uid ? null : uid;
  document.querySelectorAll('#hand.hand-rows [data-row]').forEach(x => x.classList.toggle('open', +x.dataset.row === UI.handOpen));
  if (UI.handOpen != null) r.scrollIntoView({ block: 'nearest' });
});
document.addEventListener('click', ev => {
  const w = ev.target.closest && ev.target.closest('.stack-wrap:not(.building)');
  if (w) w.classList.toggle('fan');
});
// choosing a Rink level resets the accommodation switches to that Rink's help
document.addEventListener('change', ev => {
  if (ev.target.classList && ev.target.classList.contains('pwho')) { const r = ev.target.closest('.prow'), n = r.querySelector('.pname'), ai = ev.target.value === 'a'; n.disabled = ai; n.placeholder = ai ? 'the character' : 'Your name'; if (ai) n.value = ''; }
  if (ev.target.name === 'rink' && RINKS[ev.target.value]) {
    const h = RINKS[ev.target.value].help;
    document.querySelectorAll('[data-help]').forEach(b => b.checked = !!h[b.dataset.help]);
    const ck = document.querySelector(`[name=clock][value="${RINKS[ev.target.value].clock}"]`); if (ck) ck.checked = true;
  }
});
document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-act]');
  if (!t || DRAG.justDropped) return;
  const act = t.dataset.act, req = UI.pending, g = UI.game;
  switch (act) {
    case 'cycle': {
      const uid = +t.dataset.uid, cur = UI.sel.get(uid);
      const order = req.fixedCore ? [undefined, 'str', 'enh', 'boo'] : [undefined, 'core', 'str', 'enh', 'boo'];
      let nx = order[(order.indexOf(cur) + 1) % order.length];
      if (nx === 'core') for (const [k, v] of UI.sel) if (v === 'core') UI.sel.set(k, 'str');
      if (nx) UI.sel.set(uid, nx); else UI.sel.delete(uid);
      renderBuild(); break;
    }
    case 'quickplace': {
      const uid = +t.dataset.uid;
      const hasCore = req.fixedCore || [...UI.sel.values()].includes('core');
      placeCard(uid, hasCore ? 'str' : 'core'); break;
    }
    case 'pick': {
      const uid = +t.dataset.uid;
      if (UI.pick.includes(uid)) UI.pick = UI.pick.filter(u => u !== uid);
      else { UI.pick.push(uid); if (UI.pick.length > req.count) UI.pick.shift(); }
      renderBuild(); break;
    }
    case 'pickok': answerCurrent(UI.pick.slice()); break;
    case 'cast': {
      const cr = buildSel(req);
      if (!cr) { flash('Choose a Core card first.'); return; }
      const ans = AI.toAnswer(cr);
      const pool = poolFor(req);
      const v = g.validate(ans, pool, req);
      if (minCobShort(g, ans, req)) { flash(`A Cob needs at least ${g.opts.minCob} cards — add a Strengthen, Enhance or Boost.`); return; }
      if (typeof v === 'string') { flash(v === 'only-boosts' ? 'Blizzard can only take Boosts.' : req.exact ? `Use exactly ${req.exact} cards.` : req.mustAll ? 'Use every card.' : 'That Cob isn\'t valid.'); return; }
      answerCurrent(ans); break;
    }
    case 'suggest': {
      const a = AI.construct(g, req);
      UI.sel = new Map();
      if (a && !a.takeHit) {
        if (!req.fixedCore) UI.sel.set(a.core, 'core');
        for (const s of ['str', 'enh', 'boo']) for (const u of a[s]) UI.sel.set(u, s);
      } else flash('The computer would Take the Hit here.');
      renderBuild(); break;
    }
    case 'clear': UI.sel = new Map(); renderBuild(); break;
    case 'hit': answerCurrent({ takeHit: true }); break;
    case 'target': if (req && req.type === 'target') answerCurrent(+t.dataset.pid); break;
    case 'choose': answerCurrent(req.options[+t.dataset.i].value); break;
    case 'place': answerCurrent(t.dataset.s); break;
    case 'reveal': UI.revealedTo = UI.handoffFor; UI.handoffFor = null; render(); if (req && req.type === 'construct' && !document.body.classList.contains('fit')) $('#tabletop').scrollIntoView({ block: 'start', behavior: 'smooth' }); break;
    case 'again': startGame(rollTable({ ...UI.lastConfig, seed: undefined })); break;
    case 'setup': openSetup(); break;
    case 'newgame': openSetup(); break;
    case 'rules': openRules(); break;
    case 'deck': openDeck(); break;
    case 'close': closeModal(); break;
    case 'copylog': copyLog(); break;
    case 'speed': UI.settings.speed = +t.dataset.ms; renderPlayback(); if (UI.wake && !UI.paused) UI.wake(); break;
    case 'pause': UI.paused = !UI.paused; if (UI.paused) clearTimeout(UI.timer); else if (UI.wake) UI.wake(); renderPlayback(); renderPrompt(); break;
    case 'next': if (UI.cpWait) cpDone(); else if (UI.wake) UI.wake(); break;
    case 'cpok': cpDone(); break;
    case 'imagtab': t.classList.toggle('open'); break;
    case 'stagemenu': document.body.classList.toggle('chron-open'); t.textContent = document.body.classList.contains('chron-open') ? '✕' : '☰'; break;
    case 'addp': addSetupRow(); break;
    case 'delp': t.closest('.prow').remove(); syncSetup(); break;
    case 'start': readSetupAndStart(); break;
    case 'personaok': closeModal(); break;
  }
});
document.addEventListener('keydown', ev => {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[data-act][role=button]')) { ev.preventDefault(); ev.target.click(); }
  if (ev.key === 'Escape') closeModal();
  if (!ev.target.closest('input, select, textarea') && $('#modal').hidden) {
    if (ev.key === 'p' || ev.key === 'P') $('#pauseBtn').click();
    if (UI.cpWait && (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'n' || ev.key === 'N')) { ev.preventDefault(); cpDone(); return; }
    if ((ev.key === 'n' || ev.key === 'N') && UI.wake) UI.wake();
  }
});

export function flash(msg) {
  const f = $('#flash'); f.textContent = msg; f.hidden = false;
  clearTimeout(flash.t); flash.t = setTimeout(() => f.hidden = true, 2600);
}
function copyLog() {
  const g = UI.game;
  const txt = `Cobble Casting playtest · seed ${g.opts.seed} · ${g.players.map(p => p.name + (p.ai ? ' (AI)' : '')).join(', ')} · Card file v2 (5)\n` + g.log.map(l => (l.step ? `[${l.step}] ` : '') + lineText(g, l)).join('\n');
  const done = () => flash('Log copied.');
  try { navigator.clipboard.writeText(txt).then(done, () => fallbackCopy(txt)); } catch (e) { fallbackCopy(txt); }
}
function fallbackCopy(txt) {
  openModal('Game log', `<p class="muted">Select all and copy.</p><textarea id="logtxt" class="logtxt" readonly>${esc(txt)}</textarea>`);
  setTimeout(() => { const t = $('#logtxt'); t.focus(); t.select(); }, 30);
}

