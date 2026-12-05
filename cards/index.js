// Every card, for the engine, the computer players and the front ends. The card sets add themselves to CARD_DATA and
// EFFECTS when they load, and their order is the order of CARD_DATA (and so of the decks): Training, Standard, the
// Rinks' signature cards, the practice deck. Import card names from here, never from a set's own file, so the sets
// always load first and in this order.
import './card-data.js';
import './effects.js';
import './training.js';
import './standard.js';
import './rink-signature.js';
import './practice.js';
import './bank-cards.js';
export * from './card-data.js';
export * from './effects.js';
export * from './standard.js';
export * from './bank-cards.js';
