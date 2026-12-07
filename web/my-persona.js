// ── Your own persona: Cato's interview (2026-11-17) ──────────────────────────────────────────────
// Answers → a name, one inert Element (the persona's lean) and one Effect, using hooks the engine already runs.
// Ranking is the draft formula (kit-mark-formula.md): points ≈ value × how often it applies × condition chance, shown ×2.
import { registerPersona } from '../engine/personas.js';
import { DEFS } from '../engine/power.js';
import { PERSONA_FX } from './table.js';
import { $, EL_GLOSS, EL_LABEL, cardHTML, esc, ic } from './card-face.js';
import { openModal } from './modals.js';
import { CAMP, campLoad, campStore, openCampaign } from './campaign.js';
import { hollisFace } from './resume.js';
const CATO_INSTINCTS = [
  { id: 'wall', q: 'Stand firm and stop it cold.' },
  { id: 'strike', q: 'Send it back harder than it came.' },
  { id: 'read', q: 'Read it first, then choose what to keep.' },
  { id: 'build', q: 'Build something bigger than they expect.' },
];
const CATO_EL_ORDER = ['fire', 'water', 'air', 'earth', 'cold', 'light', 'darkness', 'life', 'mind', 'time', 'space', 'force', 'fate'];
function catoPersona(a) {
  const el = a.el, E = EL_LABEL[el] || el, tok = `{{${el}}} ${E}`, steady = a.style === 'steady';
  const P = n => '{{power}}'.repeat(n);
  const T = {
    wall: steady
      ? { hook: 'always', pos: 'block', moment: 'Always · Block', text: '+2 Raw Power.', fx: ['block', `{{plus}}${P(2)}`], eff: { n: 2 }, pts: 2 * 1.2 }
      : { hook: 'always', pos: 'block', moment: 'Always · Block', text: `With ${E}, +6 Raw Power.`, fx: ['block', `With ${tok}, {{plus}}${P(6)}`], eff: { n: 6, with: el }, pts: 6 * 1.2 * 0.3 },
    strike: steady
      ? { hook: 'always', pos: 'pong', moment: 'Always · Puck', text: '+3 Raw Power.', fx: ['pong', `{{plus}}${P(3)}`], eff: { n: 3 }, pts: 3 * 0.8 }
      : { hook: 'always', pos: 'pong', moment: 'Always · Puck', text: `With ${E}, +8 Raw Power.`, fx: ['pong', `With ${tok}, {{plus}}${P(8)}`], eff: { n: 8, with: el }, pts: 8 * 0.8 * 0.3 },
    read: steady
      ? { hook: 'receiving', moment: 'On Receive', text: 'Optional: Discard a card, then Draw.', fx: ['receiving', '{{lead-receive}} On Receive, {{optional}} Optional: {{discard}} Discard a card, then {{draw}} Draw.'], eff: { kind: 'replace', n: 1 }, pts: 1.5 * 1.5 * 1.1 }
      : { hook: 'receiving', moment: 'On Receive', text: `If the Puck has ${E}, Optional: Discard 2 cards, then Draw 2.`, fx: ['receiving', `{{lead-receive}} On Receive, if the Puck has ${tok}, {{optional}} Optional: {{discard}} Discard 2 cards, then {{draw}} Draw 2.`], eff: { kind: 'replace', n: 2, against: el }, pts: 3 * 1.5 * 0.22 * 1.1 },
    build: steady
      ? { hook: 'always', moment: 'Always', text: '+1 Raw Power for each Modifier.', fx: ['continuous', `{{plus}}${P(1)} for each {{modifiers}} Modifier.`], eff: { n: 1, per: 'mod' }, pts: 1.2 * 2 }
      : { hook: 'cobble', moment: 'On Cobble', text: `With ${E}, Strengthen from the deck.`, fx: ['when', `On Cobble, with ${tok}, {{strengthenaction}} Strengthen from {{deck}}.`], eff: { kind: 'place', place: 'str', with: el }, pts: 4 * 1.6 * 0.3 },
  }[a.instinct];
  return { name: a.name || 'You', el, ...T, ranking: Math.max(1, Math.round(T.pts * 2)), answers: a };
}
// make your persona available to the engine and the card renderer
export function campRegisterPersona(p) {
  registerPersona(p ? { name: p.name, hook: p.hook, pos: p.pos, moment: p.moment, text: p.text, eff: p.eff, el: p.el } : null);
  if (p) { PERSONA_FX.me = p.fx; DEFS['persona-me'] = { id: 'persona-me', name: p.name, base: 0, comp: [p.el], fx: [p.fx], type: 'Persona', release: 'Persona', persona: 'me' }; }
  else { delete PERSONA_FX.me; delete DEFS['persona-me']; }
}
function catoStep(a) {
  const steps = [
    () => `<p class="cato-say">“Good. Now I write your card. Tell me who you are.”</p>
      <label class="cato-q">What do they call you at the table?<input id="catoName" class="cato-input" maxlength="24" value="${esc(a.name || (CAMP.save && CAMP.save.name) || '')}"></label>
      <div class="row"><button class="btn primary" data-act="cato" data-k="name">Next</button></div>`,
    () => `<p class="cato-say">“A Puck comes at you, fast. What's your first instinct?”</p>
      <div class="cato-opts">${CATO_INSTINCTS.map(o => `<button class="btn cato-opt" data-act="cato" data-k="instinct" data-v="${o.id}">${esc(o.q)}</button>`).join('')}</div>`,
    () => `<p class="cato-say">“Every slinger leans toward something. Which of these feels like you?”</p>
      <div class="cato-els">${CATO_EL_ORDER.map(el => `<button class="btn cato-el" data-act="cato" data-k="el" data-v="${el}">${ic(el, 'cato-ic')}<b>${esc(EL_LABEL[el] || el)}</b><span>${esc(EL_GLOSS[el] || '')}</span></button>`).join('')}</div>`,
    () => `<p class="cato-say">“Last one. When you win, how does it happen?”</p>
      <div class="cato-opts"><button class="btn cato-opt" data-act="cato" data-k="style" data-v="steady">Steady pressure, every exchange.</button>
      <button class="btn cato-opt" data-act="cato" data-k="style" data-v="swingy">One big moment, when the time is right.</button></div>`,
    () => { const p = catoPersona(a); campRegisterPersona(p);
      return `<p class="cato-say">“There. That's you, for now. Cards change as people do.”</p>
      <div class="cato-card">${cardHTML({ uid: 0, def: DEFS['persona-me'] })}</div>
      <p class="muted small">${esc(p.moment)} — ${esc(p.text)} Your lean is ${esc(EL_LABEL[p.el] || p.el)}: an Element on the persona card, inert unless something engages it. Ranking ${p.ranking} (draft formula; Brin ≈ 2, Wren ≈ 5).</p>
      <div class="row"><button class="btn primary" data-act="cato" data-k="accept">Take this card</button><button class="btn ghost" data-act="cato" data-k="restart">Start over</button></div>`; },
  ];
  const i = a.name == null ? 0 : !a.instinct ? 1 : !a.el ? 2 : !a.style ? 3 : 4;
  return `<div class="cato"><div class="tut-intro-head">${typeof hollisFace === 'function' ? hollisFace(46) : ''}<div><b>Coach Hollis</b><div class="cato-step muted small">Interview · ${Math.min(i + 1, 4)} of 4</div></div></div>${steps[i]()}</div>`;
}
let CATO = null;
async function openInterview() {
  await campLoad();
  CATO = {};
  openModal("Coach Hollis's interview", catoStep(CATO));
}
document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-act]'); if (!t) return;
  const act = t.dataset.act;
  if (act === 'interview') { ev.preventDefault(); openInterview(); return; }
  if (act !== 'cato' || !CATO) return;
  ev.preventDefault();
  const k = t.dataset.k, s = CAMP.save;
  if (k === 'name') { const v = (document.getElementById('catoName') || {}).value || ''; CATO.name = v.trim() || (s && s.name) || 'You'; }
  else if (k === 'restart') { CATO = {}; campRegisterPersona(s && s.myPersona); }
  else if (k === 'accept') {
    const p = catoPersona(CATO);
    s.myPersona = p; s.persona = 'me'; s.touched = Date.now(); if (!s.name || s.name === 'You') s.name = p.name;
    campStore(); CATO = null; openCampaign(); return;
  }
  else CATO[k] = t.dataset.v;
  $('#modal .sheet-body').innerHTML = catoStep(CATO);
});


