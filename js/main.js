'use strict';
// ============================================================
//  RENDER + LOOP
// ============================================================
const STEP = 1000 / 60;
const BUSY_STATES = ['attack', 'heal', 'sig', 'throw', 'fat'];

// busy fighters are drawn last, so their attack stays on top
function drawOrder() {
  const busy = f => BUSY_STATES.includes(f.state) ? 1 : 0;
  return G.fighters.slice().sort((a, b) => busy(a) - busy(b));
}
function renderWorld() {
  ctx.save();
  ctx.translate(W / 2 - G.cam, 0);
  drawFloorWorld();
  const fighters = drawOrder();
  fighters.forEach(drawFighterTrail);
  for (const f of fighters) {
    drawFighter(f);
    drawProps(f);
  }
  fighters.forEach(drawFighterFX);
  drawProjectiles();
  drawFatalityProps();
  drawEffects();
  ctx.restore();
}
function shakeScreen() {
  if (!G.shake) return;
  ctx.translate(rnd(-G.shake, G.shake), rnd(-G.shake, G.shake) * 0.6);
}
function darkenStage() {
  if (G.dark <= 0.01) return;
  ctx.fillStyle = `rgba(0,0,0,${G.dark})`;
  ctx.fillRect(-40, -40, W + 80, H + 80);
}
function flashScreen() {
  if (G.flash <= 0.02) return;
  ctx.globalAlpha = G.flash;
  ctx.fillStyle = G.flashColor;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}
function renderFight() {
  ctx.save();
  shakeScreen();
  drawStage();
  darkenStage();
  renderWorld();
  drawEmbers();
  drawFog();
  ctx.restore();
  flashScreen();
  drawHUD();
  drawBanner();
  drawFinishUI();
}
const RENDERERS = { fight: renderFight, title: renderTitle, select: renderSelect, vs: renderVS };
function showCursor() {
  const cursor = G.hover ? 'pointer' : G.scene === 'fight' ? 'crosshair' : 'default';
  if (cv.style.cursor !== cursor) cv.style.cursor = cursor;
}
function render() {
  ctx = mainCtx;
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  G.hover = false;
  RENDERERS[G.scene]();
  showCursor();
}

function unlockAudio() {
  if (G.audioOn || !Object.keys(pressed).length) return;
  G.audioOn = true;
  audio();
  Music.start(musicMode());
}
function fightStep() {
  updateFight();
  updateEmbers(0.3);
}
const SCENE_STEPS = { fight: fightStep, title: titleStep, select: selectStep, vs: vsStep };
function step() {
  unlockAudio();
  SCENE_STEPS[G.scene]();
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

// ============================================================
//  START
// ============================================================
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
window.__go = scene => ({ title: toTitle, select: toSelect, vs: toVS, fight: startMatch })[scene]();
requestAnimationFrame(loop);
