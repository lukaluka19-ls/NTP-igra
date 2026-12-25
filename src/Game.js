// Fixed-step loop and canvas sizing.

import { W, H, STEP } from './shared/constants/screen.js';
import { clamp } from './shared/utils/math.js';
import { cv, mainCtx, ctx, RES, setContext, setResolution } from './shared/utils/context.js';
import { app } from './shared/state/appState.js';
import { pressed, clearPressed } from './shared/engine/InputHandler.js';
import { unlockMusic } from './shared/engine/musicHandler.js';
import { buildLayers } from './classic/entities/stage/layers.js';
import { repaintStoneBackdrop } from './shared/utils/stoneBackdrop.js';
import { forgetForms } from './classic/entities/fighters/bodyPainter.js';
import { SCENES } from './shared/scenes/registry.js';
import { showOnlineButton } from './classic/entities/overlays/OnlinePanel.js';
import { showTouchControls } from './classic/engine/TouchControls.js';
import { resize as resize3d } from './tenkaichi/view/rendering/renderer.js';

function showCursor() {
  const cursor = app.hover ? 'pointer' : app.scene === 'fight' ? 'crosshair' : 'default';
  if (cv.style.cursor !== cursor) cv.style.cursor = cursor;
}

export function render() {
  setContext(mainCtx);
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  app.hover = false;
  SCENES[app.scene].render();
  showCursor();
  // a page opened from disk has no server to meet on
  showOnlineButton(app.scene === 'title' && !app.helpOpen && location.protocol !== 'file:');
  showTouchControls(app.scene === 'fight');
}

export function step() {
  if (Object.keys(pressed).length) unlockMusic();
  SCENES[app.scene].update();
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
    repaintStoneBackdrop();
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
  repaintStoneBackdrop();
}
