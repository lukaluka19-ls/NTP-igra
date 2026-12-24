// Distances in metres, speeds in metres per tick. The ground is at y = 0.

const TICKS_PER_SECOND = 60;
const perTick = perSecond => perSecond / TICKS_PER_SECOND;

export const ARENA_RADIUS = 60, CEILING = 40;
export const BODY_RADIUS = 0.5, START_GAP = 16;
export const PASS_RADIUS = 2;    // forward, this near above or below the opponent, carries on past them

export const FLY_SPEED = perTick(9), RISE_SPEED = perTick(8);
export const DASH_SPEED = perTick(26), DASH_RISE_SPEED = perTick(23);
export const MAX_TURN = perTick(2.6);    // radians: the fastest a fighter swings round, however close the other one is
export const ACCELERATION = 1 / 8;    // share of the top speed gained in one tick
