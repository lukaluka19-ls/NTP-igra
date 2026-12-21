// Being hit, blocking and getting up.

export const reactionMethods = {
  updateHitStun() {
    if (--this.stun <= 0) this.endStun();
    this.vx *= 0.85;
  },
  updateBlockStun() {
    if (--this.stun <= 0) this.setState(this.wasCrouch ? 'crouchblock' : 'block');
    this.vx *= 0.8;
  },
  updateDown() {
    this.vx *= 0.8;
    if (!this.ko && this.t > (this.dizzyNext ? 30 : 50)) this.setState('getup');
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
  isBlocking(type) {
    if (type === 'unblockable' || type === 'throw') return false;
    let guard = this.is('free') ? this.guard : null;
    if (this.state === 'blockstun') guard = this.wasCrouch ? 'low' : 'high';
    return (guard === 'high' && type !== 'low') || (guard === 'low' && type !== 'overhead');
  },
  releaseIfDropped() {
    if (this.state !== 'held' || (this.heldBy && this.heldBy.state === 'throw')) return;
    this.heldBy = null;
    this.setState('fall');
    this.vy = -3;
  },
};
