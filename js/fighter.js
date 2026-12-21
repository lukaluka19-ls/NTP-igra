'use strict';
// ============================================================
//  FIGHTER  (state machine; animation is in fighter-anim.js)
// ============================================================
const GROUND_FREE = ['idle', 'walk', 'crouch', 'block', 'crouchblock'];
const STUNNED = ['hit', 'fall', 'blockstun', 'held'];
const UNTOUCHABLE = ['down', 'getup', 'held', 'victim', 'fat'];

// ---------- feel (frames are 1/60 s) ----------
const CLICK_BUFFER = 20;        // how long an early punch waits for the fighter to be free
const JUMP_BUFFER = 8;          // same for an early jump
const DASH_BUFFER = 10;         // same for a finished double tap
const DOUBLE_TAP = 14;          // longest gap between the two taps
const STEER_FRAMES = 4;         // a direction pressed this soon after take-off still counts
const LANDING_FRAMES = 3;
const WALK_SPEED = 5.2, BACK_SPEED = 4, WALK_ACCELERATION = 0.6, FRICTION = 0.3, JUMP_DRIFT = 5.2;

const STATE_UPDATES = {
  idle: (f, o) => f.groundControl(o),
  walk: (f, o) => f.groundControl(o),
  crouch: (f, o) => f.groundControl(o),
  block: (f, o) => f.groundControl(o),
  crouchblock: (f, o) => f.groundControl(o),
  land: (f, o) => f.updateLanding(o),
  jump: (f, o) => f.updateJump(o),
  attack: (f, o) => f.updateAttack(o),
  run: (f, o) => f.updateRun(o),
  backdash: () => {},
  hit: f => f.updateHitStun(),
  blockstun: f => f.updateBlockStun(),
  fall: f => { if (f.spin) f.rot += -f.facing * 0.45; },
  down: f => f.updateDown(),
  getup: f => f.updateGetUp(),
  held: () => {},
  dizzy: f => { f.vx *= 0.8; },
  victim: f => { f.vx *= 0.8; },
  fat: f => { f.vx *= 0.8; },
  throw: f => f.updateThrow(),
  heal: f => f.updateCorba(),
  sig: (f, o) => f.updateSig(o),
  win: f => { f.vx = 0; },
};

class Fighter {
  constructor(char, idx, cpu) {
    this.char = char;
    this.idx = idx;
    this.cpu = cpu;
    this.colors = { skin: char.skin, shorts: char.shorts, trim: char.trim, gloves: char.gloves };
    this.healUsed = false;                       // CORBA: once per match
    this.ai = { t: 0, hold: {}, taps: [], gap: 0, tapGap: 5 };
    this.reset();
  }
  reset() {
    this.resetBody();
    this.resetCombat();
    this.resetAnimation();
    this.computeSkeleton();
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
      hp: MAX_HP, dispHp: MAX_HP, lastHit: -999, armor: MAX_ARMOR,
      state: 'idle', t: 0, stun: 0, attack: null, ko: false, juggles: 0, combo: 0,
      input: BLANK, dirs: [], clicks: [], queue: null, healReq: 0, jumpReq: 0, clock: 0,
      wasCrouch: false, guard: null, airAttacked: false,
      sigCd: 0, sigHit: false, buff: 0, burn: 0, grab: null, heldBy: null, dizzyNext: false,
    });
  }
  resetAnimation() {
    Object.assign(this, { rot: 0, lift: 0, spin: false, walkPhase: 0, scale: 1, squash: 1, squashT: 1, headSnap: 0, trail: [], gone: false });
    this.pose = Object.assign({ bob: 0 }, POSES.idle);
    this.pv = {};
    for (const k of PKEYS) this.pv[k] = 0;
  }

  get grounded() { return this.y >= GROUND - 0.01; }
  get sig() { return this.char.signature; }
  setState(state) { this.state = state; this.t = 0; }
  faceOpp(o) { if (Math.abs(o.x - this.x) > 4) this.facing = o.x > this.x ? 1 : -1; }
  invuln() {
    return this.ko || this.gone || UNTOUCHABLE.includes(this.state) || (this.state === 'fall' && this.juggles >= 3);
  }
  // -1, 0 or 1: the direction the player is holding
  heldDirection() { return (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0); }

  // ---------- input history ----------
  recordDirs(I) {
    const relative = isLeft => ((isLeft ? -1 : 1) === this.facing ? 'F' : 'B');
    const push = k => this.dirs.push({ k, f: this.clock });
    if (I.tLeft) push(relative(true));
    if (I.tRight) push(relative(false));
    if (I.tDown) push('D');
    while (this.dirs.length > 8) this.dirs.shift();
  }
  // true when the latest taps are this sequence, e.g. 'FF' for a dash
  seqDir(sequence) {
    if (this.dirs.length < sequence.length) return false;
    const tail = this.dirs.slice(-sequence.length);
    if (tail.some((entry, i) => entry.k !== sequence[i])) return false;
    const last = tail[tail.length - 1].f;
    return this.clock - last <= DASH_BUFFER && last - tail[0].f <= DOUBLE_TAP;
  }
  // the mouse clicks that belong to the current string (gaps of at most 26 frames)
  clickStr() {
    let string = '', previous = this.clock;
    for (let i = this.clicks.length - 1; i >= 0; i--) {
      const click = this.clicks[i];
      if (previous - click.f > 26 || this.clock - click.f > 90) break;
      string = click.k + string;
      previous = click.f;
    }
    return string;
  }
  // the directions held are remembered with the click, so they can be let go before it comes out
  onClick(k) {
    this.clicks.push({ k, f: this.clock });
    while (this.clicks.length > 6) this.clicks.shift();
    this.queue = { k, s: this.clickStr(), f: this.clock, down: this.input.down || this.input.tDown, forward: this.heldDirection() };
  }
  // also called while the game is frozen by hit-stop, so no press is ever lost
  recordInput() {
    const I = this.input;
    this.recordDirs(I);
    if (I.lp) this.onClick('L');
    if (I.rp) this.onClick('R');
    if (I.heal) this.healReq = 10;
    if (I.tUp) this.jumpReq = JUMP_BUFFER;
  }
  ageRequests() {
    this.clock++;
    if (this.healReq > 0) this.healReq--;
    if (this.jumpReq > 0) this.jumpReq--;
  }

  // ---------- acting on the buffered click ----------
  wantsSignature(mode) {
    return this.queue.s.endsWith('LRRL') && this.sigCd === 0 && this.grounded && mode !== 'air';
  }
  canThrow(o, mode) {
    const toward = this.queue.forward === this.facing;
    return this.queue.k === 'R' && toward && mode !== 'cancel' && Math.abs(o.x - this.x) < 120 && o.grounded && !o.invuln() && o.state !== 'held';
  }
  chooseGroundMove() {
    const { k, s } = this.queue;
    if (this.wantsLow()) return k === 'L' ? 'uppercut' : 'sweep';
    if (s.endsWith('LLR')) return 'roundhouse';
    if (s.endsWith('LRL')) return 'hook';
    if (s.endsWith('RR')) return 'bodykick';
    return k === 'L' ? 'jab' : 'cross';
  }
  wantsLow() { return this.queue.down || this.input.down; }
  tryAirAttack() {
    const k = this.queue.k;
    this.queue = null;
    if (this.airAttacked) return false;
    this.airAttacked = true;
    this.startAttack(k === 'L' ? 'jpunch' : 'jkick');
    return true;
  }
  // run the buffered click if the fighter is able to act
  tryAct(o, mode) {
    if (!this.queue) return false;
    if (this.clock - this.queue.f > CLICK_BUFFER) { this.queue = null; return false; }
    if (this.wantsSignature(mode)) {
      this.queue = null;
      this.clicks.length = 0;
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
  }

  // ---------- one frame ----------
  update(o) {
    if (this.gone) return;
    this.ageRequests();
    this.recordInput();
    this.tickTimers();
    if (!GROUND_FREE.includes(this.state) && this.state !== 'blockstun') this.guard = null;
    const wasAir = !this.grounded;
    STATE_UPDATES[this.state](this, o);
    this.releaseIfDropped();
    this.applyPhysics(wasAir);
    if (!STUNNED.includes(this.state)) this.combo = 0;
    this.updatePose();
    this.computeSkeleton();
    this.updateTrail();
    if (this.state === 'attack') this.checkAttack(o);
  }
  tickTimers() {
    this.t++;
    if (this.sigCd > 0) this.sigCd--;
    this.tickBuff();
    this.scale += ((this.buff > 0 ? 1.25 : 1) - this.scale) * 0.06;
    this.squash += (this.squashT - this.squash) * 0.35;
    this.headSnap *= 0.82;
    this.tickBurn();
  }
  tickBuff() {
    if (this.buff <= 0) return;
    this.buff--;
    if (G.frame % 3 === 0) G.effects.push(aura(this));
  }
  tickBurn() {
    if (this.burn <= 0) return;
    this.burn--;
    if (this.hp > 1 && !this.ko) {
      this.hp = Math.max(1, this.hp - 0.07);
      this.lastHit = G.frame;
    }
    if (G.frame % 2 === 0) G.effects.push(tokenBit(this));
  }
  releaseIfDropped() {
    if (this.state !== 'held' || (this.heldBy && this.heldBy.state === 'throw')) return;
    this.heldBy = null;
    this.setState('fall');
    this.vy = -3;
  }
  applyPhysics(wasAir) {
    if (this.state !== 'held') {
      this.vy += GRAVITY;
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
  }
  updateTrail() {
    const fast = ['run', 'sig', 'fat', 'backdash'].includes(this.state) || (this.state === 'attack' && this.attack.heavy) || (this.state === 'fall' && this.spin);
    const everyOther = G.frame % 2 === 0;
    if (fast && everyOther) this.trail.push({ x: this.x, y: this.y, lift: this.lift, rot: this.rot, facing: this.facing, scale: this.scale, squash: this.squash, sk: this.sk });
    else if (!fast && this.trail.length && everyOther) this.trail.shift();
    while (this.trail.length > 5) this.trail.shift();
  }

  // ---------- per-state updates ----------
  updateLanding(o) {
    this.vx *= 0.6;
    if (this.t < LANDING_FRAMES) return;
    this.setState('idle');
    this.groundControl(o);
  }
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
  }
  wantsJump() { return (this.input.up || this.jumpReq > 0) && !this.input.down; }
  updateJump(o) {
    const forward = this.heldDirection();
    if (this.t <= STEER_FRAMES && this.vx === 0 && forward) this.vx = forward * JUMP_DRIFT;
    this.tryAct(o, 'air');
  }
  updateRun(o) {
    this.vx = this.facing * 10.5;
    if (G.frame % 3 === 0) G.effects.push(dust(this.x - this.facing * 20, GROUND));
    if (this.tryAct(o, 'run')) return;
    if (this.wantsJump()) this.startJump(this.facing);
    else if (this.t > 16 || this.heldDirection() === -this.facing) this.setState('idle');
  }
  updateHitStun() {
    if (--this.stun <= 0) this.endStun();
    this.vx *= 0.85;
  }
  updateBlockStun() {
    if (--this.stun <= 0) this.setState(this.wasCrouch ? 'crouchblock' : 'block');
    this.vx *= 0.8;
  }
  updateDown() {
    this.vx *= 0.8;
    if (!this.ko && this.t > (this.dizzyNext ? 30 : 50)) this.setState('getup');
  }
  updateGetUp() {
    if (this.t <= 22) return;
    this.juggles = 0;
    this.endStun();
  }
  endStun() {
    if (this.dizzyNext) {
      this.dizzyNext = false;
      this.setState('dizzy');
      this.vx = 0;
    } else this.setState(this.grounded ? 'idle' : 'jump');
  }

  // ---------- landing ----------
  land() {
    const landedOnFeet = this.state === 'jump' || this.state === 'backdash' || (this.state === 'attack' && this.attack && this.attack.air);
    if (landedOnFeet) this.landOnFeet();
    else if (this.state === 'fall') this.landOnBack();
    else if (this.state === 'hit') this.vx *= 0.5;
    else if (this.state === 'sig' && this.sig === 'probaj') this.vx = 0;
  }
  landOnFeet() {
    this.attack = null;
    this.setState('land');
    this.vx *= 0.3;
    sfx('step');
    puffDust(4, this.x, 30);
  }
  landOnBack() {
    this.setState('down');
    this.vx *= 0.3;
    this.rot = -this.facing * Math.PI / 2;
    this.spin = false;
    sfx('thud');
    G.shake = Math.max(G.shake, 7);
    puffDust(12, this.x, 60);
  }

  // ---------- ground movement (smooth acceleration, hold BACK to block) ----------
  groundControl(o) {
    this.faceOpp(o);
    if (this.tryAct(o, 'ground')) return;
    const I = this.input;
    if (this.healReq && !this.healUsed && G.phase === 'fight') { this.healReq = 0; this.startCorba(); return; }
    if (this.seqDir('FF')) { this.startRun(); return; }
    if (this.seqDir('BB')) { this.startBackdash(); return; }
    const forward = this.heldDirection(), back = forward !== 0 && forward !== this.facing;
    this.guard = back ? (I.down ? 'low' : 'high') : null;
    if (this.wantsJump()) this.startJump(forward);
    else if (I.down) this.holdPosition(this.guard && this.isThreatened(o) ? 'crouchblock' : 'crouch');
    else if (this.guard && this.isThreatened(o)) this.holdPosition('block');
    else if (forward) this.walk(forward, back);
    else this.stand();
  }
  isThreatened(o) {
    return (o.state === 'attack' && Math.abs(o.x - this.x) < 330) || o.state === 'throw' ||
           G.projectiles.some(p => p.owner === o && Math.abs(p.x - this.x) < 380);
  }
  startRun() {
    this.dirs.length = 0;
    this.setState('run');
    sfx('step');
  }
  startBackdash() {
    this.dirs.length = 0;
    this.setState('backdash');
    this.vy = -6;
    this.vx = -this.facing * 9;
    sfx('jump');
  }
  startJump(forward) {
    this.setState('jump');
    this.vy = JUMP_VELOCITY;
    this.vx = forward * JUMP_DRIFT;
    this.jumpReq = 0;
    this.airAttacked = false;
    this.guard = null;
    sfx('jump');
    puffDust(4, this.x, 20);
  }
  holdPosition(state) {
    this.state = state;
    this.vx *= FRICTION;
  }
  walk(forward, back) {
    this.state = 'walk';
    const target = forward * (back ? BACK_SPEED : WALK_SPEED) * (this.buff > 0 ? 1.15 : 1);
    this.vx += (target - this.vx) * WALK_ACCELERATION;
    const phase = this.walkPhase;
    this.walkPhase += this.vx * this.facing * 0.045;
    if (Math.floor(phase / Math.PI) !== Math.floor(this.walkPhase / Math.PI)) sfx('step');
  }
  stand() {
    this.state = 'idle';
    this.vx *= FRICTION;
    if (Math.abs(this.vx) < 0.1) this.vx = 0;
  }

  // ---------- attacks and throws ----------
  startAttack(name) {
    this.attack = Object.assign({ name, f: 0, hit: false }, ATTACKS[name]);
    this.setState('attack');
    if (!this.attack.air) this.vx = this.vx * 0.3 + this.facing * (this.attack.heavy ? 1.5 : 0.8);
    sfx('whoosh');
  }
  checkAttack(o) {
    const a = this.attack;
    if (a.hit || a.f <= a.startup || a.f > a.startup + a.active) return;
    if (tryHit(this, o, a, this.limbWorld(a.limb), 17)) a.hit = true;
  }
  startThrow(o) {
    this.setState('throw');
    this.vx = 0;
    this.grab = o;
    o.setState('held');
    Object.assign(o, { heldBy: this, vx: 0, vy: 0, attack: null });
    sfx('whoosh');
  }
  updateThrow() {
    const victim = this.grab;
    if (!victim) { if (this.t > 20) this.setState('idle'); return; }
    if (this.t <= 18) this.swingVictim(victim, this.t / 18);
    if (this.t === 18) this.slamVictim(victim);
    if (this.t >= 34) this.setState('idle');
  }
  swingVictim(victim, progress) {
    victim.x = this.x + this.facing * (70 - 50 * progress);
    victim.y = GROUND - 90 * Math.sin(progress * Math.PI * 0.85);
    victim.rot = -this.facing * progress * 1.6;
  }
  slamVictim(victim) {
    victim.heldBy = null;
    victim.x = clamp(this.x - this.facing * 40, WALL_MARGIN, STAGE_W - WALL_MARGIN);
    this.grab = null;
    victim.setState('fall');
    hitReact(this, victim, THROW, [victim.x, victim.y - 60]);
  }

  // ---------- CORBA ----------
  startCorba() {
    this.healUsed = true;
    this.setState('heal');
    this.vx = 0;
    this.healed = 0;
    this.attack = null;
    sfx('slurp');
    voice(this.char.key + '_heal', 'Chorba!', 0.9, 0.5);
    popText(this.x, GROUND - 360, 'CORBA!', 52, 'green');
  }
  updateCorba() {
    this.vx = 0;
    if (this.hp > 0 && !this.ko) this.sipCorba();
    if (this.t % 4 === 0) G.effects.push(healBit(this));
    if (this.t % 20 === 0) sfx('slurp');
    if (this.t >= CORBA_TIME) this.finishCorba();
  }
  sipCorba() {
    const before = this.hp;
    this.hp = Math.min(MAX_HP, this.hp + CORBA_HEAL / CORBA_TIME);
    this.dispHp = Math.max(this.dispHp, this.hp);
    this.healed += this.hp - before;
  }
  finishCorba() {
    sfx('heal');
    popText(this.x, GROUND - 330, '+' + Math.round(this.healed) + ' HP', 40, 'green');
    this.setState('idle');
  }

  // ---------- signature ----------
  startSig() {
    this.setState('sig');
    Object.assign(this, { sigCd: SIG_CD, sigHit: false, vx: 0, attack: null });
    const signature = signatureOf(this.char);
    popText(this.x, GROUND - 360, signature.shout, 54, signature.shoutStyle || 'gold');
    voice(this.char.key + '_special', signature.voice, signature.voiceRate || 0.95, signature.voicePitch || 0.6);
    sfx('bigwhoosh');
  }
  updateSig(o) {
    if (signatureOf(this.char).update(this, o)) this.setState(this.grounded ? 'idle' : 'jump');
  }

  // ---------- geometry ----------
  computeSkeleton() { this.sk = skeleton(this.pose); }
  limbWorld(name) { return this.toWorld(this.sk[name]); }
  toWorld(p) {
    const s = this.scale, x = p[0] * this.facing * s, y = p[1] * s;
    const cos = Math.cos(this.rot), sin = Math.sin(this.rot);
    return [this.x + x * cos - y * sin, this.y - this.lift + x * sin + y * cos];
  }
  hurtbox() {
    const sk = this.sk, head = sk.head;
    const points = [sk.hip, sk.sh, sk.fElb, sk.rElb, sk.fKnee, sk.rKnee, sk.fAnk, sk.rAnk,
      [head[0], head[1] - L.HRY], [head[0] + L.HRX * 0.8, head[1]], [head[0] - L.HRX * 0.8, head[1]]];
    const world = points.map(p => this.toWorld(p));
    const xs = world.map(p => p[0]), ys = world.map(p => p[1]);
    return { x0: Math.min(...xs) - 12, y0: Math.min(...ys) - 6, x1: Math.max(...xs) + 12, y1: Math.max(...ys) + 6 };
  }
  isBlocking(type) {
    if (type === 'unblockable' || type === 'throw') return false;
    let guard = GROUND_FREE.includes(this.state) ? this.guard : null;
    if (this.state === 'blockstun') guard = this.wasCrouch ? 'low' : 'high';
    return (guard === 'high' && type !== 'low') || (guard === 'low' && type !== 'overhead');
  }
}
