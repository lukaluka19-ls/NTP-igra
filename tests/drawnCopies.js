// What a mesh puts on screen: itself, or for an instanced one each of its copies, with where it
// stands and how large it is.

import * as THREE from 'three';

function readCopy(mesh, index) {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(index, matrix);
  const position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3();
  matrix.decompose(position, quaternion, scale);
  return { position, quaternion, scale, material: mesh.material, geometry: mesh.geometry };
}

export const listCopies = mesh =>
  (mesh.isInstancedMesh ? Array.from({ length: mesh.count }, (_, index) => readCopy(mesh, index)) : [mesh]);
