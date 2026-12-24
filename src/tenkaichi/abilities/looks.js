// How every signature and super is shown: the view's side of rules.js, by the same keys. A look may
// have:
//   pose(fighter)   what the body does: { clip, from, to }, a clip of ABILITY_CUES (view/clips.js)
//                   spread over those ticks of the move, or left to run without them
//   create()        builds what is drawn: { object, show({ match, casters, heads, glows, time }), dispose() };
//                   casters: who is in the move now; heads: where each fighter's head is
//   shapes          names of the shots it draws itself, which then get no orb
//   sounds          what of engine/soundHandler.js is heard: { began, powerUp } and, by name, whatever
//                   its rules report
//   cheer           { words, voice, rate, pitch }: what is called when its rules report 'cheer'
//   glow, label     of a power-up: the colour round the body and the words on the HUD
//   burnColour      of a burn or poison, with label: what rises from the one it drains

import { beerLook } from './beer.look.js';
import { chairLook } from './chair.look.js';
import { foosballLook } from './foosball.look.js';
import { guitarLook } from './guitar.look.js';
import { probajLook } from './probaj.look.js';
import { psychicLook } from './psychic.look.js';
import { pumpkinLook } from './pumpkin.look.js';
import { standInLook } from './standIn.look.js';
import { tokensLook } from './tokens.look.js';
import { trovanjeLook } from './trovanje.look.js';

export const ABILITY_LOOKS = Object.freeze({
  beer: beerLook, chair: chairLook, foosball: foosballLook, guitar: guitarLook, probaj: probajLook,
  psychic: psychicLook, pumpkin: pumpkinLook, tokens: tokensLook, trovanje: trovanjeLook,
});

export const findLook = key => ABILITY_LOOKS[key] ?? standInLook;
