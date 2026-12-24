// How the river's cover looks: boulders in the colours of the ground.

import * as THREE from 'three';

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

// files: the ground's colour and normal pictures, which belong to whoever loaded them
export function createRockCover({ color, normal }) {
  const stone = new THREE.MeshStandardMaterial({ map: color, normalMap: normal, roughness: 0.95, flatShading: true });
  stone.color.setRGB(1.25, 1.15, 1.1);        // warmer than the rocks far off, which cannot be fought on
  return { shape: shapeRock(2), pieceShape: shapeRock(0), stone, pieceStone: stone, textures: [] };
}
