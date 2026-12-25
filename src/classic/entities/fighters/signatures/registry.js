// Signature (L R R L) and super (R L L R) moves. Each file in this folder registers one.

import { MOVE_TEXTS } from '../../../../shared/config/moveTexts.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { spawnProj } from '../../projectiles/projectiles.js';

// { fatal, desc, ranged, update(fighter, opponent) -> done, pose(fighter), drawProp(fighter, hands), fatality?, spins?, braces?(fighter), linger?(fighter, opponent), drawLingering?(fighter) under the fighters, drawOver?(fighter) over them }
// name, shout, voice, voiceRate and voicePitch are added from MOVE_TEXTS
const SIGNATURES = {};
export function registerSignature(key, signature) { SIGNATURES[key] = { ...signature, ...MOVE_TEXTS[key] }; }
export const signatureOf = character => SIGNATURES[character.signature] || SIGNATURES.barbell;
export const superOf = character => SIGNATURES[character.superAbility] || SIGNATURES.placeholder;
// the one a fighter is performing right now
export const abilityOf = fighter => (fighter.superMove ? superOf : signatureOf)(fighter.char);

export function rumble(fighter, until, every, strength) {
  if (fighter.t < until && fighter.t % every === 0) G.shake = Math.max(G.shake, strength);
}

export function throwAt(fighter, frame, kind, opponent) {
  if (fighter.t !== frame) return false;
  spawnProj(fighter, kind, opponent);
  return true;
}

export function trembling(speed, lean, amount) {
  return fighter => Object.assign({}, POSES.liftUp, { tA: lean + Math.sin(fighter.t * speed) * amount });
}
