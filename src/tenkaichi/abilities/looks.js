// How every signature and super is shown: the view's side of rules.js, by the same keys. A look may
// have:
//   pose(fighter)   what the body does: { clip, from, to }, a clip of ABILITY_CUES (view/clips.js)
//                   spread over those ticks of the move, or left to run without them
//   create()        builds what is drawn: { object, show({ match, casters, glows, time }), dispose() }
//   shapes          names of the shots it draws itself, which then get no orb
//   sounds          { began, powerUp }: what of engine/soundHandler.js is heard
//   glow, label     of a power-up: the colour round the body and the words on the HUD

import { beerLook } from './beer.look.js';
import { chairLook } from './chair.look.js';
import { standInLook } from './standIn.look.js';

export const ABILITY_LOOKS = Object.freeze({ beer: beerLook, chair: chairLook });

export const findLook = key => ABILITY_LOOKS[key] ?? standInLook;
