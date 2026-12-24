// The one WebGL renderer of the 3D mode. It is made on first use: the tests have no WebGL
// and the 2D game never needs it.

import * as THREE from 'three';
import { W, H } from '../../constants/game.js';
import { clamp } from '../../utils/math.js';

const LEAST_SHARPNESS = 0.25;

let renderer = null;
let drawHeight = H;          // the most the quality level allows; a smaller window draws fewer pixels still
const pixel = new Uint8Array(4);

export const supportsWebGL2 = () => Boolean(document.createElement('canvas').getContext('webgl2'));

// onContextChange runs when the graphics driver takes the context away, and when it gives it back
export function openRenderer(canvas, onContextChange) {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.setPixelRatio(1);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();      // without this the context never comes back
    onContextChange();
  });
  canvas.addEventListener('webglcontextrestored', onContextChange);
  resize();
}

export const isContextLost = () => Boolean(renderer?.getContext().isContextLost());

function measureSharpness() {
  const windowScale = Math.min(innerWidth / W, innerHeight / H) * (window.devicePixelRatio || 1);
  return clamp(windowScale, LEAST_SHARPNESS, drawHeight / H);
}

export function resize() {
  if (!renderer) return;
  const sharpness = measureSharpness();
  renderer.setSize(Math.round(W * sharpness), Math.round(H * sharpness), false);
}

export function setDrawHeight(height) {
  if (height === drawHeight) return;
  drawHeight = height;
  resize();
}

export function drawView(scene, camera) { renderer.render(scene, camera); }

// of the last frame drawn, shadows included
export const readDrawStats = () => ({
  height: renderer.domElement.height,
  triangles: renderer.info.render.triangles,
  drawCalls: renderer.info.render.calls,
});

// reading a pixel back waits until the graphics card has drawn the frame; too slow for play
export function waitForDrawing() {
  const gl = renderer.getContext();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
}
