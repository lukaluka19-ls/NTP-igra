// Fixed-step loop and canvas sizing.

import { W, H, STEP } from './constants/game.js';
import { clamp } from './utils/math.js';
import { cv, mainCtx, ctx, RES, setContext, setResolution } from './utils/context.js';
import { G } from './state/gameState.js';
import { pressed, clearPressed } from './engine/InputHandler.js';
import { audio } from './engine/soundHandler.js';
import { Music, musicMode } from './engine/musicHandler.js';
import { buildLayers } from './entities/stage/layers.js';
import { forgetForms } from './entities/fighters/bodyPainter.js';
import { SCENES } from './scenes/registry.js';
import { showOnlineButton } from './entities/overlays/OnlinePanel.js';
import { showTouchControls } from './engine/TouchControls.js';
import { resize as resize3d } from './tenkaichi/view/renderer.js';

function showCursor() {
  const cursor = G.hover ? 'pointer' : G.scene === 'fight' ? 'crosshair' : 'default';
  if (cv.style.cursor !== cursor) cv.style.cursor = cursor;
}

export function render() {
  setContext(mainCtx);
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  G.hover = false;
  SCENES[G.scene].render();
  showCursor();
  // a page opened from disk has no server to meet on
  showOnlineButton(G.scene === 'title' && !G.helpOpen && location.protocol !== 'file:');
  showTouchControls(G.scene === 'fight');
}

function unlockAudio() {
  if (G.audioOn || !Object.keys(pressed).length) return;
  G.audioOn = true;
  audio();
  Music.start(musicMode());
}

export function step() {
  unlockAudio();
  SCENES[G.scene].update();
  clearPressed();
}
let last = performance.now(), accumulator = 0;

// 60 Hz screens report slightly uneven frame times; without snapping, the game
// runs 0 steps on one frame and 2 on the next, which looks and feels like stutter
const snapToStep = elapsed => Math.abs(elapsed - STEP) < 2 ? STEP : elapsed;

export function loop(now) {
  accumulator += clamp(snapToStep(now - last), 0, 100);
  last = now;
  let stepped = false;
  while (accumulator >= STEP) {
    step();
    accumulator -= STEP;
    stepped = true;
  }
  if (stepped) render();     // 120/144 Hz screens would only redraw the same picture
  requestAnimationFrame(loop);
}

// a graphics driver reset or a sleeping laptop empties every canvas; the browser clears them and says when it is back
export function repaintAfterLoss() {
  cv.addEventListener('contextrestored', () => {
    forgetForms();
    buildLayers();
  });
}

let paintedResolution;
export function fit() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  document.getElementById('wrap').style.transform = `translate(-50%,-50%) scale(${scale})`;
  resize3d();      // before the early return: the 3D view still shrinks below the 2D canvas's smallest size
  const resolution = clamp(scale * (window.devicePixelRatio || 1), 1, 2);
  if (resolution === paintedResolution) return;
  paintedResolution = resolution;
  setResolution(resolution);
  cv.width = Math.round(W * resolution);
  cv.height = Math.round(H * resolution);
  buildLayers();
}
