// The live fight stage.

import { W, H, TAU } from '../../../shared/constants/screen.js';
import { GROUND, FLOOR_Y, STAGE_W } from '../../constants/stage.js';
import { ctx } from '../../../shared/utils/context.js';
import { drawGlow, cachedSprite, makeLayer } from '../../../shared/utils/cache.js';
import { G } from '../../state/gameState.js';
import { paintFloorTiles, TILE, FAR_SCALE, NEAR_SCALE } from './floorTiles.js';
import { LAYERS, FLOOR_BLEED, EMBLEM_W, EMBLEM_H, currentArena } from './layers.js';

const torches = () => currentArena().torches?.() ?? [];

// ---------- live parts ----------
function drawFlameTongue(x, y, s, t, seed, i, color) {
  const flicker = 1 + Math.sin(t * 0.33 + i * 2.1 + seed) * 0.15 + Math.sin(t * 0.71 + seed * 3) * 0.08;
  const height = (38 - i * 10) * s * flicker, width = (13 - i * 3.5) * s, sway = Math.sin(t * 0.21 + seed + i) * 4 * s;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + sway, y - height);
  ctx.quadraticCurveTo(x + width * 1.2, y - height * 0.35, x, y + 2 * s);
  ctx.quadraticCurveTo(x - width * 1.2, y - height * 0.35, x + sway, y - height);
  ctx.fill();
}

function drawFlameAt(x, y, s, t, seed) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.28 + Math.sin(t * 0.37 + seed) * 0.05;
  drawGlow(x, y, 150 * s, 150 * s, 'rgba(255,130,40,1)', 'rgba(255,60,0,0)');
  ctx.globalAlpha = 1;
  ['rgba(255,70,15,0.85)', 'rgba(255,165,40,0.85)', 'rgba(255,245,190,0.95)']
    .forEach((color, i) => drawFlameTongue(x, y, s, t, seed, i, color));
  ctx.restore();
}
const wallOffset = () => -(G.cam - W / 2) * 0.65;
const isNearScreen = (x, margin) => x > -margin && x < W + margin;

function drawTorches(offset) {
  torches().forEach(([torchX, y], i) => {
    const x = torchX + offset;
    if (isNearScreen(x, 150)) drawFlameAt(x, y, 1, G.frame, i * 1.7);
  });
}

function drawPerspectiveLines() {
  ctx.lineWidth = 2;
  ctx.strokeStyle = currentArena().floorLines;
  ctx.beginPath();
  for (let worldX = 0; worldX <= STAGE_W; worldX += TILE) {
    ctx.moveTo(W / 2 + (worldX - G.cam) * FAR_SCALE, FLOOR_Y);
    ctx.lineTo(W / 2 + (worldX - G.cam) * NEAR_SCALE, H);
  }
  ctx.stroke();
}

function drawTorchLight(offset) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [torchX] of torches()) {
    const x = torchX + offset;
    if (isNearScreen(x, 300)) drawGlow(x, FLOOR_Y + 40, 190, 190, 'rgba(255,130,50,0.16)', 'rgba(255,80,20,0)');
  }
  ctx.restore();
}

function drawFloor() {
  ctx.drawImage(LAYERS.floor, -FLOOR_BLEED, FLOOR_Y, LAYERS.floor.lw, LAYERS.floor.lh);
  const { tile } = currentArena();
  if (tile) paintFloorTiles(ctx, G.cam, tile);
  drawPerspectiveLines();
  drawTorchLight(wallOffset());
  ctx.drawImage(LAYERS.floorShadow, -FLOOR_BLEED, FLOOR_Y, LAYERS.floorShadow.lw, LAYERS.floorShadow.lh);
}

const moonlessSky = () => cachedSprite('moonless-sky', () => makeLayer(W, H, (b, w, h) => currentArena().sky(b, w, h, 0)));

export function drawStage() {
  ctx.fillStyle = '#000';
  ctx.fillRect(-40, -40, W + 80, H + 80);
  ctx.drawImage(G.moonBroken ? moonlessSky() : LAYERS.sky, 0, 0, W, H);
  ctx.drawImage(LAYERS.mount, -(G.cam - W / 2) * 0.3, 0, LAYERS.mount.lw, H);
  const offset = wallOffset();
  ctx.drawImage(LAYERS.wall, offset, 0, LAYERS.wall.lw, H);
  drawFloor();
  drawTorches(offset);
}

// floor emblem + blood stains (world space)
export function drawFloorWorld() {
  ctx.drawImage(LAYERS.emblem, STAGE_W / 2 - EMBLEM_W / 2, 668 - EMBLEM_H / 2, LAYERS.emblem.lw, LAYERS.emblem.lh);
  for (const decal of G.decals) {
    ctx.fillStyle = `rgba(110,0,0,${decal.a * 0.85})`;
    ctx.beginPath();
    ctx.ellipse(decal.x, GROUND + 4 + decal.dy, decal.r, decal.r * 0.3, 0, 0, TAU);
    ctx.fill();
  }
}
