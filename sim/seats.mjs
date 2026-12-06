// Seat study: does where you sit, or where you sit relative to the first Server, change your chance to win?
// Usage: node sim/seats.mjs <players> <games> [--bank] [--seed-offset N] [--random-first]
//   --random-first skips the first-player draw: seats take turns Serving first, and the first Server's
//   extra card comes from the top of the deck instead of being the lowest card revealed.
//   --first-pay X keeps the draw but pays the first Server differently (a test rule, engine option firstPay):
//   revealed (keep the revealed card; the game's rule at 2 players) · best · top · top2 · none · both · collect (the revealed card is Collected, then draw 1) ·
//   collectOne (the revealed card and one from the deck go to hand, then Collect one) · collectOneNoDraw (the same
//   without the deck card; the game's rule at 3 or more players). --first-high: the highest card Serves first.
// Reports, by seat and by position after the first Server (0 = the first Server, 1 = the next seat, …):
// win rate, Hits Taken per game, and how often a Server chose that player as the target.
import { Game } from '../engine/game.js';
import { AI } from '../ai/basic.js';

const n = Number(process.argv[2] || 4), N = Number(process.argv[3] || 200), bank = process.argv.includes('--bank');
// (without --seed-offset this used to read node's own path as the offset: NaN, so every game had the same seed)
const off = process.argv.includes('--seed-offset') ? Number(process.argv[process.argv.indexOf('--seed-offset') + 1]) || 0 : 0;
const BASE = { aiLevel: 'clever', deckMode: 'basic60', boostMode: 'per', redrawMods: false, receiveDraw: 'top', minCob: 2, bandRule: 'half', deckAuto: true, deckExtra: 0, startHand: 5 };
const z = () => Array(n).fill(0);
const S = { games: 0, errors: 0, firstServer: z(), winBySeat: z(), winByPos: z(), hitsBySeat: z(), hitsByPos: z(), servedAtBySeat: z(), servedAtByPos: z(), serves: 0, collByPos: z(), scoreByPos: z(), endCollectorPos: z(), servesByPos: z(), takeHitByPos: z(), handAtEndByPos: z() };
for (let k = 0; k < N; k++) {
  const seed = (Math.imul(k + 1 + off, 2654435761) >>> 0) % 1e9;
  try {
    const players = Array.from({ length: n }, (_, i) => ({ name: 'P' + (i + 1), ai: true, persona: 'random' }));
    const g = new Game({ ...BASE, players, seed, ...(process.argv.includes('--random-first') ? { firstServer: k % n } : {}), ...(process.argv.includes('--first-pay') ? { firstPay: process.argv[process.argv.indexOf('--first-pay') + 1] } : {}), ...(process.argv.includes('--first-high') ? { firstBy: 'high' } : {}), ...(bank ? { bank: true, bankCap: 3, bankArena: 'none', bankKit: true } : {}) });
    const it = g.run(); let res = it.next();
    while (!res.done) { const q = res.value; if (q.type === 'over') break; res = q.type === 'tick' ? it.next() : it.next(AI.answer(g, q)); }
    const f = g.firstServer, pos = s => (s - f + n) % n;
    S.games++; S.firstServer[f]++;
    (g.winners || []).forEach(w => { S.winBySeat[w] += 1 / g.winners.length; S.winByPos[pos(w)] += 1 / g.winners.length; });
    g.players.forEach(p => { S.collByPos[pos(p.id)] += p.coll.length; S.handAtEndByPos[pos(p.id)] += p.hand.length; });
    { const sc = g.scores; if (Array.isArray(sc)) sc.forEach(x => { S.scoreByPos[pos(x.id)] += x.score; }); }
    { const last = [...g.log].reverse().find(l => l.ev.k === 'collect' || l.ev.k === 'chest'); if (last) S.endCollectorPos[pos(last.ev.seat)]++; }
    for (const l of g.log) {
      const a = l.anim; if (!a) continue;
      if (a.t === 'hit' && l.kind === 'hit') { S.hitsBySeat[a.R]++; S.hitsByPos[pos(a.R)]++; }
      if (l.ev.k === 'serve') S.servesByPos[pos(l.ev.seat)]++;
      if (l.ev.k === 'choosesHit') S.takeHitByPos[pos(l.ev.seat)]++;
      if (a.t === 'serve' && l.ev.k === 'serve') { S.serves++; S.servedAtBySeat[a.to]++; S.servedAtByPos[pos(a.to)]++; }
    }
  } catch (e) { S.errors++; }
}
const r = (a, d) => a.map(x => +(x / Math.max(1, d)).toFixed(3));
console.log(JSON.stringify({ players: n, bank, firstBy: process.argv.includes('--first-high') ? 'high' : 'low', firstPay: process.argv.includes('--first-pay') ? process.argv[process.argv.indexOf('--first-pay') + 1] : (process.argv.includes('--random-first') ? 'random-first' : 'revealed'), games: S.games, errors: S.errors,
  firstServerBySeat: r(S.firstServer, S.games),
  winRateBySeat: r(S.winBySeat, S.games), winRateByPosition: r(S.winByPos, S.games),
  hitsPerGameBySeat: r(S.hitsBySeat, S.games), hitsPerGameByPosition: r(S.hitsByPos, S.games),
  serveTargetShareBySeat: r(S.servedAtBySeat, S.serves), serveTargetShareByPosition: r(S.servedAtByPos, S.serves),
  collectedPerGameByPosition: r(S.collByPos, S.games), scorePerGameByPosition: r(S.scoreByPos, S.games), lastCollectorShareByPosition: r(S.endCollectorPos, S.games),
  servesPerGameByPosition: r(S.servesByPos, S.games), choseHitPerGameByPosition: r(S.takeHitByPos, S.games), handAtEndByPosition: r(S.handAtEndByPos, S.games) }));
