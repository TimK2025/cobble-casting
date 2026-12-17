// Every card, built from the card sets (cards/sets.js, synced from the sets repository by build/sync-sets.mjs).
// CARD_DATA holds the rules and visual fields of each card in deck order; art, flavour and a Training card's
// Standard rarity are gathered into their own tables, as the front ends read them.
import { SETS } from './sets.js';
const VISUAL_ONLY = ['effects', 'art', 'flavor', 'standardRarity', 'fx'];
export const CARD_DATA = [];
export const ART = {};
export const FLAVOR = {};
// rarity of each Training card inside the Standard pool
export const STD_T1_RARITY = {};
// a 60-card Standard game pulls this many of each rarity from the pool, at random, no copies
export const STANDARD_RECIPE = (SETS.find(s => s.recipe) || {}).recipe || null;
// card: [Effects]: every Effect of the Bank overlay exists only in Bank games (setBankCards); its printed lines are written from them
export const BANK_CARDS = {};
// each card's Realm and set, by card id; a condition's list may name a Realm (lower case, e.g. magic) or a set code
export const REALM_OF = {};
export const SET_OF = {};
export const REALMS = [...new Set(SETS.map(s => (s.realm || '').toLowerCase()).filter(Boolean))];
export const SET_CODES = SETS.filter(s => s.kind !== 'overlay').map(s => s.code);
for (const set of SETS) {
  if (set.kind === 'overlay') { for (const c of set.cards) BANK_CARDS[c.id] = c.effects; continue; }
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
export const ICONS={"enhanceaction": [96, 65], "fire": [96, 96], "boosts": [96, 96], "fate": [96, 96], "discarddeck": [76, 96], "anyelement": [96, 96], "totalpower": [96, 96], "modifiers": [96, 96], "deck": [76, 96], "reveal": [96, 63], "discard": [96, 65], "unblockable": [96, 66], "place": [96, 64], "corecard": [69, 96], "strengthenaction": [96, 64], "magic": [96, 96], "incoming": [96, 96], "powerVPower": [144, 144], "witharrow": [96, 59], "strengthened": [96, 96], "thiscard": [69, 96], "pong": [123, 144], "collect": [96, 64], "deflect": [96, 64], "player": [94, 96], "water": [96, 96], "earth": [96, 96], "replace": [96, 65], "light": [96, 96], "remove": [96, 63], "destroy": [96, 96], "mind": [96, 96], "time": [96, 96], "each": [96, 76], "power": [96, 96], "draw": [96, 64], "plus": [96, 96], "block": [137, 144], "boost": [82, 96], "withoutarrow": [96, 59], "space": [96, 96], "darkness": [96, 96], "held": [96, 96], "pull": [96, 64], "life": [96, 96], "collide": [144, 144], "card": [69, 96], "thiscreation": [74, 96], "air": [96, 96], "redirect": [96, 64], "continuous": [144, 144], "boostaction": [96, 65], "immediate": [96, 96], "enhance": [96, 96], "replay": [96, 64], "cold": [96, 96], "force": [96, 96], "play": [144, 144], "receiverReacts": [95, 96], "ctx-always-block": [168, 144], "ctx-always-puck": [168, 144], "ctx-always": [144, 144], "ctx-collide-block": [144, 144], "ctx-collide-puck": [144, 144], "ctx-collide": [144, 144], "ctx-immediate": [144, 144], "ctx-incoming": [144, 144], "ctx-when-block": [168, 144], "ctx-when-puck": [168, 144], "ctx-when": [144, 144], "ctx-play": [144, 144], "ctx-play-puck": [168, 144], "ctx-play-block": [168, 144], "ctx-triggered": [144, 144], "ctx-triggered-puck": [168, 144], "ctx-triggered-block": [168, 144], "triggered": [144, 144], "optional": [144, 72], "lead-rallystart": [144, 72], "lead-service": [144, 72], "lead-touch": [144, 72], "lead-receive": [144, 72], "lead-takehit": [144, 72], "firststrike": [144, 72], "step-firststrike": [144, 144], "step-effects": [144, 144], "step-pvp": [144, 144], "ctx-always-bank": [168, 144], "ctx-triggered-bank": [168, 144], "ctx-collide-bank": [168, 144], "bank": [110, 144], "gains": [116, 116], "loses": [116, 116]};
