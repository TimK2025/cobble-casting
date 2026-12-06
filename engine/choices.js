// ── Choices (engine contract, stage 1) ──────────────────────────────────────────────────────────────
// Every request the engine makes lists its choices, and each choice has an id. A front end offers those choices and
// answers with their ids: { choice: id } for one, { choices: [ids] } for several cards, and for a Cob
// { core: id, str: [ids], enh: [ids], boo: [ids] } (or { choice: 'take-hit' } when Take the Hit is listed).
// The older answers (a seat number, a card's uid, an option's value) still work while the front ends move over.
//
// The ids say what they are, so they read the same in a log or a voice session:
//   seat:2 · bank:1:0 (seat 1's first Banked card) · bank:arena:0 · card:57 · str / enh / boo · take-hit ·
//   and for a question, a slug of its option's label (yes, no, face-up, …).
import { ARENA_SEAT, bankDecode, isBankCode } from './bank.js';

const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'option';
export const cardId = c => `card:${c.uid}`;

// a Puck's targets: players, and in a Bank game other players' Banked cards and the Arena's
export function targetChoices(options) {
  return options.map(v => {
    if (!isBankCode(v)) return { id: `seat:${v}`, kind: 'player', seat: v, value: v };
    const { pid, i } = bankDecode(v);
    return { id: `bank:${pid === ARENA_SEAT ? 'arena' : pid}:${i}`, kind: 'bankShot', owner: pid === ARENA_SEAT ? 'arena' : pid, index: i, value: v };
  });
}
// a question with labelled options
export function optionChoices(options) {
  const seen = {};
  return options.map(o => {
    let id = slug(o.label); seen[id] = (seen[id] || 0) + 1; if (seen[id] > 1) id += '-' + seen[id];
    return { id, label: o.label, value: o.value, ...(o.card ? { card: o.card.uid } : {}) };
  });
}
// where a card goes in a Cob
export const PLACEMENT_CHOICES = [
  { id: 'str', label: 'Strengthen', value: 'str' }, { id: 'enh', label: 'Enhance', value: 'enh' }, { id: 'boo', label: 'Boost', value: 'boo' }];
// cards to pick from
export const cardChoices = cards => cards.map(c => ({ id: cardId(c), card: c.uid, name: c.def.name }));
// building a Cob: the cards it can use (choices), where they can go (slots), and Take the Hit when it's allowed
export function constructChoices(req) {
  const banked = new Set((req.bankCards || []).map(c => c.uid));
  return {
    choices: [...req.pool, ...(req.bankCards || [])].map(c => ({ ...cardChoices([c])[0], ...(banked.has(c.uid) ? { banked: true } : {}) })),
    slots: req.fixedCore ? ['str', 'enh', 'boo'] : ['core', 'str', 'enh', 'boo'],
    ...(req.allowHit ? { takeHit: { id: 'take-hit' } } : {}),
  };
}
// the choices for any request
export function withChoices(req) {
  if (req.type === 'target') req.choices = targetChoices(req.options);
  else if (req.type === 'choose') req.choices = optionChoices(req.options);
  else if (req.type === 'placement') req.choices = PLACEMENT_CHOICES;
  else if (req.type === 'cards') req.choices = cardChoices(req.cards);
  else if (req.type === 'construct') Object.assign(req, constructChoices(req));
  return req;
}

// an answer by id → the value the engine works with (older answers pass through unchanged)
const uidOf = x => typeof x === 'string' && x.startsWith('card:') ? Number(x.slice(5)) : x;
export function fromChoice(req, a) {
  if (a == null || typeof a !== 'object') return a;
  if (req.type === 'construct') {
    if (a.choice === 'take-hit') return { takeHit: true };
    if (!('core' in a) && !a.str && !a.enh && !a.boo) return a;
    const out = { ...a, core: uidOf(a.core) };
    for (const k of ['str', 'enh', 'boo']) out[k] = (a[k] || []).map(uidOf);
    return out;
  }
  if (req.type === 'cards') return Array.isArray(a.choices) ? a.choices.map(uidOf) : a;
  if ('choice' in a) { const c = (req.choices || []).find(x => x.id === a.choice); return c ? c.value : undefined; }
  return a;
}
// the other way: a value-style answer (what the computer players give) → the same answer by id
export function toChoice(req, a) {
  if (req.type === 'construct') {
    if (!a || a.takeHit) return { choice: 'take-hit' };
    const id = u => `card:${u}`;
    return { core: a.core == null ? a.core : id(a.core), str: (a.str || []).map(id), enh: (a.enh || []).map(id), boo: (a.boo || []).map(id) };
  }
  if (req.type === 'cards') return { choices: (Array.isArray(a) ? a : []).map(u => `card:${u}`) };
  const c = (req.choices || []).find(x => x.value === a);
  return c ? { choice: c.id } : a;
}
