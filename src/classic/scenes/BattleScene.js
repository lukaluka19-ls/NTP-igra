// Draws the fight.

import { W, H } from '../../shared/constants/screen.js';
import { GROUND } from '../constants/stage.js';
import { ctx } from '../../shared/utils/context.js';
import { G } from '../state/gameState.js';
import { shakeScreen, zoomView } from '../engine/Camera.js';
import { drawFighter, drawFighterTrail } from '../entities/fighters/fighterRenderer.js';
import { drawFatalityProps, drawFatalityScreen } from '../entities/fatalities/registry.js';
import { drawProjectiles } from '../entities/projectiles/projectileRenderer.js';
import { drawEffects } from '../entities/effects/particleRenderer.js';
import { drawProps, drawFighterFX, drawLingering, drawLingeringOver } from '../entities/props/liveProps.js';
import { drawStage, drawFloorWorld } from '../entities/stage/drawStage.js';
import { drawWinFlag } from '../entities/props/winFlag.js';
import { updateEmbers, drawEmbers, drawFog } from '../entities/stage/ambience.js';
import { drawHUD } from '../entities/overlays/StatusBar.js';
import { drawBoxes } from '../entities/overlays/BoxOverlay.js';
import { drawTrainingPanel } from '../entities/overlays/TrainingPanel.js';
import { currentArena } from '../entities/stage/layers.js';
import { drawBanner } from '../entities/overlays/Banner.js';
import { drawFinishUI } from '../entities/overlays/FinishHimPanel.js';
import { startMatch, updateFight, isTense } from '../state/matchState.js';
import { fingerprint } from '../state/fingerprint.js';
import { SEL } from '../state/selectionState.js';
import { pressed } from '../../shared/engine/InputHandler.js';
import { online } from '../engine/online/session.js';
import { mkText } from '../../shared/utils/text.js';
import { abilityOf } from '../entities/fighters/signatures/registry.js';
import { registerScene, changeScene } from '../../shared/scenes/registry.js';

// busy fighters are drawn last, so their attack stays on top
function drawOrder() {
  const busy = f => f.is('busy') ? 1 : 0;
  return G.fighters.slice().sort((a, b) => busy(a) - busy(b));
}

function renderWorld() {
  ctx.save();
  ctx.translate(W / 2 - G.cam, 0);
  drawFloorWorld();
  G.fighters.forEach(drawLingering);
  const fighters = drawOrder();
  fighters.forEach(drawFighterTrail);
  for (const f of fighters) {
    drawFighter(f);
    drawProps(f);
  }
  fighters.forEach(drawFighterFX);
  G.fighters.forEach(drawLingeringOver);
  drawProjectiles();
  drawFatalityProps();
  drawEffects();
  if (G.showBoxes) drawBoxes();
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

// zooms towards the last hard hit
function punchCamera() {
  if (!G.punch) return;
  const x = W / 2 - G.cam + G.punchX, y = G.punchY;
  ctx.translate(x, y);
  ctx.scale(1 + G.punch, 1 + G.punch);
  ctx.translate(-x, -y);
}

// a move may tip the whole arena (Rajs's lift); drawing only
function tiltArena() {
  const angle = G.fighters.reduce((sum, f) => sum + ((f.state === 'sig' && abilityOf(f).tilt?.(f)) || 0), 0);
  if (!angle) return;
  ctx.fillStyle = '#05030a';
  ctx.fillRect(0, 0, W, H);
  ctx.translate(W / 2, GROUND);
  ctx.rotate(angle);
  ctx.translate(-W / 2, -GROUND);
}

function renderFight() {
  ctx.save();
  tiltArena();
  shakeScreen();
  zoomView();
  punchCamera();
  drawStage();
  darkenStage();
  renderWorld();
  drawEmbers();
  drawFog();
  ctx.restore();
  flashScreen();
  drawHUD();
  drawWinFlag();
  if (G.training) drawTrainingPanel();
  drawFatalityScreen();
  drawBanner();
  drawFinishUI();
  if (SEL.online && online.stalled > 30) mkText('WAITING FOR YOUR OPPONENT...', W / 2, 200, 40, 'white');
}

function enterBattle() {
  if (!startMatch()) changeScene('select');
}
function battleStep() {
  const match = SEL.online;
  if (pressed.F2) G.showBoxes = !G.showBoxes;   // drawing only, so it is safe online
  // online, a step runs only once the other player's input for it has arrived
  if (match && !match.advance()) {
    if (pressed.Escape) match.leave();
    return;
  }
  updateFight();
  if (match) match.check(fingerprint());
  updateEmbers(currentArena().embers);
}
registerScene('fight', { enter: enterBattle, update: battleStep, render: renderFight, music: 'fight', isTense });
