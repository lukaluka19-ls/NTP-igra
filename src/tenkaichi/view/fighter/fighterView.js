// One fighter on screen: a body from the roster wearing the photo mask, animated by the sim's
// state (see clips.js) and leaning into its flight, with a blob shadow under it in the air. A power-up
// makes it bigger, which the sim does not; a move may raise it onto an animal or take its legs.

import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import MODEL_BY_FIGHTER from '../../../../tools/models/roster.json' with { type: 'json' };
import { STATES } from '../../sim/states.js';
import { createBlobShadow } from './blobShadow.js';
import { findCarry, findMount, findTint, findTurn, pickCue } from './clips.js';
import { createLean } from './lean.js';
import { wearMask } from './mask.js';
import { restAfterResult } from './restAfterResult.js';

const TICKS_PER_SECOND = 60;
const HEAD_BONE = 'Bip01_Head';     // three.js renames "Bip01 Head" on load
const THIGH_BONES = Object.freeze(['Bip01_L_Thigh', 'Bip01_R_Thigh']);
const SHRUNK = 0.001;               // of their size: legs drawn up into the hips
const HIP_HEIGHT = 1;               // metres above the feet, where a leaning body pivots
const GROWING = 8;                  // per second: how quickly a body takes its new size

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
  const takesByClip = new Map();

  // two of each clip, so that one can start again while the other fades out
  function listTakes(name) {
    if (!takesByClip.has(name)) {
      const clip = THREE.AnimationClip.findByName(clips, name);
      takesByClip.set(name, [mixer.clipAction(clip), mixer.clipAction(clip.clone())]);
    }
    return takesByClip.get(name);
  }

  let current = listTakes('idle')[0].play();
  let shown = { clip: 'idle', action: 0 };
  mixer.update(0);

  function switchTo(cue, action) {
    const isNewAction = cue.once && action !== shown.action;
    if (cue.clip === shown.clip && !isNewAction) return;
    const [first, second] = listTakes(cue.clip);
    const next = current === first ? second : first;
    next.reset().setLoop(cue.once ? THREE.LoopOnce : THREE.LoopRepeat).play();
    next.clampWhenFinished = Boolean(cue.once);
    current.crossFadeTo(next, cue.fade, false);
    current = next;
    shown = { clip: cue.clip, action };
  }

  function animate(fighter, seconds) {
    const cue = pickCue(fighter);
    switchTo(cue, fighter.action);
    current.timeScale = cue.rate ?? 1;
    if (cue.at) {
      current.paused = true;
      current.time = cue.at(fighter, current.getClip().duration);
    }
    mixer.update(seconds);
  }
  return { animate };
}

// only a body that flies under its own power leans
const isLeaning = ({ state }) => STATES[state].free || STATES[state].motion === 'chase';

// Colours one body: the materials of a model are shared, so this one gets copies of its own, the first
// time it is asked. meshes: those of the body alone, not of the mask
function createTint(meshes) {
  const shared = meshes.map(mesh => mesh.material);
  let own = null;

  // light: [red, green, blue] the body gives off, or null for the model's own look
  function show(light) {
    if (light) {
      own ??= shared.map(material => material.clone());
      own.forEach(material => material.emissive?.setRGB(...light));
    }
    meshes.forEach((mesh, i) => { mesh.material = light ? own[i] : shared[i]; });
  }
  const dispose = () => own?.forEach(material => material.dispose());
  return { show, dispose };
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

  let size = 1;
  // carried: how one held is turned and tipped, which is not eased, as it may go round and round
  function place({ pos, yaw, boost }, { pitch, roll }, spin, carried, lift, seconds, shudder) {
    size = THREE.MathUtils.damp(size, boost?.size ?? 1, GROWING, seconds);
    pivot.scale.setScalar(size);
    // the feet stay where they are, but for a shudder from side to side on a blow
    pivot.position.set(pos.x + Math.cos(yaw) * shudder, pos.y + HIP_HEIGHT * size + lift, pos.z - Math.sin(yaw) * shudder);
    pivot.rotation.set(pitch + carried.pitch, yaw + spin + carried.yaw, roll);
  }
  return { pivot, place };
}

// the loaded head picture of a fighter, or null
export const pickPortrait = (files, character) => files[headOf(character)]?.image ?? null;

// files: the loaded assets named by listFighterFiles
export function createFighterView(files, character) {
  const body = cloneBody(files[modelOf(character)].scene);
  const animator = createAnimator(body, files.anims.animations);
  const tint = createTint(body.getObjectsByProperty('isMesh', true));    // before the mask joins them
  const headBone = body.getObjectByName(HEAD_BONE);
  const thighs = THIGH_BONES.map(name => body.getObjectByName(name)).filter(Boolean);    // no clip scales them
  const head = new THREE.Vector3();     // where it is, for what is drawn on it
  const picture = pickPortrait(files, character);
  // worn now, while the body still stands as the idle clip starts, at the origin and facing +z
  body.updateMatrixWorld(true);
  const mask = picture ? wearMask(headBone, picture) : null;
  const { pivot, place } = createPivot(body);
  const easeLean = createLean();
  const shadow = createBlobShadow();
  const object = new THREE.Group();
  object.add(pivot, shadow.mesh);

  // fighter: its sim data; ticks: how many sim ticks passed since the last call; result: the match's;
  // part: theirs outside the fight, as pickPart names it; other: the other fighter, who may have hold of them;
  // still: reduced motion is asked for; impact: what a blow just now has the body do, as hitStop.js has
  // it: ticks its animation moves on, metres of shudder and the light it flashes
  function show(fighter, ticks, result = null, part = null, other = null, still = false, impact = null) {
    const seen = restAfterResult(fighter, result, part);
    const seconds = ticks / TICKS_PER_SECOND;
    const turn = findTurn(seen, still);
    const { lift, isLegless } = findMount(seen);
    const poseTicks = impact?.ticks ?? ticks;
    const lean = easeLean(seen, seconds, isLeaning(seen), turn.pitch);
    place(seen, lean, turn.yaw, findCarry(seen, other), lift, seconds, impact?.shudder ?? 0);
    const isHeld = impact !== null && poseTicks === 0 && ticks > 0;
    if (!isHeld) animator.animate(seen, poseTicks / TICKS_PER_SECOND);
    tint.show(impact?.light ?? findTint(seen));
    thighs.forEach(thigh => thigh.scale.setScalar(isLegless ? SHRUNK : 1));
    headBone.getWorldPosition(head);
    shadow.follow(seen.pos);
  }

  function dispose() {
    object.removeFromParent();
    mask?.dispose();
    tint.dispose();
    shadow.dispose();
    freeSkeletons(body);
  }
  return { object, head, show, dispose };
}
