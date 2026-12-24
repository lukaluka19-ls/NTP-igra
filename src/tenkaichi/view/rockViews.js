// The rocks of the fighting ground, as the sim places them: they turn see-through when they hide a
// fighter and burst into pieces when broken. All rocks are one mesh, the see-through ones a second
// and the pieces a third.

import * as THREE from 'three';
import { createRandom } from '../sim/random.js';
import { ROCK_COUNT } from '../sim/tuning.js';

const PIECES = 64, PIECES_PER_ROCK = 16;
const PIECE_LIFE = 70, PIECE_FADE = 20, PIECE_GRAVITY = 0.008;     // ticks, ticks, metres a tick each tick
const GHOST_OPACITY = 0.35;
const WATCHED_HEIGHTS = [0.8, 1.3, 1.75];                         // metres above the feet: hips, chest, head
const BUMP = 0.08;                                                // how far the surface strays from the sim's ball

// an icosahedron with its corners pushed in and out; corners that meet move together
function shapeRock(detail) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const corners = geometry.attributes.position;
  const corner = new THREE.Vector3();
  for (let i = 0; i < corners.count; i++) {
    corner.fromBufferAttribute(corners, i);
    corner.multiplyScalar(1 + BUMP * Math.sin(corner.x * 6.1 + corner.y * 4.3) * Math.cos(corner.z * 5.2 - corner.y * 2.9));
    corners.setXYZ(i, corner.x, corner.y, corner.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createStone({ color, normal }, changes) {
  const material = new THREE.MeshStandardMaterial({ map: color, normalMap: normal, roughness: 0.95, flatShading: true, ...changes });
  material.color.setRGB(1.25, 1.15, 1.1);        // warmer than the rocks far off, which cannot be fought on
  return material;
}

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

// textures: the ground's colour and normal pictures, which belong to whoever loaded them
export function createRockViews(textures, random = createRandom(5)) {
  const rockShape = shapeRock(2), pieceShape = shapeRock(0);
  const stone = createStone(textures);
  const ghostStone = createStone(textures, { transparent: true, opacity: GHOST_OPACITY, depthWrite: false });
  const solid = createMesh(rockShape, stone, ROCK_COUNT), ghost = createMesh(rockShape, ghostStone, ROCK_COUNT);
  const pieces = createMesh(pieceShape, stone, PIECES);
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
    const isHidden = fighters.some(fighter => isHiding(eye, fighter, rock));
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
    flying.update(ticks);
  }

  function dispose() {
    [rockShape, pieceShape, stone, ghostStone, solid, ghost, pieces].forEach(owned => owned.dispose());
  }
  return { object, show, burst: flying.burst, clear: flying.clear, dispose };
}
