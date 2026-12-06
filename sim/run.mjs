// Headless games with computer players only, for the rules check.
// Loads the engine-side files (cards, engine, AI, the Bank's engine and AI parts) with no page at all.
//
// Usage: node sim/run.mjs [games per setup, default 40] [--json] [--check] [--by-value]
//   The computer players answer by choice id, as a front end would; --by-value sends their plain values instead.
//   --check compares with sim/baseline.json (40 games per setup). The engine and computer players are
//   deterministic from the seed, so a change that leaves the rules alone gives exactly the same numbers.
// Prints the four rules-check numbers for each setup: Receives per Rally, Rallies per game,
// win rate by seat, and deck run-outs (games that ended because the cards ran out). Errors are counted too.
// The engine side is ES modules: imported as they are, with no page. A file there that used something it doesn't import
// would fail here.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Game } from '../engine/game.js';
import { AI } from '../ai/basic.js';
import { toChoice } from '../engine/choices.js';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// the table's default rules (the 'receive' drawing rule; see drawRuleOpts in engine/game.js)
const BASE = { aiLevel: 'clever', deckMode: 'basic60', boostMode: 'per', redrawMods: false, receiveDraw: 'top', minCob: 2, bandRule: 'half', deckAuto: true, deckExtra: 0 };
const SETUPS = [
  { name: '2p basic, no Bank', n: 2, opts: {} },
  { name: '3p basic, no Bank', n: 3, opts: {} },
  { name: '4p basic, no Bank', n: 4, opts: {} },
  { name: '3p basic, capped Bank (3)', n: 3, opts: { bank: true, bankCap: 3, bankArena: 'none', bankKit: true } },
  { name: '5p basic, unlimited Bank, hand 7', n: 5, opts: { bank: true, bankCap: null, bankArena: 'reserve', bankKit: true, startHand: 7 } },
];

function play(setup, seed) {
  const players = Array.from({ length: setup.n }, (_, i) => ({ name: 'P' + (i + 1), ai: true, persona: 'random' }));
  const g = new Game({ ...BASE, startHand: 5, ...setup.opts, players, seed });
  const it = g.run();
  let res = it.next(), steps = 0;
  while (!res.done) {
    if (++steps > 200000) throw new Error('no end after 200000 steps');
    const req = res.value;
    if (req.type === 'over') break;
    if (req.type === 'tick') { res = it.next(); continue; }
    // the computer players' answers go back by choice id (engine/choices.js), unless --by-value; every request must
    // list its choices, with ids that are unique
    const ids = (req.choices || []).map(c => c.id);
    if (!ids.length || new Set(ids).size !== ids.length) throw new Error(`${req.type} request without unique choice ids`);
    const a = AI.answer(g, req);
    res = it.next(BY_VALUE ? a : toChoice(req, a));
  }
  const ranOut = g.log.some(l => /run out/i.test(typeof l === 'string' ? l : (l.text || '')));
  BAD.answers += g.stats.badAnswers || 0; if (g.stats.badAnswers) BAD.games++;
  return { rallies: g.stats.rallies, receives: g.stats.receives, winners: g.winners || [], ranOut, over: g.over };
}

const BY_VALUE = process.argv.includes('--by-value');
// answers that weren't among the request's choices (the engine then picks for the player): reported, not part of the baseline
const BAD = { answers: 0, games: 0 };
const N = Number(process.argv.find(a => /^\d+$/.test(a)) || 40);
const out = [];
for (const setup of SETUPS) {
  const r = { setup: setup.name, games: 0, errors: 0, rallies: 0, receives: 0, runOuts: 0, unfinished: 0, wins: Array(setup.n).fill(0) };
  for (let k = 0; k < N; k++) {
    // fixed, well-spread seeds, so two runs of the same code give the same numbers
    const seed = Math.imul(k + 1, 2654435761) >>> 0 ^ Math.imul(SETUPS.indexOf(setup) + 1, 40503) % 1e9;
    try {
      const g = play(setup, seed);
      r.games++; r.rallies += g.rallies; r.receives += g.receives; if (g.ranOut) r.runOuts++; if (!g.over) r.unfinished++;
      g.winners.forEach(w => r.wins[w] += 1 / g.winners.length);
    } catch (e) { r.errors++; if (r.errors === 1) r.firstError = String(e && e.stack || e).split('\n').slice(0, 3).join(' | '); }
  }
  out.push({
    setup: r.setup, games: r.games, errors: r.errors, unfinished: r.unfinished,
    receivesPerRally: +(r.receives / Math.max(1, r.rallies)).toFixed(2),
    ralliesPerGame: +(r.rallies / Math.max(1, r.games)).toFixed(2),
    winRateBySeat: r.wins.map(w => +(w / Math.max(1, r.games)).toFixed(2)),
    deckRunOuts: r.runOuts, ...(r.firstError ? { firstError: r.firstError } : {}),
  });
}
if (BAD.answers) console.error(`Note: computer players gave ${BAD.answers} answers that weren't among the choices, in ${BAD.games} games (the engine picked for them)`);
if (process.argv.includes('--check')) {
  const base = JSON.parse(readFileSync(join(root, 'sim/baseline.json'), 'utf8'));
  const diffs = out.filter((o, i) => JSON.stringify(o) !== JSON.stringify(base[i]));
  for (const o of diffs) console.error('CHANGED', o.setup, '\n  now:     ', JSON.stringify(o), '\n  baseline:', JSON.stringify(base.find(b => b.setup === o.setup)));
  console.log(diffs.length ? `Rules check FAILED: ${diffs.length} of ${out.length} setups changed` : `Rules check passed: all ${out.length} setups match the baseline`);
  process.exit(diffs.length ? 1 : 0);
}
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
else for (const o of out) console.log(`${o.setup}: ${o.games} games, ${o.errors} errors · Receives/Rally ${o.receivesPerRally} · Rallies/game ${o.ralliesPerGame} · wins by seat ${o.winRateBySeat.join(' / ')} · run-outs ${o.deckRunOuts}${o.unfinished ? ' · unfinished ' + o.unfinished : ''}${o.firstError ? '\n   first error: ' + o.firstError : ''}`);
