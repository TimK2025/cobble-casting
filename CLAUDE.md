# Working on Cobble Casting

Full rules: the Coding Design Guide, https://claude.ai/artifact/HEcnuSCc5F6MyqsbM15DDy. The ones to keep in mind on every change:

1. **The engine knows nothing about screens or speech.** No DOM, no timers, no sound, no text formatted for one front
   end in `cards/`, `engine/` or `ai/`. The voice front ends depend on this. The engine logs events as data
   (`this.note({ k: …, seat, card: id })`); their words live in `narrate/lines.js`, so a new event gets a line there.
2. **One engine, never copied.** Every front end (visual table, voice mode, voice server, sims) builds from these files.
3. **The engine says what can be done.** Front ends offer only the choices a request lists.
4. **All game state is visible.** Anything shown can be drawn from the current state; nothing needs remembering.
5. **Deterministic from the seed.** No `Math.random` on the engine side.
6. **Cards and rules are data.** Cards live in the sets repository (TimK2025/cobble-casting-sets, one folder per set,
   plain JSON, its FORMAT.md lists the vocabulary). Change cards there, commit, then `node build/sync-sets.mjs
   ../cobble-casting-sets` here, which rewrites `cards/sets.js` pinned to that commit. A new kind of piece (Effect kind,
   condition) is added once: to the engine (conditions in `engine/conditions.js`) and to FORMAT.md.
7. **Change the source, don't wrap it.** No new `x0 = x; x = function () { … x0 … }` layers. Edit the function the change belongs in.
8. **Show what matters now.** On the table, information is sized by how much it matters at the current moment (Now / Context / Reference), inside fixed screen regions that compress rather than grow.

Every feature must be playable by voice: its state readable, its choices listed in the request, its outcomes reported.

## Checks before every commit

- `node build/check-modules.mjs` must pass: every file imports what it uses, imports point down
  (web → ai, narrate → engine → cards, card names through `cards/index.js`), and the engine side touches no page.
- `node build/build.mjs` builds `dist/index.html`.
- `node sim/run.mjs 40 --check` must pass. A failure means the change touched the rules; that is fine only when the change was meant to, and the commit says so and updates `sim/baseline.json`.
