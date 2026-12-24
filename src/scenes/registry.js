// Screens. Each file in this folder registers one.

import { G } from '../state/gameState.js';

// a scene = { enter(), update(), render(), leave() }
// leave is optional: it puts away what enter brought up, however the scene is left
export const SCENES = {};
export function registerScene(name, scene) { SCENES[name] = scene; }
export function changeScene(name) {
  SCENES[G.scene]?.leave?.();
  G.scene = name;
  SCENES[name].enter();
}
