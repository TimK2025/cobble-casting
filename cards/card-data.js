// Every card, built from the card sets (cards/sets.js, synced from the sets repository by build/sync-sets.mjs).
// CARD_DATA holds the rules and visual fields of each card in deck order; art, flavour and a Training card's
// Standard rarity are gathered into their own tables, as the front ends read them.
import { SETS } from './sets.js';
const VISUAL_ONLY = ['effects', 'art', 'flavor', 'standardRarity'];
export const CARD_DATA = [];
export const ART = {};
export const FLAVOR = {};
// rarity of each Training card inside the Standard pool
export const STD_T1_RARITY = {};
// a 60-card Standard game pulls this many of each rarity from the pool, at random, no copies
export const STANDARD_RECIPE = (SETS.find(s => s.recipe) || {}).recipe || null;
// [card: [fx lines], [Effects]]: every line and Effect of the Bank overlay exists only in Bank games (setBankCards)
export const BANK_CARDS = {};
// each card's Realm and set, by card id; a condition's list may name a Realm (lower case, e.g. magic) or a set code
export const REALM_OF = {};
export const SET_OF = {};
export const REALMS = [...new Set(SETS.map(s => (s.realm || '').toLowerCase()).filter(Boolean))];
export const SET_CODES = SETS.filter(s => s.kind !== 'overlay').map(s => s.code);
for (const set of SETS) {
  if (set.kind === 'overlay') { for (const c of set.cards) BANK_CARDS[c.id] = [c.fx, c.effects]; continue; }
  for (const c of set.cards) {
    const d = {}; for (const k in c) if (!VISUAL_ONLY.includes(k)) d[k] = c[k];
    CARD_DATA.push(d);
    REALM_OF[c.id] = (set.realm || '').toLowerCase();
    SET_OF[c.id] = set.code;
    if (c.art) ART[c.id] = c.art;
    if (c.flavor !== undefined) FLAVOR[c.id] = c.flavor;
    if (c.standardRarity) STD_T1_RARITY[c.name] = c.standardRarity;
  }
  for (const id in set.retired || {}) if (set.retired[id].art) ART[id] = set.retired[id].art;
}
export const ICONS={"enhanceaction": [96, 65], "fire": [96, 96], "boosts": [96, 96], "fate": [96, 96], "discarddeck": [76, 96], "anyelement": [96, 96], "totalpower": [96, 96], "modifiers": [96, 96], "deck": [76, 96], "reveal": [96, 63], "discard": [96, 65], "step_6_spells_collide": [96, 31], "unblockable": [96, 66], "surge": [96, 96], "blockcollidetriggered": [96, 96], "boostedenhance": [72, 96], "place": [96, 64], "corecard": [69, 96], "step_7_power_v_power": [144, 144], "heldcards5": [96, 96], "opposing": [96, 65], "augment": [72, 96], "strengthenaction": [96, 64], "step_5_Immediate_block": [96, 96], "magic": [96, 96], "move": [96, 66], "discards5": [69, 96], "incoming": [96, 96], "powerVPower": [144, 144], "conditionarrow": [96, 77], "pongtriggered": [96, 96], "witharrow": [96, 59], "strengthened": [96, 96], "thiscard": [69, 96], "blocktriggered": [96, 96], "pong": [123, 144], "collect": [96, 64], "deflect": [96, 64], "player": [94, 96], "water": [96, 96], "earth": [96, 96], "replace": [96, 65], "light": [96, 96], "remove": [96, 63], "destroy": [96, 96], "mind": [96, 96], "shift": [96, 64], "time": [96, 96], "each": [96, 76], "power": [96, 96], "draw": [96, 64], "plus": [96, 96], "block": [137, 144], "boost": [82, 96], "withoutarrow": [96, 59], "space": [96, 96], "darkness": [96, 96], "held": [96, 96], "ifarrow": [96, 74], "pull": [96, 64], "life": [96, 96], "collide": [144, 144], "continuouscollide": [96, 94], "persistence": [54, 96], "card": [69, 96], "thiscreation": [74, 96], "air": [96, 96], "destroyedby": [96, 65], "redirect": [96, 64], "continuous": [144, 144], "swap": [96, 64], "boostaction": [96, 65], "pongcollide": [96, 96], "immediate": [96, 96], "playoptional": [96, 94], "enhance": [96, 96], "heldcards1": [96, 96], "replay": [96, 64], "blockcollide": [96, 96], "discards1": [95, 96], "continuouscollidetriggered": [96, 96], "step_4_unblockable_check": [96, 66], "equip": [75, 96], "step_2_incoming_pong": [96, 96], "step_3_receiver_reacts": [96, 39], "cold": [96, 96], "triggeredarrow": [96, 64], "step_1_automatic_hit": [96, 39], "force": [96, 96], "continuoustriggered": [95, 96], "play": [144, 144], "collideAdvantage": [144, 144], "deckcards1": [93, 96], "incoming_pong": [96, 61], "heldcards6": [96, 96], "receiverReacts": [95, 96], "deckcards5": [70, 96], "ctx-always-block": [168, 144], "ctx-always-puck": [168, 144], "ctx-always": [144, 144], "ctx-collide-block": [144, 144], "ctx-collide-puck": [144, 144], "ctx-collide": [144, 144], "ctx-immediate": [144, 144], "ctx-incoming": [144, 144], "ctx-onplay-block": [144, 144], "ctx-onplay-puck": [144, 144], "ctx-onplay": [144, 144], "ctx-when-block": [168, 144], "ctx-when-puck": [168, 144], "ctx-when": [144, 144], "ctx-play": [144, 144], "ctx-play-puck": [168, 144], "ctx-play-block": [168, 144], "ctx-triggered": [144, 144], "ctx-triggered-puck": [168, 144], "ctx-triggered-block": [168, 144], "triggered": [144, 144], "optional": [144, 72], "lead-rallystart": [144, 72], "lead-service": [144, 72], "lead-touch": [144, 72], "lead-receive": [144, 72], "lead-takehit": [144, 72], "firststrike": [144, 72], "effect": [202, 144], "step-firststrike": [144, 144], "step-effects": [144, 144], "step-pvp": [144, 144], "ctx-always-bank": [168, 144], "ctx-triggered-bank": [168, 144], "ctx-collide-bank": [168, 144], "bank": [110, 144], "gains": [144, 144], "loses": [144, 144]};
