// ── The Bank: the table's side (prototype, Tim 2026-12-01/02) ──
// Each seat's Bank and Kit rows, the Arena's Bank in the middle, bank-shot target buttons, the Rules section.
// Called from render, seatHTML, renderHand, constructInfo and openRules; the styles are in web/styles/bank.css.
import { PH, calc, cardsOf, isBlind } from '../engine/power.js';
import { ARENA_SEAT, BANK_KIT, bankCob, bankCode, bankDecode } from '../engine/bank.js';
import { bankCobName } from '../narrate/lines.js';
import { UI, buildSel, cn } from './table.js';
import { $, esc, ic } from './card-face.js';
export function bankRowHTML(p) {
  const g = UI.game, req = UI.pending;
  if (!g || !g.opts.bank || !p.bank || !p.bank.length) return kitRowHTML(p);
  const aim = req && req.type === 'target' && !g.players[req.player].ai;
  const chips = p.bank.map((cob, i) => {
    const code = bankCode(p.id, i), can = aim && req.options.includes(code);
    let pw = ''; try { pw = isBlind(cob) ? '?' : calc(g, cob, null, PH.PVP).power; } catch (e) {}
    const me = !p.ai && g.players.filter(x => !x.ai).length === 1, nm = bankCobName(cob, me ? p.id : -1);
    return can ? `<span class="bchip pickable" data-act="target" data-pid="${code}" role="button" tabindex="0" title="Bank shot: send the Puck at this Banked card">${esc(nm)} <b>${pw}</b></span>`
      : `<span class="bchip${isBlind(cob) ? ' blind' : ''}" title="${isBlind(cob) ? 'Blind: face down, no Power or Effects until revealed' : 'Banked card · Total Power ' + pw}">${!isBlind(cob) || me ? cn(cob.core.def.name, cob.core.def.id) + (isBlind(cob) ? ' (blind)' : '') : 'face-down'}${cardsOf(cob).length > 1 ? ' +' + (cardsOf(cob).length - 1) : ''} <b>${pw}</b></span>`;
  }).join('');
  return `<div class="bankrow">${ic('bank')}<span>Bank</span>${chips}</div>` + kitRowHTML(p);
}
function kitRowHTML(p) { const g = UI.game; if (!g || !g.opts.bank || !p.kit) return ''; const k = BANK_KIT[p.kit]; return `<div class="kitrow${p.kitSpent ? ' spent' : ''}" title="${esc(k[2])}">Kit · ${esc(k[1])}: <b>${esc(k[0])}</b>${p.kitSpent ? ' (spent)' : ''}</div>`; }
// the Arena's Bank in the middle of the table (Bank games with a Bank Arena)
export function renderArenaBank() {
  try {
    const g = UI.game, host = document.getElementById('arena') && document.getElementById('arena').parentElement;
    let el = document.getElementById('arenaBank');
    const list = g && g.opts.bank ? (g.arenaBank || []) : [];
    if (!list.length || !host) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'arenaBank'; host.appendChild(el); if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; }
    const req = UI.pending, aim = req && req.type === 'target' && !g.players[req.player].ai;
    el.innerHTML = `${ic('bank')}<span>Arena Bank${g.opts.bankArena === 'common' ? ' (common)' : ''}</span>` + list.map((cob, i) => {
      const code = bankCode(ARENA_SEAT, i), can = aim && req.options.includes(code); let pw = ''; try { pw = calc(g, cob, null, PH.PVP).power; } catch (e) {}
      return can ? `<span class="bchip pickable" data-act="target" data-pid="${code}" role="button" tabindex="0">${esc(cob.core.def.name)} <b>${pw}</b></span>` : `<span class="bchip">${cn(cob.core.def.name, cob.core.def.id)} <b>${pw}</b></span>`;
    }).join('');
  } catch (e) { console.error('Arena Bank', e); }
}
// while Cobbling, Banked cards available to the Cob sit in the hand tray, marked
export function markBankedInHand() {
  const req = UI.pending;
  if (req && req.type === 'construct' && req.bankCards && req.bankCards.length) {
    const ids = new Set(req.bankCards.map(c => String(c.uid)));
    document.querySelectorAll('#hand [data-uid], #hand [data-row]').forEach(el => { if (ids.has(el.dataset.uid || el.dataset.row)) el.classList.add('banked'); });
    const t = $('#handTitle'); if (t && !/Bank/.test(t.textContent)) t.textContent += ' + your Bank';
  }
}
// the Bank's building rules, added to what the Cob being built would do
export function bankConstructInfo(req, r) {
  if (!req || !req.bankCards || !req.bankCards.length) return r;
  const cr = buildSel(req); if (!cr) return r;
  const bank = new Set(req.bankCards), all = cardsOf(cr), nBank = all.filter(c => bank.has(c)).length;
  let msg = '';
  const pl = UI.game.players[req.player];
  if (bank.has(cr.core) && !req.signet) msg = 'The Core comes from your hand: Banked cards join only as Modifiers.';
  else if (bank.has(cr.core) && nBank && all.length - nBank < 2) msg = 'Signet glove: a Banked Core still needs two cards from your hand.';
  else if (nBank && all.length - nBank < 2) msg = 'Start with two cards from your hand, then add Banked cards.';
  if (msg) { r.warn = (r.warn ? r.warn + ' ' : '') + msg; r.html += `<div class="warn">${msg}</div>`; }
  return r;
}
export function bankTargetBtn(g, code) {
  const cob = bankCob(g, code), { pid } = bankDecode(code);
  let pw = ''; try { pw = calc(g, cob, null, PH.PVP).power; } catch (e) {}
  return `<button class="btn" data-act="target" data-pid="${code}">${ic('bank', 'bank-in')} ${pid === ARENA_SEAT ? "The Arena's" : esc(g.pname(pid)) + "'s"} Banked ${esc(bankCobName(cob, UI.pending ? UI.pending.player : -1))} <span class="muted">Total Power ${pw} · bank shot</span></button>`;
}
// the Rules screen's Bank section (Bank games only)
export function addBankRules() {
  const g = UI.game; if (!g || !g.opts.bank) return;
  const at = document.querySelector('#modal .rules section:nth-of-type(3)');
  const html = `<section><h3>${ic('bank')} The Bank (prototype)</h3>
    <p>A <b>Bank</b> sits in front of each player: individual face-up cards. It lasts the whole game. A card leaving the Bank is <b>Spent</b>.${g.opts.bankCap != null ? ` This game's Bank is <b>capped at ${g.opts.bankCap}</b> cards.` : ' This game\'s Bank is <b>unlimited</b>.'} Deck: ${g.totalCards} cards.</p>
    <p><b>Banking.</b> At the start of the game, and at the end of every Rally (after the Collect, before hands refill), each player with cards in hand may Bank one of them, round the table.</p>
    <p><b>Blind.</b> You may Bank a card face down. A blind card has no Power and no Effects. It is revealed when a bank shot hits it (before the Collide — <b>When Revealed</b> lines fire then) or when you add it to a Cob face up. Added as a Boost it can stay hidden. Every card going to the discard goes face up.</p>
    <p><b>Spending.</b> When you Cobble from your hand — a Puck, a Block or a Replay — the Core and the first two cards come from your hand. After that you may add <b>any number of your Banked cards as Modifiers</b>, in any Placement. They go to the discard with the Cob.</p>
    <div class="mkgrid"><div class="mkrow">${ic('ctx-always-bank')}<b>Bank · Always</b><span>Works while the card sits in a Bank.</span></div><div class="mkrow">${ic('ctx-triggered-bank')}<b>Bank · Triggered</b><span>Watches for its trigger while Banked.</span></div></div>
    <p>A Banked card uses only its Bank lines; once it joins a Cob, only its other lines count. Order: persona → Bank → Cob.</p>
    <p><b>Bank shots.</b> Whenever you direct a Puck (Serve, rollover or Redirect), you may send it at another player's Banked card instead of a player. It goes straight to Collide — no On Receive, draw, Incoming or Immediate:</p>
    <ul><li>Banked card greater: the Puck is Destroyed; the Bank's owner draws and Serves. The Banked card stays.</li>
    <li>Equal, or less but at least half: the Puck is Deflected (as if the owner were the Receiver). The Banked card stays.</li>
    <li>Less than half: the Banked card is Destroyed (Spent) and the Puck is still Deflected.</li></ul>
    <p><b>Bank cards</b> (Basic deck): Healing (Banked: On Rally Start, Draw 1) · Amulet of Protection (Banked: your Blocks +2) · Belt of Giant Strength (Banked: your Pucks +2) · Dragon (Banked: On Receive, may Pull 2 and Bank 1) · Goblin (Play: may Bank a card from hand) · Skeleton (When Destroyed, Banked instead) · Levitation (Immediate: Bank a Modifier from the Puck) · Ogre (+1 for each card in your Bank) · Fireball (Play: may Spend 2 Banked cards as Boosts; a Puck with 2+ Boosts is Unblockable) · Mud Pit (Banked, bank shots only: Destroys a Puck with Fire) · Haunt (Banked, When Revealed by a bank shot: Destroys the Puck — bank it blind).</p>
    <p><b>Bank characters</b>: Mott (On Rally Start, may Bank a card) · Ysolde (your Banked cards +2) · Carrick (when your Puck is Deflected off a Bank, you choose where it goes) · Penn (On Rally Start, with 3+ Banked cards, Draw 1).</p>
    ${g.opts.bankKit ? `<p><b>Bank Kit</b> (stand-in): ${Object.values(BANK_KIT).map(k => `<b>${k[0]}</b> (${k[1]}): ${k[2]}`).join(' · ')}</p>` : ''}
    ${g.opts.bankArena && g.opts.bankArena !== 'none' ? `<p><b>Arena:</b> ${{ reserve: "<b>The Reserve</b> — the Arena keeps 3 cards Banked (topped up from the deck after each Rally). No one may Spend them, but anyone may bank-shoot them. A stopped Puck goes back to its sender, who Serves again; a Deflect is measured from the sender.", common: "<b>Common Bank</b> — as The Reserve, and anyone may add the Arena's Banked cards to a Cob as Modifiers (after two from hand).", run: "<b>Run on the Bank</b> — whoever Takes the Hit Spends their whole Bank." }[g.opts.bankArena]}</p>` : ''}</section>`;
  if (at) at.insertAdjacentHTML('afterend', html); else { const r = document.querySelector('#modal .rules'); if (r) r.insertAdjacentHTML('afterbegin', html); }
}
