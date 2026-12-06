// Checks view(game, seat) (engine/view.js) in computer-only games: at every request, for every seat and a spectator,
// the view is plain JSON; it shows no card that seat can't see (other hands, the deck, other Collections, others'
// blind Banked cards, face-down cards); it shows all of that seat's own hand; and every card in the game is
// accounted for, shown or counted. usage: node sim/view-check.mjs [games per setup]
import { Game } from '../engine/game.js';
import { AI } from '../ai/basic.js';
import { cardsOf, isBlind } from '../engine/power.js';

const N = Number(process.argv[2] || 10);
const BASE = { aiLevel: 'clever', deckMode: 'basic60', boostMode: 'per', redrawMods: false, receiveDraw: 'top', minCob: 2, bandRule: 'half', deckAuto: true, deckExtra: 0 };
const SETUPS = [
  { n: 2, opts: {} }, { n: 4, opts: {} }, { n: 3, opts: { revealCollect: true } },
  { n: 3, opts: { bank: true, bankCap: 2, bankArena: 'common', bankKit: true } },
  { n: 5, opts: { bank: true, bankCap: null, bankArena: 'run', bankKit: true, startHand: 7 } },
];
let checks = 0; const problems = [];
const bad = (where, msg) => { if (problems.length < 20) problems.push(`${where}: ${msg}`); };

function secretsFor(g, seat) {
  const s = new Set(), add = cs => cs.forEach(c => s.add(c.uid));
  add(g.deck);
  for (const p of g.players) {
    if (p.id === seat) continue;
    add(p.hand); add(p.aside || []);
    if (!g.opts.revealCollect) add(p.coll);
    for (const b of p.bank || []) if (isBlind(b)) add(cardsOf(b));
  }
  for (const b of g.arenaBank || []) if (isBlind(b)) add(cardsOf(b));
  for (const cr of [g.pong && g.pong.cr, g.block]) for (const c of cardsOf(cr)) if (c.faceDown) s.add(c.uid);
  return s;
}
function walk(v, out) {
  if (Array.isArray(v)) v.forEach(x => walk(x, out));
  else if (v && typeof v === 'object') { if ('uid' in v && 'id' in v) out.shown.push(v.uid); else if (v.hidden) out.hidden++; for (const x of Object.values(v)) walk(x, out); }
}
function check(g, where) {
  for (const seat of [null, ...g.players.map(p => p.id)]) {
    const v = g.view(seat), w = `${where} seat ${seat}`;
    checks++;
    const json = JSON.stringify(v);
    if (JSON.stringify(JSON.parse(json)) !== json) bad(w, 'not plain JSON');
    const out = { shown: [], hidden: 0 }; walk(v, out);
    const secret = secretsFor(g, seat);
    const leaked = out.shown.filter(u => secret.has(u));
    if (leaked.length) bad(w, `shows ${leaked.length} hidden card(s)`);
    if (seat != null && v.players[seat].hand.length !== g.players[seat].hand.length) bad(w, 'own hand incomplete');
    // every card shown or counted: the table's cards + counts of hidden piles
    let counted = out.shown.length + out.hidden + v.deck;
    for (const p of v.players) {
      if (!p.hand) counted += p.handCount;
      counted += p.aside;
      if (!p.collection) counted += p.collected;
    }
    const total = g.countAll() + (g.revealed || []).length + g.players.reduce((n, p) => n + (p.aside || []).length, 0);
    if (counted !== total) bad(w, `accounts for ${counted} cards, the game has ${total}`);
  }
}

let games = 0;
for (const su of SETUPS) for (let k = 0; k < N; k++) {
  const seed = 9000 + k * 7919 + su.n * 31;
  const players = Array.from({ length: su.n }, (_, i) => ({ name: 'P' + i, ai: true, persona: 'random' }));
  const g = new Game({ ...BASE, ...su.opts, players, seed });
  const it = g.run(); let r = it.next(), step = 0;
  try {
    while (!r.done) {
      const q = r.value; if (q.type === 'over') break;
      if (q.type !== 'tick') { if (!g.asking || g.asking.seat !== q.player) bad(`seed ${seed}`, 'asking does not name the asked seat'); check(g, `seed ${seed} request ${step++}`); }
      r = q.type === 'tick' ? it.next() : it.next(AI.answer(g, q));
    }
    check(g, `seed ${seed} end`);
  } catch (e) { bad(`seed ${seed}`, 'threw ' + e.stack.split('\n').slice(0, 3).join(' ')); }
  games++;
}
console.log(problems.length ? `View check FAILED:\n${problems.join('\n')}` : `View check passed: ${games} games, ${checks} views; nothing hidden shows, every card is accounted for`);
if (problems.length) process.exit(1);
