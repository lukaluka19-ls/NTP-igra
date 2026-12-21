// How a fighter records what its controller asks for.

import { JUMP_BUFFER, BURST_BUFFER } from '../../constants/fighter.js';

export const inputMethods = {
  // -1, 0 or 1: the direction the player is holding
  heldDirection() { return (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0); },
  recordDirections(input) {
    const relative = isLeft => ((isLeft ? -1 : 1) === this.facing ? 'F' : 'B');
    if (input.tLeft) this.history.addDirection(relative(true));
    if (input.tRight) this.history.addDirection(relative(false));
    if (input.tDown) this.history.addDirection('D');
  },
  // the directions held are remembered with the click, so they can be let go before it comes out
  onClick(k) {
    this.history.addClick(k);
    this.queue = { k, s: this.history.clickString(), f: this.history.clock, down: this.input.down || this.input.tDown, forward: this.heldDirection() };
  },
  // also called while the game is frozen by hit-stop, so no press is ever lost
  recordInput() {
    const I = this.input;
    this.recordDirections(I);
    if (I.lp) this.onClick('L');
    if (I.rp) this.onClick('R');
    if (I.heal) this.healReq = 10;
    if (I.burst) this.burstReq = BURST_BUFFER;
    if (I.tUp) this.jumpReq = JUMP_BUFFER;
  },
  ageRequests() {
    this.history.tick();
    if (this.healReq > 0) this.healReq--;
    if (this.burstReq > 0) this.burstReq--;
    if (this.jumpReq > 0) this.jumpReq--;
  },
};
