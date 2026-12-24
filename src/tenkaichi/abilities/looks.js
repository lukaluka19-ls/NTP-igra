// How every signature and super is shown: the view's side of rules.js, by the same keys. A look may
// have:
//   pose(fighter)   what the body does: { clip, from, to }, a clip of ABILITY_CUES (view/clips.js)
//                   spread over those ticks of the move, or left to run without them
//   create()        builds what is drawn: { object, show({ match, casters, glows, time }), dispose() }
//   shapes          names of the shots it draws itself, which then get no orb
//   sounds          what of engine/soundHandler.js is heard: { began, powerUp } and, by name, whatever
//                   its rules report
//   cheer           { words, voice, rate, pitch }: what is called when its rules report 'cheer'
//   glow, label     of a power-up: the colour round the body and the words on the HUD

import { beerLook } from './beer.look.js';
import { chairLook } from './chair.look.js';
import { foosballLook } from './foosball.look.js';
import { probajLook } from './probaj.look.js';
import { standInLook } from './standIn.look.js';

export const ABILITY_LOOKS = Object.freeze({ beer: beerLook, chair: chairLook, foosball: foosballLook, probaj: probajLook });

export const findLook = key => ABILITY_LOOKS[key] ?? standInLook;
