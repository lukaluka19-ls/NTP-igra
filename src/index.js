// Starts the game. Loaded last.

import { app } from './shared/state/appState.js';
import { G } from './classic/state/gameState.js';
import { keys, pressed, typeLetters } from './shared/engine/InputHandler.js';
import { CHARS } from './shared/state/roster.js';
import { changeScene } from './shared/scenes/registry.js';
import { render, step, loop, fit, repaintAfterLoss } from './Game.js';
import { audio } from './shared/engine/soundHandler.js';
import { loadFonts } from './shared/utils/text.js';

// each file in these folders registers itself when loaded
import.meta.glob([
  './classic/entities/fighters/signatures/*.js',
  './classic/entities/fatalities/*.js',
  './classic/entities/stage/arenas/*.js',
  './classic/scenes/*.js',
  './tenkaichi/scenes/*.js',
], { eager: true });
import './TitleScene.js';   // registers itself too
import { canPlay3d } from './tenkaichi/scenes/canPlay3d.js';
import { openAddress3d } from './tenkaichi/scenes/select3d.js';
import { state3d } from './tenkaichi/state3d.js';
import { SEL } from './classic/state/selectionState.js';
import { online, hostRoom, joinRoom, joinParty, quitOnline, ROOM_NAME } from './classic/engine/online/session.js';
import { setUpOnlinePanel } from './classic/entities/overlays/OnlinePanel.js';
import { setUpTouchControls } from './classic/engine/TouchControls.js';

addEventListener('resize', fit);
addEventListener('orientationchange', () => setTimeout(fit, 250));   // some phones report the new size late
fit();
repaintAfterLoss();
loadFonts();
setUpTouchControls();
// iPhones only let sound start inside a tap or key press, not later in the game loop
for (const type of ['touchend', 'pointerup', 'keydown']) addEventListener(type, audio, { passive: true });

// debug hooks (used for testing)
window.__game = G;
window.__app = app;
window.__chars = CHARS;
window.__sel = SEL;
window.__state3d = state3d;
window.__online = online;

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

setUpOnlinePanel({ host: hostRoom, joinParty, leave: quitOnline });
const query = new URLSearchParams(location.search);
const invitedTo = query.get('room');
// online play stays 2D, so a 3D address joins no room
if (query.has('3d') && canPlay3d()) openAddress3d(query);
else if (invitedTo && ROOM_NAME.test(invitedTo)) joinRoom(invitedTo);
requestAnimationFrame(loop);
