// Screen, stage and physics numbers.

export const W = 1280, H = 720;
export const GROUND = 632, FLOOR_Y = 566, GRAVITY = 0.95, JUMP_VELOCITY = -19.5;
export const STAGE_W = 2000, WALL_MARGIN = 60, MAX_SEPARATION = W - 160;
export const D2R = Math.PI / 180, TAU = Math.PI * 2;

export const STEP = 1000 / 60;

export const MOON = Object.freeze({ x: W * 0.72, y: 140, r: 64 });    // screen position in the sky
