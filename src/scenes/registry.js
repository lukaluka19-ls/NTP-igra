// Screens. Each file in this folder registers one.

import { app } from '../state/appState.js';

// a scene = { enter(), update(), render(), leave(), music, isTense() }
// leave is optional: it puts away what enter brought up, however the scene is left
// music is optional: 'fight' for the fight music, otherwise the title music
// isTense is optional: true while the music is to speed up, asked whenever music is scheduled
export const SCENES = {};
export function registerScene(name, scene) { SCENES[name] = scene; }
export function changeScene(name) {
  SCENES[app.scene]?.leave?.();
  app.scene = name;
  SCENES[name].enter();
}
