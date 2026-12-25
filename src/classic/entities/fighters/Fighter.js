// One fighter: its data and its frame loop. Behaviour is split into the fighter*.js files beside this one,
// and what each state does is wired in src/classic/state/fighterState.js.

import { GROUND, STAGE_W } from '../../constants/stage.js';
import { MAX_HP, GUARD_MAX, GUARD_REGEN, BOOSTS } from '../../constants/fighter.js';
import { MAX_JUGGLES } from '../../constants/moves.js';
import { POSES, PKEYS } from '../../constants/poses.js';
import { BLANK } from '../../config/controls.js';
import { G } from '../../state/gameState.js';
import { ControlHistory } from '../../engine/ControlHistory.js';
import { FIGHTER_STATES } from '../../state/fighterState.js';
import { inputMethods } from './fighterInput.js';
import { movementMethods } from './fighterMovement.js';
import { attackMethods } from './fighterAttacks.js';
import { reactionMethods } from './fighterReactions.js';
import { abilityMethods } from './fighterAbilities.js';
import { geometryMethods } from './fighterGeometry.js';
import { animationMethods } from './fighterAnimation.js';
import { createMotion, moveBody } from './bodyMotion.js';

export class Fighter {
  constructor(char, idx, controller) {
    this.char = char;
    this.idx = idx;
    this.controller = controller;
    this.colors = { skin: char.skin, shorts: char.shorts, trim: char.trim, gloves: char.gloves };
    this.healUsed = false;                       // CORBA: once per match
    this.meter = 0;                              // ability meter, kept between rounds
    this.reset();
  }
  reset() {
    this.resetBody();
    this.resetCombat();
    this.resetAnimation();
    this.computeSkeleton();
    this.motion = createMotion();
    this.look = this.sk;
  }
  resetBody() {
    this.x = STAGE_W / 2 + (this.idx === 0 ? -230 : 230);
    this.y = GROUND;
    this.floorY = GROUND;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.idx === 0 ? 1 : -1;
  }
  resetCombat() {
    Object.assign(this, {
      hp: MAX_HP, dispHp: MAX_HP, guardMeter: GUARD_MAX, guardWait: 0, lastHit: -999,
      state: 'idle', t: 0, stun: 0, dazeHits: 0, hitPose: 'hit', swipe: [], tumble: 0, attack: null, ko: false, juggles: 0, combo: 0,
      input: BLANK, history: new ControlHistory(), queue: null, healReq: 0, burstReq: 0, jumpReq: 0,
      wasCrouch: false, guard: null, airAttacked: false, airJumped: false, wallJumped: false, flip: 0,
      superMove: false, sigHit: false, buff: 0, boost: 'beer', burn: 0, burnKind: 'tokens', heavyHead: 0, grab: null, heldBy: null, grabbedStunned: false, traps: [], dizzyNext: false,
      superX: 0, flood: 0, reversed: 0, glueShot: 0, glueHeld: 0, stuck: false, tiger: null, reverseMark: 'pumpkin', doom: 0, slice: null, slide: null,
    });
  }
  resetAnimation() {
    Object.assign(this, { rot: 0, lift: 0, spin: false, walkPhase: 0, turn: 0, scale: 1, squash: 1, squashT: 1, headSnap: 0, trail: [], gone: false, hidden: false, headless: false });
    this.pose = Object.assign({ bob: 0 }, POSES.idle);
    this.pv = {};
    for (const k of PKEYS) this.pv[k] = 0;
  }
  get grounded() { return this.y >= GROUND - 0.01; }
  get sig() { return this.char.signature; }
  get cpu() { return !this.controller.isHuman; }
  // played at this computer
  get local() { return Boolean(this.controller.isLocal); }
  // does the current state have this flag? (see src/classic/state/fighterState.js)
  is(flag) { return Boolean(FIGHTER_STATES[this.state][flag]); }
  setState(state) { this.state = state; this.t = 0; }
  faceOpp(o) {
    if (Math.abs(o.x - this.x) <= 4) return;
    const facing = o.x > this.x ? 1 : -1;
    if (facing !== this.facing) this.turn = 1;       // drawn as a quick spin on the spot
    this.facing = facing;
  }
  invuln() {
    return this.ko || this.gone || this.is('untouchable') || (this.state === 'fall' && this.juggles >= MAX_JUGGLES);
  }
  update(o) {
    if (this.gone) return;
    this.ageRequests();
    this.recordInput();
    this.tickTimers();
    this.tryBurst(o);
    if (!this.is('free') && this.state !== 'blockstun') this.guard = null;
    const wasAir = !this.grounded;
    const { update } = FIGHTER_STATES[this.state];
    if (update) update(this, o);
    this.releaseIfDropped();
    this.updateLinger(o);
    this.applyPhysics(wasAir);
    if (!this.is('stunned')) this.combo = 0;
    this.animate();
    this.computeSkeleton();
    moveBody(this);
    this.updateTrail();
    this.updateSwipe();
    if (this.state === 'attack') this.checkAttack(o);
  }
  tickTimers() {
    this.t++;
    if (this.flip > 0) this.flip--;
    this.tickBuff();
    this.scale += ((this.buff > 0 ? BOOSTS[this.boost].size : 1) - this.scale) * 0.06;
    this.squash += (this.squashT - this.squash) * 0.35;
    this.headSnap *= 0.82;
    this.turn = this.turn < 0.05 ? 0 : this.turn * 0.6;
    this.tickBurn();
    if (this.reversed > 0) this.reversed--;
    this.tickHeavyHead();
    this.tickDoom();
    this.tickGuard();
  }
  tickGuard() {
    if (this.guardWait > 0) this.guardWait--;
    else this.guardMeter = Math.min(GUARD_MAX, this.guardMeter + GUARD_REGEN);
  }
  updateTrail() {
    const { trails } = FIGHTER_STATES[this.state];
    const fast = Boolean(trails && trails(this));
    const everyOther = G.frame % 2 === 0;
    if (fast && everyOther) this.trail.push({ x: this.x, y: this.y, lift: this.lift, rot: this.rot, facing: this.facing, scale: this.scale, squash: this.squash, sk: this.look });
    else if (!fast && this.trail.length && everyOther) this.trail.shift();
    while (this.trail.length > 5) this.trail.shift();
  }
  // where the striking limb has just been, from the end of the wind-up into the follow-through
  updateSwipe() {
    const a = this.state === 'attack' ? this.attack : null;
    if (a && a.f >= a.startup && a.f <= a.startup + a.active + 3) this.swipe.push(this.toWorld(this.look[a.limb]));
    else this.swipe.shift();
    while (this.swipe.length > 5) this.swipe.shift();
  }
  animate() {
    this.updatePose(FIGHTER_STATES[this.state].pose(this));
  }
}
Object.assign(
  Fighter.prototype,
  inputMethods,
  movementMethods,
  attackMethods,
  reactionMethods,
  abilityMethods,
  geometryMethods,
  animationMethods,
);
