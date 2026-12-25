// The 2D game's stage and physics numbers.

import { W } from '../../shared/constants/screen.js';

export const GROUND = 632, FLOOR_Y = 566, GRAVITY = 0.95, JUMP_VELOCITY = -19.5;
export const STAGE_W = 2000, WALL_MARGIN = 60, MAX_SEPARATION = W - 160;

export const MOON = Object.freeze({ x: W * 0.72, y: 140, r: 64 });    // screen position in the sky
