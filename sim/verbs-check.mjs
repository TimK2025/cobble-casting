// Checks Effects rewritten in the verb vocabulary (engine/verbs.js) against the kinds they replace: the same games are
// played with each card's Effects as the sets hold them and as rewritten, and must match move by move.
// usage: node sim/verbs-check.mjs [games per setup]
import { Game } from '../engine/game.js';
import { AI } from '../ai/basic.js';
import { EFFECTS } from '../cards/index.js';
import { lineText } from '../narrate/lines.js';
import { numberOf } from '../engine/numbers.js';

// Numbers (FORMAT.md): Energy Drain's count is the Puck's Total Power ÷ 3, rounded down, at most the cards in this Cob
const R = { puckTotalPower: 11, cardsInThisCob: 2, boosts: 3 };
const NUMBER_CASES = [[7, 7], [{ of: 'boosts' }, 3], [{ of: 'puckTotalPower', div: 3, round: 'down' }, 3],
  [{ of: 'puckTotalPower', div: 3, round: 'down', max: { of: 'cardsInThisCob' } }, 2], [{ of: 'puckTotalPower', div: 3, round: 'up' }, 4],
  [{ of: 'boosts', mul: 2, min: 8 }, 8]];
for (const [spec, want] of NUMBER_CASES) { const got = numberOf(spec, k => R[k]); if (got !== want) { console.error(`Number ${JSON.stringify(spec)} = ${got}, expected ${want}`); process.exit(1); } }

const N = Number(process.argv[2] || 30);
const PILE = { deck: 'deck', discard: 'discards' }, SLOT = { str: 'strengthen', enh: 'enhance', boo: 'boost' };
// the rewrites under test: kind → its verb form
const REWRITE = {
  replaceSelfDeck: e => ({ do: 'replace', what: 'this card', from: 'deck' }),
  modifyFrom: e => ({ do: 'place', from: PILE[e.from], n: e.n, ...(e.place === 'any' ? {} : { to: SLOT[e.place] }) }),
  inModify: e => ({ do: 'place', from: PILE[e.from], n: e.n, to: SLOT[e.place] }),
  inReplaceCore: e => ({ do: 'replace', what: 'the Core', from: 'deck' }),
  pullReplaceCard: e => ({ do: 'pull', from: PILE[e.from], n: e.n, then: [{ do: 'replace', what: 'this card', from: 'them', pick: 'choose' }] }),
  drawReplace: e => ({ do: 'draw', from: 'deck', n: { of: 'cardsInThisCob', mul: e.perCard }, then: [{ do: 'replay' }] }),
  staff: e => ({ do: 'draw', from: 'deck', n: { of: 'cardsInThisCob' }, then: [{ do: 'replay' }] }),
  energyDrain: e => ({ do: 'draw', from: 'deck', n: { of: 'puckTotalPower', div: 3, round: 'down', max: { of: 'cardsInThisCob' } }, then: [{ do: 'destroy', what: 'the Puck' }, { do: 'replay' }] }),
  redirect: e => ({ do: 'redirect' }),
  deflect: e => ({ do: 'deflect' }),
  destroyPong: e => ({ do: 'destroy', what: 'the Puck' }),
  polymorph: e => ({ do: 'destroy', what: 'both' }),
  commandRedirect: e => ({ do: 'redirect', ifPuck: { has: ['mind'] } }),
  cerberus: e => ({ do: 'destroy', what: 'the Puck', ifPuck: { missing: ['darkness', 'life'] } }),
  fogDeflect: e => ({ do: 'deflect', if: { boosted: true } }),
  wallDeflect: e => ({ do: 'deflect', if: { withAll: ['earth', 'air', 'fire', 'water'] } }),
  pullReplace: e => ({ do: 'pull', from: PILE[e.from], n: e.perCard ? { of: 'cardsInThisCob', mul: e.perCard } : e.n, then: [{ do: 'reveal' }, { do: 'replay', from: 'them', use: e.use }] }),
};
const keep = e => { const o = {}; for (const k of ['w', 'role', 'label', 'if', 'ifPuck']) if (e[k] !== undefined) o[k] = e[k]; return o; };
// lines the verbs word differently on purpose: a card's own draw line (Energy Drain, Staff, Winds of Fate) becomes the
// plain draw line; compared as who drew how many
const DRAW_LINES = new Set(['energyDrain', 'staff', 'drawReplace', 'effectDraw']);
const lineOf = (g, l) => l.ev && DRAW_LINES.has(l.ev.k) ? `DRAW ${l.ev.seat} ${l.ev.n}` : lineText(g, l);
const ORIGINAL = JSON.parse(JSON.stringify(EFFECTS));
const rewritten = new Set();
function useRewrites(on) {
  for (const id in ORIGINAL) EFFECTS[id] = ORIGINAL[id].map(e => { if (!on || !REWRITE[e.k] || (process.env.K && process.env.K !== e.k)) return e; rewritten.add(id); return { ...keep(e), ...REWRITE[e.k](e) }; });
}
const BASE = { aiLevel: 'clever', boostMode: 'per', redrawMods: false, receiveDraw: 'top', minCob: 2, bandRule: 'half', deckAuto: true, deckExtra: 0 };
const SETUPS = [{ n: 2, deckMode: 'basic60' }, { n: 4, deckMode: 'basic60' }, { n: 2, deckMode: 'training' }, { n: 3, deckMode: 'training' }, { n: 2, deckMode: 'standard' }, { n: 4, deckMode: 'standard' }];
function play(su, seed) {
  const players = Array.from({ length: su.n }, (_, i) => ({ name: 'P' + i, ai: true, persona: 'random' }));
  const g = new Game({ ...BASE, deckMode: su.deckMode, players, seed });
  const it = g.run(); let r = it.next(); const reqs = [];
  try { while (!r.done) { const q = r.value; if (q.type === 'over') break; if (q.type !== 'tick') reqs.push(q.type + ':' + (q.purpose || '').replace(/^optional:.*/, 'optional')); r = q.type === 'tick' ? it.next() : it.next(AI.answer(g, q)); } }
  catch (e) { return { err: e.stack.split('\n').slice(0, 3).join(' ') }; }
  return { lines: g.log.map(l => lineOf(g, l)), reqs, end: JSON.stringify([g.winners, g.players.map(p => [p.hand.length, p.coll.length])]), used: g.log.some(l => l.ev && (l.ev.k === 'addedAs' || l.ev.k === 'replacedBy')) };
}
// where two games part: the first line of play, else the first request, else the end
function firstDiff(a, b) {
  for (const part of ['lines', 'reqs']) for (let i = 0; i < Math.max(a[part].length, b[part].length); i++) if (a[part][i] !== b[part][i]) return `${part} ${i}: ${JSON.stringify(a[part][i])} vs ${JSON.stringify(b[part][i])}`;
  return `end: ${a.end} vs ${b.end}`;
}
let games = 0, same = 0, touched = 0; const diffs = [];
const ONLY = process.argv[3]; for (const su of SETUPS.filter(s => !ONLY || s.deckMode === ONLY)) for (let k = 0; k < N; k++) { const t0 = Date.now();
  const seed = 9000 + k * 7919 + su.n;
  useRewrites(false); const a = play(su, seed);
  useRewrites(true); const b = play(su, seed);
  games++; if (a.used) touched++; if (process.env.V) console.log(su.deckMode, su.n, seed, Date.now() - t0, "ms");
  const A = JSON.stringify([a.lines, a.reqs, a.end, a.err]), B = JSON.stringify([b.lines, b.reqs, b.end, b.err]);
  if (A === B) { same++; continue; }
  if (diffs.length < 5) diffs.push(`${su.deckMode} ${su.n}p seed ${seed}: ${b.err || a.err || firstDiff(a, b)}`);
}
useRewrites(false);
console.log(`Verbs check: ${same} of ${games} games identical (${touched} used a rewritten card's Effect); rewritten: ${[...rewritten].length} cards`);
for (const d of diffs) console.log('  ' + d);
if (same !== games) process.exit(1);
