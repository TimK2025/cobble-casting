// ---------------------------------------------------------------------------
// Cobble Casting — card Effects, as data from the card sets (sets repository FORMAT.md lists the vocabulary)
// w (when):  C continuous · P pong-only · B block-only · CC continuous+collide
//            BC block+collide · PC pong+collide · IN incoming pong (step 1)
//            IM immediate block (step 4) · PL play · OP optional play
// Conditions are plain data (if: this Cob and the opposing one; ifPuck: an Immediate's incoming Puck),
// read by engine/conditions.js
// ---------------------------------------------------------------------------
import { SETS } from './sets.js';
export const ELEMENTS = ['light','darkness','space','time','force','earth','air','fire','water','life','mind','cold','fate'];
export const CLASSIC4 = ['earth','air','fire','water'];
// 2026-11-16 vocabulary: the Turnings, which conditions may name in place of their Elements
export const TURNINGS = { cosmic: ['light', 'darkness'], foundational: ['space', 'time', 'force'], alchemical: ['fire', 'air', 'cold', 'water', 'earth'] };

// each card's Effects by card id; retired cards keep theirs (Clone, Incoming Tides, Perfect Echo)
export const EFFECTS = {};
for (const set of SETS) if (set.kind !== 'overlay') {
  for (const c of set.cards) if (c.effects) EFFECTS[c.id] = c.effects;
  for (const id in set.retired || {}) if (set.retired[id].effects) EFFECTS[id] = set.retired[id].effects;
}

// Rulings the engine had to make where card text or the V34 manual leaves room.
export const INTERPRETATIONS = [
  ['Magic-Core Cobs', 'Anti-Magic and Counterspell destroy Magic-Core Cobs: Cobs whose Core carries the Magic Realm mark. Every Basic card is Magic, so in Cobble Casting alone they destroy any Opposing Cob.'],
  ['Boosts', '"Boosts each" applies once per Boost card; "If Boosted" applies once if the Cob has any Boost.'],
  ['Strengthen Elements', '"Strengthened <Element> each" counts Element icons on Strengthen cards only. Raw Power icons are not Elements.'],
  ['Inferno', 'Each Element on a Strengthen gives +2 Fire; those Strengthen Elements themselves add no Power (the Fire does).'],
  ['Potion', 'With Life, Place 3 deck cards, then Discard Potion. If Potion is the Core, discarding it destroys the Cob.'],
  ['Summon Undead', 'All revealed discards with Life become Strengthens; the rest go back to the discards.'],
  ['Puck destroyed before a Block', 'If Incoming effects destroy the Puck, the Receiver draws a card and Serves (same as both Cobs destroyed).'],
  ['Silence', '"Receiver cannot React" means no Block is played, so the Receiver Takes the Hit.'],
  ['Time Skip', 'Skipping Collide Effects also drops Collide-only Effects from Power vs Power.'],
  ['Deflect target', 'The other player with the most Collected cards plus cards in hand; ties go to the one closest to the Receiver\'s left.'],
  ['Face-down cards', 'Count as cards in the Cob but contribute no Power (no Elements, no Raw Power) and no Effects.'],
  ['Immovable vs. Unstoppable', 'Immovable is applied first, then Unstoppable — so Unstoppable wins the tie.'],
];

