// Walking, dashing, jumping, landing and physics.

import { TAU } from '../../../shared/constants/screen.js';
import { GROUND, GRAVITY, JUMP_VELOCITY, STAGE_W, WALL_MARGIN, MAX_SEPARATION } from '../../constants/stage.js';
import {
  STEER_FRAMES,
  LANDING_FRAMES,
  AIR_JUMP_POWER,
  FLIP_FRAMES,
  WALL_TOUCH,
  WALL_JUMP_SPEED,
  WALL_JUMP_POWER,
  DODGE_FRAMES,
  DODGE_SPEED,
  DODGE_RECOVERY,
  WALK_SPEED,
  BOOSTS,
  BACK_SPEED,
  WALK_ACCELERATION,
  FRICTION,
  JUMP_DRIFT,
  RUN_ACCELERATION,
  FALL_GRAVITY,
  STEP_PER_PIXEL,
} from '../../constants/fighter.js';
import { clamp } from '../../../shared/utils/math.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { dust, puffDust, ring } from '../effects/particles.js';

export const movementMethods = {
  groundControl(o) {
    this.faceOpp(o);
    if (this.tryAct(o, 'ground')) return;
    const I = this.input;
    if (this.healReq && !this.healUsed && G.phase === 'fight') { this.healReq = 0; this.startCorba(); return; }
    if (I.down && this.startDodge()) return;
    if (this.history.endsWithTaps('FF')) { this.startRun(); return; }
    if (this.history.endsWithTaps('BB')) { this.startBackdash(); return; }
    const forward = this.heldDirection(), back = forward !== 0 && forward !== this.facing;
    this.guard = this.heldGuard();
    if (this.wantsJump()) this.startJump(forward);
    else if (I.down) this.holdPosition(this.guard && this.isThreatened(o) ? 'crouchblock' : 'crouch');
    else if (this.guard && this.isThreatened(o)) this.holdPosition('block');
    else if (forward) this.walk(forward, back);
    else this.stand();
  },
  heldGuard() {
    if (this.heldDirection() !== -this.facing) return null;
    return this.input.down ? 'low' : 'high';
  },
  isThreatened(o) {
    return (o.state === 'attack' && Math.abs(o.x - this.x) < 330) || o.state === 'throw' || (o.isSpinning() && Math.abs(o.x - this.x) < 330) ||
           G.projectiles.some(p => p.owner === o && Math.abs(p.x - this.x) < 380);
  },
  startRun() {
    this.history.clearDirections();
    this.setState('run');
    sfx('step');
  },
  startBackdash() {
    this.history.clearDirections();
    this.setState('backdash');
    this.vy = -6;
    this.vx = -this.facing * 9;
    sfx('jump');
  },
  // crouching and a double tap: a roll that goes through the opponent
  startDodge() {
    const way = ['F', 'B'].find(key => this.history.endsWithTaps(key + key));
    if (!way) return false;
    this.history.clearDirections();
    this.setState('dodge');
    this.vx = this.facing * (way === 'F' ? DODGE_SPEED : -DODGE_SPEED);
    this.tumble = 0;
    this.guard = null;
    sfx('jump');
    puffDust(5, this.x, 25);
    return true;
  },
  updateDodge() {
    this.vx = Math.sign(this.vx) * DODGE_SPEED;
    this.tumble = Math.sign(this.vx) * TAU * this.t / DODGE_FRAMES;
    if (this.t >= DODGE_FRAMES) this.setState('dodgeend');
  },
  // the opening: up again, but not yet able to block or attack
  updateDodgeEnd() {
    this.vx *= 0.6;
    if (this.t >= DODGE_RECOVERY) this.setState('idle');
  },
  startJump(forward) {
    this.setState('jump');
    this.vy = JUMP_VELOCITY;
    this.vx = forward * JUMP_DRIFT;
    this.jumpReq = 0;
    this.airAttacked = false;
    this.airJumped = false;
    this.wallJumped = false;
    this.squash = 1.14;
    this.guard = null;
    sfx('jump');
    puffDust(4, this.x, 20);
  },
  holdPosition(state) {
    this.state = state;
    this.vx *= FRICTION;
  },
  walk(forward, back) {
    this.state = 'walk';
    const target = forward * (back ? BACK_SPEED : WALK_SPEED) * (this.buff > 0 ? BOOSTS[this.boost].speed : 1);
    this.vx += (target - this.vx) * WALK_ACCELERATION;
    const phase = this.walkPhase;
    this.walkPhase += this.vx * this.facing * STEP_PER_PIXEL;
    if (Math.floor(phase / Math.PI) !== Math.floor(this.walkPhase / Math.PI)) sfx('step');
  },
  stand() {
    this.state = 'idle';
    this.vx *= FRICTION;
    if (Math.abs(this.vx) < 0.1) this.vx = 0;
  },
  wantsJump() { return (this.input.up || this.jumpReq > 0) && !this.input.down; },
  // one more jump in the air, on a fresh press; it also gives back the air attack
  startAirJump(forward) {
    this.setState('jump');
    this.vy = JUMP_VELOCITY * AIR_JUMP_POWER;
    this.vx = forward * JUMP_DRIFT || (this.wallJumped ? this.vx : 0);   // no direction held: a wall jump keeps its speed
    this.jumpReq = 0;
    this.airJumped = true;
    this.flip = FLIP_FRAMES;
    this.squash = 1.1;
    this.airAttacked = false;
    sfx('jump');
    ring([this.x, this.y], 12, 5, 14, '#ffffff');
  },
  // the way to kick off a stage wall, or off the screen edge that stops a fighter walking away; 0 when neither is in reach
  wallKick(o) {
    if (this.x <= WALL_MARGIN + WALL_TOUCH) return 1;
    if (this.x >= STAGE_W - WALL_MARGIN - WALL_TOUCH) return -1;
    if (Math.abs(o.x - this.x) >= MAX_SEPARATION - WALL_TOUCH) return Math.sign(o.x - this.x);
    return 0;
  },
  // once per jump: a high somersault off the wall that carries over the opponent
  startWallJump(away) {
    this.setState('jump');
    this.vy = JUMP_VELOCITY * WALL_JUMP_POWER;
    this.vx = away * WALL_JUMP_SPEED;
    this.jumpReq = 0;
    this.wallJumped = true;
    this.flip = FLIP_FRAMES;
    this.squash = 1.1;
    this.airAttacked = false;
    sfx('jump');
    sfx('step');
    const wall = [this.x - away * 30, this.y - 90];
    ring(wall, 10, 6, 16, '#ffffff');
    for (let i = 0; i < 5; i++) G.effects.push(dust(wall[0], wall[1] + i * 18));
  },
  // a wall-jumping fighter sails over the opponent instead of bumping into them
  isVaulting() { return this.wallJumped && this.isJumping() && !this.grounded; },
  tryAirJump(o) {
    const away = this.wallJumped ? 0 : this.wallKick(o);
    if (away) this.startWallJump(away);
    else if (!this.airJumped) this.startAirJump(this.heldDirection());
  },
  updateJump(o) {
    if (this.jumpReq > 0) this.tryAirJump(o);
    const forward = this.heldDirection();
    if (this.t <= STEER_FRAMES && this.vx === 0 && forward) this.vx = forward * JUMP_DRIFT;
    this.tryAct(o, 'air');
  },
  updateRun(o) {
    this.vx += (this.facing * 10.5 - this.vx) * RUN_ACCELERATION;
    if (G.frame % 3 === 0) G.effects.push(dust(this.x - this.facing * 20, GROUND));
    if (this.tryAct(o, 'run')) return;
    if (this.wantsJump()) this.startJump(this.facing);
    else if (this.t > 16 || this.heldDirection() === -this.facing) this.setState('idle');
  },
  updateLanding(o) {
    this.vx *= 0.6;
    if (this.t < LANDING_FRAMES) return;
    this.setState('idle');
    this.groundControl(o);
  },
  applyPhysics(wasAir) {
    if (this.state !== 'held') {
      this.vy += GRAVITY * (this.vy > 0 && this.isJumping() ? FALL_GRAVITY : 1);
      this.x += this.vx;
      this.y += this.vy;
      if (this.y >= GROUND) {
        this.y = GROUND;
        if (wasAir && this.vy > 0) this.land();
        this.vy = 0;
      }
      if (!(this.ko && this.y < GROUND - 200)) this.x = clamp(this.x, WALL_MARGIN, STAGE_W - WALL_MARGIN);
    }
    if (this.ko && this.y < -300) this.gone = true;
  },
  // in the air by choice, not knocked there
  isJumping() { return this.state === 'jump' || (this.state === 'attack' && Boolean(this.attack?.air)); },
  land() {
    const landedOnFeet = this.state === 'jump' || this.state === 'backdash' || (this.state === 'attack' && this.attack && this.attack.air);
    if (landedOnFeet) this.landOnFeet();
    else if (this.state === 'fall') this.landOnBack();
    else if (this.state === 'hit') this.vx *= 0.5;
    else if (this.state === 'sig' && this.sig === 'probaj') this.vx = 0;
  },
  landOnFeet() {
    this.attack = null;
    this.setState('land');
    this.squash = 0.84;
    this.vx *= 0.3;
    sfx('step');
    puffDust(4, this.x, 30);
  },
  landOnBack() {
    this.setState('down');
    this.vx *= 0.3;
    this.rot = -this.facing * Math.PI / 2;
    this.spin = false;
    sfx('thud');
    G.shake = Math.max(G.shake, 7);
    puffDust(12, this.x, 60);
  },
};
