// ── Three modes (Tim, 2026-11-26): Tutorial · Stand-alone game · Campaign ─────────────────────────────
// The page opens on a home screen with the three modes (and Resume game when one is saved). The Tutorial is a
// practice game with Coach Hollis, who stops the table the first time each new moment comes up and explains it.

const TUT = { active: false, game: null, seen: new Set(), outcomes: new Set(), logSeen: 0, open: false };
const TUT_DONE_KEY = 'cc-tutorial-done';
const tutDone = () => { try { return !!localStorage.getItem(TUT_DONE_KEY); } catch (e) { return false; } };

// a game in progress waits while you look at the menus (home, tutorial intro, setup, Campaign); Close goes back to it
function holdGame() {
  const g = UI.game; if (!g || g.over || UI.menuHold) return;
  UI.menuHold = { wasPaused: !!UI.paused }; UI.paused = true; clearTimeout(UI.timer);
  try { renderPlayback(); } catch (e) {}
}
function releaseGame() {
  const h = UI.menuHold; if (!h) return; UI.menuHold = null;
  if (!h.wasPaused) { UI.paused = false; if (UI.wake) UI.wake(); }
  try { renderPlayback(); renderPrompt(); } catch (e) {}
}
// ── the home screen ──
async function openHome() {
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
// a modal with the home screen open can't be dismissed into an empty table
const modesClose0 = closeModal;
closeModal = function () {
  if (TUT.resume && $('#modal').querySelector('.tut-tip')) { const r = TUT.resume; TUT.resume = null; TUT.open = false; modesClose0(); r(); return; }
  return modesClose0();
};

// a "back to the modes" button at the top of the Stand-alone setup and the Campaign screen
function modesBackBtn() { return '<button class="btn ghost small home-back" type="button" data-act="home">← All modes</button>'; }
const modesOpenSetup0 = openSetup;
openSetup = function () {
  holdGame();
  modesOpenSetup0();
  const f = document.getElementById('setupForm');
  if (!f) return;
  const ce = document.getElementById('campEntry'); if (ce) ce.remove();   // the Campaign has its own place on the home screen now
  if (!document.getElementById('homeBack')) { const d = document.createElement('div'); d.id = 'homeBack'; d.innerHTML = modesBackBtn(); f.insertBefore(d, f.firstChild); }
};
const modesOpenCampaign0 = openCampaign;
openCampaign = async function (...a) {
  holdGame();
  const r = await modesOpenCampaign0(...a);
  const body = $('#modal .sheet-body');
  if (body && !body.querySelector('.home-back')) body.insertAdjacentHTML('afterbegin', `<div>${modesBackBtn()}</div>`);
  return r;
};

// the Cob icon (Tim, 2026-11-27: "the gold-outlined stack would make a great Cob icon")
ICONS.cob = [96, 96]; TOK_LABEL.cob = ['Cob', 'Two or more cards Cobbled together; plays as one'];
