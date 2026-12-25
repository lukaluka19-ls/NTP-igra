// The one WebGL renderer of the 3D mode. It is made on first use: the tests have no WebGL
// and the 2D game never needs it.

import * as THREE from 'three';
import { W, H } from '../../../shared/constants/screen.js';
import { clamp } from '../../../shared/utils/math.js';
import { createTape } from './tape.js';

const LEAST_SHARPNESS = 0.25;

let renderer = null;
let tape = null;
let drawn = { triangles: 0, drawCalls: 0 };    // by the arena, not the pass that shows it
let drawHeight = H;          // the most the quality level allows; a smaller window draws fewer pixels still
const pixel = new Uint8Array(4);

export const supportsWebGL2 = () => Boolean(document.createElement('canvas').getContext('webgl2'));

// onContextChange runs when the graphics driver takes the context away, and when it gives it back
export function openRenderer(canvas, onContextChange) {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.setPixelRatio(1);
  tape = createTape();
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

function dropMaterialCopies(material) {
  Object.values(material).filter(value => value?.isTexture).forEach(texture => texture.dispose());
  material.dispose();
}

function dropShadowMap(shadow) {
  shadow.dispose();
  shadow.map = null;        // made again with the next frame
}

function dropNodeCopies(node) {
  node.geometry?.dispose();
  [node.material ?? []].flat().forEach(dropMaterialCopies);
  node.skeleton?.dispose();
  if (node.isInstancedMesh) node.dispose();
  if (node.shadow) dropShadowMap(node.shadow);
}

// Call when the context is lost. The graphics card's copies are gone, but three.js still waits to
// delete them when their owner is disposed, and would then hand the restored context objects that
// are not its own. Disposing now, while the context ignores the calls, ends that wait, and what is
// drawn again is uploaded again. The pictures' bitmaps stay open, unlike when loaded files are freed.
export function dropGpuCopies(scene) {
  scene.traverse(dropNodeCopies);
  tape?.dispose();
  [scene.background, scene.environment].filter(value => value?.isTexture).forEach(texture => texture.dispose());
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

export function drawView(scene, camera) {
  renderer.setRenderTarget(tape.target);
  renderer.render(scene, camera);
  drawn = { triangles: renderer.info.render.triangles, drawCalls: renderer.info.render.calls };
  renderer.setRenderTarget(null);
  tape.show(renderer, camera);
}

// Builds the shaders of everything in the scene, also what is hidden, so that none is built mid-fight.
// Asking for the uniforms waits for each to be linked: the browser goes on asking after one that was
// never waited for, and complains if the fight is left and it is gone by then.
export function compileView(scene, camera) {
  renderer.setRenderTarget(tape.target);    // a shader differs by what it draws into
  renderer.compile(scene, camera);
  renderer.setRenderTarget(null);
  renderer.compile(tape.screen, tape.flat);
  renderer.info.programs.forEach(program => program.getUniforms());
}

// of the last frame drawn, shadows included
export const readDrawStats = () => ({
  height: renderer.domElement.height,
  ...drawn,
});

// reading a pixel back waits until the graphics card has drawn the frame; too slow for play
export function waitForDrawing() {
  const gl = renderer.getContext();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
}
