// Practice cards (Tim, 2026-11-26): the tutorial deck's first stage, made for it — no Effects, one Element, one to three icons.
// Eight familiar Elements, three sizes each: 1 icon (that Element), 2 (Element + Raw Power), 3 (Element ×2 + Raw Power).
// They appear only in the tutorial (deck mode 'tutorial'); every other deck leaves them out.
import { CARD_DATA, FLAVOR } from './card-data.js';
(function () {
  const SETS = [
    ['fire', ['Spark', 'Ember', 'Bonfire'], ['A flicker, nothing more.', 'Still warm, and wants to be fed.', 'Big enough to see from the stands.']],
    ['water', ['Droplet', 'Stream', 'Tide'], ['Small, but it finds a way.', 'Always moving, never in a hurry.', 'Comes in whether you like it or not.']],
    ['air', ['Breeze', 'Draft', 'Whirlwind'], ['You feel it before you see it.', 'Under the door and across the floor.', 'Everything loose goes with it.']],
    ['earth', ['Pebble', 'Stone', 'Boulder'], ['Fits in a pocket.', 'Fits in a hand.', 'Fits nowhere at all.']],
    ['cold', ['Frost', 'Icicle', 'Snowdrift'], ['A white edge on the morning.', 'Sharp at one end.', 'Deeper than it looks.']],
    ['light', ['Glimmer', 'Candle', 'Sunbeam'], ['Catches the eye, then gone.', 'Enough to read by.', 'Straight through the clouds.']],
    ['darkness', ['Shadow', 'Murk', 'Nightfall'], ['Always one step behind you.', 'Hard to see into, harder to leave.', 'The whole Rink goes quiet.']],
    ['force', ['Nudge', 'Shove', 'Thrust'], ['Just enough to move it.', 'Not polite about it.', 'All the weight behind one push.']],
  ];
  let n = 0;
  for (const [el, names, ideas] of SETS) {
    const comps = [[el], [el, 'power'], [el, el, 'power']];
    names.forEach((name, i) => {
      n++;
      const id = 'PR-' + String(n).padStart(2, '0');
      CARD_DATA.push({ id, name, type: 'Training', rarity: 'Common', jumbo: false, tutorial: true, level: 'Training',
        release: 'Practice', comp: comps[i], base: comps[i].length, fx: [], idea: ideas[i] });
      if (typeof FLAVOR !== 'undefined') FLAVOR[id] = ideas[i];   // the flavour line shows on the card
    });
  }
})();

