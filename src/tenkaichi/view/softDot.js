// A round dot that fades out from the middle, painted in code so it needs no file and no canvas.

import * as THREE from 'three';

const SIZE = 64;               // texels across

// shade: 0 is black, 255 is white
export function paintSoftDot(shade) {
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const across = (i % SIZE + 0.5) / SIZE * 2 - 1, down = (Math.floor(i / SIZE) + 0.5) / SIZE * 2 - 1;
    const nearness = Math.max(0, 1 - Math.hypot(across, down));
    pixels.set([shade, shade, shade, Math.round(255 * THREE.MathUtils.smoothstep(nearness, 0, 0.8))], i * 4);
  }
  const texture = new THREE.DataTexture(pixels, SIZE, SIZE);
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
