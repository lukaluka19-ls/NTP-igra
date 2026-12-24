// PROOOBAJJ: the wide stance, the run with a gold streak behind it, the kick and, for one who
// scored, the fist up. The shout is the cheer.

import * as THREE from 'three';
import { drawStreak } from './streak.look.js';

const STREAK = Object.freeze([1, 0.8, 0.15]);
const AIRBORNE = 0.3;                           // metres off the ground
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

// nothing solid: the streak goes into the shared glows
function create() {
  const object = new THREE.Group();
  // only while running, so that it does not hide the leg of the kick
  const show = ({ casters, glows }) => casters.filter(({ ability }) => ability.phase === 'run')
    .forEach(caster => drawStreak(glows, caster, STREAK));
  return { object, show, dispose: () => object.removeFromParent() };
}

export const probajLook = Object.freeze({
  sounds: Object.freeze({ kicked: 'kickball' }),
  cheer: Object.freeze({ words: 'SIUUUU!', voice: 'Siuuuuuu!', rate: 0.6, pitch: 0.9 }),
  // a move just begun has no phase yet
  pose: fighter => POSES[fighter.ability.phase ?? 'stance'](fighter),
  create,
});
