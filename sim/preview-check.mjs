// Checks game.preview (engine/preview.js) in computer-only games. At every construct request:
//  - the computer's answer previews as ok, and the engine takes it;
//  - a one-card Cob (where Cobs need two) previews as refused, with the code the engine gives when it refuses it.
// It also reports how often a Block's forecast matched what happened. A forecast leaves out Play Effects (draws,
// pulls, Replacements), which happen after Cobbling, so a mismatch there is expected, not an error.
// usage: node sim/preview-check.mjs [games per setup]
import { Game } from '../engine/game.js';
import { AI } from '../ai/basic.js';

const N = Number(process.argv[2] || 10);
const BASE = { aiLevel: 'clever', deckMode: 'basic60', boostMode: 'per', redrawMods: false, receiveDraw: 'top', minCob: 2, bandRule: 'half', deckAuto: true, deckExtra: 0 };
const SETUPS = [{ n: 2, opts: {} }, { n: 4, opts: {} }, { n: 3, opts: { bank: true, bankCap: 2, bankArena: 'common', bankKit: true } }];
const problems = []; let previews = 0, refusals = 0, forecasts = 0, matched = 0, noted = 0, unnoted = 0; const UNNOTED = [];
const bad = (w, m) => { if (problems.length < 20) problems.push(`${w}: ${m}`); };

for (const su of SETUPS) for (let k = 0; k < N; k++) {
  const seed = 5000 + k * 6151 + su.n;
  const players = Array.from({ length: su.n }, (_, i) => ({ name: 'P' + i, ai: true, persona: 'random' }));
  const g = new Game({ ...BASE, ...su.opts, players, seed });
  const it = g.run(); let r = it.next(), pending = null;
  try {
    while (!r.done) {
      const q = r.value; if (q.type === 'over') break;
      if (q.type === 'tick') {
        const l = g.log[g.log.length - 1];
        if (pending && q.label === 'note' && l && l.anim && l.anim.t === 'outcome') { forecasts++; if (l.anim.o === pending.o) matched++; else if (pending.could) noted++; else { unnoted++; if (UNNOTED.length < 8) UNNOTED.push(`seed ${seed}: forecast ${pending.o}, happened ${l.anim.o} · ${g.log.slice(pending.at, -1).map(x => x.ev.k).join(', ')}`); } pending = null; }
        r = it.next(); continue;
      }
      let a = AI.answer(g, q);
      if (q.type === 'construct' && !q.rejected) {
        const pv = g.preview(q, a); previews++;
        if (!a || a.takeHit) { if (pv.why && pv.why !== 'hit' && q.allowHit) bad(`seed ${seed}`, `Take the Hit previews as ${pv.why}`); }
        else {
          if (!pv.ok) bad(`seed ${seed}`, `the computer's ${q.purpose} answer previews as refused (${pv.why})`);
          // a one-card Cob from hand, where Cobs need two: preview and the engine must refuse it alike
          if (q.purpose !== 'modifiers' && q.fromHand && !q.fixedCore && g.players[q.player].hand.length >= 2) {
            const one = { core: a.core, str: [], enh: [], boo: [] }, pv1 = g.preview(q, one);
            if (pv1.ok) bad(`seed ${seed}`, 'a one-card Cob previews as ok');
            r = it.next(one); refusals++;
            if (!r.value.rejected || r.value.rejected.why !== pv1.why) bad(`seed ${seed}`, `preview says ${pv1.why}, the engine says ${r.value.rejected && r.value.rejected.why}`);
          }
          if (q.purpose === 'block') pending = { o: pv.outcome, could: pv.couldChange.length > 0, at: g.log.length };
        }
      }
      r = it.next(a);
      if (q.type === 'construct' && r.value && r.value.rejected && r.value === q) bad(`seed ${seed}`, `the engine refused an answer that previewed as ok (${r.value.rejected.why})`);
    }
  } catch (e) { bad(`seed ${seed}`, 'threw ' + e.stack.split('\n').slice(0, 3).join(' ')); }
}
console.log(problems.length ? `Preview check FAILED:\n${problems.join('\n')}` : `Preview check passed: ${previews} previews; the engine took every answer that previewed ok and refused ${refusals} one-card Cobs with the code preview gave`);
console.log(`Block forecasts that matched what happened: ${matched} of ${forecasts} (${(100 * matched / Math.max(1, forecasts)).toFixed(1)}%); of the ${forecasts - matched} that didn't, ${noted} said what could change them and ${unnoted} didn't`);
for (const u of UNNOTED) console.log('  ' + u);
if (problems.length) process.exit(1);
