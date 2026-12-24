// The glow trailing one who runs at the other in a move.

const DOTS = 7, SPACING = 0.9;    // ticks of running between two
const SIZE = 0.8;                 // metres across at its head
const RUN_HEIGHT = 0.9;           // metres above the feet

export function drawStreak(glows, { pos, vel }, colour) {
  for (let k = 1; k <= DOTS; k++) {
    const left = 1 - k / (DOTS + 1), back = k * SPACING;
    glows.add(pos.x - vel.x * back, pos.y + RUN_HEIGHT - vel.y * back, pos.z - vel.z * back, colour, left * SIZE, left * 0.8);
  }
}
