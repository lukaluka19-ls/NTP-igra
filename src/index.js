'use strict';
// Starts the game. Loaded last.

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
      typedQ = typed.split('');
    }
    if (i === 1) setKeys(press, false);
    step();
  }
  setKeys(press, false);
  render();
};
window.__go = changeScene;
requestAnimationFrame(loop);
