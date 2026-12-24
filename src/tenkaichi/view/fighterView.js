// One fighter on screen: a body from the roster wearing the photo mask, animated by the sim's
// state, with a blob shadow under it in the air.

import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import MODEL_BY_FIGHTER from '../../../tools/models/roster.json' with { type: 'json' };
import { createBlobShadow } from './blobShadow.js';
import { wearMask } from './mask.js';

const FADE_SECONDS = 0.15, TICKS_PER_SECOND = 60;
const HEAD_BONE = 'Bip01_Head';     // three.js renames "Bip01 Head" on load
// pace: how much faster than recorded the clip plays
const ANIMATION_BY_STATE = Object.freeze({
  idle: { clip: 'idle', pace: 1 },
  run: { clip: 'run', pace: 1 },
  hover: { clip: 'hover', pace: 1 },
  fly: { clip: 'fly', pace: 1 },
  dash: { clip: 'fly', pace: 1.8 },
});

const modelOf = character => MODEL_BY_FIGHTER[character.key];
const headOf = character => `head:${character.key}`;

// what the views of these characters need loading, under the names createFighterView reads
export function listFighterFiles(characters) {
  const files = { anims: 'anims.glb' };
  for (const character of characters) {
    files[modelOf(character)] = `fighters/${modelOf(character)}.glb`;
    if (character.head) files[headOf(character)] = `images/heads/${character.head}`;
  }
  return files;
}

// a plain clone() would leave both fighters of one model sharing a skeleton
function cloneBody(model) {
  const body = clone(model);
  body.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    node.frustumCulled = false;     // the bounds are of the standing pose, not of the flying one
  });
  return body;
}

function createAnimator(body, clips) {
  const mixer = new THREE.AnimationMixer(body);
  const actionOf = name => mixer.clipAction(THREE.AnimationClip.findByName(clips, name));
  let current = actionOf(ANIMATION_BY_STATE.idle.clip).play();
  mixer.update(0);

  function animate(state, seconds) {
    const { clip, pace } = ANIMATION_BY_STATE[state];
    const next = actionOf(clip);
    if (next !== current) {
      next.reset().play();
      current.crossFadeTo(next, FADE_SECONDS, false);
      current = next;
    }
    current.setEffectiveTimeScale(pace);
    mixer.update(seconds);
  }
  return { animate };
}

// the shared geometry and materials of the model are freed with the loaded files, not here
function freeSkeletons(body) {
  body.traverse(node => node.skeleton?.dispose());
}

// files: the loaded assets named by listFighterFiles
export function createFighterView(files, character) {
  const body = cloneBody(files[modelOf(character)].scene);
  const animator = createAnimator(body, files.anims.animations);
  const picture = files[headOf(character)]?.image;
  // worn now, while the body still stands as the idle clip starts, at the origin and facing +z
  body.updateMatrixWorld(true);
  const mask = picture ? wearMask(body.getObjectByName(HEAD_BONE), picture) : null;
  const shadow = createBlobShadow();
  const object = new THREE.Group();
  object.add(body, shadow.mesh);

  // fighter: its sim data; ticks: how many sim ticks passed since the last call
  function show(fighter, ticks) {
    body.position.copy(fighter.pos);
    body.rotation.y = fighter.yaw;
    animator.animate(fighter.state, ticks / TICKS_PER_SECOND);
    shadow.follow(fighter.pos);
  }

  function dispose() {
    object.removeFromParent();
    mask?.dispose();
    shadow.dispose();
    freeSkeletons(body);
  }
  return { object, show, dispose };
}
