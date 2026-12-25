// Distances in metres, speeds in metres per tick, times in ticks. The ground is at y = 0.
// The numbers of each blow and shot are in moves.js.

const TICKS_PER_SECOND = 60;
export const perTick = perSecond => perSecond / TICKS_PER_SECOND;

export const ARENA_RADIUS = 60, CEILING = 40;
export const BODY_RADIUS = 0.5, BODY_HEIGHT = 1.8, START_GAP = 16;
export const PASS_RADIUS = 2;    // up or down and forward, this near above or below the opponent, carries on past them

export const FLY_SPEED = perTick(9), RISE_SPEED = perTick(8);
export const DASH_SPEED = perTick(26), DASH_RISE_SPEED = perTick(23);
export const MAX_TURN = perTick(2.6);    // radians: the fastest a fighter swings round, however close the other one is
export const ACCELERATION = 1 / 8;    // share of the top speed gained in one tick

export const MATCH_TICKS = 180 * TICKS_PER_SECOND;
export const MAX_HEALTH = 150;

export const FOLLOW_WINDOW = 6;          // how long after a blow's active ticks a follow-up can still be asked for
export const SMASH_HOLD_TICKS = 10;      // melee held this long into a blow turns it into a smash charge
export const SMASH_CHARGE_TICKS = 45;    // held to full, the smash goes off by itself
export const CHARGE_CONTROL = 0.35;      // share of the steering left while charging

export const CHASE_SPEED = perTick(54), CHASE_TICKS = 45, MAX_CHASES = 2;

export const MAX_GUARD = 100, GUARD_REFILL = 0.5;
export const CHIP_SHARE = 0.1;
export const PERFECT_TICKS = 8;       // a block tap this shortly before a blow is a perfect block
export const PERFECT_REPEAT = 24;     // a tap this soon after the last one is mashing, and never perfect
export const PERFECT_STUN = 30;
export const DAZE_TICKS = 90;

// a launched body flies, then tumbles, then recovers in the air or lies where it landed
export const LAUNCH_TICKS = 36, LAUNCH_DRAG = 0.04, LAUNCH_GRAVITY = 0.003;
export const TUMBLE_TICKS = 30, TUMBLE_DRAG = 0.08, TUMBLE_GRAVITY = 0.006;
export const DOWN_TICKS = 40, GET_UP_TICKS = 24;
export const KO_DRAG = 0.04, KO_GRAVITY = 0.006, KO_SPEED = perTick(36);
export const REST_SPEED = perTick(0.1);    // slower than this on the ground is lying still
export const STEEPEST_LAUNCH = 0.7, GROUND_LIFT = 0.2;    // radians: of one who was held, and off the ground
export const SLAM_PITCH = 0.6;    // radians: flung down more steeply than this they come off the ground again

// what a signature or a super costs its target in all, as in the 2D game
export const ABILITY_DAMAGE = Object.freeze({ signature: 10, super: 20 });
export const COMBO_DAMAGE = 25;          // the most one combo does: a blow past it is trimmed to fit
export const DAZE_AGAIN_TICKS = 180;     // control a fighter has had before a move can daze them again
export const DAZE_END_SPEED = perTick(12);    // thrown by the hit that ends such a daze
export const SPIN_DAMAGE_TAKEN = 0.5;    // share taken by one who spins
export const DEAD_STAGGER = perTick(3);    // one who drops dead topples back this fast
export const DOOM_WARNING = 5 * TICKS_PER_SECOND;    // the last of the time to win in, ticked off each second
export const DOOM_TICK_EVERY = TICKS_PER_SECOND;

export const MAX_ENERGY = 100, CHARGE_GAIN = perTick(25);
export const ENERGY_PER_DAMAGE_DEALT = 0.7, ENERGY_PER_DAMAGE_TAKEN = 1.2;
export const ENERGY_COSTS = Object.freeze({ smallShot: 8, bigShot: 30, signature: 50, super: 100, shove: 35, reply: 25, blast: 20, vanish: 20 });
export const SHOT_TAP_TICKS = 10;        // shot held longer than this starts charging the big one
export const BIG_CHARGE_TICKS = 35;      // and this much longer has it full
export const CHEST_HEIGHT = 1.2;         // where shots leave from and home on, above the feet

// PERSONAL SPACE, the shove: a ring round the body. reach: between the two bodies' surfaces
export const SHOVE = Object.freeze({ startup: 6, active: 2, recovery: 26, reach: 1.6, speed: perTick(21), blockstun: 16 });

// REPLY ALL: how long it leaves the chaser stunned, and how far behind them one comes out
export const REPLY_STUN = 30, REPLY_GAP = 1.2;

// a smash aimed by what is held as it is let go. Angles in radians: up and down from level, aside from
// straight away. SIDE_PUSH: how far a stick has to go to the side to count
export const SIDE_PUSH = 0.5;
export const SMASH_UP_PITCH = 1.25, SMASH_DOWN_PITCH = 1.35, SMASH_SIDE_TURN = 1.25;
export const SLAM_BOUNCE = perTick(7);    // how fast one slammed into the ground comes off it again

// VANISH: how far beside the attacker one comes out, and how long it leaves the attacker open
export const VANISH = Object.freeze({ gap: 1.4, stun: 24 });

// a throw: melee and kick pressed no more than THROW_PRESS_WINDOW apart, which must stay below the first blows'
// startup. reach: between the two bodies' surfaces. escapeTicks: of the hold, in which it can be broken.
// follow: ticks after they are thrown before the thrower is free
export const THROW_PRESS_WINDOW = 3;
export const THROW = Object.freeze({
  startup: 6, active: 2, recovery: 30, reach: 0.8, holdTicks: 30, escapeTicks: 14, follow: 16,
  damage: 8, speed: perTick(22), breakStun: 16, breakSpeed: perTick(11),
});

// Overtime: charge held on this long with a full bar. chases: how many more a combo may hold
export const OVERTIME_HOLD_TICKS = TICKS_PER_SECOND;
export const OVERTIME = Object.freeze({ ticks: 8 * TICKS_PER_SECOND, speed: 1.35, chases: 1 });

// a clash of two charged shots. A press of melee counts at most once per CLASH_PRESS_GAP
export const CLASH_TICKS = 2 * TICKS_PER_SECOND, CLASH_PRESS_GAP = 10;

export const HEAL_TICKS = 60, HEAL_HEALTH = 38;    // a quarter of full health

export const REFILL_AFTER = 90;          // in training, ticks without being hit before health comes back

// rocks are balls half sunk in the ground
export const ROCK_COUNT = 10, ROCK_SMALLEST = 2, ROCK_LARGEST = 3.5, ROCK_HEALTH = 100;
export const ROCK_REACH = 35;            // metres from the middle that rocks are scattered over
export const ROCK_SPACE = 2.5, START_CLEARANCE = 4;    // left free between rocks and the wall, and round a start point
export const ROCK_TOP = 0.7;             // a contact pointing up more than this stands the body on the rock
export const SLIDE_SWIRL = 0.25;         // share of the way into a rock that goes sideways, so head on never sticks
export const RAM_SPEED = perTick(8), RAM_DAMAGE = 100;    // a launched body this fast breaks what it hits
