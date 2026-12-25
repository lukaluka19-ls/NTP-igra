// What one fighter asks for in one tick. x, z and y run from -1 to 1:
// z towards the opponent, x circling to the right as seen from behind, y up.

export const IDLE_INPUT = Object.freeze({
  x: 0, z: 0, y: 0,
  dash: false, dashTap: false,
  melee: false, meleeHeld: false,
  kick: false,
  shot: false, shotHeld: false,
  charge: false,
  block: false, blockTap: false,
  signature: false, super: false, heal: false,
  nextTarget: false, prevTarget: false,    // locks on to another of theirs
});
