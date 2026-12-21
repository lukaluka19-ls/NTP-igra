// Turning buffered clicks into attacks and throws.

import { GROUND, STAGE_W, WALL_MARGIN } from '../../constants/game.js';
import { CLICK_BUFFER } from '../../constants/fighter.js';
import { ATTACKS, THROW } from '../../constants/moves.js';
import { clamp } from '../../utils/math.js';
import { sfx } from '../../engine/soundHandler.js';
import { tryHit, hitReact } from '../../engine/combat.js';

export const attackMethods = {
  wantsSignature(mode) {
    return this.queue.s.endsWith('LRRL') && this.sigCd === 0 && this.grounded && mode !== 'air';
  },
  canThrow(o, mode) {
    const toward = this.queue.forward === this.facing;
    return this.queue.k === 'R' && toward && mode !== 'cancel' && Math.abs(o.x - this.x) < 120 && o.grounded && !o.invuln() && o.state !== 'held';
  },
  chooseGroundMove() {
    const { k, s } = this.queue;
    if (this.wantsLow()) return k === 'L' ? 'uppercut' : 'sweep';
    if (s.endsWith('LLR')) return 'roundhouse';
    if (s.endsWith('LRL')) return 'hook';
    if (s.endsWith('RR')) return 'bodykick';
    return k === 'L' ? 'jab' : 'cross';
  },
  wantsLow() { return this.queue.down || this.input.down; },
  tryAirAttack() {
    const k = this.queue.k;
    this.queue = null;
    if (this.airAttacked) return false;
    this.airAttacked = true;
    this.startAttack(k === 'L' ? 'jpunch' : 'jkick');
    return true;
  },
  // run the buffered click if the fighter is able to act
  tryAct(o, mode) {
    if (!this.queue) return false;
    if (this.history.clock - this.queue.f > CLICK_BUFFER) { this.queue = null; return false; }
    if (this.wantsSignature(mode)) {
      this.queue = null;
      this.history.clearClicks();
      this.startSig(o);
      return true;
    }
    if (mode === 'cancel' && !this.attack.hit) return false;      // a whiffed move must recover fully
    if (mode === 'air') return this.tryAirAttack();
    if (!this.wantsLow() && this.canThrow(o, mode)) {
      this.queue = null;
      this.startThrow(o);
      return true;
    }
    const move = this.chooseGroundMove();
    this.queue = null;
    this.startAttack(move);
    if (mode === 'run') this.vx = this.facing * 6;
    return true;
  },
  startAttack(name) {
    this.attack = Object.assign({ name, f: 0, hit: false }, ATTACKS[name]);
    this.setState('attack');
    if (!this.attack.air) this.vx = this.vx * 0.3 + this.facing * (this.attack.heavy ? 1.5 : 0.8);
    sfx('whoosh');
  },
  updateAttack(o) {
    const a = this.attack;
    a.f++;
    if (this.grounded && !a.air) this.vx *= 0.8;
    if (!a.air && a.f > a.startup + a.active && this.tryAct(o, 'cancel')) return;
    if (a.f < a.startup + a.active + a.recover) return;
    this.attack = null;
    if (!this.grounded) { this.setState('jump'); return; }
    this.setState('idle');
    this.groundControl(o);     // act on the same frame: no dead frame after a move
  },
  checkAttack(o) {
    const a = this.attack;
    if (a.hit || a.f <= a.startup || a.f > a.startup + a.active) return;
    if (tryHit(this, o, a, this.limbWorld(a.limb), 17)) a.hit = true;
  },
  startThrow(o) {
    this.setState('throw');
    this.vx = 0;
    this.grab = o;
    o.setState('held');
    Object.assign(o, { heldBy: this, vx: 0, vy: 0, attack: null });
    sfx('whoosh');
  },
  updateThrow() {
    const victim = this.grab;
    if (!victim) { if (this.t > 20) this.setState('idle'); return; }
    if (this.t <= 18) this.swingVictim(victim, this.t / 18);
    if (this.t === 18) this.slamVictim(victim);
    if (this.t >= 34) this.setState('idle');
  },
  swingVictim(victim, progress) {
    victim.x = this.x + this.facing * (70 - 50 * progress);
    victim.y = GROUND - 90 * Math.sin(progress * Math.PI * 0.85);
    victim.rot = -this.facing * progress * 1.6;
  },
  slamVictim(victim) {
    victim.heldBy = null;
    victim.x = clamp(this.x - this.facing * 40, WALL_MARGIN, STAGE_W - WALL_MARGIN);
    this.grab = null;
    victim.setState('fall');
    hitReact(this, victim, THROW, [victim.x, victim.y - 60]);
  },
};
