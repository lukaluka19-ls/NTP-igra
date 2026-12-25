// Being hit, blocking, escaping a throw and getting up.

import { TAU } from '../../../shared/constants/screen.js';
import { GROUND } from '../../constants/stage.js';
import { THROW_ESCAPE_FRAMES, THROW_ESCAPE_EARLY, DOWN_FRAMES, LATE_RISE_FRAMES, ROLL_FRAMES, ROLL_SPEED, PERFECT_FRAMES, PERFECT_REPEAT } from '../../constants/fighter.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { popText, ring } from '../effects/particles.js';

const ESCAPE_PUSH = 13, ESCAPE_STUN = 16;

export const reactionMethods = {
  updateHitStun() {
    if (--this.stun <= 0) this.endStun();
    this.vx *= 0.85;
  },
  updateBlockStun() {
    if (--this.stun <= 0) this.setState(this.wasCrouch ? 'crouchblock' : 'block');
    this.vx *= 0.8;
  },
  // held by a throw: R in time breaks it and pushes both apart
  updateHeld() {
    const pressed = this.queue?.k === 'R' && this.history.clock - this.queue.f <= this.t + THROW_ESCAPE_EARLY;
    if (!pressed || this.grabbedStunned || this.t > THROW_ESCAPE_FRAMES || !this.heldBy) return;
    const thrower = this.heldBy, away = -thrower.facing;
    thrower.grab = null;
    this.heldBy = null;
    this.y = GROUND;
    for (const [fighter, side] of [[thrower, away], [this, -away]]) {
      fighter.setState('hit');
      Object.assign(fighter, { stun: ESCAPE_STUN, hitPose: 'hit', vx: side * ESCAPE_PUSH, queue: null });
    }
    ring([(this.x + thrower.x) / 2, GROUND - 130], 12, 10, 20, '#ffffff');
    popText(this.x, GROUND - 330, 'THROW BREAK!', 38, 'white');
    sfx('block');
  },
  // on the floor: get up, stay down a while (hold down) or roll away (hold back)
  updateDown(o) {
    this.vx *= 0.8;
    if (this.ko || this.t <= (this.dizzyNext ? 30 : DOWN_FRAMES)) return;
    if (this.dizzyNext) { this.setState('getup'); return; }
    if (this.input.down && this.t <= LATE_RISE_FRAMES) return;
    const away = o.x > this.x ? -1 : 1;
    if (this.heldDirection() === away) this.startRoll(away);
    else this.setState('getup');
  },
  startRoll(away) {
    this.setState('roll');
    this.vx = away * ROLL_SPEED;
    this.tumble = 0;
    sfx('jump');
  },
  updateRoll() {
    this.vx = Math.sign(this.vx) * ROLL_SPEED;
    this.tumble = Math.sign(this.vx) * TAU * this.t / ROLL_FRAMES;
    if (this.t < ROLL_FRAMES) return;
    this.vx = 0;
    this.juggles = 0;
    this.endStun();
  },
  updateGetUp() {
    if (this.t <= 22) return;
    this.juggles = 0;
    this.endStun();
  },
  endStun() {
    if (this.dizzyNext) {
      this.dizzyNext = false;
      this.setState('dizzy');
      this.vx = 0;
    } else {
      this.setState(this.grounded ? 'idle' : 'jump');
      this.guard = this.grounded ? this.heldGuard() : null;   // no unblockable frame on recovery
    }
  },
  // back was pressed just now, and not as part of mashing it
  isPerfect() {
    const [last, earlier] = this.history.directions.filter(tap => tap.key === 'B').reverse();
    if (!last || this.history.clock - last.at > PERFECT_FRAMES) return false;
    return !earlier || last.at - earlier.at > PERFECT_REPEAT;
  },
  isBlocking(type) {
    if (type === 'unblockable' || type === 'throw') return false;
    let guard = this.is('free') ? this.guard : null;
    if (this.state === 'blockstun') guard = this.wasCrouch ? 'low' : 'high';
    return (guard === 'high' && type !== 'low') || (guard === 'low' && type !== 'overhead');
  },
  releaseIfDropped() {
    const thrown = this.heldBy?.state === 'throw';
    const held = this.heldBy?.state === 'sig' && this.heldBy.grab === this;
    if (this.state !== 'held' || thrown || held) return;
    this.heldBy = null;
    this.setState('fall');
    this.vy = -3;
  },
};
