// The fighter's photo head as a flat cut-out mask: a card with a cream edge and a brown back,
// held on by an elastic band. It is worn in front of the 3D face and never mapped onto it.

import * as THREE from 'three';

const CARD_HEIGHT = 0.31, CARD_AHEAD = 0.175, ABOVE_BONE = 0.075;    // metres
const PICTURE_HEIGHT = 512, EDGE = 14, EDGE_STEPS = 32;              // pixels
const EDGE_COLOUR = '#f2ead8', FRONT_TINT = '#d8d8d8', BACK_TINT = '#8a6a45';
const BAND = { radius: 0.108, thickness: 0.004, wide: 0.95, deep: 1.2, height: -0.005, ahead: 0.01 };

// the picture with a cream edge all round its outline
function paintCard(picture) {
  const width = picture.width * PICTURE_HEIGHT / picture.height, height = PICTURE_HEIGHT;
  const card = document.createElement('canvas');
  card.width = Math.round(width) + EDGE * 2;
  card.height = height + EDGE * 2;
  const context = card.getContext('2d');
  for (let i = 0; i < EDGE_STEPS; i++) {
    const angle = i / EDGE_STEPS * Math.PI * 2;
    context.drawImage(picture, EDGE + Math.cos(angle) * EDGE, EDGE + Math.sin(angle) * EDGE, width, height);
  }
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = EDGE_COLOUR;
  context.fillRect(0, 0, card.width, card.height);
  context.globalCompositeOperation = 'source-over';
  context.drawImage(picture, EDGE, EDGE, width, height);
  return card;
}

export function createCardTexture(picture) {
  const texture = new THREE.CanvasTexture(paintCard(picture));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createCard(texture) {
  const shape = new THREE.PlaneGeometry(CARD_HEIGHT * texture.image.width / texture.image.height, CARD_HEIGHT);
  const front = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5, color: FRONT_TINT, toneMapped: false }));
  const back = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.5, color: BACK_TINT, side: THREE.BackSide, roughness: 1 }));
  front.castShadow = true;
  front.position.z = back.position.z = CARD_AHEAD;
  return [front, back];
}

function createBand() {
  const shape = new THREE.TorusGeometry(BAND.radius, BAND.thickness, 6, 48);
  const band = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.8 }));
  band.rotation.x = Math.PI / 2;
  band.scale.set(BAND.wide, BAND.deep, 1);
  band.position.set(0, BAND.height, BAND.ahead);
  return band;
}

// head: the head bone of a body that stands upright, facing +z. The mask moves with it from then on.
export function wearMask(head, picture) {
  const texture = createCardTexture(picture);
  const mask = new THREE.Group();
  mask.name = 'mask';
  mask.add(...createCard(texture), createBand());
  head.updateWorldMatrix(true, false);
  head.getWorldPosition(mask.position);
  mask.position.y += ABOVE_BONE;
  head.attach(mask);

  function dispose() {
    mask.traverse(node => {
      node.geometry?.dispose();
      node.material?.dispose();
    });
    texture.dispose();
  }
  return { dispose };
}
