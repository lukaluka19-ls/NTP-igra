// Starts the game. Loaded last.

import { G } from './state/gameState.js';
import { keys, pressed, typeLetters } from './engine/InputHandler.js';
import { CHARS } from './entities/fighters/roster.js';
import { changeScene } from './scenes/registry.js';
import { render, step, loop, fit } from './Game.js';

// each file in these folders registers itself when loaded
import.meta.glob([
  './entities/fighters/signatures/*.js',
  './entities/fatalities/*.js',
  './scenes/*.js',
], { eager: true });
import { SEL } from './state/selectionState.js';

addEventListener('resize', fit);
fit();

// debug hooks (used for testing)
window.__game = G;
window.__chars = CHARS;
window.__sel = SEL;

function setKeys(codes, down) {
  for (const code of codes) keys[code] = down;
}

window.__step = (count = 1, press = [], typed = '') => {
  for (let i = 0; i < count; i++) {
    if (i === 0) {
      for (const code of press) pressed[code] = keys[code] = true;
      typeLetters(typed);
    }
    if (i === 1) setKeys(press, false);
    step();
  }
  setKeys(press, false);
  render();
};
window.__go = changeScene;
requestAnimationFrame(loop);
