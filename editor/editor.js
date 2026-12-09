// ---------------------------------------------------------------------------
// Cobble Casting — the Card Editor. Reads the card sets the game is built from (cards/sets.js), draws each card with
// the playtest's own card face (web/card-face.js), and edits a card in the sets format: fields, printed Effect lines,
// and the rules Effects as data, checked against the engine's vocabulary. Edits are kept in My cards (the page's
// database); a card, a set or all changes export in the sets repository's format, and the sets repository's
// tools/import-my-cards.mjs applies them there.
// ---------------------------------------------------------------------------
import { SETS, SETS_SOURCE, ELEMENTS, TURNINGS, EFFECTS, BANK_CARDS, ART, FLAVOR, ICONS } from '../cards/index.js';
import { CONDITION_KEYS, PUCK_CONDITION_KEYS } from '../engine/conditions.js';
import { QUALITIES, VERBS } from '../engine/verbs.js';
import { NUMBER_REFS, isNumber } from '../engine/numbers.js';
import { esc, ic, cardHTML, FX_LABEL, EL_LABEL } from '../web/card-face.js';

const EDITOR_KNOWN_FIELDS = ['id', 'name', 'type', 'rarity', 'level', 'release', 'comp', 'lay', 'fx', 'flavor', 'art', 'effects',
  'jumbo', 'training', 'standard', 'tutorial', 'rink'];
const FLAGS = [['standard', 'Standard pool'], ['training', 'Training'], ['tutorial', 'Tutorial'], ['jumbo', 'Jumbo']];
const COMP_ICONS = [...ELEMENTS, 'power'];
const WHEN = { C: 'Always', P: 'Puck only', B: 'Block only', CC: 'Always and at the Collide', BC: 'Block, at the Collide', PC: 'Puck, at the Collide',
  IN: 'Incoming Puck', IM: 'Immediate (Block)', PL: 'Play', OP: 'Play, optional', WD: 'When Destroyed',
  K: 'While Banked', KT: 'Bank trigger', KC: 'Bank Collide', KR: 'When Revealed',
  'before:destroyed': 'Before this Cob is Destroyed', 'before:destroying': 'Before this Cob Destroys', 'before:redirecting': 'Before this Cob Redirects',
  'after:destroyed': 'After this Cob is Destroyed', 'after:destroying': 'After this Cob Destroys', 'after:redirected': 'After this Cob is Redirected',
  'after:deflected': 'After this Cob is Deflected' };
// how each condition key takes its value; a key the engine adds later and this list lacks is edited as JSON
const COND_VALUE = { against: 'els', againstAll: 'els', except: 'els', with: 'els', withAll: 'els', strengthenedWith: 'els', missing: 'els', boosts: 'num',
  boosted: 'bool', modified: 'bool', unmodified: 'bool', unstrengthened: 'bool', core: 'bool', not: 'cond', has: 'els', power: 'num', unblockable: 'bool' };
const COND_WORDS = { against: 'against', againstAll: 'against all of', except: 'except against', with: 'with', withAll: 'with all of', strengthenedWith: 'Strengthened with',
  boosts: 'with at least N Boosts', boosted: 'if Boosted', modified: 'if modified', unmodified: 'if unmodified', unstrengthened: 'if not Strengthened', core: 'if this card is the Core',
  has: 'Puck has', missing: 'Puck lacks', power: 'Puck power at least', unblockable: 'Puck is Unblockable' };
const EL_NAMES = [...ELEMENTS, ...Object.keys(TURNINGS)];

// every Effect kind a card already uses: the engine reads these (it refuses one it doesn't know)
const KNOWN_KINDS = new Set();
for (const id in EFFECTS) for (const e of EFFECTS[id]) if (e.k) KNOWN_KINDS.add(e.k);
for (const id in BANK_CARDS) for (const e of BANK_CARDS[id][1]) if (e.k) KNOWN_KINDS.add(e.k);
// the drop-downs list them all (a datalist only offers what matches the text already typed, and some browsers show none)
const KIND_OPTIONS = [...KNOWN_KINDS].sort((a, b) => a.localeCompare(b));
// gains: "Adds" holds the amounts, "For each" the Number they count (a reference, with an Element for some)
const EL_REFS = ['structureElements', 'colliderElements', 'strengthenElements'];
const GAIN_COUNTS = [...NUMBER_REFS.filter(r => r !== 'puckTotalPower' && r !== 'them' && r !== 'removed' && r !== 'itsRawPower'), ...EL_REFS.flatMap(r => ELEMENTS.map(e => `${r}:${e}`))];
function gainsSplit(e) {
  const vals = Object.entries(e.add || {}), num = vals.map(([, v]) => v).find(isNumber);
  return { amounts: vals.map(([k, v]) => [k, isNumber(v) ? (v.mul == null ? 1 : v.mul) : v]), per: num ? num.of + (num.el ? ':' + num.el : '') : '' };
}
function gainsJoin(amounts, per) {
  const [of, el] = per ? per.split(':') : [];
  return Object.fromEntries(amounts.map(([k, n]) => [k, !of ? n : { of, ...(el ? { el } : {}), ...(n === 1 ? {} : { mul: n }) }]));
}
const OTHER = '__other__';
const ART_PATHS = [...new Set(Object.values(ART).map(a => a[0]))].sort();

const clone = x => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const q = s => document.querySelector(s);
const qa = s => [...document.querySelectorAll(s)];
// card ids hold spaces and apostrophes; database ids may not
const docId = id => encodeURIComponent(id).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase()).replace(/%/g, '~');

// ---- the cards -------------------------------------------------------------------------------------------------
const SET_LIST = SETS.filter(s => s.kind === 'cards');
const ORIGINAL = new Map();          // id → { set, card } as the sets hold it
for (const s of SET_LIST) for (const c of s.cards) ORIGINAL.set(c.id, { set: s.code, card: c });
// the values each field takes in the sets, for its drop-down
const CHOICES = {};
for (const k of ['type', 'rarity', 'level', 'release', 'rink']) CHOICES[k] = [...new Set([...ORIGINAL.values()].map(r => r.card[k]).filter(x => typeof x === 'string' && x))].sort();
const RARITY_ORDER = ['Common', 'Uncommon', 'Rare', 'Legendary', 'Foundation', 'Training'];
CHOICES.rarity.sort((a, b) => (RARITY_ORDER.indexOf(a) + 1 || 99) - (RARITY_ORDER.indexOf(b) + 1 || 99));
const MINE = new Map();              // id → { set, card, savedAt } from My cards
const DRAFTS = new Map();            // id → { set, card, isNew }: unsaved edits of cards left open in this visit
const ed = { id: null, set: null, card: null, isNew: false, filter: 'all', search: '', fxFocus: null, typing: new Set(), db: null, dbState: 'connecting', note: '' };

const current = id => MINE.get(id) || ORIGINAL.get(id);
const shownCard = id => DRAFTS.get(id) || current(id);
const allIds = () => { const ids = [...ORIGINAL.keys()]; for (const m of [MINE, DRAFTS]) for (const id of m.keys()) if (!ORIGINAL.has(id) && !ids.includes(id)) ids.push(id); return ids; };

// ---- checks ----------------------------------------------------------------------------------------------------
function checkList(v, where, out) {
  if (!Array.isArray(v)) { out.push(['err', `${where}: a list of Elements, e.g. ["fire", "cold"]`]); return; }
  for (const x of v) if (!EL_NAMES.includes(x)) out.push(['err', `${where}: "${x}" is not an Element or Turning`]);
}
function checkCond(c, keys, where, out) {
  if (c === undefined) return;
  if (!c || typeof c !== 'object' || Array.isArray(c)) { out.push(['err', `${where}: a set of conditions, e.g. {"against": ["fire"]}`]); return; }
  for (const k in c) {
    if (!keys.includes(k)) { out.push(['err', `${where}: the engine has no condition "${k}" (it knows ${keys.join(', ')})`]); continue; }
    const t = COND_VALUE[k], v = c[k];
    if (t === 'els') checkList(v, `${where} ${k}`, out);
    else if (t === 'num' && typeof v !== 'number') out.push(['err', `${where} ${k}: a number`]);
    else if (t === 'bool' && typeof v !== 'boolean') out.push(['err', `${where} ${k}: true or false`]);
    else if (t === 'cond') checkCond(v, keys, `${where} not`, out);
  }
}
function checkEffect(e, i, out) {
  const at = `Effect ${i + 1}`;
  if (!e || typeof e !== 'object') { out.push(['err', `${at}: not an Effect`]); return; }
  if (!WHEN[e.w]) out.push(['err', `${at}: "${e.w}" is not a timing (${Object.keys(WHEN).join(' ')})`]);
  if (e.do) checkVerb(e, at, out);
  else if (e.is) { if (!QUALITIES.includes(e.is)) out.push(['err', `${at}: the engine has no quality "${e.is}" yet (it knows ${QUALITIES.join(', ')})`]); }
  else if (!e.k) out.push(['err', `${at}: no verb, quality or kind`]);
  else if (!KNOWN_KINDS.has(e.k)) out.push(['warn', `${at}: no card uses the kind "${e.k}" yet. The engine refuses it until it is added there and to FORMAT.md`]);
  if (e.add !== undefined) {
    if (!e.add || typeof e.add !== 'object') out.push(['err', `${at} add: e.g. {"fire": 2}`]);
    else for (const k in e.add) { if (!COMP_ICONS.includes(k)) out.push(['err', `${at} add: "${k}" is not an Element or power`]); if (isNumber(e.add[k])) { if (!NUMBER_REFS.includes(e.add[k].of)) out.push(['err', `${at} add ${k}: no Number reference "${e.add[k].of}"`]); } else if (typeof e.add[k] !== 'number') out.push(['err', `${at} add ${k}: a number or a Number`]); }
  }
  if (e.per !== undefined) out.push(['err', `${at} per: retired; a gains amount counts with a Number instead (For each)`]);
  checkCond(e.if, CONDITION_KEYS, `${at} if`, out);
  checkCond(e.ifPuck, PUCK_CONDITION_KEYS, `${at} ifPuck`, out);
  if (e.ifPuck && e.w !== 'IM') out.push(['warn', `${at}: ifPuck is read on Immediate (IM) Effects`]);
}
// an Effect in the verb vocabulary, and each step of its chain
function checkVerb(e, at, out) {
  if (!VERBS.includes(e.do)) out.push(['err', `${at}: the engine has no verb "${e.do}" yet (it knows ${VERBS.join(', ')})`]);
  if (e.then !== undefined && !Array.isArray(e.then)) out.push(['err', `${at} then: a list of steps`]);
  (e.then || []).forEach((t, j) => { if (!t || !t.do) out.push(['err', `${at} then ${j + 1}: each step needs a verb`]); else checkVerb(t, `${at} then ${j + 1}`, out); });
}
function checkCard(c, isNew) {
  const out = [];
  if (!c.id) out.push(['err', 'The card needs an id']);
  else if (isNew && (current(c.id) || DRAFTS.has(c.id))) out.push(['err', `The id "${c.id}" is taken`]);
  if (!c.name) out.push(['err', 'The card needs a name']);
  if (!Array.isArray(c.comp) || !c.comp.length) out.push(['err', 'The Structure needs at least one icon']);
  else for (const x of c.comp) if (!COMP_ICONS.includes(x)) out.push(['err', `Structure: "${x}" is not an Element or power`]);
  if (c.lay !== undefined) {
    if (!Array.isArray(c.lay) || c.lay.length !== (c.comp || []).length) out.push(['warn', 'Layout: one grid position per Structure icon, or leave it empty']);
    else if (c.lay.some(x => !(x >= 1 && x <= 12)) || new Set(c.lay).size !== c.lay.length) out.push(['warn', 'Layout: positions 1 to 12, each used once']);
  }
  (c.fx || []).forEach(([k, t], i) => {
    if (!FX_LABEL[k]) out.push(['warn', `Line ${i + 1}: "${k}" has no line icon`]);
    for (const m of String(t).matchAll(/\{\{([\w-]+)\}\}/g)) if (!(EL_LABEL[m[1]] || ICONS[m[1]] || m[1] === 'spacer' || m[1] === 'nobr')) out.push(['warn', `Line ${i + 1}: no icon called {{${m[1]}}}`]);
  });
  if (!Array.isArray(c.effects)) out.push(['warn', 'No rules Effects: the game plays it as Structure only']);
  else c.effects.forEach((e, i) => checkEffect(e, i, out));
  if ((c.fx || []).length && Array.isArray(c.effects) && !c.effects.length) out.push(['warn', 'It has printed lines but no rules Effects']);
  return out;
}

// ---- plain words for an Effect ---------------------------------------------------------------------------------
const elWords = (v, all) => Array.isArray(v) ? v.map(x => EL_LABEL[x] || x[0].toUpperCase() + x.slice(1)).join(all ? ' and ' : ' or ') : JSON.stringify(v);
function condWords(c) {
  return Object.entries(c).map(([k, v]) => k === 'not' ? `not (${condWords(v)})` : COND_VALUE[k] === 'els' ? `${COND_WORDS[k]} ${elWords(v, k.endsWith('All'))}` : COND_VALUE[k] === 'num' ? COND_WORDS[k].replace('N', v).replace(/least$/, 'least ' + v)
    : v === true ? COND_WORDS[k] : v === false ? `not (${COND_WORDS[k]})` : `${k} ${JSON.stringify(v)}`).join(', ');
}
// a verb step in plain words: "pull 5 from deck, then replace this card from them"
const numWords = n => n == null ? '' : typeof n === 'number' ? String(n) : `(${n.of}${n.mul ? ' ×' + n.mul : ''}${n.div ? ' ÷' + n.div : ''}${n.max != null ? ', at most ' + numWords(n.max) : ''})`;
function verbWords(e) {
  const bits = [e.do, e.n != null ? numWords(e.n) : '', e.what || '', e.with ? 'with ' + elWords(e.with) : '', e.who ? '(' + e.who + ')' : '', e.from ? 'from ' + e.from : '', e.to ? 'as ' + e.to : '', e.pick === 'choose' ? '(choose)' : '', e.use != null ? 'using ' + e.use : ''].filter(Boolean);
  return bits.join(' ') + (e.then || []).map(t => ', then ' + verbWords(t)).join('');
}
function effectWords(e) {
  if (e.do) return `${WHEN[e.w] || e.w}${e.role ? ' (' + (e.role === 'pong' ? 'Puck' : 'Block') + ')' : ''}${e.during === 'pvp' ? ', in Power vs Power' : ''}${e.by ? ', by ' + e.by : ''}: ${e.instead ? 'instead, ' : ''}${verbWords(e)}${e.if ? ' · ' + condWords(e.if) : ''}${e.ifPuck ? ' · ' + condWords(e.ifPuck) : ''}`;
  if (e.is === 'gains') { const g = gainsSplit(e); return `${WHEN[e.w] || e.w}: gains ${g.amounts.map(([k, n]) => `+${n} ${EL_LABEL[k] || k}`).join(' ')}${g.per ? ' for each ' + g.per : ''}${e.if ? ' · ' + condWords(e.if) : ''}`; }
  const parts = [`${WHEN[e.w] || e.w}: ${e.k || e.is || '?'}`];
  if (e.add) parts.push(Object.entries(e.add).map(([k, n]) => `+${n} ${EL_LABEL[k] || k}`).join(' '));
  if (e.per) parts.push(`for each ${e.per}`);
  const rest = Object.keys(e).filter(k => !['w', 'k', 'do', 'is', 'add', 'per', 'if', 'ifPuck'].includes(k));
  if (rest.length) parts.push(rest.map(k => `${k} ${JSON.stringify(e[k])}`).join(', '));
  if (e.if) parts.push(condWords(e.if));
  if (e.ifPuck) parts.push(condWords(e.ifPuck));
  return parts.join(' · ');
}

// ---- library ---------------------------------------------------------------------------------------------------
function renderSetFilter() {
  const opts = [['all', `All sets (${ORIGINAL.size})`], ...SET_LIST.map(s => [s.code, `${s.name} (${s.cards.length})`]), ['mine', `My cards (${MINE.size})`]];
  q('#setFilter').innerHTML = opts.map(([v, l]) => `<option value="${esc(v)}"${v === ed.filter ? ' selected' : ''}>${esc(l)}</option>`).join('');
  q('#newSet').innerHTML = SET_LIST.map(s => `<option value="${esc(s.code)}">${esc(s.name)}</option>`).join('');
}
function renderLibrary() {
  const s = ed.search.trim().toLowerCase();
  const ids = allIds().filter(id => {
    const r = shownCard(id);
    if (ed.filter === 'mine' ? !(MINE.has(id) || DRAFTS.has(id)) : ed.filter !== 'all' && r.set !== ed.filter) return false;
    if (!s) return true;
    const c = r.card;
    return (c.id + ' ' + c.name + ' ' + (c.type || '') + ' ' + (c.fx || []).map(f => f[1]).join(' ') + ' ' + (c.comp || []).join(' ')).toLowerCase().includes(s);
  });
  q('#libCount').textContent = `${ids.length} card${ids.length === 1 ? '' : 's'}`;
  q('#lib').innerHTML = ids.map(id => {
    const r = shownCard(id), c = id === ed.id && ed.card ? ed.card : r.card, mine = MINE.has(id), added = !ORIGINAL.has(id), draft = DRAFTS.has(id) || (id === ed.id && isDirty());
    return `<li><button data-open="${esc(id)}" class="${id === ed.id ? 'on' : ''}"><span class="ln">${esc(c.name)}</span>`
      + `<span class="lc">${(c.comp || []).map(e => ic(e)).join('')}</span>`
      + `<span class="li">${esc(c.id === c.name ? r.set : c.id)}${added ? ' · <b class="tag new">new</b>' : mine ? ' · <b class="tag">edited</b>' : ''}${draft ? ' · <b class="tag draft">unsaved</b>' : ''}</span></button></li>`;
  }).join('') || '<li class="none">No cards match.</li>';
}

// ---- the open card ---------------------------------------------------------------------------------------------
// leaving a card with unsaved edits keeps them as a draft for this visit
function stashDraft() { if (ed.card && isDirty()) DRAFTS.set(ed.id, { set: ed.set, card: ed.card, isNew: ed.isNew }); else if (ed.id) DRAFTS.delete(ed.id); }
function openCard(id) {
  if (id === ed.id && ed.card) return;
  const r = shownCard(id); if (!r) return;
  if (id !== ed.id) stashDraft();
  ed.typing.clear();
  ed.id = id; ed.set = r.set; ed.card = clone(r.card); ed.isNew = !!r.isNew; ed.note = DRAFTS.has(id) ? 'Unsaved edits from earlier in this visit' : '';
  DRAFTS.delete(id);
  renderAll();
}
function newCard(fromCurrent) {
  const set = fromCurrent && ed.card ? ed.set : q('#newSet').value;
  const s = SET_LIST.find(x => x.code === set);
  const code = (s.cards.find(c => c.release) || {}).release;
  let id;
  const taken = x => current(x) || DRAFTS.has(x);
  if (code) { let n = s.cards.length + 1; const pad = String(s.cards.length).length < 2 ? 2 : String(s.cards.length).length; do id = `${code}-${String(n++).padStart(pad, '0')}`; while (taken(id)); }
  else { let n = 1; do id = `New card ${n++}`; while (taken(id)); }
  stashDraft(); ed.typing.clear();
  const base = fromCurrent && ed.card ? clone(ed.card) : { name: 'New card', type: (s.cards[0] || {}).type || 'Creature', rarity: 'Common', comp: ['power'], fx: [], effects: [] };
  base.id = id; if (!code && !fromCurrent) base.name = id;
  if (code && !base.release) base.release = code;
  ed.id = id; ed.set = set; ed.card = base; ed.isNew = true; ed.note = fromCurrent ? 'A copy, not saved yet' : 'A new card, not saved yet';
  renderAll();
}
const savedVersion = () => ed.isNew ? null : current(ed.id).card;
const isDirty = () => ed.card && (ed.isNew || !same(ed.card, savedVersion()));

function renderPreview() {
  const c = ed.card;
  if (!c) { q('#preview').innerHTML = '<p class="hint">Pick a card from the library, or start a new one.</p>'; q('#problems').innerHTML = ''; return; }
  // the card face reads art and flavour from their tables by id
  if (c.art) ART[c.id] = c.art; else delete ART[c.id];
  if (c.flavor) FLAVOR[c.id] = c.flavor; else delete FLAVOR[c.id];
  let face;
  try { face = cardHTML({ def: { ...c, comp: c.comp || [], fx: c.fx || [] }, uid: 0 }); } catch (e) { face = `<p class="bad">The card face can't be drawn: ${esc(e.message)}</p>`; }
  q('#preview').innerHTML = face;
  const orig = ORIGINAL.get(c.id);
  q('#status').innerHTML = [
    `<b>${esc(c.id)}</b> in ${esc((SET_LIST.find(s => s.code === ed.set) || {}).name || ed.set)}`,
    ed.isNew ? 'new, not saved' : isDirty() ? '<span class="dirty">unsaved changes</span>' : MINE.has(c.id) ? `saved in My cards ${esc(fmtTime(MINE.get(c.id).savedAt))}` : 'as in the sets',
    !ed.isNew && MINE.has(c.id) && orig && !same(MINE.get(c.id).card, orig.card) ? 'differs from the sets' : '',
    ed.note ? esc(ed.note) : '',
  ].filter(Boolean).join(' · ');
  const probs = checkCard(c, ed.isNew);
  q('#problems').innerHTML = probs.length ? probs.map(([k, m]) => `<li class="${k}">${esc(m)}</li>`).join('') : '<li class="ok">The card reads cleanly against the engine\'s vocabulary.</li>';
  const can = !!ed.db && ed.dbState === 'ready';
  q('#save').disabled = !can || !isDirty() || probs.some(p => p[0] === 'err');
  q('#revert').disabled = !(can && MINE.has(c.id) && !ed.isNew);
  if (!q('#revert').dataset.armed) q('#revert').textContent = ORIGINAL.has(c.id) ? 'Back to the sets version' : 'Delete from My cards';
  q('#discard').disabled = !isDirty();
}
const fmtTime = t => { try { return new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };

function renderForm() {
  const c = ed.card, f = q('#form');
  if (!c) { f.innerHTML = ''; return; }
  const field = (k, label, opts = {}) => `<label class="fld${opts.wide ? ' wide' : ''}"><span>${label}</span><input data-f="${k}" value="${esc(c[k] ?? '')}"${opts.ro ? ' readonly' : ''}></label>`;
  // a drop-down of every value the sets use, with Other… for a new one (typed in the box it opens)
  const choice = (k, label) => {
    const v = c[k] ?? '', vals = CHOICES[k], typing = ed.typing.has(k) || (v !== '' && !vals.includes(v));
    return `<label class="fld"><span>${label}</span><select data-fsel="${k}"><option value="">—</option>${vals.map(x => `<option${!typing && x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}<option value="${OTHER}"${typing ? ' selected' : ''}>Other…</option></select>`
      + `${typing ? `<input data-f="${k}" value="${esc(v)}" placeholder="new ${label.toLowerCase()}">` : ''}</label>`;
  };
  const other = {}; for (const k in c) if (!EDITOR_KNOWN_FIELDS.includes(k)) other[k] = c[k];
  const art = c.art || ['', 0, 0];
  f.innerHTML = `
  <section><h3>Card</h3><div class="row">
    ${field('name', 'Name', { wide: true })}${field('id', 'Id', { ro: !ed.isNew })}
    ${choice('type', 'Type')}${choice('rarity', 'Rarity')}${choice('level', 'Level')}${choice('release', 'Release')}${choice('rink', 'Rink')}
  </div>
  <div class="flags">${FLAGS.map(([k, l]) => `<label><input type="checkbox" data-flag="${k}"${c[k] ? ' checked' : ''}> ${l}</label>`).join('')}</div></section>

  <section><h3>Structure</h3>
    <div class="chips">${(c.comp || []).map((e, i) => `<button class="chip" data-comp-del="${i}" title="Remove">${ic(e)}<span>${esc(EL_LABEL[e] || e)}</span> ×</button>`).join('') || '<span class="hint">Add icons below.</span>'}</div>
    <div class="pal">${COMP_ICONS.map(e => `<button data-comp-add="${e}" title="Add ${esc(EL_LABEL[e])}">${ic(e)}</button>`).join('')}</div>
    <label class="fld"><span>Layout (grid positions 1–12, one per icon; empty = stacked)</span><input data-lay value="${esc((c.lay || []).join(', '))}"></label>
  </section>

  <section><h3>Printed lines</h3>
    ${(c.fx || []).map(([k, t], i) => `<div class="fxrow">
      <select data-fxk="${i}">${Object.keys(FX_LABEL).map(x => `<option value="${x}"${x === k ? ' selected' : ''}>${esc(FX_LABEL[x])} (${x})</option>`).join('')}${FX_LABEL[k] ? '' : `<option selected>${esc(k)}</option>`}</select>
      <textarea data-fxt="${i}" rows="2">${esc(t)}</textarea>
      <button data-fx-del="${i}" title="Remove line">×</button></div>`).join('')}
    <button data-fx-add>+ Line</button>
    <details class="icons"><summary>Icons (click to insert at the cursor)</summary><div class="pal">${Object.keys(ICONS).filter(k => !/^step_|^heldcards|^deckcards|^discards\d/.test(k)).sort((a, b) => (EL_LABEL[b] ? 1 : 0) - (EL_LABEL[a] ? 1 : 0)).map(k => `<button data-tok="${k}" title="{{${k}}}">${ic(k)}</button>`).join('')}</div></details>
    <label class="fld"><span>Flavour</span><textarea data-f="flavor" rows="2">${esc(c.flavor || '')}</textarea></label>
  </section>

  <section><h3>Rules Effects <small>what the engine does; the printed lines are only words</small></h3>
    ${(c.effects || []).map((e, i) => effectRow(e, i)).join('')}
    <button data-ef-add>+ Effect</button>
  </section>

  <section><h3>Art</h3><div class="row">
    <label class="fld wide"><span>Picture</span><select data-art="0"><option value="">None</option>${ART_PATHS.map(p => `<option${p === art[0] ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
    <label class="fld"><span>Offset</span><input type="number" data-art="1" value="${art[1] || 0}"></label>
    <label class="fld"><span>Zoom %</span><input type="number" data-art="2" value="${art[2] || 0}"></label>
  </div></section>

  <section><h3>Other fields <small>as JSON; the editor keeps them as they are</small></h3>
    <textarea data-other rows="${Math.min(8, 2 + Object.keys(other).length)}">${esc(Object.keys(other).length ? JSON.stringify(other, null, 1) : '{}')}</textarea><p class="bad" id="otherBad"></p>
  </section>`;
}
function effectRow(e, i) {
  const rest = {}; for (const k in e) if (!['w', 'k', 'do', 'is', 'add', 'per', 'if', 'ifPuck'].includes(k)) rest[k] = e[k];
  const condRows = (which, keys) => Object.entries(e[which] || {}).map(([k, v]) => `<div class="cond">
      <select data-ck="${i}:${which}:${esc(k)}">${keys.map(x => `<option${x === k ? ' selected' : ''}>${x}</option>`).join('')}${keys.includes(k) ? '' : `<option selected>${esc(k)}</option>`}</select>
      ${condInput(i, which, k, v)}<button data-cdel="${i}:${which}:${esc(k)}" title="Remove">×</button></div>`).join('');
  const per = e.is === 'gains' ? gainsSplit(e).per : e.per || '';
  return `<div class="ef" data-ef="${i}">
    <div class="efhead"><b>${i + 1}</b>
      <select data-ew="${i}">${Object.entries(WHEN).map(([w, l]) => `<option value="${w}"${w === e.w ? ' selected' : ''}>${w} · ${esc(l)}</option>`).join('')}${WHEN[e.w] ? '' : `<option selected>${esc(e.w)}</option>`}</select>
      <select data-ekindsel="${i}" aria-label="What it does"><optgroup label="Verbs">${VERBS.map(v => `<option value="do:${v}"${v === e.do ? ' selected' : ''}>${v}</option>`).join('')}</optgroup><optgroup label="Qualities">${QUALITIES.map(v => `<option value="is:${v}"${v === e.is ? ' selected' : ''}>${v}</option>`).join('')}</optgroup><optgroup label="Engine kinds (being retired)">${KIND_OPTIONS.map(k => `<option value="k:${esc(k)}"${!e.do && !e.is && k === e.k ? ' selected' : ''}>${esc(k)}</option>`).join('')}<option value="k:"${e.do || e.is || KNOWN_KINDS.has(e.k) ? '' : ' selected'}>New kind…</option></optgroup></select>
      ${e.do || e.is || KNOWN_KINDS.has(e.k) ? '' : `<input data-ekind="${i}" value="${esc(e.k || '')}" placeholder="new kind">`}
      <button data-ef-up="${i}" title="Move up"${i ? '' : ' disabled'}>↑</button><button data-ef-del="${i}" title="Remove Effect">×</button></div>
    <div class="row">
      <label class="fld"><span>Adds</span><input data-eadd="${i}" value="${esc((e.is === 'gains' ? gainsSplit(e).amounts : Object.entries(e.add || {})).map(([k, n]) => `${k} ${n}`).join(', '))}" placeholder="fire 2, power 1"></label>
      ${e.is === 'gains' ? `<label class="fld"><span>For each</span><select data-eper="${i}"><option value="">(once)</option>${GAIN_COUNTS.map(k => `<option${k === per ? ' selected' : ''}>${k}</option>`).join('')}${!per || GAIN_COUNTS.includes(per) ? '' : `<option selected>${esc(per)}</option>`}</select></label>` : ''}
    </div>
    <div class="conds"><span class="lab">If</span>${condRows('if', CONDITION_KEYS)}<button data-cadd="${i}:if">+ condition</button></div>
    ${e.w === 'IM' || e.ifPuck ? `<div class="conds"><span class="lab">If the Puck</span>${condRows('ifPuck', PUCK_CONDITION_KEYS)}<button data-cadd="${i}:ifPuck">+ Puck condition</button></div>` : ''}
    <label class="fld"><span>More (JSON: the kind's own settings)</span><input data-erest="${i}" value="${esc(Object.keys(rest).length ? JSON.stringify(rest) : '')}" placeholder="{}"></label>
    <p class="words">${esc(effectWords(e))}</p></div>`;
}
function condInput(i, which, k, v) {
  const t = COND_VALUE[k], key = `${i}:${which}:${esc(k)}`;
  if (t === 'bool') return `<select data-cv="${key}"><option value="true"${v === true ? ' selected' : ''}>yes</option><option value="false"${v === false ? ' selected' : ''}>no</option></select>`;
  if (t === 'num') return `<input type="number" data-cv="${key}" value="${esc(v)}">`;
  if (t === 'els') return `<input data-cv="${key}" value="${esc(Array.isArray(v) ? v.join(', ') : JSON.stringify(v))}" placeholder="fire, cold or a Turning">`;
  return `<input data-cv="${key}" data-json value="${esc(JSON.stringify(v))}">`;
}

function renderAll() { renderLibrary(); renderForm(); renderPreview(); }

// ---- editing ---------------------------------------------------------------------------------------------------
const parseList = s => s.split(/[,\s]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
function setCond(i, which, k, raw, el) {
  const e = ed.card.effects[i], t = COND_VALUE[k];
  let v;
  if (el && el.dataset.json !== undefined) { try { v = JSON.parse(raw); } catch { return; } }
  else v = t === 'bool' ? raw === 'true' : t === 'num' ? Number(raw) : parseList(raw);
  e[which] = { ...(e[which] || {}), [k]: v };
}
function onInput(ev) {
  const t = ev.target, c = ed.card; if (!c) return;
  const d = t.dataset;
  if (d.f) { const v = t.value; if (d.f === 'id') { c.id = v.trim(); ed.id = c.id; } else if (v === '' && d.f !== 'name') delete c[d.f]; else c[d.f] = v; }
  else if (d.flag) { if (t.checked) c[d.flag] = true; else if (ORIGINAL.has(c.id) && ORIGINAL.get(c.id).card[d.flag] === false) c[d.flag] = false; else delete c[d.flag]; }
  else if (d.lay !== undefined) { const v = t.value.split(/[,\s]+/).filter(Boolean).map(Number); if (v.length) c.lay = v; else delete c.lay; }
  else if (d.fxk) c.fx[+d.fxk][0] = t.value;
  else if (d.fxt) c.fx[+d.fxt][1] = t.value;
  else if (d.art) { const a = c.art ? [...c.art] : ['', 0, 0]; a[+d.art] = +d.art ? Number(t.value) || 0 : t.value; if (a[0]) c.art = a; else delete c.art; }
  else if (d.other !== undefined) {
    let o; try { o = JSON.parse(t.value || '{}'); } catch (e) { q('#otherBad').textContent = 'Not valid JSON yet: ' + e.message; return; }
    q('#otherBad').textContent = '';
    for (const k in c) if (!EDITOR_KNOWN_FIELDS.includes(k)) delete c[k];
    for (const k in o) if (!EDITOR_KNOWN_FIELDS.includes(k)) c[k] = o[k];
  }
  else if (d.ew) { c.effects[+d.ew].w = t.value; if (ev.type === 'change') { renderForm(); } }
  else if (d.ekind) c.effects[+d.ekind].k = t.value.trim();
  else if (d.fsel) {
    if (t.value === OTHER) ed.typing.add(d.fsel);
    else { ed.typing.delete(d.fsel); if (t.value) c[d.fsel] = t.value; else delete c[d.fsel]; }
    if (ev.type === 'change') renderForm();
  }
  else if (d.ekindsel !== undefined) {
    const e = c.effects[+d.ekindsel], [kind, v] = [t.value.slice(0, t.value.indexOf(':')), t.value.slice(t.value.indexOf(':') + 1)];
    if (kind === 'do') { e.do = v; delete e.k; delete e.is; } else if (kind === 'is') { e.is = v; delete e.k; delete e.do; delete e.then; delete e.per; } else { e.k = v; delete e.do; delete e.is; delete e.then; }
    if (ev.type === 'change') renderForm();
  }
  else if (d.eadd) { const o = {}; for (const part of t.value.split(',')) { const m = part.trim().match(/^([a-z]+)\s*[: ]\s*(-?\d+)$/i); if (m) o[m[1].toLowerCase()] = Number(m[2]); else if (part.trim()) o[part.trim()] = NaN; } const e = c.effects[+d.eadd]; if (!Object.keys(o).length) delete e.add; else e.add = e.is === 'gains' ? gainsJoin(Object.entries(o), gainsSplit(e).per) : o; }
  else if (d.eper) { const e = c.effects[+d.eper]; if (e.is === 'gains') e.add = gainsJoin(gainsSplit(e).amounts, t.value.trim()); else if (t.value.trim()) e.per = t.value.trim(); else delete e.per; }
  else if (d.erest) {
    const i = +d.erest, e = c.effects[i]; let o;
    try { o = t.value.trim() ? JSON.parse(t.value) : {}; } catch { return; }
    for (const k in e) if (!['w', 'k', 'do', 'is', 'add', 'per', 'if', 'ifPuck'].includes(k)) delete e[k];
    Object.assign(e, o);
  }
  else if (d.cv) { const [i, which, k] = d.cv.split(':'); setCond(+i, which, k, t.value, t); }
  else if (d.ck && ev.type === 'change') {
    const [i, which, k] = d.ck.split(':'); const e = c.effects[+i], o = {};
    for (const [kk, vv] of Object.entries(e[which])) o[kk === k ? t.value : kk] = kk === k ? (COND_VALUE[t.value] === 'bool' ? true : COND_VALUE[t.value] === 'num' ? 1 : []) : vv;
    e[which] = o; renderForm();
  }
  else return;
  // refresh the plain words under an Effect without redrawing the form (keeps the cursor)
  const box = t.closest('.ef');
  if (box) box.querySelector('.words').textContent = effectWords(c.effects[+box.dataset.ef]);
  renderPreview();
  if (d.f === 'name') renderLibrary();
}
function onClick(ev) {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset, c = ed.card;
  if (d.open !== undefined) { openCard(d.open); return; }
  if (!c) return;
  if (d.compAdd) { c.comp = [...(c.comp || []), d.compAdd]; }
  else if (d.compDel !== undefined) { c.comp.splice(+d.compDel, 1); if (c.lay) c.lay.splice(+d.compDel, 1); }
  else if (d.fxAdd !== undefined) { c.fx = [...(c.fx || []), ['continuous', '']]; }
  else if (d.fxDel !== undefined) c.fx.splice(+d.fxDel, 1);
  else if (d.tok) { insertToken(d.tok); return; }
  else if (d.efAdd !== undefined) c.effects = [...(c.effects || []), { w: 'C', is: 'gains', add: { power: 1 } }];
  else if (d.efDel !== undefined) c.effects.splice(+d.efDel, 1);
  else if (d.efUp !== undefined) { const i = +d.efUp; [c.effects[i - 1], c.effects[i]] = [c.effects[i], c.effects[i - 1]]; }
  else if (d.cadd) { const [i, which] = d.cadd.split(':'); const keys = which === 'if' ? CONDITION_KEYS : PUCK_CONDITION_KEYS; const e = c.effects[+i]; const k = keys.find(x => !(e[which] || {})[x]); if (!k) return; e[which] = { ...(e[which] || {}), [k]: COND_VALUE[k] === 'bool' ? true : COND_VALUE[k] === 'num' ? 1 : COND_VALUE[k] === 'cond' ? {} : [] }; }
  else if (d.cdel) { const [i, which, k] = d.cdel.split(':'); const e = c.effects[+i]; delete e[which][k]; if (!Object.keys(e[which]).length) delete e[which]; }
  else return;
  renderForm(); renderPreview();
}
function insertToken(k) {
  const ta = ed.fxFocus && document.contains(ed.fxFocus) ? ed.fxFocus : qa('[data-fxt]').pop();
  if (!ta) { ed.card.fx = [...(ed.card.fx || []), ['continuous', `{{${k}}}`]]; renderForm(); renderPreview(); return; }
  const s = ta.selectionStart ?? ta.value.length, e = ta.selectionEnd ?? s, tok = `{{${k}}}`;
  ta.value = ta.value.slice(0, s) + tok + ta.value.slice(e);
  ta.focus(); ta.selectionStart = ta.selectionEnd = s + tok.length;
  ta.dispatchEvent(new Event('input', { bubbles: true }));
}

// ---- My cards (the page's database) ----------------------------------------------------------------------------
async function connect() {
  let db = null;
  try { db = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('db') : null; } catch { db = null; }
  if (!db) { ed.dbState = 'none'; showDb(); return; }
  ed.db = db;
  const timer = setTimeout(() => { if (ed.dbState === 'connecting') { ed.dbState = 'slow'; showDb(); } }, 10000);
  db.collection('cards').onSnapshot(snap => {
    if (!snap.metadata.fromCache) clearTimeout(timer);
    MINE.clear();
    for (const doc of snap.docs) { const v = doc.data(); if (v && v.card && v.card.id && v.set) MINE.set(v.card.id, { set: v.set, card: v.card, savedAt: v.savedAt }); }
    ed.dbState = 'ready'; showDb(); renderSetFilter(); renderLibrary(); renderPreview();
  }, err => { clearTimeout(timer); ed.dbState = 'error:' + err.code; showDb(); renderPreview(); });
}
function showDb() {
  const m = { connecting: 'Connecting to My cards…', slow: 'My cards can\'t be reached yet.', none: 'My cards isn\'t available in this view: edits last until the page closes; export them to keep them.', ready: `My cards: ${MINE.size} saved` };
  q('#dbState').textContent = m[ed.dbState] || 'My cards stopped answering. Export your edits to keep them.';
}
async function save() {
  const c = ed.card; if (!c || !ed.db) return;
  const body = { set: ed.set, card: clone(c), savedAt: new Date().toISOString(), from: SETS_SOURCE.commit };
  q('#save').disabled = true;
  try { await ed.db.collection('cards').doc(docId(c.id)).set(body); ed.isNew = false; ed.note = 'Saved'; MINE.set(c.id, body); }
  catch (e) { ed.note = e.code === 'invalid_argument' ? 'You can view My cards but not save to it' : `Not saved (${e.code || e.message})`; }
  renderAll();
}
async function revert() {
  const c = ed.card; if (!c || !ed.db || !MINE.has(c.id)) return;
  const b = q('#revert');   // a second click confirms
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Click again to confirm'; setTimeout(() => { delete b.dataset.armed; renderPreview(); }, 4000); return; }
  delete b.dataset.armed;
  try { await ed.db.collection('cards').doc(docId(c.id)).delete(); MINE.delete(c.id); } catch (e) { ed.note = `Not changed (${e.code || e.message})`; renderPreview(); return; }
  if (ORIGINAL.has(c.id)) openCard(c.id); else { ed.id = ed.card = null; renderAll(); }
}

// ---- export in the sets format ---------------------------------------------------------------------------------
const cardLine = c => ' ' + JSON.stringify(c);
function setFile(code) {
  const s = SET_LIST.find(x => x.code === code);
  const cards = s.cards.map(c => (MINE.get(c.id) || { card: c }).card);
  for (const [id, r] of MINE) if (r.set === code && !ORIGINAL.has(id)) cards.push(r.card);
  return '[\n' + cards.map(cardLine).join(',\n') + '\n]\n';
}
function showExport(kind) {
  let title, text, name;
  if (kind === 'card') { title = `${ed.card.name}: its line in sets/${ed.set}/cards.json`; text = cardLine(ed.card).trim(); name = `${ed.card.id}.json`; }
  else if (kind === 'set') { const code = ed.filter !== 'all' && ed.filter !== 'mine' ? ed.filter : ed.set || SET_LIST[0].code; title = `sets/${code}/cards.json with My cards applied`; text = setFile(code); name = 'cards.json'; }
  else { title = 'All of My cards, for tools/import-my-cards.mjs in the sets repository'; text = [...MINE.values()].map(r => JSON.stringify({ set: r.set, card: r.card, savedAt: r.savedAt })).join('\n') + '\n'; name = 'my-cards.jsonl'; }
  q('#exTitle').textContent = title;
  q('#exText').value = text;
  q('#exDownload').setAttribute('download', name);
  q('#exDownload').href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  q('#export').showModal();
}

// ---- start -----------------------------------------------------------------------------------------------------
function start() {
  q('#source').textContent = `Sets from ${SETS_SOURCE.repo} at ${SETS_SOURCE.commit.slice(0, 7)}`;
  renderSetFilter(); renderAll(); showDb();
  q('#setFilter').addEventListener('change', e => { ed.filter = e.target.value; renderLibrary(); });
  q('#search').addEventListener('input', e => { ed.search = e.target.value; renderLibrary(); });
  q('#form').addEventListener('input', onInput);
  q('#form').addEventListener('change', onInput);
  q('#form').addEventListener('focusin', e => { if (e.target.dataset.fxt !== undefined) ed.fxFocus = e.target; });
  document.addEventListener('click', onClick);
  q('#newBtn').addEventListener('click', () => newCard(false));
  q('#copyBtn').addEventListener('click', () => ed.card && newCard(true));
  q('#save').addEventListener('click', save);
  q('#revert').addEventListener('click', revert);
  q('#discard').addEventListener('click', () => { DRAFTS.delete(ed.id); if (ed.isNew) { ed.id = ed.card = null; renderAll(); } else { const id = ed.id; ed.id = null; ed.card = null; openCard(id); } });
  q('#exCard').addEventListener('click', () => ed.card && showExport('card'));
  q('#exSet').addEventListener('click', () => showExport('set'));
  q('#exMine').addEventListener('click', () => showExport('mine'));
  q('#exClose').addEventListener('click', () => q('#export').close());
  q('#exCopy').addEventListener('click', async () => { const t = q('#exText'); t.select(); try { await navigator.clipboard.writeText(t.value); q('#exCopy').textContent = 'Copied'; } catch { q('#exCopy').textContent = 'Selected: press Ctrl+C'; } setTimeout(() => { q('#exCopy').textContent = 'Copy'; }, 2000); });
  window.addEventListener('beforeunload', e => { if (isDirty() || DRAFTS.size) e.preventDefault(); });
  const first = SET_LIST[0].cards[0]; if (first) openCard(first.id);
  connect();
}
start();
