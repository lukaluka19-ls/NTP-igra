'use strict';
// Draws the fight.

// busy fighters are drawn last, so their attack stays on top
function drawOrder() {
  const busy = f => f.is('busy') ? 1 : 0;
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

function enterBattle() {
  if (!startMatch()) changeScene('select');
}
function battleStep() {
  updateFight();
  updateEmbers(0.3);
}
registerScene('fight', { enter: enterBattle, update: battleStep, render: renderFight });
