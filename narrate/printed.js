// ---------------------------------------------------------------------------
// Cobble Casting — printed card lines, written from a card's Effects (Tim, 2026-12-09: no per-card override; the
// printed text is always generated, and the wording lives in the templates below, one per verb, quality, condition,
// trigger and Number reference).
//
//   printedLines(effects) → [[lineType, markup], …]   (lineType picks the line's marker icon; markup uses {{icon}}
//                                                      tokens, drawn by web/card-face.js)
//
// Tuning a phrase means editing its template here; every card that uses it changes with it.
// ---------------------------------------------------------------------------
import { TURNINGS, REALMS, SETS, EFFECTS } from '../cards/index.js';
import { TRIGGERS } from '../engine/verbs.js';

// ---- words for things ------------------------------------------------------------------------------------------
const EL_WORD = { light: 'Light', darkness: 'Darkness', space: 'Space', time: 'Time', force: 'Force', earth: 'Earth', air: 'Air',
  fire: 'Fire', water: 'Water', life: 'Life', mind: 'Mind', cold: 'Cold', fate: 'Fate', power: 'Raw Power' };
const TURNING_WORD = { cosmic: 'Cosmic', foundational: 'Foundational', alchemical: 'Alchemical' };
// an Element (or a Turning) as icon + word
const SET_NAME = Object.fromEntries(SETS.map(s => [s.code, s.name]));
export const elWord = k => REALMS.includes(k) ? `{{${k}}} ${k[0].toUpperCase() + k.slice(1)}` : SET_NAME[k] ? `${SET_NAME[k]}` : TURNINGS[k] ? `${TURNING_WORD[k] || k} (${elList(TURNINGS[k], 'or')})` : `{{${k}}} ${EL_WORD[k] || k}`;
// a list of Elements: "{{fire}} Fire or {{cold}} Cold"; join 'or' (any of them) or '&' (all of them)
export function elList(list, join = 'or') {
  const w = list.map(elWord);
  return w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ` ${join} ` + w[w.length - 1];
}
const icons = (k, n) => `{{${k}}}`.repeat(n);
const plural = (n, one, many) => (n === 1 ? one : many);

// where cards come from
const FROM = { deck: 'the {{deck}} deck', discards: 'the {{discarddeck}} discards', collection: 'your Collection',
  hand: 'your {{held}} hand', bank: 'your {{bank}} Bank', them: 'them' };
// cards from a source, counted: [one, many] ("a {{discarddeck}} Discard", "2 {{discarddeck}} Discards")
const CARDS_FROM = { deck: ['{{deck}} Deck card', '{{deck}} Deck cards'], discards: ['{{discarddeck}} Discard', '{{discarddeck}} Discards'],
  bank: ['{{bank}} Banked card', '{{bank}} Banked cards'], collection: ['Collected card', 'Collected cards'], hand: ['{{held}} held card', '{{held}} held cards'] };
export function cardsFrom(from, n = 1) {
  const w = CARDS_FROM[from] || [`card from ${FROM[from] || from}`, `cards from ${FROM[from] || from}`];
  // a plain rate reads as one count: "2 {{deck}} Deck cards per card Removed" (Tim, 2026-12-14)
  if (typeof n === 'object' && n.of !== 'itsPower' && !n.div && n.max == null && n.min == null)
    return `${n.mul || 1} ${(n.mul || 1) === 1 ? w[0] : w[1]} per ${refOne(n)}`;
  if (typeof n === 'object') return `${w[1]}, ${countWords(n)}`;
  return n === 1 ? `${/^[{AEIOU]/.test(w[0]) && !w[0].startsWith('{') ? 'an' : 'a'} ${w[0]}` : `${n} ${w[1]}`;
}
// the three Modifier slots, as the action that fills one
const SLOT_ACTION = { boost: ['{{boostaction}}', 'Boost'], strengthen: ['{{strengthenaction}}', 'Strengthen'], enhance: ['{{enhanceaction}}', 'Enhance'] };
// Number references: [one of them ("for each …", "1 per …"), all of them ("up to …")]
const REF = {
  boosts: ['{{boosts}} Boost', 'the {{boosts}} Boosts'],
  modifiers: ['{{modifiers}} Modifier', 'the {{modifiers}} Modifiers'],
  strengthens: ['{{strengthened}} Strengthen', 'the {{strengthened}} Strengthens'],
  enhances: ['{{enhance}} Enhance', 'the {{enhance}} Enhances'],
  cardsInThisCob: ['{{card}} card in {{thiscreation}} this Cob', 'the cards in {{thiscreation}} this Cob'],
  puckTotalPower: ['{{totalpower}} Total Power of the Puck', "the Puck's {{totalpower}} Total Power"],
  colliderTotalPower: ["{{totalpower}} Total Power of the Collider", "the Collider's {{totalpower}} Total Power"],
  sharedElements: ['Element both Cobs have', 'the Elements both Cobs have'],
  banked: ['card in your {{bank}} Bank', 'the cards in your {{bank}} Bank'],
  heldCards: ['{{held}} card in your hand', 'the cards in your {{held}} hand'],
  them: ['of them', 'them'],
  removed: ['card Removed', 'the cards Removed'],
  itsPower: ["Power of that card", "that card's Power"],
};
// references that name an Element: "{{light}} Light from {{strengthened}} Strengthens"
// "Element" alone means a kind of Element; counting icons says "icon" (Tim, 2026-12-10: Inferno)
const REF_EL = {
  strengthenElements: ['icon on its {{strengthened}} Strengthens', 'icon on its {{strengthened}} Strengthens'],
  structureElements: ['icon in its Structure', 'icon in its Structure'],
  colliderElements: ['in the Collider', 'in the Collider'],
};
function refOne(n) {
  if (REF_EL[n.of]) return n.el ? `${elWord(n.el)} ${REF_EL[n.of][1]}` : `Element ${REF_EL[n.of][0]}`;
  return (REF[n.of] || [n.of])[0];
}
const refAll = n => typeof n === 'number' ? String(n) : REF_EL[n.of] ? `the Elements ${REF_EL[n.of][0]}` : (REF[n.of] || [, n.of])[1];
// a count: 3, or "1 per 3 {{totalpower}} Total Power of the Puck (up to the cards in {{thiscreation}} this Cob)"
export function countWords(n) {
  if (typeof n === 'number') return String(n);
  if (n.of === 'itsPower') return `as many as ${refAll(n)}`;
  const per = `${n.mul || 1} per ${n.div ? n.div + ' ' : ''}${refOne(n)}`;
  return per + (n.max != null ? ` (up to ${refAll(n.max)})` : '') + (n.min != null ? ` (at least ${refAll(n.min)})` : '');
}

// ---- conditions ------------------------------------------------------------------------------------------------
// each returns its phrase; `pre` phrases lead the line ("With {{fire}} Fire, …"), `post` ones close it
// ("…, except against {{water}} Water")
const COND = {
  against: v => ['pre', `Against ${elList(v)}`],
  againstAll: v => ['pre', `Against ${v.length === 2 ? 'both ' : 'all of '}${elList(v, '&')}`],
  except: v => ['post', `except against ${elList(v)}`],
  with: v => ['pre', `With ${elList(v)}`],
  withAll: v => ['pre', `With ${v.length === 2 ? 'both ' : 'all of '}${elList(v, '&')}`],
  boosted: v => ['pre', v ? 'If {{boosts}} Boosted' : 'If not {{boosts}} Boosted'],
  boosts: v => ['pre', `With ${v}+ {{boosts}} Boosts`],
  modified: v => ['pre', v ? 'With any {{modifiers}} Modifier' : 'Without {{modifiers}} Modifiers'],
  unmodified: v => ['pre', v ? 'Without {{modifiers}} Modifiers' : 'With any {{modifiers}} Modifier'],
  unstrengthened: v => ['pre', v ? 'Without {{strengthened}} Strengthens' : 'With {{strengthened}} Strengthens'],
  strengthenedWith: v => ['pre', `With ${elList(v)} from {{strengthened}} Strengthens`],
  core: v => ['pre', v ? 'If {{thiscard}} this card is the {{corecard}} Core' : 'If {{thiscard}} this card is not the {{corecard}} Core'],
  bankRoom: () => null, // banking always needs room; the Bank's own rule says so
  not: v => {
    const k = Object.keys(v)[0];
    if (Object.keys(v).length === 1 && (k === 'with' || k === 'strengthenedWith')) return ['pre', COND[k](v[k])[1].replace(/^With /, 'Without ')];
    return ['pre', `Unless ${lcFirst(conds(v).pre.join(', '))}`];
  },
};
// conditions on the Puck (Immediate Effects)
const PUCK_COND = {
  has: v => ['pre', `Against ${elList(v)}`],
  missing: v => ['pre', v.length === 1 ? `If the {{pong}} Puck has no ${elWord(v[0])}` : `If the {{pong}} Puck does not have ${v.length === 2 ? 'both' : 'all of'} ${elList(v, '&')}`],
  power: v => ['pre', `If the {{pong}} Puck's {{totalpower}} Total Power is ${v}+`],
  unblockable: v => ['pre', v ? 'If the {{pong}} Puck is {{unblockable}} Unblockable' : 'If the {{pong}} Puck is not {{unblockable}} Unblockable'],
};
// gates: a condition checked once, when a verb occurs, opens with "If" and names whose cards it checks; switches
// (gains, sets, states, held while true) keep "With" / "Against" (Tim, 2026-12-14)
const HAS = (who, v, all) => `If ${who} has ${all ? (v.length === 2 ? 'both ' : 'all of ') + elList(v, '&') : elList(v)}`;
const GATE = {
  ...COND,
  against: v => ['pre', HAS('the Collider', v)],
  againstAll: v => ['pre', HAS('the Collider', v, true)],
  except: v => ['post', `unless the Collider has ${elList(v)}`],
  with: v => ['pre', HAS('{{thiscreation}} this Cob', v)],
  withAll: v => ['pre', HAS('{{thiscreation}} this Cob', v, true)],
  boosts: v => ['pre', `If {{thiscreation}} this Cob has ${v}+ {{boosts}} Boosts`],
  modified: v => ['pre', v ? 'If {{thiscreation}} this Cob has any {{modifiers}} Modifier' : 'If {{thiscreation}} this Cob has no {{modifiers}} Modifiers'],
  unmodified: v => GATE.modified(!v),
  unstrengthened: v => ['pre', v ? 'If {{thiscreation}} this Cob has no {{strengthened}} Strengthens' : 'If {{thiscreation}} this Cob has {{strengthened}} Strengthens'],
  strengthenedWith: v => ['pre', `If {{thiscreation}} this Cob's {{strengthened}} Strengthens have ${elList(v)}`],
  not: v => {
    const k = Object.keys(v)[0], one = Object.keys(v).length === 1;
    if (one && k === 'with') return ['pre', v.with.length === 1 ? `If {{thiscreation}} this Cob has no ${elWord(v.with[0])}` : `If {{thiscreation}} this Cob does not have ${elList(v.with)}`];
    if (one && k === 'strengthenedWith') return ['pre', `If {{thiscreation}} this Cob's {{strengthened}} Strengthens have no ${elList(v[k])}`];
    return COND.not(v);
  },
};
const PUCK_GATE = { ...PUCK_COND, has: v => ['pre', HAS('the {{pong}} Puck', v)] };
function conds(c, table = COND, skip = []) {
  const out = { pre: [], post: [] };
  for (const [k, v] of Object.entries(c || {})) {
    if (skip.includes(k)) continue;
    const p = table[k] ? table[k](v) : ['pre', `If ${k} ${JSON.stringify(v)}`];
    if (p) out[p[0]].push(p[1]);
  }
  return out;
}

// ---- verbs -----------------------------------------------------------------------------------------------------
// each takes the step and returns its phrase; a chain is "A, B, then C"
function placeVerb(e) { return e.to ? `${SLOT_ACTION[e.to][0]} ${SLOT_ACTION[e.to][1]}` : '{{place}} Place'; }
const VERB = {
  destroy: e => ({ 'the Collider': '{{destroy}} Destroys the Collider', 'the Puck': '{{destroy}} Destroys the {{pong}} Puck',
    both: '{{destroy}} Destroys both the {{pong}} Puck & {{thiscreation}} this Cob', 'this Cob': '{{destroy}} Destroys {{thiscreation}} this Cob' }[e.what || 'the Collider']),
  redirect: e => '{{redirect}} Redirect' + (e.to === 'the sender' ? ' to the sender' : ''),
  deflect: () => '{{deflect}} Deflect',
  place: e => {
    const v = placeVerb(e);
    if (e.what === 'this card') return `${v} ${e.of ? 'the {{pong}} Puck ' : ''}using {{thiscard}} this card`;
    if (e.what === 'the Core') return `${v} using ${e.from === 'the Puck' ? "the {{pong}} Puck's" : 'the'} {{corecard}} Core`;
    if (e.what === 'cards' || e.what === 'all cards') {
      const whose = e.from === 'the Puck' ? "the {{pong}} Puck's" : e.from === 'the Collider' ? "the Collider's" : 'the';
      return `${v} using all ${whose} cards${e.with ? ' with ' + elList(e.with) : ''}`;
    }
    if (e.from === 'them') return `${v} using ${e.with ? 'any of them with ' + elList(e.with) : 'the other'}`;
    return `${v} with ${cardsFrom(e.from, e.n ?? 1)}`;
  },
  remove: e => {
    const what = { 'all Modifiers': 'all {{modifiers}} Modifiers', 'a Boost': 'a {{boosts}} Boost', 'this card': '{{thiscard}} this card',
      'another Modifier': 'another {{modifiers}} Modifier', Strengthens: 'all {{strengthened}} Strengthens', cards: 'all cards' }[e.what] || e.what;
    const from = e.from === 'the Puck' ? (e.what === 'cards' ? ' from the {{pong}} Puck' : '') : '';
    return `{{discard}} Remove ${what}${e.with ? ' showing ' + elList(e.with) : ''}${from}`;
  },
  replace: e => {
    const what = { 'this card': '{{thiscard}} this card', 'the Core': 'the {{corecard}} Core', 'any card': 'any card' }[e.what] || e.what;
    const src = e.from === 'them' ? (e.pick === 'choose' ? ' with one of them' : ' with it') : ` from ${FROM[e.from] || e.from}`;
    return `{{replace}} Replace ${what}${src}`;
  },
  reveal: () => '{{reveal}} Reveal them',
  replay: e => {
    if (e.core === 'them') return '{{replay}} Replay with it as the {{corecard}} Core';
    if (e.from !== 'them') return '{{replay}} Replay';
    if (e.use === 'any') return '{{replay}} Replay with any of them';
    if (e.use === 'all') return '{{replay}} Replay with all of them';
    if (typeof e.use === 'number') return `{{replay}} Replay with ${e.use} of them`;
    return '{{replay}} Replay with them';
  },
  pull: e => {
    const who = e.who === 'another player' ? '{{player}} Another player of your choosing: ' : '';
    if (Array.isArray(e.from)) return `${who}{{pull}} Pull ${listWords(e.from.map(f => cardsFrom(f, e.n ?? 1)), 'or')} (your choice)`;
    return `${who}{{pull}} Pull ${cardsFrom(e.from, e.n ?? 1)}`;
  },
  draw: e => e.what === 'this card' ? '{{draw}} Draw {{thiscard}} this card into your hand'
    : `{{draw}} Draw ${countWords(e.n ?? 1)}${e.from && e.from !== 'deck' ? ' from ' + (FROM[e.from] || e.from) : ''}`,
  discard: e => `${e.who === 'others' ? '{{player}} All other players: ' : ''}{{discard}} Discard ${e.n === 1 || e.n == null ? 'a {{card}} card' : countWords(e.n) + ' cards'}`,
  collect: e => `{{collect}} Collect ${e.what === 'this card' ? '{{thiscard}} this card' : e.what}`,
  skip: e => e.steps.length === 1 && e.steps[0] === 'react' ? 'The Receiver cannot {{receiverReacts}} React' : `Skip ${listWords(e.steps.map(s => STEP_WORD[s] || s), 'and')}`,
  cobble: e => `${e.who === 'the Receiver' ? 'The Receiver' : e.who} {{receiverReacts}} Reacts with ${e.n === 1 || e.n == null ? 'a' : countWords(e.n)} ${e.pick === 'random' ? 'random ' : ''}{{held}} held ${plural(e.n ?? 1, 'card', 'cards')} as the {{block}} Block`,
  bank: e => {
    if (e.what === 'this card') return '{{bank}} Bank {{thiscard}} this card';
    if (e.what === 'a Modifier') return `{{bank}} Bank a {{modifiers}} Modifier from the {{pong}} Puck`;
    if (e.from === 'them') return `{{bank}} Bank ${countWords(e.n ?? 1)} of them`;
    return `{{bank}} Bank a card from ${FROM[e.from] || e.from}`;
  },
};
const STEP_WORD = { automaticHit: 'the Automatic Hit', react: 'React', immediate: 'Immediate Effects', unblockable: 'Unblockable', collide: 'Collide Effects' };
const listWords = (w, join) => w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ` ${join} ` + w[w.length - 1];

// a chain of steps; "Pull …, then Reveal them" reads "Pull & Reveal …"
function chain(e) {
  const steps = [e, ...(e.then || [])];
  const words = [];
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.do === 'pull' && steps[i + 1] && steps[i + 1].do === 'reveal') {
      words.push(verbPhrase(s).replace('{{pull}} Pull', '{{pull}} Pull & {{reveal}} Reveal')); i++; continue;
    }
    words.push(verbPhrase(s));
  }
  if (words.length > 1) for (let i = 0; i < words.length; i++) words[i] = words[i].replace('{{destroy}} Destroys', '{{destroy}} Destroy');
  return words.join(', then ');
}
function verbPhrase(s) {
  if (!VERB[s.do]) return `${s.do} ?`;
  // Destroys with an Element: "Destroys {{fire}} Fire" (the condition names what it destroys)
  if (s.do === 'destroy' && (s.what || 'the Collider') === 'the Collider' && s.if) {
    if (s.if.against && Object.keys(s.if).length === 1) return `{{destroy}} Destroys ${elList(s.if.against)}`;
    if (s.if.againstAll && Object.keys(s.if).length === 1) return `{{destroy}} Destroys a Collider with ${s.if.againstAll.length === 2 ? 'both' : 'all of'} ${elList(s.if.againstAll, '&')}`;
  }
  return VERB[s.do](s);
}
const destroyFoldsIf = e => e.do === 'destroy' && (e.what || 'the Collider') === 'the Collider' && e.if && Object.keys(e.if).length === 1 && (e.if.against || e.if.againstAll);

// ---- qualities -------------------------------------------------------------------------------------------------
// "{{plus}}{{fire}}{{fire}} Fire & {{power}} Raw Power": each Element's icons, then its word (Tim, 2026-12-12)
const each = parts => listWords(parts.map(([k, n]) => `${icons(k, n)} ${EL_WORD[k] || k}`), '&');
function gainsAmount(add) {
  const fixed = [], per = new Map();
  for (const [k, v] of Object.entries(add)) {
    if (typeof v === 'number') fixed.push([k, v]);
    else { const key = refOne(v); if (!per.has(key)) per.set(key, []); per.get(key).push([k, v.mul || 1]); }
  }
  const out = [];
  if (fixed.length) out.push(`{{plus}} ${each(fixed)}`);
  for (const [ref, parts] of per) out.push(`{{plus}} ${each(parts)} for each ${ref}`);
  return 'Adds ' + out.join(' and ');
}
const STATES = ['unblockable', 'firstStrike'];
const QUALITY = {
  gains: e => {
    if (e.matching) return `With exactly one of ${elList(e.matching)}, Adds {{plus}} ${e.add.matching} more of that Element`;
    const whose = e.for === 'your Pucks' ? 'Your {{pong}} Pucks: ' : e.for === 'your Blocks' ? 'Your {{block}} Blocks: ' : '';
    return whose + gainsAmount(e.add);
  },
  totalPower: e => `Sets {{totalpower}} Total Power = ${e.v}`,
  unblockable: () => '{{unblockable}} Unblockable',
  firstStrike: () => '{{firststrike}} First Strike: its Collide Effects happen first',
  immovable: () => '{{totalpower}} Total Power is the Collider\'s {{totalpower}} Total Power +1',
  unstoppable: () => "In {{powerVPower}} Power vs Power, {{totalpower}} Total Power is always at least 1 higher than the Collider's",
  refuses: e => ({ destroy: 'Immune to {{destroy}} Destroys', unblockable: '{{loses}} Loses {{unblockable}} Unblockable' }[e.to] || `Immune to ${e.to}`),
  destroyedBy: e => `{{thiscreation}} This Cob is {{destroy}} Destroyed by ${e.el ? elWord(e.el) : 'the Collider'}`,
  colliderGains: e => `The Collider gains ${elWord(e.el)}`,
  colliderLoses: e => `The Collider loses ${elWord(e.el)}`,
  colliderShift: e => `All the Collider's ${elWord(e.from)} becomes ${elWord(e.to)}`,
  strengthenRule: e => e.noElementPower ? 'Element icons on its {{strengthened}} Strengthens add no Power'
    : `{{plus}}${e.multiply - 1} matching Element for each Element icon on its {{strengthened}} Strengthens`,
  destroyed: () => '{{thiscreation}} This Cob is {{destroy}} Destroyed',
  roleIs: e => `All other Effects are ${e.role === 'pong' ? '{{pong}} Puck' : '{{block}} Block'} Effects`,
  copies: e => e.what === "the Collider's Core" ? "Copies the Collider's {{corecard}} Core" : "Gains all the Collider's {{continuous}} Always Effects",
  onlySlots: e => `Cannot have {{modifiers}} Modifiers except ${listWords(e.slots.map(s => SLOT_ACTION[s][1] + 's'), 'and')}`,
};
// "Destroyed by {{mind}} Mind" folds its against condition
const destroyedByFoldsIf = e => e.is === 'destroyedBy' && !e.el && e.if && Object.keys(e.if).length === 1 && e.if.against;

// ---- when: the line's marker and lead words --------------------------------------------------------------------
const ROLE_LINE = { pong: 'pong', block: 'block' };
export function lineType(e) {
  if (e.is === 'unblockable' || e.is === 'unstoppable') return 'pong';
  if (TRIGGERS.includes(e.w) || e.w === 'WD') return e.role ? `${ROLE_LINE[e.role]}-triggered` : 'continuous-triggered';
  return { C: 'continuous', P: 'pong', B: 'block', CC: 'continuous-collide', PC: 'pong-collide', BC: 'block-collide',
    PL: e.role ? `play-${ROLE_LINE[e.role]}` : 'play', OP: 'play-optional', IN: 'incoming', IM: 'immediate',
    K: 'bank', KT: 'bank-triggered', KR: 'bank-triggered', KC: 'bank-collide' }[e.w] || e.w;
}
// trigger leads: [lead, event, object]; merged triggers join their events ("When Redirected or Deflected")
const OTHER_COB = { block: 'the {{pong}} Puck', pong: 'the {{block}} Block' };
const TRIG = {
  'after:destroyed': e => ['When {{thiscreation}} this Cob is', '{{destroy}} Destroyed', e.by === 'the Collider' ? ' by the Collider' : ''],
  'before:destroyed': e => ['When {{thiscreation}} this Cob would be', '{{destroy}} Destroyed', e.during === 'pvp' ? ' in {{powerVPower}} Power vs Power' : ''],
  'after:destroying': e => ['After', '{{destroy}} Destroying', ' ' + (OTHER_COB[e.role] || 'the Collider')],
  'before:destroying': e => ['When {{thiscreation}} this Cob would', '{{destroy}} Destroy', ' ' + (OTHER_COB[e.role] || 'the Collider')],
  'before:redirecting': e => ['When {{thiscreation}} this Cob would', '{{redirect}} Redirect', ' ' + (OTHER_COB[e.role] || 'the Collider')],
  'after:redirected': () => ['When {{thiscreation}} this Cob is', '{{redirect}} Redirected', ''],
  'after:deflected': () => ['When {{thiscreation}} this Cob is', '{{deflect}} Deflected', ''],
  WD: () => ['When {{thiscreation}} this Cob would be', '{{destroy}} Destroyed', ''],
  KR: () => ['When', 'Revealed by a bank shot', ''],
};
const ON = { rallyStart: '{{lead-rallystart}} On Rally Start', receiving: '{{lead-receive}} On Receive', service: '{{lead-service}} On Service',
  touch: '{{lead-touch}} On Touch', takeHit: '{{lead-takehit}} On Take the Hit' };
function lead(group) {
  const e = group[0];
  if (TRIG[e.w]) {
    const parts = group.map(g => TRIG[g.w](g));
    const same = parts.every(p => p[0] === parts[0][0] && p[2] === parts[0][2]);
    if (same) return `${parts[0][0]} ${listWords(parts.map(p => p[1]), 'or')}${parts[0][2]}`;
    return parts.map(p => `${p[0]} ${p[1]}${p[2]}`).join(', or ');
  }
  if (e.w === 'KT') return ON[e.on] || `On ${e.on}`;
  return '';
}

// ---- a line ----------------------------------------------------------------------------------------------------
const lcFirst = s => s.replace(/^([A-Z])(?=[a-z])/, c => c.toLowerCase());
const ucFirst = s => s.replace(/^([a-z])/, c => c.toUpperCase());
export function printedLine(group) {
  const e = group[0];
  const skip = [];
  if (destroyFoldsIf(e) || destroyedByFoldsIf(e)) skip.push('against', 'againstAll');
  const gate = !!e.do; // a verb occurs once: its conditions are gates
  const c = conds(e.if, gate ? GATE : COND, skip), pc = conds(e.ifPuck, gate ? PUCK_GATE : PUCK_COND);
  const pre = [...c.pre, ...pc.pre], post = [...c.post, ...pc.post];
  let body;
  if (e.do) body = chain(e);
  else if (destroyedByFoldsIf(e)) body = `{{thiscreation}} This Cob is {{destroy}} Destroyed by ${elList(e.if.against)}`;
  else body = QUALITY[e.is] ? QUALITY[e.is](e) : `${e.is} ?`;
  // a state held only while a condition holds is gained (Tim, 2026-12-11; an icon pair will replace the word)
  if (STATES.includes(e.is) && (pre.length || post.length)) body = '{{gains}} Gains ' + body;
  const instead = e.instead || e.w === 'WD';
  if (instead) body = e.then ? 'instead ' + body : body + ' instead';
  const bits = [lead(group), ...pre].filter(Boolean);
  const head = bits.map((b, i) => (i ? lcFirst(b) : b)).join(', ');
  const opt = e.optional || e.w === 'OP' ? '{{optional}} Optional: ' : '';
  let text = (head ? head + ', ' : '') + opt + (head || opt ? body.replace(/^\{\{thiscreation\}\} This /, '{{thiscreation}} this ') : body);
  if (post.length) text += ', ' + post.join(', ');
  return ucFirst(text) + (text.endsWith('}}') ? '' : '.');
}
// Effects that print as one line: the same Effect under several triggers ("When Redirected or Deflected, …")
const sameButWhen = (a, b) => TRIGGERS.includes(a.w) && TRIGGERS.includes(b.w) && JSON.stringify({ ...a, w: 0 }) === JSON.stringify({ ...b, w: 0 });
export function printedLines(effects) {
  const out = [];
  for (let i = 0; i < (effects || []).length; i++) {
    const group = [effects[i]];
    while (i + 1 < effects.length && sameButWhen(effects[i], effects[i + 1])) group.push(effects[++i]);
    out.push([lineType(group[0]), printedLine(group)]);
  }
  return out;
}
// a card's printed lines, as every front end shows them: written from its Effects (the Card Editor passes the card it
// is editing, with its own `effects`); a card with no Effects (personas today) keeps its own lines
const LINES_OF = new WeakMap();
export function cardLines(d) {
  if (d.effects) return d.effects.length ? printedLines(d.effects) : (d.fx || []);
  const effs = EFFECTS[d.id];
  if (!effs || !effs.length) return d.fx || [];
  if (!LINES_OF.has(effs)) LINES_OF.set(effs, printedLines(effs));
  return LINES_OF.get(effs);
}
// the same lines for the ear: icons that stand beside their word drop away, a run of one Element's icons is counted
// ("+ {{fire}}{{fire}} Fire" → "plus 2 Fire"), and the signs are said
export function spokenLine(markup) {
  return markup
    .replace(/Adds \{\{plus\}\}\s*/g, 'Adds ').replace(/\{\{plus\}\}\s*/g, 'plus ')
    .replace(/((?:\{\{([\w-]+)\}\})+)\s*/g, (m, run, k) => {
      const n = run.match(/\{\{[\w-]+\}\}/g);
      return EL_WORD[k] && n.length > 1 && n.every(x => x === `{{${k}}}`) ? `${n.length} ` : '';
    })
    .replace(/(\d)\+(?=[ ,.])/g, '$1 or more').replace(/ \+(\d)/g, ' plus $1').replace(/\s=\s/g, ' to ').replace(/ & /g, ' and ')
    .replace(/\s+/g, ' ').replace(/\s+([.,])/g, '$1').trim();
}
export const cardLinesSpoken = d => cardLines(d).map(([, t]) => spokenLine(t));
