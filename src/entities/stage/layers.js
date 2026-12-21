// Offscreen layers, rebuilt when the resolution changes.

import { W, H, FLOOR_Y, STAGE_W } from '../../constants/game.js';
import { SPRITES, makeLayer } from '../../utils/cache.js';
import { paintSky, paintMountains } from './paintSky.js';
import { paintWall } from './paintWall.js';
import { paintStone, paintTitle } from './paintBackdrops.js';
import {
  paintFloorBase,
  paintFloorShadow,
  paintFog,
  paintVignette,
  paintFloorEmblem,
  paintFlame,
} from './paintFloor.js';

export const LAYERS = {};
const MOUNT_W = W + (STAGE_W - W) * 0.3, WALL_W = W + (STAGE_W - W) * 0.65;
export const FLOOR_BLEED = 40;                    // extra floor around the screen so shaking shows no gaps
export const EMBLEM_W = 720, EMBLEM_H = 140;
export const TORCHES = [];

export function buildLayers() {
  SPRITES.clear();
  LAYERS.sky = makeLayer(W, H, paintSky);
  LAYERS.mount = makeLayer(MOUNT_W, H, paintMountains);
  LAYERS.wall = makeLayer(WALL_W, H, paintWall);
  LAYERS.stone = makeLayer(W, H, paintStone);
  LAYERS.title = makeLayer(W, H, paintTitle);
  LAYERS.floor = makeLayer(W + FLOOR_BLEED * 2, H - FLOOR_Y + FLOOR_BLEED, paintFloorBase);
  LAYERS.floorShadow = makeLayer(W + FLOOR_BLEED * 2, FLOOR_BLEED, paintFloorShadow);
  LAYERS.fog = makeLayer(W, 130, paintFog);
  LAYERS.vignette = makeLayer(W, H, paintVignette);
  LAYERS.emblem = makeLayer(EMBLEM_W, EMBLEM_H, paintFloorEmblem);
  LAYERS.flame = makeLayer(64, 64, paintFlame);
}
