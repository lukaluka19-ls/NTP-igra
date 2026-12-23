// Health, cooldowns and movement feel. Frames are 1/60 s.

export const MAX_HP = 100;
// the ability meter fills from damage dealt and, faster, from damage taken
export const METER_MAX = 100, SIGNATURE_COST = 50, SUPER_COST = 100, BURST_COST = 35;
export const METER_PER_DAMAGE_DEALT = 0.7, METER_PER_DAMAGE_TAKEN = 1.2;
export const BURST_BUFFER = 10, BURST_RANGE = 280;
export const CORBA_TIME = 60;   // frames spent drinking (a hit interrupts it)
export const CORBA_HEAL = 25;   // 25% of max HP, once per match
// a power-up from a signature (fighter.buff frames, fighter.boost the kind): damage dealt, walking speed, body size;
// optional: armor = share of the damage he still takes, skin = his body colour meanwhile, flush = a tint over his face,
// looksOnly = the size is only drawn: hit boxes and reach stay normal (fighterGeometry.js)
export const BOOSTS = {
  beer: { frames: 360, damage: 1.5, speed: 1.15, size: 1.25, glow: 'rgba(255,61,0,0.55)', label: 'BEER POWER', color: '#ff7043' },
  glue: { frames: 120, damage: 1.15, speed: 1.15, size: 1, glow: 'rgba(255,244,190,0.5)', label: 'GLUE RUSH', color: '#fff3b0' },
  rage: { frames: 360, looksOnly: true, damage: 1.25, speed: 1.05, size: 1.3, armor: 0.6, skin: '#d63c28', flush: 'rgba(235,30,10,0.5)', glow: 'rgba(255,30,0,0.5)', label: 'SPRINT RAGE', color: '#ff5a3c' },
  pills: { frames: 1800, damage: 1.5, speed: 1, size: 1, glow: 'rgba(255,23,68,0.5)', label: '4 RED PILLS', color: '#ff1744' },
  prava: { frames: 480, damage: 1.5, speed: 1, size: 0.5, glow: 'rgba(255,213,79,0.5)', label: 'PRAVA VISINA', color: '#ffd54f' },
};

// ---------- defence (frames are 1/60 s) ----------
export const THROW_ESCAPE_FRAMES = 10, THROW_ESCAPE_EARLY = 4;   // press R this soon after, or just before, the grab
export const DOWN_FRAMES = 50, LATE_RISE_FRAMES = 95;            // holding down stays on the floor up to the second
export const ROLL_FRAMES = 26, ROLL_SPEED = 9;

// ---------- guard ----------
export const GUARD_MAX = 100, GUARD_PER_DAMAGE = 2.5;            // blocking drains the guard meter by the blow's damage
export const GUARD_REGEN_DELAY = 60, GUARD_REGEN = 0.4;          // it refills once blocking stops
export const GUARD_BREAK_STUN = 90, GUARD_BREAK_HITS = 2;        // emptied: stunned until it wears off or the second hit
export const PERFECT_FRAMES = 8;                                 // press back this late for a perfect block
export const PERFECT_REPEAT = 24;                                // an earlier press this close means mashing
export const PERFECT_STUN = 3, PERFECT_METER = 12, PERFECT_PUSH = 9;

// ---------- feel (frames are 1/60 s) ----------
export const CLICK_BUFFER = 20;        // how long an early punch waits for the fighter to be free
export const JUMP_BUFFER = 8;          // same for an early jump
export const DASH_BUFFER = 10;         // same for a finished double tap
export const DOUBLE_TAP = 14;          // longest gap between the two taps
export const STEER_FRAMES = 4;         // a direction pressed this soon after take-off still counts
export const LANDING_FRAMES = 3;
export const AIR_JUMP_POWER = 0.82;      // the second jump, as a share of the first
export const FLIP_FRAMES = 26;           // the somersault that goes with it
export const WALL_TOUCH = 24;            // px from a wall, or from the screen edge, that still counts as touching it
export const WALL_JUMP_SPEED = 13;       // the kick off the wall, far enough to clear the opponent
export const WALL_JUMP_POWER = 1;        // its height, as a share of a normal jump
export const DODGE_FRAMES = 22, DODGE_SPEED = 11;   // crouch roll: cannot be hit, passes through
export const DODGE_RECOVERY = 10;                   // then open for this long
export const WALK_SPEED = 5.2, BACK_SPEED = 4, WALK_ACCELERATION = 0.35, FRICTION = 0.5, JUMP_DRIFT = 5.2;

export const RUN_ACCELERATION = 0.35;
export const FALL_GRAVITY = 1.25;        // a jump comes down faster than it went up
export const STEP_PER_PIXEL = Math.PI / 94;   // a foot covers about 94 px per half step, so it does not slide
export const BODY_WIDTH = 72;
// Mirta's pills: he must win the round this soon after taking them, or he drops dead and loses it
export const PILL_DOOM_FRAMES = 900;
export const CHAR_DEFAULTS = { signature: 'barbell', superAbility: 'placeholder', skin: '#e0ac80', gloves: '#151515', shorts: '#1e3a8a', trim: '#f5c518', locked: 0 };
