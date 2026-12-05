// Seat study: does where you sit, or where you sit relative to the first Server, change your chance to win?
// Usage: node sim/seats.mjs <players> <games> [--bank] [--seed-offset N] [--random-first]
//   --random-first skips the first-player draw: seats take turns Serving first, and the first Server's
//   extra card comes from the top of the deck instead of being the lowest card revealed.
// Reports, by seat and by position after the first Server (0 = the first Server, 1 = the next seat, …):
// win rate, Hits Taken per game, and how often a Server chose that player as the target.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const order = JSON.parse(readFileSync(join(root, 'build/order.json'), 'utf8')).filter(p => /^(cards|engine|ai)\/|^bank\/(engine|ai)\.js$/.test(p));
const ctx = vm.createContext({ console, Math, Date, JSON });
vm.runInContext('var PERSONA_FX = {};\n' + order.map(p => readFileSync(join(root, p), 'utf8')).join('\n') + '\n;globalThis.__api = { Game, AI, setMonoTraining, setBankCards };', ctx);
const { Game, AI, setMonoTraining, setBankCards } = ctx.__api;

const n = Number(process.argv[2] || 4), N = Number(process.argv[3] || 200), bank = process.argv.includes('--bank');
const off = Number((process.argv[process.argv.indexOf('--seed-offset') + 1]) || 0) * (process.argv.includes('--seed-offset') ? 1 : 0);
const BASE = { aiLevel: 'clever', deckMode: 'basic60', boostMode: 'per', redrawMods: false, receiveDraw: 'top', minCob: 2, bandRule: 'half', deckAuto: true, deckExtra: 0, startHand: 5 };
setMonoTraining(true); setBankCards(bank);
const z = () => Array(n).fill(0);
const S = { games: 0, errors: 0, firstServer: z(), winBySeat: z(), winByPos: z(), hitsBySeat: z(), hitsByPos: z(), servedAtBySeat: z(), servedAtByPos: z(), serves: 0, collByPos: z(), scoreByPos: z(), endCollectorPos: z() };
for (let k = 0; k < N; k++) {
  const seed = (Math.imul(k + 1 + off, 2654435761) >>> 0) % 1e9;
  try {
    const players = Array.from({ length: n }, (_, i) => ({ name: 'P' + (i + 1), ai: true, persona: 'random' }));
    const g = new Game({ ...BASE, players, seed, ...(process.argv.includes('--random-first') ? { firstServer: k % n } : {}), ...(bank ? { bank: true, bankCap: 3, bankArena: 'none', bankKit: true } : {}) });
    const it = g.run(); let res = it.next();
    while (!res.done) { const q = res.value; if (q.type === 'over') break; res = q.type === 'tick' ? it.next() : it.next(AI.answer(g, q)); }
    const f = g.firstServer, pos = s => (s - f + n) % n;
    S.games++; S.firstServer[f]++;
    (g.winners || []).forEach(w => { S.winBySeat[w] += 1 / g.winners.length; S.winByPos[pos(w)] += 1 / g.winners.length; });
    g.players.forEach(p => { S.collByPos[pos(p.id)] += p.coll.length; });
    { const sc = g.scores; if (Array.isArray(sc)) sc.forEach(x => { S.scoreByPos[pos(x.id)] += x.score; }); }
    { const last = [...g.log].reverse().find(l => / Collects /.test(l.text)); const m = last && /^P(\d+) /.exec(last.text); if (m) S.endCollectorPos[pos(+m[1] - 1)]++; }
    for (const l of g.log) {
      const a = l.anim; if (!a) continue;
      if (a.t === 'hit' && l.kind === 'hit') { S.hitsBySeat[a.R]++; S.hitsByPos[pos(a.R)]++; }
      if (a.t === 'serve' && / Serves at /.test(l.text)) { S.serves++; S.servedAtBySeat[a.to]++; S.servedAtByPos[pos(a.to)]++; }
    }
  } catch (e) { S.errors++; }
}
const r = (a, d) => a.map(x => +(x / Math.max(1, d)).toFixed(3));
console.log(JSON.stringify({ players: n, bank, games: S.games, errors: S.errors,
  firstServerBySeat: r(S.firstServer, S.games),
  winRateBySeat: r(S.winBySeat, S.games), winRateByPosition: r(S.winByPos, S.games),
  hitsPerGameBySeat: r(S.hitsBySeat, S.games), hitsPerGameByPosition: r(S.hitsByPos, S.games),
  serveTargetShareBySeat: r(S.servedAtBySeat, S.serves), serveTargetShareByPosition: r(S.servedAtByPos, S.serves),
  collectedPerGameByPosition: r(S.collByPos, S.games), scorePerGameByPosition: r(S.scoreByPos, S.games), lastCollectorShareByPosition: r(S.endCollectorPos, S.games) }));
