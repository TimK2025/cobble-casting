// Every card, for the engine, the computer players and the front ends. The cards come from the card sets
// (cards/sets.js, a pinned copy of the sets repository; build/sync-sets.mjs refreshes it), in deck order: the
// original Basic pool, Training T1, Standard S1, the Rinks' signature cards, the practice deck; the Bank overlay adds
// lines to cards of the others. Import card names from here.
export * from './sets.js';
export * from './card-data.js';
export * from './effects.js';
