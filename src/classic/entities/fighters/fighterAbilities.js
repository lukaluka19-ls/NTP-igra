// CORBA, the signature move and lasting effects.

import { GROUND } from '../../constants/stage.js';
import { MAX_HP, CORBA_TIME, CORBA_HEAL, BURST_COST, BURST_RANGE } from '../../constants/fighter.js';
import { BURN_PER_FRAME, BURST } from '../../constants/moves.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { hitReact } from '../../engine/combat.js';
import { roundOver } from '../../state/roundState.js';
import { signatureOf, superOf, abilityOf } from './signatures/registry.js';
import { popText, ring, aura, healBit, tokenBit, poisonBit } from '../effects/particles.js';

// what rises from a burning fighter; drawing only
const BURN_BITS = { tokens: tokenBit, poison: poisonBit };

export const abilityMethods = {
  startCorba() {
    this.healUsed = true;
    this.setState('heal');
    this.vx = 0;
    this.healed = 0;
    this.attack = null;
    sfx('slurp');
    voice(this.char.key + '_heal', 'Chorba!', 0.9, 0.5);
    popText(this.x, GROUND - 360, 'CORBA!', 52, 'green');
  },
  updateCorba() {
    this.vx = 0;
    if (this.hp > 0 && !this.ko) this.sipCorba();
    if (this.t % 4 === 0) G.effects.push(healBit(this));
    if (this.t % 20 === 0) sfx('slurp');
    if (this.t >= CORBA_TIME) this.finishCorba();
  },
  sipCorba() {
    const before = this.hp;
    this.hp = Math.min(MAX_HP, this.hp + CORBA_HEAL / CORBA_TIME);
    this.dispHp = Math.max(this.dispHp, this.hp);
    this.healed += this.hp - before;
  },
  finishCorba() {
    sfx('heal');
    popText(this.x, GROUND - 330, '+' + Math.round(this.healed) + ' HP', 40, 'green');
    this.setState('idle');
  },
  // the caller takes the meter; superMove picks the full-meter ability
  startSig(superMove = false) {
    this.setState('sig');
    Object.assign(this, { superMove, sigHit: false, vx: 0, attack: null, pj: 0, pjT: 0 });
    const signature = abilityOf(this);
    if (signature.spins) this.burn = 0;
    popText(this.x, GROUND - 360, signature.shout, signature.shoutSize || (superMove ? 68 : 54), signature.shoutStyle || 'gold');
    if (superMove) {
      popText(this.x, GROUND - 420, 'SUPER!', 44, 'red');
      Object.assign(G, { flash: 0.5, flashColor: '#ffcc00', shake: 16 });
    }
    voice(this.char.key + '_special', signature.voice, signature.voiceRate || 0.95, signature.voicePitch || 0.6);
    sfx('bigwhoosh');
  },
  // break out of pressure: works while being hit or blocking, not while stunned, attacking, held or downed
  canBurst() {
    if (G.phase !== 'fight' || this.meter < BURST_COST || this.hp <= 0) return false;
    return this.is('free') || ['hit', 'blockstun', 'fall'].includes(this.state);
  },
  tryBurst(o) {
    if (!this.burstReq || !this.canBurst()) return;
    this.burstReq = 0;
    this.meter -= BURST_COST;
    Object.assign(this, { stun: 0, combo: 0, juggles: 0, attack: null, queue: null, spin: false, vx: 0, airAttacked: true });
    this.setState(this.grounded ? 'idle' : 'jump');
    this.faceOpp(o);
    const center = [this.x, this.y - 110];
    for (let i = 0; i < 3; i++) ring(center, 20, 14 + i * 6, 22, '#7fd8ff');
    popText(this.x, GROUND - 360, 'BREAK!', 48, 'white');
    sfx('blast');
    if (Math.abs(o.x - this.x) <= BURST_RANGE && !o.invuln()) hitReact(this, o, { ...BURST, dirX: this.facing }, [o.x, o.y - 110]);
  },
  updateSig(o) {
    if (abilityOf(this).update(this, o)) this.setState(this.grounded ? 'idle' : 'jump');
  },
  // what a signature left behind, such as a trap
  updateLinger(o) {
    signatureOf(this.char).linger?.(this, o);
    superOf(this.char).linger?.(this, o);
  },
  // some moves keep going through light hits for part of the way
  isBracing() { return this.state === 'sig' && Boolean(abilityOf(this).braces?.(this)); },
  isSpinning() { return this.state === 'sig' && Boolean(abilityOf(this).spins); },
  // runs straight over the opponent instead of pushing him
  isPassing() { return this.state === 'sig' && Boolean(abilityOf(this).passes?.(this)); },
  tickBuff() {
    if (this.buff <= 0) return;
    this.buff--;
    if (G.frame % 3 === 0) G.effects.push(aura(this));
  },
  // Mirta's pills: the round must be won before this runs out
  tickDoom() {
    if (this.doom <= 0 || G.phase !== 'fight') return;
    this.doom--;
    if (this.doom > 0 && this.doom <= 300 && this.doom % 60 === 0) sfx('tick');
    if (this.doom === 0 && !G.training) this.dropDead();   // nobody drops in training
  },
  dropDead() {
    this.hp = 0;
    Object.assign(this, { buff: 0, attack: null, queue: null, vy: -8, vx: -this.facing * 4, juggles: 9 });
    this.setState('fall');
    Object.assign(G, { shake: 20, flash: 0.5, flashColor: '#ff1744' });
    sfx('heavy');
    popText(this.x, GROUND - 380, 'TOO MANY PILLS!', 48, 'red', 120);
    roundOver(1 - this.idx, this.idx, 'ko');
  },
  tickHeavyHead() {
    if (this.heavyHead > 0) this.heavyHead--;
  },
  tickBurn() {
    if (this.burn <= 0) return;
    this.burn--;
    if (this.hp > 1 && !this.ko) {
      this.hp = Math.max(1, this.hp - BURN_PER_FRAME);
      this.lastHit = G.frame;
    }
    if (G.frame % 2 === 0) G.effects.push(BURN_BITS[this.burnKind](this));
  },
};
