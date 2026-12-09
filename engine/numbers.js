// Numbers in card data (sets repository FORMAT.md, "Numbers"). A count or amount is a plain number, or
//   { of: <reference>, div?, mul?, round?: 'down'|'up', min?, max? }   (min and max may be Numbers themselves)
// The references are read from the situation an Effect runs in, which the engine hands over as `refs`:
// a function from a reference name to a number.
// A reference may take an Element (el): structureElements, colliderElements, strengthenElements (without one: all
// the Strengthens' Elements).
export const NUMBER_REFS = ['puckTotalPower', 'colliderTotalPower', 'cardsInThisCob', 'boosts', 'modifiers', 'strengthens',
  'enhances', 'strengthenElements', 'structureElements', 'colliderElements', 'sharedElements', 'banked', 'heldCards', 'them',
  'removed', 'itsRawPower'];
export const isNumber = v => !!v && typeof v === 'object' && typeof v.of === 'string';

export function numberOf(spec, refs) {
  if (typeof spec === 'number') return spec;
  if (!spec || typeof spec !== 'object') throw new Error(`not a Number: ${JSON.stringify(spec)}`);
  if (!NUMBER_REFS.includes(spec.of)) throw new Error(`unknown Number reference: ${spec.of}`);
  let v = refs(spec.of, spec);
  if (spec.mul != null) v *= numberOf(spec.mul, refs);
  if (spec.div != null) v /= numberOf(spec.div, refs);
  if (spec.round === 'up') v = Math.ceil(v); else if (spec.round === 'down' || !Number.isInteger(v)) v = Math.floor(v);
  if (spec.min != null) v = Math.max(v, numberOf(spec.min, refs));
  if (spec.max != null) v = Math.min(v, numberOf(spec.max, refs));
  return v;
}
