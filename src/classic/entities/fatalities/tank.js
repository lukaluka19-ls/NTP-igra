// Fatality: Zoki climbs into a tank and fires one shell.

import { GROUND } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { ctx } from '../../../shared/utils/context.js';
import { drawGlow } from '../../../shared/utils/cache.js';
import { registerFatality, launchLoser } from './registry.js';
import { popText, sparks, bleed, ring, puffDust } from '../effects/particles.js';
import { drawTank } from '../props/staticProps.js';
import { drawFaceCircle } from '../fighters/portraits.js';

const ENTER = 45, FIRE = 125, MIN_RANGE = 640;
const SIZE = 2.4, MUZZLE = { x: 205 * SIZE, y: -103 * SIZE }, HATCH = { x: -6 * SIZE, y: -128 * SIZE };

function climbIn(fatality, driver, facing) {
  driver.hidden = true;
  fatality.obj = { x: driver.x, flip: facing, recoil: 0, shell: null, char: driver.char, driver };
  Object.assign(G, { shake: 30, flash: 0.5, flashColor: '#fff' });
  puffDust(50, driver.x, 380);
  sfx('crash');
  popText(driver.x, GROUND - 330, 'TANK!', 56, 'red', 70);
}

function backUp(tank, loser, facing, t) {
  if (Math.abs(loser.x - tank.x) >= MIN_RANGE) return;
  tank.x -= facing * 6;
  tank.driver.x = tank.x;   // the camera follows the hidden driver
  if (t % 6 === 0) sfx('step');
}

function fire(tank, facing) {
  const muzzle = [tank.x + facing * MUZZLE.x, GROUND + MUZZLE.y];
  tank.shell = { x: muzzle[0], y: muzzle[1], vx: facing * 32 };
  tank.recoil = 30;
  Object.assign(G, { shake: 26, flash: 0.7, flashColor: '#ffd27a' });
  sfx('blast');
  sparks(muzzle, '#ffb300', 40, 14);
  ring(muzzle, 10, 9, 18, '#fff2b0');
}

function hitWithShell(tank, loser, facing) {
  const point = [loser.x, GROUND - 150];
  tank.shell = null;
  launchLoser(loser, -30, facing * 18);
  Object.assign(G, { shake: 40, flash: 1, flashColor: '#fff', hitstop: 10 });
  sfx('blast');
  sfx('heavy');
  sparks(point, '#ff6d00', 90, 20);
  bleed(point, 30, facing);
  for (let i = 0; i < 4; i++) ring(point, 20, 10 + i * 6, 30, i % 2 ? '#ffcc00' : '#ff3d00');
  puffDust(30, loser.x, 220);
}

function moveShell(tank, loser, facing) {
  const shell = tank.shell;
  shell.x += shell.vx;
  if ((loser.x - shell.x) * facing <= 0) hitWithShell(tank, loser, facing);
}

function tankFatality(fatality, facing) {
  const { t, w: driver, l: loser } = fatality;
  if (t === 10) voice(driver.char.key + '_fatality', 'Ne bih ja iz korneraaa!', 0.8, 0.5);
  if (t === ENTER) climbIn(fatality, driver, facing);
  const tank = fatality.obj;
  if (!tank) return;
  if (t < FIRE) backUp(tank, loser, facing, t);
  if (t === FIRE) fire(tank, facing);
  if (tank.shell) moveShell(tank, loser, facing);
  tank.recoil *= 0.88;
}

function drawShell(shell) {
  drawGlow(shell.x, shell.y, 70, 44, 'rgba(255,190,80,0.8)', 'rgba(255,80,0,0)');
  ctx.fillStyle = '#2e2e2e';
  ctx.beginPath();
  ctx.ellipse(shell.x, shell.y, 28, 12, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTankScene(tank) {
  const x = tank.x - tank.flip * tank.recoil;
  drawFaceCircle(tank.char, x + tank.flip * HATCH.x, GROUND + HATCH.y - 30, 58);
  ctx.fillStyle = '#3a4419';
  ctx.beginPath();
  ctx.ellipse(x + tank.flip * HATCH.x, GROUND + HATCH.y + 6, 74, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  drawTank(x, GROUND, SIZE, tank.flip);
  if (tank.shell) drawShell(tank.shell);
}

registerFatality('tank', {
  update: tankFatality,
  pose: () => POSES.point,
  draw: drawTankScene,
  holdsPose: true,
  announceAt: FIRE + 50,
  length: FIRE + 210,
});
