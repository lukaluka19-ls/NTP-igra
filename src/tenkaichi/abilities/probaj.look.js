// PROOOBAJJ: the wide stance, the run with a gold streak behind it, the kick and, for one who
// scored, the fist up. The shout is the cheer.

import * as THREE from 'three';

const STREAK = Object.freeze([1, 0.8, 0.15]);
const STREAK_DOTS = 7, STREAK_SPACING = 0.9;    // dots, ticks of running between two
const STREAK_SIZE = 0.8;                        // metres across at its head
const RUN_HEIGHT = 0.9, AIRBORNE = 0.3;         // metres above the feet, and off the ground
const KICK_LEAD = 11, KICK_TAIL = 23;           // ticks of the clip's span before and after the kick begins

function poseKick({ since }) {
  return { clip: 'kick', from: since - KICK_LEAD, to: since + KICK_TAIL };
}

const rest = ({ pos }) => ({ clip: pos.y > AIRBORNE ? 'hover' : 'idle' });

const POSES = Object.freeze({
  stance: () => ({ clip: 'charge' }),
  run: ({ pos }) => ({ clip: pos.y > AIRBORNE ? 'fly' : 'run' }),
  kick: ({ ability }) => poseKick(ability),
  cheer: fighter => (fighter.ability.isScored ? { clip: 'victory' } : rest(fighter)),
});

// only while running, so that it does not hide the leg of the kick
function drawStreak(glows, { pos, vel, ability }) {
  if (ability.phase !== 'run') return;
  for (let k = 1; k <= STREAK_DOTS; k++) {
    const left = 1 - k / (STREAK_DOTS + 1), back = k * STREAK_SPACING;
    glows.add(pos.x - vel.x * back, pos.y + RUN_HEIGHT - vel.y * back, pos.z - vel.z * back, STREAK, left * STREAK_SIZE, left * 0.8);
  }
}

// nothing solid: the streak goes into the shared glows
function create() {
  const object = new THREE.Group();
  const show = ({ casters, glows }) => casters.forEach(caster => drawStreak(glows, caster));
  return { object, show, dispose: () => object.removeFromParent() };
}

export const probajLook = Object.freeze({
  sounds: Object.freeze({ kicked: 'kickball' }),
  cheer: Object.freeze({ words: 'SIUUUU!', voice: 'Siuuuuuu!', rate: 0.6, pitch: 0.9 }),
  // a move just begun has no phase yet
  pose: fighter => POSES[fighter.ability.phase ?? 'stance'](fighter),
  create,
});
