'use strict';
// Scene registry, fixed-step loop and canvas sizing.

// a scene = { enter(), update(), render() }
const SCENES = {};
function registerScene(name, scene) { SCENES[name] = scene; }
function changeScene(name) {
  G.scene = name;
  SCENES[name].enter();
}

function showCursor() {
  const cursor = G.hover ? 'pointer' : G.scene === 'fight' ? 'crosshair' : 'default';
  if (cv.style.cursor !== cursor) cv.style.cursor = cursor;
}

function render() {
  ctx = mainCtx;
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  G.hover = false;
  SCENES[G.scene].render();
  showCursor();
}

function unlockAudio() {
  if (G.audioOn || !Object.keys(pressed).length) return;
  G.audioOn = true;
  audio();
  Music.start(musicMode());
}

function step() {
  unlockAudio();
  SCENES[G.scene].update();
  clearPressed();
}
let last = performance.now(), accumulator = 0;

// 60 Hz screens report slightly uneven frame times; without snapping, the game
// runs 0 steps on one frame and 2 on the next, which looks and feels like stutter
const snapToStep = elapsed => Math.abs(elapsed - STEP) < 2 ? STEP : elapsed;

function loop(now) {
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

function fit() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  document.getElementById('wrap').style.transform = `translate(-50%,-50%) scale(${scale})`;
  const resolution = clamp(scale * (window.devicePixelRatio || 1), 1, 2);
  if (cv.width === Math.round(W * resolution)) return;
  RES = resolution;
  cv.width = Math.round(W * resolution);
  cv.height = Math.round(H * resolution);
  buildLayers();
}
