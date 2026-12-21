'use strict';
// Signature moves (L R R L). Each file in this folder registers one.

// { name, shout, voice, fatal, desc, ranged, update(fighter, opponent) -> done, pose(fighter), drawProp(fighter, hands), fatality? }
const SIGNATURES = {};
function registerSignature(key, signature) { SIGNATURES[key] = signature; }
const signatureOf = character => SIGNATURES[character.signature] || SIGNATURES.barbell;

function rumble(fighter, until, every, strength) {
  if (fighter.t < until && fighter.t % every === 0) G.shake = Math.max(G.shake, strength);
}

function throwAt(fighter, frame, kind, opponent) {
  if (fighter.t !== frame) return false;
  spawnProj(fighter, kind, opponent);
  return true;
}

function trembling(speed, lean, amount) {
  return fighter => Object.assign({}, POSES.liftUp, { tA: lean + Math.sin(fighter.t * speed) * amount });
}
