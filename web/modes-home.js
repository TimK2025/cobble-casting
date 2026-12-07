// ── Three modes (Tim, 2026-11-26): Tutorial · Stand-alone game · Campaign ─────────────────────────────
// The page opens on a home screen with the three modes (and Resume game when one is saved). The Tutorial is a
// practice game with Coach Hollis, who stops the table the first time each new moment comes up and explains it.
import { ICONS } from '../cards/index.js';
import { UI, renderPlayback, renderPrompt } from './table.js';
import { $, TOK_LABEL } from './card-face.js';
import { openModal } from './modals.js';
import { CAMP, campLoad, campRefresh } from './campaign.js';
import { resumeEntryHTML } from './resume.js';

export const TUT = { active: false, game: null, seen: new Set(), outcomes: new Set(), logSeen: 0, open: false };
export const TUT_DONE_KEY = 'cc-tutorial-done';
export const tutDone = () => { try { return !!localStorage.getItem(TUT_DONE_KEY); } catch (e) { return false; } };

// a game in progress waits while you look at the menus (home, tutorial intro, setup, Campaign); Close goes back to it
export function holdGame() {
  const g = UI.game; if (!g || g.over || UI.menuHold) return;
  UI.menuHold = { wasPaused: !!UI.paused }; UI.paused = true; clearTimeout(UI.timer);
  try { renderPlayback(); } catch (e) {}
}
export function releaseGame() {
  const h = UI.menuHold; if (!h) return; UI.menuHold = null;
  if (!h.wasPaused) { UI.paused = false; if (UI.wake) UI.wake(); }
  try { renderPlayback(); renderPrompt(); } catch (e) {}
}
// ── the home screen ──
export async function openHome() {
  holdGame();
  const s = await campLoad().then(campRefresh).catch(() => CAMP.save);
  const done = tutDone();
  openModal('Cobble Casting', `<div id="homeScreen" class="home">
    ${resumeEntryHTML(s)}
    <div class="home-modes">
      <button class="home-mode ${done ? '' : 'suggest'}" type="button" data-act="mode-tutorial">
        <b>Tutorial</b><span>Learn to play with Coach Hollis: a few short screens, then a practice game against Brin and Wren where every new moment is explained as it happens.${done ? ' <i>(done — play it again any time)</i>' : ''}</span></button>
      <button class="home-mode" type="button" data-act="mode-standalone">
        <b>Stand-alone game</b><span>One game, your way: choose the players and characters, the deck, the help and the rules. Nothing is recorded.</span></button>
      <button class="home-mode ${done ? 'suggest' : ''}" type="button" data-act="mode-campaign">
        <b>Campaign</b><span>Climb from the club Rinks to the City Rink with your own persona card. Your progress and Reputation are saved.</span></button>
    </div></div>`);
}
// closing a tutorial tip hands back the game it paused (closeModal runs it once the modal is hidden)
export function tutTipResume() {
  if (!(TUT.resume && $('#modal').querySelector('.tut-tip'))) return null;
  const r = TUT.resume; TUT.resume = null; TUT.open = false; return r;
}

// a "back to the modes" button at the top of the Stand-alone setup and the Campaign screen
export function modesBackBtn() { return '<button class="btn ghost small home-back" type="button" data-act="home">← All modes</button>'; }
export function homeSetupBack() {
  const f = document.getElementById('setupForm');
  if (!f) return;
  if (!document.getElementById('homeBack')) { const d = document.createElement('div'); d.id = 'homeBack'; d.innerHTML = modesBackBtn(); f.insertBefore(d, f.firstChild); }
}
export function homeCampaignBack() {
  const body = $('#modal .sheet-body');
  if (body && !body.querySelector('.home-back')) body.insertAdjacentHTML('afterbegin', `<div>${modesBackBtn()}</div>`);
}

// the Cob icon (Tim, 2026-11-27: "the gold-outlined stack would make a great Cob icon")
ICONS.cob = [96, 96]; TOK_LABEL.cob = ['Cob', 'Two or more cards Cobbled together; plays as one'];
