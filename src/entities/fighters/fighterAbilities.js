// CORBA, the signature move and lasting effects.

import { GROUND } from '../../constants/game.js';
import { MAX_HP, SIG_CD, CORBA_TIME, CORBA_HEAL } from '../../constants/fighter.js';
import { BURN_PER_FRAME } from '../../constants/moves.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../engine/soundHandler.js';
import { voice } from '../../engine/voiceHandler.js';
import { signatureOf } from './signatures/registry.js';
import { popText, aura, healBit, tokenBit } from '../effects/particles.js';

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
  startSig() {
    this.setState('sig');
    Object.assign(this, { sigCd: SIG_CD, sigHit: false, vx: 0, attack: null, pj: 0, pjT: 0 });
    const signature = signatureOf(this.char);
    popText(this.x, GROUND - 360, signature.shout, 54, signature.shoutStyle || 'gold');
    voice(this.char.key + '_special', signature.voice, signature.voiceRate || 0.95, signature.voicePitch || 0.6);
    sfx('bigwhoosh');
  },
  updateSig(o) {
    if (signatureOf(this.char).update(this, o)) this.setState(this.grounded ? 'idle' : 'jump');
  },
  isSpinning() { return this.state === 'sig' && Boolean(signatureOf(this.char).spins); },
  tickBuff() {
    if (this.buff <= 0) return;
    this.buff--;
    if (G.frame % 3 === 0) G.effects.push(aura(this));
  },
  tickBurn() {
    if (this.burn <= 0) return;
    this.burn--;
    if (this.hp > 1 && !this.ko) {
      this.hp = Math.max(1, this.hp - BURN_PER_FRAME);
      this.lastHit = G.frame;
    }
    if (G.frame % 2 === 0) G.effects.push(tokenBit(this));
  },
};
