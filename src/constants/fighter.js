'use strict';
// Health, cooldowns and movement feel. Frames are 1/60 s.

const MAX_HP = 100, MAX_ARMOR = 30;
const SIG_CD = 300;      // frames between signature moves
const CORBA_TIME = 60;   // frames spent drinking (a hit interrupts it)
const CORBA_HEAL = 25;   // 25% of max HP, once per match

// ---------- feel (frames are 1/60 s) ----------
const CLICK_BUFFER = 20;        // how long an early punch waits for the fighter to be free
const JUMP_BUFFER = 8;          // same for an early jump
const DASH_BUFFER = 10;         // same for a finished double tap
const DOUBLE_TAP = 14;          // longest gap between the two taps
const STEER_FRAMES = 4;         // a direction pressed this soon after take-off still counts
const LANDING_FRAMES = 3;
const WALK_SPEED = 5.2, BACK_SPEED = 4, WALK_ACCELERATION = 0.6, FRICTION = 0.3, JUMP_DRIFT = 5.2;

const BODY_WIDTH = 72;
const CHAR_DEFAULTS = { signature: 'barbell', skin: '#e0ac80', gloves: '#151515', shorts: '#1e3a8a', trim: '#f5c518', locked: 0 };
