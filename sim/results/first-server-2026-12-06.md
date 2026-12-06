# First-Server draw test, 2026-12-06

`node sim/seats.mjs <players> 600 --first-pay <variant>` (computer players, no Bank, hand 5; same 600 seeds per cell).
Variants: revealed = the game's rule (the first Server keeps their lowest revealed card) · best = the highest revealed card ·
both = their revealed card and one from the deck · top = one from the deck · top2 = two · none = nothing ·
random = no draw, seats take turns Serving first, one card from the deck.

First Server's win rate (fair share in brackets; ±95% margin):

| players | revealed | best | both | top | top2 | none | random |
|---|---|---|---|---|---|---|---|
| 2 (50%) | 50.2% ±4.0 | 51.2% ±4.0 | 50.8% ±4.0 | 49.7% ±4.0 | 56.0% ±4.0 | 44.6% ±4.0 | 50.8% ±4.0 |
| 3 (33%) | 30.4% ±3.7 | 31.6% ±3.7 | 28.9% ±3.6 | 30.2% ±3.7 | 28.4% ±3.6 | 28.2% ±3.6 | 27.5% ±3.6 |
| 4 (25%) | 14.2% ±2.8 | 20.7% ±3.2 | 17.8% ±3.1 | 19.4% ±3.2 | 19.3% ±3.2 | 19.7% ±3.2 | 19.2% ±3.2 |
| 5 (20%) | 11.5% ±2.6 | 17.1% ±3.0 | 15.0% ±2.9 | 13.6% ±2.7 | 13.5% ±2.7 | 14.1% ±2.8 | 14.9% ±2.8 |

Why (game's rule, by position after the first Server; 0 = the first Server):

- 3 players, revealed: Serves per game [2.557, 1.48, 1.51]; cards Collected [3.148, 3.222, 3.165]; score [8.993, 9.575, 9.502]; wins [0.304, 0.359, 0.338]
- 4 players, revealed: Serves per game [2.447, 1.453, 1.42, 1.425]; cards Collected [4.257, 4.325, 4.31, 4.328]; score [12.16, 13.568, 13.582, 13.667]; wins [0.142, 0.281, 0.289, 0.288]
- 4 players, none: Serves per game [2.45, 1.435, 1.412, 1.45]; cards Collected [4.287, 4.317, 4.322, 4.308]; score [12.732, 13.595, 13.692, 13.785]; wins [0.197, 0.239, 0.289, 0.276]
- 5 players, revealed: Serves per game [2.435, 1.397, 1.38, 1.32, 1.385]; cards Collected [5.277, 5.332, 5.353, 5.415, 5.393]; score [15.805, 17.05, 17.142, 17.705, 17.223]; wins [0.124, 0.212, 0.2, 0.256, 0.209]

## Variant: collect (Tim, 2026-12-06)

The first Server Collects their lowest revealed card, then draws 1 (`--first-pay collect`), 600 games each:

| players | first Server wins | fair | Serves per game, first Server vs others | Hits Taken per game | share of Serves aimed at them |
|---|---|---|---|---|---|
| 2 | 62.3% ±3.9 | 50% | 2.47 vs 1.14 | | |
| 3 | 26.0% ±3.5 | 33% | 2.90 vs ~1.09 | | |
| 4 | 11.0% ±2.5 | 25% | 3.04 vs ~1.09 | 1.98 vs ~1.13 (game's rule: 1.49 vs ~1.42) | 29% (game's rule: 21%) |
| 5 | 7.1% ±2.1 | 20% | 3.21 vs ~1.08 | | |

With a card already Collected the first Server is the leader, and the computer players aim at the leader
(ai/smart.js weighs a target's Collection size), so the first Server Takes more Hits and Serves more.

## Variants: highest card first, and Collect one (Tim, 2026-12-06)

high = the highest revealed card Serves first (keeps it). lowcollect / highcollect = the lowest / highest card Serves first,
takes their revealed card and one from the deck into hand, Collects one card from their hand, then Serves.
600 games each, same seeds. First Server's win rate:

| players (fair) | game's rule | high | lowcollect | highcollect |
|---|---|---|---|---|
| 2 (50%) | 50.2% ±4.0 | 48.3% ±4.0 | 71.5% ±3.6 | 74.3% ±3.5 |
| 3 (33%) | 30.4% ±3.7 | 31.5% ±3.7 | 44.4% ±4.0 | 46.6% ±4.0 |
| 4 (25%) | 14.2% ±2.8 | 20.3% ±3.2 | 25.2% ±3.5 | 30.5% ±3.7 |
| 5 (20%) | 11.5% ±2.6 | 13.4% ±2.7 | 21.3% ±3.3 | 24.8% ±3.5 |

## Variant: Collect one without the deck card (Tim, 2026-12-06)

lownodraw / highnodraw = the lowest / highest card Serves first, takes their revealed card into hand, Collects one card
from their hand, then Serves (no deck card). 600 games each, same seeds. First Server's win rate:

| players (fair) | game's rule | lownodraw | highnodraw | lowcollect (with deck card) |
|---|---|---|---|---|
| 2 (50%) | 50.2% ±4.0 | 67.8% ±3.7 | 74.8% ±3.5 | 71.5% ±3.6 |
| 3 (33%) | 30.4% ±3.7 | 37.1% ±3.9 | 44.8% ±4.0 | 44.4% ±4.0 |
| 4 (25%) | 14.2% ±2.8 | 28.6% ±3.6 | 31.3% ±3.7 | 25.2% ±3.5 |
| 5 (20%) | 11.5% ±2.6 | 18.7% ±3.1 | 23.8% ±3.4 | 21.3% ±3.3 |

## Adopted (Tim, 2026-12-06)

The game's rule is now: the lowest card Serves first and keeps it; with 3 or more players they then Collect one card
from their hand before Serving; with 2 players they only keep it. sim/baseline.json updated: 2 players unchanged;
3–5 players about 0.2–0.6 fewer Rallies per game (the first Server starts one card closer to the end).
