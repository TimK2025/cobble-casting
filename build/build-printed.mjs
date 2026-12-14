// Builds dist/printed.html: every card's printed lines today (its `fx` in the sets) beside the lines written from its
// Effects by narrate/printed.js, so the templates can be tuned against today's wording.
// Usage: node build/build-printed.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SETS, SETS_SOURCE } from '../cards/index.js';
import { printedLines } from '../narrate/printed.js';
import { fxKind, fxText, colorEl, esc, FX_LABEL } from '../web/card-face.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(root, p), 'utf8');
const inline = css => css.replace(/\{\{asset:([^:}]+):([^}]+)\}\}/g,
  (_, mime, p) => `data:${mime};base64,${readFileSync(join(root, p)).toString('base64')}`);

// the same words, ignoring spacing, the closing full stop and letter case
const norm = t => t.replace(/\{\{(spacer|nobr)\}\}/g, ' ').replace(/\}\}\s+/g, '}}').replace(/\s+([,.])/g, '$1')
  .replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim().toLowerCase();
const rows = [];
for (const s of SETS) for (const c of s.cards) {
  if (!c.effects && !(c.fx || []).length) continue;
  const today = c.fx || [], gen = printedLines(c.effects || []);
  const words = JSON.stringify(today.map(l => norm(l[1]))) === JSON.stringify(gen.map(l => norm(l[1])));
  const kinds = JSON.stringify(today.map(l => FX_LABEL[l[0]] || l[0])) === JSON.stringify(gen.map(l => FX_LABEL[l[0]] || l[0]));
  const status = !c.effects ? 'noeffects' : words && kinds ? 'same' : words ? 'marker' : 'words';
  rows.push({ set: s, c, today, gen, status });
}
const count = k => rows.filter(r => r.status === k).length;
const line = ([t, txt]) => `<div class="fx"><span class="fxkind">${fxKind(t)}</span><span class="fxt">${colorEl(fxText(txt))}</span><span class="lt">${esc(FX_LABEL[t] || t)}</span></div>`;
const LABEL = { same: 'Same', marker: 'Marker differs', words: 'Words differ', noeffects: 'No Effects' };
const body = rows.map(r => `<tr class="r-${r.status}">
  <th><b>${esc(r.c.name || r.c.id)}</b><small>${esc(r.set.name)}${r.set.kind === 'overlay' ? ' (Bank games only)' : ''}</small><span class="chip ${r.status}">${LABEL[r.status]}</span>
    <details><summary>Effects</summary><pre>${esc((r.c.effects || []).map(e => JSON.stringify(e)).join('\n'))}</pre></details></th>
  <td>${r.today.map(line).join('') || '<i class="none">no printed lines</i>'}</td>
  <td>${r.gen.map(line).join('') || '<i class="none">no lines</i>'}</td></tr>`).join('\n');

const css = `
:root { color-scheme: light; }
body { margin: 0; font: 15px/1.4 'Alegreya Sans', system-ui, sans-serif; color: #241c22; background: #f4efe6; }
header { padding: 20px 24px 8px; max-width: 1200px; }
h1 { font-size: 24px; margin: 0 0 6px; }
header p { margin: 4px 0; max-width: 820px; }
.filters { position: sticky; top: 0; z-index: 2; background: #f4efe6; padding: 10px 24px; border-bottom: 1px solid #d8cdbb; display: flex; gap: 8px; flex-wrap: wrap; }
.filters input { font: inherit; font-size: 16px; padding: 5px 12px; border: 1px solid #b9a98f; border-radius: 16px; min-width: 220px; background: #fff; color: #241c22; }
.filters button { font: inherit; border: 1px solid #b9a98f; background: #fffaf1; color: #241c22; border-radius: 16px; padding: 4px 12px; cursor: pointer; }
.filters button.on { background: #3b2d3a; color: #fff; border-color: #3b2d3a; }
table { border-collapse: collapse; width: 100%; max-width: 1300px; margin: 0 0 40px; }
th, td { vertical-align: top; padding: 10px 12px; border-bottom: 1px solid #ddd2c0; text-align: left; }
thead th { position: sticky; top: 46px; background: #e9e0d0; font-size: 13px; text-transform: uppercase; letter-spacing: .04em; z-index: 1; }
tbody th { width: 210px; font-weight: normal; }
tbody th b { display: block; font-size: 16px; }
tbody th small { display: block; color: #6d5f68; }
td { width: 42%; background: #fffdf8; }
.chip { display: inline-block; margin-top: 4px; font-size: 12px; padding: 1px 8px; border-radius: 10px; background: #e5e5e5; }
.chip.same { background: #dcefd8; } .chip.marker { background: #f6e7bd; } .chip.words { background: #f5d3cc; } .chip.noeffects { background: #dfe3f1; }
details { margin-top: 6px; font-size: 12px; } pre { white-space: pre-wrap; font-size: 11px; margin: 4px 0 0; color: #4a3f47; }
.fx { display: grid; grid-template-columns: 2.6em 1fr; gap: 6px; align-items: center; padding: 4px 0; font-size: 15px; }
.fx + .fx { border-top: 1px solid #e6dccb; }
.fxkind { display: grid; place-items: center; }
.fxkind .ic.fxi { width: calc(var(--ar, 1) * 2.1em); height: 2.1em; margin: 0; }
.fxk { font-size: 10px; background: #eee; padding: 1px 3px; border-radius: 3px; }
.lt { grid-column: 2; font-size: 11px; color: #8a7b84; margin-top: -3px; }
.ic { display: inline-block; background-position: center; background-size: contain; background-repeat: no-repeat; }
.fxt .ic { height: .716em; width: calc(.716em * var(--ar, 1)); vertical-align: 0; }   /* cap height, as on the cards */
.fxt .ix-light, .fxt .ix-darkness, .fxt .ix-space, .fxt .ix-time, .fxt .ix-force, .fxt .ix-earth, .fxt .ix-air, .fxt .ix-fire, .fxt .ix-water, .fxt .ix-life, .fxt .ix-mind, .fxt .ix-cold, .fxt .ix-fate, .fxt .ix-power, .fxt .ix-anyelement, .fxt .ix-totalpower, .fxt .ix-magic { height: 1.1em; width: calc(1.1em * var(--ar, 1)); vertical-align: -.2em; }
.ic-txt { font-size: 11px; background: #eee; border-radius: 3px; padding: 0 3px; }
.ew-light { color: #7a5c00; } .ew-darkness { color: #26232c; } .ew-space { color: #585e74; } .ew-time { color: #7d5a0d; } .ew-force { color: #a8460a; }
.ew-earth { color: #924e26; } .ew-air { color: #15669a; } .ew-fire { color: #b8331a; } .ew-water { color: #0a58c8; } .ew-life { color: #127134; }
.ew-mind { color: #b32853; } .ew-cold { color: #0c6890; } .ew-fate { color: #a42997; } .ew-magic { color: #9226c4; }
.none { color: #998; }
`;
const script = `
const bs = [...document.querySelectorAll('.filters button')], q = document.getElementById('q');
let f = 'all';
function show() {
  const t = q.value.trim().toLowerCase();
  for (const tr of document.querySelectorAll('tbody tr'))
    tr.hidden = (f !== 'all' && !tr.classList.contains('r-' + f)) || (t && !tr.textContent.toLowerCase().includes(t));
}
bs.forEach(b => b.onclick = () => { f = b.dataset.f; bs.forEach(x => x.classList.toggle('on', x === b)); show(); });
q.addEventListener('input', show);`;
// only the icons this page uses
const used = new Set([...body.matchAll(/ix-([\w-]+)/g)].map(m => m[1]));
const iconCss = (read('web/styles/assets.css') + '\n' + read('web/styles/bank.css')).split(/(?<=\}\)\})/)
  .filter(r => { const m = r.trim().match(/^\.ix-([\w-]+)\{background-image/); return m && used.has(m[1]); }).map(inline).join('\n');
const page = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Printed lines: today vs written from Effects</title>
<meta name="claude:search" content="A comparison table for a card game's printed card text. Each row shows a card's Effect lines as printed today beside the lines written automatically from its rules data, with icons, line markers and a status chip. Filter buttons show only cards whose words differ, whose markers differ, or that match.">
<style>${iconCss}</style><style>${css}</style></head>
<body><header><h1>Printed lines: today vs written from Effects</h1>
<p>Left: each card's printed lines as they are today. Right: the lines written from its Effects by the phrasing templates (one per verb, quality, condition, trigger and count). Tuning a template changes every card that uses it.</p>
<p>${rows.length} cards (sets at ${esc(SETS_SOURCE.commit.slice(0, 7))}). <b>${count('same')}</b> the same apart from spacing and full stops, <b>${count('marker')}</b> with the same words but a different line marker, <b>${count('words')}</b> with different words, <b>${count('noeffects')}</b> with printed lines but no Effects.</p></header>
<div class="filters"><input id="q" type="search" placeholder="Search cards or wording" aria-label="Search cards or wording"><button data-f="all" class="on">All (${rows.length})</button><button data-f="words">Words differ (${count('words')})</button><button data-f="marker">Marker differs (${count('marker')})</button><button data-f="same">Same (${count('same')})</button>${count('noeffects') ? `<button data-f="noeffects">No Effects (${count('noeffects')})</button>` : ''}</div>
<table><thead><tr><th>Card</th><th>Today</th><th>Written from its Effects</th></tr></thead><tbody>
${body}
</tbody></table><script>${script}</script></body></html>`;
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/printed.html'), page);
console.log(`dist/printed.html: ${rows.length} cards; same ${count('same')}, marker ${count('marker')}, words ${count('words')}, no Effects ${count('noeffects')}; ${page.length} characters`);
