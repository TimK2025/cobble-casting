// ----- persona cards (stage 1) ---------------------------------------------
// A persona sits face up in front of its player for the whole game. Its hooks fire only at that player's choice moments.
// Tutorial deck stages, simplest first: 1 the practice cards (the practice set) · 2 power Effects · 3 Collide Effects · 4 abilities
import { CARD_DATA } from '../cards/index.js';
export function tutorialStage(d) {
  if (d.tutorial) return 1;
  if (!d.fx || !d.fx.length) return 0;   // the Training deck's plain cards (4 icons each) aren't in the tutorial
  const kinds = d.fx.map(f => f[0]), text = d.fx.map(f => f[1]).join(' ');
  if (/unblockable/i.test(text)) return 4;
  if (kinds.some(k => /^(play|immediate|incoming)/.test(k))) return 4;
  if (kinds.some(k => /collide/.test(k))) return 3;
  return 2;
}
export function tutorialStages() {
  const t = CARD_DATA.filter(d => d.training || d.tutorial), by = [[], [], [], []];
  for (const d of t) { const k = tutorialStage(d); if (k) by[k - 1].push(d); }
  return by;
}
// Characters of the playable game (2026-11-26, Tim: each persona ability is locked to its character, and the game's
// characters are not the Cobble Casters story cast). One character per Element; each owns one ability, built from the
// same kits as your own persona card (Campaign interview). All are 'custom' personas, run by the generic code below.
function personaKit(kind, el) {
  const E = el ? el.charAt(0).toUpperCase() + el.slice(1) : '', tok = `{{${el}}} ${E}`, P = n => '{{power}}'.repeat(n);
  return {
    boostPuck:  { hook: 'cobble', pos: 'pong', moment: 'On Cobble · Puck', text: `With ${E}, Place a Boost from the deck.`, fx: ['when-puck', `On Cobble, with ${tok}, {{place}} Place a Boost from {{deck}}.`], eff: { kind: 'place', place: 'boo', with: el } },
    block1:     { hook: 'always', pos: 'block', moment: 'Always · Block', text: '+1 Raw Power.', fx: ['block', `{{plus}}${P(1)}`], eff: { n: 1 } },
    block2:     { hook: 'always', pos: 'block', moment: 'Always · Block', text: '+2 Raw Power.', fx: ['block', `{{plus}}${P(2)}`], eff: { n: 2 } },
    blockWith:  { hook: 'always', pos: 'block', moment: 'Always · Block', text: `With ${E}, +6 Raw Power.`, fx: ['block', `With ${tok}, {{plus}}${P(6)}`], eff: { n: 6, with: el } },
    blockEl:    { hook: 'always', pos: 'block', moment: 'Always · Block', text: `+2 ${E}.`, fx: ['block', `{{plus}}{{${el}}}{{${el}}} ${E}`], eff: { n: 2, el } },
    puck2:      { hook: 'always', pos: 'pong', moment: 'Always · Puck', text: '+2 Raw Power.', fx: ['pong', `{{plus}}${P(2)}`], eff: { n: 2 } },
    puck3:      { hook: 'always', pos: 'pong', moment: 'Always · Puck', text: '+3 Raw Power.', fx: ['pong', `{{plus}}${P(3)}`], eff: { n: 3 } },
    puckWith:   { hook: 'always', pos: 'pong', moment: 'Always · Puck', text: `With ${E}, +8 Raw Power.`, fx: ['pong', `With ${tok}, {{plus}}${P(8)}`], eff: { n: 8, with: el } },
    replace1:   { hook: 'receiving', moment: 'On Receive', text: 'Optional: Discard a card, then Draw.', fx: ['receiving', '{{lead-receive}} On Receive, {{optional}} Optional: {{discard}} Discard a card, then {{draw}} Draw.'], eff: { kind: 'replace', n: 1 } },
    replace2:   { hook: 'receiving', moment: 'On Receive', text: `If the Puck has ${E}, Optional: Discard 2 cards, then Draw 2.`, fx: ['receiving', `{{lead-receive}} On Receive, if the Puck has ${tok}, {{optional}} Optional: {{discard}} Discard 2 cards, then {{draw}} Draw 2.`], eff: { kind: 'replace', n: 2, against: el } },
    perModPuck: { hook: 'always', pos: 'pong', moment: 'Always · Puck', text: '+1 Raw Power for each Modifier.', fx: ['pong', `{{plus}}${P(1)} for each {{modifiers}} Modifier.`], eff: { n: 1, per: 'mod' } },
    perModBlock:{ hook: 'always', pos: 'block', moment: 'Always · Block', text: '+1 Raw Power for each Modifier.', fx: ['block', `{{plus}}${P(1)} for each {{modifiers}} Modifier.`], eff: { n: 1, per: 'mod' } },
    strPuck:    { hook: 'cobble', pos: 'pong', moment: 'On Cobble · Puck', text: `With ${E}, Strengthen from the deck.`, fx: ['when-puck', `On Cobble, with ${tok}, {{strengthenaction}} Strengthen from {{deck}}.`], eff: { kind: 'place', place: 'str', with: el } },
    strBlock:   { hook: 'cobble', pos: 'block', moment: 'On Cobble · Block', text: `With ${E}, Strengthen from the deck.`, fx: ['when-block', `On Cobble, with ${tok}, {{strengthenaction}} Strengthen from {{deck}}.`], eff: { kind: 'place', place: 'str', with: el } },
  }[kind];
}
const CHARACTERS = [
  { id: 'pell',      name: 'Pell',      el: 'fire',     kit: 'boostPuck',   blurb: 'Throws first and asks later; every Fire Puck comes in hotter than it looks.' },
  { id: 'brin',      name: 'Brin',      el: 'water',    kit: 'block1',      blurb: 'Patient as a tide pool. Hard to move, never in a hurry.' },
  { id: 'wren',      name: 'Wren',      el: 'air',      kit: 'replace1',    blurb: 'Never keeps a hand she doesn\'t like for long.' },
  { id: 'tamsin',    name: 'Tamsin',    el: 'space',    kit: 'puck2',       blurb: 'Finds the gap between players and sends the Puck through it.' },
  { id: 'orrin',     name: 'Orrin',     el: 'force',    kit: 'puck3',       blurb: 'Every Serve is a shove.' },
  { id: 'vessa',     name: 'Vessa',     el: 'darkness', kit: 'puckWith',    blurb: 'Waits in the dark for the one Puck that ends the Rally.' },
  { id: 'dace',      name: 'Dace',      el: 'cold',     kit: 'blockWith',   blurb: 'Freezes a Puck in place, if the Cold is there.' },
  { id: 'marrow',    name: 'Marrow',    el: 'earth',    kit: 'block2',      blurb: 'Built like a sea wall. Takes the Hit only when he means to.' },
  { id: 'ilse',      name: 'Ilse',      el: 'life',     kit: 'strBlock',    blurb: 'Her Blocks grow while you watch.' },
  { id: 'seraphine', name: 'Seraphine', el: 'light',    kit: 'perModPuck',  blurb: 'Builds tall, bright Pucks, one Modifier at a time.' },
  { id: 'kade',      name: 'Kade',      el: 'mind',     kit: 'strPuck',     blurb: 'Plans three exchanges ahead and Cobbles for the third.' },
  { id: 'rook',      name: 'Rook',      el: 'fate',     kit: 'perModBlock', blurb: 'Stacks the odds, and the Block, in his favor.' },
  { id: 'corvo',     name: 'Corvo',     el: 'time',     kit: 'blockEl',     blurb: 'Always early. His Blocks carry Time for whatever needs it.' },
];
export const PERSONAS = {};
for (const c of CHARACTERS) PERSONAS[c.id] = Object.assign({ name: c.name, custom: true, el: c.el, blurb: c.blurb, character: true }, personaKit(c.kit, c.el));
export const PERSONA_IDS = Object.keys(PERSONAS);
export const EL_NAME_E = el => el.charAt(0).toUpperCase() + el.slice(1);
// a player's own persona (Campaign): registered under the id 'me'; never dealt at random to anyone else
export function registerPersona(def) { if (def) PERSONAS.me = Object.assign({ custom: true }, def); else delete PERSONAS.me; }

