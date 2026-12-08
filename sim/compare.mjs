// Compares the engine side of two checkouts (e.g. main and a refactor branch): ~700 games across player counts,
// hand sizes and every Bank setting, each played on both with the same seed. Two games match when their logs,
// every request with its options, and the final state are identical. Older checkouts with a bank/ folder load too.
import { readFileSync } from 'node:fs'; import vm from 'node:vm'; import { join } from 'node:path';
import { unmodule } from '../build/unmodule.mjs';
// the other checkout: its engine-side files joined into one script, as the build joins them (older checkouts are plain scripts)
function load(root, oldStyle) {
  const order = JSON.parse(readFileSync(join(root, 'build/order.json'), 'utf8')).filter(p => /^(cards|engine|narrate|ai)\/|^bank\/(engine|ai)\.js$/.test(p));
  const ctx = vm.createContext({ console, Math, Date, JSON });
  vm.runInContext((oldStyle ? 'var PERSONA_FX={};' : '') + order.map(p => unmodule(readFileSync(join(root, p), 'utf8'))).join('\n') + ';globalThis.__a={Game,AI,setMonoTraining,setBankCards,words:typeof lineText==="function"?lineText:null,refs:typeof lineRefs==="function"?lineRefs:null}', ctx);
  const a = ctx.__a; if (!a.words) { delete a.words; delete a.refs; }   // older checkouts logged sentences
  return a;
}
// An optional question's purpose names the Effect behind it ('optional:' + kind or verb); only 'optional:' is read by the
// computer players, so it is compared as 'optional'.
// usage: node sim/compare.mjs <other checkout> — plays the same games on both and compares them move by move
const A = load(process.argv[2], true);
// this checkout: its modules, imported as they are (the Game sets its own card switches from its options)
const { Game } = await import('../engine/game.js'), { AI } = await import('../ai/basic.js'), { lineText, lineRefs } = await import('../narrate/lines.js');
const B = { Game, AI, setMonoTraining() {}, setBankCards() {}, words: lineText, refs: lineRefs };
const BASE = { aiLevel: 'clever', deckMode: 'basic60', boostMode: 'per', redrawMods: false, receiveDraw: 'top', minCob: 2, bandRule: 'half', deckAuto: true, deckExtra: 0 };
const refsSeen = [];   // which card each shared name meant, per line (reported, not compared: events name the card exactly)
function play(api, cfg, seed) {
  api.setMonoTraining(true); api.setBankCards(!!cfg.bank);
  const players = Array.from({ length: cfg.n }, (_, i) => ({ name: 'P' + i, ai: true, persona: 'random', level: cfg.easy && i % 2 ? 'easy' : undefined }));
  const g = new api.Game({ ...BASE, startHand: cfg.hand, ...cfg.opts, players, seed });
  const it = g.run(); let r = it.next(), reqs = [];
  try { while (!r.done) { const q = r.value; if (q.type === 'over') break; if (q.type !== 'tick') reqs.push(q.type + ':' + String(q.purpose || q.reason || '').replace(/^optional:.*/, 'optional') + ':' + JSON.stringify(q.options || null)); r = q.type === 'tick' ? it.next() : it.next(api.AI.answer(g, q)); } }
  catch (e) { return 'ERR ' + e.message; }
  // the play-by-play in words: the other checkout's sentences, or this one's events put into words (they must read the same)
  // a card's own draw line (Energy Drain, Staff of the Arcane, Winds of Fate) became the plain verb draw line
  // (2026-12-08); the rest of what it did has lines of its own. Compared as who drew how many.
  const said = api.words ? l => api.words(g, l) : l => l.text;
  const words = l => String(said(l)).replace(/^([^:]+): (P\d+) draws (\d+)(?: cards?)?(?:, .*)?\.$/, '$1: $2 draws $3.');
  if (api.words) refsSeen.push(g.log.map(l => JSON.stringify(api.refs(g, l)))); else refsSeen.push(g.log.map(l => JSON.stringify(l.refs || null)));
  return JSON.stringify([g.log.map(words), reqs, g.winners, g.players.map(p => [p.hand.length, p.coll.length, (p.bank || []).length, p.kit]), g.countAll()]);
}
let n = 0, same = 0, errs = 0, refLines = 0, refDiff = 0; const diffs = [];
// where two games part: the first log line, else the first request, else the end state
function firstDiff(a, b) {
  if (a.startsWith('ERR') || b.startsWith('ERR')) return [a.slice(0, 200), b.slice(0, 200)];
  const A = JSON.parse(a), B = JSON.parse(b);
  for (const part of [0, 1]) for (let i = 0; i < Math.max(A[part].length, B[part].length); i++) if (A[part][i] !== B[part][i]) return [`${part ? 'request' : 'line'} ${i}`, A[part][i], B[part][i]];
  return ['end state', JSON.stringify(A.slice(2)), JSON.stringify(B.slice(2))];
}
function pair(cfg, seed) {
  const a = play(A, cfg, seed), b = play(B, cfg, seed); n++;
  const [ra, rb] = refsSeen.splice(0); refLines += ra.length; for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i] && ra[i] !== 'null') refDiff++;   // (lines where the other checkout linked a shared name)
  if (a.startsWith('ERR') || b.startsWith('ERR')) errs++;
  if (a === b) same++; else if (diffs.length < 5) diffs.push([JSON.stringify(cfg), seed, ...firstDiff(a, b)]);
}
for (const players of [2, 3, 4, 5, 6]) for (const hand of [5, 7]) for (const arena of ['none', 'reserve', 'common', 'run']) for (const cap of [null, 2]) for (const kit of [true, false]) for (const easy of [false, true]) {
  const cfg = { n: players, hand, easy, bank: true, opts: { bank: true, bankCap: cap, bankArena: arena, bankKit: kit } };
  for (let k = 0; k < 2; k++) pair(cfg, (Math.imul(n + 7, 2654435761) >>> 0) % 1e9);
}
for (const players of [2, 3, 4]) for (let k = 0; k < 20; k++) pair({ n: players, hand: 5, opts: {} }, 555 + k * 104729);
console.log(`${same} of ${n} games identical (logs word for word, every request and its options, final state); errors in ${errs}`);
console.log(`card links: ${refDiff} of ${refLines} lines name a shared-name card differently from the other checkout's guess`);
for (const d of diffs) console.log(d);
