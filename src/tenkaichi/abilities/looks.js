// How every signature and super is shown: the view's side of rules.js, by the same keys. A look may
// have:
//   pose(fighter)   what the body does: { clip, from, to }, a clip of ABILITY_CUES (view/fighter/clips.js)
//                   spread over those ticks of the move, or left to run without them; { clip, share }
//                   holds it that share of the way through
//   turn(fighter, still)  { yaw, pitch }: radians the drawn body is turned and tipped on top of its own way;
//                   still: reduced motion is asked for, so no shaking
//   tilt(fighter)   radians the whole view is rolled; not for one who asks for reduced motion
//   mount(fighter)  of one on an animal: { lift, isLegless }: how many metres above the feet the body is
//                   drawn, and whether its legs are gone, as with those turned into a horse
//   create({ portrait })  builds what is drawn: { object, show({ match, casters, heads, glows, camera, time, still }),
//                   dispose() }; portrait: the head picture of the fighter whose move it is, if they
//                   have one; casters: who is in the move now; heads: where each fighter's head is;
//                   still: reduced motion is asked for, so nothing flashes
//   carried(caster, victim)  of a grab: { yaw, pitch } added to how the one held is drawn
//   dazed           how the one its daze holds stands, { clip, share }, and the word for it on the HUD, label
//   tint            of a power-up: the light the body gives off, [red, green, blue]
//   flash           of a power-up: the colour the whole screen flashes as it takes hold (see hudReadouts.js)
//   shapes          names of the shots it draws itself, which then get no orb
//   sounds          what of shared/engine/soundHandler.js is heard: { began, powerUp } and, by name, whatever
//                   its rules report
//   cheer           { words, voice, rate, pitch }: what is called when its rules report 'cheer'
//   glow, label     of a power-up: the colour round the body and the words on the HUD
//   wading          of what fills the arena: the words on the HUD for one in it, { slowed, sped }
//   burnColour      of a burn or poison, with label: what rises from the one it drains

import { barbellLook } from './barbell.look.js';
import { beerLook } from './beer.look.js';
import { benchLook } from './bench.look.js';
import { bookLook } from './book.look.js';
import { centaurLook } from './centaur.look.js';
import { chairLook } from './chair.look.js';
import { contextLook } from './context.look.js';
import { cornerLook } from './corner.look.js';
import { eggLook } from './egg.look.js';
import { elephantLook } from './elephant.look.js';
import { floodLook } from './flood.look.js';
import { foosballLook } from './foosball.look.js';
import { footballLook } from './football.look.js';
import { guitarLook } from './guitar.look.js';
import { headbuttLook } from './headbutt.look.js';
import { levitationLook } from './levitation.look.js';
import { liftLook } from './lift.look.js';
import { overflowLook } from './overflow.look.js';
import { overtimeLook } from './overtime.look.js';
import { penaltyLook } from './penalty.look.js';
import { pillsLook } from './pills.look.js';
import { pravaLook } from './prava.look.js';
import { probajLook } from './probaj.look.js';
import { psychicLook } from './psychic.look.js';
import { pumpkinLook } from './pumpkin.look.js';
import { pumpkinheadLook } from './pumpkinhead.look.js';
import { rageLook } from './rage.look.js';
import { skewerLook } from './skewer.look.js';
import { sniffLook } from './sniff.look.js';
import { standInLook } from './standIn.look.js';
import { superglueLook } from './superglue.look.js';
import { tackleLook } from './tackle.look.js';
import { ticketsLook } from './tickets.look.js';
import { tigerLook } from './tiger.look.js';
import { timesheetLook } from './timesheet.look.js';
import { tokensLook } from './tokens.look.js';
import { trovanjeLook } from './trovanje.look.js';

export const ABILITY_LOOKS = Object.freeze({
  barbell: barbellLook, beer: beerLook, bench: benchLook, book: bookLook, centaur: centaurLook, chair: chairLook,
  context: contextLook, corner: cornerLook, egg: eggLook, elephant: elephantLook, flood: floodLook, foosball: foosballLook, football: footballLook, guitar: guitarLook, headbutt: headbuttLook,
  levitation: levitationLook, lift: liftLook, overflow: overflowLook, penalty: penaltyLook, pills: pillsLook, prava: pravaLook, probaj: probajLook, psychic: psychicLook, pumpkin: pumpkinLook, pumpkinhead: pumpkinheadLook, rage: rageLook, superglue: superglueLook, timesheet: timesheetLook,
  skewer: skewerLook, sniff: sniffLook, tackle: tackleLook, tickets: ticketsLook, tiger: tigerLook,
  tokens: tokensLook, trovanje: trovanjeLook,
});

// of a power-up that is no fighter's move
const POWER_LOOKS = Object.freeze({ overtime: overtimeLook });

export const findLook = key => ABILITY_LOOKS[key] ?? POWER_LOOKS[key] ?? standInLook;

// the dazed of the look whose daze has them, if it has one
export const findDazedLook = ({ state, dazeHits, dazeKey }) =>
  (state === 'dazed' && dazeHits > 0 && dazeKey ? findLook(dazeKey).dazed : undefined);
