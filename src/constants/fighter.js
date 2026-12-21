// Health, cooldowns and movement feel. Frames are 1/60 s.

export const MAX_HP = 100, MAX_ARMOR = 30;
// the ability meter fills from damage dealt and, faster, from damage taken
export const METER_MAX = 100, SIGNATURE_COST = 50, SUPER_COST = 100, BURST_COST = 35;
export const METER_PER_DAMAGE_DEALT = 0.7, METER_PER_DAMAGE_TAKEN = 1.2;
export const BURST_BUFFER = 10, BURST_RANGE = 280;
export const CORBA_TIME = 60;   // frames spent drinking (a hit interrupts it)
export const CORBA_HEAL = 25;   // 25% of max HP, once per match

// ---------- defence (frames are 1/60 s) ----------
export const THROW_ESCAPE_FRAMES = 10, THROW_ESCAPE_EARLY = 4;   // press R this soon after, or just before, the grab
export const DOWN_FRAMES = 50, LATE_RISE_FRAMES = 95;            // holding down stays on the floor up to the second
export const ROLL_FRAMES = 26, ROLL_SPEED = 9;

// ---------- feel (frames are 1/60 s) ----------
export const CLICK_BUFFER = 20;        // how long an early punch waits for the fighter to be free
export const JUMP_BUFFER = 8;          // same for an early jump
export const DASH_BUFFER = 10;         // same for a finished double tap
export const DOUBLE_TAP = 14;          // longest gap between the two taps
export const STEER_FRAMES = 4;         // a direction pressed this soon after take-off still counts
export const LANDING_FRAMES = 3;
export const AIR_JUMP_POWER = 0.82;      // the second jump, as a share of the first
export const FLIP_FRAMES = 26;           // the somersault that goes with it
export const DODGE_FRAMES = 22, DODGE_SPEED = 11;   // crouch roll: cannot be hit, passes through
export const DODGE_RECOVERY = 10;                   // then open for this long
export const WALK_SPEED = 5.2, BACK_SPEED = 4, WALK_ACCELERATION = 0.6, FRICTION = 0.3, JUMP_DRIFT = 5.2;

export const BODY_WIDTH = 72;
export const CHAR_DEFAULTS = { signature: 'barbell', superAbility: 'placeholder', skin: '#e0ac80', gloves: '#151515', shorts: '#1e3a8a', trim: '#f5c518', locked: 0 };
