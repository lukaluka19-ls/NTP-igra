'use strict';
// Screen, stage and physics numbers.

const W = 1280, H = 720;
const GROUND = 632, FLOOR_Y = 566, GRAVITY = 0.95, JUMP_VELOCITY = -19.5;
const STAGE_W = 2000, WALL_MARGIN = 60, MAX_SEPARATION = W - 160;
const D2R = Math.PI / 180, TAU = Math.PI * 2;

const STEP = 1000 / 60;
