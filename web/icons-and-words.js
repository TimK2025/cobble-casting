// ── Icons & words (Tim, 2026-11-27) ──────────────────────────────────────────────────────────────
// One glossary, used twice: as a screen in the tutorial intro (and in the Rules), and to put each word's icon
// in front of it wherever the tutorial uses it — intro screens, Coach Hollis's tips, the play-by-play and the prompts.
// [icon, term, meaning, pattern for the word in running text (null: glossary only)]
const TUT_GLOSSARY = [
  ['The Rally', [
    ['pong', 'Puck', 'The Cob sent at a player.', 'Pucks?'],
    ['block', 'Block', 'The Cob you Cobble to stop a Puck.', 'Block(?:s|ed|ing)?'],
    ['collide', 'Collide', 'Puck meets Block. Total Power — or an Effect — decides what happens.', 'Collid(?:e|es|ed|ing)'],
    ['collect', 'Collect', 'When a Rally ends, everyone who didn\'t Take the Hit sets one card aside. It scores its Base Power at the end.', 'Collect(?:s|ed|ing|ion)?'],
    ['held', 'Hand', 'The cards you hold.', '[Hh]ands?'],
    ['deck', 'Deck', 'Where cards are drawn from.', '[Dd]eck'],
    ['discarddeck', 'Discards', 'The discard pile.', 'Discards|discard pile'],
    ['draw', 'Draw', 'Take the top card of the deck into your hand.', '[Dd]raw(?:s|n|ing)?|[Dd]rew'],
    ['discard', 'Discard', 'Put a card from your hand onto the Discards.', '[Dd]iscard(?:ed|ing)?'],
  ]],
  ['Cards and Cobs', [
    ['cob', 'Cob', 'Two or more cards Cobbled together. It plays as one thing — as a Puck or a Block.', 'Cobs?'],
    ['corecard', 'Core', 'The top card of a Cob. Its icons and Effects all count.', 'Core(?: card)?'],
    ['modifiers', 'Modifier', 'Any card added to the Core: a Strengthen, an Enhance or a Boost.', 'Modifiers?'],
    ['strengthened', 'Strengthen', 'Tucked under the Core. Adds its icons; its Effects never count.', 'Strengthen(?:s|ed|ing)?'],
    ['enhance', 'Enhance', 'Tucked below with its Effect showing. Adds its Effect, not its icons.', 'Enhance(?:s|d)?'],
    ['boost', 'Boost', 'Played face down: no icons, no Effects — but cards that count Boosts grow stronger.', 'Boost(?:s|ed)?'],
    ['power', 'Raw Power', 'Adds 1 power, but no Element.', 'Raw Power'],
    ['anyelement', 'Any Element', 'Counts as every Element at once. Adds 1 power.', 'Any Element'],
    ['totalpower', 'Total Power', 'Every icon in the Cob, plus what its Effects add.', 'Total Powers?'],
  ]],
  ['Effects', [
    ['continuous', 'Always', 'Works the whole time the card is in a Cob.', 'Always'],
    ['play', 'Play', 'Works once, as the card lands — then forget it.', 'On-Play|Play(?= Effects?)'],
    ['triggered', 'Triggered', 'Watches for its trigger, then does its Effect.', 'Triggered'],
    ['collide', 'Collide', 'The moment the Puck and the Block meet.', 'Collides?(?! Effects)'],
    ['optional', 'Optional', 'You choose whether to do it.', null],
    ['incoming', 'Incoming', 'On a Puck: works as it arrives at the Receiver.', 'Incoming'],
    ['immediate', 'Immediate', 'On a Block: happens first, before anything else.', 'Immediate'],
    ['unblockable', 'Unblockable', 'The Puck passes any Block.', 'Unblockable'],
    ['destroy', 'Destroy', 'Removes a Cob. A Destroyed Cob doesn\'t compare power at all.', 'Destroy(?:s|ed|ing)?'],
    ['redirect', 'Redirect', 'Send the Puck on to a player of your choice.', 'Redirect(?:s|ed|ing)?'],
    ['deflect', 'Deflect', 'The Puck bounces to the player holding the most cards.', 'Deflect(?:s|ed|ing)?'],
    ['replace', 'Replace', 'Swap a card for a new one.', 'Replace(?:s|d|ment)?'],
    ['pull', 'Pull', 'Look at several cards from the deck or the Discards and use some of them.', 'Pull(?:s|ed)?'],
    ['replay', 'Replay', 'Cobble the Cob again with new cards.', 'Replay(?:s|ed)?'],
    ['reveal', 'Reveal', 'Turn cards face up for everyone to see.', 'Reveal(?:s|ed)?'],
    ['place', 'Place', 'Put a card into a Cob as a Modifier.', null],
    ['opposing', 'Opposing', 'The other Cob in the Collide.', 'Opposing'],
    ['witharrow', 'With', 'Only if this Cob has that Element.', null],
    ['withoutarrow', 'Without', 'Only if this Cob doesn\'t have that Element.', null],
    ['each', 'Each', 'Once for every one of them.', null],
    ['thiscard', 'This card', 'The card the Effect is printed on.', null],
    ['thiscreation', 'This Cob', 'The Cob that card is in.', null],
  ]],
];
function tutGlossaryHTML(opts = {}) {
  const row = ([k, term, def]) => `<div class="tut-el tut-gl">${ic(k)}<b>${esc(term)}</b><span>${esc(def)}</span></div>`;
  const els = ['fire', 'water', 'air', 'earth', 'cold', 'light', 'darkness', 'life', 'mind', 'time', 'space', 'force', 'fate'];
  return `${opts.intro === false ? '' : '<p>Every game word with an icon. From here on, the icon sits beside the word wherever it comes up — in my tips, the play-by-play at the top and the prompts.</p>'}
    <div class="tut-turn"><div class="tut-turn-h">The 13 Elements</div><div class="tut-gl-els">${els.map(el => `<span>${ic(el)}<small>${esc(EL_LABEL[el] || el)}</small></span>`).join('')}</div></div>
    ${TUT_GLOSSARY.map(([h, rows]) => `<div class="tut-turn"><div class="tut-turn-h">${esc(h)}</div>${rows.map(row).join('')}</div>`).join('')}`;
}
// Tim (2026-11-27): the full glossary at once was overwhelming. The icons are introduced in small sets instead, each
// where it first matters — a few on the intro screens, the rest in Hollis's tips as those moments come up in play —
// and a word gets its icon only once its icon has been introduced. The full glossary stays in the Rules reference.
const TUT_ELS = ['fire', 'water', 'air', 'earth', 'cold', 'light', 'darkness', 'life', 'mind', 'time', 'space', 'force', 'fate'];
const TUT_ICON_SETS = {
  'intro:Welcome to the Rink': ['pong', 'block', 'collide'],
  'intro:The Elements': [...TUT_ELS, 'power', 'anyelement'],   // that screen is itself the reference: no extra strip
  'intro:A Cob': ['cob', 'corecard', 'modifiers', 'strengthened', 'enhance', 'boost', 'totalpower'],
  'intro:The Rally': ['held', 'deck', 'draw'],
  'intro:Winning': ['collect'],
  fx2: ['continuous', 'play', 'triggered', 'optional', 'witharrow', 'withoutarrow', 'each', 'thiscard', 'thiscreation'],
  block: ['held', 'deck', 'draw'],
  collect: ['collect'],
  fx3: ['destroy', 'opposing'],
  fx4: ['unblockable', 'immediate', 'incoming', 'redirect', 'deflect', 'replace', 'pull', 'replay', 'reveal', 'place', 'discard', 'discarddeck'],
  'o:redirect': ['redirect'], 'o:deflect': ['deflect'], 'o:pongDestroyed': ['destroy'], 'o:blockDestroyed': ['destroy'], 'o:both': ['destroy'], 'o:unblockable': ['unblockable'],
};
const TUT_NO_STRIP = new Set(['intro:The Elements']);
const TUT_GL_BY_KEY = (() => { const m = {}; TUT_GLOSSARY.forEach(([, rows]) => rows.forEach(r => { m[r[0]] = r; })); return m; })();
// which icons you've met so far: the intro screens up to the one you're on (all of them once the game is on), plus every tip shown
function tutKnown() {
  const k = new Set(), add = id => (TUT_ICON_SETS[id] || []).forEach(x => k.add(x));
  const paging = TUT.inIntro, set = TUT.pageSet || 'intro', at = TUT.introAt ?? -1;
  TUT_INTRO.forEach(([t], i) => { if (!paging || set !== 'intro' || i <= at) add('intro:' + t); });
  const betweenAll = TUT.active && !paging && TUT.stage === 2;
  TUT_BETWEEN.forEach(([t], i) => { if (betweenAll || (paging && set === 'between' && i <= at)) add('intro:' + t); });
  if (TUT.active && !paging) TUT.seen.forEach(add);
  if (paging && set === 'between' && TUT.carry) TUT.carry.forEach(add);
  return k;
}
// the "New icons" strip for a screen or tip: only the ones you haven't been shown yet
function tutNewIcons(id) {
  if (TUT_NO_STRIP.has(id)) { (TUT_ICON_SETS[id] || []).forEach(k => TUT.shown.add(k)); return ''; }
  const keys = (TUT_ICON_SETS[id] || []).filter(k => !TUT.shown.has(k));
  if (!keys.length) return '';
  keys.forEach(k => TUT.shown.add(k));
  return `<div class="tut-newic"><div class="tut-turn-h">New ${keys.length > 1 ? 'icons' : 'icon'}</div>${keys.map(k => { const r = TUT_GL_BY_KEY[k] || [k, EL_LABEL[k] || k, EL_GLOSS[k] || '']; return `<div class="tut-el tut-gl">${ic(k)}<b>${esc(r[1])}</b><span>${esc(r[2])}</span></div>`; }).join('')}</div>`;
}
TUT.shown = new Set();

// the words to mark: glossary terms, plus the 13 Elements by name (capitalised, so "time" and "light" stay plain English)
const TUT_WORDS = (() => {
  const list = [];
  TUT_GLOSSARY.forEach(([, rows]) => rows.forEach(([k, , , pat]) => { if (pat) list.push([k, pat]); }));
  ['fire', 'water', 'air', 'earth', 'cold', 'light', 'darkness', 'life', 'mind', 'time', 'space', 'force', 'fate'].forEach(el => list.push([el, EL_LABEL[el] || (el[0].toUpperCase() + el.slice(1))]));
  list.sort((a, b) => b[1].length - a[1].length);   // longer phrases first: "Raw Power" before "Power", "Unblockable" before "Block"
  const src = `(?<![\\w-])(?:${list.map(x => `(${x[1]})`).join('|')})(?![\\w-])`;
  return { keys: list.map(x => x[0]), re: new RegExp(src, 'g'), has: new RegExp(src) };
})();
const TUT_SKIP = 'button, .card, svg, input, textarea, select, .ic, .ic-txt, .tut-gl, .tut-gl-els, .tut-el, .mp-badge, .hollis, .tut-n, .stack-wrap, .crea, .bs-card, .bs-o, .hand, .tut-w, .tut-cobble, .tut-cp, .tut-anypos, .hk, .tut-rink, .tut-rally, .tut-roles, script, style';
// is there already an icon for this word right in front of it?
function tutIconBefore(node, key) {
  for (let n = node; n; n = n.parentNode) {
    let p = n.previousSibling;
    while (p && p.nodeType === 3 && !p.textContent.trim()) p = p.previousSibling;
    if (p) return p.nodeType === 1 && p.matches('.ic, .ic-txt') && p.dataset.el === key;
    if (!n.parentNode || n.parentNode.nodeType !== 1 || /^(P|LI|DIV|SECTION|TD)$/.test(n.parentNode.tagName)) return false;
  }
  return false;
}
// Tim (2026-11-28): in prose, icons only for words whose icons are printed on cards (B), and each only at its first
// mention on a screen or tip (A). Captions — the play-by-play bar, prompts and Cobble sheet — keep every icon.
const TUT_PROSE_SKIP = new Set(['cob', 'collect', 'corecard', 'enhance', 'boost']);
function tutIconize(root, known = tutKnown(), prose = false) {
  if (!root || !known.size) return;
  const used = new Set(prose ? [...root.querySelectorAll('.tut-w .ic')].map(e => e.dataset.el) : []);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: t => (t.parentElement && !t.parentElement.closest(TUT_SKIP) && TUT_WORDS.has.test(t.textContent)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
  const nodes = []; for (let t; (t = walker.nextNode());) nodes.push(t);
  nodes.forEach(t => {
    const s = t.textContent, frag = document.createDocumentFragment(); let last = 0, m, changed = false;
    TUT_WORDS.re.lastIndex = 0;
    while ((m = TUT_WORDS.re.exec(s))) {
      const key = TUT_WORDS.keys[m.slice(1).findIndex(x => x !== undefined)];
      if (!known.has(key) || (prose && (TUT_PROSE_SKIP.has(key) || used.has(key)))) continue;   // not introduced yet, not on cards, or already shown here: plain word
      if (prose) used.add(key);
      const before = s.slice(last, m.index);
      // skip when the same icon already stands right before the word
      const dup = !before.trim() && last === 0 ? tutIconBefore(t, key) : false;
      if (before) frag.appendChild(document.createTextNode(before));
      if (dup) frag.appendChild(document.createTextNode(m[0]));
      else {   // icon and word stay together on one line
        const w = document.createElement('span'); w.className = 'tut-w'; w.innerHTML = ic(key, 'in tut-wi'); w.appendChild(document.createTextNode(m[0])); frag.appendChild(w); changed = true;
      }
      last = m.index + m[0].length;
    }
    if (!changed) return;
    if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
    t.parentNode.replaceChild(frag, t);
  });
}
const tutGameOn = () => TUT.active && UI.game && UI.game === TUT.game && !UI.game.over;
// the tutorial's screens and tips, and anything that opens while the practice game is on
const modesOpenModal0 = openModal;
openModal = function (title, html) {
  try {
    let id = null; TUT.inIntro = /^Tutorial · /.test(title);
    if (TUT.inIntro) { const pages = TUT_SETS[TUT.pageSet || 'intro'](); TUT.introAt = pages.findIndex(([t]) => t === title.slice(11)); if (TUT.introAt === 0 && (TUT.pageSet || 'intro') === 'intro') TUT.shown = new Set(); id = 'intro:' + title.slice(11); }
    else if (/^Coach Hollis · /.test(title) && TUT.active && UI.game === TUT.game) id = [...TUT.seen].pop();
    const strip = id ? tutNewIcons(id) : '';
    if (strip) { const at = html.lastIndexOf('<div class="row">'); html = at >= 0 ? html.slice(0, at) + strip + html.slice(at) : html + strip; }
  } catch (e) { console.error('Tutorial icons', e); }
  modesOpenModal0(title, html);
  const body = $('#modal .sheet-body');
  if (body && (tutGameOn() || body.querySelector('.tut, .tut-done, .mp-coach'))) { try { tutIconize(body, undefined, true); } catch (e) { console.error('Tutorial icons', e); } }
};
const modesCoach0 = coachPanel;
coachPanel = function (title, html) { try { html += tutNewIcons([...TUT.seen].pop()); } catch (e) {} modesCoach0(title, html); try { tutIconize(document.querySelector('#coachPanel .tut'), undefined, true); } catch (e) {} };
// the play-by-play and the prompt, while the practice game is on
const modesNow0 = renderNow, modesPrompt0 = renderPrompt;
const tutIconAll = sel => { if (!tutGameOn()) return; try { const k = tutKnown(); document.querySelectorAll(sel).forEach(el => tutIconize(el, k)); } catch (e) { console.error('Tutorial icons', e); } };
renderNow = function (...a) { const r = modesNow0(...a); tutIconAll('#now .now-text, #stageNow .now-text'); return r; };
renderPrompt = function (...a) { const r = modesPrompt0(...a); tutIconAll('#decide h3, #decide p, #decide .muted, #decide label, #decide .waiting'); return r; };
// the phone's Cobble sheet (its headings and hints; the cards themselves keep their own icons)
const modesBS0 = renderBuildSheet;
renderBuildSheet = function (...a) { const r = modesBS0(...a); tutIconAll('#buildSheet'); return r; };



