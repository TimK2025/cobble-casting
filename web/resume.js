// ── Mid-game saving (2026-11-19) ─────────────────────────────────────────────────────────────────
// The engine is deterministic: a game is its setup, its seed and the decisions made at the table. So the save is
// {setup, seed, your decisions}; resuming starts the same game and replays those decisions instantly.
const RESUME = { rec: null, replaying: false, timer: null };
function resumeRecordStart(cfg) {
  if (RESUME.replaying) return;
  RESUME.rec = { cfg: JSON.parse(JSON.stringify(cfg)), seed: UI.game.opts.seed, answers: [], campaign: CAMP.active || null, at: Date.now() };
  resumeSave();
}
function resumeSave(now) {
  const s = CAMP.save, r = RESUME.rec;
  if (!s || !r || RESUME.replaying) return;
  clearTimeout(RESUME.timer);
  const write = () => {
    const g = UI.game;
    s.inProgress = { ...r, at: Date.now(), rally: g ? g.rallyNo : 0, scores: g ? g.players.map(p => p.coll.length) : [] };
    campStore();
  };
  if (now) write(); else RESUME.timer = setTimeout(write, 1200);   // one write at a time, not on every tap
}
function resumeClear() {
  RESUME.rec = null; clearTimeout(RESUME.timer);
  if (CAMP.save) { CAMP.save.ipCleared = Date.now(); delete CAMP.save.inProgress; campStore(); }
}
// record every decision you make (and a Puck flung at a player)
const resumeAnswer0 = answerCurrent;
answerCurrent = function (a) {
  if (UI.pending && RESUME.rec && !RESUME.replaying && !UI.game.players[UI.pending.player].ai) { RESUME.rec.answers.push(JSON.parse(JSON.stringify(a))); resumeSave(); }
  return resumeAnswer0(a);
};
const resumeFlung0 = flungTarget;
flungTarget = function (req) {
  const t = resumeFlung0(req);
  if (t != null && RESUME.rec && !RESUME.replaying) { RESUME.rec.answers.push(t); resumeSave(); }
  return t;
};
// no intros, hand reviews or pauses while replaying
const resumeCP0 = checkpoint, resumeHR0 = handReview, resumePI0 = personaIntro;
checkpoint = function (...a) { return RESUME.replaying ? Promise.resolve() : resumeCP0(...a); };
handReview = function (...a) { return RESUME.replaying ? Promise.resolve() : resumeHR0(...a); };
personaIntro = function () { return RESUME.replaying ? Promise.resolve() : resumePI0(); };
// start recording each new game; forget the save when the game ends
const resumeStart0 = startGame;
startGame = function (cfg) { resumeStart0(cfg); if (!RESUME.replaying) resumeRecordStart(cfg); };
const resumeFollow0 = follow;
follow = function () { resumeFollow0(); if (UI.game && UI.game.over && RESUME.rec && !RESUME.replaying) resumeClear(); };
async function resumeGame() {
  await campLoad(); const s = await campRefresh(), ip = s && s.inProgress;
  if (!ip) { flash('There is no saved game.'); return; }
  closeModal();
  RESUME.tutSeen = ip.tutSeen || null;   // the tutorial's tips already shown, carried with the saved game
  RESUME.replaying = true;
  CAMP.pending = ip.campaign || null;
  if (ip.campaign) campRegisterPersona(s.myPersona);
  let speed = UI.settings.speed;
  try {
    UI.settings.speed = 0;
    startGame({ ...ip.cfg, seed: ip.seed });
    speed = UI.settings.speed; UI.settings.speed = 0;   // the Rink sets its own speed when a game starts; replay instantly, then restore it
    RESUME.rec = { cfg: ip.cfg, seed: ip.seed, answers: [], campaign: ip.campaign, at: ip.at, tutSeen: ip.tutSeen || [] };
    const queue = ip.answers.slice(), until = Date.now() + 30000;
    while (queue.length && Date.now() < until) {
      await new Promise(r => setTimeout(r, 0));
      if (UI.game.over) break;
      if (UI.pending && !UI.busy && !UI.game.players[UI.pending.player].ai) { const a = queue.shift(); RESUME.rec.answers.push(a); resumeAnswer0(a); }
    }
    if (queue.length) console.warn('Resume: replay stopped early', queue.length);
  } catch (e) { console.error('Resume failed', e); }
  UI.settings.speed = speed;
  RESUME.replaying = false;
  render();
  flash('Game resumed where you left off.');
  resumeSave(true);
}
function resumeLabel(ip) {
  const r = ip.campaign && CAMP_RINKS.find(x => x.id === ip.campaign);
  const when = new Date(ip.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return `${r ? esc(r.name) : ip.cfg && ip.cfg.tutorial ? 'Tutorial' : 'Stand-alone game'} · Rally ${ip.rally || 1} · saved ${esc(when)}`;
}
function resumeEntryHTML(s) {
  return s && s.inProgress ? `<div class="resume-entry"><button class="btn primary" type="button" data-act="resume">Resume game</button><span class="muted small">${resumeLabel(s.inProgress)}</span></div>` : '';
}
document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-act="resume"]'); if (!t) return;
  ev.preventDefault(); resumeGame();
});
// show "Resume game" on the New game screen and at the top of the Campaign screen
function resumeRefreshSetup() {
  const f = document.getElementById('setupForm'), s = CAMP.save;
  if (!f) return;
  const old = document.getElementById('resumeEntry'); if (old) old.remove();
  if (!(s && s.inProgress)) return;
  const d = document.createElement('div'); d.id = 'resumeEntry'; d.innerHTML = resumeEntryHTML(s);
  f.insertBefore(d, f.firstChild);
}
const resumeOpenSetup0 = openSetup;
openSetup = function () { resumeOpenSetup0(); resumeRefreshSetup(); campLoad().then(campRefresh).then(resumeRefreshSetup); };
const resumeOpenCampaign0 = openCampaign;
openCampaign = async function (focus) {
  await resumeOpenCampaign0(focus);
  const body = document.querySelector('#modal .sheet-body .camp');
  if (body && CAMP.save && CAMP.save.inProgress) body.insertAdjacentHTML('afterbegin', resumeEntryHTML(CAMP.save));
};

// Coach Hollis's portrait (Tim, 2026-11-26: give Hollis a face). An original drawing: the Saltmarket Club's coach —
// weathered, grey-cropped hair, a pencil behind one ear (Hollis writes newcomers' persona cards), a coach's whistle on a cord.
const HOLLIS_SVG = `<svg class="hollis-face" viewBox="0 0 120 120" role="img" aria-label="Coach Hollis">
  <defs>
    <radialGradient id="hfBg" cx="50%" cy="40%" r="65%"><stop offset="0" stop-color="#3b5b63"/><stop offset="1" stop-color="#1c2b33"/></radialGradient>
    <linearGradient id="hfSkin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b07a52"/><stop offset="1" stop-color="#946243"/></linearGradient>
    <linearGradient id="hfCoat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f3f6b"/><stop offset="1" stop-color="#1d2847"/></linearGradient>
    <clipPath id="hfClip"><circle cx="60" cy="60" r="57"/></clipPath>
  </defs>
  <circle cx="60" cy="60" r="58" fill="url(#hfBg)"/>
  <g clip-path="url(#hfClip)">
    <!-- coat and collar -->
    <path d="M14 120 C16 96 30 86 46 82 L74 82 C90 86 104 96 106 120 Z" fill="url(#hfCoat)"/>
    <path d="M46 82 L60 100 L74 82 L70 80 L60 92 L50 80 Z" fill="#e8d9b4"/>
    <path d="M44 82 L54 104 L60 100 L46 82 Z M76 82 L66 104 L60 100 L74 82 Z" fill="#c9a24a"/>
    <!-- neck -->
    <path d="M51 70 L69 70 L70 84 C66 88 54 88 50 84 Z" fill="#8f5d3f"/>
    <!-- whistle cord and whistle -->
    <path d="M50 84 C52 94 56 100 60 104 C64 100 68 94 70 84" fill="none" stroke="#b33a2e" stroke-width="1.6"/>
    <rect x="56.5" y="103" width="7" height="9" rx="2.5" fill="#d9dde3" stroke="#8b929c" stroke-width=".8"/>
    <!-- pencil tucked behind the right ear: drawn first, so the head and ear cover its near end -->
    <g transform="rotate(-62 80 50)"><rect x="70" y="48.4" width="25" height="3.8" rx="1" fill="#e0b437"/><rect x="70" y="48.4" width="25" height="1.2" fill="#f0cc5a"/><path d="M95 48.4 L99.5 50.3 L95 52.2 Z" fill="#e9cfa4"/><path d="M98.3 49.8 L99.5 50.3 L98.3 50.8 Z" fill="#333"/></g>
    <!-- ears -->
    <ellipse cx="38.5" cy="56" rx="4.2" ry="6.5" fill="#a06d49"/>
    <ellipse cx="81.5" cy="56" rx="4.2" ry="6.5" fill="#a06d49"/>
    <!-- head -->
    <path d="M40 48 C40 33 49 25 60 25 C71 25 80 33 80 48 L80 58 C80 71 71 79 60 79 C49 79 40 71 40 58 Z" fill="url(#hfSkin)"/>
    <!-- cropped grey hair -->
    <path d="M38.5 50 C37 34 47 22 60 22 C73 22 83 33 81.5 50 C80 43 77 38 73 35 C67 37 56 37 49 33 C44 37 41 42 38.5 50 Z" fill="#9aa0a6"/>
    <path d="M48 31 C54 28.5 62 28.5 68 30.5 M43 37 C45.5 34 48.5 32.5 51 32.5" stroke="#b9bec3" stroke-width="1" opacity=".55" fill="none" stroke-linecap="round"/>
    <!-- brows, eyes, crow's feet -->
    <path d="M45 46.5 C48 44 52 44 54.5 45.5" stroke="#6f747a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M65.5 45.5 C68 44 72 44 75 46.5" stroke="#6f747a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <ellipse cx="50" cy="52.5" rx="2.6" ry="2.2" fill="#24190f"/><circle cx="50.8" cy="51.8" r=".7" fill="#fff" opacity=".8"/>
    <ellipse cx="70" cy="52.5" rx="2.6" ry="2.2" fill="#24190f"/><circle cx="70.8" cy="51.8" r=".7" fill="#fff" opacity=".8"/>
    <path d="M42.5 52 L44.5 53 M42.5 55 L44.6 54.6 M77.5 52 L75.5 53 M77.5 55 L75.4 54.6" stroke="#7a4f35" stroke-width=".9" stroke-linecap="round"/>
    <!-- nose, a small scar, the half-smile -->
    <path d="M60 54 C59 59 57.5 62 58.5 63.5 C59.5 64.5 61.5 64.3 62.5 63.3" fill="none" stroke="#7a4f35" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M73 60 L76 63.5" stroke="#c99a7a" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M53 69 C56 71.5 62 71.8 67.5 68" fill="none" stroke="#5e3a26" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M51 61.5 C53 63.5 54 66 53.5 68 M69 61.5 C67 63.5 66 66 66.5 68" fill="none" stroke="#86573b" stroke-width=".9" opacity=".7" stroke-linecap="round"/>
  </g>
  <circle cx="60" cy="60" r="58" fill="none" stroke="#c9a24a" stroke-width="3"/>
</svg>`;
// each copy needs its own ids, or several portraits on one page would share (and lose) their gradients
let hollisN = 0;
function hollisFace(size = 56, cls = '') {
  const n = ++hollisN;
  return `<span class="hollis ${cls}" style="--hs:${size}px">${HOLLIS_SVG.replace(/hf(Bg|Skin|Coat|Clip)/g, `hf$1${n}`)}</span>`;
}

