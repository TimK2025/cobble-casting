# Cobble Casting

The playtest game: the rules engine, the computer players, the card data and the front ends that play them.
Card sets for the Card Editor live in the sibling repository, `cobble-casting-sets`.

Design rules for this code: the **Coding Design Guide** (Claude Doc, https://claude.ai/artifact/HEcnuSCc5F6MyqsbM15DDy).
The short version is in `CLAUDE.md`.

## Where things are

| Folder | Holds |
| --- | --- |
| `cards/` | Card data: the Basic pool, Training T1, Standard S1, Rink signature cards, practice cards, the Bank lines (`bank-cards.js`) |
| `engine/` | The rules: Effects, power calculation, personas, the `Game` generator, and the Bank (`bank.js`) |
| `ai/` | Computer players: the simple greedy one and the "clever" one |
| `web/` | The visual table: rendering, driving the engine, modals, the Bank's table pieces, setup, Campaign, mid-game saving, tutorial |
| `web/page/`, `web/styles/` | The page shell and stylesheets |
| `assets/img/` | Card art, icons and textures (inlined into the page by the build) |
| `sim/` | Headless games and the rules check |
| `build/` | The build script and the file order |

## Build

```
node build/build.mjs
```

writes `dist/index.html`, the single-file page that gets published as the playtest artifact. No packages to install.
The script files are joined in the order in `build/order.json`. That order matters for now, because later files
still change functions defined in earlier ones (see "State of the split" below).

## Rules check

```
node sim/run.mjs 40 --check
```

plays 40 computer-only games in each of five setups (2–5 players, with and without the Bank, hand 5 and 7) and compares
four numbers with `sim/baseline.json`: Receives per Rally, Rallies per game, win rate by seat, and deck run-outs.
The engine and computer players are deterministic from the seed, so a change that leaves the rules alone gives exactly
the same numbers. Run it after every change. If a change is meant to alter the rules, say so in the commit and
update the baseline with `node sim/run.mjs 40 --json > sim/baseline.json`.

## State of the split (2026-12-05)

This first commit is a straight split of the published playtest (version 1796248434-aba2): the build produces that
page byte for byte, and nothing in the code has changed yet. What the guide asks for and is not done yet:

- **The engine contract.** The engine is already a generator that yields decisions and takes answers, which is most
  of it. Still to do: a `view(state, seat)` that hides what a seat can't see, choices listed with ids in every request,
  events as data instead of log sentences, and `preview` for forecasts.
- **Wrappers.** All gone (2026-12-05). The Bank's rules are in the `Game` methods, `calc` and `isActive`, its choices
  in `AI`, its display in `render`, `seatHTML`, `renderHand`, `constructInfo` and `openRules`. The Campaign, mid-game
  saving, the home screen and the tutorial are called directly from the functions they change: `startGame`, `follow`,
  `overHTML`, `openSetup`, `openCampaign`, `openModal`, `closeModal`, `answerCurrent`, `flungTarget`, `checkpoint`,
  `handReview`, `personaIntro`, `coachPanel`, `renderNow`, `renderPrompt` and `renderBuildSheet`. No file reassigns a
  function from an earlier file.
- **Leaks across the line.** Game rules set by the table (`web/drive.js` `drawRuleOpts`, `web/setup.js` `startGame`
  calling `setMonoTraining` and `setBankCards`); the engine asks the computer players for a Cob when a Replay has none
  (`engine/game.js` calls `AI.construct`).
- **Modules.** Files share one global scope. Now that the wrappers are gone they can become ES modules with imports that only
  point down: front ends → helpers (AI, narration) → engine → cards.
- **The audio mode.** The Audio Table becomes a voice mode of this same front end, and the voice server builds from
  `engine/`, `cards/` and `ai/` instead of a copied `game.js`.

`build/split-from-page.py` and `build/split-ranges.json` record how the page was split.
