// One fighter on screen: a body from the roster wearing the photo mask, animated by the sim's
// state and leaning into its flight, with a blob shadow under it in the air.

import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import MODEL_BY_FIGHTER from '../../../tools/models/roster.json' with { type: 'json' };
import { createBlobShadow } from './blobShadow.js';
import { createLean } from './lean.js';
import { wearMask } from './mask.js';

const FADE_SECONDS = 0.15, TICKS_PER_SECOND = 60;
const HEAD_BONE = 'Bip01_Head';     // three.js renames "Bip01 Head" on load
const HIP_HEIGHT = 1;               // metres above the feet, where a leaning body pivots
const CLIP_BY_STATE = Object.freeze({ idle: 'idle', run: 'run', hover: 'hover', fly: 'fly', dash: 'fly' });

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
  let current = actionOf(CLIP_BY_STATE.idle).play();
  mixer.update(0);

  function animate(state, seconds) {
    const next = actionOf(CLIP_BY_STATE[state]);
    if (next !== current) {
      next.reset().play();
      current.crossFadeTo(next, FADE_SECONDS, false);
      current = next;
    }
    mixer.update(seconds);
  }
  return { animate };
}

// the shared geometry and materials of the model are freed with the loaded files, not here
function freeSkeletons(body) {
  body.traverse(node => node.skeleton?.dispose());
}

// turns the body to its yaw and tips it about the hips
function createPivot(body) {
  const pivot = new THREE.Group();
  pivot.rotation.order = 'YXZ';
  body.position.y = -HIP_HEIGHT;
  pivot.add(body);

  function place({ pos, yaw }, { pitch, roll }) {
    pivot.position.set(pos.x, pos.y + HIP_HEIGHT, pos.z);
    pivot.rotation.set(pitch, yaw, roll);
  }
  return { pivot, place };
}

// files: the loaded assets named by listFighterFiles
export function createFighterView(files, character) {
  const body = cloneBody(files[modelOf(character)].scene);
  const animator = createAnimator(body, files.anims.animations);
  const picture = files[headOf(character)]?.image;
  // worn now, while the body still stands as the idle clip starts, at the origin and facing +z
  body.updateMatrixWorld(true);
  const mask = picture ? wearMask(body.getObjectByName(HEAD_BONE), picture) : null;
  const { pivot, place } = createPivot(body);
  const easeLean = createLean();
  const shadow = createBlobShadow();
  const object = new THREE.Group();
  object.add(pivot, shadow.mesh);

  // fighter: its sim data; ticks: how many sim ticks passed since the last call
  function show(fighter, ticks) {
    const seconds = ticks / TICKS_PER_SECOND;
    place(fighter, easeLean(fighter, seconds));
    animator.animate(fighter.state, seconds);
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
