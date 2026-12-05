// Rink signature cards (2026-11-18) — cards found only in one Campaign Rink's pool. Each Rink's theme sets its lean
// (campaign.js CAMP_RINKS: which Elements and Effect kinds its pool favours); these cards carry the theme further.
// Standard-tier cards follow the S1 v3 budget: ≤ 4 icons, net potential ≤ 5 (rules-reference.md "Effect vocabulary").
// Ropewalk cards are Training-tier: one Element kind, one simple Effect.
import { CARD_DATA } from './card-data.js';
import { EFFECTS, add, oHas, oLacks } from './effects.js';
(function () {
  const P = n => '{{power}}'.repeat(n);
  const T = (el, n) => `{{${el}}}`.repeat(n);
  const cards = [
    // ── The Ropewalk — Air and Space, the Caromers: Redirect, Deflect, things sent flying (Training tier)
    ['RW-1', 'ropewalk', 'Training', 'Tow Line', 'Hauls anything heavy back the way it came.', ['air', 'air', 'power'], [['immediate', 'Against {{earth}} Earth, {{redirect}} Redirect.']], [{ w:'IM', k:'redirect', ifp: p => p.view.has('earth') }]],
    ['RW-2', 'ropewalk', 'Training', 'Pulley Block', 'Turns a hard pull into a gentle one.', ['space', 'space'], [['immediate', 'Against {{force}} Force, {{deflect}} Deflect.']], [{ w:'IM', k:'deflect', ifp: p => p.view.has('force') }]],
    ['RW-3', 'ropewalk', 'Training', 'Kite', 'Rides the wind wherever it blows.', ['air', 'air', 'air'], [['pong', `{{plus}}${P(2)}`]], [{ w:'P', ...add({ power:2 }) }]],
    ['RW-4', 'ropewalk', 'Training', 'Spliced Cord', 'Two ends made one, and stronger for it.', ['space', 'space', 'power'], [['block', `Against {{space}} Space, {{plus}}${P(3)}`]], [{ w:'B', ...add({ power:3 }, { if: oHas('space') }) }]],
    ['RW-5', 'ropewalk', 'Training', 'Slingshot', 'The Ropewalk crew\'s favourite toy.', ['air', 'air'], [['immediate', 'Against {{air}} Air, {{redirect}} Redirect.']], [{ w:'IM', k:'redirect', ifp: p => p.view.has('air') }]],
    ['RW-6', 'ropewalk', 'Training', 'Hemp Coil', 'Soaks up a blow and springs back.', ['space', 'space', 'space'], [['block', `{{plus}}${P(1)}`]], [{ w:'B', ...add({ power:1 }) }]],
    // ── Tar Street — Fire and Darkness, the Breakers: give the Collider an Element, then strike it
    ['TS-1', 'tarstreet', 'Common', 'Pitch Pot', 'Whatever it splashes turns black.', ['darkness', 'darkness'], [['continuous-collide', 'The Collider gains {{darkness}} Darkness.'], ['block', `{{plus}}${P(2)}`]], [{ w:'CC', k:'grant', el:'darkness' }, { w:'B', ...add({ power:2 }) }]],
    ['TS-2', 'tarstreet', 'Common', 'Tallow Torch', 'Burns away the dark, and little else.', ['fire', 'light'], [['continuous-collide', '{{destroy}} Destroys {{darkness}} Darkness.'], ['continuous', `{{plus}}${P(1)}`]], [{ w:'CC', k:'destroys', if: oHas('darkness') }, { w:'C', ...add({ power:1 }) }]],
    ['TS-3', 'tarstreet', 'Uncommon', 'Tarred Rope', 'Catches light from anything it touches.', ['darkness', 'fire'], [['continuous-collide', 'The Collider gains {{fire}} Fire.'], ['continuous', `{{plus}}${P(2)}`]], [{ w:'CC', k:'grant', el:'fire' }, { w:'C', ...add({ power:2 }) }]],
    ['TS-4', 'tarstreet', 'Uncommon', "Chandler's Snuffer", 'One pinch and the flame is gone.', ['cold', 'darkness'], [['continuous-collide', 'The Collider loses {{fire}} Fire.'], ['continuous', `{{plus}}${P(2)}`]], [{ w:'CC', k:'strip', el:'fire' }, { w:'C', ...add({ power:2 }) }]],
    ['TS-5', 'tarstreet', 'Rare', 'Wick Witch', 'Feeds her flame on whatever she burns.', ['fire', 'mind'], [['continuous-collide', '{{destroy}} Destroys {{darkness}} Darkness.'], ['block-on', 'On Destroying the Puck, {{boostaction}} Boost from {{discarddeck}}.']], [{ w:'CC', k:'destroys', if: oHas('darkness') }, { w:'B', k:'onDestroys', place:'boo', from:'discard', n:1 }]],
    ['TS-6', 'tarstreet', 'Rare', 'Black Lantern', 'Shines only for those who live in the dark.', ['darkness'], [['continuous-collide', `Against {{darkness}} Darkness, {{plus}}${P(6)}`]], [{ w:'CC', ...add({ power:6 }, { if: oHas('darkness') }) }]],
    // ── Harbor Hall — Water and Cold, the Wardens: walls, Parry, the sea turning to ice
    ['HH-1', 'harbor', 'Common', 'Breakwater', 'The sea breaks on it, and it stays.', ['water', 'water'], [['block', 'If it would be {{destroy}} Destroyed by Power vs Power, {{deflect}} Deflect instead.'], ['block', `{{plus}}${P(1)}`]], [{ w:'B', k:'parry' }, { w:'B', ...add({ power:1 }) }]],
    ['HH-2', 'harbor', 'Uncommon', 'Ice Floe', 'The harbour freezes from the edges in.', ['cold', 'water'], [['continuous-collide', "All the Collider's {{water}} Water becomes {{cold}} Cold."], ['block', '{{plus}}{{cold}} for each {{cold}} Cold.']], [{ w:'CC', k:'shift', from:'water', to:'cold' }, { w:'B', ...add({ cold:1 }, { per:'inh:cold' }) }]],
    ['HH-3', 'harbor', 'Uncommon', 'Harbor Chain', 'Stretched across the harbour mouth at night.', ['force', 'water'], [['continuous', 'Immune to {{destroy}} Destroys.'], ['block', `{{plus}}${P(2)}`]], [{ w:'C', k:'immune', to:'destroys' }, { w:'B', ...add({ power:2 }) }]],
    ['HH-4', 'harbor', 'Rare', 'Dock Crane', 'Lifts whatever lands on the quay.', ['force', 'earth'], [['block-on', 'On Destroying the Puck, {{strengthenaction}} Strengthen from {{deck}}.'], ['block', `{{plus}}${P(1)}`]], [{ w:'B', k:'onDestroys', place:'str', from:'deck', n:1 }, { w:'B', ...add({ power:1 }) }]],
    ['HH-5', 'harbor', 'Common', 'Frost Rime', 'Everything near it grows a skin of ice.', ['cold', 'cold'], [['continuous-collide', 'The Collider gains {{cold}} Cold.'], ['block', `{{plus}}${P(2)}`]], [{ w:'CC', k:'grant', el:'cold' }, { w:'B', ...add({ power:2 }) }]],
    ['HH-6', 'harbor', 'Rare', 'Sea Wall', 'Built for storms, not for fire.', ['water', 'earth', 'earth'], [['block', `{{plus}}${P(2)}, except against {{fire}} Fire.`]], [{ w:'B', ...add({ power:2 }, { if: oLacks('fire') }) }]],
    // ── The City Rink — neutral and wide: a bit of everything, unconditional abilities only at Legendary
    ['CR-1', 'city', 'Rare', 'Gilded Gauntlet', 'Dims the shine on anything it grips.', ['force', 'light'], [['continuous-collide', 'The Collider loses {{light}} Light.'], ['continuous', `{{plus}}${P(2)}`]], [{ w:'CC', k:'strip', el:'light' }, { w:'C', ...add({ power:2 }) }]],
    ['CR-2', 'city', 'Uncommon', 'Mirror Pool', 'Shows you yourself, then sends you back.', ['water', 'light'], [['immediate', 'Against {{light}} Light, {{redirect}} Redirect.'], ['continuous', `{{plus}}${P(1)}`]], [{ w:'IM', k:'redirect', ifp: p => p.view.has('light') }, { w:'C', ...add({ power:1 }) }]],
    ['CR-3', 'city', 'Common', 'Tollkeeper', 'Nothing crosses the bridge without paying.', ['earth', 'fate'], [['block', `{{plus}}${P(3)}, except against {{fate}} Fate.`]], [{ w:'B', ...add({ power:3 }, { if: oLacks('fate') }) }]],
    ['CR-4', 'city', 'Uncommon', 'Clock Tower', 'Strikes on the hour, before anyone else.', ['time'], [['continuous-collide', '{{destroy}} Destroys {{time}} Time or {{space}} Space.'], ['continuous-collide', 'First Strike — its Collide Effects happen first.']], [{ w:'CC', k:'destroys', if: oHas('time','space') }, { w:'CC', k:'firstStrike' }]],
    ['CR-5', 'city', 'Common', 'Lamplighter', 'Leaves every street a little brighter.', ['fire', 'light'], [['continuous-collide', 'The Collider gains {{light}} Light.'], ['continuous', `{{plus}}${P(2)}`]], [{ w:'CC', k:'grant', el:'light' }, { w:'C', ...add({ power:2 }) }]],
    ['CR-6', 'city', 'Common', 'Saltwind', 'Off the sea and up every alley.', ['air', 'water'], [['continuous', `{{plus}}${P(2)}, except against {{earth}} Earth.`]], [{ w:'C', ...add({ power:2 }, { if: oLacks('earth') }) }]],
    ['CR-7', 'city', 'Uncommon', 'Pickpocket Crow', 'Snatches anything that glitters.', ['air', 'darkness'], [['immediate', 'Remove all cards with visible {{light}} Light from the Puck.'], ['continuous', `{{plus}}${P(1)}`]], [{ w:'IM', k:'remove', els:['light'] }, { w:'C', ...add({ power:1 }) }]],
    ['CR-8', 'city', 'Rare', 'Crowd Roar', 'The stands lift whoever is winning.', ['force', 'mind'], [['pong', `{{plus}}${P(2)} for each {{modifiers}} Modifier.`]], [{ w:'P', ...add({ power:2 }, { per:'mod' }) }]],
    ['CR-9', 'city', 'Legendary', 'The Old Wall', 'Older than the city, and it means to outlast it.', ['earth', 'earth'], [['continuous', 'Immune to {{destroy}} Destroys.'], ['block', 'If it would be {{destroy}} Destroyed by Power vs Power, {{deflect}} Deflect instead.']], [{ w:'C', k:'immune', to:'destroys' }, { w:'B', k:'parry' }]],
    ['CR-10', 'city', 'Legendary', 'Eye of the City', 'The Rink sees everything, and judges.', ['mind', 'fate'], [['continuous-collide', '{{destroy}} Destroys the Collider.']], [{ w:'CC', k:'destroys' }]],
  ];
  for (const [id, rink, rarity, name, idea, comp, fx, js] of cards) {
    CARD_DATA.push({ id, name, type: rarity === 'Training' ? 'Training' : 'Standard', rarity: rarity === 'Training' ? 'Common' : rarity, jumbo: false, rink, level: rarity === 'Training' ? 'Training' : 'Standard', release: 'R-' + rink, comp, fx, idea });
    EFFECTS[id] = js;
  }
})();

