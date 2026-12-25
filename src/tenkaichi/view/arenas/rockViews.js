// The cover of the fighting ground, the sim's rocks: they turn see-through when they hide a fighter and
// burst into pieces when broken. All of them are one mesh, the see-through ones a second and the
// pieces a third. What they look like is the arena's (rockCover.js, domeCover.js).

import * as THREE from 'three';
import { createRandom } from '../../sim/random.js';
import { ROCK_COUNT } from '../../sim/tuning.js';

const PIECES = 64, PIECES_PER_ROCK = 16;
const PIECE_LIFE = 70, PIECE_FADE = 20, PIECE_GRAVITY = 0.008;     // ticks, ticks, metres a tick each tick
const GHOST_OPACITY = 0.35;
const WATCHED_HEIGHTS = [0.8, 1.3, 1.75];                         // metres above the feet: hips, chest, head

function createMesh(geometry, material, count) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;       // the instances move about
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// whether the straight line from the eye to a point of a fighter passes through the rock
export function isHiding(eye, fighter, { pos, radius }) {
  return WATCHED_HEIGHTS.some(height => {
    const x = fighter.pos.x - eye.x, y = fighter.pos.y + height - eye.y, z = fighter.pos.z - eye.z;
    const along = (pos.x - eye.x) * x + (pos.y - eye.y) * y + (pos.z - eye.z) * z;
    const share = Math.min(Math.max(along / (x * x + y * y + z * z || 1), 0), 1);
    return Math.hypot(eye.x + x * share - pos.x, eye.y + y * share - pos.y, eye.z + z * share - pos.z) < radius;
  });
}

const isHidingAny = (eye, fighters, rock) => fighters.some(fighter => isHiding(eye, fighter, rock));

// the flying pieces of broken rocks, the oldest making room for the newest
function createPieces(mesh, random) {
  const pieces = Array.from({ length: PIECES }, () => ({
    pos: new THREE.Vector3(), speed: new THREE.Vector3(), turn: new THREE.Euler(), size: 0, age: PIECE_LIFE,
  }));
  const pose = new THREE.Object3D();
  let next = 0;

  function place(i, { pos, turn }, size) {
    pose.position.copy(pos);
    pose.rotation.copy(turn);
    pose.scale.setScalar(size);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
  }

  function throwPiece({ pos, radius }) {
    const piece = pieces[next];
    next = (next + 1) % PIECES;
    const x = random() * 2 - 1, y = random(), z = random() * 2 - 1;
    piece.pos.set(x, y, z).multiplyScalar(radius * 0.7).add(pos);
    piece.speed.set(x * 0.14, 0.06 + y * 0.16, z * 0.14);
    piece.turn.set(random() * 6, random() * 6, random() * 6);
    piece.size = radius * (0.08 + random() * 0.14);
    piece.age = 0;
  }

  function movePiece(piece, ticks) {
    piece.age += ticks;
    piece.speed.y -= PIECE_GRAVITY * ticks;
    piece.pos.addScaledVector(piece.speed, ticks);
    piece.turn.x += 0.08 * ticks;
    if (piece.pos.y > 0) return;
    piece.pos.y = 0;
    piece.speed.set(0, 0, 0);
  }

  function update(ticks) {
    let shown = 0;
    pieces.forEach((piece, i) => {
      if (piece.age < PIECE_LIFE) movePiece(piece, ticks);
      const left = Math.max(0, PIECE_LIFE - piece.age);
      if (left > 0) shown++;
      place(i, piece, piece.size * Math.min(1, left / PIECE_FADE));
    });
    mesh.visible = shown > 0;
    mesh.instanceMatrix.needsUpdate = true;
  }

  function burst(rock) {
    for (let i = 0; i < PIECES_PER_ROCK; i++) throwPiece(rock);
  }

  function clear() { pieces.forEach(piece => { piece.age = PIECE_LIFE; }); }

  return { burst, update, clear };
}

// the same stone, see-through
function createGhost(stone) {
  const ghost = stone.clone();
  Object.assign(ghost, { transparent: true, opacity: GHOST_OPACITY, depthWrite: false });
  return ghost;
}

// cover: { shape, pieceShape, stone, pieceStone, textures }, all of it freed with these views
export function createRockViews({ shape, pieceShape, stone, pieceStone, textures }, random = createRandom(5)) {
  const ghostStone = createGhost(stone);
  const solid = createMesh(shape, stone, ROCK_COUNT), ghost = createMesh(shape, ghostStone, ROCK_COUNT);
  const pieces = createMesh(pieceShape, pieceStone, PIECES);
  const flying = createPieces(pieces, random);
  const object = new THREE.Group();
  object.add(solid, ghost, pieces);
  const pose = new THREE.Object3D();

  function place(mesh, i, rock, size) {
    pose.position.copy(rock.pos);
    pose.rotation.set(0, i * 2.4, 0);     // no two alike
    pose.scale.setScalar(size);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
  }

  // one mesh shows the rock and the other has it shrunk to nothing; a broken one is in neither
  function placeRock(rock, i, eye, fighters) {
    const size = rock.health > 0 ? rock.radius : 0;
    const isHidden = isHidingAny(eye, fighters, rock);
    place(solid, i, rock, isHidden ? 0 : size);
    place(ghost, i, rock, isHidden ? size : 0);
  }

  // rocks: the sim's; eye: where the camera is
  function show(rocks, eye, fighters, ticks) {
    rocks.forEach((rock, i) => placeRock(rock, i, eye, fighters));
    for (const mesh of [solid, ghost]) {
      mesh.count = rocks.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
    ghost.visible = rocks.some(rock => isHidingAny(eye, fighters, rock));
    flying.update(ticks);
  }

  function dispose() {
    new Set([shape, pieceShape, stone, pieceStone, ghostStone, solid, ghost, pieces, ...textures]).forEach(owned => owned.dispose());
  }
  return { object, show, burst: flying.burst, clear: flying.clear, dispose };
}
