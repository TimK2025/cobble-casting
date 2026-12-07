# Cobble Casting

The playtest game: the rules engine, the computer players, the card data and the front ends that play them.
Card sets for the Card Editor live in the sibling repository, `cobble-casting-sets`.

Design rules for this code: the **Coding Design Guide** (Claude Doc, https://claude.ai/artifact/HEcnuSCc5F6MyqsbM15DDy).
The short version is in `CLAUDE.md`.

## Where things are

| Folder | Holds |
| --- | --- |
| `cards/` | The cards, from the card sets: `sets.js` is a pinned copy of TimK2025/cobble-casting-sets (refresh it with `node build/sync-sets.mjs ../cobble-casting-sets`; never edit it by hand), `card-data.js` and `effects.js` build the card tables and Effects from it. Everything outside `cards/` imports card names from `cards/index.js` |
| `engine/` | The rules: power calculation, personas, the Bank's helpers (`bank.js`) and the `Game` generator |
| `narrate/` | The game in words: `lines.js` turns the engine's events into sentences (also Cob descriptions, outcome labels); `state.js` reads one seat's view aloud ("where are we?"); forecasts and refusals in words |
| `ai/` | Computer players: the simple greedy one and the "clever" one |
| `web/` | The visual table: rendering, driving the engine, modals, the Bank's table pieces, setup, Campaign, mid-game saving, tutorial |
| `web/page/`, `web/styles/` | The page shell and stylesheets |
| `editor/` | The Card Editor: browses and edits the card sets with the table's own card face (`web/card-face.js`), checks rules Effects against the engine's vocabulary, keeps edits in My cards and exports them in the sets format |
| `assets/img/` | Card art, icons and textures (inlined into the page by the build) |
| `sim/` | Headless games and the rules check |
| `build/` | The build script, the file order and the modules check |

## Build

```
node build/build.mjs
```

writes `dist/index.html`, the single-file page that gets published as the playtest artifact. No packages to install.
The source files are ES modules. The page has to be one file, so the build joins them into one script in the order
in `build/order.json`, taking out the import lines and the word `export` (`build/unmodule.mjs`).

`node build/build-editor.mjs` writes `dist/editor.html`, the Card Editor, the same way from `build/order-editor.json`
(the cards, the engine, the card face and `editor/`). Its edits go back to the sets through the sets repository's
`tools/import-my-cards.mjs`, then `node build/sync-sets.mjs` here.

Imports point down: `web/` → `ai/`, `narrate/` → `engine/` → `cards/`. Outside `cards/`, card names come from `cards/index.js`,
which loads the card sets in their fixed order (that order is the decks' order). In `cards/` and `engine/` there are no
import loops, and `order.json` lists each file after the files it imports, so the page runs them in the same order the
modules would. Files in `ai/` and in `web/` may import each other both ways, since they only call each other once
everything has loaded; in the page, `web/` files run in `order.json` order.

## Modules check

```
node build/check-modules.mjs
```

checks that every file imports each name it uses from another file and that the names exist there, that imports point
down, that `cards/` and `engine/` have no loops and are in order, and that the engine side (`cards/`, `engine/`, `narrate/`, `ai/`)
touches no page, timer or storage and never calls `Math.random`, and that no two files declare the same top-level name
(the joined page shares one scope). It uses a copy of the acorn parser in `build/vendor/`.

## Rules check

```
node sim/run.mjs 40 --check
```

imports the engine and computer players as modules, with no page, plays 40 computer-only games in each of five setups (2–5 players, with and without the Bank, hand 5 and 7) and compares
four numbers with `sim/baseline.json`: Receives per Rally, Rallies per game, win rate by seat, and deck run-outs.
The engine and computer players are deterministic from the seed, so a change that leaves the rules alone gives exactly
the same numbers. Run it after every change. If a change is meant to alter the rules, say so in the commit and
update the baseline with `node sim/run.mjs 40 --json > sim/baseline.json`.

## State of the split (2026-12-05)

The first commit was a straight split of the published playtest (version 1796248434-aba2): the build produced that
page byte for byte. What the guide asks for, and where it stands:

- **The engine contract.** The engine is a generator that yields requests and takes answers. Stage 1 is done
  (2026-12-06): every request lists its choices with ids (`engine/choices.js`), and front ends answer by id; the table
  and the rules check already do. An answer that isn't a legal choice is refused: the engine asks again with the
  reason (`rejected.why`), and never plays something the player didn't choose. Stage 2 is done (2026-12-06): the log
  records events as data (`{ ev: { k, seat, card ids, numbers… } }`, about 100 kinds; see `Game.say`), and
  `narrate/lines.js` words them (`lineText`, `lineRefs`), word for word as the engine used to. Stage 3 is done
  (2026-12-06): `game.view(seat)` (`engine/view.js`) is the table as one seat sees it, as plain data: their own hand,
  counts for everything hidden, and `asking` (who acts next). `node sim/view-check.mjs` checks that no hidden card
  shows in any seat's view and every card is accounted for; run it after changing `view.js` or where cards can go.
  `narrate/state.js` puts a view into words for voice. The table still reads the Game directly; it moves to the view
  with the UI overhaul. Stage 4 is done (2026-12-06): `game.preview(request, answer)` (`engine/preview.js`) says
  what a Cob answer would be before it's sent: `ok`/`why` (the same check the engine uses), Total Power, Elements,
  Unblockable, whether it destroys itself, and as a Block the forecast outcome and the incoming Puck's Total Power.
  The computer players' Block forecast (`predictOutcome`) lives there too. The build panel and the phone build screen
  show the engine's preview; `narrate/lines.js` words it (`previewText`) and words refusals (`refusalText`).
  Preview names the Effects still to come that could change the forecast (`couldChange`: Play and Incoming Effects,
  an On Cobble persona, Gem of Life Stealing, Remove, Staff of the Arcane, Death Ward), and the forecast follows the
  Rally's steps itself (Time Skips, Unblockable, Eternal Flame, Destiny's Bond, Energy Drain); the computer players
  keep `predictOutcome`, which their choices are tuned to. `node sim/preview-check.mjs` checks that preview and the
  engine agree, and that every forecast that missed had named what could change it. The table still works out the Power shown
  on Cobs already on the table and on Banked cards itself.
- **Wrappers.** All gone (2026-12-05). The Bank's rules are in the `Game` methods, `calc` and `isActive`, its choices
  in `AI`, its display in `render`, `seatHTML`, `renderHand`, `constructInfo` and `openRules`. The Campaign, mid-game
  saving, the home screen and the tutorial are called directly from the functions they change: `startGame`, `follow`,
  `overHTML`, `openSetup`, `openCampaign`, `openModal`, `closeModal`, `answerCurrent`, `flungTarget`, `checkpoint`,
  `handReview`, `personaIntro`, `coachPanel`, `renderNow`, `renderPrompt` and `renderBuildSheet`. No file reassigns a
  function from an earlier file.
- **Leaks across the line.** Fixed (2026-12-05). The table passes its rules to the `Game` as options (`drawRule`,
  `monoT1`, `bank`), and the `Game` sets the card switches itself. When an answer builds no legal Cob, the engine
  no longer asks the computer players for one; since 2026-12-06 it refuses the answer and asks again (see above).
- **Modules.** Done (2026-12-05): see "Build" above. The voice server and the sims can import `engine/game.js` and
  `ai/basic.js` directly.
- **The audio mode.** The Audio Table becomes a voice mode of this same front end, and the voice server builds from
  `engine/`, `cards/` and `ai/` instead of a copied `game.js`.

`build/split-from-page.py` and `build/split-ranges.json` record how the page was split.
