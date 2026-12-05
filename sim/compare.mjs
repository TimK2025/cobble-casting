// Compares the engine side of two checkouts (e.g. main and a refactor branch): ~700 games across player counts,
// hand sizes and every Bank setting, each played on both with the same seed. Two games match when their logs,
// every request with its options, and the final state are identical. Older checkouts with a bank/ folder load too.
import { readFileSync } from 'node:fs'; import vm from 'node:vm'; import { join } from 'node:path';
import { unmodule } from '../build/unmodule.mjs';
// the other checkout: its engine-side files joined into one script, as the build joins them (older checkouts are plain scripts)
function load(root, oldStyle) {
  const order = JSON.parse(readFileSync(join(root, 'build/order.json'), 'utf8')).filter(p => /^(cards|engine|ai)\/|^bank\/(engine|ai)\.js$/.test(p));
  const ctx = vm.createContext({ console, Math, Date, JSON });
  vm.runInContext((oldStyle ? 'var PERSONA_FX={};' : '') + order.map(p => unmodule(readFileSync(join(root, p), 'utf8'))).join('\n') + ';globalThis.__a={Game,AI,setMonoTraining,setBankCards}', ctx);
  return ctx.__a;
}
// usage: node sim/compare.mjs <other checkout> — plays the same games on both and compares them move by move
const A = load(process.argv[2], true);
// this checkout: its modules, imported as they are (the Game sets its own card switches from its options)
const { Game } = await import('../engine/game.js'), { AI } = await import('../ai/basic.js');
const B = { Game, AI, setMonoTraining() {}, setBankCards() {} };
const BASE = { aiLevel: 'clever', deckMode: 'basic60', boostMode: 'per', redrawMods: false, receiveDraw: 'top', minCob: 2, bandRule: 'half', deckAuto: true, deckExtra: 0 };
function play(api, cfg, seed) {
  api.setMonoTraining(true); api.setBankCards(!!cfg.bank);
  const players = Array.from({ length: cfg.n }, (_, i) => ({ name: 'P' + i, ai: true, persona: 'random', level: cfg.easy && i % 2 ? 'easy' : undefined }));
  const g = new api.Game({ ...BASE, startHand: cfg.hand, ...cfg.opts, players, seed });
  const it = g.run(); let r = it.next(), reqs = [];
  try { while (!r.done) { const q = r.value; if (q.type === 'over') break; if (q.type !== 'tick') reqs.push(q.type + ':' + (q.purpose || q.reason || '') + ':' + JSON.stringify(q.options || null)); r = q.type === 'tick' ? it.next() : it.next(api.AI.answer(g, q)); } }
  catch (e) { return 'ERR ' + e.message; }
  return JSON.stringify([g.log.map(l => l.text), reqs, g.winners, g.players.map(p => [p.hand.length, p.coll.length, (p.bank || []).length, p.kit]), g.countAll()]);
}
let n = 0, same = 0, errs = 0; const diffs = [];
for (const players of [2, 3, 4, 5, 6]) for (const hand of [5, 7]) for (const arena of ['none', 'reserve', 'common', 'run']) for (const cap of [null, 2]) for (const kit of [true, false]) for (const easy of [false, true]) {
  const cfg = { n: players, hand, easy, bank: true, opts: { bank: true, bankCap: cap, bankArena: arena, bankKit: kit } };
  for (let k = 0; k < 2; k++) { const seed = (Math.imul(n + 7, 2654435761) >>> 0) % 1e9; const a = play(A, cfg, seed), b = play(B, cfg, seed); n++; if (a.startsWith('ERR') || b.startsWith('ERR')) errs++; if (a === b) same++; else if (diffs.length < 3) diffs.push([JSON.stringify(cfg), seed, a.slice(0, 200), b.slice(0, 200)]); }
}
for (const players of [2, 3, 4]) for (let k = 0; k < 20; k++) { const cfg = { n: players, hand: 5, opts: {} }; const seed = 555 + k * 104729; const a = play(A, cfg, seed), b = play(B, cfg, seed); n++; if (a === b) same++; else diffs.push([JSON.stringify(cfg), seed]); }
console.log(`${same} of ${n} games identical (logs, every request and its options, final state); errors in ${errs}`); for (const d of diffs) console.log(d);
