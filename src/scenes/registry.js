// Screens. Each file in this folder registers one.

import { G } from '../state/gameState.js';

// a scene = { enter(), update(), render() }
export const SCENES = {};
export function registerScene(name, scene) { SCENES[name] = scene; }
export function changeScene(name) {
  G.scene = name;
  SCENES[name].enter();
}
