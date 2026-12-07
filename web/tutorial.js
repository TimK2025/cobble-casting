// ── the tutorial: intro screens ──
import { tutorialStage } from '../engine/personas.js';
import { DEFS, PH, calc, newCreation } from '../engine/power.js';
import { OUTCOME_LABEL, whyText } from '../narrate/lines.js';
import { UI, stackHTML } from './table.js';
import { $, EL_GLOSS, EL_LABEL, cardHTML, esc, ic } from './card-face.js';
import { closeModal, openModal } from './modals.js';
import { openSetup, startGame } from './setup.js';
import { CAMP, openCampaign } from './campaign.js';
import { RESUME, hollisFace, resumeSave } from './resume.js';
import { TUT, TUT_DONE_KEY, holdGame, modesBackBtn, openHome, releaseGame } from './modes-home.js';
import { tutIconize, tutKnown, tutNewIcons } from './icons-and-words.js';
export const TUT_INTRO = [
  // Tim (2026-11-28): open on what makes the game different, before teaching anything
  ['Cobble Casting', `<div class="tut-hook"><div class="tut-hook-h">Cast anything your cards can describe.</div>
      <div class="tut-hook-sub">Step into the Rink and whatever you cast becomes real.</div>
      <div class="hk" aria-hidden="true">
        <b class="hk-seat hk-sy">You</b><b class="hk-seat hk-sb">Brin</b><b class="hk-seat hk-sw">Wren</b>
        <i class="hk-c hk-pile hk-py1"></i><i class="hk-c hk-pile hk-py2"></i><i class="hk-c hk-pile hk-pb1"></i><i class="hk-c hk-pile hk-pw1"></i><i class="hk-c hk-pile hk-pw2"></i>
        <i class="hk-c hk-b1"></i><i class="hk-c hk-b2"></i><i class="hk-c hk-w1"></i><i class="hk-c hk-wc"></i>
        <i class="hk-c hk-A"></i><i class="hk-c hk-D"></i><i class="hk-c hk-B"></i><i class="hk-c hk-C"></i><i class="hk-c hk-H"></i><i class="hk-c hk-E"></i>
        <div class="hk-ring"></div>
        <div class="hk-pos"><span class="p1">core</span><span class="p2">strengthen</span><span class="p3">enhance</span><span class="p4">boost</span></div>
        <i class="hk-ic hk-puck ix-pong"></i><i class="hk-ic hk-block ix-block"></i><div class="hk-burst"></div>
        <div class="hk-hit">Hit!</div><div class="hk-plus hk-plusy">+1</div><div class="hk-plus hk-plusw">+1</div><div class="hk-win">Wins!</div>
      </div>
      <div class="tut-hook-beats">
        <div>Cobble together two or more cards into a spell.</div>
        <div>Any card can be played in any position: as the core or to strengthen, enhance or boost your spell.</div>
        <div>Fling your spell at the other players, and cast new spells to try to block theirs.</div>
        <div>Whenever a player is hit, everyone else collects a card.</div>
        <div>At the end, the player with the most powerful collection wins!</div></div>
      <div class="tut-hook-end">Every card tells a story, and together they become magic.</div></div>
    <p class="tut-lore">Last week a kid at my rail stopped a Goblin riding a Tidal Wave with three cards nobody else wanted — and sent it straight back at the player who threw it.</p>
    <p>I'm Coach Hollis. Let me show you how to play Cobble Casting.</p>`],
  ['A card', () => tutCardHTML()],   // Tim (2026-11-28): one screen for a single card, the next for a Cob
  ['A Cob', () => tutCobHTML()],
  ['Welcome to the Rink', `<div class="tut-cp" aria-hidden="true">
      <div class="cp-seat cp-l">Server</div><div class="cp-seat cp-r">Receiver</div>
      <div class="cp-ring cp-ringL"></div><div class="cp-ring cp-ringR"></div><div class="cp-ring cp-ringL2"></div>
      <i class="cp-c cp-L1"></i><i class="cp-c cp-L2"></i><i class="cp-c cp-L0"></i>
      <i class="cp-c cp-R1"></i><i class="cp-c cp-R2"></i><i class="cp-c cp-R0"></i>
      <i class="cp-c cp-M1"></i><i class="cp-c cp-M2"></i><i class="cp-c cp-M0"></i>
      <i class="cp-ic cp-puck ix-pong"></i><i class="cp-ic cp-block ix-block"></i><i class="cp-ic cp-puck2 ix-pong"></i><i class="cp-ic cp-block2 ix-block"></i>
      <div class="cp-burst"></div><div class="cp-burst cp-burst2"></div>
      <div class="cp-cap">${['Cobble…', 'Cob → Puck', 'Sent!', 'Cob → Block', 'Collide!', 'Block wins → Puck', 'Sent back!', 'Cob → Block', 'Collide!'].map((t, i) => `<span class="c${i + 1}">${t}</span>`).join('')}</div></div>
    <div class="tut-roles"><span>${ic('cob')}<span class="arr">→</span>sent at a player = a ${ic('pong')}<b>Puck</b></span><span>${ic('cob')}<span class="arr">→</span>Cobbled to stop it = a ${ic('block')}<b>Block</b></span></div>
    <p>Cobble Casting is a fast card sport, and every Cob plays one of two parts. The Cob you send at another player is the <b>Puck</b>. The Cob they Cobble to stop it is the <b>Block</b>.</p>
    <p>When a Puck and a Block meet, they <b>Collide</b>. If the Block wins, it <i>becomes</i> the new Puck and goes back the other way — as in the animation at the top. If nobody stops the Puck, that player Takes the Hit.</p>
    <p>That whole back-and-forth is a <b>Rally</b>. It starts when one player <b>Serves</b> — Cobbles the first Puck and sends it — and it ends the moment someone Takes the Hit. A game is a series of Rallies.</p><p>That's enough to start. One Rally, just you and Brin — and I'll stop the table whenever something new happens.</p>`],
];
// Tim (2026-11-28): a short intro, then a single 1-on-1 Rally (the computer Serves first), then these screens, then a full
// three-player game. The world's lore comes in small doses from Hollis along the way instead of one screen up front.
export const TUT_BETWEEN = [
  ['One Rally done', () => tutStage1HTML()],
  ['The Rally', `<div class="tut-rally" aria-hidden="true"><div class="rr-seat rr-sa" style="left:15%;top:84%"><i></i><b>Pell</b><small></small></div><div class="rr-seat rr-sb" style="left:50%;top:22%"><i></i><b>Brin</b><small></small></div><div class="rr-seat rr-sc" style="left:85%;top:84%"><i></i><b>Wren</b><small></small></div><div class="rr-deck"></div><div class="rr rr-card rr-d1"></div><div class="rr rr-card rr-d2"></div><div class="rr rr-card rr-d3"></div><div class="rr rr-card rr-c1"></div><div class="rr rr-card rr-c2"></div><i class="rr rr-p1 ix-pong"></i><i class="rr rr-b ix-block"></i><i class="rr rr-bp ix-pong"></i><div class="rr rr-card rr-k1"></div><div class="rr rr-card rr-k2"></div><div class="rr-burst rr-x1"></div><div class="rr-burst rr-x2"></div><div class="rr-cap"><span class="k0">1 · Serve: draw a card</span><span class="k1">2 · Cobble a Puck — 2+ cards</span><span class="k2">3 · Send it at a Receiver</span><span class="k3">4 · Receiving: draw 1, Cobble a Block</span><span class="k4">5 · Collide!</span><span class="k5">6 · Block wins → it becomes the Puck</span><span class="k6">7 · Sent on — draw 1… no good Block</span><span class="k7">8 · Take the Hit — the Rally ends</span><span class="k8">9 · The others each Collect a card</span><span class="k9">10 · Who Took the Hit Serves next</span></div></div>
    <p>One player <b>Serves</b>: they draw a card, Cobble a <b>Puck</b> and send it at someone. That player is <b>Receiving</b>: they draw 1, then Cobble a <b>Block</b> or Take the Hit.</p><p>When the Cobs Collide, their Total Powers decide what happens — the Puck can be Destroyed, sent on, bounced away, or get through. The Rally keeps going until somebody Takes the Hit.</p>`],
  ['Winning', `<p>When a Rally ends, everyone who <b>didn't</b> Take the Hit <b>Collects</b> one card from their hand. Collected cards score their Base Power at the end.</p><p>The game ends when someone has Collected one more card than there are players. Highest Collection wins. The player who Took the Hit Serves the next Rally.</p><p><b>Spend carefully.</b> Every Cob costs two or more cards, and Receiving only draws you 1. Run out and you Take the Hit automatically — and whoever Takes the Hit Collects nothing that Rally.</p>`],
  ['The Elements', () => tutElementsHTML()],
];
// the example card and Cob, drawn with the table's own renderers, with numbered markers and a matching key
const TUT_C = (id, u, fd) => ({ uid: 9900 + u, def: DEFS[id], faceDown: !!fd });
function tutKey(rows) { return `<ol class="tut-key">${rows.map(([n, t]) => `<li><span class="tut-n">${n}</span><span>${t}</span></li>`).join('')}</ol>`; }
// the 13 Elements, by their turnings, plus Raw Power and Any Element
const TUT_TURNINGS = [['The hub', ['fate']], ['Cosmic', ['light', 'darkness']], ['Foundational', ['space', 'time', 'force']], ['Alchemical', ['fire', 'air', 'cold', 'water', 'earth']], ['Nature', ['life']], ['Mind', ['mind']]];
// Tim (2026-11-27): the Elements as circles — the nested turnings drawn as rings around Fate. Tap an Element for what it is.
const TUT_RINGS = [   // [turning, Elements in turning order, radius, first angle (deg, 0 = right, clockwise), how it turns]
  ['The hub', ['fate'], 0, 0, 'turns on its own'],
  ['Cosmic', ['light', 'darkness'], 42, 180, 'back and forth'],
  ['Foundational', ['space', 'time', 'force'], 74, -90, 'Space → Time → Force → Space'],
  ['Alchemical', ['fire', 'air', 'cold', 'water', 'earth'], 106, -90, 'Fire → Air → Cold → Water → Earth → Fire'],
  ['Nature', ['life'], 130, -40, 'too rich to split'],
  ['Mind', ['mind'], 152, -140, 'too rich to split'],
];
function tutWheelHTML() {
  const S = 340, C = S / 2, I = 28, rad = d => d * Math.PI / 180, pt = (r, d) => [C + r * Math.cos(rad(d)), C + r * Math.sin(rad(d))];
  const f = n => n.toFixed(1);
  const arc = (r, d0, d1, cls, both) => { const [x0, y0] = pt(r, d0), [x1, y1] = pt(r, d1), large = ((d1 - d0 + 360) % 360) > 180 ? 1 : 0;
    return `<path class="${cls}" d="M${f(x0)} ${f(y0)} A${r} ${r} 0 ${large} 1 ${f(x1)} ${f(y1)}" marker-end="url(#twA)"${both ? ' marker-start="url(#twA0)"' : ''}/>`; };
  let svg = '', icons = '';
  TUT_RINGS.forEach(([name, els, r, a0, how], ri) => {
    if (r) svg += `<circle class="tw-ring" cx="${C}" cy="${C}" r="${r}"/>`;
    const step = 360 / els.length, gap = r ? (I / 2 + 5) / r * 180 / Math.PI : 0;
    els.forEach((el, i) => {
      const d = a0 + i * step, [x, y] = r ? pt(r, d) : [C, C];
      icons += `<button type="button" class="tw-el" data-tw="${el}" data-ring="${esc(name)}" data-how="${esc(how)}" style="left:${f(x / S * 100)}%;top:${f(y / S * 100)}%" aria-label="${esc(EL_LABEL[el] || el)}">${ic(el)}</button>`;
      if (els.length >= 3) svg += arc(r, d + gap, d + step - gap, 'tw-turn');          // a loop: each one turns into the next
    });
    if (els.length === 2) { svg += arc(r, a0 + gap, a0 + 180 - gap, 'tw-turn', true); svg += arc(r, a0 + 180 + gap, a0 + 360 - gap, 'tw-turn', true); }   // back and forth
  });
  // ring names last, on top of the arrows, each on its own ring at the bottom
  TUT_RINGS.forEach(([name, , r]) => { if (r) svg += `<text class="tw-lab" x="${C}" y="${C + r + 3}">${esc(name)}</text>`; });
  // Fate spins in place
  svg += `<path class="tw-turn" d="M${C - 20} ${C - 6} A21 21 0 1 1 ${C - 6} ${C + 20}" marker-end="url(#twA)"/>`;
  return `<div class="tut-wheel" aria-label="The 13 Elements as nested turnings">
      <svg viewBox="0 0 ${S} ${S}" aria-hidden="true"><defs>
        <marker id="twA" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#e8c468"/></marker>
        <marker id="twA0" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#e8c468"/></marker></defs>${svg}</svg>
      ${icons}</div>
    <div class="tw-cap" id="twCap"><span class="muted">Tap an Element to see what it is.</span></div>`;
}
function tutElementsHTML() {
  const row = (k, name, gloss) => `<div class="tut-el">${ic(k)}<b>${esc(name)}</b><span>${esc(gloss)}</span></div>`;
  return `<p>Every card's power comes in <b>13 Elements</b>. They sit on circles around Fate, and each circle's turning drives the next one out.</p>
    ${tutWheelHTML()}
    <div class="tut-turn"><div class="tut-turn-h">Not an Element</div>
      ${row('power', 'Raw Power', 'Adds 1 power but no Element: nothing that cares about Elements sees it.')}
      ${row('anyelement', 'Any Element', 'Counts as every Element at once — it matches every With, Against and Destroys, for better and worse. Adds 1 power.')}</div>`;
}
// tapping an Element on the wheel
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('.tw-el'); if (!b) return;
  const el = b.dataset.tw, cap = document.getElementById('twCap'); if (!cap) return;
  document.querySelectorAll('.tw-el.on').forEach(x => x.classList.remove('on')); b.classList.add('on');
  cap.innerHTML = `<div class="tw-cap-h">${ic(el)}<b>${esc(EL_LABEL[el] || el)}</b><span class="muted small">${esc(b.dataset.ring)}${b.dataset.ring === 'The hub' ? '' : ' circle'} · ${esc(b.dataset.how)}</span></div><div>${esc(EL_GLOSS[el] || '')}</div>`;
});
function tutCardHTML() {
  const c = TUT_C('T1-13', 1);   // Tidal Wave: Water + 2 Raw Power; Puck: +3 Water
  return `<p>Cards are what you build with. Here's one:</p>
    <div class="tut-fig tut-card">${cardHTML(c)}</div>
    ${tutKey([
      [1, '<b>Name.</b>'],
      [2, `<b>Icons</b> — its power. ${ic('water')} is an <b>Element</b> icon (Water); ${ic('power')} is a <b>Raw Power</b> icon. Each counts 1, so this card's <b>Base Power</b> is ${c.def.comp.length}.`],
      [3, `<b>Effect</b> — what the card does in a Cob. The marker on the left says when and where it works: this one is <b>Puck only</b> and adds three more Water icons.`],
    ])}
    <p class="muted small">Element icons also matter to Effects that say <i>With</i>, <i>Against</i> or <i>Destroys</i> an Element.</p>
    <p class="tut-callout"><b>Notice what the card doesn't say:</b> where it goes. There are no special Core cards or Boost cards — <b>every card can be played in every position</b> of a Cob, in a Puck or in a Block. Next: what each position does with it.</p>`;
}
function tutCobHTML() {
  const cr = newCreation(TUT_C('T1-13', 1), 'pong', null);
  cr.str.push(TUT_C('T1-32', 2)); cr.enh.push(TUT_C('T1-10', 3)); cr.boo.push(TUT_C('T1-21', 4, true));
  let res = null; try { res = calc(null, cr, null, PH.PLAY); } catch (e) {}
  return `<p>A <b>Cob</b> is a Core card plus Modifiers, laid out the way they sit on the table. This Puck uses four cards:</p>
    <div class="tut-fig tut-cob">${stackHTML(cr, { res })}</div>
    ${tutKey([
      [1, '<b>Core</b> — the card on top. Its icons and Effects all count.'],
      [2, '<b>Strengthen</b> — tucked under. Adds its icons; its Effects are covered and never count.'],
      [3, '<b>Enhance</b> — tucked below, Effect showing. Adds its Effect (Enhances add no icons). This one adds 3 Raw Power for each Boost.'],
      [4, '<b>Boost</b> — face down. No icons, no Effects — but cards that count Boosts get stronger.'],
      [5, '<b>From Effects</b> — not a card: what the Effects add up to.'],
    ])}
    <div class="tut-callout"><b>Any card, any position.</b> Any card in your hand can be the Core, a Strengthen, an Enhance or a Boost — and the same card gives something different in each:
      <div class="tut-anypos">${[['core', 'Core', 'icons + Effect'], ['str', 'Strengthen', 'icons only'], ['enh', 'Enhance', 'Effect only'], ['boo', 'Boost', 'face down: counts as a Boost']].map(([k, n, d]) => `<div class="ap ap-${k}"><div class="ap-cob"><i class="ap-b"></i><i class="ap-s"></i><i class="ap-e"></i><i class="ap-c"></i></div><b>${n}</b><small>${d}</small></div>`).join('')}</div>
      Any Cob can be a Puck or a Block, too. Some Effects only work in one of those roles, like Tidal Wave's <i>Puck only</i> — the card still plays anywhere; that Effect just waits for its moment.</div>
    <p><b>Total Power ${res ? res.power : ''}</b> = the Core's 3 icons + the Strengthen's 4 + 3 Water from the Core's Effect + 3 from the Enhance (one Boost). <b>Every Cob needs at least 2 cards.</b></p>`;
}
// the world, a little at a time (Tim, 2026-11-28)
const TUT_LORE = {
  meet1: 'In Lusora, magic is a description made real: say what a thing is, with enough power behind it, and for a moment it <i>is</i>. In here, the Rink makes your Cobs real.',
  stage1: 'Casters once channelled that power through rings — until they grew strong enough to shake the turning of the world itself. A treaty outlawed ring-casting. That\'s why we play in Rinks.',
  meet2: 'Magic was sealed into <b>Rinks</b>: round arenas that power it, contain it and hold it to the rules. Inside a Rink anyone can cast — and the wizards became athletes.',
  rally2: 'We\'re <b>Cobblers</b>. We walk in and play whatever we\'re dealt, and the Rink makes it real — a golem\'s footsteps, a cold breeze off a Frost Bolt — and none of it ever leaves the Rink.',
  done: 'Clubs play at the rail, like this one. Houses keep their own Rinks and stables of players. The pros play in the great city Rinks. Every one of them started at a rail.',
};
const tutLore = k => `<p class="tut-lore">${TUT_LORE[k]}</p>`;
// Hollis's line on Meet the players
export function tutMeetLine() {
  return TUT.stage === 1
    ? `<p class="tut-body"><b>Coach Hollis:</b> “One Rally, just you and Brin. Brin Serves, so your first job is to Block. I'll stop the table whenever something new happens.”</p>${tutLore('meet1')}`
    : `<p class="tut-body"><b>Coach Hollis:</b> “Now a full game: three players, first to ${UI.game ? UI.game.opts.collectTarget : 4} Collects ends it. You Serve first. No personas today — finish and I'll write your own persona card.”</p>${tutLore('meet2')}`;
}
// the first screen between the games: what just happened
function tutStage1HTML() {
  const s1 = TUT.s1 || {}, me = s1.me || 'You';
  const what = s1.hitMe ? `You Took the Hit, so the Rally ended and Brin Collected a card.` : s1.hitName ? `${esc(s1.hitName)} Took the Hit, so the Rally ended — and you Collected a card.` : 'The Rally ended when someone Took the Hit.';
  return `<p><b>That's a Rally.</b> ${what} A Rally always ends that way: someone Takes the Hit, and everyone else Collects one card from their hand.</p>
    ${tutLore('stage1')}<p>Next, a full game with three players. Three quick screens first.</p>`;
}
export const TUT_SETS = { intro: () => TUT_INTRO, between: () => TUT_BETWEEN };
function tutIntro(i = 0, set = 'intro') {
  holdGame();
  TUT.pageSet = set;
  const pages = TUT_SETS[set](), [title, h] = pages[i], last = i === pages.length - 1, html = typeof h === 'function' ? h() : h;
  const nav = d => `data-act="tut-intro" data-set="${set}" data-i="${d}"`;
  const go = set === 'intro' ? `<button class="btn primary" type="button" data-act="tut-start" data-stage="1">Play one Rally</button>`
    : `<button class="btn primary" type="button" data-act="tut-start" data-stage="2">Play the full game</button>`;
  openModal(`Tutorial · ${title}`, `<div class="tut"><div class="tut-intro-head">${hollisFace(46)}<div><b>Coach Hollis</b><div class="tut-step muted small">${set === 'intro' ? 'Before we play' : 'Between games'} · ${i + 1} of ${pages.length}</div></div></div>${html}
    <div class="row">${i ? `<button class="btn ghost" type="button" ${nav(i - 1)}>Back</button>` : set === 'intro' ? modesBackBtn() : ''}
    ${last ? go : `<button class="btn primary" type="button" ${nav(i + 1)}>Next</button>`}</div></div>`);
}
function tutStart(stage = 1) {
  closeModal(); $('#modal').hidden = true;
  CAMP.pending = null; CAMP.active = null;
  const me = { name: (CAMP.save && CAMP.save.name && CAMP.save.name !== 'You') ? CAMP.save.name : 'You', ai: false, persona: 'none' };
  const base = { aiLevel: 'easy', deckMode: 'tutorial', boostMode: 'per', rink: 'club', clock: 0, fling: false, monoT1: true, drawRule: 'receive', defl: 'half', tutorial: true };
  // no personas in the tutorial (Tim, 2026-11-27)
  if (stage === 1)   // one Rally, one-on-one; Brin Serves, so your first move is a Block (Tim, 2026-11-28)
    startGame({ ...base, players: [me, { name: 'Brin', ai: true, persona: 'none' }], firstServer: 1, rallyLimit: 1, tutStage: 1 });
  else               // the full game, three players; you Serve first. Tips already seen in the first stage carry over.
    startGame({ ...base, players: [me, { name: 'Brin', ai: true, persona: 'none' }, { name: 'Wren', ai: true, persona: 'none' }], firstServer: 0, tutStage: 2, tutCarry: [...(TUT.carry || [])] });
}
// the tips already shown in this tutorial game are saved with it (by its seed), so Resume doesn't show them again
const TUT_SEEN_KEY = 'cc-tutorial-seen';
function tutSeenFor(g) {
  const seed = g && g.opts ? String(g.opts.seed) : null;
  let saved = null; try { saved = JSON.parse(localStorage.getItem(TUT_SEEN_KEY) || 'null'); } catch (e) {}
  const set = new Set(saved && seed && saved.seed === seed ? saved.seen : []);
  if (typeof RESUME !== 'undefined' && RESUME.replaying && RESUME.tutSeen) RESUME.tutSeen.forEach(id => set.add(id));   // from the saved game (your account)
  const add0 = set.add.bind(set);
  set.add = id => {
    add0(id);
    if (seed) try { localStorage.setItem(TUT_SEEN_KEY, JSON.stringify({ seed, seen: [...set] })); } catch (e) {}
    if (typeof RESUME !== 'undefined' && RESUME.rec && !RESUME.replaying) { RESUME.rec.tutSeen = [...set]; resumeSave(); }   // saved with the game, so it follows you across devices
    return set;
  };
  return set;
}
// mark the game as the tutorial (and not a Campaign match) whenever it starts, including on Resume; called from startGame
export function tutBeforeStart(cfg) {
  TUT.active = !!(cfg && cfg.tutorial);   // set before the game starts, so its opening screens know it's the tutorial
  TUT.stage = TUT.active ? (cfg.tutStage || 2) : 0;   // (a tutorial saved before the two stages existed is the full game)
}
export function tutAfterStart(cfg) {
  TUT.active = !!(cfg && cfg.tutorial); TUT.game = TUT.active ? UI.game : null;
  TUT.seen = tutSeenFor(TUT.active ? UI.game : null); if (TUT.active && cfg.tutCarry) cfg.tutCarry.forEach(id => { if (!TUT.seen.has(id)) TUT.seen.add(id); }); TUT.inIntro = false; TUT.shown = TUT.active ? tutKnown() : new Set(); TUT.outcomes = new Set(); TUT.logSeen = 0; TUT.open = false;
  const cp = document.getElementById('coachPanel'); if (cp) cp.hidden = true; if (TUT.resume) { const r0 = TUT.resume; TUT.resume = null; r0(); }
}

// ── the tutorial: Coach Hollis's tips, each shown once, when the table is waiting on you ──
const TUT_OUTCOME = {
  pongDestroyed: ['A Puck was Destroyed', 'The Block had more Total Power than the Puck. The Puck is Destroyed — and the Block <b>rolls over</b>: it becomes the new Puck, and its owner sends it on. No new cards needed.'],
  redirect: ['A Redirect', 'The Block and the Puck had <b>equal</b> Total Power. The Receiver Redirects it: they send the Puck on to any other player.'],
  deflect: ['A Deflect', 'The Block was weaker, but had <b>at least half</b> the Puck\'s Total Power (rounded up). The Puck is Deflected — it bounces to the player holding the most cards (Collected + hand).'],
  blockDestroyed: ['A Block was Destroyed', 'The Block had <b>less than half</b> the Puck\'s Total Power. The Block is Destroyed and its owner Takes the Hit.'],
  both: ['Both Cobs Destroyed', 'Effects Destroyed both Cobs. Nobody is hit: the Receiver draws a card and Serves a fresh Puck.'],
  unblockable: ['Unblockable', 'An <b>Unblockable</b> Puck passes any Block, unless an Immediate Effect stops it first. The Receiver Takes the Hit.'],
};
function tutTips(g, req) {
  const me = req.player, P = g.players[me];
  return [
    { id: 'serve', when: req.type === 'construct' && req.purpose === 'pong' && req.fromHand,
      title: 'Your Serve', html: `<p>Build a <b>Puck</b>. Tap a card for the <b>Core</b>, then add at least one more card as a Modifier:</p><ul>
        <li><b>Strengthen</b> — tucked under the Core: adds its icons, but its Effects are covered and don't count.</li>
        <li><b>Enhance</b> — adds its Effect to the Cob (Enhances have no icons of their own).</li>
        <li><b>Boost</b> — face down: no icons or Effects, but some cards get stronger for each Boost.</li></ul>
        <p>Total Power shows as you build. A big Puck is hard to stop — but every card you use leaves your hand, and you'll need cards to Block later.</p>` },
    { id: 'fx2', when: g.opts.deckMode === 'tutorial' && P.hand.some(c => tutorialStage(c.def) === 2),
      title: 'Cards with Effects', html: `<p>New cards are reaching your hand: these have an <b>Effect</b> — text on the card's lower half.</p>
        <p>The marker at the left of an Effect says <b>when and where</b> it works: some work only in the <b>Puck</b>, some only in the <b>Block</b>, some always. The ones arriving now just add power — more icons, or more for each Boost, or more <i>With</i> or <i>Against</i> an Element.</p>
        <p class="muted small">Remember: a Strengthen's Effects are covered and don't count. Put a card in the Core or as an Enhance to use its Effect.</p>` },
    { id: 'fx3', when: g.opts.deckMode === 'tutorial' && P.hand.some(c => tutorialStage(c.def) === 3),
      title: 'Collide Effects', html: `<p>Now <b>Collide</b> Effects: they happen at the moment the Puck and Block meet, before Total Power is compared.</p>
        <p><i>Destroys Fire</i> Destroys the other Cob if it has any Fire. <i>Destroys the Collider</i> Destroys whatever it meets. A Cob Destroyed this way doesn't get to compare power at all — so a small Cob can beat a big one.</p>` },
    { id: 'fx4', when: g.opts.deckMode === 'tutorial' && P.hand.some(c => tutorialStage(c.def) === 4),
      title: 'Abilities', html: `<p>The last kind: cards that change the flow of play.</p><ul>
        <li><b>Unblockable</b> — the Puck passes any Block.</li>
        <li><b>Immediate</b> (on a Block) — happens first: <i>Redirect</i> or <i>Deflect</i> the Puck, or Destroy it, before anything else.</li>
        <li><b>From the deck</b> — when played, Boost, Strengthen or Replace with cards from the deck.</li>
        <li><b>Incoming</b> (on a Puck) — happens to the Receiver's side as the Puck arrives.</li></ul>` },
    { id: 'target', when: req.type === 'target',
      title: 'Pick a Receiver', html: `<p>Choose who your Puck goes to. Someone with few cards in hand has fewer ways to Block — and anyone with no cards at all just Takes the Hit.</p>` },
    { id: 'block', when: req.type === 'construct' && req.purpose === 'block',
      title: 'A Puck is coming at you', html: `<p>You drew 1 as it arrived. Now Cobble a <b>Block</b> (2 or more cards) or <b>Take the Hit</b>. When the Cobs Collide, compare Total Power:</p><ul>
        <li><b>Block more</b> — the Puck is Destroyed and your Block becomes the new Puck. You send it on.</li>
        <li><b>Equal</b> — you Redirect the Puck to anyone you like.</li>
        <li><b>At least half</b> the Puck's power — it's Deflected to the player holding the most cards.</li>
        <li><b>Less</b> — your Block is Destroyed and you Take the Hit.</li></ul>
        <p>The Forecast tells you the result before you commit. Taking the Hit on purpose keeps your cards — sometimes that's the right call.</p>` },
    { id: 'collect', when: req.type === 'cards' && req.purpose === 'collect',
      title: 'Collect a card', html: `<p>The Rally is over. Everyone who didn't Take the Hit Collects one card from their hand: it's set aside, and at the end it scores its <b>Base Power</b> (the number on the card).</p>
        <p>A big card scores more — but it was also your best Cob. You'll draw back up to ${g.opts.startHand} before the next Rally.</p>` },
    { id: 'persona', when: !!P.persona && req.type === 'choose' && /^optional/.test(req.purpose || ''),
      title: 'A persona ability', html: `<p>Your persona card can offer you a choice at moments like this. It never gets used up.</p>` },
    { id: 'rally2', when: g.rallyNo >= 2 && req.type === 'construct',
      title: 'A new Rally', html: `<p>Each Rally starts with a look at your hand. The player who Took the Hit Serves next and draws an extra card. Collected so far: ${g.players.map(q => `${esc(q.name)} ${q.coll.length}`).join(' · ')} — first to ${g.opts.collectTarget} ends the game.</p>${tutLore('rally2')}` },
  ];
}
// called by the game loop at every pause: when a result is announced for the first time, hold the table there
// (both Cobs still in place) and explain it; play resumes when you tap Got it
export function tutPause(req) {
  const g = UI.game;
  if (!TUT.active || g !== TUT.game || (typeof RESUME !== 'undefined' && RESUME.replaying)) return null;
  if (!(req.label === 'note' && req.kind === 'outcome')) return null;
  const last = g.log[g.log.length - 1], a = last && last.anim;
  if (!a || a.t !== 'outcome' || !TUT_OUTCOME[a.o] || TUT.seen.has('o:' + a.o)) return null;
  TUT.seen.add('o:' + a.o);
  const who = g.pname(a.R), mine = !g.players[a.R].ai;
  const [title, text] = TUT_OUTCOME[a.o];
  // the engine gives each result a reason: "5 vs 8" when Total Power decided it, otherwise the Effect or event that caused it
  const w = last.ev.why, why = whyText(w), byPower = !!w && w.bp != null, byEffect = why && !byPower && a.o !== 'unblockable' && a.o !== 'both';
  let head = title, body = text;
  if (byEffect && TUT_EFFECT[a.o]) { [head, body] = TUT_EFFECT[a.o]; body = body.replace('{why}', esc(why)); }
  else if (byEffect) body = `This time it was caused by <b>${esc(why)}</b>, not by comparing Total Power. ` + text;
  if (byPower) body = `Block ${w.bp} against Puck ${w.pp}. ` + body;
  return new Promise(res => { TUT.resume = res; coachPanel(head,
    `<p class="muted small">${esc(OUTCOME_LABEL[last.ev.o] + '.')} ${mine ? 'You were Receiving.' : `${esc(who)} was Receiving.`}</p><p>${body}</p>`); });
}
// results caused by a card's Effect when the Cobs Collide, not by comparing Total Power
const TUT_EFFECT = {
  pongDestroyed: ['An Effect Destroyed the Puck', 'This wasn\'t Total Power: an <b>Effect</b> Destroyed the Puck when the Cobs Collided (a <i>Destroys</i> line on the Block, for example). The Block survives and <b>rolls over</b> — it becomes the new Puck, and its owner sends it on.'],
  redirect: ['An Effect Redirected the Puck', 'This wasn\'t Total Power: <b>{why}</b> Redirected the Puck. The Receiver sends it on to any other player — no Block needed to win the exchange.'],
  deflect: ['An Effect Deflected the Puck', 'This wasn\'t Total Power: <b>{why}</b> Deflected the Puck. It bounces to the player holding the most cards (Collected + hand).'],
  blockDestroyed: ['An Effect Destroyed the Block', 'This wasn\'t Total Power: an <b>Effect</b> Destroyed the Block when the Cobs Collided (a <i>Destroys</i> line on the Puck, for example). With no Block left, the Receiver Takes the Hit.'],
};
// the coach panel: docked at the bottom with no dimming, so the table above stays in view while Hollis explains
function coachPanel(title, html) {
  TUT.open = true;
  try { html += tutNewIcons([...TUT.seen].pop()); } catch (e) {}
  let el = document.getElementById('coachPanel');
  if (!el) { el = document.createElement('div'); el.id = 'coachPanel'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
  el.innerHTML = `<div class="coach-h">${hollisFace(38)}<span><b>Coach Hollis</b> · ${esc(title)}</span></div><div class="tut">${html}</div><div class="row"><button class="btn primary" type="button" data-act="tut-ok">Got it</button></div>`;
  el.hidden = false;
  try { tutIconize(el.querySelector('.tut'), undefined, true); } catch (e) {}
  const ar = document.getElementById('arena'); if (ar && ar.scrollIntoView) ar.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
export function tutCheck() {
  const g = UI.game;
  if (!TUT.active || g !== TUT.game || TUT.open || (typeof RESUME !== 'undefined' && RESUME.replaying)) return;
  for (; TUT.logSeen < g.log.length; TUT.logSeen++) { const a = g.log[TUT.logSeen].anim; if (a && a.t === 'outcome' && TUT_OUTCOME[a.o]) TUT.outcomes.add(a.o); }
  const req = UI.pending;
  if (!req || UI.busy || g.players[req.player].ai || !$('#modal').hidden || g.over) return;
  // first, explain a kind of result the table has just seen for the first time
  const o = [...TUT.outcomes].find(k => !TUT.seen.has('o:' + k));
  if (o) { TUT.seen.add('o:' + o); return tutShow(TUT_OUTCOME[o][0], `<p>${TUT_OUTCOME[o][1]}</p>`); }   // (a result missed at its moment, e.g. after Resume)
  const tip = tutTips(g, req).find(t => t.when && !TUT.seen.has(t.id));
  if (tip) { TUT.seen.add(tip.id); tutShow(tip.title, tip.html); }
}
function tutShow(title, html) {
  TUT.open = true;
  openModal(`Coach Hollis · ${title}`, `<div class="tut tut-tip"><div class="tut-coach">${hollisFace(64)}<div class="tut-body">${html}</div></div><div class="row"><button class="btn primary" type="button" data-act="tut-ok">Got it</button></div></div>`);
}

// the end of the practice game (called from overHTML)
export function tutOverHTML(base) {
  if (!TUT.active || UI.game !== TUT.game) return base;
  const g = UI.game;
  if (TUT.stage === 1) {   // one Rally done: on to the screens between the games
    const hit = g.players.find(p => !p.coll.length);
    TUT.s1 = { hitMe: hit ? !hit.ai : false, hitName: hit ? hit.name : null };
    TUT.carry = [...TUT.seen];
    return `<div class="over"><div class="tut-done tut-coach">${hollisFace(56)}<p class="tut-body"><b>Coach Hollis:</b> “That's one Rally. ${TUT.s1.hitMe ? 'You Took the Hit this time — it happens.' : 'Brin Took the Hit — nicely done.'} Come here a minute.”</p></div>
      <div class="row"><button class="btn primary" type="button" data-act="tut-intro" data-set="between" data-i="0">Next</button><button class="btn ghost" data-act="home">All modes</button></div></div>`;
  }
  try { localStorage.setItem(TUT_DONE_KEY, String(Date.now())); } catch (e) {}
  return base.replace(/<div class="row">[\s\S]*<\/div><\/div>$/, `<div class="tut-done tut-coach">${hollisFace(56)}<div><p class="tut-body"><b>Coach Hollis:</b> “That's the game. You know enough to play anyone — the rest you learn at the rail. Now sit down a minute: before you play for real, I write your persona card.”</p>${tutLore('done')}</div></div>
    <div class="row"><button class="btn primary" data-act="interview">Sit for the interview</button><button class="btn" data-act="mode-campaign">Start the Campaign</button><button class="btn" data-act="mode-standalone">Stand-alone game</button><button class="btn ghost" data-act="mode-tutorial">Tutorial again</button><button class="btn ghost" data-act="home">All modes</button></div></div>`);
}

document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-act]'); if (!t) return;
  const act = t.dataset.act;
  // the Close button can't dismiss the home screen onto an empty table (Resume and the modes still close it)
  if (act === 'close' && !UI.game && $('#modal').querySelector('#homeScreen')) { ev.preventDefault(); ev.stopPropagation(); return; }
  if (act === 'close' && UI.menuHold) setTimeout(releaseGame, 0);   // back to the game you were playing
  if (act === 'home' || act === 'newgame') { ev.preventDefault(); ev.stopPropagation(); openHome(); }
  else if (act === 'mode-tutorial') { ev.preventDefault(); tutIntro(0); }
  else if (act === 'mode-standalone') { ev.preventDefault(); openSetup(); }
  else if (act === 'mode-campaign') { ev.preventDefault(); openCampaign(CAMP.active); }
  else if (act === 'tut-intro') { ev.preventDefault(); tutIntro(+t.dataset.i, t.dataset.set || 'intro'); }
  else if (act === 'tut-start') { ev.preventDefault(); tutStart(+(t.dataset.stage || 1)); }
  else if (act === 'tut-ok') { ev.preventDefault(); TUT.open = false; const cp = document.getElementById('coachPanel'); if (cp && !cp.hidden) cp.hidden = true; else $('#modal').hidden = true; const r = TUT.resume; TUT.resume = null; if (r) r(); setTimeout(() => { try { tutCheck(); } catch (e) {} }, 50); }
}, true);

