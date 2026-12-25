// Offscreen layers, rebuilt when the resolution changes.

import { W, H } from '../../../shared/constants/screen.js';
import { FLOOR_Y, STAGE_W } from '../../constants/stage.js';
import { SPRITES, makeLayer, cachedSprite } from '../../../shared/utils/cache.js';
import { paintFloorTiles } from './floorTiles.js';
import { arenaOf } from './arenas/registry.js';
import { paintTitle } from './paintTitle.js';
import { paintFloorShadow, paintFog, paintVignette, paintFloorEmblem, paintFlame } from './paintFloor.js';

export const LAYERS = {};
const MOUNT_W = W + (STAGE_W - W) * 0.3, WALL_W = W + (STAGE_W - W) * 0.65;
export const FLOOR_BLEED = 40;                    // extra floor around the screen so shaking shows no gaps
export const EMBLEM_W = 720, EMBLEM_H = 140;

let arenaKey = 'temple';
export const currentArena = () => arenaOf(arenaKey);

// only the arena being fought in is kept painted
function paintArena() {
  const arena = currentArena();
  LAYERS.sky = makeLayer(W, H, (b, w, h) => arena.sky(b, w, h, 1));
  LAYERS.mount = makeLayer(MOUNT_W, H, arena.far);
  LAYERS.wall = makeLayer(WALL_W, H, arena.near);
  LAYERS.floor = makeLayer(W + FLOOR_BLEED * 2, H - FLOOR_Y + FLOOR_BLEED, arena.floor);
  LAYERS.fog = makeLayer(W, 130, (b, w, h) => paintFog(b, w, h, arena.fog));
}

export function showArena(key) {
  if (key === arenaKey) return;
  arenaKey = key;
  SPRITES.delete('moonless-sky');
  paintArena();
}

const PICTURE_SCALE = 0.4;

// the middle of an arena as one small picture, for the picker
export const arenaPicture = key => cachedSprite('arena|' + key, () => makeLayer(W * PICTURE_SCALE, H * PICTURE_SCALE, b => {
  const arena = arenaOf(key);
  b.scale(PICTURE_SCALE, PICTURE_SCALE);
  const paintAt = (x, y, w, h, paint) => {
    b.save();
    b.translate(x, y);
    paint(b, w, h);
    b.restore();
  };
  paintAt(0, 0, W, H, (c, w, h) => arena.sky(c, w, h, 1));
  paintAt((W - MOUNT_W) / 2, 0, MOUNT_W, H, arena.far);
  paintAt((W - WALL_W) / 2, 0, WALL_W, H, arena.near);
  paintAt(0, FLOOR_Y, W, H - FLOOR_Y, arena.floor);
  if (arena.tile) paintFloorTiles(b, STAGE_W / 2, arena.tile);
}));

export function buildLayers() {
  SPRITES.clear();
  paintArena();
  LAYERS.title = makeLayer(W, H, paintTitle);
  LAYERS.floorShadow = makeLayer(W + FLOOR_BLEED * 2, FLOOR_BLEED, paintFloorShadow);
  LAYERS.vignette = makeLayer(W, H, paintVignette);
  LAYERS.emblem = makeLayer(EMBLEM_W, EMBLEM_H, paintFloorEmblem);
  LAYERS.flame = makeLayer(64, 64, paintFlame);
}
